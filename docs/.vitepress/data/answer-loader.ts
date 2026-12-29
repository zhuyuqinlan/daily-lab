import MarkdownIt from 'markdown-it'
import indexData from '../data/interview-index.json'

export interface QuizItem {
  id: string
  question: string
  difficulty?: string
  tags?: string[]
  setTitle?: string
  slug?: string
  category?: string
  /** 已持有完整 Markdown 答案时直接传入，无需异步加载 */
  answer?: string
}

const md = new MarkdownIt({ html: false, linkify: true })

const boardLoaders = import.meta.glob('../data/interviews/*.json') as Record<
  string,
  () => Promise<{ default?: { questions: { id: string; answer: string }[] } }>
>

const htmlCache = new Map<string, string>()
const pendingMap = new Map<string, Promise<string>>()

const slugById: Record<string, string> = {}
const titleBySlug: Record<string, string> = {}
for (const s of indexData.sets) titleBySlug[s.slug] = s.title
for (const q of indexData.questions as { id: string; slug: string }[]) slugById[q.id] = q.slug

/** 带缓存的参考答案 HTML 加载器：跨组件翻回上一题时秒开 */
export async function loadAnswerHtml(q: QuizItem): Promise<string> {
  if (q.answer) {
    const html = md.render(q.answer)
    htmlCache.set(q.id, html)
    return html
  }
  if (htmlCache.has(q.id)) return htmlCache.get(q.id)!
  const existing = pendingMap.get(q.id)
  if (existing) return existing

  const slug = q.slug || slugById[q.id]
  const task = (async () => {
    try {
      // Vite import.meta.glob 归一化后的键可能是 './interviews/x.json'，用后缀匹配保证兼容
      const key = Object.keys(boardLoaders).find((k) => k.endsWith(`/${slug}.json`)) || ''
      const loader = key ? boardLoaders[key] : undefined
      if (!loader) return ''
      const mod = await loader()
      const data =
        (mod as { default?: { questions: { id: string; answer: string }[] } }).default ||
        (mod as unknown as { questions: { id: string; answer: string }[] })
      const found = data?.questions?.find((item) => item.id === q.id)
      const html = md.render(found?.answer || '')
      htmlCache.set(q.id, html)
      return html
    } finally {
      pendingMap.delete(q.id)
    }
  })()
  pendingMap.set(q.id, task)
  return task
}

export function getSetTitle(slug?: string): string {
  return (slug && titleBySlug[slug]) || ''
}

export function getBoardPath(q: QuizItem): string {
  const idxItem = (indexData.questions as { id: string; category: string; slug: string }[]).find(
    (item) => item.id === q.id
  )
  const category = q.category || idxItem?.category
  const slug = q.slug || idxItem?.slug || slugById[q.id]
  if (!category || !slug) return '/interview/'
  return `/interview/${category}/${slug}?qid=${q.id}`
}
