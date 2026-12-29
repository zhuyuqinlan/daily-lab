import fs from 'node:fs'
import path from 'node:path'
import { defineConfig } from 'vitepress'

/**
 * 读取 sync-interviews.mjs 生成的题库 JSON（构建与 dev 前 prebuild/predev 已自动生成），
 * 把客户端懒加载的面试题渲染为带 h3 锚点的 HTML 片段注入本地搜索索引，
 * 使 Ctrl+K 能搜到全部 158 道面试题的题干、标签与参考答案摘要并直达对应题库锚点。
 */
const interviewsDir = path.join(__dirname, 'data', 'interviews')
function loadInterviewSearchHtml(pagePath: string): string {
  const slug = pagePath.split('/').pop()?.replace(/\.md$/, '')
  if (!slug) return ''
  const file = path.join(interviewsDir, `${slug}.json`)
  if (!fs.existsSync(file)) return ''
  try {
    const set = JSON.parse(fs.readFileSync(file, 'utf-8')) as {
      title: string
      questions: { id: string; question: string; tags?: string[]; summary?: string; answer: string }[]
    }
    const escapeHtml = (s: string) =>
      s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    const chunks = [`<h2 id="search-interview-list">${escapeHtml(set.title)}<a href="#search-interview-list">#</a></h2>`]
    for (const q of set.questions) {
      const m = q.answer.match(/###\s*参考答案([\s\S]*?)(?=###|$)/)
      const plain = (m ? m[1] : q.answer)
        .replace(/```[\s\S]*?```/g, ' ')
        .replace(/`([^`]*)`/g, '$1')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 300)
      chunks.push(
        `<h3 id="${escapeHtml(q.id)}">${escapeHtml(q.question)}<a href="#${escapeHtml(q.id)}">#</a></h3>` +
          `<p>题库：${escapeHtml(set.title)}。标签：${escapeHtml((q.tags || []).join('、'))}。${escapeHtml(plain)}</p>`
      )
    }
    return chunks.join('\n')
  } catch {
    return ''
  }
}

/** 自包含的中文 + 英文分词函数（会被 MiniSearch 序列化，不能引用外部变量） */
function tokenizeSearch(text: string): string[] {
  const value = String(text).toLowerCase()
  const tokens: string[] = []
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    const seg = new Intl.Segmenter('zh-CN', { granularity: 'word' })
    for (const item of seg.segment(value)) {
      const s = item.segment.trim()
      if (s) tokens.push(s)
    }
  }
  // 补充英文技术标识符与单字回退，兼顾专有名词（3D Tiles、Web Mercator 等）
  const extra = value.match(/[a-z0-9][a-z0-9._+-]*/g) || []
  return Array.from(new Set([...tokens, ...extra]))
}

export default defineConfig({
  lang: 'zh-CN',
  // 支持子路径部署：GitHub Actions 部署到 /<repo>/ 时自动注入 VP_BASE，本地默认 '/'
  base: process.env.VP_BASE || '/',
  title: '个人技术知识库',
  titleTemplate: ':title · 个人技术知识库',
  description: 'Java 后端 · GIS 与 Cesium · 前端工程 · AI Agent 的系统化学习路线、专题笔记与面试八股知识库',
  cleanUrls: true,
  lastUpdated: false,
  ignoreDeadLinks: false,

  head: [
    [
      'link',
      {
        rel: 'icon',
        type: 'image/svg+xml',
        href: (process.env.VP_BASE || '/') + 'favicon.svg'
      }
    ],
    ['meta', { name: 'theme-color', content: '#2563eb' }],
    ['meta', { property: 'og:title', content: '个人技术知识库' }],
    ['meta', { property: 'og:description', content: '系统化学习路线与面试八股知识库' }],
  ],

  markdown: {
    lineNumbers: false,
    codeCopyButtonTitle: '复制代码',
    container: {
      tipLabel: '提示',
      warningLabel: '注意',
      dangerLabel: '警告',
      infoLabel: '说明',
      detailsLabel: '展开详情',
    },
  },

  themeConfig: {
    siteTitle: 'Learning KB',
    logo: {
      src: 'data:image/svg+xml;utf8,' + encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="#2563eb"/><path d="M9 10h14M9 16h14M9 22h9" stroke="white" stroke-width="2.6" stroke-linecap="round"/></svg>'
      ),
    },
    nav: [
      { text: '首页', link: '/' },
      { text: '学习路线', link: '/roadmap' },
      {
        text: '技术专题',
        items: [
          { text: 'Java 后端开发', link: '/java/' },
          { text: 'GIS 与 Cesium（重点）', link: '/gis/' },
          { text: '计算机基础与八股', link: '/cs-basics/' },
          { text: '前端开发', link: '/frontend/' },
          { text: 'AI 与 Agent 开发', link: '/ai/' },
        ],
      },
      { text: '面试八股', link: '/interview/' },
      { text: '项目实战', link: '/projects/' },
      {
        text: '知识库指南',
        items: [
          { text: '开源调研与技术选型', link: '/guide/research' },
          { text: '仓库重构说明', link: '/guide/inventory' },
          { text: '文档维护规范', link: '/guide/contributing' },
        ],
      },
    ],

    sidebar: {
      '/guide/': [
        {
          text: '知识库建设与维护',
          items: [
            { text: '开源调研与技术选型', link: '/guide/research' },
            { text: '仓库重构说明', link: '/guide/inventory' },
            { text: '文档维护规范', link: '/guide/contributing' },
          ],
        },
      ],
      '/java/': [
        {
          text: 'Java 后端开发',
          items: [
            { text: '模块总览与阅读顺序', link: '/java/' },
            { text: 'Java 核心：集合、泛型、IO 与反射', link: '/java/core' },
            { text: 'JVM 原理与并发编程', link: '/java/jvm-concurrency' },
            { text: 'Spring Boot、MyBatis 与数据库缓存', link: '/java/spring-data' },
            { text: '消息队列、分布式与系统设计', link: '/java/middleware' },
          ],
        },
        {
          text: 'Java 面试八股',
          collapsed: false,
          items: [
            { text: 'Java 基础、集合与并发', link: '/interview/java/java-basic-collection' },
            { text: 'JVM、Spring、MySQL 与 Redis', link: '/interview/java/spring-mysql-redis' },
            { text: '并发、JVM 与线上排障深挖', link: '/interview/java/java-concurrent-jvm-plus' },
            { text: 'Redis 与消息队列进阶', link: '/interview/java/redis-mq-advanced' },
            { text: '分布式、微服务与场景设计', link: '/interview/java/distributed-scenario-design' },
          ],
        },
      ],
      '/gis/': [
        {
          text: 'GIS 与 Cesium 独立模块',
          items: [
            { text: '模块总览与知识体系图', link: '/gis/' },
          ],
        },
        {
          text: 'GIS 基础与数据工具链',
          collapsed: false,
          items: [
            { text: 'GIS 基础：坐标系、数据模型与 OGC', link: '/gis/fundamentals' },
            { text: '工具链：QGIS、GDAL、GeoServer 与 PostGIS', link: '/gis/tools-data' },
          ],
        },
        {
          text: 'Cesium 与 3D GIS 进阶',
          collapsed: false,
          items: [
            { text: 'Cesium 核心架构与渲染交互', link: '/gis/cesium-core' },
            { text: '3D Tiles 规范、轻量化与性能优化', link: '/gis/cesium-advanced' },
          ],
        },
        {
          text: 'GIS / Cesium 面试八股',
          collapsed: false,
          items: [
            { text: 'GIS 基础、坐标系与服务八股', link: '/interview/gis-cesium/gis-basics' },
            { text: 'Cesium、3D Tiles 与性能八股', link: '/interview/gis-cesium/cesium-interview' },
            { text: 'WebGIS 工程、坐标偏移与排障', link: '/interview/gis-cesium/gis-webgis-engineering-plus' },
            { text: 'Cesium 渲染、材质特效与实战', link: '/interview/gis-cesium/cesium-3d-practice-plus' },
          ],
        },
      ],
      '/cs-basics/': [
        {
          text: '计算机基础与求职基本功',
          items: [
            { text: '模块总览', link: '/cs-basics/' },
            { text: '数据结构与算法套路', link: '/cs-basics/algorithm' },
            { text: '操作系统、网络与 Linux/Git/Docker', link: '/cs-basics/os-network' },
          ],
        },
        {
          text: '相关八股',
          items: [
            { text: '计算机网络与操作系统八股', link: '/interview/cs-basics/network-os' },
            { text: '计网与操作系统进阶补强', link: '/interview/cs-basics/cs-network-os-plus' },
          ],
        },
      ],
      '/frontend/': [
        {
          text: '前端开发',
          items: [
            { text: '模块总览', link: '/frontend/' },
            { text: 'HTML/CSS/JS、TS 与浏览器原理', link: '/frontend/core-browser' },
            { text: 'Vue 3 全家桶、Vite 与工程化', link: '/frontend/vue-engineering' },
            { text: 'WebSocket、网络请求与性能优化', link: '/frontend/network-perf' },
            { text: '前端面试八股', link: '/interview/frontend-ai/frontend' },
            { text: '前端 JS/安全/工程化补强', link: '/interview/frontend-ai/frontend-interview-plus' },
          ],
        },
      ],
      '/ai/': [
        {
          text: 'AI 与 Agent 开发',
          items: [
            { text: '模块总览（应用工程向）', link: '/ai/' },
            { text: 'Python 基础、大模型原理与工具调用', link: '/ai/fundamentals' },
            { text: 'RAG、Agent 工作流、MCP 与工程化', link: '/ai/rag-agent' },
          ],
        },
        {
          text: 'AI 面试八股',
          items: [
            { text: 'AI 应用与 Agent 高频面试题', link: '/interview/frontend-ai/ai-agent' },
            { text: 'Agent 工程化与大模型治理新题', link: '/interview/frontend-ai/ai-agent-interview-plus' },
          ],
        },
      ],
      '/projects/': [
        {
          text: '综合项目与求职冲刺',
          items: [
            { text: '项目实战总览', link: '/projects/' },
            { text: '主项目：Java + GIS 空间信息平台', link: '/projects/spatial-platform' },
            { text: '亮点实战：高并发与缓存一致性', link: '/projects/high-concurrency' },
            { text: '创新项目：GIS 智能问答与分析 Agent', link: '/projects/ai-gis-agent' },
            { text: '简历编写与 STAR 项目表达', link: '/projects/resume-guide' },
          ],
        },
      ],
      '/interview/': [
        {
          text: '面试八股题库',
          items: [{ text: '面试八股总览', link: '/interview/' }],
        },
        {
          text: 'GIS / Cesium（重点）',
          collapsed: false,
          items: [
            { text: 'GIS 基础、坐标系与服务八股', link: '/interview/gis-cesium/gis-basics' },
            { text: 'Cesium、3D Tiles 与性能八股', link: '/interview/gis-cesium/cesium-interview' },
            { text: 'WebGIS 工程、坐标偏移与排障', link: '/interview/gis-cesium/gis-webgis-engineering-plus' },
            { text: 'Cesium 渲染、材质特效与实战', link: '/interview/gis-cesium/cesium-3d-practice-plus' },
          ],
        },
        {
          text: 'Java 后端',
          collapsed: false,
          items: [
            { text: 'Java 基础、集合与并发', link: '/interview/java/java-basic-collection' },
            { text: 'JVM、Spring、MySQL 与 Redis', link: '/interview/java/spring-mysql-redis' },
            { text: '并发、JVM 与线上排障深挖', link: '/interview/java/java-concurrent-jvm-plus' },
            { text: 'Redis 与消息队列进阶', link: '/interview/java/redis-mq-advanced' },
            { text: '分布式、微服务与场景设计', link: '/interview/java/distributed-scenario-design' },
          ],
        },
        {
          text: '计算机基础',
          collapsed: false,
          items: [
            { text: '计算机网络与操作系统八股', link: '/interview/cs-basics/network-os' },
            { text: '计网与操作系统进阶补强', link: '/interview/cs-basics/cs-network-os-plus' },
          ],
        },
        {
          text: '前端与 AI Agent',
          collapsed: false,
          items: [
            { text: '前端核心与 Vue 八股', link: '/interview/frontend-ai/frontend' },
            { text: '前端 JS/安全/工程化补强', link: '/interview/frontend-ai/frontend-interview-plus' },
            { text: 'AI 应用与 Agent 八股', link: '/interview/frontend-ai/ai-agent' },
            { text: 'Agent 工程化与大模型治理新题', link: '/interview/frontend-ai/ai-agent-interview-plus' },
          ],
        },
      ],
    },

    search: {
      provider: 'local',
      options: {
        translations: {
          button: { buttonText: '搜索笔记、GIS 术语、面试题…', buttonAriaLabel: '搜索' },
          modal: {
            resetButtonTitle: '清除',
            backButtonTitle: '返回',
            noResultsText: '未找到相关内容，试试更短的关键词',
            displayDetails: '显示详情',
            footer: {
              selectText: '选择',
              navigateText: '切换',
              closeText: '关闭',
            },
          },
        },
        // 自定义搜索渲染：先渲染原 Markdown，再给题库挂载页追加全部题目的静态可索引片段
        _render: (src: string, env: any, md: any) => {
          const html = md.render(src, env)
          if (env.frontmatter?.search === false) return ''
          if (env.relativePath && env.relativePath.startsWith('interview/') && env.relativePath.endsWith('.md')) {
            return html + loadInterviewSearchHtml(env.relativePath)
          }
          return html
        },
        miniSearch: {
          options: {
            tokenize: tokenizeSearch,
          },
          searchOptions: {
            tokenize: tokenizeSearch,
            combineWith: 'AND',
            prefix: true,
            boost: { title: 4, text: 2, titles: 1 },
          },
        },
      },
    },

    outline: {
      level: [2, 3],
      label: '本页目录',
    },
    docFooter: {
      prev: '上一篇',
      next: '下一篇',
    },
    returnToTopLabel: '回到顶部',
    sidebarMenuLabel: '菜单',
    darkModeSwitchLabel: '外观',
    lightModeSwitchTitle: '切换到浅色模式',
    darkModeSwitchTitle: '切换到深色模式',
  },
})
