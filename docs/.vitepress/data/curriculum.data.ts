import fs from 'node:fs'
import path from 'node:path'
import { tracks as rawTracks, type Track, type Chapter, type ChapterLink } from './curriculum'

/** 与 VitePress 默认 slugify 规则保持一致 */
function slugify(str: string): string {
  return str
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[\u0000-\u001f]/g, '')
    .replace(/[\s~`!@#$%^&*()\-_+=[\]{}|\\;:"'“”‘’<>,.?/]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/^(\d)/, '_$1')
    .toLowerCase()
}

function mdFilePath(link: string): string {
  const clean = link.split('#')[0].replace(/^\//, '')
  const root = path.join(process.cwd(), 'docs')
  const p1 = path.join(root, `${clean}.md`)
  if (fs.existsSync(p1)) return p1
  return path.join(root, clean, 'index.md')
}

/** 读取一篇 Markdown 的二级标题作为章节内知识点目录（剔除面试/总览等非知识小节） */
export function readChapterHeadings(link: string, max = 10): ChapterLink[] {
  const file = mdFilePath(link)
  if (!fs.existsSync(file)) return []
  const raw = fs.readFileSync(file, 'utf-8')
  // 去掉代码块，避免代码注释里的 # 被当成标题
  const text = raw.replace(/```[\s\S]*?```/g, '')
  const out: ChapterLink[] = []
  const seen = new Set<string>()
  const lines = text.split(/\r?\n/)
  for (const line of lines) {
    const m = line.match(/^##\s+(.+?)\s*$/)
    if (!m) continue
    const body = m[1]
    const anchorMatch = body.match(/\{#([^}]+)\}\s*$/)
    const title = body.replace(/\s*\{#[^}]+\}\s*$/, '').replace(/[`*_]/g, '').trim()
    if (!title) continue
    if (/面试|八股|题库|综合示范|快速排查|文档树|学习顺序|阅读与学习|笔记导航|全部专题|分层学习地图|模块地图|学习路径建议/.test(title)) continue
    const slug = anchorMatch ? anchorMatch[1] : slugify(title)
    const fullLink = `${link.split('#')[0]}#${encodeURI(slug)}`
    if (seen.has(fullLink)) continue
    seen.add(fullLink)
    out.push({ text: title, link: fullLink })
    if (out.length >= max) break
  }
  return out
}

/** 获取补全了小节 children 的课程树（同步执行，Node 构建期与数据加载器共用） */
export function getCurriculum(): Track[] {
  return rawTracks.map((track) => ({
    ...track,
    sections: track.sections.map((sec) => ({
      ...sec,
      chapters: sec.chapters.map((ch: Chapter) => ({
        ...ch,
        children: readChapterHeadings(ch.link, 12),
      })),
    })),
  }))
}

/** 生成 VitePress 侧边栏：每个技术栈一棵文档树，底部保留「按栈学习检验」入口（不与课程混排） */
export function buildCourseSidebars(allTracks: Track[]): Record<string, any[]> {
  const sidebar: Record<string, any[]> = {}
  for (const track of allTracks) {
    sidebar[`/${track.id}/`] = [
      {
        text: `${track.name} · 文档树导读`,
        link: track.indexLink,
        collapsed: false,
      },
      ...track.sections.map((sec) => ({
        text: sec.text,
        collapsed: false,
        items: sec.chapters.map((ch) => {
          const children = ch.children || []
          return {
            text: ch.text,
            link: ch.link,
            collapsed: children.length > 0 ? true : undefined,
            items: children.length
              ? children.map((sub) => ({ text: sub.text, link: sub.link }))
              : undefined,
          }
        }),
      })),
      {
        text: '学完自测（可选）',
        collapsed: true,
        items: [
          { text: '面试题库总览', link: '/interview/' },
          { text: '项目实战与综合练习', link: '/projects/' },
        ],
      },
    ]
  }

  // 题库页、路线页与项目页展示纯知识树跨栈入口
  const crossStackItems = [
    {
      text: '自学文档树导航',
      collapsed: false,
      items: [
        { text: '全部技术栈文档树总目录', link: '/docs' },
        ...allTracks.map((t) => ({ text: `${t.name} · 模块首页`, link: t.indexLink })),
      ],
    },
  ]
  sidebar['/interview/'] = crossStackItems
  sidebar['/projects/'] = crossStackItems
  sidebar['/guide/'] = [
    ...crossStackItems,
    {
      text: '知识库建设与维护',
      collapsed: true,
      items: [
        { text: '开源调研与技术选型', link: '/guide/research' },
        { text: '仓库重构说明', link: '/guide/inventory' },
        { text: '文档维护规范', link: '/guide/contributing' },
      ],
    },
  ]
  return sidebar
}

export default {
  load() {
    return getCurriculum()
  },
}
