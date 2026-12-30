import fs from 'node:fs'
import path from 'node:path'
import { defineConfig } from 'vitepress'
import { getCurriculum, buildCourseSidebars } from './data/curriculum.data'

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
  description: 'Java 后端、GIS 与 Cesium、前端与 H5、计算机基础、AI 与 Agent 的系统自学文档树：从零基础正文教程到实战练习',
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
    ['meta', { name: 'viewport', content: 'width=device-width, initial-scale=1.0, viewport-fit=cover' }],
    ['meta', { name: 'theme-color', content: '#2563eb' }],
    ['meta', { property: 'og:title', content: '个人技术知识库' }],
    ['meta', { property: 'og:description', content: '按文档树系统自学各技术栈的正文教程与动手实战，支持手机 H5 阅读' }],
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
    config: (md) => {
      // 行内代码里的 {{ }}、v-model 等 Vue 模板语法只用于教学展示，不能被 Vue 当模板执行（会导致 SSR 报错）
      const defaultCodeInline = md.renderer.rules.code_inline!.bind(md.renderer.rules)
      md.renderer.rules.code_inline = (tokens, idx, options, env, self) => {
        tokens[idx].attrPush(['v-pre', ''])
        return defaultCodeInline(tokens, idx, options, env, self)
      }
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
      { text: '自学文档树', link: '/docs' },
      {
        text: '技术栈教程',
        items: [
          { text: 'Java 后端开发（零基础起步）', link: '/java/' },
          { text: 'GIS 与 Cesium（独立重点）', link: '/gis/' },
          { text: '前端与 H5 开发（零基础起步）', link: '/frontend/' },
          { text: '计算机基础（数据结构/OS/网络/Linux）', link: '/cs-basics/' },
          { text: 'AI 与 Agent 应用开发', link: '/ai/' },
        ],
      },
      { text: '学习路线', link: '/roadmap' },
      { text: '项目实战', link: '/projects/' },
      { text: '面试自测', link: '/interview/' },
    ],

    sidebar: buildCourseSidebars(getCurriculum()),

    search: {
      provider: 'local',
      options: {
        translations: {
          button: { buttonText: '搜索知识点、教程正文…', buttonAriaLabel: '搜索' },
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
    // 课程正文统一由 ChapterPager 按章节顺序渲染「上一章 / 下一章」，避免侧边栏小节锚点干扰原生跳转
    docFooter: {
      prev: false,
      next: false,
    },
    returnToTopLabel: '回到顶部',
    sidebarMenuLabel: '文档树',
    darkModeSwitchLabel: '外观',
    lightModeSwitchTitle: '切换到浅色模式',
    darkModeSwitchTitle: '切换到深色模式',
  },
})
