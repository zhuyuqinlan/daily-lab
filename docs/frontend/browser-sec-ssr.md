---
title: 浏览器渲染原理进阶、前端安全深水区与 SSR 渲染体系
updated: '2026-12-30'
description: 合成层与重排重绘、强制同步布局、V8 分代回收与四类内存泄漏排查、CSP/Trusted Types/CSRF/点击劫持、CSR/SSR/SSG/ISR 与 Nuxt 4 流式渲染。
---

# 浏览器渲染原理进阶、前端安全深水区与 SSR 渲染体系

Event Loop 宏微任务基础、浏览器五步渲染概述、Web Storage 与 XSS/CSRF 入门见 [核心与浏览器原理](/frontend/core-browser)，Core Web Vitals 见 [网络请求与性能优化](/frontend/network-perf)。本篇深入渲染合成、V8 内存排查、安全防御纵深与 SSR 服务端渲染。

## 渲染引擎与合成器深水区 {#rendering-and-compositor}

### 从 DOM/CSSOM 到像素上屏与 GPU 合成层

一帧画面由**主线程**与**合成器线程 / GPU 进程**协同完成：
1. **Layout Tree**：DOM 与 CSSOM 匹配合成布局树（`display: none` 不进树，`visibility: hidden` 进树占位）。
2. **Layout（重排）**：主线程计算各节点几何位置与尺寸。字体就绪、图片尺寸撑开都会触发布局。
3. **Paint（重绘）**：主线程生成绘制指令列表（背景、边框、文字按层叠顺序绘制）。
4. **Raster（光栅化）**：合成器把图层切成图块（Tiles），交给光栅线程池 / GPU 进程栅格化为位图，**优先栅格化视口及附近区域**。
5. **Composite（合成）**：合成器线程把各图层纹理按位移、缩放、透明度用 GPU 合成一张画面提交上屏——**纯合成器阶段不占用主线程**，所以主线程被长任务 JS 阻塞时，已建层的 `transform`/`opacity` 合成器动画照样流畅。

| 变更属性 | 触发阶段 | 成本与示例 |
| --- | --- | --- |
| 几何属性 | Layout → Paint → Raster → Composite | 最贵，重排波及父/兄弟/子树：`width`、`height`、`top`、`left`、`margin`、`font-size` |
| 外观非几何属性 | Paint → Raster → Composite（不重排） | 中等：`color`、`background-color`、`box-shadow`、`visibility` |
| 合成层友好属性 | 仅 Composite（已提升独立图层时） | 最轻：`transform`、`opacity` |

注意：**只有元素已处于独立合成层时**，改 `transform`/`opacity` 才能完全脱离其他内容单独上屏；否则浏览器可能重绘同层重叠元素。

**合成层提升条件与 `will-change` 代价**：
- 常见自动建层条件：`will-change: transform`、正在做 `transform`/`opacity` CSS 动画/过渡、特定条件下的 `position: fixed/sticky`、`<video>`、`<canvas>`、3D transform `translate3d(0,0,0)`。经典 `transform: translateZ(0)` hack 就是为强制提层；还要注意「**层重叠挤压**」——高层合成层下面的重叠元素可能被浏览器一并提升成独立层。
- **GPU 内存爆炸**：每个图层纹理占显存约 `宽 × 高 × 4` 字节（全屏 1920×1080 图层约 **8MB**）。给长列表几百个卡片全加 `will-change: transform` 或 `translateZ(0)` 会吃掉数百 MB 显存，移动端直接掉帧甚至标签页崩溃。**正确姿势：动画即将开始前临时加 `will-change`，动画结束后移除**，不要全局常驻。

### 避免强制同步布局（Layout Thrashing）

浏览器默认把多次样式修改合并延迟到帧末做一次布局（Dirty Bits 机制）。但如果 JS **刚改了样式立刻读几何属性**（`offsetWidth`、`getBoundingClientRect()`、`getComputedStyle` 几何值），浏览器被迫**立刻同步执行 Layout** 刷新计算结果。循环里「写-读-写-读」一帧触发几十次重排就是 Layout Thrashing：

```js
// ❌ 错误：每轮先写 DOM 标脏，下一轮又读 offsetHeight 强制同步重排（N 次循环 = N 次 Layout）
items.forEach((item) => {
  const h = container.offsetHeight
  item.style.height = `${h + 10}px`
})

// ✅ 正确：读写分离，先一次性读完几何量，再集中写样式（最多触发一次布局）
const baseH = container.offsetHeight
items.forEach((item, i) => {
  item.style.height = `${baseH + (i + 1) * 10}px`
})
```

### 四大观察者与 requestAnimationFrame 选型

| API | 触发时机 / 机制 | 典型场景与避坑 |
| --- | --- | --- |
| `requestAnimationFrame` | 每次浏览器重绘帧前执行（60Hz 约 16.7ms 一次，随屏幕刷新率自适应） | JS 动画、Canvas 自绘、节流合并 `scroll`/`mousemove` 高频回调；后台标签页自动暂停 |
| `IntersectionObserver` | 异步观察目标与视口/指定 root 交叉比例，**不触发主线程同步重排** | 懒加载、无限滚动触底哨兵、曝光埋点（配停留时间阈值防误报）；看 `isIntersecting` |
| `ResizeObserver` | **布局之后、绘制之前**异步批量通知尺寸变化（可读 `entry.contentRect` 免主动测 DOM） | 容器宽度变化自适应 ECharts、文本溢出省略检测；**回调内改样式导致再次改变自身尺寸**会触发 `ResizeObserver loop limit exceeded` |
| `MutationObserver` | **微任务（Microtask）**，DOM 当前宏任务改完后批量触发（监听 `childList`/`attributes`/`characterData`） | 监听富文本变化、统计第三方注入节点；大范围 `subtree: true` 属性监听开销大，用完 `disconnect()` |

## V8 内存管理与垃圾回收 {#v8-memory-gc}

### 分代假说、新生代 Scavenge 与老生代回收

分代假说：大部分对象朝生夕死（局部变量、临时结果），熬过多轮 GC 的对象大概率长命。据此 V8 把堆分为**新生代（Young）**和**老生代（Old）**：

- **新生代：Scavenge 半空间复制算法**
  - 新生代分大小相等的两个半空间：**From（使用）**与 **To（空闲）**。
  - Minor GC（Scavenge）触发时：遍历 From 中的**存活对象复制到 To**（紧凑排列无碎片）并修正引用；**年龄达到晋升阈值或 To 放不下**的对象直接晋升到老生代。最后原 From 整片清空（重置指针即可），From/To 身份互换。
  - 优点：死对象完全不用处理，存活少时极快；缺点：一半空间闲置，只存短寿对象很划算。
- **老生代：标记-清除 + 标记-压缩（Mark-Sweep / Mark-Compact）**
  - **可达性分析**：从根（window/globalThis、当前栈局部变量、闭包上下文、DOM 内部引用）出发做 GC Roots 遍历，标记可达对象。**循环引用也能被正常回收**——A↔B 互相引用但没有任何根指向它们，整体不可达即判死。
  - 清除与压缩：清理不可达块；碎片多时对页内对象搬移紧凑（Compaction）防止大对象找不到连续空间。
  - **现代 V8 如何减少主线程停顿（STW）**：采用**三色标记（黑/灰/白）+ 写屏障（Write Barrier）**保证并发标记期间 JS 改指针不漏标；通过**增量标记（Incremental Marking）**把全量遍历拆成小步穿插执行，结合 **Orinoco 并行/并发标记压缩**放到后台线程处理，把单次 STW 压到毫秒级。

### 四大经典内存泄漏与 Weak 家族区别

「泄漏」的本质：不再使用的对象仍有一条从 GC Roots 可达的引用链。改 `obj = null` 只有切断最后一根根引用才会回收。

| 泄漏场景 | 典型成因 | 修复方式 |
| --- | --- | --- |
| **1. 未解绑全局监听 / 定时器** | `window.addEventListener('resize', cb)` 闭包捕获组件状态或实例，组件销毁未解绑；`setInterval` 没清 | 卸载钩子内移除监听/清定时器，或 `addEventListener` 传 `{ signal }` 卸载时 `controller.abort()` 一键解绑 |
| **2. 闭包误引用大对象** | 闭包只用到外层一个小变量，但同一作用域上下文的 50MB `ArrayBuffer` 被闭包 Context 一起保留 | 大小变量分作用域隔离；大对象用完显式置 `null` |
| **3. Detached DOM** | 把 DOM 存进全局数组/缓存，之后用 `innerHTML=''` 移除节点——页面上不可见但 JS 仍引用整棵子树 | 移除 DOM 时同步清掉数组/缓存引用；DOM 关联数据用 `WeakMap` |
| **4. Map/对象缓存无限增长** | `new Map()` 按 URL/关键词不断存结果永不淘汰 | 实现 **LRU**（容量上限淘汰最久未用）或 **TTL 过期清理**；key 为对象且不应延长其生命周期时用 `WeakMap` |

**WeakMap / WeakRef / FinalizationRegistry 核心区别**：
- **`WeakMap` / `WeakSet`**：对 **key 弱引用、对 value 强引用**！如果 `value` 内部反过来引用了 `key`（例如 value 属性里存了 key 这个 DOM 节点本身），强引用链会把 key 救活导致泄漏。不可遍历、无 `.size`。
- **`WeakRef`**：对单个目标持弱引用，用 `.deref()` 取原对象（已回收返回 `undefined`；未回收返回对象，JS 规范保证**同一次同步 Job 内取到的引用不会被中途回收**）。适合做可选对象池。
- **`FinalizationRegistry`**：目标被回收后**异步在某个不确定未来时刻**执行注册回调。**严禁依赖它做关键清理**：回调可能延迟很久，页面关闭时甚至根本不执行。文件句柄、WebSocket、WebGL、事件监听必须在确定的生命周期/dispose 方法/`try...finally` 中显式释放。

### Chrome DevTools 堆快照定位内存泄漏实战

1. **基线清场**：打开 `DevTools → Memory`，点垃圾桶图标 **Collect garbage 手动 GC**（排除「只是还没 GC」的干扰），拍快照 **Snapshot #1**。
2. **循环施压**：反复执行可疑操作 10~20 次（如「打开复杂弹窗 → 关闭」或「进地图页 → 回列表页」）。偶发涨内存是缓存，**每次循环都线性净增长才是泄漏**。
3. **拍对比快照**：再次手动 GC 拍 **Snapshot #2**，切到 **Comparison 视图**，按 **`Delta`（实例数净增）** 和 **`Size Delta`（字节净增）** 排序，找出数量随循环成倍增长的构造器（如 `Detached HTMLDivElement`、`ComponentInstance`、某匿名闭包 Context）。
4. **顺藤摸瓜看 Retainers**：点开可疑实例的 **Retainers（保留器）**，沿引用链**从下往上（或从对象往 Root 方向）找最靠近 Root 的持有者**——例如看到 `Window → listener (resize) → context → Vue 实例`，直接锁定「window 上的 resize 没解绑拽住了整个组件树」。也可配合 Performance 面板录制看 JS Heap 锯齿波**波谷是否持续抬升**快速预判。

## 前端安全深水区 {#web-security-deep}

### XSS 三类细分与纵深防御

XSS 本质：攻击者脚本在受信任站点上下文执行，拥有页面同源权限（读 DOM、带 Cookie 调同源接口）。

- **存储型**：恶意代码存进后端数据库（评论、昵称、图层名），所有访问者中招，**危害最大**。
- **反射型**：恶意代码放在 URL 参数里，后端未转义直接拼回 HTML 返回，需钓鱼诱导点击链接。
- **DOM 型**：不经后端拼接，纯前端把不可信来源（`location.hash`、URL 参数）交给危险 Sink（`innerHTML`、`document.write`、`eval`、`v-html`）触发执行。

**四道防线**：
1. **默认转义 + DOMPurify 白名单消毒**：Vue `{{ }}` 默认转义 HTML 字符；富文本必须渲染 HTML 时用 **DOMPurify** 白名单过滤（**禁止自己写正则过滤 `<script>`**，无法防 `<img onerror>`、编码绕过）：`el.innerHTML = DOMPurify.sanitize(html, { ALLOWED_TAGS: ['b', 'p', 'a'], ALLOWED_ATTR: ['href'] })`，剥离全部 `on*` 事件属性与 `javascript:` 协议。
2. **CSP（Content-Security-Policy）响应头**：限制资源来源与内联脚本执行：
   - `default-src 'self'`、`object-src 'none'`、`base-uri 'self'`（防注入 `<base href="https://evil.com">` 篡改相对脚本路径！）、`frame-ancestors 'none'`（防点击劫持）。
   - **`script-src` nonce/hash 机制**：服务端每次响应生成一次性随机串（如 `r7x9`）放入响应头 `Content-Security-Policy: script-src 'self' 'nonce-r7x9'`，合法内联脚本写 `<script nonce="r7x9">` 才放行；攻击者注入的 `<script>` 不知道本次随机 nonce 被拒绝执行，且浏览器渲染 DOM 时 nonce 属性值对脚本隐藏防窃取。注意：**nonce 每次响应必须重新随机生成**；配置 nonce 后 `'unsafe-inline'` 被现代浏览器忽略；**nonce 不豁免 HTML 内联事件属性 `onclick="..."`**（它们仍会被拦截，事件必须用 `addEventListener` 绑定）。
3. **HttpOnly Cookie**：JS 通过 `document.cookie` 读不到凭证，**防「XSS 偷走 Token 异地重放」**；但**不能阻止当前页面内的 XSS 脚本带着该 Cookie 冒充用户调接口**，所以仍需配合同源防护和 SameSite/CSRF Token。
4. **Trusted Types**：CSP 开启 `require-trusted-types-for 'script'` 后，给 `innerHTML`、`script.src` 等注入 Sink 直接赋普通字符串会**抛 TypeError**，必须经 `trustedTypes.createPolicy(...)` 返回的受信对象包装（策略内部调 DOMPurify）——把消毒做成浏览器强制关卡，第三方依赖也无法绕过。

### CSRF 攻击条件与 XSS 的核心区别（必考）

CSRF（跨站请求伪造）三要素：**已登录的目标站 Cookie + 浏览器请求自动带 Cookie 的机制 + 诱导用户从恶意站向目标站发请求**（如自动提交隐藏 form）。攻击者**读不到目标站响应**（受同源策略限制），只是「借浏览器的手发起写操作」。

| 对比维度 | XSS | CSRF |
| --- | --- | --- |
| 本质 | 在目标站**执行恶意脚本**，拿到页面内部控制权 | 在外部恶意站**诱导浏览器盲发携带 Cookie 的请求** |
| 同源策略 | 脚本在目标站同源内运行，**不受同源限制**，能读接口返回 | 受同源策略约束，**读不到响应**，只能伪造动作 |
| 防御核心 | 输出转义、DOMPurify、CSP、Trusted Types | **SameSite Cookie**、**CSRF Token（自定义头）**、校验 Origin/Referer、敏感操作二次验证 |

- **SameSite 取值**：`Strict`（跨站一律不带，外链点进本站也不带 Cookie 体验差）、`Lax`（默认，允许跨站顶级导航 GET 携带，拦截跨站 POST form 与 `<img>`）、`None`（跨站都带，**必须配 `Secure` 仅 HTTPS**——跨域前后端分离带 Cookie 时常用）。
- **为什么自定义头 CSRF Token 有效**：跨站表单 `<form>` 发不出自定义请求头（如 `X-CSRF-Token`）；而跨站 `fetch` 想加自定义头或 `application/json` 会触发 **CORS 预检**，预检不放行请求根本发不出去。
- **Token 存 localStorage vs HttpOnly Cookie 真实权衡**：
  - localStorage 存 Token 需 JS 手动塞 `Authorization` 头 → **天然防传统 CSRF**（恶意站读不到你的 localStorage），但一旦发生 XSS，攻击脚本可读 localStorage 把 Token 直接外发偷走。
  - HttpOnly Cookie → **防 XSS 偷 Token**，但浏览器自动携带 → **有 CSRF 风险（须配 SameSite + CSRF Token）**。
  - 实务折中：**短期 Access Token 放内存/localStorage + Refresh Token 放 `HttpOnly; Secure; SameSite=Strict/Lax` Cookie 限定专用刷新接口**，同时严格做好 XSS 消毒和 CSP。

### 点击劫持、开放重定向、SSRF 与 CORS 预检

- **点击劫持（Clickjacking）**：恶意站用透明 `<iframe>` 覆盖你的敏感页诱导用户误点。防御：响应头 `X-Frame-Options: DENY / SAMEORIGIN` 或 CSP `frame-ancestors 'self'`。别只靠 JS `if (top !== self)`（沙箱 iframe 可绕过 Frame Busting）。
- **开放重定向（Open Redirect）**：`?redirect=https://evil.com` 直接跳转会变成钓鱼跳板。只允许站内相对路径，注意排除 `//evil.com` 协议相对 URL（正则 `/^\/(?!\/)/` 或严格白名单）。
- **SSRF（服务端请求伪造）**：漏洞在**后端**而非前端——后端接口按用户传的 `url` 参数去抓图片/截图，攻击者传 `http://169.254.169.254/`（云元数据）或 `http://127.0.0.1:8080/admin` 打内网服务。前端只负责入口提示，后端须校验解析后的 IP 非内网/回环段并拦截重定向跳内网。
- **CORS 预检 OPTIONS 精确触发条件（必考）**：跨源请求不满足以下全部「简单请求」条件就**先发 `OPTIONS` 预检**：
  - 方法只能是 `GET` / `HEAD` / `POST`；
  - 手动添加的请求头只能是 CORS 安全白名单头（`Accept`、`Accept-Language`、`Content-Language`、`Content-Type` 等少数几个）——**只要加了 `Authorization` 或任意自定义头，必触发预检**；
  - `Content-Type` 只能是 `application/x-www-form-urlencoded`、`multipart/form-data`、`text/plain` 三选一——**前端 Axios `post({...})` 默认 `application/json` 必触发预检**。
  - 凭证与安全响应头：跨域带 Cookie（`credentials: 'include'`）时，后端 `Access-Control-Allow-Origin` **不能为 `*`** 必须写具体域名，并返回 `Access-Control-Allow-Credentials: true`；自定义头需列入 `Access-Control-Allow-Headers`；前端 JS 想读响应里的 `Content-Disposition`（下载文件名）等非默认头，需后端配 **`Access-Control-Expose-Headers`**；用 `Access-Control-Max-Age` 缓存预检减少 OPTIONS 往返。

## CSR / SSG / SSR / ISR 与流式渲染 {#rendering-modes-ssr}

### 渲染模式对比与群岛架构

| 模式 | 渲染时机与位置 | 首屏 & SEO | 服务端成本与新鲜度 | 适用场景 |
| --- | --- | --- | --- | --- |
| **CSR** | 浏览器下载 JS 后执行渲染 | 首屏相对慢，SEO 弱 | 服务端最轻（CDN 静态托管），数据实时 | 后台系统、GIS 三维工作台（无 SEO 需求首选） |
| **SSG** | **构建时**预渲染成静态 HTML | 首屏与 SEO 最佳（HTML 直出 + CDN） | 运行期零渲染开销；数据需重新构建才更新 | 文档站、博客、官网 |
| **SSR** | **每次请求时**在服务端实时拼 HTML，客户端再注水 | 首屏内容直出好，SEO 好 | 每请求服务端跑渲染（CPU 高）；数据请求时最新 | 新闻、电商详情/列表（重实时且重 SEO） |
| **ISR** | 首次静态生成，设 `revalidate` 过期后**后台异步重生成**替换缓存 | 用户总是拿静态缓存，快且 SEO 好 | 回源渲染极少，抗并发强 | 商品页、资讯聚合（分钟级新鲜度可接受） |

- **SPA / MPA 与 View Transitions**：SPA 路由切换不刷新整页；MPA 每次跳新 HTML 页。现代浏览器 **View Transitions API**（`document.startViewTransition(updateDom)` 与跨文档 CSS `@view-transition { navigation: auto; }`）让 MPA 整页跳转也能拥有共享元素平滑过渡动画。
- **Astro Islands（群岛架构）**：页面默认**零 JS 输出纯 HTML**，只有标记了 `client:load` / `client:visible` 的局部「岛屿」组件（如搜索框、评论、三维小组件）单独下载 JS 注水交互，非交互区域不花任何 JS 体积成本。
- **Nuxt Hybrid Rendering**：用 `routeRules` 按路由混配——`/blog/**` 走 SSG/ISR、`/admin/**` 走纯 CSR、`/` 走 SSR，不必整站一刀切。

### SSR 流程、Hydration 注水与 Mismatch 原因

SSR 分两段：
1. **服务端渲染**：Node 服务端匹配路由预取数据，执行 `renderToString` 生成 HTML 填入 `<div id="app">`，并把预取数据序列化注入内联脚本（如 `window.__INITIAL_STATE__` / `__NUXT_DATA__`）返回浏览器。此时用户**看到内容但点不动**（事件尚未绑定）。
2. **客户端 Hydration（注水）**：客户端执行 `createSSRApp(App).mount('#app')`，**不清空重写已有 HTML**，而是在服务端已有 DOM 上构建组件实例树、绑定事件监听、连接响应式状态使其与 DOM 对齐，完成后页面才可交互。

**Hydration Mismatch（注水不匹配）**：客户端首次 render 产出的 vnode 与服务端吐出的真实 DOM 结构不一致，Vue 报 `Hydration node mismatch` 警告，严重时直接放弃对齐改为客户端重渲染（闪屏、丢输入状态）。四大经典诱因：
1. **动态时间/随机值不一致**：模板直接写 `{{ Date.now() }}`、`{{ Math.random() }}` 或服务端与客户端不同时区的 `toLocaleString()`——两次执行值必不同。改法：`onMounted` 后再更新动态值、用服务端确定的固定字符串，或用 Vue 内置 `useId()` 生成两端一致 ID。
2. **顶层直接访问 `window` / `document` / `localStorage`**：服务端 Node 无 `window` 直接抛 `window is not defined`，或据此做的条件渲染两端结果不同。改法：放进 `onMounted` 或 `if (import.meta.client)` 分支内访问。
3. **非法 HTML 嵌套被浏览器解析器自动修正**：如 `<p>` 里放 `<div>`、`<table>` 里直接放 `<div>`、`<p>` 里套 `<p>`——服务端字符串 HTML 与浏览器 DOM 解析规则修正后的树不同！改法：严格遵循 HTML 标签嵌套规范。
4. **客户端专属内容差异**：客户端初始分支直接渲染与服务端不同的内容。用 `<ClientOnly>`（Vue 生态/VitePress/Nuxt 均支持）包裹纯客户端组件，服务端与客户端首屏都渲染一致的占位 fallback。

### Nuxt 4 应用概览与 SEO / 部署要点

Nuxt 4 基于 Vue 3 + Nitro（**Nuxt 3 已 EOL，当前主力是 Nuxt 4**），默认把客户端代码放 `app/`、服务端代码放 `server/`：

- **文件路由与中间件**：`app/pages/poi/[id].vue` 对应 `/poi/:id`，`useRoute().params.id` 取参。路由中间件放 `app/middleware/auth.ts`：`export default defineNuxtRouteMiddleware((to) => { ... })`，SSR 在服务端执行、客户端跳转在浏览器执行，统一处理登录拦截。
- **Nitro 服务端 API（BFF）**：`server/api/pois.get.ts`（后缀限定 HTTP 方法）用 `export default defineEventHandler(async (event) => { ... })` 编写，访问路径即 `/api/pois`。前端调同源 `/api/pois` 由 Nitro 内部转发给内网 Java 后端，**把内网服务地址、第三方 Secret Key 留在服务端不暴露浏览器**，天然避开浏览器跨域预检。
- **`useFetch` vs `$fetch`（去重与注水复用重点）**：
  - `useFetch(url)` 是组合式函数，返回 `{ data, pending, error, refresh }` 响应式 ref。**在 SSR 阶段发起请求并把结果写入页面 payload 序列化进 HTML，客户端 hydrate 时直接读取 payload 复用不再发第二次相同请求**！且相同 key/URL 并发多次 `useFetch` 会**自动去重合并请求**（可用 `key` 选项或 `dedupe: 'defer'` 控制并发策略），适合页面初始化数据。
  - `$fetch` 只是精简增强的 fetch 工具函数（自动解析 JSON），**不负责 SSR 状态序列化复用**，适合放在点击提交事件（如 `$fetch('/api/pois', { method: 'POST', body: form })`）里手动调接口。
- **SEO Meta 与流式渲染**：`useHead({ title, meta: [{ name: 'description', content }], link: [...] })` 在 SSR 阶段直接写入 `<head>` 供爬虫读取（不要只依赖挂载后改 `document.title`）。Nitro SSR 支持**流式渲染（Streaming SSR）**：先流式吐出页面外壳与快内容让 FCP 提前，慢组件异步 Suspense 数据就绪后服务端继续推送 chunk 和脚本替换占位 DOM，防止单个慢接口卡死整页首字节响应。
- **部署**：`npx nuxi build` 产出 `.output/`（Node 运行 `node .output/server/index.mjs`，支持 Docker/PM2）；纯静态全预渲染用 `npx nuxi generate` 生成 HTML 托管到 Nginx/CDN（若带 Nitro API 则服务端部分需单独部署）。

相关笔记：
- [HTML/CSS/JS、TypeScript 与浏览器原理](/frontend/core-browser#event-loop)
- [网络请求、WebSocket 与前端性能优化](/frontend/network-perf)
- [Vue 3 底层进阶、编译优化与新特性](/frontend/vue-advanced)
