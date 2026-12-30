<script setup lang="ts">
import { computed } from 'vue'
// @ts-expect-error VitePress 数据加载器在编译时生成具名导出 data
import { data as curriculumData } from '../../data/curriculum.data'
import type { Track } from '../../data/curriculum'
import { toHref } from '../utils'

const tracks = computed<Track[]>(() => (curriculumData as any)?.tracks ?? curriculumData ?? [])

function firstLesson(t: Track) {
  return t.sections[0]?.chapters[0]
}

const totalChapters = computed(() =>
  tracks.value.reduce((sum, t) => sum + t.sections.reduce((s, sec) => s + sec.chapters.length, 0), 0)
)
</script>

<template>
  <div class="kb-home kb-home--learn">
    <section class="h-hero">
      <p class="h-eyebrow">个人自学知识库 · 纯静态网页阅读 · 适配手机 H5</p>
      <h1>不靠刷题背八股，按文档树把技术栈学会</h1>
      <p class="h-lead">
        从环境搭建、第一行代码和核心概念讲起，每个知识点都有原理解释、可运行的代码示例与动手练习。
        选一个你想学的技术栈，从第 1 章顺序读到项目实战；学完再去自测检验。
      </p>
      <div class="h-cta">
        <a class="h-btn h-btn--primary" :href="toHref('/docs')">打开完整自学文档树 →</a>
        <a class="h-btn" :href="toHref('/roadmap')">查看阶段学习路线</a>
      </div>
      <p class="h-meta">
        当前共 {{ tracks.length }} 大技术栈 · {{ totalChapters }} 章系统课程 · 支持全站内容搜索与章节内小节直达
      </p>
    </section>

    <section class="h-section">
      <div class="h-head">
        <h2>选择技术栈，从第一课开始</h2>
        <a :href="toHref('/docs')" class="h-more">查看全部小节树 →</a>
      </div>
      <div class="h-tracks">
        <article v-for="t in tracks" :key="t.id" class="h-track" :style="{ '--accent': t.accent }">
          <div class="h-track__top">
            <span class="h-track__badge">{{ t.badge }}</span>
            <a class="h-track__name" :href="toHref(t.indexLink)">{{ t.name }}</a>
          </div>
          <p class="h-track__tagline">{{ t.tagline }}</p>
          <div class="h-track__first">
            <span>起步：{{ firstLesson(t)?.text }}</span>
          </div>
          <div class="h-track__actions">
            <a class="h-track__start" :href="toHref(firstLesson(t)?.link || t.indexLink)">从第 1 章学起 →</a>
            <a class="h-track__index" :href="toHref(t.indexLink)">模块文档树</a>
          </div>
        </article>
      </div>
    </section>

    <section class="h-section">
      <div class="h-head"><h2>每个章节怎么学最有效</h2></div>
      <ol class="h-steps">
        <li>
          <strong>1. 按顺序读概念</strong>
          <p>先理解「是什么、为什么这样设计」，不要急着背定义。文中的示意图和对比表帮你建立直觉。</p>
        </li>
        <li>
          <strong>2. 亲手敲一遍代码</strong>
          <p>每章都给了完整可运行的代码与预期输出。关掉网页自己再敲一遍，报错就对照常见坑清单排查。</p>
        </li>
        <li>
          <strong>3. 做章节末尾练习</strong>
          <p>练习题放在每章末尾（附折叠提示思路），独立完成后再展开对照，检验是否真的学会。</p>
        </li>
        <li>
          <strong>4. 需要时再自测</strong>
          <p>正文底部有默认收起的可选自测，题库也保留在站内，随时用来查漏补缺，但不再喧宾夺主。</p>
        </li>
      </ol>
    </section>
  </div>
</template>

<style scoped>
.kb-home--learn {
  max-width: 1060px;
  margin: 0 auto;
  padding: 40px 28px 88px;
}
.h-hero {
  padding: 12px 0 32px;
  border-bottom: 1px solid var(--vp-c-divider);
}
.h-eyebrow {
  margin: 0 0 12px;
  font-size: 12.5px;
  font-weight: 700;
  letter-spacing: 0.06em;
  color: var(--vp-c-brand-1);
}
.h-hero h1 {
  margin: 0 0 16px;
  font-size: clamp(26px, 4.6vw, 40px);
  line-height: 1.2;
  letter-spacing: -0.025em;
  color: var(--vp-c-text-1);
}
.h-lead {
  margin: 0;
  max-width: 780px;
  font-size: 15.5px;
  line-height: 1.85;
  color: var(--vp-c-text-2);
}
.h-cta {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 24px;
}
.h-btn {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  padding: 10px 20px;
  border-radius: 10px;
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg-soft);
  color: var(--vp-c-text-1);
  font-size: 14px;
  font-weight: 650;
  text-decoration: none;
}
.h-btn:hover {
  border-color: var(--vp-c-brand-1);
  color: var(--vp-c-brand-1);
  text-decoration: none;
}
.h-btn--primary {
  background: var(--vp-c-brand-1);
  border-color: var(--vp-c-brand-1);
  color: #fff;
}
.h-btn--primary:hover {
  background: var(--vp-c-brand-2);
  color: #fff;
}
.h-meta {
  margin: 16px 0 0;
  font-size: 12.5px;
  color: var(--vp-c-text-3);
}

.h-section {
  padding-top: 36px;
}
.h-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px 16px;
  margin-bottom: 18px;
}
.h-head h2 {
  margin: 0;
  font-size: 21px;
  font-weight: 700;
  border: none;
  padding: 0;
}
.h-more {
  font-size: 13px;
  font-weight: 600;
  color: var(--vp-c-brand-1);
  text-decoration: none;
}

.h-tracks {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.h-track {
  display: flex;
  flex-direction: column;
  padding: 22px 22px 18px;
  border: 1px solid var(--vp-c-divider);
  border-top: 3px solid var(--accent);
  border-radius: 14px;
  background: var(--vp-c-bg);
}
.h-track:hover {
  box-shadow: var(--kb-shadow-hover, 0 8px 24px -12px rgba(15, 23, 42, 0.16));
}
.h-track__top {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.h-track__badge {
  font-size: 11.5px;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 999px;
  color: var(--accent);
  background: color-mix(in srgb, var(--accent) 12%, transparent);
}
.h-track__name {
  font-size: 19px;
  font-weight: 700;
  color: var(--vp-c-text-1);
  text-decoration: none;
}
.h-track__name:hover {
  color: var(--accent);
}
.h-track__tagline {
  margin: 12px 0 14px;
  font-size: 13.5px;
  line-height: 1.75;
  color: var(--vp-c-text-2);
  flex: 1;
}
.h-track__first {
  font-size: 12.5px;
  color: var(--vp-c-text-3);
  padding: 8px 10px;
  border-radius: 8px;
  background: var(--vp-c-bg-soft);
  margin-bottom: 14px;
  overflow-wrap: anywhere;
}
.h-track__actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.h-track__start {
  font-size: 14px;
  font-weight: 700;
  color: var(--accent);
  text-decoration: none;
}
.h-track__index {
  font-size: 13px;
  color: var(--vp-c-text-2);
  text-decoration: none;
}
.h-track__start:hover,
.h-track__index:hover {
  text-decoration: underline;
}

.h-steps {
  list-style: none;
  padding: 0;
  margin: 0;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}
.h-steps li {
  padding: 18px 20px;
  border-radius: 12px;
  background: var(--vp-c-bg-soft);
}
.h-steps strong {
  font-size: 14.5px;
  color: var(--vp-c-text-1);
}
.h-steps p {
  margin: 8px 0 0;
  font-size: 13px;
  line-height: 1.7;
  color: var(--vp-c-text-2);
}

@media (max-width: 820px) {
  .kb-home--learn {
    padding: 24px 16px 64px;
  }
  .h-tracks,
  .h-steps {
    grid-template-columns: minmax(0, 1fr);
  }
  .h-btn {
    flex: 1 1 auto;
    justify-content: center;
    text-align: center;
  }
}
</style>
