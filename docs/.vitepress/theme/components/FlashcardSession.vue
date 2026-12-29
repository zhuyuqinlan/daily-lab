<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  getMark,
  setMark,
  clearMark,
  restoreMark,
  isBookmarked,
  toggleBookmark,
  sessionState,
  type MarkStatus
} from '../../data/session-store'
import { getBoardPath, loadAnswerHtml, type QuizItem } from '../../data/answer-loader'
import { toHref } from '../utils'

/**
 * 纯内存闪卡自测器（零持久化，不写任何 localStorage）：
 * - Space 显示答案（再次按空格 = 答对并下一张），1 卡壳 / 2 答对
 * - 卡壳题自动插回当前队列稍后再见（本轮内强化），无需跨天排期
 * - Ctrl+Z 撤销误触打分，B 临时收藏
 */
const props = defineProps<{
  items: QuizItem[]
  title?: string
}>()

const emit = defineEmits<{
  close: []
  reshuffle: []
}>()

interface CardState {
  item: QuizItem
  /** 这张卡在队列里第几次出现（卡壳重测会追加新实例） */
  round: number
}

const queue = ref<CardState[]>([])
const cursor = ref(0)
const revealed = ref(false)
const answerHtml = ref('')
const answerLoading = ref(false)
const noticeMsg = ref('')

interface UndoEntry {
  id: string
  prev: MarkStatus | undefined
  cursor: number
}
const undoStack = ref<UndoEntry[]>([])
const gradedCount = ref(0)

const currentCard = computed<CardState | undefined>(() => queue.value[cursor.value])
const current = computed<QuizItem | undefined>(() => currentCard.value?.item)
const sessionDone = computed(() => queue.value.length > 0 && cursor.value >= queue.value.length)

// 注意：loadToken 必须先声明，因为下方 immediate watch 会在 setup 阶段同步触发 loadCurrent
let loadToken = 0

async function loadCurrent() {
  const q = current.value
  revealed.value = false
  answerHtml.value = ''
  if (!q) {
    answerLoading.value = false
    return
  }
  const token = ++loadToken
  answerLoading.value = true
  try {
    answerHtml.value = await loadAnswerHtml(q)
  } catch {
    answerHtml.value = '<p>答案加载失败，请点击下方「去原题库列表」查看。</p>'
  } finally {
    if (token === loadToken) answerLoading.value = false
  }
  // 只有还在当前这张卡时才预加载下一题，避免翻页过快覆盖答案
  if (token === loadToken) {
    const nextQ = queue.value[cursor.value + 1]?.item
    if (nextQ) void loadAnswerHtml(nextQ)
  }
}

function initQueue(list: QuizItem[]) {
  queue.value = (list || []).map((item) => ({ item, round: 1 }))
  cursor.value = 0
  undoStack.value = []
  gradedCount.value = 0
  noticeMsg.value = ''
  void loadCurrent()
}

watch(
  () => props.items,
  (list) => initQueue(list || []),
  { immediate: true }
)

function reveal() {
  revealed.value = true
}

function goNext() {
  noticeMsg.value = ''
  if (cursor.value < queue.value.length - 1) {
    cursor.value++
    void loadCurrent()
  } else {
    cursor.value = queue.value.length
  }
}

function prevCard() {
  if (cursor.value > 0) {
    cursor.value--
    noticeMsg.value = ''
    void loadCurrent()
  }
}

function grade(status: MarkStatus) {
  const card = currentCard.value
  if (!card) return
  undoStack.value.push({ id: card.item.id, prev: getMark(card.item.id), cursor: cursor.value })
  setMark(card.item.id, status)
  gradedCount.value++

  if (status === 'review') {
    // 卡壳卡隔 2 题后再出现一次（本轮即时巩固，不跨天持久化）
    const pos = Math.min(queue.value.length, cursor.value + 3)
    queue.value.splice(pos, 0, { item: card.item, round: card.round + 1 })
    noticeMsg.value = '已标「卡壳」，本轮稍后会再考一次'
  } else {
    noticeMsg.value = '已标「掌握」（Ctrl+Z 可撤销）'
  }
  goNextKeepNotice()
}

function goNextKeepNotice() {
  if (cursor.value < queue.value.length - 1) {
    cursor.value++
    void loadCurrent()
  } else {
    cursor.value = queue.value.length
  }
}

function undo() {
  const last = undoStack.value.pop()
  if (!last) {
    noticeMsg.value = '没有可撤销的打分'
    return
  }
  gradedCount.value = Math.max(0, gradedCount.value - 1)
  restoreMark(last.id, last.prev)
  // 移除刚才因卡壳插入的重测卡（若有）
  const nextWrongIdx = queue.value.findIndex(
    (c, i) => i > last.cursor && c.item.id === last.id && c.round > 1
  )
  if (nextWrongIdx !== -1) queue.value.splice(nextWrongIdx, 1)
  cursor.value = last.cursor
  noticeMsg.value = '已撤销上次打分'
  void loadCurrent()
}

function handleKeydown(e: KeyboardEvent) {
  const target = e.target as HTMLElement | null
  if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) return

  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault()
    undo()
    return
  }

  if (sessionDone.value || !current.value) {
    if (e.key === 'Escape') emit('close')
    return
  }

  if (e.key === 'Escape') {
    e.preventDefault()
    emit('close')
  } else if (e.key === ' ') {
    e.preventDefault()
    e.stopPropagation()
    if (!revealed.value) reveal()
    else goNext()
  } else if (e.key === '1' && revealed.value) {
    e.preventDefault()
    grade('review')
  } else if (e.key === '2' && revealed.value) {
    e.preventDefault()
    grade('mastered')
  } else if (e.key.toLowerCase() === 'b') {
    e.preventDefault()
    toggleBookmark(current.value.id)
  } else if (e.key === 'ArrowRight') {
    e.preventDefault()
    goNext()
  } else if (e.key === 'ArrowLeft') {
    e.preventDefault()
    prevCard()
  }
}

onMounted(() => {
  window.addEventListener('keydown', handleKeydown)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeydown)
})
</script>

<template>
  <div class="fcs">
    <div class="fcs-bar">
      <div class="fcs-bar__left">
        <strong>{{ title || '闪卡自测' }}</strong>
        <span class="fcs-progress">{{ Math.min(cursor + 1, queue.length) }} / {{ queue.length }}</span>
        <span class="fcs-muted">本次已答 {{ gradedCount }} 题</span>
      </div>
      <div class="fcs-bar__right">
        <button type="button" class="fcs-btn ghost" :disabled="!undoStack.length" @click="undo" title="撤销上一次打分（Ctrl+Z）">↶ 撤销</button>
        <button type="button" class="fcs-btn ghost" @click="emit('reshuffle')">换一批</button>
        <button type="button" class="fcs-btn ghost" @click="emit('close')">退出 ✕</button>
      </div>
    </div>

    <div v-if="!sessionDone && current" class="fcs-card">
      <div class="fcs-meta">
        <span v-if="current.difficulty" class="fcs-diff">{{ current.difficulty }}</span>
        <span v-if="current.setTitle" class="fcs-muted">{{ current.setTitle }}</span>
        <span v-if="(currentCard?.round || 1) > 1" class="fcs-retag">重测第 {{ currentCard?.round }} 次</span>
        <button
          type="button"
          class="fcs-star"
          :class="{ 'is-on': isBookmarked(current.id) }"
          title="临时收藏，本次会话可一键刷收藏夹（B）"
          @click="toggleBookmark(current.id)"
        >
          {{ isBookmarked(current.id) ? '★ 已收藏' : '☆ 收藏' }}
        </button>
      </div>

      <h3 class="fcs-q">{{ current.question }}</h3>

      <div v-if="!revealed" class="fcs-mask">
        <p>先口述核心结论与原理，答不上 10 秒就直接看答案。</p>
        <button type="button" class="fcs-btn primary" @click="reveal">显示答案（空格）</button>
      </div>

      <div v-else class="fcs-answer">
        <div v-if="answerLoading && !answerHtml" class="fcs-muted">加载中…</div>
        <div v-else class="fcs-answer-body" v-html="answerHtml" />
        <div class="fcs-grade">
          <button type="button" class="fcs-btn warn" @click="grade('review')">
            卡壳 ↻
            <small>本轮再考一次（1）</small>
          </button>
          <button type="button" class="fcs-btn ok" @click="grade('mastered')">
            答对 ✓
            <small>标记并下一题（2）</small>
          </button>
        </div>
      </div>

      <div class="fcs-foot">
        <div class="fcs-foot__left">
          <button type="button" class="fcs-btn ghost small" :disabled="cursor === 0" @click="prevCard">← 上一题</button>
          <button type="button" class="fcs-btn ghost small" @click="goNext">下一题 →（空格）</button>
        </div>
        <div class="fcs-foot__right">
          <span v-if="noticeMsg" class="fcs-msg">{{ noticeMsg }}</span>
          <button v-if="getMark(current.id)" type="button" class="fcs-clear" @click="clearMark(current.id)">清除标记</button>
          <a :href="toHref(getBoardPath(current))" class="fcs-link">去原题库列表 ↗</a>
        </div>
      </div>
    </div>

    <div v-else class="fcs-done">
      <h3>{{ queue.length ? '🎉 本轮闪卡刷完啦' : '这一组暂时没有题目' }}</h3>
      <p class="fcs-muted">
        {{ queue.length ? `本轮作答 ${gradedCount} 次。所有标记仅在当前页面有效，刷新即清空。` : '可以直接点「换一批」随机抽题。' }}
      </p>
      <div class="fcs-grade">
        <button type="button" class="fcs-btn primary" @click="emit('reshuffle')">再随机抽一批</button>
        <button type="button" class="fcs-btn" @click="emit('close')">继续看笔记</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.fcs-bar { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 10px; margin-bottom: 12px; padding: 10px 14px; background: var(--vp-c-bg-soft); border: 1px solid var(--vp-c-divider); border-radius: 10px; }
.fcs-bar__left, .fcs-bar__right { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; font-size: 13px; }
.fcs-progress { font-weight: 700; color: var(--vp-c-brand-1); font-variant-numeric: tabular-nums; }
.fcs-muted { color: var(--vp-c-text-3); font-size: 12px; }

.fcs-card { border: 1px solid var(--vp-c-divider); border-top: 3px solid var(--vp-c-brand-1); border-radius: 12px; padding: 20px 24px; background: var(--vp-c-bg); }
.fcs-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; font-size: 12px; }
.fcs-diff { padding: 1px 8px; border-radius: 5px; background: var(--vp-c-brand-soft); color: var(--vp-c-brand-1); font-weight: 600; }
.fcs-retag { padding: 1px 7px; border-radius: 5px; background: rgba(217, 119, 6, 0.12); color: #d97706; font-weight: 600; }
.fcs-star { margin-left: auto; background: none; border: 1px solid var(--vp-c-divider); border-radius: 999px; padding: 2px 10px; font-size: 12px; color: var(--vp-c-text-2); cursor: pointer; }
.fcs-star.is-on { color: #d97706; border-color: rgba(217, 119, 6, 0.4); background: rgba(217, 119, 6, 0.08); }

.fcs-q { margin: 14px 0 18px; font-size: 18px; line-height: 1.6; border: none; padding: 0; color: var(--vp-c-text-1); }
.fcs-mask { padding: 24px 16px; border: 1px dashed var(--vp-c-divider); border-radius: 10px; text-align: center; background: var(--vp-c-bg-soft); }
.fcs-mask p { margin: 0 0 14px; font-size: 13px; color: var(--vp-c-text-2); }
.fcs-answer-body { font-size: 14.5px; line-height: 1.8; max-height: 44vh; overflow: auto; padding-right: 6px; }
.fcs-answer-body :deep(pre) { font-size: 12.5px; }
.fcs-answer-body :deep(h3) { font-size: 15px; margin-top: 16px; }
.fcs-grade { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 16px; }

.fcs-btn { display: inline-flex; flex-direction: column; align-items: center; justify-content: center; border: 1px solid var(--vp-c-divider); background: var(--vp-c-bg); color: var(--vp-c-text-1); border-radius: 8px; padding: 7px 16px; font-size: 13.5px; font-weight: 600; cursor: pointer; }
.fcs-btn small { font-size: 11px; font-weight: 400; opacity: 0.85; margin-top: 1px; }
.fcs-btn:hover { border-color: var(--vp-c-brand-1); color: var(--vp-c-brand-1); }
.fcs-btn.primary { background: var(--vp-c-brand-1); border-color: var(--vp-c-brand-1); color: #fff; }
.fcs-btn.ok { border-color: #059669; color: #059669; min-width: 150px; }
.fcs-btn.ok:hover { background: rgba(5, 150, 105, 0.08); color: #059669; }
.fcs-btn.warn { border-color: #d97706; color: #d97706; min-width: 140px; }
.fcs-btn.warn:hover { background: rgba(217, 119, 6, 0.08); color: #d97706; }
.fcs-btn.ghost { flex-direction: row; border-color: transparent; background: transparent; color: var(--vp-c-text-2); padding: 5px 8px; font-weight: 400; font-size: 12.5px; }
.fcs-btn.small { flex-direction: row; padding: 4px 10px; font-size: 12px; }
.fcs-btn:disabled { opacity: 0.4; cursor: not-allowed; }

.fcs-foot { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 8px; margin-top: 16px; padding-top: 12px; border-top: 1px dashed var(--vp-c-divider); }
.fcs-foot__left, .fcs-foot__right { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
.fcs-msg { font-size: 12px; color: #059669; }
.fcs-clear { background: none; border: none; color: var(--vp-c-text-3); font-size: 12px; cursor: pointer; text-decoration: underline; }
.fcs-link { font-size: 12.5px; color: var(--vp-c-brand-1); text-decoration: none; }
.fcs-done { border: 1px solid var(--vp-c-divider); border-radius: 12px; padding: 32px 20px; text-align: center; background: var(--vp-c-bg-soft); }
.fcs-done h3 { margin: 0 0 8px; border: none; padding: 0; }
.fcs-done .fcs-grade { justify-content: center; }
</style>
