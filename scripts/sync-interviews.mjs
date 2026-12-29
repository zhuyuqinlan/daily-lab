/**
 * 面试题库同步脚本：
 * 1. 读取 scripts/interviews-data/*.mjs 源文件
 * 2. 校验结构、唯一 id、必备答案小节（参考答案 + 原理剖析）与知识点关联合法性
 * 3. 输出 JSON 到 docs/.vitepress/data/interviews/<slug>.json 供 InterviewBoard 组件懒加载
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { escapeBareAngles } from './markdown-safe.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(__dirname, '..')
const srcDir = path.join(__dirname, 'interviews-data')
const outDir = path.join(rootDir, 'docs', '.vitepress', 'data', 'interviews')
const roadmapTsPath = path.join(rootDir, 'docs', '.vitepress', 'data', 'roadmap.ts')

// 从 roadmap.ts 源码提取所有定义的 KnowledgePoint.id，用于静态校验关联引用正确性
const roadmapSource = fs.readFileSync(roadmapTsPath, 'utf-8')
const knownPointIds = new Set()
for (const m of roadmapSource.matchAll(/\{\s*id:\s*'([^']+)'/g)) {
  knownPointIds.add(m[1])
}
// 注意 stage 也有 id: 'stage-1'，不会与知识点冲突

if (!fs.existsSync(srcDir)) {
  console.error(`找不到题库源目录: ${srcDir}`)
  process.exit(1)
}

fs.mkdirSync(outDir, { recursive: true })

// 清空旧的 JSON 文件避免残留已删除题库
for (const f of fs.readdirSync(outDir)) {
  if (f.endsWith('.json') && f !== 'index.json') fs.unlinkSync(path.join(outDir, f))
}

const files = fs.readdirSync(srcDir).filter((f) => f.endsWith('.mjs')).sort()
const globalIds = new Set()
let totalSets = 0
let totalQuestions = 0
const indexQuestions = []
const setSummaries = []

for (const file of files) {
  const mod = await import(path.join(srcDir, file).replace(/\\/g, '/')).catch(async () => {
    return import('file:///' + path.join(srcDir, file).replace(/\\/g, '/'))
  })
  const sets = mod.sets
  if (!Array.isArray(sets)) {
    throw new Error(`题库文件 ${file} 未导出数组形式的 sets`)
  }

  for (const set of sets) {
    if (!set.slug || !set.title || !Array.isArray(set.questions)) {
      throw new Error(`题库缺少 slug/title/questions 字段: ${JSON.stringify(Object.keys(set))}`)
    }
    for (const q of set.questions) {
      if (!q.id || globalIds.has(q.id)) {
        throw new Error(`重复或缺失的问题 ID: "${q.id}" (${set.slug})`)
      }
      globalIds.add(q.id)

      if (!['基础', '高频', '进阶'].includes(q.difficulty)) {
        throw new Error(`题目 ${q.id} difficulty 非法: ${q.difficulty}`)
      }
      if (typeof q.answer !== 'string' || q.answer.trim().length < 200) {
        throw new Error(`题目 ${q.id} 答案过短或为空，拒绝空洞题目`)
      }
      if (!q.answer.includes('参考答案') || !q.answer.includes('原理剖析')) {
        throw new Error(`题目 ${q.id} 缺少「参考答案」或「原理剖析」小节`)
      }
      if (!q.answer.includes('```')) {
        throw new Error(`题目 ${q.id} 缺少代码/示例代码块`)
      }

      if (Array.isArray(q.relatedPointIds)) {
        for (const pid of q.relatedPointIds) {
          if (!knownPointIds.has(pid)) {
            throw new Error(`题目 ${q.id} 引用了不存在的知识点 ID: "${pid}"（请与 roadmap.ts 对齐）`)
          }
        }
      }
      if (!Array.isArray(q.tags)) {
        q.tags = []
      }
      totalQuestions++
    }

    const safeSet = {
      ...set,
      questions: set.questions.map((q) => ({ ...q, answer: escapeBareAngles(q.answer) })),
    }
    const outFile = path.join(outDir, `${set.slug}.json`)
    fs.writeFileSync(outFile, JSON.stringify(safeSet), 'utf-8')
    totalSets++
    setSummaries.push({ slug: set.slug, title: set.title, category: set.category, count: set.questions.length })
    console.log(`[OK] ${set.slug}: ${set.questions.length} 题 -> ${path.relative(rootDir, outFile)}`)

    // 汇总轻量索引（不含大段代码答案），供自测中心、跨题库搜索与笔记末尾自测推荐懒加载
    for (const q of set.questions) {
      const refMatch = q.answer.match(/###\s*参考答案([\s\S]*?)(?=###|$)/)
      const plainSummary = (refMatch ? refMatch[1] : q.answer.replace(/```[\s\S]*?```/g, ' '))
        .replace(/`([^`]*)`/g, '$1')
        .replace(/^[#>*+\-\s]+/gm, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 360)
      indexQuestions.push({
        id: q.id,
        question: q.question,
        slug: set.slug,
        setTitle: set.title,
        category: set.category,
        tags: q.tags || [],
        difficulty: q.difficulty,
        relatedPointIds: q.relatedPointIds || [],
        relatedDocs: (q.relatedDocs || []).map((d) => ({ text: d.text, link: d.link })),
        summary: plainSummary
      })
    }
  }
}

// 输出轻量跨题库索引（放在 interviews/ 目录外，避免被单题库 glob 误加载），供自测中心与笔记推荐懒加载
const indexFile = path.join(rootDir, 'docs', '.vitepress', 'data', 'interview-index.json')
fs.writeFileSync(
  indexFile,
  JSON.stringify({ updatedAt: new Date().toISOString().slice(0, 10), total: indexQuestions.length, sets: setSummaries, questions: indexQuestions }),
  'utf-8'
)

console.log(`面试题库同步完成：共 ${totalSets} 个题库、${totalQuestions} 道精解题（已生成跨题库索引 interview-index.json），所有关联知识点 ID 校验通过。`)
