import fs from 'node:fs'
import path from 'node:path'
import { createContentLoader } from 'vitepress'
import type { RecentNote } from './types'

interface RawPage {
  url: string
  frontmatter: Record<string, unknown>
}

const categoryMap: Record<string, string> = {
  java: 'Java 后端',
  gis: 'GIS 与 Cesium',
  'cs-basics': '计算机基础',
  frontend: '前端开发',
  ai: 'AI 与 Agent',
  interview: '面试八股',
  projects: '项目实战',
  guide: '知识库指南',
}

function formatDate(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export default createContentLoader('**/*.md', {
  includeSrc: false,
  render: false,
  globOptions: {
    ignore: ['**/node_modules/**', '**/index.md', '**/roadmap.md']
  },
  transform(pages) {
    const today = formatDate(new Date())
    const notes: (RecentNote & { sortKey: string })[] = []
    for (const p of pages as RawPage[]) {
      if (p.url === '/') continue
      const seg = p.url.split('/').filter(Boolean)
      if (!seg.length) continue
      const dir = seg[0]
      const category = categoryMap[dir] || '知识库'
      const title = String(p.frontmatter.title || seg[seg.length - 1])
      // 使用 frontmatter 中显式声明的 date / updated 作为展示日期；同日期时按文件 mtime 排序最近修改的笔记
      const updated = String(p.frontmatter.updated || p.frontmatter.date || today)
      const mdPath = path.join(process.cwd(), 'docs', decodeURIComponent(p.url).replace(/^\//, '') + '.md')
      let mtime = ''
      try {
        mtime = fs.statSync(mdPath).mtime.toISOString()
      } catch {
        mtime = updated
      }
      notes.push({
        title,
        link: p.url,
        category,
        updated,
        summary: p.frontmatter.description ? String(p.frontmatter.description) : undefined,
        sortKey: `${updated}|${mtime}`
      })
    }
    notes.sort((a, b) => (a.sortKey < b.sortKey ? 1 : a.sortKey > b.sortKey ? -1 : 0))
    return notes.slice(0, 8).map(({ sortKey: _sortKey, ...rest }) => rest)
  },
})
