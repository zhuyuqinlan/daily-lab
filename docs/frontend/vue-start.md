---
title: 第 3 课：Vue 3 组件化入门与实战
description: Vue 3 零基础入门实战课：Vite 项目搭建、模板语法、ref/computed/watch 响应式、组件通信、生命周期与第三方库集成，组件化重写待办清单。
updated: '2026-12-30'
---

# 第 3 课：Vue 3 组件化入门与实战

前两课我们徒手写了网页结构和交互，这一课开始用现代前端框架 **Vue 3** 来开发。这一课需要你会用命令行（Windows 推荐用 PowerShell 或终端 Terminal）、安装了 Node.js（18.18+，推荐 20/22 LTS）以及包管理器 pnpm（`npm install -g pnpm` 即可安装）。

## 为什么需要框架：告别手动 DOM {#why-framework}

回看第 2 课的待办清单，虽然我们只有 3 条数据，但为了让它正确显示，你得手动写：

1. 根据筛选条件过滤数组；
2. `replaceChildren()` 清空旧 DOM；
3. `createElement` 一个个建复选框、文字、按钮，挂上 `dataset` 和类名；
4. 在事件回调里记得手动调 `render()`——一旦新增了一个修改数据的入口却忘了调 `render()`，界面就和数据不一致了。

这还只是一个列表。真实项目有几百个字段、几十个互相联动的输入框、弹窗、路由跳转，手动维护 DOM 很快就会失控：**你脑子里要想的不是「业务数据变成什么样」，而是「第几行 DOM 的第几个子节点要怎么改」**。

Vue 的核心思想就是反过来：**你只负责声明「数据（状态）长什么样时，界面应该长什么样」，由 Vue 自动追踪数据变化并精准更新 DOM**。这就是「声明式渲染」与「响应式系统」。同时 Vue 允许你把界面拆成一个个独立、可复用的「组件」（按钮、搜索框、卡片、弹窗各管各的），这叫做「组件化」。

## 用 Vite 创建 Vue 项目 {#setup-vite}

Vue 官方推荐用 **Vite**（新一代前端构建工具）创建项目。打开电脑终端，在你想放代码的目录里依次执行：

```bash
# 1. 使用官方脚手架创建名为 vue-demo 的 Vue + TypeScript 模板项目
pnpm create vite vue-demo -- --template vue-ts

# 2. 进入项目目录
cd vue-demo

# 3. 安装项目所需的依赖包（会在目录下生成 node_modules）
pnpm install

# 4. 启动本地开发服务器（支持热更新：改代码保存后浏览器立刻更新）
pnpm dev
```

执行 `pnpm dev` 后终端会打印一个地址（通常是 `http://localhost:5173`），按住 Ctrl 点击或复制到浏览器打开。此时试着打开 `src/App.vue` 改几个字并保存，页面不用手动刷新就变了。

**项目目录里每个关键文件是干什么的**

```text
vue-demo/
├─ index.html          # 网页入口 HTML（Vite 直接处理它）
├─ package.json        # 项目清单：依赖列表、dev/build 脚本命令
├─ vite.config.ts      # Vite 配置文件（配置插件、代理、端口等）
├─ tsconfig.json       # TypeScript 类型检查配置
└─ src/
   ├─ main.ts          # JS/TS 应用入口：创建 Vue 应用并挂载到页面
   ├─ App.vue          # 根组件：整个页面的最外层容器
   ├─ main.ts 等样式   # 以及 style.css、assets/ 静态资源、components/ 子组件目录
```

- `index.html`：和前两课的 HTML 很像，但 `<body>` 里通常只有一个 `<div id="app"></div>` 挂载点，以及 `<script type="module" src="/src/main.ts"></script>`。页面真正的内容由 Vue 动态塞进 `#app` 里。
- `vite.config.ts`：里面默认调用了 `defineConfig({ plugins: [vue()] })`。`vue()` 插件负责让 Vite 认识 `.vue` 文件、把它编译成浏览器能跑的 JS 代码。
- `src/main.ts`：执行 `createApp(App).mount('#app')`。意思是：以 `App.vue` 为根组件创建应用实例，把它挂到 `index.html` 的 `#app` 容器里。
- `src/App.vue`：你以后写页面主要改这里和它拆出来的子组件。

**SFC 单文件组件的三段结构**

`.vue` 文件叫「单文件组件」（Single File Component），把原本分散在 HTML、JS、CSS 三处、但要共同完成一个功能的代码收拢在一个文件里：

- `<template>`：组件的 HTML 结构模板（只能有一个根节点是 Vue 3 的宽松规则，多个并列根节点也支持）。
- `<script setup lang="ts">`：组件的数据、函数、逻辑。加了 `setup` 后里面声明的变量和函数会**自动暴露给模板**，不用手动 `return`。
- `<style scoped>`：组件的 CSS。加上 `scoped` 后 Vue 会给样式加上组件专属标记，**这里的样式只作用于当前组件，不会污染其他组件**（不加 `scoped` 就是全局样式）。

## 模板语法：让 HTML 和数据联动 {#template-syntax}

在 `<template>` 里，除了普通 HTML，还可以写 Vue 指令（以 `v-` 开头的特殊属性）。

**插值与属性绑定 `v-bind`（简写 `:`）**

- 双大括号插值 `{{ }}`：把 JS 表达式结果输出为**纯文本**（比如 `{{ count }}` 或 `{{ list.length }}`），它会自动转义 HTML 标签，防止 XSS。
- `v-bind`：把 HTML 属性绑定到 JS 变量上。简写就是一个冒号：`:`。例如 `:src="avatarUrl"` 对应 `img.src = avatarUrl`，`:disabled="isLoading"` 控制按钮禁用，`:class="{ active: isActive }"` 当 `isActive` 为真时加上 `active` 类，`:style="{ color: themeColor }"` 动态改样式。

**事件绑定 `v-on`（简写 `@`）与修饰符**

`v-on:click="handleClick"` 简写为 `@click="handleClick"`。修饰符写在事件名后面，用点号连接，把常用的事件处理细节声明出来：

- `@submit.prevent="onSubmit"`：等价于自动帮你调用 `e.preventDefault()` 再执行 `onSubmit`（处理表单必备）。
- `@click.stop="onInnerClick"`：阻止事件继续冒泡到外层元素（`.stop` 底层就是 `e.stopPropagation()`）。比如卡片整体可点击展开，里面有个删除按钮不希望触发卡片展开，就在删除按钮上写 `@click.stop`。
- 键盘与按键修饰符：`@keyup.enter="onEnter"`（按下回车触发）、`@keyup.esc`（按下 Esc 触发）。
- 传参写法：`@click="removeItem(item.id)"`，方法引用则写 `@click="handleClick"`（Vue 会自动把事件对象 `e` 作为第一个参数传入）。

**条件渲染 `v-if` 与 `v-show`**

两者都能控制元素显示或隐藏，但实现原理不同：

- `v-if="ok"`：为真时真正创建 DOM 节点，为假时**直接从 DOM 里销毁移除**。如果一开始就是假，元素根本不会渲染。还有配套的 `v-else-if` 和 `v-else`。
- `v-show="ok"`：元素**始终在 DOM 里**，只是切换内联样式 `display: none`。

怎么选？**切换频繁用 `v-show`**（比如反复点开收起的下拉菜单，省得反复创建销毁节点）；**条件很少变、或者初始化开销大用 `v-if`**（比如不同权限显示完全不同的管理面板，顺便保证隐藏时内部组件不运行）。

**列表渲染 `v-for` 与 `:key` 的讲究**

```html
<li v-for="item in todos" :key="item.id" v-on:click="toggle(item.id)">
  {{ item.text }}
</li>
```

`v-for` 一定要带 `:key`，且 **key 必须是在列表内唯一且稳定的值（通常用业务 id）**。为什么不推荐用 `:key="index"`（数组下标）？

Vue 更新列表时会「就地复用 DOM 元素」以提高性能。假设列表有两项 `[{id:1, text:'吃饭'}, {id:2, text:'睡觉'}]`，用下标当 key 时第一项 key=0、第二项 key=1。现在删掉第一项「吃饭」，原第二项「睡觉」下标变成了 0！Vue 看到 key=0 还在，只是内容文字从「吃饭」变成了「睡觉」，于是**直接改已有 DOM 的文字，而不是移动节点**——如果元素内部有未绑定到数据的局部状态（比如输入框未提交的文字、CSS 过渡动画、焦点位置），它就会被错误地保留或串到另一条数据上，导致「删了 A，结果 B 的输入框内容变成了 A 的」。用稳定唯一的 `item.id` 做 key，Vue 就能准确知道谁被删了、谁该移动，一一对应不会错。

**双向绑定 `v-model` 的原理与 `v-html` 风险**

`<input v-model="keyword">` 看起来像是把数据「绑」在输入框上，其实它只是语法糖。展开写等价于：

```html
<input :modelValue="keyword" @update:modelValue="keyword = $event.target.value" />
```

也就是：把 `keyword` 值通过 `value`/`modelValue` 传给输入框显示，同时监听用户的 `input` 输入事件（模板里 `$event` 代表事件对象，在原生 input 上对应输入事件），把最新输入写回 `keyword`。`v-model` 同样可以用在 `<textarea>`、`<select>`、复选框和自定义组件上。

`v-html` 可以把字符串当 HTML 渲染（如 `v-html="richText"`），**风险与原生 `innerHTML` 一模一样**：一旦 `richText` 里含用户输入的 `<img onerror=...>` 就会执行恶意脚本。普通文本请永远用 `{{ }}`，确需富文本时务必先用 DOMPurify 等库清洗（参见后文安全专题链接）。

## 响应式核心与组件通信 {#reactivity-components}

**`ref` 与 `reactive`、为什么 script 里要写 `.value`**

Vue 只有把一个普通变量交给它的响应式系统包装，修改它时页面才会自动更新。

- `ref(初始值)`：返回一个「响应式引用对象」，真正的值装在它的 `.value` 属性里。基础类型（数字、字符串、布尔）和对象、数组都能装。在 `<script setup>` 里改值要写 `count.value++`。
- 为什么在模板 `<template>` 里不用写 `.value`？因为 Vue 编译模板时做了「自动解包」：发现 `count` 是一个 ref，就自动帮你取 `.value`。所以模板里直接写 `{{ count }}`。
- `reactive({ count: 0 })`：用 `Proxy` 包装一个对象，访问属性不用 `.value`（`state.count++`），但它**只能包装对象/数组**，不能包基本类型；而且不能整体重新赋值（`state = { count: 1 }` 会丢掉原代理导致失联）、直接解构属性也会丢失响应式。
- **实战建议**：统一优先用 `ref`（数组对象也都能用，整体替换 `.value = newList` 完全没问题），心智负担最小。用 `ref` 包数组时更新写法如：`todos.value.push(newItem)`、`todos.value = todos.value.filter(t => t.id !== id)`（注意 push 可以，但日常更推荐赋值新数组让逻辑更清晰）。

**`computed` 与 `watch` / `watchEffect`**

`computed`（计算属性）用于「根据已有数据算出一个新数据」，自带缓存：只有它依赖的响应式数据变化时才会重新计算，模板里读多少次都直接用上次结果。它本质是**只读的派生值**（除非你显式提供 setter）。

- `computed(() => list.filter(t => !t.done).length)`：未完成数量自动随列表变化。
- `watch` 和 `watchEffect` 是「侦听器」，用于**当数据变化时执行副作用操作**（比如发请求、写日志、操作非 Vue 控制的第三方库）：
  - `watch(source, (newVal, oldVal, onCleanup) => { ... })`：明确指定监听哪个源（`watch(keyword, ...)` 或 `watch(() => state.page, ...)`），默认惰性（第一次不执行，变化才执行），能拿到新旧值。
  - `watchEffect(() => { ... })`：不需要指定源，函数里用到了哪些响应式数据就自动追踪哪些，**立即先执行一次**。
- **清理函数（防止异步竞态）**：比如输入关键字搜索接口，用户快速输入「a」「ab」「abc」发了 3 个请求，如果第 1 个请求比第 3 个晚回来，慢结果就会覆盖快结果（竞态）。watch 的回调第三个参数是 `onCleanup`（或 Vue 3.5+ 的 `onWatcherCleanup`），每次下一次回调执行前会先执行上一次注册的清理函数，可以在里面用 `AbortController` 取消过期请求：

```javascript
import { ref, watch } from 'vue'

const keyword = ref('')
watch(keyword, async (kw, _oldKw, onCleanup) => {
  if (!kw) return
  const controller = new AbortController()
  onCleanup(() => controller.abort()) // 下次关键词变化前取消上一次未完成的请求
  try {
    const res = await fetch(`/api/search?q=${encodeURIComponent(kw)}`, { signal: controller.signal })
    const data = await res.json()
    console.log(data)
  } catch (err) {
    if (err.name !== 'AbortError') console.error(err)
  }
})
```

**组件之间怎么传数据：Props、Emits 与 Model**

组件设计的第一原则是**单向数据流**：父组件通过 props（属性）把数据「往下」传给子组件；子组件不能直接修改 props 里的值（Vue 会警告），而要通过 `emit`（自定义事件）发消息「往上」通知父组件，由父组件修改数据，再流下来给子组件。

在 `<script setup>` 里声明 props 和 emits 不需要导入，它们是编译器宏（写在 TypeScript 泛型尖括号里）：

```typescript
// Child.vue 中的写法示意
interface Props {
  title: string
  maxCount?: number
}
const props = withDefaults(defineProps<Props>(), {
  maxCount: 10, // 父组件没传 maxCount 时的默认值
})

// 声明子组件会向父组件发出哪些自定义事件
const emit = defineEmits<{
  change: [value: number] // 事件名 'change'，回调参数为一个 number
  remove: [id: string]
}>()

// 子组件内部想加 1 时，发事件请父组件改：
function increase() {
  emit('change', props.maxCount + 1)
}
```

父组件使用时就写成 `<Child title="待办" :max-count="5" @change="onChange" @remove="onRemove" />`（HTML 模板中 kebab-case 的 `max-count` 会自动对应 JS 里的驼峰 `maxCount`）。

- `defineModel` 简述（Vue 3.4+）：如果子组件要对某个值做双向绑定（比如子组件里的输入框），在子组件写 `const text = defineModel<string>()`，父组件使用 `<ChildInput v-model="text" />` 即可，省去手写 `modelValue` prop 和 `emit('update:modelValue', ...)` 的样板代码。
- 父组件拿子组件实例（模板 ref / `useTemplateRef`）：有时父组件确实需要直接调用子组件方法（如弹窗组件的 `open()`）或拿到里面的 DOM。在子组件模板写 `<Child ref="childRef" />`，父组件脚本里用 Vue 3.5+ 的 `useTemplateRef`（或在 `<script setup>` 顶层声明同名变量 `const childRef = ref(null)`，setup 早期版本靠同名自动关联）拿到引用。子组件里通过 `defineExpose({ open })` 主动暴露的方法父组件才能调用。能用 props/emits 解决的地方优先用 props/emits。

## 生命周期与第三方 DOM 库集成 {#lifecycle-third-party}

组件的一生会经历创建、挂载到页面、数据更新、最终从页面移除几个阶段，Vue 允许你在这些节点插入自己的代码：

- `onMounted(fn)`：组件**首次挂载到页面之后**触发。此时组件的根 DOM 已经存在，适合获取子元素尺寸、发首次数据请求、初始化第三方图表或地图。
- `onUpdated(fn)`：组件因响应式数据变化导致 DOM 更新完成后触发（新手期使用频率较低，很多场景用 `watch` 配合 `{ flush: 'post' }` 语义更清晰）。
- `onUnmounted(fn)`：组件即将从 DOM 卸载时触发。**所有手动注册的副作用都必须在这里清理**：`clearInterval` 清定时器、`removeEventListener` 移除全局事件监听、`observer.disconnect()` 断开 `ResizeObserver`、`chart.dispose()` 销毁图表实例。否则组件切走后定时器还在后台跑、监听还引用着已销毁的 DOM，造成内存泄漏和莫名报错。

**为什么要用 `shallowRef` / `markRaw` 装第三方大对象？**

Vue 3 的 `ref` 和 `reactive` 会把赋给它们的对象递归包成 `Proxy` 代理。ECharts 实例、Cesium 的 `Viewer` / `Entity`、地图图层等第三方库内部有极其庞大且复杂的循环引用对象图，而且它们用自己的内部机制检测状态。一旦被 Vue 深度 Proxy 化：

1. 你每次调用第三方 API 都要穿过一层层 Proxy 拦截器，性能急剧下降甚至卡顿爆炸；
2. 第三方库内部比较对象引用 `a === b` 时拿到的是代理壳子而非原对象，可能触发奇怪的逻辑 bug。

解决办法：第三方实例**只做浅层响应式或直接不做响应式包装**——用 `shallowRef(null)`（只追踪 `.value` 整体替换，不深度代理内部属性）存放实例，或者给不需要 Vue 追踪的内部对象包一层 `markRaw(obj)` 跳过 Proxy 化。同时第三方库画在容器 DOM 里的内容也不要让 Vue 去接管修改。

**完整组件示例：Vue 挂载 ECharts 折线图**

先安装依赖 `pnpm add echarts`，再新建 `src/components/SalesChart.vue`：

```vue
<script setup lang="ts">
import { ref, shallowRef, onMounted, onUnmounted, watch } from 'vue'
import * as echarts from 'echarts'

const props = defineProps<{ data: number[] }>()
const chartEl = ref<HTMLElement | null>(null)
// 关键：ECharts 实例内部对象庞大，绝不能用深层 reactive/ref 代理
const chart = shallowRef<echarts.ECharts | null>(null)
let resizeObserver: ResizeObserver | null = null

function renderChart() {
  if (!chart.value) return
  chart.value.setOption({
    xAxis: { type: 'category', data: props.data.map((_, i) => `第${i + 1}天`) },
    yAxis: { type: 'value' },
    series: [{ type: 'line', data: props.data }],
  })
}

onMounted(() => {
  if (!chartEl.value) return
  chart.value = echarts.init(chartEl.value)
  renderChart()
  // 容器尺寸变化时自适应重绘（监听父元素比监听 window 更准）
  resizeObserver = new ResizeObserver(() => chart.value?.resize())
  resizeObserver.observe(chartEl.value)
})

watch(() => props.data, renderChart, { deep: true })

onUnmounted(() => {
  resizeObserver?.disconnect() // 1. 清理尺寸监听
  resizeObserver = null
  chart.value?.dispose() // 2. 销毁 ECharts 实例，释放画布与事件
  chart.value = null
})
</script>

<template>
  <div ref="chartEl" class="chart-box"></div>
</template>

<style scoped>
.chart-box { width: 100%; height: 320px; }
</style>
```

父组件只要传数据：`<SalesChart :data="sales" />`，图表挂载、数据更新、尺寸自适应、销毁清理全部自动闭环。同样的套路放到 Cesium 上就是 `shallowRef` 存 `Viewer`、在 `onMounted` 里初始化、`onUnmounted` 里 `viewer.destroy()`。

## 实战：用 Vue 3 组件化重写待办清单 {#todo-vue}

现在用组件化方式重写第 2 课的待办清单，并拆成三个子组件加一个根组件：

- `TodoInput.vue`：负责输入与校验，通过自定义事件把合法文本发给父组件；内部用 `defineModel` 练习双向绑定（这里让它绑定输入草稿）。
- `TodoFilter.vue`：三个筛选按钮，接收当前选中的筛选值，点击时通过事件通知父组件切换。
- `TodoItem.vue`：展示单条待办，负责勾选与删除按钮的展示与向上发事件。
- `App.vue`：唯一持有 `todos` 数据源和筛选状态的地方，负责过滤计算并分发给子组件。

状态依然**只放在内存变量里**（不写 `localStorage`），与第 2 课保持一致，符合本站纯静态无持久化示例约定。

**1. 新建 `src/components/TodoInput.vue`**

这里用 `defineModel` 绑定草稿文字，用 `defineEmits` 发提交事件：

```vue
<script setup lang="ts">
import { ref } from 'vue'

const draft = defineModel<string>({ default: '' })
const emit = defineEmits<{
  submit: [text: string]
}>()

const errorMsg = ref('')

function onSubmit() {
  const text = draft.value.trim()
  if (!text) {
    errorMsg.value = '内容不能为空，请输入点什么吧'
    return
  }
  emit('submit', text) // 通知父组件添加，父组件添加成功后再清空
  draft.value = ''
  errorMsg.value = ''
}
</script>

<template>
  <form class="todo-input" @submit.prevent="onSubmit">
    <div class="row">
      <input v-model="draft" type="text" placeholder="今天要做点什么？" maxlength="50" />
      <button type="submit">添加</button>
    </div>
    <p v-if="errorMsg" class="error">{{ errorMsg }}</p>
  </form>
</template>

<style scoped>
.row { display: flex; gap: 8px; }
input { flex: 1; min-width: 0; min-height: 44px; padding: 0 12px; border: 1px solid #cbd5e1; border-radius: 8px; font-size: 16px; }
button { min-height: 44px; padding: 0 16px; border: none; border-radius: 8px; background: #2563eb; color: #fff; cursor: pointer; }
.error { color: #dc2626; font-size: 13px; margin: 6px 0 0; }
</style>
```

**2. 新建 `src/components/TodoFilter.vue`**

`filter` 类型用联合类型限制只能是三种值之一：

```vue
<script setup lang="ts">
export type FilterType = 'all' | 'active' | 'done'

const props = defineProps<{ modelValue: FilterType }>()
const emit = defineEmits<{
  'update:modelValue': [value: FilterType]
}>()

const options: { label: string; value: FilterType }[] = [
  { label: '全部', value: 'all' },
  { label: '进行中', value: 'active' },
  { label: '已完成', value: 'done' },
]
</script>

<template>
  <div class="filters">
    <button
      v-for="opt in options"
      :key="opt.value"
      type="button"
      :class="{ active: opt.value === props.modelValue }"
      @click="emit('update:modelValue', opt.value)"
    >
      {{ opt.label }}
    </button>
  </div>
</template>

<style scoped>
.filters { display: flex; gap: 8px; margin: 8px 0 12px; }
button { min-height: 44px; padding: 0 12px; border: none; border-radius: 8px; background: #f1f5f9; color: #475569; cursor: pointer; }
button.active { background: #dbeafe; color: #1d4ed8; font-weight: 600; }
</style>
```

上面 `TodoFilter` 手写了 `modelValue` + `update:modelValue`（和 `defineModel` 等价），这样父组件既可以用 `v-model` 简写，也能看清双向绑定底层是怎么工作的。注意：**不要写 `<script setup>` 和 `export` 在同一个 `<script>` 块冲突**——上面第一个 `<script setup>` 里写 `export type` 在 Vue 编译器中允许，但为稳妥你也可以把 `export type FilterType` 单独放到一个不写 `setup` 的普通 `<script lang="ts">` 块里；如果只在文件内使用，直接写 `type FilterType = ...` 去掉 `export` 最省心。

**3. 新建 `src/components/TodoItem.vue`**

子组件**绝不直接修改 `props.item.done`**，而是发出 `toggle` 事件，把「改成什么样子」的决定权交给持有数据的父组件——这就是 props 单向数据流原则：

```vue
<script setup lang="ts">
export interface Todo {
  id: number
  text: string
  done: boolean
}

const props = defineProps<{ item: Todo }>()
const emit = defineEmits<{
  toggle: [id: number, done: boolean]
  remove: [id: number]
}>()
</script>

<template>
  <li class="todo-item" :class="{ done: props.item.done }">
    <input
      type="checkbox"
      :checked="props.item.done"
      @change="emit('toggle', props.item.id, ($event.target as HTMLInputElement).checked)"
    />
    <span class="text">{{ props.item.text }}</span>
    <button type="button" class="del" @click="emit('remove', props.item.id)">删除</button>
  </li>
</template>

<style scoped>
.todo-item { display: flex; align-items: center; gap: 10px; padding: 10px 0; border-bottom: 1px solid #f1f5f9; list-style: none; }
.todo-item.done .text { text-decoration: line-through; color: #94a3b8; }
.text { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.del { min-height: 44px; padding: 0 8px; border: none; background: transparent; color: #ef4444; cursor: pointer; }
</style>
```

同理 `export interface Todo` 也可以移到单独 `types.ts` 文件或去掉 `export` 后在本文件使用（`App.vue` 里也可再写一次同名接口，结构一致即可）。

**4. 改写根组件 `src/App.vue`（包含异步加载与三态演示）**

在 `App.vue` 里同时放入一个「模拟异步加载」：点击「加载云端推荐待办」时，用本地封装返回 `Promise` 的函数模拟网络延迟，并在界面上清晰处理**加载中（loading）、加载失败（error）、空数据（empty）**三种状态——真实项目 `fetch` 请求接口时也是完全相同的骨架：

```vue
<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import TodoInput from './components/TodoInput.vue'
import TodoFilter, { type FilterType } from './components/TodoFilter.vue'
import TodoItem, { type Todo } from './components/TodoItem.vue'

// 1. 内存状态：不写 localStorage
let nextId = 4
const todos = ref<Todo[]>([
  { id: 1, text: '搭好 HTML/CSS 页面结构', done: true },
  { id: 2, text: '用原生 JS 写过一遍待办', done: true },
  { id: 3, text: '用 Vue 3 组件化重写待办', done: false },
])
const filter = ref<FilterType>('all')
const draft = ref('')

// 异步三态：loading（加载中）、error（错误信息，空字符串表示无错）、items（远程数据）
const loading = ref(false)
const errorMsg = ref('')
const remoteItems = ref<Todo[]>([])

// 用本地 Promise 模拟网络请求；shouldFail 参数用来演示失败态
function mockFetchTodos(shouldFail: boolean): Promise<Todo[]> {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      if (shouldFail) {
        reject(new Error('模拟网络异常：服务器连接超时'))
      } else {
        resolve([
          { id: 101, text: '模拟远程：学习 Pinia 状态管理', done: false },
          { id: 102, text: '模拟远程：阅读 Vue Router 文档', done: false },
        ])
      }
    }, 800)
  })
}

async function loadRemote(shouldFail = false) {
  loading.value = true
  errorMsg.value = ''
  try {
    const list = await mockFetchTodos(shouldFail)
    remoteItems.value = list // 正常返回（也可再测空数组 [] 看空态）
  } catch (err) {
    errorMsg.value = err instanceof Error ? err.message : '未知错误'
  } finally {
    loading.value = false // 成功失败都要关掉 loading
  }
}

// 页面首次挂载后自动拉取一次
onMounted(() => {
  loadRemote(false)
})

// 2. 派生数据用 computed：依赖 todos 或 filter 变化时自动重算并缓存
const visibleTodos = computed(() => {
  if (filter.value === 'active') return todos.value.filter(t => !t.done)
  if (filter.value === 'done') return todos.value.filter(t => t.done)
  return todos.value
})
const activeCount = computed(() => todos.value.filter(t => !t.done).length)

// 3. 修改数据的方法集中在父组件
function addTodo(text: string) {
  todos.value.unshift({ id: nextId++, text, done: false })
}
function toggleTodo(id: number, done: boolean) {
  const target = todos.value.find(t => t.id === id)
  if (target) target.done = done
}
function removeTodo(id: number) {
  todos.value = todos.value.filter(t => t.id !== id)
}
function importRemoteItems() {
  // 把尚未导入的远程项合并进来（用 id 去重）
  const existingIds = new Set(todos.value.map(t => t.id))
  const fresh = remoteItems.value.filter(t => !existingIds.has(t.id))
  todos.value = [...fresh, ...todos.value]
}
</script>

<template>
  <main class="app">
    <h1>Vue 待办清单</h1>
    <p class="summary">共 {{ todos.length }} 项，剩余 {{ activeCount }} 项进行中</p>

    <TodoInput v-model="draft" @submit="addTodo" />
    <TodoFilter v-model="filter" />

    <ul class="list">
      <TodoItem
        v-for="item in visibleTodos"
        :key="item.id"
        :item="item"
        @toggle="toggleTodo"
        @remove="removeTodo"
      />
    </ul>
    <p v-if="visibleTodos.length === 0" class="tip">当前分类下没有待办，换个筛选或新增一条吧</p>

    <section class="remote-box">
      <h2>云端推荐任务（异步三态演示）</h2>
      <div class="btn-group">
        <button type="button" @click="loadRemote(false)">重新加载</button>
        <button type="button" @click="loadRemote(true)">模拟请求失败</button>
        <button v-if="remoteItems.length" type="button" @click="importRemoteItems">导入到我的待办</button>
      </div>

      <!-- loading / error / 空数据 / 正常 四种渲染分支 -->
      <p v-if="loading" class="tip">正在加载推荐任务…</p>
      <div v-else-if="errorMsg" class="error-box">
        <p>{{ errorMsg }}</p>
        <button type="button" @click="loadRemote(false)">点击重试</button>
      </div>
      <p v-else-if="remoteItems.length === 0" class="tip">远程暂时没有推荐任务</p>
      <ul v-else>
        <li v-for="item in remoteItems" :key="item.id">{{ item.text }}</li>
      </ul>
    </section>
  </main>
</template>

<style scoped>
.app { max-width: 520px; margin: 0 auto; padding: 24px 16px; font-family: system-ui, sans-serif; color: #0f172a; }
h1 { font-size: 24px; margin: 0 0 4px; }
.summary { color: #64748b; font-size: 14px; margin: 0 0 16px; }
.list { padding: 0; margin: 0; }
.tip { color: #94a3b8; font-size: 14px; padding: 8px 0; }
.remote-box { margin-top: 32px; padding-top: 20px; border-top: 2px dashed #e2e8f0; }
.remote-box h2 { font-size: 16px; margin: 0 0 12px; }
.btn-group { display: flex; flex-wrap: wrap; gap: 8px; }
.btn-group button { min-height: 44px; padding: 0 12px; border: 1px solid #cbd5e1; border-radius: 8px; background: #fff; cursor: pointer; }
.error-box { background: #fef2f2; color: #b91c1c; border-radius: 8px; padding: 12px; font-size: 14px; }
.error-box p { margin: 0 0 8px; }
</style>
```

如果在终端执行 `pnpm build` 报错找不到 `export type` 从 `.vue` 导出类型，按上面提示把 `FilterType` 和 `Todo` 类型放到一个普通的 `src/types.ts` 文件里再 `import type { FilterType, Todo } from './types'` 导入即可（工程化项目中更推荐这样做）。把 `src/style.css` 里的默认居中布局限制清掉，页面就会居中清爽地显示。

回顾一遍这套代码的数据流：

1. `App.vue` 用 `ref` 持有 `todos` 和 `filter`，用 `computed` 算出 `visibleTodos`。
2. 数据通过 `:item="item"`、`v-model="filter"` 向下流入子组件。
3. 用户在子组件点击删除或切换筛选时，子组件只通过 `@remove`、`@update:modelValue` 向上发事件。
4. 父组件的事件处理函数修改 `todos.value` 或 `filter.value`，Vue 的响应式系统发现值变了，自动调度受影响的组件精准更新 DOM——不需要你写一行 `querySelector` 或手动调用 `render()`。

## 下一步学习路线 {#next-steps}

到这里，你已经掌握了 Vue 3 日常开发的 80% 核心套路。接下来按下面的顺序继续深入，就能逐步达到独立开发中大型应用的水平：

- 语言与浏览器地基：[HTML/CSS/JS、TS 与浏览器原理](/frontend/core-browser#event-loop)（闭包、原型、Promise 事件循环）与 [TypeScript 类型进阶](/frontend/ts-engineering#type-system-core)（`interface` 与 `type`、泛型、`Array<string>` 等类型注解写进 Vue 组件更稳）。
- Vue 全家桶与工程实践：[Vue 3 全家桶、Vite 与前端工程化](/frontend/vue-engineering)（深入响应式原理、Router 路由、Pinia 跨组件状态管理、Vite 构建配置）。
- 工程化与网络通信：[前端工程化与构建工具链](/frontend/engineering-build#package-managers)（包管理与分包优化）、[网络请求与性能优化](/frontend/network-perf)（Axios 封装、加载竞态与首屏性能）。
- 底层进阶与现代渲染：[Vue 3 底层进阶](/frontend/vue-advanced#mini-reactivity)（手写响应式、Diff 算法、新特性）、[浏览器安全与 SSR](/frontend/browser-sec-ssr#web-security-deep)（XSS 防御、SSR/SSG 服务端渲染原理）。

## 动手练习 {#practice}

1. **剩余计数清空按钮**：在待办根组件底部加一个「清除已完成（N）」按钮，当已完成数为 0 时按钮禁用（`:disabled`），点击后一次性移除所有已完成的待办。
   <details><summary>提示思路</summary>

   用 `computed` 算出 `doneCount`（`todos.value.filter(t => t.done).length`），按钮写 `:disabled="doneCount === 0"`，点击处理函数里 `todos.value = todos.value.filter(t => !t.done)`。

   </details>
2. **双击行内编辑待办**：给 `TodoItem.vue` 加编辑功能：双击文字时文字变成一个输入框并聚焦，按回车或失焦时 emit 新文本给父组件更新，按 Esc 取消编辑。编辑期间点击删除不要触发保存。
   <details><summary>提示思路</summary>

   在子组件用局部 `const editing = ref(false)` 和 `const editText = ref('')` 控制显示 `v-if` 输入框还是 `v-else` 文本，输入框绑定 `@keyup.enter`、`@keyup.esc` 与 `@blur` 事件。切到输入框后可用 `nextTick` 再调 `.focus()` 聚焦。

   </details>
3. **接入真实公开接口**：把 `mockFetchTodos` 换成真实网络请求 `fetch('https://jsonplaceholder.typicode.com/todos?_limit=5')`（注意把返回的 `title` 字段映射成你的 `text` 字段、`id` 加上偏移避免和本地 id 冲突），保留 loading/error/空数据三态，并测试断网（F12 Network 面板切 Offline）时错误提示与「点击重试」是否正常工作。
   <details><summary>提示思路</summary>

   检查 `res.ok` 是否为 true（HTTP 404/500 不会触发 fetch 的 catch，必须手动判断 `if (!res.ok) throw new Error('HTTP ' + res.status)`），成功时 `const data = await res.json()` 后 `remoteItems.value = data.map(...)`，并在 `finally` 里关闭 loading。

   </details>
