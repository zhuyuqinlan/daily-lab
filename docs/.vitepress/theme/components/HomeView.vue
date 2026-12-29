<script setup lang="ts">
import { computed } from 'vue'
import { stages, domainCards } from '../../data/roadmap'
// @ts-expect-error VitePress createContentLoader 在运行期由插件编译出具名导出 data
import { data as recentNotes } from '../../data/home.data'
import indexData from '../../data/interview-index.json'
import { openQuickStudy, sessionState } from '../../data/session-store'
import { toHref } from '../utils'

const domains = domainCards.slice(0, 6)
const recentList = computed(() => {
  const raw = (recentNotes as any)?.value ?? recentNotes
  return ((raw || []) as { link: string; title: string }[]).slice(0, 5)
})

/** 每个领域卡片一键闪卡抽题（仅当前会话内存，不持久化） */
const categoryByDomain: Record<string, string> = {
  java: 'java',
  gis: 'gis-cesium',
  'cs-basics': 'cs-basics',
  frontend: 'frontend-ai',
  ai: 'frontend-ai'
}

function flashDomain(domainId: string, name: string) {
  const cat = categoryByDomain[domainId]
  const pool = cat
    ? (indexData.questions as { id: string; category: string }[]).filter((q) => q.category === cat)
    : (indexData.questions as { id: string }[])
  openQuickStudy('custom', {
    ids: pool.map((q) => q.id).sort(() => Math.random() - 0.5),
    limit: 12,
    title: `${name} · 随机闪卡`
  })
}
</script>

<template>
  <div class="kb-home">
    <!-- 首页直接给出最常用的三个入口，打开即用，不存任何持久化进度 -->
    <section class="s-dashboard">
      <div class="s-dash-top">
        <h1>个人技术学习知识库</h1>
        <p class="s-lead">以 Java 后端为主线，补强计算机基础，系统整理 GIS 与 Cesium，再深入 AI Agent 工程化。</p>
      </div>

      <div class="s-hero-cards">
        <button type="button" class="s-hero-card hero-primary" @click="openQuickStudy('random', { title: '全站随机闪卡' })">
          <span class="s-hero-card__num">▶</span>
          <span class="s-hero-card__title">随机闪卡自测</span>
          <span class="s-hero-card__go">直接抽 10 题开刷 →</span>
        </button>
        <a class="s-hero-card" :href="toHref('/roadmap')">
          <span class="s-hero-card__title">🧭 学习路线</span>
          <span class="s-hero-card__desc">按阶段顺序系统推进，含前置依赖与笔记直达</span>
          <span class="s-hero-card__go">查看路线 →</span>
        </a>
        <a class="s-hero-card" :href="toHref('/gis/')">
          <span class="s-hero-card__title">🌍 GIS 与 Cesium</span>
          <span class="s-hero-card__desc">坐标系、3D Tiles、空间服务与三维渲染专题</span>
          <span class="s-hero-card__go">进入专题 →</span>
        </a>
        <a class="s-hero-card" :href="toHref('/interview/')">
          <span class="s-hero-card__title">📚 面试八股题库</span>
          <span class="s-hero-card__desc">{{ indexData.total }} 题精解 · {{ indexData.sets.length }} 套题库 · 支持搜索</span>
          <span class="s-hero-card__go">浏览题库 →</span>
        </a>
      </div>

      <p class="s-shortcut-bar">
        任意页面按 <kbd>Alt</kbd> + <kbd>S</kbd> 一键弹出刷题 · 刷题时 <kbd>空格</kbd> 看答案 / 下一题，<kbd>1</kbd> 卡壳（稍后重考）/ <kbd>2</kbd> 答对，<kbd>B</kbd> 收藏，<kbd>Ctrl+Z</kbd> 撤销。
        纯静态网站，不存任何进度数据，随时随地打开即用。
      </p>
    </section>

    <section class="s-section">
      <div class="s-head">
        <h2>专题笔记 · 即学即测</h2>
      </div>
      <div class="s-domains">
        <div v-for="d in domains" :key="d.id" class="s-domain">
          <div class="s-domain__head">
            <a class="s-domain__title" :href="toHref(d.href)">{{ d.name }} →</a>
            <button type="button" class="s-domain-flash" @click="flashDomain(d.id, d.name)">▶ 抽题自测</button>
          </div>
          <p>{{ d.summary }}</p>
        </div>
      </div>
    </section>

    <section class="s-section">
      <div class="s-head">
        <h2>学习路线</h2>
        <a class="s-more" :href="toHref('/roadmap')">查看完整路线与前置依赖 →</a>
      </div>
      <ol class="s-stages">
        <li v-for="s in stages" :key="s.id">
          <a :href="toHref('/roadmap') + '#' + s.id">
            <span class="s-num">{{ s.number }}</span>
            <span class="s-body">
              <strong>{{ s.shortTitle }}</strong>
              <small>{{ s.period }}</small>
            </span>
          </a>
        </li>
      </ol>
    </section>

    <section class="s-section s-split">
      <div>
        <div class="s-head">
          <h2>热门题库直达</h2>
          <a class="s-more" :href="toHref('/interview/')">全部题库 →</a>
        </div>
        <ul class="s-links">
          <li><a :href="toHref('/interview/java/java-basic-collection')">Java 基础、集合与并发八股</a></li>
          <li><a :href="toHref('/interview/java/redis-mq-advanced')">Redis 与消息队列进阶八股</a></li>
          <li><a :href="toHref('/interview/java/distributed-scenario-design')">分布式、微服务与场景设计题</a></li>
          <li><a :href="toHref('/interview/gis-cesium/gis-basics')">GIS 基础与 Cesium 八股</a></li>
          <li><a :href="toHref('/interview/gis-cesium/gis-webgis-engineering-plus')">WebGIS 工程与 Cesium 特效实战新题</a></li>
        </ul>
      </div>
      <div>
        <div class="s-head"><h2>最近更新</h2></div>
        <ul class="s-links">
          <li v-for="n in recentList" :key="n.link"><a :href="toHref(n.link)">{{ n.title }}</a></li>
        </ul>
      </div>
    </section>
  </div>
</template>

<style scoped>
.kb-home { max-width: 1040px; margin: 0 auto; padding: 32px 32px 80px; }
.s-dashboard { padding-bottom: 24px; border-bottom: 1px solid var(--vp-c-divider); }
.s-dash-top h1 { font-size: 32px; font-weight: 700; letter-spacing: -0.6px; margin: 0 0 8px; color: var(--vp-c-text-1); }
.s-lead { font-size: 14.5px; color: var(--vp-c-text-2); margin: 0; }

.s-hero-cards { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; margin-top: 22px; }
.s-hero-card {
  display: flex; flex-direction: column; align-items: flex-start; text-align: left;
  padding: 18px 20px; border-radius: 14px; border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg); color: var(--vp-c-text-1); text-decoration: none;
  cursor: pointer; font-family: inherit; min-height: 122px;
}
.s-hero-card:hover { border-color: var(--vp-c-brand-1); text-decoration: none; }
.s-hero-card.hero-primary { background: var(--vp-c-brand-1); border-color: var(--vp-c-brand-1); color: #fff; }
.s-hero-card__num { font-size: 28px; font-weight: 800; line-height: 1; }
.s-hero-card__title { font-size: 15px; font-weight: 700; margin-top: 8px; }
.s-hero-card__desc { font-size: 12.5px; color: var(--vp-c-text-2); margin-top: 6px; line-height: 1.55; }
.s-hero-card__go { margin-top: auto; padding-top: 12px; font-size: 12.5px; font-weight: 600; color: var(--vp-c-brand-1); }
.s-hero-card.hero-primary .s-hero-card__go { color: #fff; }

.s-shortcut-bar { margin: 14px 0 0; font-size: 12px; color: var(--vp-c-text-3); line-height: 1.8; }
kbd { display: inline-block; padding: 0 5px; border: 1px solid var(--vp-c-divider); border-bottom-width: 2px; border-radius: 4px; background: var(--vp-c-bg-soft); font-family: var(--vp-font-family-mono); font-size: 11px; }

.s-section { padding-top: 34px; }
.s-head { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; flex-wrap: wrap; margin-bottom: 16px; }
.s-head h2 { font-size: 20px; font-weight: 650; margin: 0; border: none; padding: 0; }
.s-more { font-size: 13px; color: var(--vp-c-brand-1); text-decoration: none; }

.s-domains { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
.s-domain { padding: 18px 20px; border: 1px solid var(--vp-c-divider); border-radius: 12px; background: var(--vp-c-bg); }
.s-domain:hover { border-color: var(--vp-c-brand-1); }
.s-domain__head { display: flex; justify-content: space-between; align-items: center; gap: 10px; }
.s-domain__title { font-size: 16px; font-weight: 600; color: var(--vp-c-text-1); text-decoration: none; }
.s-domain__title:hover { color: var(--vp-c-brand-1); }
.s-domain-flash { flex-shrink: 0; border: 1px solid var(--vp-c-brand-soft); background: var(--vp-c-brand-soft); color: var(--vp-c-brand-1); border-radius: 7px; padding: 4px 10px; font-size: 12px; font-weight: 600; cursor: pointer; }
.s-domain-flash:hover { background: var(--vp-c-brand-1); color: #fff; }
.s-domain p { margin: 10px 0 0; font-size: 13px; line-height: 1.7; color: var(--vp-c-text-2); }

.s-stages { list-style: none; padding: 0; margin: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 32px; border-top: 1px solid var(--vp-c-divider); }
.s-stages li { border-bottom: 1px solid var(--vp-c-divider); }
.s-stages a { display: flex; align-items: center; gap: 14px; padding: 13px 4px; text-decoration: none; }
.s-num { font-size: 13px; font-weight: 600; color: var(--vp-c-text-3); font-variant-numeric: tabular-nums; }
.s-body { display: flex; flex-direction: column; gap: 2px; }
.s-body strong { font-size: 14.5px; font-weight: 550; color: var(--vp-c-text-1); }
.s-stages a:hover strong { color: var(--vp-c-brand-1); }
.s-body small { font-size: 12px; color: var(--vp-c-text-3); }

.s-split { display: grid; grid-template-columns: 1fr 1fr; gap: 48px; }
.s-links { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 11px; }
.s-links a { font-size: 14px; color: var(--vp-c-text-2); text-decoration: none; line-height: 1.5; }
.s-links a:hover { color: var(--vp-c-brand-1); }

@media (max-width: 860px) {
  .s-hero-cards { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 720px) {
  .kb-home { padding: 20px 20px 56px; }
  .s-dash-top h1 { font-size: 26px; }
  .s-domains, .s-stages, .s-split { grid-template-columns: 1fr; }
  .s-split { gap: 28px; }
}
</style>
