import { withBase } from 'vitepress'

/** 去掉 .html 后缀与结尾斜杠（根路径保留为 '/'） */
export function normalizePath(path: string): string {
  if (!path) return '/'
  let p = path.replace(/\.html$/, '')
  if (p.length > 1 && p.endsWith('/')) p = p.slice(0, -1)
  return p || '/'
}

/** 把站内链接（可带 #anchor）转换成带 base 的可点击 href */
export function toHref(link: string): string {
  if (!link) return withBase('/')
  // 外链原样返回
  if (/^(https?:)?\/\//.test(link) || link.startsWith('mailto:')) return link
  const hashIndex = link.indexOf('#')
  if (hashIndex === -1) return withBase(link)
  const path = link.slice(0, hashIndex) || '/'
  const anchor = link.slice(hashIndex)
  return withBase(path) + anchor
}

/** 简单去掉 Markdown 符号，得到用于搜索的纯文本 */
export function stripMarkdown(src: string): string {
  if (!src) return ''
  return src
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^[>\-*+]\s+/gm, ' ')
    .replace(/[#*_~|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}
