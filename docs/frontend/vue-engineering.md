---
title: Vue 3 全家桶、Vite 与前端工程化
updated: '2026-12-29'
description: Vue 3 Composition API 与响应式原理、ref/reactive、computed/watch、组件通信、Vue Router、Pinia、Vite 构建与性能优化、Cesium 组件封装。
---

# Vue 3 全家桶、Vite 与前端工程化

你工作中主力写 Vue，Cesium 项目也大概率嵌在 Vue 页面里。本篇按 Vue 3 现代开发方式梳理，同时加上「三维地球组件在 Vue 生命周期中怎么管好」这个你岗位上很加分的实战专题。



## Vue 3 响应式原理与 API

### Vue 3 响应式核心：Proxy + Reflect（对比 Vue 2）

Vue 3 基于 **`Proxy` 代理整个对象** 配合 **`Reflect`** 反射操作属性，取代了 Vue 2 遍历对象每个 key 用 `Object.defineProperty` 劫持 `get/set` 的方式。

- Vue 2 的痛点（面试常问对比）：无法监听新增属性或删除属性（所以才有了 `Vue.set` / `vm.$set`），数组监听不到直接通过下标赋值 `arr[0] = 1` 和改 `.length`（Vue 2 专门 hack 重写了数组 7 个变异方法 push/pop/shift/unshift/splice/sort/reverse）。
- Vue 3 Proxy 的优势：**劫持整个对象本身而不是单个属性**，新增/删除属性（`delete obj.a`）天然可拦截；数组下标访问也是普通属性 `get/set` 可拦截（因此 Vue 3 直接 `arr[0] = x` 也能触发响应式更新）；**惰性劫持**——初始化只代理根层对象，嵌套对象只有在被访问到时（get 拦截里递归）才包装成 Proxy，启动性能更好。
- 响应式三大角色：
  - **副作用函数（Effect）**：使用了响应式数据的函数（如 Vue 组件的模板渲染函数 `() => state.count` 或 computed getter）。
  - **Track（依赖收集）**：在 `get` 拦截器中把当前正在运行的副作用函数记录到该属性的依赖集合（一个 `WeakMap<target, Map<key, Set<effect>>>` 三元结构）里。
  - **Trigger（派发更新）**：在 `set`/`deleteProperty` 拦截器中取出对应 key 的所有依赖副作用函数，重新执行（组件渲染 effect 会被放进 Vue 的调度队列微任务异步批量更新，避免同一事件循环改 10 次 state 触发 10 次 DOM 重渲染，而是合并成 1 次更新！）。

### `ref` 与 `reactive` 区别及使用场景（必考）

| 对比项 | `ref(value)` | `reactive(object)` |
| --- | --- | --- |
| 接收参数 | 基本类型、对象、数组均可 | **只接收引用类型**（对象、数组、Map、Set），传基本类型会丢失响应式 |
| 访问方式 | 在 `<script setup>` JS 中通过 **`.value`** 访问；在模板 `<template>` 里自动解包（不用写 `.value`） | 不需要 `.value`，直接 `state.count` 访问（模板也一样） |
| 解构问题 | 解构出变量：`const { count } = toRefs(obj)` 或用 ref 本身，ref 变量赋值保持响应 | **`const { count } = state` 解构后 count 变成普通基本值丢失响应性！** 必须用 `toRefs(state)` 解构（`toRefs` 为每个属性生成一个指向原属性的 ref 引用） |
| 替换整个对象 | `state.value = newObj` 完全替换引用也能保持响应式（内部 ref 的 `.value` 拦截 set） | `state = newObj` 直接给变量重新赋值（覆盖 reactive 代理对象本身）会丢失响应式！只能 `Object.assign(state, newObj)` 合并属性 |
| 类型标识 | 内部含 `__v_isRef` 标志；模板中嵌套在 reactive 对象里的 ref 也会自动解包 | 纯 Proxy 对象 |

**最佳实践**：统一推荐用 **`ref`** 声明所有状态（基本类型和对象都行），在 JS 里通过 `.value` 修改（赋值替换安全直观），并避免对 ref 对象参数无意义解构。如果是 DOM 元素引用也用 `ref(null)` 配合模板 `ref="mapEl"` 获取原生 DOM。

### `computed` 与 `watch` / `watchEffect` 区别

- `computed(getter)`：**计算属性**，用于「根据现有响应式数据派生出另一个值」（如全名 = 姓 + 名、过滤后的列表）。有**缓存特性**：只有当它依赖的响应式数据变化时才重新计算，多次在模板引用同一个 computed 不会重复计算；只读（除非手动定义 `{ get, set }`）。
- `watch(source, callback, options)`：**监听数据源变化后执行副作用操作**（如监听到 `cityCode` 变了去**发接口请求加载该市数据**、打印日志、操作非响应式 DOM 或外部库）。默认**懒执行**（初始不跑回调，等数据变了才跑），需要初始也执行加 `{ immediate: true }`。Vue 3 `watch` 监听 `ref` 直接传 ref；监听 `reactive` 的某个属性要用**函数 getter 形式** `watch(() => state.cityId, (newVal, oldVal) => ...)`，直接写 `watch(state.cityId, ...)` 会把基本值传进去报错或无法追踪。
  - `deep: true` 深度监听对象内部嵌套属性变化（性能开销大，能精确写 getter 返回具体字段就别滥用 deep）；`flush: 'post'` 可以让回调在组件 DOM 更新之后再执行（默认 `'pre'` 在 DOM 更新前跑，这时读 DOM 拿到的是旧尺寸）。
- `watchEffect(fn)`：立即执行函数，**自动收集函数体内用到的所有响应式属性作为依赖**，任一依赖变了就自动重跑（优点是省去手写监听数组，缺点是依赖来源不直观且无法直接拿到 `oldValue`，调试用/综合联动用它，精确字段联动用 `watch`）。

## 生命周期与组件通信

Vue 3 `<script setup>` 中对应生命周期钩子（没有 `beforeCreate` / `created`，在 setup 执行阶段本身就相当于 beforeCreate + created）：
`onBeforeMount` → `onMounted`（DOM 已挂载完成，**操作真实 DOM、初始化 ECharts / Cesium Viewer 必须写在 onMounted 里！** 在 setup 里直接 `new Cesium.Viewer('dom')` 会因为容器 div 尚未渲染挂载而失败）→ `onBeforeUpdate` → `onUpdated`（避免在 updated 里无判断地改 state 造成死循环更新）→ `onBeforeUnmount`（**做 Cesium/ECharts 销毁 `viewer.destroy()`、清除定时器/事件监听最安全的时机**）→ `onUnmounted`。

组件通信方式全览：
- **父 → 子**：`props`（在子组件用 `defineProps<{ model: Layer }>()` 声明。注意 **props 是只读的**，子组件不能直接修改 `props.xxx` 属性本身，应该 emit 事件让父组件改或通过本地副本 state 管理，否则触发单向数据流警告）。
- **子 → 父**：`emit`（`const emit = defineEmits<{ change: [id: string] }>()`，`emit('change', 'abc')`，父组件监听 `@change="handleChange"`）。
- **双向绑定 `v-model`**：Vue 3 中默认等价于 `:modelValue` + `@update:modelValue`，通过 `defineModel()`（Vue 3.4+ 宏）一行即可优雅实现自定义 v-model。
- **父调子暴露的方法**：`defineExpose({ resetView })` 显式暴露函数给外部 ref 调用（在 `<script setup>` 里组件内部变量默认对外封闭，必须 `defineExpose` 父组件 `mapRef.value?.resetView()` 才调得到）。
- **跨层级祖孙通信**：`provide`（祖先提供 `provide('mapView', viewer)`）+ `inject`（深层子孙 `inject('mapView')` 直接拿到注入值，不用一层层 props 往下传）。适合有上下文关系的一组组件（如地图容器组件向内部各种图层控制按钮组件注入 Cesium Viewer 实例）。
- **跨无关组件通信**：Pinia 全局状态仓库 或 轻量 mitt 事件总线（Vue 3 已移除 `$on/$off` 实例事件 API，不要再写 `new Vue()` 当 EventBus）。

## Vue Router 与 Pinia

### Vue Router 核心点

- `hash` 模式（URL 带 `#`，如 `/#/user`）vs `history` 模式（无 `#` 路径 `/user`）：hash 模式兼容性最好、部署到任意静态目录零配置（`#` 后面的部分浏览器不会发给服务器，刷新不会 404），丑在地址多一个井号；history 模式路径干净符合 RESTful 风格，**部署时服务器（Nginx）必须配置 `try_files $uri $uri/ /index.html`** 把未知路径回退到 index.html（配置方法见 [Nginx 笔记](/cs-basics/os-network#docker-nginx)）。
- 导航守卫（权限控制核心）：
  - 全局前置守卫 `router.beforeEach((to, from, next) => {...})`：在路由跳转确认前执行，常用于判断「目标页是否需要登录 → 本地有无 token → 没有则 `next({ path: '/login', query: { redirect: to.fullPath } })` 拦截到登录页，登录成功后跳回原 `redirect` 地址」。注意守卫逻辑要么调一次 `next()`，要么返回路由地址/布尔值（新版推荐 return 风格，避免忘了调 next 导致页面卡死在跳转中）。
  - 路由独享守卫 `beforeEnter`、组件内守卫（`onBeforeRouteLeave` 用于「表单未保存提示确认离开页面」）。
- `<keep-alive>` 缓存组件：包裹 `<component :is="Component" />` 后，切换离开该路由时组件实例**不销毁（只失活 deactivated）**，切回来时**不重新执行 created/mounted（只触发 activated）**，保留已输入的筛选条件、滚动位置和 Cesium 场景！配合 `include="LayerManagementPage"`（按组件 `name` 匹配）选择缓存哪些页面。
  - 结合 GIS 实战提示：如果 Cesium 地图页被 `<keep-alive>` 缓存，离开页面时地图只是隐藏了并没有 `viewer.destroy()`，若系统有十几个不同三维专题页全缓存着，每个地图实例都占一块 WebGL 上下文（浏览器一个页面最多允许约 16 个活跃 WebGL Context，超出会报「Too many active WebGL contexts. Oldest context will be lost.」把最早没销毁的地图变空白）。**解决：只缓存常用一两个地图页，或者在 `onDeactivated` / 路由离开时主动销毁 WebGL Viewer 实例释放上下文，`onActivated` 时按需重新初始化或把 map 容器移出 DOM 缓存**，这一点在三维项目里非常实用！

### Pinia（Vue 3 官方推荐状态管理）

相比 Vuex，Pinia **更轻量、原生支持 TypeScript 类型推导（不需要写复杂的类型映射）、去掉了 mutations 层（直接在 actions 里同步或异步修改 state，更符合直觉）、支持多个 Store 模块天然拆分自动合并**。

```typescript
// stores/user.ts
import { defineStore } from 'pinia'

export const useUserStore = defineStore('user', {
  state: () => ({
    token: localStorage.getItem('token') || '',
    userInfo: null as { id: number; name: string; roles: string[] } | null
  }),
  getters: {
    isAdmin: (state) => state.userInfo?.roles.includes('ADMIN') ?? false,
    // getter 也可返回函数实现带参查询
    hasRole: (state) => (role: string) => state.userInfo?.roles.includes(role) ?? false
  },
  actions: {
    async login(username: string, password: string) {
      const res = await apiLogin({ username, password })
      this.token = res.token
      localStorage.setItem('token', res.token) // 需要持久化的字段存 localStorage，刷新页面可恢复
    },
    logout() {
      this.token = ''
      this.$reset() // 重置回初始 state（仅 Options 写法 store 支持）
    }
  }
})
```
**Pinia 状态持久化注意点**：Pinia 默认只存在**内存里，刷新浏览器页面就会重置为初始 state**（和 Vue 组件内存态一样）。刷新后登录态还在是因为 `localStorage` 里存了 token，`state` 初始化函数里从 `localStorage.getItem('token')` 读回来了。如果 store 里存了复杂用户权限树也需要刷新恢复，可用 `pinia-plugin-persistedstate` 插件或自己 `watch` 同步到 sessionStorage/localStorage。

## Vite 与前端工程化

### Vite 为什么快？

- 开发环境（dev）：
  - 传统打包器（Webpack dev-server）要先把整个项目几千个模块从入口递归打包构建完（bundle-based）才启动服务器，项目越大启动越慢；**Vite 开发期不打包源码，直接利用浏览器原生 ESM（`<script type="module" src="...">`）按需加载模块**，浏览器请求哪个 `.vue` / `.ts` 文件 Vite 开发服务器才即时编译哪个模块返回浏览器——**冷启动毫秒级，改一行代码热更新（HMR）只重编译这一个模块**。
  - 依赖预构建（Dependency Pre-Bundling）：用 **esbuild**（Go 语言编写，比 JS 写的打包器快 10～100 倍）把 `node_modules` 里 CommonJS/UMD 包预转成 ESM，并把有几百个小文件碎模块的库合并成一个文件，减少开发时浏览器请求瀑布次数（在 `node_modules/.vite` 目录缓存，配置变化才重新预构建）。
- 生产构建（`vite build`）：使用 **Rollup** 进行打包（Rollup 的 Tree Shaking 死代码消除更彻底，能精准剔除未使用的导入函数减小产物体积，因为生产追求的是产物小而不是开发启动快）。

### 生产构建常见优化配置（面试工程化题）

1. **路由组件懒加载**：`const Home = () => import('./views/Home.vue')`，非首屏页面不打包进首屏 JS，访问到对应路由才异步下载对应 chunk。
2. **分包策略（`build.rollupOptions.output.manualChunks`）**：把 `vue`、`vue-router`、`pinia` 这些很少变动的框架核心代码打包成一个 `vendor-vue` chunk，把 `element-plus` 或 `cesium` 等大第三方库拆成独立 vendor 包（`chunkSizeWarningLimit` 调大只是隐藏警告，**真正减小 Cesium 包的办法是按需构建 Cesium 裁剪或分包并确保开启压缩**——Cesium 自身未压缩有数 MB 大，开启 Gzip 后传输大约降到几百 KB～1MB 左右）。
3. **Tree Shaking 配合 ESM**：业务工具函数库写 ESM 命名导出（`export function formatCoord()`）而不是导出整个大对象挂属性（对属性挂载的动态对象 Rollup 难以静态分析哪些用到，Tree Shaking 效果不好）。
4. **图片与静态资源优化**：小图标合并 SVG Sprite（雪碧图）替代几十个小 PNG 减少请求；非首屏图片懒加载 `<img loading="lazy">`；现代浏览器用 WebP/AVIF 格式压缩图片体积。
5. **TypeScript 与代码规范**：`vue-tsc --noEmit` 做纯类型检查（注意 `vite build` 默认用 esbuild 转译 TS 是**只剥离类型不做类型检查**的，如果不跑 `vue-tsc` 类型写错也能打包成功！团队规范建议在 `build` 脚本前加 `vue-tsc -b`）。

## Vue 组件中封装 Cesium 的实践要点

把 GIS 代码与 Vue 响应式结合，做不好会出现严重性能问题：
- **坑 1：把 `Viewer` 或 `Entity` 塞进 `reactive()` 或 `ref()` 深层代理**。
  Vue 的 Proxy 深度代理会拦截 Cesium 内部成千上万次的属性读写（Cesium 每帧内部访问 Scene、Camera、Cartesian3 各几百次），**套上 Vue Proxy 后这些内部属性访问都触发 Vue 的 track 依赖收集或 Reflect 反射开销，地图帧率直接腰斩**！
  - 解决：Cesium `Viewer`、`Tileset`、`Primitive` 这类非 UI 响应式的大对象，用**普通变量声明（`let viewer = null`）**或 `shallowRef` / `markRaw(viewer)`（`markRaw` 显式标记一个对象永远不要被 Vue 转成 Proxy），只把需要同步到 Vue 面板的简单数据（如当前经纬度坐标字符串、缩放级别数字、选中楼栋属性对象）用 `ref` 存。
- **坑 2：频繁每帧通过 `MOUSE_MOVE` 把相机中心经纬度写入 `ref`，导致 Vue 组件整个模板每 16ms 重渲染一次（虚拟 DOM diff）拖慢地球渲染**。
  - 解决：只更新局部坐标显示子组件（组件拆分细粒度更新），或节流更新（如 100ms 更新一次），或直接用原生 DOM ref 的 `.textContent` 更新高频读数不进 Vue 响应式流。
- **标准清理模板**：
  ```vue
  <script setup lang="ts">
  import { ref, onMounted, onBeforeUnmount } from 'vue'
  import * as Cesium from 'cesium'
  import 'cesium/Build/Cesium/Widgets/widgets.css'

  const mapContainer = ref<HTMLElement | null>(null)
  // 非响应式普通变量持有大实例，避免 Proxy 性能损耗
  let viewer: Cesium.Viewer | null = null
  let handler: Cesium.ScreenSpaceEventHandler | null = null

  onMounted(() => {
    if (!mapContainer.value) return
    viewer = new Cesium.Viewer(mapContainer.value, { animation: false, timeline: false })
    handler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas)
    // ... 绑定事件与图层
  })

  onBeforeUnmount(() => {
    // 严格按创建逆序释放资源：先销毁事件监听，再销毁 Viewer
    handler?.destroy()
    handler = null
    if (viewer && !viewer.isDestroyed()) {
      viewer.destroy() // 释放 WebGL 上下文、瓦片内存与定时器
      viewer = null
    }
  })
  </script>

  <template>
    <!-- 用 v-show 切换地图显示比 v-if 好，v-if 会销毁重建整个 Viewer 开销大 -->
    <div ref="mapContainer" class="map-container"></div>
  </template>

  <style scoped>
  .map-container { width: 100%; height: 100%; position: relative; }
  </style>
  ```

延伸进阶阅读：[Vue 3 底层进阶、编译优化与 Vapor Mode](/frontend/vue-advanced) · [前端工程化、构建工具链与微前端/Monorepo](/frontend/engineering-build)
