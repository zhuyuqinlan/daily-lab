<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useData } from 'vitepress'
// @ts-expect-error VitePress 数据加载器在编译时生成具名导出 data
import { data as curriculumData } from '../../data/curriculum.data'
import { pageKey, findTrackForPath, flatChapters, type Track, type Chapter } from '../../data/curriculum'
import { toHref } from '../utils'

const route = useRoute()
const { page } = useData()

const tracks = computed<Track[]>(() => (curriculumData as any)?.tracks ?? curriculumData ?? [])

const current = computed(() => {
  const key = pageKey(route.path || '')
  for (const t of tracks.value) {
    const chapters = flatChapters(t)
    const idx = chapters.findIndex((c) => pageKey(c.link) === key)
    if (idx !== -1) {
      const total = chapters.length
      let found: Chapter | undefined
      for (const sec of t.sections) {
        found = sec.chapters.find((c) => pageKey(c.link) === key)
        if (found) break
      }
      const section = t.sections.find((sec) => sec.chapters.some((c) => pageKey(c.link) === key))
      return {
        track: t,
        index: idx,
        total,
        prev: idx > 0 ? chapters[idx - 1] : undefined,
        next: idx < total - 1 ? chapters[idx + 1] : undefined,
        chapter: found,
        sectionText: section?.text || '',
      }
    }
  }
  return null
})

/** 如果是技术栈首页（/java/ 等），也给出第一条「开始第 1 课」入口 */
const trackHome = computed(() => {
  const t = findTrackForPath(route.path || '')
  if (!t) return null
  const key = pageKey(route.path || '')
  if (key !== pageKey(t.indexLink)) return null
  const chapters = flatChapters(t)
  return { track: t, first: chapters[0] }
})

const headings = computed(() => {
  if (!current.value?.chapter) return []
  return current.value.chapter.children || []
})

// 避免未使用告警（page 用于触发响应式更新）
void page
</script>

<template>
  <div v-if="current" class="lesson-bar">
    <nav class="lesson-crumb" aria-label="文档树位置">
      <a :href="toHref('/docs')">文档树</a>
      <span class="sep">/</span>
      <a :href="toHref(current.track.indexLink)" :style="{ color: current.track.accent }">{{ current.track.name }}</a>
      <span class="sep">/</span>
      <span class="crumb-stage">{{ current.sectionText }}</span>
    </nav>
    <div class="lesson-bar__row">
      <span class="lesson-progress">本章位置：第 {{ current.index + 1 }} / {{ current.total }} 章</span>
      <details v-if="headings.length" class="lesson-subtoc">
        <summary>本章知识点小节（{{ headings.length }}）</summary>
        <ul>
          <li v-for="h in headings" :key="h.link">
            <a :href="toHref(h.link)">{{ h.text }}</a>
          </li>
        </ul>
      </details>
    </div>
  </div>
  <div v-else-if="trackHome" class="lesson-bar lesson-bar--home">
    <span>已打开 <strong>{{ trackHome.track.name }}</strong> 导读页。零基础建议直接按顺序阅读第 1 章，或在左侧文档树点击任意章节。</span>
    <a class="lesson-start-btn" :style="{ background: trackHome.track.accent }" :href="toHref(trackHome.first.link)">
      从第 1 章开始学 →
    </a>
  </div>
</template>

<style scoped>
.lesson-bar {
  margin-bottom: 22px;
  padding: 14px 16px;
  border-radius: 10px;
  background: var(--vp-c-bg-soft);
  border: 1px solid var(--vp-c-divider);
}
.lesson-crumb {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  font-size: 12.5px;
  line-height: 1.5;
  margin-bottom: 8px;
}
.lesson-crumb a {
  color: var(--vp-c-text-2);
  text-decoration: none;
  font-weight: 600;
}
.lesson-crumb a:hover {
  text-decoration: underline;
}
.lesson-crumb .sep {
  color: var(--vp-c-text-3);
}
.crumb-stage {
  color: var(--vp-c-text-3);
}
.lesson-bar__row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.lesson-progress {
  font-size: 12px;
  color: var(--vp-c-text-3);
  font-variant-numeric: tabular-nums;
}
.lesson-subtoc {
  position: relative;
  font-size: 12.5px;
}
.lesson-subtoc summary {
  cursor: pointer;
  font-weight: 600;
  color: var(--vp-c-brand-1);
  padding: 4px 8px;
  border-radius: 6px;
  background: var(--vp-c-bg);
  border: 1px solid var(--vp-c-divider);
  list-style: none;
  user-select: none;
}
.lesson-subtoc summary::-webkit-details-marker {
  display: none;
}
.lesson-subtoc summary::before {
  content: '☰ ';
}
.lesson-subtoc ul {
  list-style: none;
  margin: 8px 0 0;
  padding: 10px 12px;
  background: var(--vp-c-bg);
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  display: flex;
  flex-wrap: wrap;
  gap: 6px 16px;
  max-width: 640px;
}
.lesson-subtoc li {
  margin: 0;
}
.lesson-subtoc li a {
  font-size: 12.5px;
  line-height: 1.6;
  color: var(--vp-c-text-2);
  text-decoration: none;
}
.lesson-subtoc li a:hover {
  color: var(--vp-c-brand-1);
}
.lesson-bar--home {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  font-size: 13px;
  line-height: 1.6;
  color: var(--vp-c-text-2);
}
.lesson-start-btn {
  display: inline-flex;
  align-items: center;
  min-height: 40px;
  padding: 8px 16px;
  border-radius: 8px;
  color: #fff;
  font-size: 13px;
  font-weight: 650;
  text-decoration: none;
  white-space: nowrap;
}
@media (max-width: 767px) {
  .lesson-bar {
    padding: 12px;
    margin-bottom: 16px;
  }
  .lesson-bar__row {
    align-items: flex-start;
  }
  .lesson-subtoc summary {
    display: inline-flex;
    align-items: center;
    min-height: 36px;
    padding: 6px 12px;
  }
}
</style>
