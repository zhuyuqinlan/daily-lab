export type Priority = 'P0' | 'P1' | 'P2'
export type Level = '必学' | '选学' | '进阶'
export type StageStatus = 'in-progress' | 'planned' | 'later'

export interface KnowledgePoint {
  id: string
  name: string
  level: Level
  priority: Priority
  /** 前置知识点 id 列表（引用其他 KnowledgePoint.id） */
  deps: string[]
  /** 对应学习笔记链接（站内路径，可带锚点） */
  doc?: string
  /** 补充说明 / 求职取舍理由 */
  note?: string
}

export interface PointGroup {
  title: string
  summary: string
  points: KnowledgePoint[]
}

export interface LearningStage {
  id: string
  number: number
  title: string
  shortTitle: string
  period: string
  status: StageStatus
  statusLabel: string
  color: string
  goal: string
  basis: string
  outcomes: string[]
  weeklyRhythm: {
    theory: string
    practice: string
    interview: string
  }
  deliverables: string[]
  groups: PointGroup[]
  relatedLinks: { text: string; link: string }[]
}

export interface DomainCard {
  id: string
  name: string
  en: string
  badge: string
  color: string
  summary: string
  href: string
  tags: string[]
  docCountLabel: string
  priorityLabel: string
  stageLabel: string
}

export interface RecentNote {
  title: string
  link: string
  category: string
  updated: string
  summary?: string
}

export interface InterviewQuestion {
  /** 全局唯一 ID，如 'gis-proj-01'，用于 URL 锚点、搜索索引与内存闪卡标记 */
  id: string
  question: string
  tags: string[]
  difficulty: '基础' | '高频' | '进阶'
  /** Markdown 答案正文：须包含【参考答案】【原理剖析】与必要的代码块 */
  answer: string
  /** 关联的知识点 ID（对应 roadmap.ts 中 KnowledgePoint.id） */
  relatedPointIds?: string[]
  /** 关联的学习笔记链接 */
  relatedDocs?: { text: string; link: string }[]
}

export interface InterviewSet {
  /** 与文件名一致，如 'gis-basics' */
  slug: string
  title: string
  category: 'gis-cesium' | 'java' | 'cs-basics' | 'frontend-ai'
  description: string
  questions: InterviewQuestion[]
}
