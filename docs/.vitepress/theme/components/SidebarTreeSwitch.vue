<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vitepress'
import { tracks, findTrackForPath } from '../../data/curriculum'
import { toHref } from '../utils'

const route = useRoute()
const activeTrack = computed(() => findTrackForPath(route.path || ''))
</script>

<template>
  <div class="kb-tree-switch">
    <a class="kb-tree-switch__all" :href="toHref('/docs')">
      <span class="kb-tree-switch__icon">☰</span> 全部文档树总目录
    </a>
    <div class="kb-tree-switch__label">切换技术栈</div>
    <div class="kb-tree-switch__pills">
      <a
        v-for="t in tracks"
        :key="t.id"
        :href="toHref(t.indexLink)"
        class="kb-tree-switch__pill"
        :class="{ active: activeTrack?.id === t.id }"
        :style="{ '--pill-accent': t.accent }"
      >{{ t.shortName }}</a>
    </div>
  </div>
</template>

<style scoped>
.kb-tree-switch {
  padding: 4px 0 14px;
  margin-bottom: 12px;
  border-bottom: 1px solid var(--vp-c-divider);
}
.kb-tree-switch__all {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 12px;
  border-radius: 8px;
  background: var(--vp-c-brand-soft);
  color: var(--vp-c-brand-1);
  font-size: 13px;
  font-weight: 650;
  text-decoration: none;
}
.kb-tree-switch__all:hover {
  background: var(--vp-c-brand-1);
  color: #fff;
}
.kb-tree-switch__icon {
  font-size: 14px;
  line-height: 1;
}
.kb-tree-switch__label {
  margin: 10px 0 6px 4px;
  font-size: 11.5px;
  color: var(--vp-c-text-3);
}
.kb-tree-switch__pills {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.kb-tree-switch__pill {
  padding: 4px 10px;
  min-height: 30px;
  display: inline-flex;
  align-items: center;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 600;
  color: var(--vp-c-text-2);
  background: var(--vp-c-bg-soft);
  border: 1px solid var(--vp-c-divider);
  text-decoration: none;
}
.kb-tree-switch__pill:hover {
  color: var(--pill-accent);
  border-color: var(--pill-accent);
}
.kb-tree-switch__pill.active {
  background: var(--pill-accent);
  border-color: var(--pill-accent);
  color: #fff;
}
</style>
