<script setup lang="ts">
import { computed, onMounted, onBeforeUnmount } from 'vue'
import DefaultTheme from 'vitepress/theme'
import { useRoute } from 'vitepress'
import RelatedQuiz from './components/RelatedQuiz.vue'
import QuickStudyDrawer from './components/QuickStudyDrawer.vue'
import { openQuickStudy, sessionState } from '../data/session-store'

const { Layout } = DefaultTheme
const route = useRoute()

/** 仅在五大专题笔记正文页显示「学完即测」 */
const isTopicNote = computed(() => {
  const path = (route.path || '').replace(/\.html$/, '').replace(/\/index$/, '/')
  if (path === '/' || path === '/roadmap') return false
  return /^\/(java|gis|cs-basics|frontend|ai)\//.test(path) && !path.endsWith('/')
})

function onGlobalKeydown(e: KeyboardEvent) {
  const target = e.target as HTMLElement | null
  if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) return
  // Alt+S 任意页面一键弹出闪卡，无需跳页
  if (e.altKey && e.key.toLowerCase() === 's') {
    e.preventDefault()
    openQuickStudy('random')
  }
}

onMounted(() => {
  window.addEventListener('keydown', onGlobalKeydown)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onGlobalKeydown)
})
</script>

<template>
  <Layout>
    <template #nav-bar-content-after>
      <button
        type="button"
        class="kb-nav-study-btn"
        title="一键打开闪卡自测（Alt+S，Esc 关闭）。纯内存练习，刷新即清零"
        @click="sessionState.lastStudyIds.length ? openQuickStudy('custom', { ids: sessionState.lastStudyIds, title: '再刷上一批' }) : openQuickStudy('random')"
      >
        <span class="kb-nav-study-btn__icon">▶</span>
        <span>刷题</span>
      </button>
    </template>
    <template #doc-after>
      <RelatedQuiz v-if="isTopicNote" />
    </template>
  </Layout>
  <QuickStudyDrawer />
</template>

<style>
.kb-nav-study-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  margin-left: 8px;
  padding: 5px 12px;
  border-radius: 999px;
  border: 1px solid var(--vp-c-brand-1);
  background: var(--vp-c-brand-1);
  color: #fff !important;
  font-size: 12.5px;
  font-weight: 600;
  line-height: 1.5;
  cursor: pointer;
  white-space: nowrap;
}
.kb-nav-study-btn:hover { opacity: 0.9; color: #fff !important; }
.kb-nav-study-btn__icon { font-size: 10px; }
@media (max-width: 480px) {
  .kb-nav-study-btn { padding: 4px 9px; margin-left: 2px; }
}
</style>
