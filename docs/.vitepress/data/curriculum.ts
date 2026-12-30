/**
 * 全站自学课程文档树数据源（纯数据，无持久化）。
 * 统一驱动：左侧/移动端侧边栏、/docs 总文档树页、章节内知识点小目录。
 * 结构：技术栈（Track） → 学习阶段（Section） → 章节（Chapter） → 知识点小节（sub items）。
 * 小节链接指向真实存在的英文锚点或经构建校验的中文锚点；上一篇/下一篇按 pathname 去重后只跳整章。
 */

export interface ChapterLink {
  text: string
  link: string
}

export interface Chapter {
  text: string
  link: string
  desc: string
  /** 本章节内值得直达的知识点锚点 */
  children?: ChapterLink[]
}

export interface TrackSection {
  text: string
  chapters: Chapter[]
}

export interface Track {
  id: string
  name: string
  shortName: string
  badge: string
  tagline: string
  indexLink: string
  accent: string
  sections: TrackSection[]
}

export const tracks: Track[] = [
  {
    id: 'java',
    name: 'Java 后端开发',
    shortName: 'Java',
    badge: '主线方向',
    tagline: '从 JDK 环境搭建、语法面向对象起步，逐步进入集合源码、JVM 并发、Spring/MySQL/Redis、微服务与云原生。',
    indexLink: '/java/',
    accent: '#ea580c',
    sections: [
      {
        text: '阶段 0 · 零基础起步（语言与环境）',
        chapters: [
          {
            text: '第 1 课：环境搭建与第一个 Java 程序',
            link: '/java/start-env-syntax',
            desc: 'JDK/JRE/JVM 关系、环境变量、手动编译运行、变量类型与包机制',
          },
          {
            text: '第 2 课：流程控制、字符串、数组与方法',
            link: '/java/start-control-oop',
            desc: '分支循环、数组与方法、String 不可变与常量池、方法参数传递',
          },
          {
            text: '第 3 课：面向对象、集合入门与异常',
            link: '/java/start-class-exception',
            desc: '类与对象、继承多态接口、List/Map 初用、异常处理与控制台综合实战',
          },
        ],
      },
      {
        text: '阶段 1 · 语言进阶与 JVM 并发',
        chapters: [
          {
            text: '集合源码、泛型擦除与 IO/NIO',
            link: '/java/core',
            desc: 'ArrayList/HashMap/ConcurrentHashMap 源码级原理、PECS、反射与动态代理',
          },
          {
            text: 'JVM 内存、GC 与并发编程',
            link: '/java/jvm-concurrency',
            desc: '运行时数据区、GC 与类加载、JMM/volatile、synchronized/AQS、线程池',
          },
          {
            text: 'JUC 进阶、字节码与动态代理',
            link: '/java/juc-jvm-internals',
            desc: 'CAS/LongAdder、StampedLock、ThreadLocal 泄漏、javap 字节码、ASM 与 Agent',
          },
          {
            text: 'Java 25 与 Spring Boot 4 新特性',
            link: '/java/java25-springboot4',
            desc: '虚拟线程演进、Scoped Values、紧凑对象头、Jackson 3 与 Boot 4 升级',
          },
        ],
      },
      {
        text: '阶段 2 · Spring、数据库与缓存',
        chapters: [
          {
            text: 'Spring Boot、MyBatis、MySQL 与 Redis',
            link: '/java/spring-data',
            desc: 'IoC/AOP、事务与失效、MyBatis、B+ 树索引、MVCC、Redis 缓存与分布式锁',
          },
          {
            text: 'Netty 网络编程与 JPA 持久化',
            link: '/java/netty-jpa',
            desc: 'EventLoop、Pipeline、ByteBuf 引用计数、JPA 脏检查、一级缓存与 N+1',
          },
        ],
      },
      {
        text: '阶段 3 · 分布式、微服务与工程落地',
        chapters: [
          {
            text: '消息队列、分布式与系统设计',
            link: '/java/middleware',
            desc: 'RabbitMQ/Kafka、消息可靠性与幂等、分布式事务、限流熔断与 CAP',
          },
          {
            text: '微服务治理：Nacos / Sentinel / Seata',
            link: '/java/microservice-governance',
            desc: '注册配置中心一致性协议、流量治理、OpenFeign 与 AT/TCC 事务',
          },
          {
            text: '单元测试与集成测试体系',
            link: '/java/testing-system',
            desc: 'JUnit 5/6、Mockito、Spring 测试切片与 Testcontainers 真实数据库测试',
          },
          {
            text: '可观测性、Docker 与 Kubernetes',
            link: '/java/observability-devops',
            desc: 'Prometheus/PromQL、链路追踪、Arthas 排障、分层镜像与 K8s 优雅停机',
          },
        ],
      },
    ],
  },
  {
    id: 'gis',
    name: 'GIS 与 Cesium',
    shortName: 'GIS',
    badge: '独立重点模块',
    tagline: '坐标系与投影零基础通关 → QGIS/GDAL/PostGIS 数据链 → 二维 WebGIS 与 Cesium 三维开发 → 3D Tiles 与空间性能工程。',
    indexLink: '/gis/',
    accent: '#0d9488',
    sections: [
      {
        text: '阶段 0 · 地理与坐标零基础',
        chapters: [
          {
            text: '第 1 课：地理信息基础与坐标系通关',
            link: '/gis/geo-zero-start',
            desc: '矢量栅格、经纬度与椭球、WGS84/CGCS2000/GCJ-02、投影 EPSG、瓦片金字塔与 OGC',
          },
          {
            text: 'GIS 原理进阶：空间参考与空间分析',
            link: '/gis/fundamentals',
            desc: '投影参数、Web Mercator 变形、空间索引 R-Tree、DE-9IM 拓扑与 OGC 协议细节',
          },
        ],
      },
      {
        text: '阶段 1 · 数据生产、工具链与空间数据库',
        chapters: [
          {
            text: '第 2 课：GIS 工具链与空间数据库实战',
            link: '/gis/gis-toolchain-start',
            desc: 'QGIS 缓冲裁剪实操、GDAL 命令行、Docker 启动 PostGIS、空间 SQL 与 GeoServer 发布',
          },
          {
            text: '空间数据库进阶：拓扑、栅格与网络分析',
            link: '/gis/postgis-spatial-analysis',
            desc: 'GiST/BRIN 索引选型、ST_Subdivide、pgRouting 路径分析、MVT 矢量切片与 DEM 分析',
          },
        ],
      },
      {
        text: '阶段 2 · WebGIS 与 Cesium 核心开发',
        chapters: [
          {
            text: '第 3 课：二维 WebGIS 与 Cesium 入门',
            link: '/gis/webgis-cesium-start',
            desc: 'MapLibre 第一个二维地图、Cesium Viewer 跑通、坐标转换、点击拾取、3D Tiles 与手机端适配',
          },
          {
            text: 'Cesium 核心架构与渲染交互',
            link: '/gis/cesium-core',
            desc: 'Scene/Camera 架构、Entity vs Primitive、影像地形、坐标相机与材质特效',
          },
        ],
      },
      {
        text: '阶段 3 · 三维数据工程与性能优化',
        chapters: [
          {
            text: '3D Tiles 规范、轻量化与场景优化',
            link: '/gis/cesium-advanced',
            desc: '3D Tiles 1.0/1.1、SSE 误差调度、倾斜摄影、模型矩阵变换与轻量化压缩',
          },
          {
            text: '新型三维数据：3DGS、COPC 与 CZML',
            link: '/gis/spatial-3d-formats',
            desc: '高斯泼溅原理与接入、COPC 点云流式加载、I3S 格式与时间动态轨迹',
          },
          {
            text: 'BIM 数字孪生与 3D Tiles 2.0',
            link: '/gis/bim-digital-twin-frontier',
            desc: 'BIM 元数据、featureLayers、单体化方案、可视域/日照空间分析与版本 Diff',
          },
          {
            text: 'Web 空间渲染性能与图形底层',
            link: '/gis/web-spatial-perf',
            desc: 'Web Worker 零拷贝、WebGL2/WebGPU、CPU vs GPU 瓶颈定量分析与内存治理',
          },
        ],
      },
    ],
  },
  {
    id: 'frontend',
    name: '前端开发',
    shortName: '前端',
    badge: '全栈必备',
    tagline: 'HTML/CSS 与移动端 H5 → 原生 JS 与 DOM → Vue 3 组件化 → TypeScript、构建工程化、网络性能与浏览器底层。',
    indexLink: '/frontend/',
    accent: '#2563eb',
    sections: [
      {
        text: '阶段 1 · 网页结构与样式（含 H5 适配）',
        chapters: [
          {
            text: '第 1 课：HTML 与 CSS 网页搭建',
            link: '/frontend/html-css-start',
            desc: 'HTML 语义标签与表单、选择器与盒模型、Flex/Grid 布局、响应式与移动端 H5 适配',
          },
        ],
      },
      {
        text: '阶段 2 · JavaScript 语言与 DOM',
        chapters: [
          {
            text: '第 2 课：JavaScript 语言与 DOM 交互',
            link: '/frontend/js-dom-start',
            desc: 'let/const、数组与对象方法、DOM 增删改查、事件冒泡与委托、原生待办清单实战',
          },
          {
            text: 'JS 进阶与浏览器原理',
            link: '/frontend/core-browser',
            desc: '闭包、this、原型链、Promise/async、TS 基础、Event Loop 与浏览器安全基础',
          },
        ],
      },
      {
        text: '阶段 3 · Vue 3 框架与组件化',
        chapters: [
          {
            text: '第 3 课：Vue 3 组件化入门与实战',
            link: '/frontend/vue-start',
            desc: 'Vite 创建项目、模板指令、ref/computed/watch、props/emits、生命周期与组件化实战',
          },
          {
            text: 'Vue 3 全家桶与 Cesium 集成',
            link: '/frontend/vue-engineering',
            desc: 'Proxy 响应式、Vue Router、Pinia 状态管理、Vite 分包与 Vue 中封装 Cesium 防坑',
          },
          {
            text: 'Vue 3 底层原理与编译优化',
            link: '/frontend/vue-advanced',
            desc: '编译三阶段、Block Tree、LIS Diff、手写 mini 响应式与 Vue 3.5/3.6 新特性',
          },
        ],
      },
      {
        text: '阶段 4 · TypeScript、工程化、网络与底层',
        chapters: [
          {
            text: 'TypeScript 类型系统与工程安全',
            link: '/frontend/ts-engineering',
            desc: '泛型、协变逆变、infer 条件类型、内置工具类型手写与 API 泛型封装',
          },
          {
            text: '前端构建工程化、pnpm 与微前端',
            link: '/frontend/engineering-build',
            desc: '包管理器寻址、AST 与构建器、Tree Shaking、Vite 分包、ESLint 与模块联邦',
          },
          {
            text: '网络请求、实时通信与性能优化',
            link: '/frontend/network-perf',
            desc: 'Axios 封装与 Token 刷新、竞态取消、WebSocket/SSE、首屏与长列表优化',
          },
          {
            text: '浏览器安全、内存管理与 SSR',
            link: '/frontend/browser-sec-ssr',
            desc: '渲染合成层、V8 GC、CSP/XSS/CSRF、CSR/SSR/SSG 选型与 Nuxt 4',
          },
        ],
      },
    ],
  },
  {
    id: 'cs-basics',
    name: '计算机基础',
    shortName: '计算机基础',
    badge: '内功根基',
    tagline: '数据结构算法从零写代码 → 操作系统与网络原理 → Linux/Git/Docker 动手实验，再深入底层排障。',
    indexLink: '/cs-basics/',
    accent: '#7c3aed',
    sections: [
      {
        text: '阶段 0 · 三门基本功从零入门',
        chapters: [
          {
            text: '第 1 课：数据结构与算法从零通关',
            link: '/cs-basics/data-structure-start',
            desc: '复杂度直觉、链表栈队列哈希、二叉树递归、二分与动态规划入门（全 Java 可运行代码）',
          },
          {
            text: '第 2 课：操作系统与计算机网络直觉入门',
            link: '/cs-basics/os-net-start',
            desc: '进程线程、锁与死锁、虚拟内存、一次 HTTP 请求全景、TCP 三次握手与可靠性',
          },
          {
            text: '第 3 课：Linux、Git 与 Docker 实操上手',
            link: '/cs-basics/linux-git-start',
            desc: 'Linux 文件权限与 Shell 脚本、Git 四区与分支协作、Docker 多阶段镜像与 Compose',
          },
        ],
      },
      {
        text: '阶段 1 · 基础体系深化',
        chapters: [
          {
            text: '数据结构与算法套路',
            link: '/cs-basics/algorithm',
            desc: '双指针、滑动窗口、二分、回溯、单调栈与动态规划经典题型套路总结',
          },
          {
            text: '操作系统、网络与工程基本功',
            link: '/cs-basics/os-network',
            desc: '进程 IPC、虚拟内存分页、TCP/HTTP/HTTPS 深入与 Docker/Nginx 部署',
          },
        ],
      },
      {
        text: '阶段 2 · 原理深挖与线上排障',
        chapters: [
          {
            text: '计算机网络深入与抓包排障',
            link: '/cs-basics/network-deep',
            desc: 'TCP 状态机、半连接队列、Nagle 延迟、BBR、MTU 黑洞与 tcpdump/curl 实战',
          },
          {
            text: '操作系统深入与 Linux 性能调优',
            link: '/cs-basics/os-linux-deep',
            desc: 'CPU 缓存与伪共享、epoll 与零拷贝、OOM Killer 与 Java CPU 飙高排查',
          },
          {
            text: '算法进阶与手撕代码模板',
            link: '/cs-basics/algorithm-advanced',
            desc: '并查集、图最短路、拓扑排序、手写堆、KMP 与背包/LIS/编辑距离',
          },
        ],
      },
    ],
  },
  {
    id: 'ai',
    name: 'AI 与 Agent 应用开发',
    shortName: 'AI 应用',
    badge: '工程落地',
    tagline: 'Python 零基础与本地免费模型跑通 → 大模型 API 与工具调用 → RAG 与 Agent 实战 → 上下文工程、MCP 与 Java 生产落地。',
    indexLink: '/ai/',
    accent: '#16a34a',
    sections: [
      {
        text: '阶段 0 · Python 与大模型零基础起步',
        chapters: [
          {
            text: '第 1 课：Python 零基础速成与开发环境',
            link: '/ai/python-zero-start',
            desc: 'venv/uv 环境隔离、数据结构、函数与 Pydantic、JSON 文件与 asyncio 并发体验',
          },
          {
            text: '第 2 课：大模型 API 本地跑通与对话程序',
            link: '/ai/llm-app-zero-start',
            desc: 'Ollama 本地免费模型零成本起步、OpenAI SDK、流式输出、多轮对话与 JSON 结构化',
          },
        ],
      },
      {
        text: '阶段 1 · 工具调用、RAG 与 Agent 核心',
        chapters: [
          {
            text: '第 3 课：Function Calling、RAG 与 Agent 实战',
            link: '/ai/agent-rag-zero-start',
            desc: '工具调用六步闭环、手写切块与向量检索、完整本地 RAG 问答系统与 Agent 入门',
          },
          {
            text: '大模型原理进阶与工程化提示词',
            link: '/ai/fundamentals',
            desc: 'Python 工程基础、Temperature/Top-p、Prompt 结构化设计与 Function Calling 规范',
          },
          {
            text: 'RAG、Agent 工作流与生产工程化',
            link: '/ai/rag-agent',
            desc: 'Embedding 与向量库、混合检索 RRF、Rerank、ReAct 与 LangGraph、安全成本治理',
          },
        ],
      },
      {
        text: '阶段 2 · 上下文、MCP、进阶 RAG 与 Java 落地',
        chapters: [
          {
            text: '上下文工程、记忆系统与 Agent Skills',
            link: '/ai/context-memory-skills',
            desc: '上下文四大操作与压缩、长短期记忆分层、Skills 渐进式披露与防死循环',
          },
          {
            text: 'MCP 协议深入、OAuth 安全与实战',
            link: '/ai/mcp-advanced',
            desc: 'MCP 架构与规范演进、Tasks、征询、OAuth 认证与 FastMCP 完整服务实战',
          },
          {
            text: '进阶 RAG：Agentic / GraphRAG 与多模态',
            link: '/ai/rag-advanced-multimodal',
            desc: 'CRAG 纠错检索、GraphRAG/LightRAG、多模态视觉检索与自动化评测门禁',
          },
          {
            text: 'Java 落地 AI：Spring AI 与编码 Agent',
            link: '/ai/java-ai-spring-ai',
            desc: 'Spring AI ChatClient/Advisor/@Tool/pgvector 与 Java + Python SSE 协同',
          },
        ],
      },
    ],
  },
]

export const interviewLinks: ChapterLink[] = [
  { text: 'Java 基础与集合', link: '/interview/java/java-basic-collection' },
  { text: 'JVM、Spring 与 MySQL', link: '/interview/java/spring-mysql-redis' },
  { text: '并发与线上排障', link: '/interview/java/java-concurrent-jvm-plus' },
  { text: '分布式与场景设计', link: '/interview/java/distributed-scenario-design' },
  { text: 'GIS 基础八股', link: '/interview/gis-cesium/gis-basics' },
  { text: 'Cesium 与 3D Tiles 八股', link: '/interview/gis-cesium/cesium-interview' },
  { text: 'WebGIS 工程排障', link: '/interview/gis-cesium/gis-webgis-engineering-plus' },
  { text: '空间数据库进阶', link: '/interview/gis-cesium/gis-spatial-db-advanced' },
  { text: '网络与操作系统八股', link: '/interview/cs-basics/network-os' },
  { text: '计网与 OS 深挖', link: '/interview/cs-basics/cs-network-os-deep' },
  { text: '算法进阶手撕', link: '/interview/cs-basics/cs-algorithm-plus' },
  { text: '前端核心与 Vue', link: '/interview/frontend-ai/frontend' },
  { text: 'TS 与工程化', link: '/interview/frontend-ai/frontend-ts-engineering-plus' },
  { text: '浏览器与 Vue 深水区', link: '/interview/frontend-ai/frontend-browser-vue-plus' },
  { text: 'AI 应用与 Agent', link: '/interview/frontend-ai/ai-agent' },
  { text: 'MCP 与上下文工程', link: '/interview/frontend-ai/ai-mcp-skills-context-plus' },
]

/** 去掉 hash 后规范化路径，便于判断某链接是否属于当前页面 */
export function pageKey(link: string): string {
  const clean = link.split('#')[0].replace(/\.html$/, '')
  if (clean === '/') return '/'
  return clean.replace(/\/index$/, '/').replace(/\/$/, '') || '/'
}

export function trackById(id: string | undefined): Track | undefined {
  return tracks.find((t) => t.id === id)
}

export function findTrackForPath(path: string): Track | undefined {
  const key = pageKey(path)
  return tracks.find((t) => key === pageKey(t.indexLink) || key.startsWith(`/${t.id}/`))
}

/** 扁平化当前技术栈所有整章链接（去 hash、按页面去重），用于阅读顺序的上一篇/下一篇 */
export function flatChapters(track: Track): ChapterLink[] {
  const out: ChapterLink[] = []
  const seen = new Set<string>()
  for (const s of track.sections) {
    for (const c of s.chapters) {
      const key = pageKey(c.link)
      if (!seen.has(key)) {
        seen.add(key)
        out.push({ text: c.text, link: c.link })
      }
    }
  }
  return out
}
