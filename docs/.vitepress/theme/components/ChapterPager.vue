<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vitepress'
// @ts-expect-error VitePress 数据加载器在编译时生成具名导出 data
import { data as curriculumData } from '../../data/curriculum.data'
import { pageKey, flatChapters, type Track } from '../../data/curriculum'
import { toHref } from '../utils'

const route = useRoute()
const tracks = computed<Track[]>(() => (curriculumData as any)?.tracks ?? curriculumData ?? [])

const pager = computed(() => {
  const key = pageKey(route.path || '')
  for (const t of tracks.value) {
    const list = flatChapters(t)
    const idx = list.findIndex((c) => pageKey(c.link) === key)
    if (idx !== -1) {
      return {
        track: t,
        prev: idx > 0 ? list[idx - 1] : undefined,
        next: idx < list.length - 1 ? list[idx + 1] : undefined,
        backLink: t.indexLink,
        backText: `返回 ${t.name} 文档树导读`,
      }
    }
  }
  return null
})
</script>

<template>
  <nav v-if="pager" class="chapter-pager" aria-label="章节顺序导航">
    <div class="chapter-pager__grid">
      <a v-if="pager.prev" class="chapter-pager__card prev" :href="toHref(pager.prev.link)">
        <span class="chapter-pager__label">上一章</span>
        <span class="chapter-pager__title">{{ pager.prev.text }}</span>
      </a>
      <a v-else class="chapter-pager__card prev" :href="toHref(pager.backLink)">
        <span class="chapter-pager__label">起步入口</span>
        <span class="chapter-pager__title">{{ pager.backText }}</span>
      </a>

      <a v-if="pager.next" class="chapter-pager__card next" :href="toHref(pager.next.link)">
        <span class="chapter-pager__label">下一章</span>
        <span class="chapter-pager__title">{{ pager.next.text }}</span>
      </a>
      <a v-else class="chapter-pager__card next" :href="toHref('/docs')">
        <span class="chapter-pager__label">本技术栈已读完</span>
        <span class="chapter-pager__title">去自学总目录挑下一个技术栈 →</span>
      </a>
    </div>
  </nav>
</template>

<style scoped>
.chapter-pager {
  margin-top: 56px;
}
.chapter-pager__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}
.chapter-pager__card {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 14px 16px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 10px;
  text-decoration: none;
  min-width: 0;
  background: var(--vp-c-bg);
}
.chapter-pager__card:hover {
  border-color: var(--vp-c-brand-1);
  text-decoration: none;
}
.chapter-pager__card.next {
  text-align: right;
}
.chapter-pager__label {
  font-size: 12px;
  font-weight: 500;
  color: var(--vp-c-text-2);
}
.chapter-pager__title {
  font-size: 14px;
  font-weight: 650;
  line-height: 1.45;
  color: var(--vp-c-brand-1);
  overflow-wrap: anywhere;
}
@media (max-width: 639px) {
  .chapter-pager {
    margin-top: 36px;
  }
  .chapter-pager__grid {
    grid-template-columns: minmax(0, 1fr);
    gap: 10px;
  }
  .chapter-pager__card.next {
    text-align: left;
  }
}
</style>
