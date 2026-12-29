<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vitepress'
import indexData from '../../data/interview-index.json'
import { stages } from '../../data/roadmap'
import { openQuickStudy } from '../../data/session-store'
import { toHref } from '../utils'

/**
 * 专题笔记末尾「相关自测题」：纯内存、原地弹窗闪卡，不用跳转页面也不存进度。
 */
const route = useRoute()
const props = defineProps<{ pointId?: string }>()

interface IndexQuestion {
  id: string
  question: string
  slug: string
  setTitle: string
  category: string
  difficulty: string
  relatedPointIds?: string[]
  relatedDocs?: { text: string; link: string }[]
}

const questions = indexData.questions as IndexQuestion[]

const currentPagePath = computed(() => {
  if (props.pointId) return ''
  const path = (route.path || '').replace(/\.html$/, '').replace(/\/index$/, '/').replace(/\/$/, '')
  return path || '/'
})

const matchedPointIds = computed(() => {
  if (props.pointId) return [props.pointId]
  const cur = currentPagePath.value
  const ids: string[] = []
  for (const stage of stages) {
    for (const group of stage.groups) {
      for (const point of group.points) {
        if (!point.doc) continue
        const docPath = point.doc.split('#')[0].replace(/\/index$/, '/').replace(/\/$/, '') || '/'
        if (docPath === cur) ids.push(point.id)
      }
    }
  }
  return ids
})

const related = computed(() => {
  const ids = new Set(matchedPointIds.value)
  const cur = currentPagePath.value
  if (!ids.size && !cur) return []
  const matched: { q: IndexQuestion; score: number }[] = []
  for (const q of questions) {
    let score = 0
    for (const pid of q.relatedPointIds || []) if (ids.has(pid)) score += 3
    for (const d of q.relatedDocs || []) {
      const docPath = (d.link || '').split('#')[0].replace(/\/index$/, '/').replace(/\/$/, '') || '/'
      if (cur && docPath === cur) score += 1
    }
    if (score > 0) matched.push({ q, score })
  }
  matched.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score
    const order = { 基础: 1, 高频: 2, 进阶: 3 }
    return (order[b.q.difficulty as keyof typeof order] || 0) - (order[a.q.difficulty as keyof typeof order] || 0)
  })
  return matched.slice(0, 6).map((m) => m.q)
})

function flashRelated(shuffle = false) {
  const ids = related.value.map((q) => q.id)
  openQuickStudy('custom', {
    ids: shuffle ? ids.sort(() => Math.random() - 0.5) : ids,
    limit: ids.length,
    title: '本篇笔记 · 相关自测闪卡'
  })
}
</script>

<template>
  <section v-if="related.length" class="rq-box">
    <div class="rq-head">
      <div>
        <h2 class="rq-title">学完即测：相关高频面试题</h2>
        <p class="rq-tip">不用跳转页面，直接弹窗闪卡先口述再核对答案（纯内存练习，不存进度）。</p>
      </div>
      <div class="rq-actions">
        <button type="button" class="rq-btn primary" @click="flashRelated(false)">▶ 闪卡自测（{{ related.length }} 题）</button>
        <button type="button" class="rq-btn" @click="flashRelated(true)">🎲 打乱顺序</button>
      </div>
    </div>
    <ul class="rq-list">
      <li v-for="q in related" :key="q.id">
        <a :href="toHref(`/interview/${q.category}/${q.slug}?qid=${q.id}`)">{{ q.question }}</a>
        <span class="rq-tag" :class="`is-${q.difficulty}`">{{ q.difficulty }}</span>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.rq-box { margin-top: 40px; padding: 20px 22px; border: 1px solid var(--vp-c-divider); border-left: 3px solid var(--vp-c-brand-1); border-radius: 10px; background: var(--vp-c-bg-soft); }
.rq-head { display: flex; justify-content: space-between; align-items: center; gap: 14px; flex-wrap: wrap; }
.rq-title { margin: 0; font-size: 16.5px; font-weight: 650; border: none; padding: 0; letter-spacing: 0; }
.rq-tip { margin: 6px 0 0; font-size: 12.5px; color: var(--vp-c-text-3); }
.rq-actions { display: flex; gap: 8px; flex-wrap: wrap; }
.rq-btn { border: 1px solid var(--vp-c-brand-1); background: var(--vp-c-bg); color: var(--vp-c-brand-1); border-radius: 8px; padding: 7px 13px; font-size: 12.5px; font-weight: 600; cursor: pointer; }
.rq-btn.primary { background: var(--vp-c-brand-1); color: #fff; }
.rq-btn:hover { opacity: 0.9; }
.rq-list { list-style: none; padding: 12px 0 0; margin: 14px 0 0; border-top: 1px solid var(--vp-c-divider); display: flex; flex-direction: column; gap: 8px; }
.rq-list li { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; line-height: 1.55; font-size: 13.5px; }
.rq-list a { color: var(--vp-c-text-1); text-decoration: none; }
.rq-list a:hover { color: var(--vp-c-brand-1); text-decoration: underline; }
.rq-tag { flex-shrink: 0; font-size: 11px; padding: 1px 7px; border-radius: 999px; background: var(--vp-c-bg); color: var(--vp-c-text-2); border: 1px solid var(--vp-c-divider); }
.rq-tag.is-基础 { color: #059669; border-color: rgba(5, 150, 105, 0.3); }
.rq-tag.is-高频 { color: #d97706; border-color: rgba(217, 119, 6, 0.3); }
.rq-tag.is-进阶 { color: #7c3aed; border-color: rgba(124, 58, 237, 0.3); }
</style>
