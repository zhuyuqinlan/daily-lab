<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import MarkdownIt from 'markdown-it'
import { knowledgeIndex } from '../../data/roadmap'
import {
  sessionState,
  getMark,
  toggleMark,
  isBookmarked,
  toggleBookmark,
  openQuickStudy
} from '../../data/session-store'
import type { InterviewQuestion, InterviewSet } from '../../data/types'
import { stripMarkdown, toHref } from '../utils'

const props = defineProps<{ set: string }>()

const md = new MarkdownIt({ html: false, linkify: true })

const loaders = import.meta.glob('../../data/interviews/*.json') as Record<
  string,
  () => Promise<{ default?: InterviewSet }>
>

const setData = ref<InterviewSet | null>(null)
const loading = ref(true)
const error = ref('')

type StatusFilter = 'all' | 'unmarked' | 'mastered' | 'review'

const keyword = ref('')
const statusFilter = ref<StatusFilter>('all')
const tagFilter = ref('')
const difficultyFilter = ref('')
const pointFilter = ref('')
const openMap = ref<Record<string, boolean>>({})
/** 盲测模式：列表默认只显示题干，点击核对答案才展开 */
const quizMode = ref(false)
const quizRevealed = ref<Record<string, boolean>>({})
const randomSeed = ref(0)

const VALID_STATUS: StatusFilter[] = ['all', 'unmarked', 'mastered', 'review']

async function loadSet(slug: string) {
  loading.value = true
  error.value = ''
  setData.value = null
  try {
    const loader = loaders[`../../data/interviews/${slug}.json`]
    if (!loader) {
      error.value = `未找到题库文件：${slug}.json`
      loading.value = false
      return
    }
    const res = (await loader()) as { default?: InterviewSet } | InterviewSet
    const data = ((res as { default?: InterviewSet }).default || res) as InterviewSet
    if (!data || !Array.isArray(data.questions)) {
      error.value = '题库数据格式不正确（缺少 questions 数组）。'
    } else {
      setData.value = data
      applyUrlQuery()
    }
  } catch (e) {
    error.value = `题库加载失败：${(e as Error)?.message || '未知错误'}`
  } finally {
    loading.value = false
  }
}

let lastLocKey = ''
let locTimer: number | undefined

function applyUrlQuery() {
  if (typeof window === 'undefined' || !questions.value.length) return
  const params = new URLSearchParams(window.location.search)
  const hashId = decodeURIComponent(window.location.hash.replace(/^#/, ''))
  const qid = params.get('qid') || (hashId && questions.value.some((q) => q.id === hashId) ? hashId : null)
  const tag = params.get('tag')
  const kw = params.get('q')
  const st = params.get('status') as StatusFilter | null
  const pt = params.get('point')

  if (tag) tagFilter.value = tag
  if (kw) keyword.value = kw
  if (pt) pointFilter.value = pt
  if (st && VALID_STATUS.includes(st)) statusFilter.value = st

  if (qid && questions.value.some((q) => q.id === qid)) {
    keyword.value = ''
    tagFilter.value = ''
    difficultyFilter.value = ''
    statusFilter.value = 'all'
    pointFilter.value = ''
    quizMode.value = false
    openMap.value = { ...openMap.value, [qid]: true }
    window.setTimeout(() => {
      const el = document.getElementById(qid)
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 150)
  }
}

onMounted(() => {
  lastLocKey = location.pathname + location.search + location.hash
  loadSet(props.set)
  locTimer = window.setInterval(() => {
    const cur = location.pathname + location.search + location.hash
    if (cur !== lastLocKey) {
      lastLocKey = cur
      applyUrlQuery()
    }
  }, 350)
})

onBeforeUnmount(() => {
  if (locTimer) window.clearInterval(locTimer)
})

watch(
  () => props.set,
  (slug) => {
    if (slug) loadSet(slug)
  }
)

const questions = computed<InterviewQuestion[]>(() => setData.value?.questions || [])
const totalCount = computed(() => questions.value.length)

const statusCounts = computed(() => {
  let mastered = 0
  let review = 0
  for (const q of questions.value) {
    const s = getMark(q.id)
    if (s === 'mastered') mastered++
    else if (s === 'review') review++
  }
  return { mastered, review, unmarked: Math.max(0, totalCount.value - mastered - review) }
})

const allTags = computed(() => {
  const set = new Set<string>()
  for (const q of questions.value) for (const t of q.tags || []) set.add(t)
  return [...set]
})

const searchIndex = computed(() => {
  const map: Record<string, string> = {}
  for (const q of questions.value) {
    map[q.id] = `${q.question} ${(q.tags || []).join(' ')} ${stripMarkdown(q.answer || '')}`.toLowerCase()
  }
  return map
})

const filtered = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  let list = questions.value.filter((q) => {
    const st = getMark(q.id)
    if (statusFilter.value === 'unmarked' && st) return false
    if (statusFilter.value === 'mastered' && st !== 'mastered') return false
    if (statusFilter.value === 'review' && st !== 'review') return false
    if (tagFilter.value && !(q.tags || []).includes(tagFilter.value)) return false
    if (difficultyFilter.value && q.difficulty !== difficultyFilter.value) return false
    if (pointFilter.value && !(q.relatedPointIds || []).includes(pointFilter.value)) return false
    if (kw && !searchIndex.value[q.id]?.includes(kw)) return false
    return true
  })
  if (randomSeed.value > 0) {
    const seed = randomSeed.value
    const hashOrder = (id: string) => {
      let h = seed + 17
      for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0
      return h
    }
    list = [...list].sort((a, b) => hashOrder(a.id) - hashOrder(b.id))
  }
  return list
})

const hasFilter = computed(
  () =>
    !!keyword.value.trim() ||
    statusFilter.value !== 'all' ||
    !!tagFilter.value ||
    !!difficultyFilter.value ||
    !!pointFilter.value ||
    randomSeed.value > 0
)

function clearFilters() {
  keyword.value = ''
  statusFilter.value = 'all'
  tagFilter.value = ''
  difficultyFilter.value = ''
  pointFilter.value = ''
  randomSeed.value = 0
}

function isOpen(id: string) {
  return quizMode.value ? false : !!openMap.value[id]
}

function toggleOpen(id: string) {
  openMap.value = { ...openMap.value, [id]: !openMap.value[id] }
}

function expandAll() {
  const next: Record<string, boolean> = {}
  for (const q of filtered.value) next[q.id] = true
  openMap.value = next
}

function collapseAll() {
  openMap.value = {}
}

const answerHtml = computed(() => {
  const map: Record<string, string> = {}
  for (const q of questions.value) map[q.id] = md.render(q.answer || '')
  return map
})

function onQuizToggle(event: Event, id: string) {
  const details = event.target as HTMLDetailsElement
  if (details.open && !quizRevealed.value[id]) {
    quizRevealed.value = { ...quizRevealed.value, [id]: true }
  }
}

function relatedPoints(q: InterviewQuestion) {
  return (q.relatedPointIds || []).map((id) => {
    const item = knowledgeIndex[id]
    return item ? { id, name: item.name, doc: item.doc, found: true } : { id, name: id, doc: undefined, found: false }
  })
}

const statusTabs: { key: StatusFilter; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'unmarked', label: '未练' },
  { key: 'review', label: '卡壳' },
  { key: 'mastered', label: '已掌握' }
]

const difficulties = ['基础', '高频', '进阶']

function flashIds(ids: string[], label?: string) {
  openQuickStudy('custom', {
    ids,
    limit: ids.length,
    title: label || `${setData.value?.title || '本题库'} · 闪卡练习`
  })
}

function flashFiltered() {
  flashIds(filtered.value.map((q) => q.id))
}

function flashRandom(size: number) {
  const ids = questions.value.map((q) => q.id)
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[ids[i], ids[j]] = [ids[j], ids[i]]
  }
  openQuickStudy('custom', { ids, limit: size, title: `${setData.value?.title || ''} · 随机 ${size} 题` })
}

/** 列表盲测模式：保持当前筛选顺序，可点「打乱顺序」 */
function shuffleListOrder() {
  randomSeed.value = Date.now() % 1000000
  quizRevealed.value = {}
}
</script>

<template>
  <div class="kb-board">
    <template v-if="loading">
      <div v-for="i in 3" :key="i" class="kb-skeleton">
        <div class="kb-skeleton__line" />
        <div class="kb-skeleton__line" />
      </div>
    </template>

    <div v-else-if="error" class="kb-empty">
      <p style="margin: 0 0 10px">{{ error }}</p>
      <button type="button" class="kb-mini-btn" @click="loadSet(props.set)">重新加载</button>
    </div>

    <template v-else-if="setData">
      <header class="kb-board__head">
        <h1 class="kb-board__title">{{ setData.title }}</h1>
        <p class="kb-board__desc">共 {{ totalCount }} 题 · 每题含参考答案、原理剖析与代码示例。打开即看，不记录打卡。</p>
      </header>

      <!-- 一行式主操作 -->
      <div class="kb-primary-bar">
        <button type="button" class="kb-primary-btn" :disabled="!filtered.length" @click="flashFiltered">
          ▶ 闪卡刷当前题（{{ filtered.length }}）
        </button>
        <button type="button" class="kb-sec-btn" @click="flashRandom(10)">🎲 随机 10 题</button>
        <button type="button" class="kb-sec-btn" @click="flashRandom(20)">抽 20 题</button>
        <button
          type="button"
          class="kb-sec-btn"
          :class="{ active: quizMode }"
          @click="quizMode = !quizMode"
          :title="quizMode ? '退出列表盲测模式' : '在列表中隐藏答案，逐题口述核对'"
        >
          {{ quizMode ? '退出列表盲测' : '列表盲测模式' }}
        </button>
        <span class="kb-local-hint">纯本地内存练习 · 不写存储 · 刷新清零</span>
      </div>

      <!-- 工具栏 -->
      <div class="kb-board__toolbar">
        <div class="kb-search">
          <input v-model="keyword" type="search" placeholder="搜索题目、标签或答案…" aria-label="搜索题目" />
        </div>

        <div class="kb-seg" role="group" aria-label="练习标记筛选">
          <button
            v-for="tab in statusTabs"
            :key="tab.key"
            type="button"
            :class="{ 'is-active': statusFilter === tab.key }"
            @click="statusFilter = tab.key"
          >{{ tab.label }}</button>
        </div>

        <select v-model="difficultyFilter" class="kb-select" aria-label="难度筛选">
          <option value="">全部难度</option>
          <option v-for="d in difficulties" :key="d" :value="d">{{ d }}</option>
        </select>

        <select v-model="tagFilter" class="kb-select" aria-label="标签筛选">
          <option value="">全部标签</option>
          <option v-for="t in allTags" :key="t" :value="t">{{ t }}</option>
        </select>

        <template v-if="!quizMode">
          <button type="button" class="kb-mini-btn" @click="expandAll">展开</button>
          <button type="button" class="kb-mini-btn" @click="collapseAll">收起</button>
        </template>
        <button v-else type="button" class="kb-mini-btn" @click="shuffleListOrder">打乱顺序</button>
        <button v-if="hasFilter" type="button" class="kb-mini-btn" @click="clearFilters">重置</button>
        <span v-if="pointFilter" class="kb-chip">
          知识点筛选中
          <button type="button" class="kb-inline-close" @click="pointFilter = ''" aria-label="清除知识点筛选">×</button>
        </span>
      </div>

      <div v-if="quizMode" class="kb-quiz-hint">
        先口述再看答案，卡壳题点「卡壳 ↻」后可在本页顶部「本次卡壳」筛选集中重刷（仅本次页面内有效）。
      </div>

      <!-- 列表盲测卡片 -->
      <template v-if="quizMode">
        <article v-for="q in filtered" :key="'quiz-' + q.id" class="kb-q kb-quiz-card">
          <div class="kb-quiz-card__head">
            <span class="kb-diff" :class="`kb-diff--${q.difficulty}`">{{ q.difficulty }}</span>
            <strong class="kb-quiz-card__title">{{ q.question }}</strong>
          </div>
          <details class="kb-quiz-details" @toggle="onQuizToggle($event, q.id)">
            <summary>核对参考答案与原理</summary>
            <div v-if="quizRevealed[q.id]" class="kb-answer-body" v-html="answerHtml[q.id]" />
          </details>
          <div v-if="quizRevealed[q.id]" class="kb-q__actions">
            <button type="button" class="kb-status-btn" :class="{ 'is-mastered': getMark(q.id) === 'mastered' }" @click="toggleMark(q.id, 'mastered')">答对 ✓</button>
            <button type="button" class="kb-status-btn" :class="{ 'is-review': getMark(q.id) === 'review' }" @click="toggleMark(q.id, 'review')">卡壳 ↻</button>
          </div>
        </article>
        <div v-if="!filtered.length" class="kb-empty"><p>没有符合条件的题目。</p></div>
      </template>

      <!-- 列表浏览模式 -->
      <template v-else>
        <div v-if="!filtered.length" class="kb-empty">
          <p style="margin: 0 0 12px">没有匹配的题目，换个关键词或重置筛选试试。</p>
          <button type="button" class="kb-mini-btn" @click="clearFilters">清除筛选条件</button>
        </div>

        <article
          v-for="q in filtered"
          :key="q.id"
          :id="q.id"
          class="kb-q"
          :class="{ 'is-open': isOpen(q.id) }"
        >
          <button type="button" class="kb-q__head" @click="toggleOpen(q.id)">
            <span
              class="kb-q__dot"
              :class="{
                'kb-q__dot--mastered': getMark(q.id) === 'mastered',
                'kb-q__dot--review': getMark(q.id) === 'review'
              }"
            />
            <span class="kb-q__main">
              <span class="kb-q__title">{{ q.question }}</span>
              <span class="kb-q__meta">
                <span class="kb-diff" :class="`kb-diff--${q.difficulty}`">{{ q.difficulty }}</span>
                <span v-for="t in (q.tags || []).slice(0, 3)" :key="t" class="kb-chip">{{ t }}</span>
                <span v-if="getMark(q.id) === 'review'" class="kb-due-text">本次卡壳</span>
              </span>
            </span>
            <span class="kb-q__caret" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6" /></svg>
            </span>
          </button>

          <div v-if="isOpen(q.id)" class="kb-q__body">
            <div class="kb-answer-body" v-html="answerHtml[q.id]" />

            <div v-if="relatedPoints(q).length || (q.relatedDocs || []).length" class="kb-q__related">
              <span>关联：</span>
              <template v-for="p in relatedPoints(q)" :key="p.id">
                <a v-if="p.doc" class="kb-rel-chip" :href="toHref(p.doc)">{{ p.name }}</a>
                <span v-else class="kb-rel-chip kb-rel-chip--plain">{{ p.name }}</span>
              </template>
              <template v-for="(d, i) in (q.relatedDocs || [])" :key="i">
                <a class="kb-rel-chip kb-rel-chip--doc" :href="toHref(d.link)">{{ d.text || '阅读笔记' }} →</a>
              </template>
            </div>

            <div class="kb-q__actions">
              <button
                type="button"
                class="kb-status-btn"
                :class="{ 'is-mastered': getMark(q.id) === 'mastered' }"
                title="本次会话内标记为已掌握（再次点击取消）"
                @click="toggleMark(q.id, 'mastered')"
              >{{ getMark(q.id) === 'mastered' ? '已掌握 ✓' : '答对了 ✓' }}</button>
              <button
                type="button"
                class="kb-status-btn"
                :class="{ 'is-review': getMark(q.id) === 'review' }"
                title="本次会话内标记为卡壳（再次点击取消）"
                @click="toggleMark(q.id, 'review')"
              >{{ getMark(q.id) === 'review' ? '已标卡壳 ↻' : '卡壳了 ↻' }}</button>
              <button
                type="button"
                class="kb-star-btn"
                :class="{ 'is-on': isBookmarked(q.id) }"
                @click="toggleBookmark(q.id)"
              >{{ isBookmarked(q.id) ? '★ 已收藏' : '☆ 收藏' }}</button>
              <button type="button" class="kb-single-flash" @click="flashIds([q.id], q.question.slice(0, 20) + '…')">单题闪卡</button>
            </div>
          </div>
        </article>
      </template>

      <p class="kb-board__foot">这是纯静态网站：练习标记与筛选仅保留在当前页面内存中，不写入 localStorage，刷新即清零，随时随地打开都能直接用。</p>
    </template>
  </div>
</template>

<style scoped>
.kb-primary-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin: 12px 0;
  padding: 12px 14px;
  border-radius: 12px;
  border: 1px solid var(--vp-c-brand-1);
  background: var(--vp-c-brand-soft);
}
.kb-primary-btn {
  border: 1px solid var(--vp-c-brand-1);
  background: var(--vp-c-brand-1);
  color: #fff;
  border-radius: 8px;
  padding: 8px 16px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
}
.kb-primary-btn:disabled { opacity: 0.5; cursor: not-allowed; }
.kb-sec-btn {
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg);
  color: var(--vp-c-text-1);
  border-radius: 8px;
  padding: 7px 12px;
  font-size: 13px;
  cursor: pointer;
}
.kb-sec-btn:hover, .kb-sec-btn.active { border-color: var(--vp-c-brand-1); color: var(--vp-c-brand-1); }
.kb-local-hint { margin-left: auto; font-size: 11.5px; color: var(--vp-c-text-3); }
.kb-star-btn {
  border: 1px solid var(--kb-border-strong);
  background: var(--kb-card-bg-elevated);
  color: var(--kb-muted);
  border-radius: 10px;
  min-height: 38px;
  padding: 0 14px;
  font-size: 13px;
  cursor: pointer;
}
.kb-star-btn.is-on { color: #d97706; border-color: rgba(217, 119, 6, 0.45); background: rgba(217, 119, 6, 0.08); }
.kb-single-flash { border: none; background: none; color: var(--vp-c-brand-1); font-size: 12.5px; cursor: pointer; margin-left: auto; }
</style>
