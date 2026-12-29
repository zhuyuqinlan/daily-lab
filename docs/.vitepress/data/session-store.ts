import { reactive } from 'vue'

/**
 * 纯内存会话状态（明确不做任何持久化）：
 * - 不使用 localStorage / sessionStorage / Cookie / IndexedDB
 * - 适合静态网站在任意端口、任意域名、任意设备打开，无需备份、迁移或清理
 * - 刷新页面即恢复干净状态；本页内的“已掌握 / 卡壳 / 收藏”仅用于当前这次练习筛选错题
 */

export type MarkStatus = 'mastered' | 'review'

export interface StudyRequest {
  source: 'random' | 'unmarked' | 'review' | 'bookmarks' | 'custom'
  ids?: string[]
  limit?: number
  title?: string
  token: number
}

interface SessionState {
  /** 题目 id -> 本次会话内的临时标记 */
  marks: Record<string, MarkStatus>
  /** 本次会话内临时收藏的题目 id */
  bookmarks: string[]
  /** 最近一次抽题的题目 id，方便「再刷刚才那批」 */
  lastStudyIds: string[]
  /** 默认抽题数量 */
  quizCount: number
  /** 全局闪卡抽屉 */
  drawerOpen: boolean
  request: StudyRequest
}

export const sessionState = reactive<SessionState>({
  marks: {},
  bookmarks: [],
  lastStudyIds: [],
  quizCount: 10,
  drawerOpen: false,
  request: { source: 'random', token: 0 }
})

export function getMark(id: string): MarkStatus | undefined {
  return sessionState.marks[id]
}

export function setMark(id: string, status: MarkStatus) {
  sessionState.marks = { ...sessionState.marks, [id]: status }
}

export function toggleMark(id: string, status: MarkStatus) {
  if (sessionState.marks[id] === status) clearMark(id)
  else setMark(id, status)
}

export function clearMark(id: string) {
  const next = { ...sessionState.marks }
  delete next[id]
  sessionState.marks = next
}

/** 直接恢复快照（供闪卡 Ctrl+Z 撤销误触） */
export function restoreMark(id: string, prev: MarkStatus | undefined) {
  if (!prev) clearMark(id)
  else setMark(id, prev)
}

export function isBookmarked(id: string): boolean {
  return sessionState.bookmarks.includes(id)
}

export function toggleBookmark(id: string) {
  sessionState.bookmarks = isBookmarked(id)
    ? sessionState.bookmarks.filter((x) => x !== id)
    : [id, ...sessionState.bookmarks]
}

export function openQuickStudy(
  source: StudyRequest['source'],
  options: Omit<StudyRequest, 'source' | 'token'> = {}
) {
  const limit = options.limit ?? sessionState.quizCount
  if (options.ids?.length && (source === 'custom' || source === 'random')) {
    sessionState.lastStudyIds = options.ids
  }
  sessionState.request = {
    source,
    ids: options.ids,
    limit,
    title: options.title,
    token: Date.now() + Math.floor(Math.random() * 100000)
  }
  sessionState.drawerOpen = true
}

export function closeQuickStudy() {
  sessionState.drawerOpen = false
}

/** Fisher-Yates 洗牌（纯函数） */
export function shuffleList<T>(arr: T[], rng: () => number = Math.random): T[] {
  const out = [...arr]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}
