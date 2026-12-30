<script setup lang="ts">
import { ref } from 'vue'
import { stages, knowledgeIndex } from '../../data/roadmap'
import indexData from '../../data/interview-index.json'
import { openQuickStudy } from '../../data/session-store'
import { toHref } from '../utils'

/** 展开状态仅保留在当前页面内存，刷新即收起，不持久化 */
const expandedStages = ref<Record<string, boolean>>({})

function toggleStage(id: string) {
  expandedStages.value[id] = !expandedStages.value[id]
}

/** 预计算每个知识点关联的题目 ID */
const pointQuestionIds: Record<string, string[]> = {}
for (const pointId of Object.keys(knowledgeIndex)) {
  pointQuestionIds[pointId] = indexData.questions
    .filter((q) => (q.relatedPointIds || []).includes(pointId))
    .map((q) => q.id)
}

function stageQuestionIds(stageId: string): string[] {
  const stage = stages.find((s) => s.id === stageId)
  if (!stage) return []
  const ids = new Set<string>()
  for (const g of stage.groups) {
    for (const p of g.points) {
      for (const qid of pointQuestionIds[p.id] || []) ids.add(qid)
    }
  }
  return [...ids]
}

function flashStage(stageId: string) {
  const ids = stageQuestionIds(stageId)
  const stage = stages.find((s) => s.id === stageId)
  openQuickStudy('custom', {
    ids: ids.sort(() => Math.random() - 0.5),
    limit: Math.min(ids.length, 15),
    title: `${stage?.shortTitle || '本阶段'} · 关联面试题`
  })
}

function flashPoint(pointId: string, name: string) {
  const ids = pointQuestionIds[pointId] || []
  if (!ids.length) return
  openQuickStudy('custom', { ids, limit: ids.length, title: `${name} · 相关题` })
}
</script>

<template>
  <div class="rm">
    <header class="rm-head">
      <div class="rm-head__row">
        <h1>学习路线</h1>
        <div class="rm-head__btns">
          <button
            type="button"
            class="rm-mini-btn"
            @click="stages.forEach((s) => (expandedStages[s.id] = true))"
          >展开全部</button>
          <button type="button" class="rm-mini-btn" @click="expandedStages = {}">全部收起</button>
        </div>
      </div>
      <p class="rm-lead">
        主线顺序：Java 与计算机基础 → Spring/数据库/缓存消息 → 高并发、微服务与云原生 → 项目与面试冲刺；GIS 与 Cesium 作为独立重点并行，前端体系穿插补强，AI Agent 与 MCP 新规范后期集中突破。
        点「▶ 刷题」可在当前页直接自测对应关联题，纯内存练习不打卡。
      </p>
    </header>

    <ol class="rm-list">
      <li v-for="stage in stages" :key="stage.id" :id="stage.id" class="rm-item">
        <div class="rm-marker"><span>{{ stage.number }}</span></div>

        <div class="rm-card">
          <div class="rm-card__head">
            <h2>{{ stage.shortTitle }}</h2>
            <span class="rm-status" :style="{ color: stage.color }">{{ stage.statusLabel }}</span>
          </div>
          <p class="rm-period">{{ stage.period }}</p>
          <p class="rm-goal">{{ stage.goal }}</p>

          <div class="rm-rhythm">
            <p><strong>理论：</strong>{{ stage.weeklyRhythm.theory }}</p>
            <p><strong>实践：</strong>{{ stage.weeklyRhythm.practice }}</p>
            <p><strong>检验：</strong>{{ stage.weeklyRhythm.interview }}</p>
          </div>

          <div class="rm-groups">
            <div v-for="g in stage.groups" :key="g.title" class="rm-group">
              <strong>{{ g.title }}</strong>
              <p class="rm-group__desc">{{ g.summary }}</p>
            </div>
          </div>

          <div class="rm-actions">
            <button
              v-if="stageQuestionIds(stage.id).length"
              type="button"
              class="rm-flash-btn"
              @click="flashStage(stage.id)"
            >▶ 闪卡自测本阶段（{{ stageQuestionIds(stage.id).length }} 题关联池）</button>
            <button type="button" class="rm-link" @click="toggleStage(stage.id)">
              {{ expandedStages[stage.id] ? '收起知识点与依赖 ▲' : '展开知识点与前置依赖 ▼' }}
            </button>
            <a v-for="l in stage.relatedLinks" :key="l.link" class="rm-doc-link" :href="toHref(l.link)">{{ l.text }} →</a>
          </div>

          <div v-if="expandedStages[stage.id]" class="rm-detail">
            <div v-for="g in stage.groups" :key="g.title" class="rm-detail__group">
              <h3>{{ g.title }}</h3>
              <ul>
                <li v-for="p in g.points" :key="p.id">
                  <span class="rm-prio" :data-p="p.priority">{{ p.priority }}</span>
                  <a v-if="p.doc" :href="toHref(p.doc)">{{ p.name }}</a>
                  <span v-else>{{ p.name }}</span>
                  <button
                    v-if="(pointQuestionIds[p.id] || []).length"
                    type="button"
                    class="rm-quiz-jump"
                    @click="flashPoint(p.id, p.name)"
                  >▶ 刷关联题（{{ pointQuestionIds[p.id].length }}）</button>
                  <small v-if="p.note">{{ p.note }}</small>
                  <div v-if="p.deps && p.deps.length" class="rm-deps">
                    前置依赖：
                    <template v-for="(dep, i) in p.deps" :key="dep">
                      {{ i > 0 ? '、' : '' }}<a :href="toHref(knowledgeIndex[dep]?.doc || '#')">{{ knowledgeIndex[dep]?.name || dep }}</a>
                    </template>
                  </div>
                </li>
              </ul>
            </div>

            <div v-if="stage.outcomes.length" class="rm-outcomes">
              <strong>阶段验收标准（能独立做到再推进下一阶段）：</strong>
              <ul><li v-for="o in stage.outcomes" :key="o">{{ o }}</li></ul>
            </div>
            <div v-if="stage.deliverables.length" class="rm-outcomes">
              <strong>阶段产出物（写进简历/作品集的证据）：</strong>
              <ul><li v-for="d in stage.deliverables" :key="d">{{ d }}</li></ul>
            </div>
          </div>
        </div>
      </li>
    </ol>
  </div>
</template>

<style scoped>
.rm { max-width: 960px; margin: 0 auto; padding: 32px 32px 80px; }
.rm-head { padding-bottom: 22px; margin-bottom: 8px; }
.rm-head__row { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; }
.rm-head h1 { font-size: 32px; font-weight: 700; margin: 0; letter-spacing: -0.5px; }
.rm-lead { font-size: 14px; line-height: 1.8; color: var(--vp-c-text-2); margin: 10px 0 0; }
.rm-head__btns { display: flex; gap: 8px; }
.rm-mini-btn { border: 1px solid var(--vp-c-divider); background: var(--vp-c-bg); color: var(--vp-c-text-2); border-radius: 8px; padding: 5px 10px; font-size: 12px; cursor: pointer; }

.rm-list { list-style: none; margin: 0; padding: 0; position: relative; }
.rm-item { display: grid; grid-template-columns: 36px minmax(0, 1fr); gap: 16px; padding-bottom: 22px; position: relative; }
.rm-item:not(:last-child)::before { content: ''; position: absolute; left: 17px; top: 36px; bottom: 0; width: 1px; background: var(--vp-c-divider); }
.rm-marker { display: flex; justify-content: center; }
.rm-marker span { width: 34px; height: 34px; border-radius: 50%; background: var(--vp-c-bg-soft); border: 1px solid var(--vp-c-divider); color: var(--vp-c-text-2); font-size: 14px; font-weight: 600; display: flex; align-items: center; justify-content: center; z-index: 1; }

.rm-card { border: 1px solid var(--vp-c-divider); border-radius: 14px; padding: 20px 24px; background: var(--vp-c-bg); }
.rm-card__head { display: flex; justify-content: space-between; align-items: baseline; flex-wrap: wrap; gap: 8px; }
.rm-card__head h2 { margin: 0; font-size: 18px; font-weight: 650; border: none; padding: 0; }
.rm-status { font-size: 12px; font-weight: 600; }
.rm-period { font-size: 12.5px; color: var(--vp-c-text-3); margin: 6px 0 8px; }
.rm-goal { margin: 0 0 12px; font-size: 14px; line-height: 1.75; color: var(--vp-c-text-2); }

.rm-rhythm { margin-bottom: 12px; padding: 10px 14px; border: 1px dashed var(--vp-c-divider); border-radius: 10px; font-size: 12.5px; line-height: 1.7; color: var(--vp-c-text-2); }
.rm-rhythm p { margin: 2px 0; }

.rm-groups { display: flex; flex-direction: column; gap: 6px; padding: 10px 14px; background: var(--vp-c-bg-soft); border-radius: 10px; }
.rm-group { font-size: 12.5px; line-height: 1.6; }
.rm-group strong { color: var(--vp-c-text-1); font-weight: 600; margin-right: 8px; }
.rm-group__desc { display: inline; margin: 0; font-size: 12px; color: var(--vp-c-text-3); }

.rm-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; margin-top: 14px; }
.rm-flash-btn { border: 1px solid var(--vp-c-brand-1); background: var(--vp-c-brand-soft); color: var(--vp-c-brand-1); border-radius: 8px; padding: 6px 12px; font-size: 12.5px; font-weight: 600; cursor: pointer; }
.rm-flash-btn:hover { background: var(--vp-c-brand-1); color: #fff; }
.rm-link { background: none; border: none; padding: 0; font-size: 12.5px; font-weight: 500; color: var(--vp-c-text-2); cursor: pointer; }
.rm-doc-link { font-size: 12px; color: var(--vp-c-text-3); text-decoration: none; }
.rm-doc-link:hover { color: var(--vp-c-brand-1); }

.rm-detail { margin-top: 16px; padding-top: 14px; border-top: 1px solid var(--vp-c-divider); display: flex; flex-direction: column; gap: 14px; }
.rm-detail__group h3 { margin: 0 0 8px; font-size: 14px; border: none; padding: 0; }
.rm-detail__group ul { margin: 0; padding-left: 18px; }
.rm-detail__group li { font-size: 13px; line-height: 1.85; margin-bottom: 4px; }
.rm-detail__group a { color: var(--vp-c-brand-1); text-decoration: none; }
.rm-quiz-jump { margin-left: 10px; font-size: 12px; border: none; background: var(--vp-c-brand-soft); color: var(--vp-c-brand-1); border-radius: 6px; padding: 1px 8px; cursor: pointer; white-space: nowrap; }
.rm-detail__group small { color: var(--vp-c-text-3); margin-left: 8px; font-size: 11.5px; }

.rm-prio { display: inline-block; font-size: 11px; font-weight: 700; padding: 0 6px; border-radius: 4px; margin-right: 6px; background: var(--vp-c-bg-soft); color: var(--vp-c-text-3); }
.rm-prio[data-p='P0'] { background: rgba(220, 38, 38, 0.1); color: #dc2626; }
.rm-prio[data-p='P1'] { background: rgba(37, 99, 235, 0.1); color: #2563eb; }
.rm-deps { font-size: 12px; color: var(--vp-c-text-3); }
.rm-deps a { font-size: 12px; }
.rm-outcomes { margin: 0; font-size: 12.5px; color: var(--vp-c-text-2); line-height: 1.7; }
.rm-outcomes ul { margin: 6px 0 0; padding-left: 20px; }

@media (max-width: 720px) {
  .rm { padding: 20px 16px 56px; }
  .rm-item { grid-template-columns: 28px minmax(0, 1fr); gap: 10px; }
  .rm-item:not(:last-child)::before { left: 13px; }
  .rm-marker span { width: 28px; height: 28px; font-size: 12px; }
  .rm-card { padding: 16px; }
}
</style>
