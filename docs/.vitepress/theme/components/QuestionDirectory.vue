<script setup lang="ts">
import { computed } from 'vue'
import indexData from '../../data/interview-index.json'
import { openQuickStudy } from '../../data/session-store'
import { toHref } from '../utils'

const props = defineProps<{ category?: string }>()

const sets = indexData.sets as { slug: string; title: string; category: string; count: number }[]

const categoryLabels: Record<string, string> = {
  java: 'Java 后端',
  'gis-cesium': 'GIS / Cesium（差异化重点）',
  'cs-basics': '计算机基础',
  'frontend-ai': '前端与 AI Agent'
}

const categoryOrder = ['java', 'gis-cesium', 'cs-basics', 'frontend-ai']

const statsLabel = computed(() => {
  const filtered = props.category ? sets.filter((s) => s.category === props.category) : sets
  const total = filtered.reduce((acc, s) => acc + s.count, 0)
  return `共 ${filtered.length} 套题库 · ${total} 道精解题`
})

const groups = computed(() => {
  const filtered = props.category ? sets.filter((s) => s.category === props.category) : sets
  return categoryOrder
    .filter((cat) => filtered.some((s) => s.category === cat))
    .map((cat) => ({
      label: categoryLabels[cat] || cat,
      items: filtered
        .filter((s) => s.category === cat)
        .map((s) => {
          const qs = indexData.questions.filter((q) => q.slug === s.slug)
          return {
            ...s,
            href: `/interview/${s.category}/${s.slug}`,
            questionIds: qs.map((q) => q.id),
            topTags: Array.from(new Set(qs.flatMap((q) => q.tags || []))).slice(0, 6)
          }
        })
    }))
})

function flashSet(item: { title: string; questionIds: string[] }) {
  openQuickStudy('custom', {
    ids: item.questionIds,
    limit: item.questionIds.length,
    title: `${item.title} · 闪卡练习`
  })
}
</script>

<template>
  <div class="qd">
    <p class="qd-stats">{{ statsLabel }}</p>
    <div v-for="g in groups" :key="g.label" class="qd-group">
      <h3 class="qd-group__title">{{ g.label }}</h3>
      <div class="qd-grid">
        <div v-for="item in g.items" :key="item.slug" class="qd-card">
          <div class="qd-card__top">
            <a class="qd-card__title" :href="toHref(item.href)">{{ item.title }} →</a>
            <button type="button" class="qd-flash-btn" @click="flashSet(item)">▶ 刷题</button>
          </div>
          <p class="qd-card__meta">共 {{ item.count }} 题 · 点标题看列表，点「刷题」直接弹窗闪卡</p>
          <div class="qd-tags">
            <span v-for="t in item.topTags" :key="t" class="qd-tag">{{ t }}</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.qd { margin: 16px 0 24px; }
.qd-stats { margin: 0 0 12px; font-size: 13.5px; font-weight: 600; color: var(--vp-c-text-2); }
.qd-group { margin-bottom: 22px; }
.qd-group__title { font-size: 18px; font-weight: 650; margin: 20px 0 12px; border: none; padding: 0; }
.qd-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.qd-card { border: 1px solid var(--vp-c-divider); border-radius: 10px; padding: 16px 18px; background: var(--vp-c-bg); }
.qd-card:hover { border-color: var(--vp-c-brand-1); }
.qd-card__top { display: flex; justify-content: space-between; align-items: center; gap: 10px; }
.qd-card__title { font-size: 14.5px; font-weight: 600; color: var(--vp-c-text-1); text-decoration: none; }
.qd-card__title:hover { color: var(--vp-c-brand-1); }
.qd-flash-btn { flex-shrink: 0; border: 1px solid var(--vp-c-brand-soft); background: var(--vp-c-brand-soft); color: var(--vp-c-brand-1); border-radius: 7px; padding: 3px 10px; font-size: 12px; font-weight: 600; cursor: pointer; }
.qd-flash-btn:hover { background: var(--vp-c-brand-1); color: #fff; }
.qd-card__meta { margin: 8px 0 10px; font-size: 12px; color: var(--vp-c-text-3); }
.qd-tags { display: flex; flex-wrap: wrap; gap: 6px; }
.qd-tag { font-size: 11.5px; color: var(--vp-c-text-2); background: var(--vp-c-bg-soft); padding: 2px 8px; border-radius: 999px; }
@media (max-width: 720px) { .qd-grid { grid-template-columns: 1fr; } }
</style>
