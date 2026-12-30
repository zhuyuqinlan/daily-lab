<script setup lang="ts">
import { computed, ref } from 'vue'
// @ts-expect-error VitePress 数据加载器在编译时生成具名导出 data
import { data as curriculum } from '../../data/curriculum.data'
import type { Track } from '../../data/curriculum'
import { toHref } from '../utils'

const tracks = computed<Track[]>(() => (curriculum as any)?.tracks ?? curriculum ?? [])
const activeTrackId = ref<string>('all')
const keyword = ref('')
const expanded = ref<Record<string, boolean>>({})

function isExpanded(trackId: string): boolean {
  if (keyword.value.trim()) return true
  return expanded.value[trackId] !== false
}

function toggleTrack(trackId: string) {
  expanded.value[trackId] = !isExpanded(trackId)
}

function setTrackFilter(id: string) {
  activeTrackId.value = id
}

function chapterMatches(ch: { text: string; desc: string; children?: { text: string }[] }): boolean {
  const kw = keyword.value.trim().toLowerCase()
  if (!kw) return true
  return (
    ch.text.toLowerCase().includes(kw) ||
    ch.desc.toLowerCase().includes(kw) ||
    (ch.children || []).some((s) => s.text.toLowerCase().includes(kw))
  )
}

const visibleTracks = computed(() => {
  const list = tracks.value.filter((t) => activeTrackId.value === 'all' || t.id === activeTrackId.value)
  if (!keyword.value.trim()) return list.map((t) => ({ ...t, matchedCount: null as number | null }))
  return list
    .map((t) => {
      let count = 0
      const sections = t.sections
        .map((s) => {
          const chapters = s.chapters.filter((c) => chapterMatches(c))
          count += chapters.length
          return { ...s, chapters }
        })
        .filter((s) => s.chapters.length > 0)
      return { ...t, sections, matchedCount: count }
    })
    .filter((t) => t.sections.length > 0)
})

const totalChapters = computed(() =>
  tracks.value.reduce((sum, t) => sum + t.sections.reduce((s, sec) => s + sec.chapters.length, 0), 0)
)
const totalSubPoints = computed(() =>
  tracks.value.reduce(
    (sum, t) =>
      sum +
      t.sections.reduce(
        (s, sec) => s + sec.chapters.reduce((c, ch) => c + (ch.children?.length || 0), 0),
        0
      ),
    0
  )
)

/** 从当前章的子节中筛出搜索命中的小节（有关键词时） */
function visibleChildren(ch: { children?: { text: string; link: string }[] }) {
  const kw = keyword.value.trim().toLowerCase()
  if (!kw || !ch.children) return ch.children || []
  return ch.children.filter((c) => c.text.toLowerCase().includes(kw))
}
</script>

<template>
  <div class="dt-explorer">
    <header class="dt-hero">
      <p class="dt-eyebrow">自学文档树 · Curriculum Tree</p>
      <h1>按文档树系统学习，打开网页就能学会</h1>
      <p class="dt-lead">
        五大技术栈按「前置知识 → 核心概念 → 可运行代码示例 → 动手练习」编排。建议选一个方向按章节顺序往下读，
        卡壳时通过本页关键词或右上角搜索定位具体小节。面试题只是学完后的检验工具，不再是主线。
      </p>
      <div class="dt-stats">
        <span><strong>{{ tracks.length }}</strong> 大技术栈</span>
        <span><strong>{{ totalChapters }}</strong> 章系统教程</span>
        <span><strong>{{ totalSubPoints }}</strong> 个小节知识点</span>
        <span>纯静态阅读 · 手机 / 平板 / 电脑自适应</span>
      </div>
    </header>

    <div class="dt-toolbar">
      <div class="dt-tabs" role="tablist" aria-label="技术栈筛选">
        <button
          type="button"
          class="dt-tab"
          :class="{ active: activeTrackId === 'all' }"
          @click="setTrackFilter('all')"
        >全部技术栈</button>
        <button
          v-for="t in tracks"
          :key="t.id"
          type="button"
          class="dt-tab"
          :class="{ active: activeTrackId === t.id }"
          :style="activeTrackId === t.id ? { '--tab-accent': t.accent } : {}"
          @click="setTrackFilter(t.id)"
        >{{ t.shortName }}</button>
      </div>
      <div class="dt-search-wrap">
        <input
          v-model="keyword"
          type="search"
          class="dt-search"
          placeholder="筛选知识点，如：HashMap、闭包、投影、Promise、Docker…"
          aria-label="筛选知识点"
        />
        <button v-if="keyword" type="button" class="dt-clear" @click="keyword = ''">清除</button>
      </div>
    </div>

    <p v-if="keyword && visibleTracks.length" class="dt-filter-tip">
      关键词「{{ keyword.trim() }}」命中 {{ visibleTracks.reduce((s, t) => s + (t.matchedCount || 0), 0) }} 章相关内容
    </p>

    <section
      v-for="t in visibleTracks"
      :key="t.id"
      class="dt-track"
      :style="{ '--track-accent': t.accent }"
    >
      <div class="dt-track__head">
        <button type="button" class="dt-track__toggle" :aria-expanded="isExpanded(t.id)" @click="toggleTrack(t.id)">
          <span class="dt-caret" :class="{ open: isExpanded(t.id) }">▸</span>
          <span class="dt-badge">{{ t.badge }}</span>
          <h2>{{ t.name }}</h2>
          <span class="dt-count" v-if="t.matchedCount !== null">命中 {{ t.matchedCount }} 章</span>
        </button>
        <a :href="toHref(t.indexLink)" class="dt-index-link">模块导读页 →</a>
      </div>
      <p class="dt-tagline">{{ t.tagline }}</p>

      <div v-show="isExpanded(t.id)" class="dt-tree">
        <div v-for="sec in t.sections" :key="sec.text" class="dt-section">
          <h3 class="dt-section__title"><span class="dt-folder">▾</span> {{ sec.text }}</h3>
          <ol class="dt-chapters">
            <li v-for="ch in sec.chapters" :key="ch.link" class="dt-chapter">
              <a class="dt-chapter__title" :href="toHref(ch.link)">{{ ch.text }}</a>
              <p class="dt-chapter__desc">{{ ch.desc }}</p>
              <ul v-if="visibleChildren(ch).length" class="dt-sublist">
                <li v-for="sub in visibleChildren(ch)" :key="sub.link">
                  <a :href="toHref(sub.link)">{{ sub.text }}</a>
                </li>
              </ul>
            </li>
          </ol>
        </div>
      </div>
    </section>

    <div v-if="keyword && !visibleTracks.length" class="dt-empty">
      没有找到包含「{{ keyword.trim() }}」的章节。试试更短的关键词（如「索引」「坐标」「组件」），或使用右上角全站搜索（含正文内容检索）。
    </div>

    <section class="dt-extra">
      <h2>学完之后：自测与综合项目（可选）</h2>
      <p>题库只用来检验掌握程度，建议在读完对应阶段教程后再去自测，不必先刷题。</p>
      <div class="dt-extra__links">
        <a :href="toHref('/roadmap')">六阶段整体学习路线图</a>
        <a :href="toHref('/projects/')">综合项目实战（Java+GIS、高并发、AI 空间问答）</a>
        <a :href="toHref('/interview/')">面试题库总览（自测用）</a>
      </div>
    </section>
  </div>
</template>

<style scoped>
.dt-explorer {
  max-width: 1080px;
  margin: 0 auto;
  padding: 32px 24px 80px;
}
.dt-eyebrow {
  font-size: 12.5px;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: var(--vp-c-brand-1);
  margin: 0 0 8px;
}
.dt-hero h1 {
  font-size: clamp(24px, 4vw, 36px);
  line-height: 1.25;
  letter-spacing: -0.02em;
  margin: 0 0 14px;
  border: none;
  padding: 0;
  color: var(--vp-c-text-1);
}
.dt-lead {
  font-size: 15px;
  line-height: 1.8;
  color: var(--vp-c-text-2);
  margin: 0 0 18px;
  max-width: 860px;
}
.dt-stats {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 18px;
  font-size: 12.5px;
  color: var(--vp-c-text-3);
  padding-bottom: 20px;
  border-bottom: 1px solid var(--vp-c-divider);
}
.dt-stats strong {
  color: var(--vp-c-brand-1);
  font-size: 16px;
  margin-right: 3px;
}

.dt-toolbar {
  position: sticky;
  top: var(--vp-nav-height, 64px);
  z-index: 10;
  background: var(--vp-c-bg);
  padding: 14px 0 10px;
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid var(--vp-c-divider);
}
.dt-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.dt-tab {
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg);
  color: var(--vp-c-text-2);
  border-radius: 999px;
  padding: 7px 14px;
  min-height: 40px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}
.dt-tab.active {
  background: var(--tab-accent, var(--vp-c-brand-1));
  border-color: var(--tab-accent, var(--vp-c-brand-1));
  color: #fff;
}
.dt-search-wrap {
  position: relative;
  flex: 1 1 260px;
  max-width: 420px;
}
.dt-search {
  width: 100%;
  box-sizing: border-box;
  padding: 9px 52px 9px 12px;
  border-radius: 9px;
  border: 1px solid var(--vp-c-border);
  background: var(--vp-c-bg-soft);
  color: var(--vp-c-text-1);
  font-size: 13.5px;
}
.dt-search:focus {
  outline: none;
  border-color: var(--vp-c-brand-1);
  background: var(--vp-c-bg);
}
.dt-clear {
  position: absolute;
  right: 6px;
  top: 50%;
  transform: translateY(-50%);
  border: none;
  background: none;
  color: var(--vp-c-brand-1);
  font-size: 12px;
  cursor: pointer;
  padding: 6px;
}
.dt-filter-tip {
  font-size: 12.5px;
  color: var(--vp-c-text-3);
  margin: 10px 0 0;
}

.dt-track {
  margin-top: 28px;
  padding: 22px 24px;
  border: 1px solid var(--vp-c-divider);
  border-top: 3px solid var(--track-accent);
  border-radius: 14px;
  background: var(--vp-c-bg);
}
.dt-track__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}
.dt-track__toggle {
  display: flex;
  align-items: center;
  gap: 10px;
  background: none;
  border: none;
  padding: 4px 0;
  cursor: pointer;
  text-align: left;
  color: var(--vp-c-text-1);
}
.dt-track__toggle h2 {
  font-size: 20px;
  margin: 0;
  border: none;
  padding: 0;
  letter-spacing: 0;
}
.dt-caret {
  display: inline-block;
  font-size: 16px;
  color: var(--vp-c-text-3);
  transition: transform 0.18s ease;
}
.dt-caret.open {
  transform: rotate(90deg);
}
.dt-badge {
  font-size: 11.5px;
  font-weight: 600;
  padding: 3px 9px;
  border-radius: 999px;
  color: var(--track-accent);
  background: color-mix(in srgb, var(--track-accent) 12%, transparent);
}
.dt-count {
  font-size: 12px;
  color: var(--vp-c-text-3);
}
.dt-index-link {
  font-size: 13px;
  font-weight: 600;
  color: var(--track-accent);
  text-decoration: none;
}
.dt-tagline {
  margin: 8px 0 18px 26px;
  font-size: 13.5px;
  line-height: 1.7;
  color: var(--vp-c-text-2);
}

.dt-tree {
  margin-left: 8px;
  padding-left: 16px;
  border-left: 2px solid var(--vp-c-divider);
}
.dt-section + .dt-section {
  margin-top: 22px;
}
.dt-section__title {
  margin: 0 0 10px;
  font-size: 15px;
  font-weight: 700;
  color: var(--vp-c-text-1);
  border: none;
  padding: 0;
}
.dt-folder {
  color: var(--track-accent);
  font-weight: 400;
}
.dt-chapters {
  list-style: none;
  padding: 0;
  margin: 0;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 12px;
}
.dt-chapter {
  padding: 14px 16px;
  border-radius: 10px;
  background: var(--vp-c-bg-soft);
  border: 1px solid var(--vp-c-divider);
  min-width: 0;
}
.dt-chapter__title {
  font-size: 14.5px;
  font-weight: 650;
  color: var(--vp-c-text-1);
  text-decoration: none;
  line-height: 1.45;
}
.dt-chapter__title:hover {
  color: var(--track-accent);
  text-decoration: underline;
}
.dt-chapter__desc {
  margin: 6px 0 8px;
  font-size: 12.5px;
  line-height: 1.65;
  color: var(--vp-c-text-2);
}
.dt-sublist {
  list-style: none;
  padding: 8px 0 0;
  margin: 0;
  border-top: 1px dashed var(--vp-c-divider);
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.dt-sublist a {
  font-size: 12.5px;
  line-height: 1.5;
  color: var(--vp-c-text-2);
  text-decoration: none;
}
.dt-sublist a::before {
  content: '└ ';
  color: var(--vp-c-text-3);
}
.dt-sublist a:hover {
  color: var(--track-accent);
}

.dt-empty {
  margin-top: 28px;
  padding: 24px;
  text-align: center;
  border-radius: 12px;
  background: var(--vp-c-bg-soft);
  color: var(--vp-c-text-2);
  font-size: 14px;
}
.dt-extra {
  margin-top: 32px;
  padding: 20px 24px;
  border-radius: 12px;
  background: var(--vp-c-bg-soft);
}
.dt-extra h2 {
  margin: 0 0 8px;
  font-size: 17px;
  border: none;
  padding: 0;
}
.dt-extra p {
  margin: 0 0 12px;
  font-size: 13px;
  color: var(--vp-c-text-2);
}
.dt-extra__links {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 22px;
}
.dt-extra__links a {
  font-size: 13.5px;
  font-weight: 600;
  color: var(--vp-c-brand-1);
  text-decoration: none;
}
.dt-extra__links a:hover {
  text-decoration: underline;
}

@media (max-width: 768px) {
  .dt-explorer {
    padding: 20px 16px 56px;
  }
  .dt-track {
    padding: 16px;
  }
  .dt-track__toggle {
    flex-wrap: wrap;
    gap: 6px 8px;
  }
  .dt-track__toggle h2 {
    font-size: 18px;
    flex-basis: calc(100% - 24px);
    margin-left: 24px;
  }
  .dt-tagline {
    margin-left: 0;
  }
  .dt-tree {
    margin-left: 2px;
    padding-left: 10px;
  }
  .dt-chapters {
    grid-template-columns: minmax(0, 1fr);
  }
  .dt-tab {
    flex: 1 1 auto;
    padding: 8px 10px;
  }
  .dt-toolbar {
    position: static;
  }
}
</style>
