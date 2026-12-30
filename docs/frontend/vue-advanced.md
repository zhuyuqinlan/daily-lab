---
title: Vue 3 底层进阶、编译优化与新特性
updated: '2026-12-30'
description: Vue 编译器三阶段与 Block Tree、LIS Diff 算法、mini 响应式手写、Vue 3.5 链表依赖与 useTemplateRef、调度器与异步组件、Composables 与 Vapor Mode。
---

# Vue 3 底层进阶、编译优化与新特性

基础 API（Proxy 响应式入门、`ref`/`reactive` 对比、`watch`/`computed`、Pinia/Router）见 [Vue 3 全家桶与工程化](/frontend/vue-engineering)，本篇聚焦源码级编译与运行时机制、手写实现和 2026 新特性。

## 编译器三阶段与 Block Tree {#compiler-and-block-tree}

### 三阶段流水线：parse → transform → codegen

模板在构建时由 `@vue/compiler-dom` 编译成 render 函数，不走运行时模板解析：

1. **Parse（解析）**：把模板字符串解析成 AST，节点类型含 `ELEMENT`、`TEXT`、`INTERPOLATION`（插值）、`COMPOUND_EXPRESSION` 等，拆出标签层级和指令。
2. **Transform（转换）**：做语义优化与代码改写：
   - **打 `patchFlag`（动态标记）**：`<div class="static">{{ msg }}</div>` 里文本插值打上 `PatchFlags.TEXT (1)`，动态 class 打 `CLASS (2)`，动态 props 打 `PROPS (32)`，多个用位或 `|` 叠加。diff 时看位掩码只比对标记的动态部分，不比对静态属性。
   - **提取动态 props 列表**：生成 `dynamicProps`（如 `["id", "value"]`），更新只检查这几个键。
   - **静态提升 `hoistStatic`**：纯静态 vnode 提升到 `render` 函数外只创建一次；后续 render 复用同一对象引用，diff 发现 `===` 直接整棵跳过。
   - **缓存内联事件 `cacheHandler`**：避免每次 render 生成新匿名函数引用导致子组件误更新。
3. **Codegen（代码生成）**：把 AST 打印成 `return _createElementBlock(...)` 等 JS 代码字符串。

在 [Vue SFC Playground](https://play.vuejs.org/) 打开「JS 输出」可直接看到结果：

```js
// <div class="box"><p>固定标题</p><span>{{ count }}</span></div> 编译结果（简化）
import { openBlock as _openBlock, createElementBlock as _createElementBlock, createElementVNode as _createElementVNode, toDisplayString as _toDisplayString } from "vue"

const _hoisted_1 = { class: "box" }
const _hoisted_2 = /*#__PURE__*/_createElementVNode("p", null, "固定标题", -1 /* HOISTED 静态节点 */)

export function render(_ctx, _cache) {
  return (_openBlock(), _createElementBlock("div", _hoisted_1, [
    _hoisted_2,
    _createElementVNode("span", null, _toDisplayString(_ctx.count), 1 /* TEXT */) // patchFlag=1 只比文本
  ]))
}
```

### Block Tree（块级追踪）为什么能跳过静态子树

只要模板含动态节点，这层模板就作为一个 **Block（块）** 维护一个扁平的 **`dynamicChildren` 动态子节点数组**（根含动态绑定或 `v-if`/`v-for` 结构指令时开启 `openBlock()`）。更新时**不逐层递归整棵树**，而是**只遍历 `dynamicChildren` 一维数组**——数组长度等于动态节点数，中间的静态标签全被跳过。

与 React 对比的亮点：React 函数组件更新默认重新执行函数生成新 JSX 并全量 diff（需靠 `React.memo`/`useMemo` 手动剪枝）；Vue 在**编译期就找好了动态节点**，运行时直接按动态数组精准 patch。

## Diff 算法与 LIS 最小移动 {#diff-and-lis}

### 为什么必须有 key，以及 keyed diff 流程

不带 `key` 或用 `index` 当 key，列表中间插入项时按位置复用节点改文本，会让**带内部状态的子组件（input 已输入内容、勾选态）错位串数据**。

带唯一 `key` 的 `patchKeyedChildren` 分四步：
1. **头部双端同步**：从头比，key 与类型相同就 `patch` 复用，指针后移，遇不同停。
2. **尾部双端同步**：从尾往前比相同节点，遇不同停。处理完剩下的就是「中间增删块」。
3. **剩余处理**：旧走完新还有 → 批量挂载新增；新走完旧还有 → 卸载多余旧节点。
4. **中间未知序列**：建 `新 key -> 新下标` 映射表，遍历旧剩余节点找新位置（找不到就卸载旧节点），生成 `newIndexToOldIndexMap`（记录每个新下标对应哪个旧下标，-1 表示全新节点）。

### 最长递增子序列（LIS）求最小 DOM 移动

对 `newIndexToOldIndexMap` 求 **LIS（最长递增子序列）**：LIS 对应的节点相对顺序在新旧数组里本来就是递增的，**让 LIS 上的节点原地不动、只移动其余节点**，DOM 移动次数就是最少的 `剩余长度 - LIS长度`。

例如下标映射为 `[2, 0, 1]`：LIS 是 `[0, 1]`（保留这两处旧相对顺序），只需把新下标 2 对应的节点移到前面，一次移动搞定。Vue 用**贪心 + 二分查找**以 `O(n log n)` 求 LIS，并用 `pre` 前驱数组回溯序列：

```ts
// 标准 LIS 回溯（与 Vue 源码算法思路一致，返回参与复用不需移动的数组下标）
function lisIndices(arr: number[]): number[] {
  const tails: number[] = [] // 存原数组下标，对应值严格递增
  const pre = new Array(arr.length).fill(-1)
  for (let i = 0; i < arr.length; i++) {
    const val = arr[i]
    if (val === -1) continue // 新挂载节点不参与复用
    const last = tails[tails.length - 1]
    if (last === undefined || arr[last] < val) {
      if (last !== undefined) pre[i] = last
      tails.push(i)
    } else {
      let lo = 0, hi = tails.length - 1
      while (lo < hi) {
        const mid = (lo + hi) >>> 1
        if (arr[tails[mid]] < val) lo = mid + 1
        else hi = mid
      }
      if (lo > 0) pre[i] = tails[lo - 1]
      tails[lo] = i
    }
  }
  const out: number[] = []
  let cur = tails[tails.length - 1]
  while (cur !== undefined && cur >= 0) { out.push(cur); cur = pre[cur] }
  return out.reverse()
}
```

## 手写 mini 响应式与 Vue 3.5 重构 {#mini-reactivity}

### 可运行的核心响应式实现（约 55 行）

骨架就四块：`reactive`（Proxy 代理）、`effect`（注册副作用）、`track`（读时收集）、`trigger`（写时派发）。依赖桶用 `WeakMap<target, Map<key, Set<fn>>>`：外层 `WeakMap` 保证 target 无外部引用时可被 GC 回收（不用普通 Map 当 key 防泄漏）；`Set` 天然去重。

```ts
type EffectFn = () => void
const targetMap = new WeakMap<object, Map<PropertyKey, Set<EffectFn>>>()
let activeEffect: EffectFn | undefined
const effectStack: EffectFn[] = [] // 嵌套 effect 栈：恢复外层 effect 防止内层执行完污染 activeEffect

function track(target: object, key: PropertyKey) {
  if (!activeEffect) return
  let depsMap = targetMap.get(target)
  if (!depsMap) targetMap.set(target, (depsMap = new Map()))
  let dep = depsMap.get(key)
  if (!dep) depsMap.set(key, (dep = new Set()))
  dep.add(activeEffect)
}

function trigger(target: object, key: PropertyKey) {
  const dep = targetMap.get(target)?.get(key)
  if (!dep) return
  // 拷贝成数组再遍历：防止 effect 内部又改属性增删 Set 导致迭代异常/死循环
  for (const fn of [...dep]) {
    if (fn !== activeEffect) fn() // 防自己改自己无限递归
  }
}

function reactive<T extends object>(target: T): T {
  return new Proxy(target, {
    get(obj, key, receiver) {
      track(obj, key)
      const res = Reflect.get(obj, key, receiver)
      return typeof res === 'object' && res !== null ? reactive(res) : res // 惰性深层代理
    },
    set(obj, key, value, receiver) {
      const ok = Reflect.set(obj, key, value, receiver)
      trigger(obj, key)
      return ok
    }
  })
}

function effect(fn: EffectFn) {
  const runner = () => {
    try {
      effectStack.push(fn)
      activeEffect = fn
      fn()
    } finally {
      effectStack.pop() // finally 保证抛异常时也恢复栈
      activeEffect = effectStack[effectStack.length - 1]
    }
  }
  runner() // 立即执行一次收集初始依赖
}

const state = reactive({ count: 1, nested: { n: 10 } })
effect(() => console.log('视图更新：', state.count)) // 先打印 1
state.count++ // 触发 trigger 打印 2
```

**极简版的两个缺陷（面试追问）**：
1. **分支切换脏依赖**：如 `effect(() => flag.value ? a.value : b.value)`，`flag` 切为 false 后 `a` 的 `dep` 里还残留旧 effect，改 `a` 仍触发无效执行。Vue 真实实现在每次 effect 执行前先清理旧依赖关联（`cleanupEffect`）再重新收集。
2. **父改触发子链无谓重跑**：祖先属性替换时下游属性值可能没变也会触发。Vue 通过 computed 缓存值比较与 3.5 的版本计数缓解。

### Vue 3.5 响应式系统底层重构（必考新点）

Vue 3.5 对响应式底层做了一次重构，官方实测**内存占用降低约 56%**，核心三点：

1. **链表式双向依赖追踪（Doubly-linked `Link` 节点）**：旧版每个属性维护 `Dep(Set)` 存 effect、每个 effect 维护一组 deps 集合反向引用，双向 `Set` 交叉引用需要大量集合遍历与删除。3.5 改为每个依赖关系用一个 **`Link` 节点**表示，同一属性的所有订阅者串成一条链（`nextSub`/`prevSub`），同一 effect 订阅的所有属性也串成另一条链（`nextDep`/`prevDep`）。收集、移动、清理依赖全部变成 O(1) 指针操作，几乎不新建 `Set` 包装对象，GC 压力骤减。
2. **版本计数（Version Counting）取代部分脏检查递归**：每个 `Dep` 维护 `version`（值真正改变才自增），每个 `Link` 记录上次同步时的版本号。传播更新时用版本号快速判断上游 computed/属性**自上次同步后是否真变过**——不需要为确认脏不脏去提前执行一遍所有上游 computed getter，避免「computed 重算后值没变却仍传导下游重渲染」和深层链递归脏检查开销。
3. **Props 解构响应式正式化（Reactive Props Destructure）**：3.5 之前 `const { foo } = defineProps(...)` 解构出的 `foo` 是普通快照变量，解构即丢响应式；3.5 起编译器把模板与 `<script setup>` 里的解构变量引用**编译期自动改写为 `props.foo`**，因此 `watch(() => foo, ...)` 直接追踪、函数传参 `foo` 在运行期读取最新值，不需要再手动 `toRefs`。

## 调度器、渲染机制与异步边界 {#scheduler-and-rendering}

### Scheduler 微任务队列与 nextTick / flush

组件渲染函数本身是一个 effect，但调度不走同步执行而是 **`queueJob` 放入内部队列，用 `Promise.then(flushJobs)` 微任务统一刷新**：
- **批量合并**：同步代码连写三次 `count.value++` 只会入队一次（按 job id 去重），同步栈跑完后在微任务里只 render 一次 DOM。
- **flush 时机**：`pre`（watch 默认时机，在组件 DOM 更新**前**执行，此时读 DOM 是旧值）、`post`（在组件 DOM 更新**后**执行，`nextTick` 回调本质挂在当前 flush 微任务 Promise 链之后，即 post 阶段之后）、`sync`（同步立即执行，极少用）。
- **`nextTick` 原理**：返回挂在 `currentFlushPromise.then(...)` 上的 Promise。标准用法 `state.x = 1; await nextTick(); readDomSize()`，确保微任务 flush 完 DOM 已更新后再测尺寸。

### 异步组件、Suspense 与 Teleport

- **`defineAsyncComponent`**：接收 loader `() => import('./Heavy.vue')`，首次渲染才下载组件 chunk，支持配 `loadingComponent`、`errorComponent`、`delay`、`timeout`；加载成功后缓存结果。适合「点开弹窗才加载富文本/复杂图表」。
- **`Suspense`（内置组件）**：捕获子孙异步 setup（`<script setup>` 顶层 `await`）和异步组件 Promise，用 `#fallback` 显示骨架屏、`#default` 显示就绪内容。客户端主要做「等就绪再挂载/切占位」；错误兜底配合 `onErrorCaptured`。
- **`<Teleport to="body">` 与样式坑**：把弹窗/Tooltip 渲染到指定 DOM 容器（如 `body`），根治两个布局坑：父级 `overflow: hidden` 裁切浮层、**父级带 `transform`/`filter` 使 `position: fixed` 退化为相对父级定位**（transform 会创建新的包含块）。支持 `:disabled` 响应式切换传送开关。坑：**`<style scoped>` 样式选择器或全局弹窗层级样式失效**——scoped 靠加 `data-v-xxx` 属性，DOM 被移到 body 后跨组件父级 scoped 后代选择器匹配不到，最稳妥做法是给传送内容固定一个专属全局 class 前缀样式。

## 高级组合式模式 {#composition-patterns}

### Composables 封装规范

自定义 Composable（`useXxx`）= **响应式状态 + 生命周期绑定副作用清理 + 逻辑封装**，规范三点：
1. **返回装 ref 的普通对象**：让调用方直接解构 `const { loading } = useFetchList()` 不丢响应式（因为解构的是 ref 对象而非基本值）。
2. **清理动作绑作用域**：内部定时器、WebSocket、事件监听用 `onScopeDispose`（同时覆盖组件卸载和手动 `effectScope` 停止）自动清理，不让调用方背漏清锅。
3. **入参兼容 ref/getter/原值**：参数类型用 `MaybeRefOrGetter<T>`，内部用 `toValue(source)` 读取，watch 里监听 getter 自动追踪。

```ts
// composables/useEventListener.ts
import { toValue, type MaybeRefOrGetter, watch } from 'vue'

export function useEventListener(
  target: MaybeRefOrGetter<EventTarget | null | undefined>,
  event: string,
  handler: (e: Event) => void
) {
  // watch 自动追踪 target（例如弹窗打开后才出现的 ref），onCleanup 在切目标或卸载时解绑旧监听
  watch(() => toValue(target), (el, _old, onCleanup) => {
    if (!el) return
    el.addEventListener(event, handler)
    onCleanup(() => el.removeEventListener(event, handler))
  }, { immediate: true }) // watch 本身注册在当前 effectScope 下，组件卸载自动停止并触发最后一次 onCleanup
}
```

### provide / inject、Renderless 与 defineModel

- **provide / inject 类型安全**：用 `Symbol` 类型 `InjectionKey<T>` 作 key，杜绝字符串重名且 `inject` 自动推导出 `T | undefined`；响应式上下文传 `ref`（只读副本可配 `readonly`）+ 修改方法，让修改入口收敛。

```ts
// theme.ts
import { inject, provide, readonly, ref, type InjectionKey, type Ref } from 'vue'

interface ThemeCtx { theme: Ref<'light' | 'dark'>; toggle: () => void }
export const ThemeKey: InjectionKey<ThemeCtx> = Symbol('theme')

export function provideTheme() {
  const theme = ref<'light' | 'dark'>('light')
  const toggle = () => { theme.value = theme.value === 'light' ? 'dark' : 'light' }
  provide(ThemeKey, { theme: readonly(theme) as Ref<'light' | 'dark'>, toggle })
}

export function useTheme() {
  const ctx = inject(ThemeKey)
  if (!ctx) throw new Error('useTheme 必须在 provideTheme 祖先下调用')
  return ctx
}
```

- **Renderless（无渲染组件）**：组件自己不写具体样式标签，只维护状态与逻辑，通过**作用域插槽 `<slot :prop>`** 把状态交给父组件自由写 UI，实现逻辑与样式彻底解耦（如倒计时、无限滚动、表格排序状态机）。

```vue
<!-- CountdownRenderless.vue 使用：<CountdownRenderless :seconds="10" v-slot="{ remain }">{{ remain }}s</CountdownRenderless> -->
<script setup lang="ts">
import { ref, onUnmounted } from 'vue'
const props = defineProps<{ seconds: number }>()
const remain = ref(props.seconds)
const timer = setInterval(() => { if (remain.value > 0) remain.value-- }, 1000)
onUnmounted(() => clearInterval(timer))
</script>
<template>
  <slot :remain="remain" :reset="() => (remain = props.seconds)" />
</template>
```

- **`defineModel`（Vue 3.4+）**：`const model = defineModel<string>({ default: '' })` 一行替代 `props.modelValue` + `emit('update:modelValue')` + computed 样板；返回 `ModelRef`，可直接赋值触发更新，支持 `defineModel('title')` 多 v-model 与修饰符参数。
- **props 校验与 `attrs` 透传（fallthrough）**：`defineProps` 编译时根据 TS 类型生成运行时类型/必填校验（或用 `validator` 函数自定义校验），props 单向只读不可直接改。父组件传入但未声明在 `props`/`emits` 的属性（`class`、`style`、`id`、`@click`）会**自动落到单根节点子组件的根元素**；多根节点（Fragment）不自动继承需手动 `v-bind="$attrs"`。封装 `<BaseInput>` 内部包 `div` 而希望 `class`/事件落到内部 `<input>` 上时，用 `defineOptions({ inheritAttrs: false })` 关掉根节点自动透传并手动在 `<input v-bind="$attrs">` 绑定。

## 自定义指令实现 {#custom-directives}

生命周期钩子：`created` → `beforeMount` → `mounted`（DOM 已插入父节点时）→ `beforeUpdate` → `updated` → `beforeUnmount` → `unmounted`。`<script setup>` 内定义 **`vLoading`（驼峰）** 常量即可在模板用 `v-loading`。

```ts
// 1. v-loading 遮罩指令：el 上缓存遮罩节点引用，updated 切换显隐，unmounted 必须 remove 防泄漏
import type { Directive } from 'vue'

type ElWithMask = HTMLElement & { _mask?: HTMLDivElement }
function setMask(el: ElWithMask, show: boolean) {
  if (show && !el._mask) {
    if (getComputedStyle(el).position === 'static') el.style.position = 'relative'
    const mask = document.createElement('div')
    mask.textContent = '加载中...'
    mask.style.cssText = 'position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(255,255,255,.6);z-index:9;'
    el.appendChild(mask)
    el._mask = mask
  } else if (!show && el._mask) {
    el._mask.remove()
    delete el._mask
  }
}
export const vLoading: Directive<ElWithMask, boolean> = {
  mounted: (el, b) => setMask(el, b.value),
  updated: (el, b) => setMask(el, b.value),
  unmounted: (el) => setMask(el, false)
}

// 2. v-debounce 点击防抖指令（闭包持有 timer，unmounted 清除定时器）
export const vDebounce: Directive<HTMLElement, () => void> = {
  mounted(el, binding) {
    let timer: ReturnType<typeof setTimeout> | null = null
    const onClick = () => {
      if (timer) clearTimeout(timer)
      timer = setTimeout(() => binding.value?.(), 500)
    }
    ;(el as ElWithMask & { _onClick?: () => void })._onClick = onClick
    el.addEventListener('click', onClick)
  },
  unmounted(el) {
    const target = el as ElWithMask & { _onClick?: () => void }
    if (target._onClick) el.removeEventListener('click', target._onClick) // 必须解绑同一个函数引用！
  }
}
```

## 新特性专节：v-memo、useTemplateRef、watch 清理与 markRaw {#vue35-and-memo}

### `v-memo` 与 `v-once`

- **`v-once`**：元素/组件只渲染一次，后续父组件更新永久跳过，适合渲染后再也不变的长静态说明区。
- **`v-memo="[deps]"`**：给子树或 `v-for` 项做**依赖数组 `===` 浅比较缓存**，依赖值没变整棵子树直接跳过 patch。典型场景：**1000 行列表只切换某一行选中态**：

```vue
<!-- 只让选中态发生变化的那几行更新，其余行全部命中缓存 -->
<ItemRow
  v-for="item in list"
  :key="item.id"
  v-memo="[item.id === selectedId, item]"
  :data="item"
  :active="item.id === selectedId"
/>
```

注意：如果渲染依赖了数组外的新变量且只原地改了其深层字段，要把该变量加进 `v-memo` 数组，否则会看到旧 UI。

### Vue 3.5 `useTemplateRef` 替代字符串模板 ref

旧写法 `const el = ref(null)` 靠模板字符串 `ref="el"` 名字硬匹配，重构改名 TS 不报错；且 `v-for` 中 ref 数组顺序在 3.5 前不保证与源数据顺序一致。Vue 3.5 **`useTemplateRef('name')`** 返回专用的响应式模板引用，泛型直接约束类型：

```vue
<script setup lang="ts">
import { useTemplateRef, onMounted } from 'vue'
import ChildComp from './ChildComp.vue'

const inputRef = useTemplateRef<HTMLInputElement>('myInput')
const childRef = useTemplateRef<InstanceType<typeof ChildComp>>('childComp')

onMounted(() => {
  inputRef.value?.focus()
  childRef.value?.resetView() // 子组件需 defineExpose({ resetView })，类型自动提示暴露方法
})
</script>

<template>
  <input ref="myInput" />
  <ChildComp ref="childComp" />
</template>
```

动态列表收集多个 DOM 更稳妥的做法仍是函数式 ref `:ref="(el) => ..."` 配合 Map 手动维护。

### `onWatcherCleanup` / watch 清理参数解决异步竞态

搜索框连续输入 `a` → `ab` 触发两个请求，`a` 反而后返回会覆盖正确结果。Vue 提供副作用清理：在 `watch` 回调第三个参数 `onCleanup` 或 Vue 3.5 全局函数 **`onWatcherCleanup`** 里注册清理函数，在**下一次回调执行前、watch 停止或组件卸载时**自动执行。

```ts
import { ref, watch, onWatcherCleanup } from 'vue'

const keyword = ref('')
const list = ref<string[]>([])

watch(keyword, async (kw) => {
  if (!kw) { list.value = []; return }
  const controller = new AbortController()

  // onWatcherCleanup 优势：可注册多个清理器，且可在任意嵌套子函数中调用无需层层传 onCleanup 参数
  onWatcherCleanup(() => controller.abort())

  try {
    const res = await fetch(`/api/search?q=${encodeURIComponent(kw)}`, { signal: controller.signal })
    list.value = await res.json() // 旧请求已被 abort，过期数据不会写回 list
  } catch (e) {
    if ((e as Error).name !== 'AbortError') console.error(e)
  }
})
```

### `shallowRef` / `shallowReactive` / `markRaw` 防 Cesium 被 Proxy 包裹

这是 **Cesium / Three.js / WebGL / ECharts 实例接入 Vue 最常见也最致命的坑**（呼应 [Cesium 封装要点](/frontend/vue-engineering#vue-组件中封装-cesium-的实践要点)）：

- **为什么被 `ref()`/`reactive()` 包会出问题**：`ref` 对对象值会深层递归 `reactive` 代理。而三维引擎内部有成百上千个 `Cartesian3`/`Matrix4`、TypedArray 缓冲和类实例：
  1. **性能暴跌**：渲染循环每帧读写数万次坐标/矩阵属性全经过 Vue 的 Proxy `get` 拦截与依赖收集，60fps 直接掉到个位数；
  2. **运行直接报错**：第三方库常用私有字段校验或内部 WeakMap 身份验证，要求方法的 `this` 必须是原始对象而非 Proxy，否则抛 `TypeError: incompatible receiver`。
- **解决组合**：
  - `shallowRef`：只追踪 `.value` 这一层引用替换（`viewerRef.value = newViewer` 会触发响应式），`.value` 内部属性**完全不代理**——三维实例首选；
  - `shallowReactive`：只代理根层属性增删改，嵌套对象原样保留；
  - `markRaw(obj)`：打 `__v_skip` 标记让对象**永不被 Vue 转 Proxy**，适合放进 Pinia store 或大型响应式对象里持有非 UI 实例。普通组件内部不需要响应式的实例直接写普通变量 `let viewer` 最省事。

```ts
import { shallowRef, markRaw } from 'vue'
import * as Cesium from 'cesium'

const viewerRef = shallowRef<Cesium.Viewer | null>(null)

function initViewer(container: HTMLElement) {
  const rawViewer = markRaw(new Cesium.Viewer(container)) // 双保险永不代理
  viewerRef.value = rawViewer
}

// 后续操作直接调原生 API，零 Proxy 开销
function flyHome() {
  viewerRef.value?.camera.flyHome(1.5)
}
```

## Vue 3.6 Vapor Mode 专节 {#vapor-mode}

### Vapor 原理：去掉虚拟 DOM 层

传统链路：**数据变 → 执行组件 render 生成新 vnode 树 → diff（即使 Block/patchFlag 剪枝）→ DOM patch**。Vapor Mode 是 Vue 3.6 引入的**无虚拟 DOM 编译模式**（编译思路类似 SolidJS / Svelte 5）：编译器在编译期直接定位「哪个 DOM 节点绑定哪个响应式值」，生成**直接操作真实 DOM（创建节点、改 `nodeValue` / 属性）并把操作挂到细粒度响应式 `effect` 上**的代码。状态更新时直接改对应的那个文本节点或属性，**不创建 vnode、不跑 vnode diff**，在高频动态更新场景下获得接近 Solid/Svelte 5 的性能与更低内存，同时**沿用 Vue 的响应式系统、生命周期和 `<script setup>` 心智**。

### 如何开启与示例

支持组件级显式开启（`<script setup vapor>`），也支持在 Vapor 组件内与普通 VDOM 组件通过 interop 混用：

```vue
<!-- CounterVapor.vue -->
<script setup vapor lang="ts">
import { ref } from 'vue'

const count = ref(0)
</script>

<template>
  <div class="counter">
    <!-- 编译后直接绑定文本节点更新，不生成 span/p 的 vnode，不走 diff -->
    <p>Count: {{ count }}</p>
    <button @click="count++">+1</button>
  </div>
</template>
```

纯 Vapor 应用根可用 `createVaporApp(App).mount('#app')` 启动（不加载 VDOM 运行时）；需要混用传统组件则用普通 `createApp` 开启互操作。

### 当前生态状态（截至 2026 年 12 月）与限制

- **发布阶段**：Vue 3.6 当前处于 **RC（Release Candidate，如 3.6.0-rc.x）** 阶段，逼近正式版但**尚未正式 GA**，面试和立项时务必标明「RC 阶段、API 细节可能随版本微调」。
- **生态支持**：**Nuxt 4.6（2026 年 10 月发布）已支持 Vapor 的 interop 模式**（需 `vue` 为 `^3.6.0-rc.x`，应用根仍是 VDOM，单个组件用 `<script setup vapor>` 按需开启；**Nuxt 3 已 EOL，当前主力是 Nuxt 4**）。
- **限制与适用场景**：
  - **不支持 Options API**（必须写 `<script setup>` Composition API）；
  - 手写 `h()` render 函数组件、部分复杂动态插槽组合和特定内置组件交互存在兼容边界（以具体 RC 版本文档为准）；
  - 混用 interop 时，性能优势只在 Vapor 组件子树内部生效，外层 VDOM 父组件更新仍走它自己的 diff 流程；
  - **推荐先试点**：纯 `<script setup>` 编写的高频实时数据看板、三维 HUD 浮层、独立营销交互卡片、长列表渲染单元；暂不强切依赖复杂 Options 代码或只提供 VDOM 封装的重型第三方组件（如部分老表格弹窗库）页面。

相关笔记：
- [Vue 3 全家桶、Vite 与前端工程化](/frontend/vue-engineering)
- [TypeScript 类型体操与工程级类型安全](/frontend/ts-engineering)
- [网络请求、WebSocket 与性能优化](/frontend/network-perf)
