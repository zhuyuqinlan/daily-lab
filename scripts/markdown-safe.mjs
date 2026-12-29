/**
 * VitePress 会把 Markdown 当 Vue 模板编译，代码块外的裸尖括号（如 List<String>、Class<?>）
 * 会被 Vue 解析器当成未闭合 HTML 标签导致构建报错。
 * 此工具只对非代码块、非行内代码、非白名单 HTML/本站组件标签的尖括号转为 HTML 实体。
 * 注意：实体 < / > 在浏览器渲染后仍显示为原始尖括号，不损失任何原意。
 */
const ALLOWED_TAGS = new Set([
  'a', 'abbr', 'b', 'blockquote', 'br', 'code', 'dd', 'details', 'div', 'dl', 'dt',
  'em', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'hr', 'i', 'img', 'kbd', 'li', 'mark',
  'ol', 'p', 'pre', 's', 'small', 'span', 'strong', 'sub', 'summary', 'sup',
  'table', 'tbody', 'td', 'th', 'thead', 'tr', 'u', 'ul',
  'InfoGrid', 'HomeView', 'RoadmapView', 'InterviewBoard',
  'ReviewCenter', 'QuestionDirectory', 'RelatedQuiz',
])

export function escapeBareAngles(markdown) {
  const lines = String(markdown).split(/\r?\n/)
  let inFence = false
  let fenceMarker = ''

  const processInline = (line) => {
    // 按反引号代码片段切分（支持单反引号与多反引号围栏），奇数下标段为行内代码不处理
    const segments = line.split(/(`+[^`]*`+)/g)
    return segments
      .map((seg, idx) => {
        if (idx % 2 === 1) return seg // 行内代码原样保留
        return seg.replace(/<\/?([A-Za-z][A-Za-z0-9.-]*)(\s[^<>]*)?>/g, (match, tagName) => {
          if (ALLOWED_TAGS.has(tagName) || ALLOWED_TAGS.has(tagName.toLowerCase())) {
            return match
          }
          return match.replace(/</g, '&lt;').replace(/>/g, '&gt;')
        }).replace(/<\?[^<>\n]*>/g, (match) =>
          match.replace(/</g, '&lt;').replace(/>/g, '&gt;')
        )
      })
      .join('')
  }

  return lines
    .map((line) => {
      const trimmed = line.trimStart()
      const fenceMatch = trimmed.match(/^(`{3,}|~{3,})/)
      if (fenceMatch) {
        const marker = fenceMatch[1][0]
        if (!inFence) {
          inFence = true
          fenceMarker = marker
        } else if (marker === fenceMarker) {
          inFence = false
        }
        return line
      }
      if (inFence || trimmed.startsWith(':::') || trimmed.startsWith('<!--')) return line
      return processInline(line)
    })
    .join('\n')
}
