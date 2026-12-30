/**
 * 自学课程树与 Markdown 安全性校验：
 * 1. curriculum.ts 中每个章节/小节链接对应的 Markdown 文件真实存在
 * 2. 带显式 hash 的小节链接在 Markdown 的 ##/### 标题中能解析出相同锚点
 * 3. 新增自学教程（frontmatter 不含旧笔记标记的正文文件）中代码块外不含可能炸掉 Vue 模板编译的裸尖括号
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(__dirname, '..')
const docsDir = path.join(rootDir, 'docs')

const rSpecial = /[\s~`!@#$%^&*()\-_+=[\]{}|\\;:"'“”‘’<>,.?/]+/g
function slugify(str) {
  return str
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[\u0000-\u001f]/g, '')
    .replace(rSpecial, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/^(\d)/, '_$1')
    .toLowerCase()
}

function headingIds(mdText) {
  const ids = new Set()
  const text = mdText.replace(/```[\s\S]*?```/g, '').replace(/~~~[\s\S]*?~~~/g, '')
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^#{2,4}\s+(.+?)\s*$/)
    if (!m) continue
    const body = m[1]
    const explicit = body.match(/\{#([^}]+)\}\s*$/)
    if (explicit) ids.add(explicit[1])
    else {
      const clean = body.replace(/\s*\{#[^}]+\}\s*$/, '').replace(/[`*_]/g, '').trim()
      ids.add(slugify(clean))
    }
  }
  return ids
}

function resolveMd(urlPath) {
  const clean = decodeURIComponent(urlPath.split('#')[0].replace(/^\//, ''))
  const p1 = path.join(docsDir, `${clean}.md`)
  if (fs.existsSync(p1)) return p1
  const p2 = path.join(docsDir, clean, 'index.md')
  if (fs.existsSync(p2)) return p2
  return null
}

let bad = 0
const { tracks, pageKey } = await import('../docs/.vitepress/data/curriculum.ts')
const courseFiles = new Set()
const allLinks = []

for (const t of tracks) {
  allLinks.push(t.indexLink)
  for (const s of t.sections) {
    for (const ch of s.chapters) {
      allLinks.push(ch.link)
      const md = resolveMd(ch.link)
      if (!md) {
        console.error(`[课程缺文件] ${ch.text} -> ${ch.link}`)
        bad++
        continue
      }
      courseFiles.add(md)
      for (const sub of ch.children || []) allLinks.push(sub.link)
    }
  }
}

// 统一核验所有课程链接指向的页面与锚点都存在
const idsCache = new Map()
for (const link of allLinks) {
  const md = resolveMd(link)
  if (!md) {
    console.error(`[课程缺页] ${link}`)
    bad++
    continue
  }
  const hash = link.split('#')[1]
  if (hash) {
    if (!idsCache.has(md)) idsCache.set(md, headingIds(fs.readFileSync(md, 'utf-8')))
    if (!idsCache.get(md).has(decodeURIComponent(hash))) {
      console.error(`[课程锚点缺失] ${link}`)
      bad++
    }
  }
}
void pageKey

// 检查所有非题库、非路线图的正文 Markdown 中代码块外可疑裸尖括号（如 <T>、List<String>）
const allowedTags = new Set([
  'a', 'b', 'blockquote', 'br', 'code', 'dd', 'details', 'div', 'dl', 'dt', 'em',
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'hr', 'i', 'img', 'kbd', 'li', 'mark', 'ol',
  'p', 'pre', 's', 'small', 'span', 'strong', 'sub', 'summary', 'sup', 'table',
  'tbody', 'td', 'th', 'thead', 'tr', 'u', 'ul', 'infogrid', 'interviewboard',
  'dottreeexplorer', 'docttreeexplorer', 'questiondirectory',
])

function checkAngles(file) {
  const raw = fs.readFileSync(file, 'utf-8')
  const lines = raw.split(/\r?\n/)
  let inFence = false
  let fenceChar = ''
  lines.forEach((line, idx) => {
    const m = line.trimStart().match(/^(`{3,}|~{3,})/)
    if (m) {
      const ch = m[1][0]
      if (!inFence) { inFence = true; fenceChar = ch } else if (ch === fenceChar) inFence = false
      return
    }
    if (inFence || line.trimStart().startsWith(':::')) return
    const segs = line.split(/(`+[^`]*`+)/g)
    segs.forEach((seg, si) => {
      if (si % 2 === 1) return // 行内代码安全
      for (const tag of seg.matchAll(/<\/?([A-Za-z][A-Za-z0-9.-]*)(\s[^<>]*)?>/g)) {
        if (!allowedTags.has(tag[1].toLowerCase())) {
          console.error(`[裸HTML标签风险] ${path.relative(rootDir, file)}:${idx + 1} ${tag[0]}（请放入行内反引号）`)
          bad++
        }
      }
    })
  })
}

function walkCourseDirs(dir) {
  for (const entry of fs.readdirSync(dir)) {
    if (entry === '.vitepress') continue
    const fp = path.join(dir, entry)
    if (fs.statSync(fp).isDirectory()) walkCourseDirs(fp)
    else if (entry.endsWith('.md')) checkAngles(fp)
  }
}
for (const d of ['java', 'gis', 'frontend', 'cs-basics', 'ai']) {
  walkCourseDirs(path.join(docsDir, d))
}

console.log(`\n课程树与正文安全校验完成：覆盖 ${courseFiles.size} 个章节，问题 ${bad} 处`)
process.exit(bad > 0 ? 1 : 0)
