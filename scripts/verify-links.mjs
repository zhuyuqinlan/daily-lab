/**
 * 构建后链接与锚点完整性校验脚本（补充 VitePress 只扫描静态 Markdown 链接的盲区）：
 * - 校验 roadmap.ts 中所有 knowledgePoint.doc 与 stage.relatedLinks（Vue 组件动态拼接的链接，静态扫描不到）
 * - 校验全部 Markdown 正文内的站内链接（含中文锚点）
 * - 校验全部面试题中的 relatedDocs 链接与 relatedPointIds（题数以 data/interviews/*.json 实际为准）
 * 运行前提：先执行 pnpm run build 生成 docs/.vitepress/dist
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(__dirname, '..')
const distDir = path.join(rootDir, 'docs', '.vitepress', 'dist')
const interviewsDir = path.join(rootDir, 'docs', '.vitepress', 'data', 'interviews')

let bad = 0
let ok = 0
const checked = new Set()

function resolveHtmlFile(urlPath) {
  const rel = urlPath.replace(/^\//, '')
  if (!rel || rel.endsWith('/')) return path.join(distDir, rel, 'index.html')
  if (rel.endsWith('.html')) return path.join(distDir, rel)
  // cleanUrls 模式下 VitePress 生成 .html 文件
  const withHtml = path.join(distDir, rel + '.html')
  if (fs.existsSync(withHtml)) return withHtml
  return path.join(distDir, rel, 'index.html')
}

function checkUrl(fromLabel, u) {
  if (!u || u.startsWith('http') || u.startsWith('mailto:')) return
  // 外链式锚点或纯页内锚点
  const [p, rawHash] = u.split('#')
  if (!p && rawHash) return
  const key = `${fromLabel} -> ${u}`
  if (checked.has(key)) return
  checked.add(key)

  const htmlFile = resolveHtmlFile(p)
  if (!fs.existsSync(htmlFile)) {
    console.error(`[缺页] ${fromLabel} -> ${u}（期望文件 ${path.relative(rootDir, htmlFile)} 不存在）`)
    bad++
    return
  }
  if (rawHash) {
    const hash = decodeURIComponent(rawHash)
    const html = fs.readFileSync(htmlFile, 'utf-8')
    if (!html.includes(`id="${hash}"`) && !html.includes(`id=${hash}`)) {
      console.error(`[缺锚点] ${fromLabel} -> ${u}（文件 ${path.basename(htmlFile)} 中无 id="${hash}"）`)
      bad++
      return
    }
  }
  ok++
}

// 1. 路线页所有动态链接
const { stages } = await import('../docs/.vitepress/data/roadmap.ts')
for (const s of stages) {
  for (const l of s.relatedLinks) checkUrl(`roadmap(${s.id})`, l.link)
  for (const g of s.groups) {
    for (const p of g.points) {
      if (p.doc) checkUrl(`knowledgePoint(${p.id})`, p.doc)
    }
  }
}

// 2. 全部非镜像 Markdown 正文中的站内链接
function walkMarkdown(dir) {
  for (const f of fs.readdirSync(dir)) {
    if (f === '.vitepress') continue
    const fp = path.join(dir, f)
    if (fs.statSync(fp).isDirectory()) walkMarkdown(fp)
    else if (f.endsWith('.md')) {
      const text = fs.readFileSync(fp, 'utf-8').replace(/```[\s\S]*?```/g, '').replace(/`[^`]*`/g, '')
      for (const m of text.matchAll(/\]\((\/[^)\s]+)\)/g)) {
        checkUrl(path.relative(rootDir, fp), m[1])
      }
    }
  }
}
walkMarkdown(path.join(rootDir, 'docs'))

// 3. 面试题中的关联笔记链接与关联知识点 ID
const knownPointIds = new Set()
const roadmapText = fs.readFileSync(path.join(rootDir, 'docs', '.vitepress', 'data', 'roadmap.ts'), 'utf-8')
for (const m of roadmapText.matchAll(/\{\s*id:\s*'([^']+)'/g)) knownPointIds.add(m[1])

for (const f of fs.readdirSync(interviewsDir).filter((x) => x.endsWith('.json'))) {
  const set = JSON.parse(fs.readFileSync(path.join(interviewsDir, f), 'utf-8'))
  for (const q of set.questions) {
    for (const doc of q.relatedDocs || []) {
      checkUrl(`question(${q.id})`, doc.link)
    }
    for (const pid of q.relatedPointIds || []) {
      if (!knownPointIds.has(pid)) {
        console.error(`[无效知识点ID] question(${q.id}) -> ${pid}`)
        bad++
      }
    }
  }
}

console.log(`\n链接完整性校验结果：通过 ${ok} 处，问题 ${bad} 处`)
process.exit(bad > 0 ? 1 : 0)
