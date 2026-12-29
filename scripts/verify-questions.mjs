/**
 * 题库索引与题目内容完整性单元自测（纯 Node，无浏览器存储依赖）。
 * 运行：node scripts/verify-questions.mjs
 */
import assert from 'node:assert/strict'
import fs from 'node:fs'

const idx = JSON.parse(fs.readFileSync('docs/.vitepress/data/interview-index.json', 'utf-8'))

assert.ok(Array.isArray(idx.questions) && idx.questions.length > 0, '题库索引不能为空')
assert.equal(idx.questions.length, idx.total, '索引 total 必须等于 questions 实际长度')

const uniqueIds = new Set(idx.questions.map((q) => q.id))
assert.equal(uniqueIds.size, idx.total, '题库索引 id 必须全局唯一')

const allSlugs = new Set(idx.sets.map((s) => s.slug))
assert.equal(allSlugs.size, idx.sets.length, '题库 slug 必须唯一')

for (const q of idx.questions) {
  assert.ok(allSlugs.has(q.slug), `题目 ${q.id} 引用的题库 slug ${q.slug} 不存在`)
  assert.ok(q.summary && q.summary.length > 20, `题目 ${q.id} 索引摘要过短`)
}

// 校验实际题库文件中的参考答案与原理剖析齐全
for (const s of idx.sets) {
  const file = `docs/.vitepress/data/interviews/${s.slug}.json`
  const data = JSON.parse(fs.readFileSync(file, 'utf-8'))
  assert.equal(data.questions.length, s.count, `题库 ${s.slug} 数量与索引不一致`)
  for (const q of data.questions) {
    assert.ok(q.answer && q.answer.includes('### 参考答案'), `题目 ${q.id} 缺少参考答案`)
    assert.ok(q.answer.includes('### 原理剖析'), `题目 ${q.id} 缺少原理剖析`)
  }
}

// 校验无状态抽题逻辑（纯函数）
const { shuffleList } = await import('../docs/.vitepress/data/session-store.ts')
const src = [1, 2, 3, 4, 5]
const shuffled = shuffleList(src)
assert.equal(shuffled.length, src.length)
assert.deepEqual([...shuffled].sort(), [...src].sort(), '洗牌结果必须包含全部原元素且不重复')
assert.deepEqual(src, [1, 2, 3, 4, 5], '洗牌不应修改原数组')

console.log(`自测全部通过：题库索引完整性与参考答案规范（共 ${idx.total} 题、${idx.sets.length} 套）、无状态洗牌函数全部校验通过。`)
