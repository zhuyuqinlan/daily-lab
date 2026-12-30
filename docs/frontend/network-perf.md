---
title: 网络请求、WebSocket 与前端性能优化
updated: '2026-12-29'
description: Axios 拦截器封装、Token 无感刷新并发请求锁、HTTP 轮询/WebSocket/SSE 选型对比、Core Web Vitals 性能指标与前端/三维场景优化实战。
---

# 网络请求、WebSocket 与前端性能优化

本篇覆盖前端工程中与后端联调最紧密、面试也最高频的三个板块：请求封装与鉴权刷新、实时通信选型、性能指标体系。

## 网络请求与 Axios 封装实战

### Axios 拦截器与统一请求规范

工程里不要到处散落裸 `axios.get('/api/...')`，统一封装一个请求实例 `request`：
1. **请求拦截器（Request Interceptors）**：在每个请求发出前统一注入鉴权头（`config.headers.Authorization = 'Bearer ' + token`）、租户 ID 头、请求时间戳，支持配置接口超时时间（如 `timeout: 15000`），对 GET 请求防止部分浏览器/中间代理缓存可加时间戳参数。
2. **响应拦截器（Response Interceptors）**：
   - 后端接口通常有业务状态码约定（如 HTTP 200 但 body 里 `code: 0` 为成功、`code: 40101` 表示 Token 过期、`code: 500` 为业务异常），在拦截器中统一拆包：**只有业务成功才 `return response.data.data`**，业务失败统一抛错或弹出 ElMessage 错误提示（避免每个调用处都写一遍 `if (res.data.code !== 200)`）。
   - 处理 HTTP 层错误状态码（404/500/网络断开 Network Error / 主动取消请求 `ERR_CANCELED`）。注意区分「主动取消的请求」，主动取消的请求**不要弹报错 toast**（用户切换 Tab 取消上一个搜索请求是预期行为）。

### Token 过期无感刷新与并发请求排队（面试工程题）

场景：Access Token 2 小时过期了，页面上同时并发发出了 5 个接口请求，这 5 个请求全部收到 401 响应。如果代码写法不对，会触发 **5 次 refresh_token 刷新请求**，甚至旧 Token 刷新逻辑互相覆盖把新 Token 又弄失效了。

**正确方案（互斥锁 + 请求订阅队列模式）**：
1. 用一个模块级变量 `isRefreshing = false` 和一个等待队列数组 `pendingQueue: Array<(newToken: string) => void> = []`。
2. 在响应拦截器里捕获 401（或特定过期业务码）时：
   - **如果 `isRefreshing === false`**：把标志置为 `true`，发起一次刷新 Token 接口请求（带 refreshToken）。刷新成功后：
     - 更新本地新 Access Token，将 `isRefreshing` 重置为 `false`；
     - 遍历执行 `pendingQueue` 里存的所有「重发原请求」回调函数（传入新 Token 重发原配置 `axiosInstance(originConfig)`），清空队列；
     - 再把当前捕获 401 的这条原请求也重新发送一次。
   - **如果 `isRefreshing === true`**（说明已经有别的请求正在刷新 Token 了，后面的请求**绝不重复调刷新接口**）：把「重发原请求的逻辑函数」封装成 Promise 推进 `pendingQueue` 队列里挂起等待：
     ```javascript
     // 伪代码核心片段
     return new Promise((resolve) => {
       pendingQueue.push((newToken) => {
         originConfig.headers.Authorization = `Bearer ${newToken}`
         resolve(axiosInstance(originConfig)) // 用新 token 重发原请求并 resolve 原 promise
       })
     })
     ```
3. **防死循环细节**：重发原请求时在 `originConfig` 上打一个 `_retry: true` 标记，如果重发一次后仍然返回 401，**不再触发刷新流程**（说明刷新后的 Token 也无效或账号被封），直接清空本地登录态跳转登录页。
4. 刷新 Token 接口本身要用**裸 axios 实例或标记跳过拦截器**，避免刷新接口自己失败 401 又进入刷新拦截器造成无限递归死循环。

### 请求取消与竞态处理

搜索框边输入边搜索（或地图快速平移连续发 bbox 查询）时，前一次慢请求比后一次快请求**更晚返回**，会覆盖掉最新结果——这叫**竞态问题（Race Condition）**。
- 解决手段 1：用 `AbortController` 主动取消上一次未完成的请求：
  ```javascript
  let controller = null
  async function searchPoi(keyword) {
    if (controller) controller.abort() // 取消上一个请求
    controller = new AbortController()
    try {
      const res = await axios.get('/api/poi/search', {
        params: { keyword },
        signal: controller.signal
      })
      renderResults(res.data)
    } catch (err) {
      if (axios.isCancel(err) || err.name === 'CanceledError') return // 主动取消不报错
      console.error(err)
    }
  }
  ```
- 解决手段 2：防抖（Debounce，输入停止 300ms 后才发请求，结合请求取消更彻底）。地图 bbox 查询最好在相机 `moveEnd`（移动结束）事件里触发而不是 `move` 过程中连续触发，自然消除大量中间无效查询。

## HTTP、WebSocket 与 SSE 实时通信选型

| 维度 | HTTP 短轮询（Polling） | WebSocket（WS） | SSE（Server-Sent Events） |
| --- | --- | --- | --- |
| 通信方向 | 客户端单向请求，服务端响应 | **全双工**（客户端与服务端可在同一连接上随时互发消息） | **服务端单向推送**给客户端（基于 HTTP 单向流） |
| 底层协议 | HTTP/1.1 或 HTTP/2 | 先通过 HTTP 发起 `Upgrade: websocket` 101 协议升级握手，之后升级为 WS 帧通信 | 普通 HTTP 长连接（`Content-Type: text/event-stream`），浏览器原生 `EventSource` 或 `fetch` 流读取 |
| 实时性 | 差～中（取决于轮询间隔，如每 3 秒查一次，消息最多延迟 3 秒且大量空查询浪费服务器） | **极高**（毫秒级到达，长连接保持） | **高**（毫秒级服务端推送） |
| 连接开销 | 每次轮询带完整 HTTP Header（Cookie 等），连接频繁建立 | 建立一次连接后后续帧头部极小（最小仅 **2 字节** 帧头），非常省流量 | 基于 HTTP 文本流，比 WS 帧略重但比轮询轻很多 |
| 断线重连 | 下一轮自然重连 | 需自己写**心跳检测（Heartbeat）与断线重连机制**（`setInterval` 定时发 ping/心跳消息，若超时未收到服务端 pong 响应则主动关闭重连，带指数退避重连间隔防雪崩） | `EventSource` **浏览器原生自动断线重连**，自带 `Last-Event-ID` 断点续传 |
| 典型场景 | 低频简单状态检查（非关键任务） | 即时聊天、多人协同标绘地图（同屏画多边形实时同步）、实时监控告警推送、多玩家游戏、轨迹实时追踪 | AI 大模型**流式打字输出（ChatGPT 式逐字输出）**、系统通知公告推送、日志实时 tail 流、进度条百分比推送 |

### SSE 与 WebSocket 在 AI 时代的常见考点

现在做 AI Agent 流式对话接口，很多人以为只能用 WebSocket，其实**大模型流式输出（Token 一个一个蹦出来）几乎清一色用 SSE 而不是 WebSocket**——为什么？
1. AI 对话流向很明确：用户发一句 prompt（一次 POST 请求），之后只有服务端持续把生成的 token 往客户端推，用户不需要在生成过程中高频给服务端发数据，**单向推送模型天然匹配 SSE**。
2. **HTTP 原生优势**：SSE 底层就是标准 HTTP 响应流，穿过公司的 Nginx 反向代理、负载均衡、防火墙、网关鉴权（支持 Authorization Header 放 JWT，比 `new WebSocket()` 不支持自定义 Header 只能在 query 或子协议塞 token 方便得多）零障碍，天然支持 HTTP/2。
3. 浏览器端兼容性：用 `fetch` 读取 `response.body.getReader()`（ReadableStream）按行解析 `data: {...}\n\n` 即可在 POST 请求中接收 SSE 流（原生 `EventSource` 只支持 GET 且不支持自定义 Header，所以 AI 聊天前端通常自己用 `fetch` + `reader` 实现流式消费）。退出对话页面时调用 `controller.abort()` 即可中止流读取，后端感知连接断开也能停止继续调用昂贵的 LLM 推理省钱。

## 前端性能优化体系（指标与手段）

### 核心性能指标（Core Web Vitals）

- **LCP（Largest Contentful Paint，最大内容绘制）**：首屏可视区域内最大的那个内容元素（通常是一张主 Banner 图或主标题文本块）渲染出来的时间。要求 **≤ 2.5 秒**。优化核心是减少首屏资源体积、给 LCP 主图加 `<link rel="preload" as="image">` 提前下载、开启 CDN 加速、后端接口 SSR 或预渲染直出 HTML 减少纯客户端 JS 等待渲染时间。
- **INP（Interaction to Next Paint，交互到下次绘制的延迟，2024 年取代了旧指标 FID）**：衡量用户点击/输入后页面**下一次视觉反馈**出来花了多久（比如点了按钮按钮没反应 1 秒才变色）。要求 **≤ 200ms**。导致 INP 差的主要元凶是**主线程被长任务（Long Tasks，单次 JS 执行超过 50ms）阻塞**（比如同步遍历计算 50 万个点坐标或渲染巨型表格）。
- **CLS（Cumulative Layout Shift，累积布局偏移）**：衡量页面加载过程中内容**突然跳动移位**的程度（例如先留空的广告位突然把下面的文字顶下去）。要求 **≤ 0.1**。优化：给 `<img>` 明确写 `width` 和 `height` 属性或 CSS `aspect-ratio` 预留占位空间、字体文件设置 `font-display: swap` 避免文字闪烁。

### 首屏白屏/加载慢优化（面试按「减体积 → 快传输 → 早渲染」三步回答）

1. **减体积**：路由懒加载分包、Tree Shaking 去掉未用的组件库代码（Element Plus 全量引入改按需引入 `unplugin-vue-components`，省几百 KB）、第三方大依赖改 CDN 外置（`build.rollupOptions.external` 把 Vue/Element 走内网 CDN script 标签引入不进 bundle）或按需定制、Gzip/Brotli 压缩、图片转 WebP 与雪碧图。
2. **快传输**：开启 HTTP/2 多路复用、部署 CDN 边缘节点（静态 JS/CSS/瓦片就近访问）、合理配置强缓存（文件名带 contenthash 哈希的打包产物设置 `Cache-Control: max-age=31536000, immutable` 永不过期，HTML 入口文件设 `no-cache` 保证每次拿到最新 hash 入口——**带 hash 资源强缓存 + HTML 协商缓存是前端缓存标配组合**）、预加载关键字体/CSS（`<link rel="preload">`）。
3. **早渲染与体感优化**：骨架屏（Skeleton Screen）先出界面框架降低白屏焦虑感、SSR 服务端渲染或 SSG 静态生成（首屏 HTML 直接包含文字内容无需等 JS 下载执行才看到字）、非核心异步组件 `defineAsyncComponent` 延迟加载。

### 长列表与海量数据渲染优化（GIS 与后台表格都常考）

- **虚拟滚动（Virtual List）**：表格有 10 万行数据，DOM 节点如果全插进去浏览器内存爆炸、布局渲染卡死。虚拟滚动只渲染**可视区域内**的几十行（比如容器高 600px，行高 30px，只渲染 20 行 + 上下缓冲区各 5 行），外层用一个高 `total * rowHeight` 的空占位 div 撑出正确滚动条长度，监听 `scroll` 事件根据 `scrollTop / rowHeight` 计算当前起始索引动态平移（`transform: translateY(...)`）渲染窗口内的那几十行 DOM。无论数据是 1 万条还是 100 万条，DOM 节点数恒定不变。
- **Web Worker 分担重计算**：需要在浏览器里解析一份 50MB 的 GeoJSON 或计算 100 万条空间数据聚类时，如果在主线程循环跑 800ms 会直接卡死页面交互（点击无响应）。把这些纯计算耗时任务放到 **Web Worker** 线程里跑（独立线程不占主线程 UI 渲染），算完把结果通过 `postMessage` 发回主线程。注意大对象传递有结构化克隆拷贝开销（`ArrayBuffer` 可通过 Transferable Objects 转移所有权零拷贝传递）。

结合你三维工作的性能排查补充：GIS 前端卡顿八成问题出在 **Cesium 渲染与瓦片调度**，而非 Vue 本身，具体优化手段回看 [大规模场景优化与离线](/gis/cesium-advanced#perf-offline)。

## 完整代码实战：AI 流式对话前端实现与 Web Worker 重计算隔离 {#code-lab}

### 1. 用 fetch + ReadableStream 实现可中止的 SSE 打字机（完整可运行）

原生 `EventSource` 不支持 POST JSON 和自定义 `Authorization` 请求头，所以接入后端大模型对话接口时用 `fetch` 读取 `ReadableStream`，按 SSE 双换行切分数据帧并处理跨块半包：

```javascript
export function createChatStream({ url, token, onToken }) {
  let controller = null
  let buffer = ''
  let pending = '' // 缓冲区字符串累积，降低高频响应式更新频率
  let timer = null

  async function start(messages) {
    controller = new AbortController()
    buffer = ''
    pending = ''

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + token
      },
      body: JSON.stringify({ messages, stream: true }),
      signal: controller.signal
    })

    if (!response.ok || !response.body) {
      throw new Error('请求失败：HTTP ' + response.status)
    }

    const reader = response.body.getReader()
    const decoder = new TextDecoder('utf-8')

    try {
      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        // stream: true 防止跨 chunk 的汉字被截断成乱码
        buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, '\n')
        const frames = buffer.split('\n\n')
        buffer = frames.pop() || '' // 最后一段不完整的半包留到下次循环

        for (const frame of frames) {
          const line = frame.split('\n').find(l => l.startsWith('data:'))
          if (!line) continue
          const data = line.slice(5).trim()
          if (data === '[DONE]') return
          try {
            const json = JSON.parse(data)
            const delta = json.choices?.[0]?.delta?.content || ''
            pending += delta
            // 50ms 节流刷新一次 UI，避免每个 token 触发全量 Markdown 解析
            if (!timer) {
              timer = setTimeout(() => {
                onToken(pending)
                pending = ''
                timer = null
              }, 50)
            }
          } catch {
            // 忽略非 JSON 心跳行（如 ": ping"）
          }
        }
      }
    } finally {
      if (timer) { clearTimeout(timer); timer = null }
      if (pending) onToken(pending)
    }
  }

  function stop() {
    if (controller) controller.abort()
  }

  return { start, stop }
}
```

注意：如果服务端到前端经过了 Nginx 反向代理，SSE 接口的 `location` 必须加 `proxy_buffering off;` 或后端返回 `X-Accel-Buffering: no`，否则 token 会被 Nginx 攒够缓冲区后一次性吐出来。

### 2. 用 Web Worker 处理大体积空间数据（防主线程卡顿）

例如解析 50MB 的 GeoJSON 并进行坐标转换时，放在 Worker 线程里计算，主线程保持 60fps 交互：

```javascript
// main-thread.js
const worker = new Worker(new URL('./geo-worker.js', import.meta.url), { type: 'module' })

worker.onmessage = (e) => {
  console.log('计算完成，得到坐标点数量：', e.data.length)
  renderPoints(e.data)
}
worker.onerror = (err) => console.error('Worker 异常：', err.message)

// 发起计算（把大文本或 ArrayBuffer 交给 Worker）
worker.postMessage({ rawJson, centerMercator: [12956000, 4825600] })
```

```javascript
// geo-worker.js（在 Vite 中可用 import.meta.url 方式内联打包）
self.onmessage = (e) => {
  const { rawJson } = e.data
  const geojson = JSON.parse(rawJson)
  const result = []
  for (const feature of geojson.features || []) {
    const coords = feature.geometry?.coordinates || []
    // 在 Worker 中做纯计算（抽稀或简单映射），不操作 DOM
    result.push({ id: feature.id, firstCoord: coords[0] })
  }
  self.postMessage(result)
}
```

相关题目见 [前端核心与 Vue 八股](/interview/frontend-ai/frontend) 与 [前端 JS/安全/工程化补强](/interview/frontend-ai/frontend-interview-plus)。

延伸进阶阅读：[浏览器渲染进阶、安全深水区与 SSR/流式渲染](/frontend/browser-sec-ssr) · [前端工程化、构建工具链与微前端](/frontend/engineering-build)
