<script setup lang="ts">
import { ref, watch } from 'vue'
import indexData from '../../data/interview-index.json'
import {
  sessionState,
  getMark,
  openQuickStudy,
  closeQuickStudy,
  shuffleList,
  type StudyRequest
} from '../../data/session-store'
import type { QuizItem } from '../../data/answer-loader'
import FlashcardSession from './FlashcardSession.vue'

/**
 * 全局闪卡自测抽屉（纯内存模式，零持久化）：
 * 全站任意位置一键拉起，刷完关闭继续看原来的内容。
 */
const allItems = indexData.questions as (QuizItem & { category: string; slug: string })[]
const byId = new Map(allItems.map((q) => [q.id, q]))

const filterCategory = ref<string>('all')
const activeLabel = ref('随机闪卡')
const sessionItems = ref<QuizItem[]>([])

const categoryTabs = [
  { key: 'all', label: '全部' },
  { key: 'java', label: 'Java' },
  { key: 'gis-cesium', label: 'GIS/Cesium' },
  { key: 'cs-basics', label: '计算机基础' },
  { key: 'frontend-ai', label: '前端/AI' }
]

function inCategory(q: QuizItem) {
  return filterCategory.value === 'all' || (q as { category?: string }).category === filterCategory.value
}

function pick(source: StudyRequest['source'], opts?: { ids?: string[]; limit?: number; title?: string }) {
  const limit = opts?.limit ?? sessionState.quizCount
  let pool: QuizItem[] = []

  if ((source === 'custom' || source === 'bookmarks') && opts?.ids) {
    pool = opts.ids.map((id) => byId.get(id)).filter((q): q is NonNullable<typeof q> => !!q)
  } else if (source === 'bookmarks') {
    pool = sessionState.bookmarks.map((id) => byId.get(id)).filter((q): q is NonNullable<typeof q> => !!q)
  } else if (source === 'unmarked') {
    pool = allItems.filter((q) => inCategory(q) && !getMark(q.id))
  } else if (source === 'review') {
    pool = allItems.filter((q) => inCategory(q) && getMark(q.id) === 'review')
  } else {
    pool = allItems.filter(inCategory)
  }

  let selected: QuizItem[]
  if (source === 'custom') {
    selected = pool.slice(0, limit)
  } else {
    selected = shuffleList(pool).slice(0, limit)
    if (source === 'random') sessionState.lastStudyIds = selected.map((q) => q.id)
  }
  sessionItems.value = selected
  activeLabel.value = opts?.title || labelForSource(source, selected.length)
}

function labelForSource(source: string, count: number) {
  const catLabel =
    filterCategory.value === 'all'
      ? ''
      : ` · ${categoryTabs.find((c) => c.key === filterCategory.value)?.label || ''}`
  if (source === 'bookmarks') return `临时收藏题（${count} 题）`
  if (source === 'review') return `本次卡壳题${catLabel}（${count} 题）`
  if (source === 'unmarked') return `本次未刷题${catLabel}（${count} 题）`
  return `随机闪卡${catLabel}（${count} 题）`
}

watch(
  () => [sessionState.drawerOpen, sessionState.request.token],
  ([open]) => {
    if (!open) return
    const req = sessionState.request
    pick(req.source, req)
  },
  { immediate: true }
)

function changeCategory(key: string) {
  filterCategory.value = key
  pick('random')
}

function reshuffle() {
  const cur = sessionState.request.source
  pick(cur === 'custom' ? 'random' : cur)
}
</script>

<template>
  <Teleport to="body">
    <Transition name="qd-fade">
      <div v-if="sessionState.drawerOpen" class="qd-overlay" @click.self="closeQuickStudy">
        <div class="qd-panel" role="dialog" aria-modal="true" aria-label="快捷闪卡自测">
          <div class="qd-top">
            <div class="qd-tabs" role="group" aria-label="切换刷题范围">
              <button type="button" @click="pick('random')">🎲 随机抽题</button>
              <button type="button" @click="pick('unmarked')">本次未刷</button>
              <button type="button" @click="pick('review')">本次卡壳</button>
              <button v-if="sessionState.bookmarks.length" type="button" @click="pick('bookmarks')">
                收藏夹 <em>{{ sessionState.bookmarks.length }}</em>
              </button>
              <button
                v-if="sessionState.lastStudyIds.length && sessionState.request.source !== 'custom'"
                type="button"
                @click="pick('custom', { ids: sessionState.lastStudyIds, title: '重刷上一批' })"
              >重刷上一批</button>
            </div>

            <div class="qd-cats">
              <button
                v-for="c in categoryTabs"
                :key="c.key"
                type="button"
                class="qd-cat-chip"
                :class="{ active: filterCategory === c.key }"
                @click="changeCategory(c.key)"
              >{{ c.label }}</button>
            </div>
          </div>

          <div class="qd-body">
            <FlashcardSession
              :items="sessionItems"
              :title="activeLabel"
              @close="closeQuickStudy"
              @reshuffle="reshuffle"
            />
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.qd-overlay {
  position: fixed;
  inset: 0;
  z-index: 200;
  background: rgba(15, 23, 42, 0.45);
  backdrop-filter: blur(2px);
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding: 48px 16px 24px;
  overflow-y: auto;
}
.qd-panel {
  width: min(880px, 100%);
  background: var(--vp-c-bg);
  border: 1px solid var(--vp-c-divider);
  border-radius: 16px;
  box-shadow: 0 24px 64px -16px rgba(0, 0, 0, 0.35);
  overflow: hidden;
}
.qd-top {
  padding: 12px 18px;
  border-bottom: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg-soft);
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.qd-tabs { display: flex; flex-wrap: wrap; gap: 8px; }
.qd-tabs button {
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg);
  color: var(--vp-c-text-1);
  border-radius: 8px;
  padding: 6px 12px;
  font-size: 12.5px;
  cursor: pointer;
}
.qd-tabs button:hover { border-color: var(--vp-c-brand-1); color: var(--vp-c-brand-1); }
.qd-tabs em {
  font-style: normal;
  font-size: 11px;
  padding: 0 5px;
  border-radius: 999px;
  background: var(--vp-c-bg-soft);
}
.qd-cats { display: flex; flex-wrap: wrap; gap: 6px; }
.qd-cat-chip {
  border: none;
  background: transparent;
  color: var(--vp-c-text-2);
  font-size: 12px;
  padding: 3px 9px;
  border-radius: 999px;
  cursor: pointer;
}
.qd-cat-chip:hover, .qd-cat-chip.active { color: var(--vp-c-brand-1); background: var(--vp-c-brand-soft); }
.qd-body { padding: 14px 18px 18px; }

.qd-fade-enter-active, .qd-fade-leave-active { transition: opacity 0.15s ease; }
.qd-fade-enter-from, .qd-fade-leave-to { opacity: 0; }

@media (max-width: 720px) {
  .qd-overlay { padding: 8px 8px 16px; }
  .qd-body { padding: 12px; }
  .qd-top { padding: 12px; }
}
</style>
