<script setup lang="ts">
import { computed, onMounted, onBeforeUnmount } from 'vue'
import DefaultTheme from 'vitepress/theme'
import { useRoute, withBase } from 'vitepress'
import RelatedQuiz from './components/RelatedQuiz.vue'
import QuickStudyDrawer from './components/QuickStudyDrawer.vue'
import SidebarTreeSwitch from './components/SidebarTreeSwitch.vue'
import LessonNavBar from './components/LessonNavBar.vue'
import ChapterPager from './components/ChapterPager.vue'
import { useTreeSidebar } from './useTreeSidebar'
import { openQuickStudy, sessionState } from '../data/session-store'

useTreeSidebar()
const { Layout } = DefaultTheme
const route = useRoute()

/** 仅在五大专题笔记正文页显示可选的折叠自测（默认收起，不打断阅读） */
const isTopicNote = computed(() => {
  const path = (route.path || '').replace(/\.html$/, '').replace(/\/index$/, '/')
  if (path === '/' || path === '/roadmap' || path === '/docs') return false
  return /^\/(java|gis|cs-basics|frontend|ai)\//.test(path) && !path.endsWith('/')
})

function onGlobalKeydown(e: KeyboardEvent) {
  const target = e.target as HTMLElement | null
  if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) return
  // Alt+S 仍可手动唤起闪卡自测，但不再放在首页与正文显眼主位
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
    <template #sidebar-nav-before>
      <SidebarTreeSwitch />
    </template>
    <template #nav-bar-content-after>
      <a class="kb-nav-docs-btn" :href="withBase('/docs')">
        <span class="kb-nav-docs-btn__icon">☰</span>
        <span class="kb-nav-docs-btn__text">文档树</span>
      </a>
      <button
        type="button"
        class="kb-nav-study-btn"
        title="自测闪卡（Alt+S，Esc 关闭）。纯内存练习，刷新即清零"
        @click="sessionState.lastStudyIds.length ? openQuickStudy('custom', { ids: sessionState.lastStudyIds, title: '再刷上一批' }) : openQuickStudy('random')"
      >
        <span>自测</span>
      </button>
    </template>
    <template #doc-before>
      <LessonNavBar />
    </template>
    <template #doc-after>
      <details v-if="isTopicNote" class="kb-quiz-fold">
        <summary>
          <span>可选自测：用几道相关题检验本章掌握情况</span>
          <small>默认收起 · 点击展开 · 不存进度</small>
        </summary>
        <RelatedQuiz />
      </details>
      <ChapterPager />
    </template>
  </Layout>
  <QuickStudyDrawer />
</template>

<style>
.kb-nav-docs-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  margin-left: 8px;
  padding: 5px 11px;
  border-radius: 8px;
  border: 1px solid var(--vp-c-brand-1);
  background: var(--vp-c-bg);
  color: var(--vp-c-brand-1) !important;
  font-size: 12.5px;
  font-weight: 600;
  line-height: 1.5;
  cursor: pointer;
  white-space: nowrap;
  text-decoration: none;
}
.kb-nav-docs-btn:hover {
  background: var(--vp-c-brand-soft);
}
.kb-nav-docs-btn__icon {
  font-size: 12px;
  line-height: 1;
}
.kb-nav-study-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  margin-left: 6px;
  padding: 5px 10px;
  border-radius: 8px;
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg-soft);
  color: var(--vp-c-text-2) !important;
  font-size: 12px;
  font-weight: 600;
  line-height: 1.5;
  cursor: pointer;
  white-space: nowrap;
}
.kb-nav-study-btn:hover {
  border-color: var(--vp-c-brand-1);
  color: var(--vp-c-brand-1) !important;
}

.kb-quiz-fold {
  margin-top: 32px;
  border: 1px dashed var(--vp-c-divider);
  border-radius: 10px;
  background: var(--vp-c-bg-soft);
  padding: 0 16px;
}
.kb-quiz-fold > summary {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 6px 14px;
  padding: 12px 0;
  cursor: pointer;
  font-size: 13.5px;
  font-weight: 600;
  color: var(--vp-c-text-2);
  user-select: none;
}
.kb-quiz-fold > summary small {
  font-size: 11.5px;
  font-weight: 400;
  color: var(--vp-c-text-3);
}
.kb-quiz-fold .rq-box {
  margin-top: 0;
  margin-bottom: 16px;
}

/* 文档树正文阅读体验增强 */
.vp-doc .content-container {
  min-width: 0;
}
.vp-doc p,
.vp-doc li {
  overflow-wrap: break-word;
  word-break: break-word;
}
.vp-doc h2,
.vp-doc h3 {
  scroll-margin-top: calc(var(--vp-nav-height, 64px) + 16px);
}
.vp-doc img,
.vp-doc video {
  max-width: 100%;
  height: auto;
}
.vp-doc pre code {
  word-break: normal;
  overflow-wrap: normal;
}
/* 代码块与小屏表格防止撑破整页 */
.vp-doc > table {
  display: block;
  width: 100%;
  max-width: 100%;
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
  border-collapse: collapse;
}

@media (max-width: 767px) {
  :root {
    --vp-nav-height: 56px;
  }
  /* 顶栏在窄屏保持一行不折行、不溢出 */
  .VPNavBar .container {
    padding-left: 12px !important;
    padding-right: 12px !important;
    width: 100% !important;
  }
  .VPNavBar .content {
    width: 100% !important;
    min-width: 0;
    padding-left: 0 !important;
    padding-right: 0 !important;
  }
  .VPNavBar .content-body {
    min-width: 0;
    width: auto;
    flex: 1 1 auto;
    justify-content: flex-end;
    padding-left: 4px !important;
    padding-right: 0 !important;
  }
  .VPNavBar .title {
    min-width: 0;
  }
  .VPNavBarTitle .title {
    font-size: 14px;
    max-width: 32vw;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .kb-nav-docs-btn {
    margin-left: 2px;
    padding: 5px 8px;
  }
  .kb-nav-docs-btn__text {
    display: none;
  }
  .kb-nav-docs-btn__icon {
    font-size: 14px;
  }
  .kb-nav-study-btn {
    display: none; /* 手机端自测入口收进正文底部折叠区与侧边栏，顶栏只保留文档树入口，防挤压溢出 */
  }
  .VPNavBarSearch {
    margin-left: 4px;
  }
  .VPLocalNav {
    padding-left: 16px;
    padding-right: 16px;
  }
  /* 正文排版：手机阅读舒适字号与行距 */
  .VPDoc {
    padding: 20px 16px 72px !important;
  }
  .vp-doc {
    font-size: 15.5px;
    line-height: 1.8;
  }
  .vp-doc h1 {
    font-size: 23px !important;
    line-height: 1.35;
    letter-spacing: -0.01em;
    margin-bottom: 14px;
    overflow-wrap: anywhere;
  }
  .vp-doc h2 {
    font-size: 19px !important;
    line-height: 1.45;
    margin-top: 32px !important;
    padding-top: 14px;
  }
  .vp-doc h3 {
    font-size: 16.5px !important;
    line-height: 1.5;
    margin-top: 24px !important;
  }
  .vp-doc p,
  .vp-doc li {
    overflow-wrap: anywhere;
  }
  .vp-doc code {
    font-size: 0.85em;
    padding: 2px 4px;
    word-break: break-word;
    white-space: normal;
  }
  .vp-doc pre {
    margin: 14px -4px;
    border-radius: 10px;
  }
  .vp-doc [class*='language-'] pre {
    padding: 16px 0;
    font-size: 12.5px;
    line-height: 1.65;
    -webkit-overflow-scrolling: touch;
  }
  .vp-doc [class*='language-'] code {
    padding: 0 14px;
    font-size: 12.5px;
    white-space: pre;
  }
  .vp-doc table {
    font-size: 13px;
  }
  .vp-doc th,
  .vp-doc td {
    padding: 8px 10px !important;
  }
  /* 自定义提示框内边距收紧 */
  .vp-doc .custom-block {
    padding: 12px 14px;
    margin: 16px 0;
    border-radius: 8px;
  }
  .vp-doc .custom-block > .custom-block-title {
    margin-bottom: 6px;
  }
  /* 底部上一篇/下一篇按钮全宽防挤压 */
  .VPDocFooter .prev-next {
    grid-template-columns: minmax(0, 1fr) !important;
    gap: 12px;
  }
  /* 移动端左侧抽屉文档树宽度和安全区适配 */
  .VPSidebar {
    width: min(86vw, 320px) !important;
    padding-top: calc(var(--vp-nav-height) + env(safe-area-inset-top, 0px)) !important;
    padding-bottom: env(safe-area-inset-bottom, 0px);
    -webkit-overflow-scrolling: touch;
  }
  .VPSidebar .item .text {
    white-space: normal;
    line-height: 1.45;
  }
  .VPSidebarItem.level-2 > .item .text {
    font-size: 13px;
  }
  .VPSidebarItem.level-3 > .item .text {
    font-size: 12.5px;
  }
  /* 搜索弹窗适配小屏 */
  .VPBackdrop {
    backdrop-filter: none;
  }
  body {
    padding-bottom: env(safe-area-inset-bottom, 0px);
  }
}
</style>
<style>
/* 本篇没有匹配到相关自测题时，隐藏可选自测折叠框（避免出现空壳折叠面板） */
.kb-quiz-fold:not(:has(.rq-box)) {
  display: none;
}
</style>
