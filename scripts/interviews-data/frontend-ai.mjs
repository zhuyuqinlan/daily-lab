/**
 * 前端核心与 Vue 八股 + AI 应用与 Agent 八股 题库数据
 * 运行方式：通过 pnpm run sync:data 同步生成 docs/.vitepress/data/interviews/*.json
 */

export const sets = [
  {
    slug: 'frontend',
    title: '前端核心与 Vue 八股',
    category: 'frontend-ai',
    description: '覆盖 JavaScript 事件循环、闭包与 this、浏览器渲染、Vue 3 响应式与全家桶、Pinia 工程实践及前端性能优化的核心面试题。',
    questions: [
      {
        id: 'fe-eventloop-01',
        question: '谈谈 JS 事件循环：宏任务、微任务、Promise 与 async/await 的执行顺序如何判断？',
        tags: ['事件循环', 'Promise', 'async/await'],
        difficulty: '高频',
        answer: `### 参考答案
1. JS 是单线程执行模型，通过事件循环（Event Loop）协调同步代码、异步回调与渲染任务。
2. **宏任务（Macrotask）**：script 整体代码块、setTimeout、setInterval、setImmediate、I/O 回调等。
3. **微任务（Microtask）**：Promise.then/catch/finally 回调、queueMicrotask、MutationObserver、await 后面的代码。
4. 执行规则：先执行同步代码直到调用栈清空 → 清空当前所有微任务队列 → 浏览器判断是否需要渲染（一帧约 16.6ms）→ 取出一个宏任务执行 → 再次清空微任务，如此循环。
5. async/await 本质：async 函数返回 Promise；await 后面的表达式同步执行，但 await 之后的剩余函数体被包装进微任务（ES2019 之后优化为等待一次 Promise resolve，不再额外多跳一拍，具体输出要结合 Promise 嵌套层数分析）。

### 原理剖析
Event Loop 的核心是「调用栈 + 任务队列 + 微任务队列」。调用栈执行同步代码时遇到异步 API（如定时器），会交给浏览器 Web API 线程处理，到期后将回调推入宏任务队列。Promise 状态一旦变为 resolved/rejected，其 then 回调立即进入微任务队列。每执行完一个宏任务，引擎会不断检查并**清空微任务队列**，包括执行微任务过程中新产生的微任务（微任务插队特性）。因此微任务优先级永远高于下一个宏任务。常见陷阱是 Promise 构造函数内部是同步执行的，只有 .then 回调异步；而 await 右侧如果不是 Promise，也会被包装成 Promise.resolve 处理。

### 代码示例
\`\`\`javascript
console.log('1: 同步开始');

setTimeout(() => {
  console.log('6: setTimeout 宏任务');
  Promise.resolve().then(() => console.log('7: 定时器内的微任务'));
}, 0);

const p = Promise.resolve();
async function foo() {
  console.log('2: async 内同步');
  await p;
  console.log('5: await 之后的微任务');
}

foo();
p.then(() => console.log('4: Promise.then 微任务'));

// 执行推演：
// 1) 打印 '1'，注册 setTimeout（宏任务入队）；
// 2) 执行 foo() 打印 '2'，遇到 await 让出执行权，剩余部分（'5'）先入微任务队列；
// 3) 之后注册 p.then，其回调（'4'）排在微任务队列第二位；
// 4) 同步代码结束打印 '3'，随后按顺序清空微任务队列执行 '5' 与 '4'；
// 5) 微任务清空后取出 setTimeout 宏任务执行，打印 '6'，其内部 Promise 微任务最后打印 '7'。
console.log('3: 同步结束');
\`\`\`

上面代码精确执行顺序为：\`1: 同步开始\` → \`2: async 内同步\` → \`3: 同步结束\` → \`5: await 之后的微任务\` → \`4: Promise.then 微任务\` → \`6: setTimeout 宏任务\` → \`7: 定时器内的微任务\`。因为同步代码全部跑完后才消费微任务，且微任务按入队先后执行，最后才轮到 setTimeout 宏任务。`,
        relatedDocs: [
          { text: '复习：JS/TS 与浏览器原理', link: '/frontend/core-browser' }
        ]
      },
      {
        id: 'fe-closure-this-02',
        question: '请解释 JS 闭包的原理、应用场景与内存泄漏风险，并说明 this 指向规则。',
        tags: ['闭包', 'this', '内存管理'],
        difficulty: '高频',
        answer: `### 参考答案
1. **闭包定义**：函数与其词法作用域的引用组合。内层函数引用了外层函数变量，即使外层函数已执行完毕，内层函数仍能访问这些变量。
2. **应用场景**：数据私有化（模块模式）、柯里化（Currying）、防抖与节流、缓存记忆化（Memoize）、函数工厂。
3. **内存泄漏风险**：闭包使外层变量不被垃圾回收（GC）。若闭包长期挂载在全局对象、定时器或 DOM 事件上而不释放，会导致变量常驻内存；解开方式是置 null 解除引用、removeEventListener、clearInterval。
4. **this 指向规则**（优先级从高到低）：
   - new 绑定：构造函数中的 this 指向新创建实例；
   - 显式绑定：call / apply / bind 指定的对象；
   - 隐式绑定：对象方法调用 obj.fn()，this 指向 obj；
   - 默认绑定：独立函数调用，非严格模式指向 window，严格模式为 undefined；
   - 箭头函数：没有自己的 this，捕获定义时外层作用域的 this，且不能被 call/apply 改变。

### 原理剖析
JS 采用词法作用域（Lexical Scoping），作用域链在函数**定义时**确定，而非调用时。函数执行时创建执行上下文（包含变量环境、词法环境、this 绑定和 outer 外部引用）。正常外层函数执行完后执行上下文出栈，但只要内层函数被外部引用持有，其 [[Environment]] 指向的外层词法环境就不会被 GC 回收。引擎会做优化只保留被内层函数实际引用的变量。经典 for 循环 var 问题正是因为 var 函数作用域导致所有回调共享同一个 i 绑定，而 let 在每次循环迭代都会创建新的块级作用域副本。

### 代码示例
\`\`\`javascript
// 1. var 与 let 循环闭包对比
for (var i = 0; i < 3; i++) {
  setTimeout(() => console.log('var i =', i), 0); // 3, 3, 3
}
for (let j = 0; j < 3; j++) {
  setTimeout(() => console.log('let j =', j), 0); // 0, 1, 2
}

// 2. 闭包应用：私有计数器（外部无法直接修改 count）
function createCounter() {
  let count = 0;
  return {
    inc: () => ++count,
    get: () => count
  };
}
const counter = createCounter();
console.log(counter.inc(), counter.get()); // 1, 1

// 3. call / apply 改变 this 指向
function greet(greeting, punctuation) {
  return greeting + ', ' + this.name + punctuation;
}
const user = { name: 'Alice' };
console.log(greet.call(user, 'Hello', '!'));      // Hello, Alice!（参数逐个传）
console.log(greet.apply(user, ['Hi', '~']));      // Hi, Alice~（参数数组传）
\`\`\``,
        relatedDocs: [
          { text: '复习：JS/TS 与浏览器原理', link: '/frontend/core-browser' }
        ]
      },
      {
        id: 'fe-browser-render-03',
        question: '描述浏览器从输入 URL 到页面展示的完整过程，并解释回流（Reflow）与重绘（Repaint）的区别及优化。',
        tags: ['浏览器原理', '回流重绘', '性能优化'],
        difficulty: '高频',
        answer: `### 参考答案
1. **输入 URL 到展示全流程**：
   - URL 解析与缓存检查（浏览器缓存、Service Worker、DNS 缓存）；
   - DNS 解析域名得到 IP；
   - 建立 TCP 连接（三次握手），HTTPS 额外进行 TLS 握手协商密钥；
   - 发送 HTTP 请求，服务器处理并返回 HTML 响应；
   - 浏览器解析 HTML 构建 DOM 树，解析 CSS 构建 CSSOM 树，合并生成渲染树（Render Tree）；
   - JS 脚本默认阻塞 HTML 解析（defer 在 HTML 解析完后执行，async 下载完立即执行）；
   - 布局计算（Layout/Reflow）→ 分层与绘制（Paint/Repaint）→ 合成（Composite）展示到屏幕。
2. **回流（Reflow）**：元素几何属性（宽高、位置、边距、字体大小）改变导致布局重新计算，开销大，回流必然引起重绘。
3. **重绘（Repaint）**：外观样式（color、background-color、visibility）改变但几何不变，只需重新绘制像素，开销较小。
4. **优化**：批量修改 DOM（使用 className 或 DocumentFragment）、脱离文档流修改样式、使用 transform/opacity 动画（仅触发合成器阶段，避免回流重绘）、避免频繁读取 offsetWidth 等强制同步布局属性。

### 原理剖析
浏览器渲染引擎采用关键渲染路径（Critical Rendering Path）。Render Tree 只包含可见节点（display: none 不进入渲染树，visibility: hidden 进入渲染树故只触发重绘）。现代浏览器合成器（Compositor）会将页面拆成多个图层（Layer），由 GPU 负责图层合成。因此改变 transform 和 opacity 只会触发 Composite 阶段（通常称为「不会触发回流重绘」），是高性能动画的首选。而频繁读写 getBoundingClientRect、offsetTop 会迫使浏览器提前刷新渲染队列以返回准确值，即「强制同步布局（Forced Synchronous Layout）」，造成布局抖动（Layout Thrashing）。

### 代码示例
\`\`\`text
输入 URL → 缓存判断 → DNS 解析 → TCP 三次握手 (+ TLS 握手)
  → HTTP 请求/响应 → HTML 解析 (DOM) + CSS 解析 (CSSOM)
  → Render Tree → Layout (回流) → Paint (重绘) → Composite (合成上屏)
\`\`\`

\`\`\`javascript
// 反面教材：强制同步布局抖动，每次写入后立即读取导致多次回流
const items = document.querySelectorAll('.item');
items.forEach(el => {
  el.style.width = (el.offsetWidth + 10) + 'px'; // 读写交替，N 次回流
});

// 正面优化 1：读写分离 + 批量操作
const widths = Array.from(items).map(el => el.offsetWidth); // 一次性读取
requestAnimationFrame(() => {
  items.forEach((el, i) => { el.style.width = (widths[i] + 10) + 'px'; });
});

// 正面优化 2：使用 transform 做位移动画（只走 GPU 合成，不触发回流重绘）
box.style.transition = 'transform 0.3s';
box.style.transform = 'translate3d(100px, 0, 0)';
\`\`\``,
        relatedDocs: [
          { text: '复习：JS/TS 与浏览器原理', link: '/frontend/core-browser' },
          { text: '复习：网络请求与性能优化', link: '/frontend/network-perf' }
        ]
      },
      {
        id: 'fe-vue-reactivity-04',
        question: 'Vue 3 响应式原理是什么？Proxy 如何实现依赖收集与派发更新？与 Vue 2 Object.defineProperty 有何区别？',
        tags: ['Vue3', '响应式', 'Proxy'],
        difficulty: '高频',
        answer: `### 参考答案
1. **Vue 3 响应式三大核心**：Proxy 代理拦截读写操作、track 依赖收集（WeakMap → Map → Set 三层结构）、trigger 派发更新。
2. **track（依赖收集）**：在 getter 中收集当前正在执行的副作用函数（effect），以响应式对象为 key 存入 WeakMap，属性名为二级 key，对应 value 是存放 effect 的 Set。
3. **trigger（派发更新）**：在 setter 中读取对应属性的 effect 集合，遍历执行以重新计算或触发视图更新。
4. **与 Vue 2 Object.defineProperty 的核心区别**：
   - Vue 2 只能劫持已存在属性的 getter/setter，初始化时需要递归遍历对象所有属性并执行 defineProperty，性能开销大；
   - 后添加/删除属性不响应式，需要 Vue.set / Vue.delete；数组索引修改和 length 修改无法直接拦截（Vue 2 重写数组原型方法变异拦截）；
   - Vue 3 Proxy 代理整个对象，天然支持动态新增/删除属性、数组任意索引和 length 变化、Map/Set 等集合类型，且采用惰性代理（访问嵌套对象时才递归 reactive），初始化性能更优。

### 原理剖析
Vue 3 通过一个全局变量 activeEffect 记录当前正在执行的副作用函数。执行 effect(fn) 时，先设置 activeEffect = fn 再执行 fn，fn 内部访问 proxy.foo 触发 get 拦截器，track 将 activeEffect 收集到桶（bucket）结构中。若发生嵌套 effect，则借助 effect 栈（activeEffect 栈）恢复外层副作用。当修改 proxy.foo = newVal 时触发 set 拦截器，调用 trigger 拿到 deps 执行副作用。对于 ref 基本类型，则通过类的 get value/set value 访问器实现拦截。此外 Vue 3 结合调度器（scheduler）与 queueJob 微任务队列，实现组件渲染 effect 的批量异步去重更新。

### 代码示例
\`\`\`javascript
let activeEffect = null;
const targetMap = new WeakMap(); // 目标对象 -> Map(属性名 -> Set(effects))

function reactive(target) {
  return new Proxy(target, {
    get(obj, key, receiver) {
      track(obj, key);
      return Reflect.get(obj, key, receiver);
    },
    set(obj, key, value, receiver) {
      const ok = Reflect.set(obj, key, value, receiver);
      trigger(obj, key);
      return ok;
    }
  });
}

function track(target, key) {
  if (!activeEffect) return;
  let depsMap = targetMap.get(target);
  if (!depsMap) targetMap.set(target, (depsMap = new Map()));
  let dep = depsMap.get(key);
  if (!dep) depsMap.set(key, (dep = new Set()));
  dep.add(activeEffect);
}

function trigger(target, key) {
  const dep = targetMap.get(target)?.get(key);
  dep && dep.forEach(fn => fn());
}

function effect(fn) {
  activeEffect = fn;
  fn(); // 触发 get 完成首次收集
  activeEffect = null;
}

const state = reactive({ count: 0 });
effect(() => {
  console.log('视图更新: count =', state.count); // 立即输出 0
});
state.count++; // 触发 set -> trigger -> 输出 1（新增属性同样有效）
state.extra = 'hello';
\`\`\``,
        relatedDocs: [
          { text: '复习：Vue 3 全家桶与工程化', link: '/frontend/vue-engineering' }
        ]
      },
      {
        id: 'fe-vue-ref-reactive-05',
        question: 'ref 与 reactive 有什么区别？解构 reactive 为什么会丢失响应性？toRefs 如何解决？',
        tags: ['Vue3', 'ref', 'reactive', 'toRefs'],
        difficulty: '高频',
        answer: `### 参考答案
1. **核心区别**：
   - ref：可接收任意类型（基本类型、对象），内部包装为 RefImpl 对象，通过 .value 访问（模板中自动解包）。对象类型底层通过 reactive 转换，重新给 .value 赋新对象也能保持响应式。
   - reactive：只能接收引用类型（Object/Array/Map/Set），返回 Proxy 代理对象，直接访问属性无需 .value；但给变量整体重新赋值（指向新对象）会导致原代理失联。
2. **解构丢失响应性**：对 reactive 对象直接解构 const { count } = state，解构得到的是普通变量快照（值拷贝），脱离了 Proxy 的 get/set 拦截，后续修改 state.count 不会触发该变量更新视图。
3. **toRefs 解决方案**：toRefs(reactiveObj) 将每个属性转换成一个 ref，其内部 getter/setter 依然代理到原 reactive 对象的对应属性上。解构后通过 .value 读写（模板中自动解包），既保留解构便利性又不丢失响应性。另外 toRef(obj, 'key') 用于单个属性转换，即使属性不存在也能创建有效 ref。

### 原理剖析
Vue 模板编译时会做 isRef 判断并自动 .value 解包（前提是 ref 作为顶层渲染上下文属性暴露）。而在 JavaScript 代码块里，ref 必须显式 .value。toRefs 的原理是遍历对象 keys，为每个 key 创建一个 ObjectRefImpl 实例，该实例的 get value() { return this._object[this._key] }、set value(newVal) { this._object[this._key] = newVal }。因此它读写始终转发给原 reactive Proxy 对象，触发 track/trigger。注意 toRefs 只转换「已存在的可枚举属性」，新增属性要用 toRef；若直接解构后修改的是 ref.value 而非 ref 本身，引用关系不变。

### 代码示例
\`\`\`vue
<script setup>
import { ref, reactive, toRefs, toRef } from 'vue'

const count = ref(0) // 基本类型推荐 ref
const state = reactive({ name: 'Tom', age: 18 })

// 错误示范：直接解构丢失响应性
// const { name } = state // name 只是普通字符串

// 正确示范：toRefs 保持响应式连接
const { name, age } = toRefs(state)

// 单个属性使用 toRef（兼容后续动态添加的属性）
const gender = toRef(state, 'gender') // state.gender 初始为 undefined 也没问题

function update() {
  count.value++       // 脚本里操作 ref 要写 .value
  name.value = 'Jerry' // 等价于 state.name = 'Jerry'
  age.value++
}
</script>

<template>
  <!-- 模板中 ref 自动解包，无需写 .value -->
  <p>{{ count }} - {{ name }} - {{ age }}</p>
  <button @click="update">更新</button>
</template>
\`\`\``,
        relatedDocs: [
          { text: '复习：Vue 3 全家桶与工程化', link: '/frontend/vue-engineering' }
        ]
      },
      {
        id: 'fe-vue-computed-watch-06',
        question: 'computed、watch 与 watchEffect 有什么区别和使用场景？说明 immediate、deep 与 getter 监听用法。',
        tags: ['Vue3', 'computed', 'watch'],
        difficulty: '高频',
        answer: `### 参考答案
1. **computed**：基于响应式依赖**派生计算**新值。特点：有缓存（只有依赖变化才重新计算，多次访问结果复用）、惰性求值、同步返回值、适合模板表达式。一般不应在 computed 内部修改其他状态（避免副作用）。
2. **watch**：显式监听一个或多个指定数据源，变化时执行副作用回调。特点：**默认惰性（lazy）**，首次执行不立即运行回调；适合数据请求、DOM 操作等副作用。可精确拿到 newVal 与 oldVal。
3. **watchEffect**：自动收集回调函数内部用到的所有响应式依赖，立即执行一次，依赖变化时重新执行。特点：立即执行、无法方便拿到 oldVal、适合依赖来源多或不确定的场景。
4. **常用选项**：
   - immediate: true：watch 创建后立即执行一次回调（常用于初始化加载数据，可替代 watchEffect 又保留精确监听源）。
   - deep: true：深度监听嵌套对象内部属性变化（开销大，会递归遍历）。
   - 监听 reactive 对象：watch(state, cb) 默认就是 deep 的；若只想监听单个属性变化，必须传 getter 函数 \`watch(() => state.count, cb)\`，直接写 \`watch(state.count, cb)\` 会报错（因为传进去的是普通数字而非响应式引用）。

### 原理剖析
computed 底层也是一个 effect，但其内部维护 dirty 标志位。首次读取 .value 时执行计算并置 dirty = false，依赖再触发时只将 dirty 设为 true 并通知引用它的上层 effect（如组件渲染）重新运行；下次读取 computed.value 时才真正重新计算，因此具有缓存性。watch 是基于 doWatch 实现的，source 为 getter 时直接执行 getter 收集依赖；source 为 reactive 对象时包装成 \`() => traverse(source)\` 递归访问所有属性完成依赖收集，这正是 reactive 默认隐式 deep 的原因。

### 代码示例
\`\`\`javascript
import { ref, reactive, computed, watch, watchEffect } from 'vue'

const firstName = ref('张')
const lastName = ref('三')
// computed 带缓存的派生状态
const fullName = computed(() => firstName.value + '·' + lastName.value)

const state = reactive({ user: { profile: { age: 20 } }, id: 1 })

// 1. getter 监听单个嵌套属性（推荐，精确控制粒度）
watch(() => state.user.profile.age, (newVal, oldVal) => {
  console.log('age 变化:', oldVal, '->', newVal)
}, { immediate: true })

// 2. deep 深度监听对象内部任意变化（oldVal 与 newVal 指向同一引用）
watch(() => state.user, (val) => {
  console.log('用户信息深层变更')
}, { deep: true })

// 3. watchEffect 自动追踪依赖并立即执行，适合做初始化拉取
watchEffect(() => {
  console.log('当前 id 变化，重新拉取数据:', state.id)
})
\`\`\``,
        relatedDocs: [
          { text: '复习：Vue 3 全家桶与工程化', link: '/frontend/vue-engineering' }
        ]
      },
      {
        id: 'fe-vue-communication-07',
        question: 'Vue 组件通信有哪些方式？什么是 props 单向数据流原则？',
        tags: ['Vue3', '组件通信', 'Pinia'],
        difficulty: '高频',
        answer: `### 参考答案
1. **父 → 子（props）**：父组件通过属性传递数据，子组件 defineProps 声明接收。遵循**单向数据流**：子组件不能直接修改 props 属性（修改基本类型会告警且下次渲染被覆盖），应通过本地 computed 派生或 emit 通知父组件修改。引用类型对象属性在 JS 层面虽能改，但属于反模式。
2. **子 → 父（emit）**：子组件 defineEmits 声明事件，父组件通过 @eventName 监听并处理。
3. **双向绑定（v-model）**：语法糖，Vue 3 默认等价于 :modelValue + @update:modelValue。支持 v-model:title 多个绑定以及 defineModel()（Vue 3.4+）简化封装。
4. **跨层级通信（provide / inject）**：祖先组件 provide('key', value) 提供数据，任意后代组件 inject('key') 接收。适合插件或深层配置传递，为避免响应式断裂应传递 ref/reactive 而不是解构后的静态值。
5. **全局状态管理（Pinia）**：任何组件均可读写共享 store，适合跨模块业务状态（用户登录信息、购物车、权限）。
6. **其他补充**：父组件通过 defineExpose 暴露子组件实例方法（ref 调用）、mitt 事件总线（简单轻量但难追踪，大型项目推荐 Pinia）。

### 原理剖析
单向数据流（One-Way Data Flow）的核心价值在于：props 下行、事件上行，保证数据流向可预测、状态变更可追溯。若子组件随意修改 props，多个子组件共享同一数据源时会造成「数据蝴蝶效应」，调试困难。Vue 3 的 props 默认是浅只读的（shallowReadonly 包装 props 对象本身，但嵌套对象内部仍可改），当子组件尝试给 props.foo 赋值时，在开发环境会打印 Set operation on key failed warning。而 v-model 本质就是把「父传子 props」和「子改父 emit」封装成同一指令。

### 代码示例
\`\`\`vue
<!-- Child.vue -->
<script setup>
import { inject, computed } from 'vue'

// 声明 props 与 emits
const props = defineProps({
  modelValue: { type: String, default: '' }
})
const emit = defineEmits(['update:modelValue', 'submit'])

// inject 注入祖先提供的数据（默认值兜底）
const theme = inject('theme', 'light')

// 不能直接修改 props.modelValue，通过计算属性转发 get/set
const innerValue = computed({
  get: () => props.modelValue,
  set: (val) => emit('update:modelValue', val)
})
</script>

<template>
  <input v-model="innerValue" :class="theme" @keyup.enter="emit('submit', innerValue)" />
</template>

<!-- Parent.vue -->
<script setup>
import { ref, provide } from 'vue'
import Child from './Child.vue'

const text = ref('hello')
const theme = ref('dark')
provide('theme', theme) // 提供响应式 ref 供所有后代使用
</script>

<template>
  <!-- v-model 等价于 :model-value="text" @update:model-value="text = $event" -->
  <Child v-model="text" />
</template>
\`\`\``,
        relatedDocs: [
          { text: '复习：Vue 3 全家桶与工程化', link: '/frontend/vue-engineering' }
        ]
      },
      {
        id: 'fe-router-mode-guard-08',
        question: 'Vue Router hash 与 history 模式有什么区别？部署 history 模式 404 如何解决？路由守卫如何实现登录鉴权？',
        tags: ['Vue Router', '前端路由', '路由守卫'],
        difficulty: '高频',
        answer: `### 参考答案
1. **hash 模式**：URL 带 \`#\`（如 \`example.com/#/user\`）。# 后面的内容属于 URL Fragment，不会发送给服务器；前端路由变化通过监听 hashchange 或 history.pushState 实现。优点：兼容性好、服务器无需特殊配置（刷新永不 404）；缺点：URL 不美观、不利于 SEO、锚点定位冲突。
2. **history 模式**：使用 HTML5 History API（pushState、replaceState）和 popstate 事件，URL 干净标准（如 \`example.com/user\`）。缺点：服务器必须配置回退规则，否则直接刷新子路由时向服务器请求真实静态文件失败返回 404。
3. **部署 404 解决方案**：在 Web 服务器配置 SPA Fallback，将所有非静态资源请求重定向到 /index.html。
   - Nginx：\`location / { try_files $uri $uri/ /index.html; }\`
   - Vite 开发环境默认自带 history fallback，预览/生产需自行配置；CDN/OSS 需将错误页配置为 index.html 且状态码 200。
4. **登录鉴权**：使用全局前置守卫 router.beforeEach((to, from, next) => ...)，检查目标路由 meta.requiresAuth，未登录跳 /login 并带上 redirect 回跳地址；已登录访问 /login 重定向首页；也可结合路由元信息 roles 做角色权限控制（动态路由 addRoute）。

### 原理剖析
hash 变化时浏览器默认不会发起网络请求，地址栏变化且支持前进后退历史记录。而 history.pushState(state, title, url) 只是向浏览器历史栈压入一条记录并修改地址栏 URL，同样不触发请求；真正请求发生在用户手动刷新或点击浏览器前进后退（触发 popstate）时。所以 beforeEach 除了校验 Token 是否存在，生产环境还要处理 Token 有效性（可在首次进入时请求用户信息接口校验，401 则登出并回登录页），同时注意路由守卫里必须调用 next() 或使用 return 返回路由路径（Vue Router 4 推荐 return 写法，避免忘记 next 导致页面卡死）。

### 代码示例
\`\`\`javascript
import { createRouter, createWebHistory } from 'vue-router'

const router = createRouter({
  history: createWebHistory(), // hash 模式则传 createWebHashHistory()
  routes: [
    { path: '/login', name: 'Login', component: () => import('./views/Login.vue') },
    {
      path: '/dashboard',
      component: () => import('./views/Dashboard.vue'),
      meta: { requiresAuth: true }
    }
  ]
})

const whiteList = ['/login', '/register']

router.beforeEach((to) => {
  const token = localStorage.getItem('token')

  // 1. 白名单直接放行
  if (whiteList.includes(to.path)) return true

  // 2. 需要鉴权但未登录 -> 跳登录页并记录回跳地址
  if (to.meta.requiresAuth && !token) {
    return { path: '/login', query: { redirect: to.fullPath } }
  }

  // 3. 已登录访问登录页 -> 重定向首页
  if (to.path === '/login' && token) {
    return { path: '/' }
  }

  return true // 放行
})

export default router
\`\`\``,
        relatedDocs: [
          { text: '复习：Vue 3 全家桶与工程化', link: '/frontend/vue-engineering' },
          { text: '复习：网络请求与性能优化', link: '/frontend/network-perf' }
        ]
      },
      {
        id: 'fe-pinia-refresh-token-09',
        question: 'Pinia 与 Vuex 有什么区别？Pinia 如何做持久化？Token 过期时多个并发请求如何实现无感刷新（队列锁）？',
        tags: ['Pinia', 'Token 刷新', 'Axios'],
        difficulty: '进阶',
        answer: `### 参考答案
1. **Pinia vs Vuex**：
   - Vuex 是 Vue 2 时代官方方案，有 Mutation（同步修改状态）与 Action（异步）严格区分，模块嵌套命名空间（namespace）繁琐，TypeScript 支持需手写类型推导；
   - Pinia 是 Vue 官方新一代推荐方案，去掉了 Mutation（状态修改直接写在 Action 里或直接改 state），去掉 modules 嵌套概念（每个 Store 平铺独立，天然支持组合式函数风格），对 Vue 3 DevTools 与 TypeScript 支持极佳，体积更轻量（约 1KB）。
2. **Pinia 持久化**：默认 store 数据仅存在内存，刷新页面丢失。常见方案：
   - 手动 watch 同步到 localStorage / sessionStorage（敏感 Token 可考虑 httpOnly Cookie）；
   - 使用官方社区插件 pinia-plugin-persistedstate，在 defineStore 第三个参数配置 persist: true 或指定 storage 与持久化字段 paths。
3. **Token 无感刷新（队列锁方案）**：
   - 当接口返回 401（Token 过期）时，若当前**没有正在刷新 Token**，则置 isRefreshing = true，发起 refreshToken 请求换取新 Token，更新本地存储后重发原请求，并依次重发队列中缓存的请求。
   - 若**已有正在刷新的请求**（isRefreshing 为 true），则将后续并发失败的请求封装成回调 Promise 推入 requestsQueue（订阅队列）挂起等待。待刷新成功后批量 resolve 新 Token 并清空队列，从而避免 N 个并发请求触发 N 次刷新接口。
   - 刷新失败则清空 Token 并跳转登录页。

### 原理剖析
并发刷新的核心是「互斥锁 + 订阅者模式」。isRefreshing 是互斥锁（保证同一时间只有一个刷新请求在途），requestsQueue 是订阅队列（暂存因 Token 过期被拦截的请求重试逻辑）。为什么缓存回调而不是直接保存请求 Promise？因为原 Axios 请求 Promise 已经 reject 了，必须把 \`() => axios(config)\` 函数重新包装进新 Promise，等新 Token 写入请求头后重新执行 config 请求。同时注意用 \`axios(config)\` 重发而不是拦截器内递归导致死循环，并给重试请求打标记（如 config._retry = true）防止极端情况下无限重刷。

### 代码示例
\`\`\`javascript
import axios from 'axios'

const service = axios.create({ baseURL: '/api' })
let isRefreshing = false
let requestsQueue = [] // 存储刷新成功后要重试的回调函数

const flushQueue = (newToken) => {
  requestsQueue.forEach(cb => cb(newToken))
  requestsQueue = []
}

service.interceptors.response.use(
  (response) => response,
  async (error) => {
    const config = error.config
    // 非 401 或已重试过则直接抛出错误
    if (error.response?.status !== 401 || config._retry) {
      return Promise.reject(error)
    }
    config._retry = true

    if (!isRefreshing) {
      isRefreshing = true
      try {
        const refreshToken = localStorage.getItem('refreshToken')
        // 使用原生 axios 避免再次进入当前实例拦截器
        const { data } = await axios.post('/api/auth/refresh', { refreshToken })
        localStorage.setItem('token', data.token)
        config.headers.Authorization = 'Bearer ' + data.token
        flushQueue(data.token) // 唤醒并放行队列中的所有请求
        return service(config) // 重发当前请求
      } catch (err) {
        requestsQueue = []
        localStorage.removeItem('token')
        window.location.href = '/login'
        return Promise.reject(err)
      } finally {
        isRefreshing = false // 释放互斥锁
      }
    }

    // 正在刷新中：挂起当前请求，返回新 Promise 等待刷新完成
    return new Promise((resolve) => {
      requestsQueue.push((newToken) => {
        config.headers.Authorization = 'Bearer ' + newToken
        resolve(service(config))
      })
    })
  }
)

export default service
\`\`\``,
        relatedDocs: [
          { text: '复习：Vue 3 全家桶与工程化', link: '/frontend/vue-engineering' },
          { text: '复习：网络请求与性能优化', link: '/frontend/network-perf' }
        ]
      },
      {
        id: 'fe-performance-vlist-10',
        question: '前端性能优化有哪些体系化手段？Core Web Vitals（LCP/INP/CLS）是什么？长列表虚拟滚动原理是什么？',
        tags: ['性能优化', 'Core Web Vitals', '虚拟列表'],
        difficulty: '进阶',
        answer: `### 参考答案
1. **Core Web Vitals（Google 核心网页指标）**：
   - **LCP（Largest Contentful Paint，最大内容绘制）**：衡量加载体验，视口内最大元素（如主图、Banner）渲染时间，目标 ≤ 2.5s。
   - **INP（Interaction to Next Paint，交互到下一次绘制）**：衡量交互响应性，取代旧指标 FID，统计用户点击/键盘交互到页面完成下一次绘制的延迟，目标 ≤ 200ms。
   - **CLS（Cumulative Layout Shift，累积布局偏移）**：衡量视觉稳定性，统计非用户主动操作引起的布局意外位移分数，目标 ≤ 0.1。
2. **首屏优化手段**：
   - 资源加载：路由懒加载与代码分割、Tree-shaking、图片压缩/WebP/AVIF 与懒加载、预加载关键资源（preload/prefetch）、开启 HTTP/2 与 Gzip/Brotli、强缓存（Cache-Control: max-age + hash 指纹）；
   - 渲染阻塞：内联关键 CSS、defer/async 非关键 JS、骨架屏与 SSR/SSG 服务端渲染减少白屏；
   - 框架层：组件异步加载（defineAsyncComponent）、keep-alive 缓存页面、减少首屏重型组件挂载。
3. **长列表虚拟滚动原理**：不渲染全部 10 万条数据，只渲染可视窗口（容器高度 / 行高 ≈ 20 条）加上下缓冲区（buffer）的少量 DOM。外层放一个高度为 \`总条数 × 每行高度\` 的占位元素撑起滚动条，通过监听 scroll 事件计算当前滚动位置对应的起始索引 startIndex 和结束索引 endIndex，截取对应数据切片渲染，并用 translateY(startIndex × itemHeight) 或绝对定位将可见列表偏移到正确位置。

### 原理剖析
虚拟滚动本质是用「极小的 DOM 数量模拟超大滚动区域」。固定行高最简单：startIndex = Math.max(0, floor(scrollTop / itemHeight) - buffer)，endIndex = min(total, startIndex + visibleCount + 2 * buffer)。动态行高场景则需要缓存每项预估高度与已测量真实高度（预估定位 + 渲染后更新高度映射表修正位置，如 vue-virtual-scroller 或 TanStack Virtual 的动态测量方案）。INP 优化则需要把长任务拆分（使用 scheduler.yield 或 setTimeout 让出主线程），避免点击按钮后大量同步 JS 执行阻塞主线程导致 INP 飙升；CLS 优化则为图片/视频显式指定 width/height 或 aspect-ratio，避免动态插入广告/横幅挤压已有内容。

### 代码示例
\`\`\`javascript
// 简易固定行高虚拟列表核心计算逻辑（Vue 3 组合式函数）
import { ref, computed, onMounted, onUnmounted } from 'vue'

export function useVirtualList(list, itemHeight = 50, containerHeight = 400, buffer = 5) {
  const scrollTop = ref(0)
  const total = list.length // 总数据条数，如 100000

  // 总占位高度撑起滚动条
  const totalHeight = computed(() => total * itemHeight)

  // 起始与结束索引
  const startIndex = computed(() => Math.max(0, Math.floor(scrollTop.value / itemHeight) - buffer))
  const endIndex = computed(() => Math.min(total, Math.ceil((scrollTop.value + containerHeight) / itemHeight) + buffer))

  // 当前可见的数据切片
  const visibleData = computed(() => list.slice(startIndex.value, endIndex.value))

  // 可见列表整体向下偏移距离
  const offsetY = computed(() => startIndex.value * itemHeight)

  function onScroll(e) {
    scrollTop.value = e.target.scrollTop
  }

  return { totalHeight, visibleData, offsetY, onScroll }
}
// 使用方式：
// 外层 div 固定 height: 400px, overflow-y: auto，监听 @scroll="onScroll"
// 内层占位 div :style="{ height: totalHeight + 'px' }"
// 列表 ul 设置 :style="{ transform: 'translateY(' + offsetY + 'px)' }"（避免 margin-top 引发额外回流）
\`\`\``,
        relatedDocs: [
          { text: '复习：网络请求与性能优化', link: '/frontend/network-perf' },
          { text: '复习：Vue 3 全家桶与工程化', link: '/frontend/vue-engineering' }
        ]
      }
    ]
  },
  {
    slug: 'ai-agent',
    title: 'AI 应用与 Agent 八股',
    category: 'frontend-ai',
    description: '覆盖大模型 Token 与采样参数、结构化输出、Function Calling、RAG 全链路与调优、向量检索、Agent/ReAct、MCP 及多智能体协作的高频面试题。',
    questions: [
      {
        id: 'ai-token-context-01',
        question: 'LLM 的 Token 是什么？上下文窗口限制与多轮对话的「有状态假象」是什么？如何控制历史 Token 成本？',
        tags: ['Token', '上下文窗口', '对话管理'],
        difficulty: '基础',
        answer: `### 参考答案
1. **Token（词元）**：大模型处理文本的最小单位，由分词器（Tokenizer，如 BPE 字节对编码）切分。它不等于字或单词：英文中约 1 Token ≈ 0.75 个单词，中文常用字约 1～2 个汉字对应 1 Token（生僻词可能拆成多个子词）。模型输入输出计费、长度计算都以 Token 为准。
2. **上下文窗口（Context Window）**：模型单次推理能处理的 Token 上限（输入 + 输出总和，如 128K）。超出窗口会报错或被截断，且窗口中塞入过多无关信息会导致「Lost in the Middle（中间遗忘）」现象，注意力稀释、指令遵循变差。
3. **多轮对话的「有状态假象」**：LLM API 本身是无状态的（Stateless），服务端不会自动记住上一轮说了什么。ChatGPT 等产品的记忆体验，是应用后端把历史 messages 列表每次都完整拼进请求发给模型实现的。
4. **控制历史 Token 成本方法**：
   - **滑动窗口（Sliding Window）**：只保留最近 N 轮对话（注意成对保留 user/assistant，以及 tool_calls 消息配对完整性）；
   - **摘要压缩（Summarization）**：对话超过阈值时，调用小模型把早期对话总结成一段简短 system 摘要，替换原始长历史；
   - **语义检索历史（RAG Memory）**：只检索与当前问题最相关的历史片段注入；
   - **KV Cache 与前缀复用**：保持 system prompt 等前缀不变以命中 Prompt Caching 降低费用与首字延迟；
   - **设置 max_tokens**：限制单次最大输出长度，防止超长输出拖垮上下文和预算。

### 原理剖析
自回归 Transformer 每生成一个 Token 都需要与上下文中的所有 Token 计算注意力，计算复杂度随序列长度呈平方级增长（O(n^2)），KV Cache 虽缓存了历史 Key/Value 避免重复计算，但显存占用和每步访存开销随上下文线性增长。无状态设计使得大模型服务可以任意水平扩展、做负载均衡，无需维护会话状态。代价是所有「记忆」职责都转移到了应用层，因此工程上必须自己管理 token budget（token 预算分配：系统提示词 + 检索文档 + 历史对话 + 当前问题 + 预留输出空间 ≤ 上下文窗口）。

### 代码示例
\`\`\`python
# 简单 Token 估算：中文场景可粗略按 字符数 * 0.7~1.0 估算，生产环境建议用 tiktoken
def estimate_tokens(text: str) -> int:
    return max(1, int(len(text) * 0.8))

def trim_messages(messages: list[dict], max_history_tokens: int = 3000) -> list[dict]:
    """保留 system 消息，从历史消息尾部（最近的）往前截取，不超预算"""
    system_msgs = [m for m in messages if m["role"] == "system"]
    history = [m for m in messages if m["role"] != "system"]

    kept = []
    used = sum(estimate_tokens(m["content"]) for m in system_msgs)
    # 倒序遍历，优先保留最新对话
    for msg in reversed(history):
        cost = estimate_tokens(msg.get("content") or "")
        if used + cost > max_history_tokens:
            break
        kept.append(msg)
        used += cost

    kept.reverse() # 恢复时间正序
    # 注意：若截断后首条是 assistant 或孤立的 tool 消息，实际工程中需进一步裁剪保证角色序列合法
    while kept and kept[0]["role"] == "assistant":
        kept.pop(0)
    return system_msgs + kept

msgs = [{"role": "system", "content": "你是助手"}]
for i in range(30):
    msgs.append({"role": "user", "content": f"这是第{i}轮问题，内容较长" * 10})
    msgs.append({"role": "assistant", "content": f"这是第{i}轮回答" * 10})

result = trim_messages(msgs, max_history_tokens=2000)
print("原始消息数:", len(msgs), "截断后消息数:", len(result))
\`\`\``,
        relatedPointIds: ['ai-llm-basics', 'ai-prompt-engineering'],
        relatedDocs: [
          { text: '复习：大模型基础与上下文', link: '/ai/fundamentals#llm-basics' }
        ]
      },
      {
        id: 'ai-temperature-topp-02',
        question: 'Temperature 和 Top-p 分别控制什么？为什么工具调用与代码生成建议使用低温度？',
        tags: ['Temperature', 'Top-p', '采样参数'],
        difficulty: '基础',
        answer: `### 参考答案
1. **Temperature（温度）**：控制模型 Softmax 输出概率分布的「平滑/尖锐」程度。公式为 P(i) = exp(z_i / T) / Σ exp(z_j / T)。
   - T 越小（接近 0，如 0~0.2）：概率分布越尖锐，高概率 Token 优势被放大，输出越确定、保守、可复现（贪心解码近似）；
   - T 越大（如 0.8~1.2）：分布越平坦，低概率 Token 被选中的概率上升，输出更发散、有创意，但也更容易胡言乱语。
2. **Top-p（核采样 / Nucleus Sampling）**：从概率最高的 Token 开始累加概率，只保留累积概率达到阈值 p（如 0.9）的最小候选集合（核），其余低概率 Token 直接截断，再在这个候选核内重新归一化采样。动态调整候选词数量：分布尖锐时候选少，分布平坦时候选多，避免固定 Top-k 在低概率尾部切出垃圾 Token。
3. **工具调用与代码生成为什么低温度**：工具调用（Function Calling）的参数名、枚举值、JSON 结构以及代码语法对**精确性**要求极高，没有「创意发挥」空间。高温度容易把 city="Beijing" 采样成 city="beijing " 或编造参数，代码生成也容易出现随机语法错误。通常设 temperature = 0 或 0.1，Top-p 保持默认（1.0）或与温度二选一调整（OpenAI 官方建议一般只改其中一个）。

### 原理剖析
模型推理最后一步是生成 logits（未归一化分数向量），Softmax 将其转成概率分布。除以温度 T 时，若两个 logit 分别为 10 和 8，T=0.1 时差距放大 10 倍变为 100 与 80，exp 后比值相差天文数字，几乎 100% 选中最高分 Token。而 Top-p=0.95 是截断低概率「长尾」机制：即使分布很平，也只在前 95% 概率质量内采样，杜绝了那些概率仅 0.0001% 的离谱词进入候选池。需要注意 temperature=0 在 GPU 浮点运算和 MoE 模型路由下也不保证 100% 逐字节一致，只能说是极高确定性。

### 代码示例
\`\`\`python
from openai import OpenAI

client = OpenAI()

# 场景 A：工具调用 / SQL / 代码生成 —— 追求确定性，低温度
code_resp = client.chat.completions.create(
    model="gpt-4o-mini",
    messages=[{"role": "user", "content": "写一个 Python 快排函数，只输出代码"}],
    temperature=0,      # 接近贪心解码，输出最稳定
    top_p=1.0           # 不动 Top-p，避免两个参数叠加过度截断
)

# 场景 B：文案头脑风暴 / 创意写作 —— 追求多样性，中高温度
story_resp = client.chat.completions.create(
    model="gpt-4o-mini",
    messages=[{"role": "user", "content": "给一款智能水杯起 5 个有创意的名字"}],
    temperature=0.9,    # 鼓励多样化探索
    top_p=0.95          # 截断极低概率的糟糕词
)

print(code_resp.choices[0].message.content)
print(story_resp.choices[0].message.content)
\`\`\`

对比结论：工具调用传 temperature=0 能大幅降低参数幻觉与 JSON 格式错误；若平台支持 JSON Schema / Structured Outputs，再配合低温度才能从解码机制上彻底保证结构合法。`,
        relatedPointIds: ['ai-llm-basics', 'ai-function-tool-calling'],
        relatedDocs: [
          { text: '复习：大模型基础与采样参数', link: '/ai/fundamentals#llm-basics' }
        ]
      },
      {
        id: 'ai-json-output-03',
        question: '如何稳定让大模型输出合法 JSON？结构化输出、Prompt 约束与校验重试机制怎么对比和组合？',
        tags: ['JSON', 'Structured Outputs', 'Pydantic'],
        difficulty: '高频',
        answer: `### 参考答案
让 LLM 稳定输出合法 JSON 有四层递进的方案，实战中通常组合使用：
1. **Prompt 约束（软约束）**：在 System Prompt 中给出明确的字段名、类型、示例（Few-shot），并强调「只输出 JSON，不要包含 markdown 代码块标记和解释文字」。成本低、所有模型通用，但无法 100% 杜绝格式错误或多余字段。
2. **JSON Mode / response_format={"type": "json_object"}（中等约束）**：API 层面保证输出一定是合法可解析的 JSON 字符串，但不保证字段名、嵌套结构和业务类型符合预期（需 prompt 里同时出现 "JSON" 字样）。
3. **Structured Outputs / JSON Schema（强约束）**：通过 response_format={"type": "json_schema", ...} 或 Pydantic 模型直接传给支持 Structured Outputs 的模型，由服务端在解码阶段做**受限解码（Constrained Decoding）**，从 token 采样层面强制屏蔽不符合 Schema 的 token，保证字段名和类型严格合法。缺点是部分旧模型/开源小模型不支持，且 schema 过于复杂时影响推理速度或模型推理能力（schema 顺序影响思考链）。
4. **校验与错误反馈重试（兜底机制）**：模型返回后用 Pydantic 的 model_validate_json 校验。若解析或业务规则校验失败（例如 age 不能为负数、枚举值越界），把原始错误输出和 ValidationError 具体报错信息作为新消息塞回 messages 让模型修正，最多重试 N 次（如 3 次）。重试能修复「JSON 语法对但业务值错」的问题，是生产环境最可靠的防线。

### 原理剖析
自由生成时，模型是逐 Token 概率采样，无法预知后面括号是否闭合。JSON Mode 和 Structured Outputs 的区别在于：前者只在 JSON 语法层面约束状态机（保证引号括号闭合），后者把整个 JSON Schema 编译成有限状态自动机 / 语法掩码（Grammar Mask），每一步只放行当前状态下合法的下一个 token，因此不会产生拼错的 key 或不存在的枚举值。Pydantic 校验则处于应用层，除了类型转换，还能通过 Field(gt=0)、field_validator 写业务规则校验，且能生成人类/模型可读的英文报错，非常适合作为错误反馈 prompt 让模型自修正（Self-Healing Loop）。

### 代码示例
\`\`\`python
import json
from pydantic import BaseModel, Field, ValidationError
from openai import OpenAI

client = OpenAI()

class OrderInfo(BaseModel):
    product_name: str
    quantity: int = Field(gt=0, description="购买数量必须大于 0")
    tags: list[str] = []

def extract_json_with_retry(user_text: str, max_retries: int = 3) -> OrderInfo:
    messages = [
        {"role": "system", "content": "从用户文本提取商品订单信息。只输出合法 JSON，字段为 product_name, quantity, tags。"},
        {"role": "user", "content": user_text}
    ]

    for attempt in range(max_retries):
        resp = client.chat.completions.create(
            model="gpt-4o-mini",
            messages=messages,
            response_format={"type": "json_object"}, # 保证语法合法 JSON
            temperature=0
        )
        raw = resp.choices[0].message.content
        try:
            return OrderInfo.model_validate_json(raw) # 解析 + 业务校验
        except ValidationError as e:
            # 把错误原因反馈给模型进行自我修正
            messages.append({"role": "assistant", "content": raw})
            messages.append({
                "role": "user",
                "content": f"JSON 校验失败，错误详情：{e.json()}。请修正后重新输出完整合法 JSON，不要解释。"
            })
    raise RuntimeError(f"重试 {max_retries} 次仍无法获得合法 JSON")

result = extract_json_with_retry("帮我买 3 个机械键盘，标签是无线和静音")
print(result.model_dump())
\`\`\``,
        relatedPointIds: ['ai-prompt-engineering', 'ai-production'],
        relatedDocs: [
          { text: '复习：Prompt 与结构化输出', link: '/ai/fundamentals#prompt' }
        ]
      },
      {
        id: 'ai-function-calling-04',
        question: 'Function Calling / Tool Calling 的完整原理与调用闭环是什么？模型真的会直接执行代码吗？',
        tags: ['Function Calling', 'Tool Calling', 'Agent'],
        difficulty: '高频',
        answer: `### 参考答案
**模型绝不会直接执行你的代码！** 它只是一个纯文本/Token 预测器。Tool Calling 的本质是：模型按预先声明的工具 Schema 格式，**生成一段表示「我想调用某个函数及参数」的结构化 JSON 文本**，真正的执行权完全在外部应用程序（你的后端代码）手里。

完整调用闭环（五轮/五步消息流）：
1. **第 1 步：发送用户问题 + tools 定义**。把可用函数的名称、描述（description）和参数 JSON Schema 通过 tools 参数传给模型。
2. **第 2 步：模型决策返回 tool_calls**。模型判断需要调用工具，返回 finish_reason="tool_calls"，消息体 message.tool_calls 包含 id（如 call_abc123）、function.name（如 get_weather）和 function.arguments（JSON 字符串）。如果不需要工具，直接返回普通文本结束。
3. **第 3 步：应用代码本地执行函数**。后端代码解析 arguments JSON，做**参数校验**后调用真实的 Python/HTTP/数据库函数，拿到结果（例如温度 26℃）。注意一定要做安全校验，不能直接 eval！
4. **第 4 步：回填 tool 角色消息**。把 assistant 含 tool_calls 的消息原样 append 到 messages，再为每个 tool_call 追加一条 role="tool"、tool_call_id=对应 id、content=函数执行结果的字符串消息。
5. **第 5 步：再次请求模型生成最终回答**。模型结合工具返回的真实数据，用自然语言组织最终答复给用户。模型也可能继续发起新工具调用，如此往复直到无 tool_calls。

### 原理剖析
模型之所以能稳定输出 tool_calls，是因为模型在训练阶段专门用大量工具调用对话数据做了微调（SFT），并且在推理时 API 服务端对 tool_calls 参数部分应用了类似 JSON Schema 的约束解码。同时，工具执行完全隔离在模型外部，这正是安全边界所在：模型只能「提议」，你的代码负责「鉴权与执行」（例如付款、删库类操作需加人工审批 Human-in-the-loop）。并行工具调用（Parallel Function Calling）是指模型在一轮返回多个 tool_calls（id 不同），客户端可并发执行后一次性回填所有 tool 消息，每个 tool_call_id 必须与对应的 tool 消息严格匹配，否则下一次 API 调用会直接报 400 错误。

### 代码示例
\`\`\`python
import json
from openai import OpenAI

client = OpenAI()

def get_weather(city: str) -> str:
    # 真实项目中这里请求天气 API，此处模拟数据
    return json.dumps({"city": city, "temp": 26, "condition": "晴"}, ensure_ascii=False)

tools = [{
    "type": "function",
    "function": {
        "name": "get_weather",
        "description": "查询指定城市的实时天气",
        "parameters": {
            "type": "object",
            "properties": {"city": {"type": "string", "description": "城市名，如北京"}},
            "required": ["city"]
        }
    }
}]
tool_map = {"get_weather": get_weather}

# 第 1 步：发起请求
messages = [{"role": "user", "content": "北京今天热不热？"}]
resp1 = client.chat.completions.create(model="gpt-4o-mini", messages=messages, tools=tools)
msg1 = resp1.choices[0].message

# 第 2 步：模型要求调用工具，把 assistant 消息加入历史
messages.append(msg1)
if msg1.tool_calls:
    # 第 3 步：本地安全执行函数（白名单映射，不用 eval）
    for call in msg1.tool_calls:
        func = tool_map.get(call.function.name)
        args = json.loads(call.function.arguments)
        result = func(**args) if func else "未知工具"
        # 第 4 步：回填 role="tool" 结果消息，tool_call_id 严格对应
        messages.append({"role": "tool", "tool_call_id": call.id, "content": result})

    # 第 5 步：携带工具结果再次请求模型
    resp2 = client.chat.completions.create(model="gpt-4o-mini", messages=messages, tools=tools)
    print("最终回复:", resp2.choices[0].message.content)
\`\`\``,
        relatedPointIds: ['ai-function-tool-calling'],
        relatedDocs: [
          { text: '复习：Function Calling 与工具调用', link: '/ai/fundamentals#tool-calling' }
        ]
      },
      {
        id: 'ai-rag-pipeline-05',
        question: 'RAG 完整工作流程是什么？为什么需要 RAG？RAG 和微调（Fine-tuning）怎么选型？',
        tags: ['RAG', '微调', '向量检索'],
        difficulty: '高频',
        answer: `### 参考答案
1. **为什么需要 RAG（检索增强生成）**：大模型训练数据有截止日期（知识滞后）、不知道企业私有知识、容易凭印象编造（幻觉）、且无法给出可信出处。RAG 在提问时先从外部知识库检索相关资料塞进上下文，让模型「开卷考试」，基于给定资料回答，从而缓解幻觉、支持实时知识更新并附带引用来源。
2. **RAG 完整流程（两阶段）**：
   - **离线建库（Indexing）**：文档加载（PDF/Word/HTML 解析，去页眉页脚）→ 文本清洗 → 文本切分（Chunking）→ 用 Embedding 模型将每个 Chunk 编码为向量 → 写入向量数据库并保存原文与元数据（来源、页码、权限标签）。
   - **在线问答（Query）**：用户提问 → Query 改写/扩写（可选）→ 用同一个 Embedding 模型将问题向量化 → 在向量库检索 Top-K 相似片段（或混合检索）→ 重排序（Rerank）筛选最相关片段 → 组装进 Prompt 模板（要求模型基于上下文回答，不知道就说不知道，并标注出处）→ 调用 LLM 生成答案。
3. **RAG vs 微调（Fine-tuning）选型**：
   - 选 **RAG**：需要注入**事实性、时效性强、频繁更新**的知识（规章制度、产品手册、实时业务数据），需要引用溯源、权限隔离，数据量庞大且预算有限。缺点是增加检索延迟和上下文 Token 消耗，且模型学不到深层的「表达风格/格式习惯」。
   - 选 **Fine-tuning**：需要改变模型的**行为模式、输出格式、语气风格、特定领域推理范式**（如固定格式抽取、特定领域术语表达、医疗/法律文书文风）。缺点是训练成本高、知识固化（更新知识需重训）、容易遗忘原有通用能力，且直接喂事实性知识容易诱发幻觉。
   - 实践共识：**「RAG 管知识，微调管能力/风格」**，两者可以结合（微调让模型更擅长理解检索结果并按格式回答）。

### 原理剖析
RAG 本质是把「参数化记忆（存在模型权重里的知识）」外置成「非参数化记忆（外部向量库里的文本）」。模型的上下文窗口成了工作内存（RAM），向量库成了外部硬盘。Embedding 模型将文本映射到高维语义空间，使语义相近的文本向量余弦相似度更高。Chunk 大小是核心权衡：切太碎上下文不完整语义丢失；切太大噪声多、向量语义被平均稀释且浪费 Token。微调（如 LoRA / QLoRA）则是通过低秩矩阵调整模型权重参数，改变的是模型对特定 prompt 条件的概率分布倾向，而非给它安装一个可精确查询的数据库。

### 代码示例
\`\`\`text
【离线建库】
PDF/Markdown/网页 → 解析清洗 → 按段落/标题递归切分(Chunk)
  → Embedding 模型转向量 → 写入向量数据库(向量 + 原文 + 元数据)

【在线问答】
用户问题 → (可选)Query 改写/多路召回
  → 向量相似度检索 Top-K 候选块 + BM25 关键词召回 → RRF 融合 → Rerank 重排取 Top-N
  → 拼接 Prompt(系统指令 + 检索上下文 + 用户问题)
  → LLM 流式生成答案（要求标注来源，无答案时拒答） → 返回答案与引用链接给用户
\`\`\`

\`\`\`python
# RAG 在线问答核心伪代码
def rag_chat(question: str) -> str:
    # 1. 检索与重排（伪代码接口）
    candidates = vector_db.similarity_search(question, top_k=20)
    top_docs = reranker.rerank(query=question, documents=candidates, top_n=3)

    if not top_docs:
        return "抱歉，知识库中未找到与您问题相关的资料。"

    # 2. 组装带引用的上下文
    context = "\\n\\n".join(f"[来源{i+1}]: {doc.text}" for i, doc in enumerate(top_docs))
    prompt = (
        "你是企业知识库助手。请严格基于以下参考资料回答问题，"
        "并在答案末尾标注引用来源编号。若资料中无相关信息，请明确说不知道，禁止编造。\\n\\n"
        f"参考资料：\\n{context}\\n\\n用户问题：{question}"
    )
    # 3. 调用大模型生成
    return llm.invoke(prompt)
\`\`\``,
        relatedPointIds: ['ai-rag-pipeline', 'ai-embedding'],
        relatedDocs: [
          { text: '复习：RAG 完整链路与调优', link: '/ai/rag-agent#rag' }
        ]
      },
      {
        id: 'ai-rag-tuning-06',
        question: 'RAG 检索效果不好、回答幻觉多怎么系统调优？请说明混合检索 RRF、切分、Rerank、元数据过滤等手段。',
        tags: ['RAG 调优', '混合检索', 'RRF', 'Rerank'],
        difficulty: '进阶',
        answer: `### 参考答案
RAG 调优要先定位瓶颈：**是「没检索到正确文档」（召回问题）还是「检索到了但模型答错」（生成问题）**。系统性调优手段如下：
1. **混合检索（Hybrid Search）**：纯向量检索擅长语义匹配，但对专有名词、错误码、型号、缩写等精确匹配差；BM25 关键词检索擅长精确词匹配但不懂同义表达。用 **BM25 + 向量双路召回**，再用 **RRF（倒数排名融合，Reciprocal Rank Fusion）** 合并排名。
2. **切分策略（Chunking）优化**：避免固定字符硬切把一句话拦腰斩断。改用递归字符切分（RecursiveCharacterTextSplitter）按标题/段落/句子边界切分；设置 10%~20% 的 chunk_overlap 重叠保留上下文连贯；或采用「父子分块（Parent-Child Chunking）」：用小 chunk 做向量索引提高命中精度，命中后把它所属的父段落（大上下文）喂给大模型。
3. **Rerank（重排序）**：向量检索用双塔模型（Query 和 Doc 分别编码）速度快但交互浅，召回 Top-20/50 候选后用 Cross-Encoder（如 bge-reranker）将 Query 和 Doc 拼在一起深度交互打分，把最相关的 3~5 条排到前面再喂给 LLM，大幅减少噪声干扰。
4. **元数据过滤（Metadata Filtering）**：入库时打上部门、日期、文档类型、用户权限标签，检索时按元数据过滤（如 \`department="tech"\`），既提升精准度又保障多租户数据权限安全。
5. **Query 改写与 HyDE**：多轮对话中把指代不明的追问（「那它的价格呢？」）结合历史改写成独立完整问题；或用 HyDE 让模型先编一个假设答案，用答案的向量去检索真实文档。
6. **Prompt 约束与兜底**：明确要求「仅依据给定上下文回答，若上下文不足请回答不知道」，要求逐条标注引用编号（Citations），对输出做答案-引用一致性校验。

### 原理剖析
RRF（倒数排名融合）公式为：score(d) = Σ 1 / (k + rank_i(d))，其中 k 是平滑常数（通常取 60），rank_i(d) 是文档 d 在第 i 路检索结果中的名次（从 1 开始）。RRF 只利用排名而不直接用原始分数，是因为向量余弦相似度（0.7~0.9）和 BM25 分数（10~30 分）量纲完全不同无法直接相加，基于排名的融合无需归一化且对异常分数鲁棒。Cross-Encoder Reranker 比向量双塔慢一个数量级，所以架构上必须「粗排（向量+BM25 召回几十条）→ 精排（Rerank 取几条）」漏斗式过滤。

### 代码示例
\`\`\`python
def reciprocal_rank_fusion(rank_lists: list[list[str]], k: int = 60, top_n: int = 10) -> list[str]:
    """
    融合多路召回结果（输入为各检索器返回的文档 ID 有序列表）
    rank_lists: 如 [vector_doc_ids, bm25_doc_ids]
    """
    scores: dict[str, float] = {}
    for doc_ids in rank_lists:
        for rank, doc_id in enumerate(doc_ids, start=1):
            scores[doc_id] = scores.get(doc_id, 0.0) + 1.0 / (k + rank)

    # 按 RRF 分数从高到低排序
    sorted_ids = sorted(scores.keys(), key=lambda x: scores[x], reverse=True)
    return sorted_ids[:top_n]

# 模拟两路召回结果
vector_results = ["doc_A", "doc_B", "doc_C", "doc_D"]
bm25_results = ["doc_C", "doc_X", "doc_A", "doc_E"]

fused = reciprocal_rank_fusion([vector_results, bm25_results], k=60, top_n=4)
print("RRF 融合后排名:", fused)
# 输出示例：['doc_A', 'doc_C', 'doc_B', 'doc_X']（doc_A 与 doc_C 两路均靠前故排最前）
\`\`\`

调优落地顺序建议：先建立小型评测集（问题 → 标准答案段落 ID），监控 Recall@K 和命中率指标，再加混合检索与 Rerank，最后调 Chunk 参数与 Prompt，避免盲目调参。`,
        relatedPointIds: ['ai-rag-pipeline', 'ai-vector-db', 'ai-production'],
        relatedDocs: [
          { text: '复习：RAG 效果调优与混合检索', link: '/ai/rag-agent#rag' },
          { text: '复习：混合检索代码思路', link: '/ai/rag-agent#vector-db' }
        ]
      },
      {
        id: 'ai-embedding-hnsw-07',
        question: 'Embedding 是什么？余弦相似度如何计算？HNSW 向量索引原理是什么？向量数据库怎么选型？',
        tags: ['Embedding', '余弦相似度', 'HNSW', '向量数据库'],
        difficulty: '高频',
        answer: `### 参考答案
1. **Embedding（向量嵌入）**：用模型（如 BGE、OpenAI text-embedding-3）将文本、图片等非结构化数据映射为高维稠密实数向量（常见维度 384、768、1024、1536、3072）。语义越相近的文本，向量在高维空间中的距离越近（方向越一致）。
2. **余弦相似度（Cosine Similarity）**：计算两个向量夹角的余弦值 cos θ = (A · B) / (||A|| × ||B||)，取值范围 [-1, 1]，越接近 1 越相似。它只关注**方向**而忽略**长度**（向量模长），适合文本语义比较（避免长文档仅仅因为字数多导致点积大）。若向量已做 L2 归一化（模长=1），余弦相似度直接等于点积（内积）。
3. **HNSW（分层可导航小世界图，Hierarchical Navigable Small World）原理**：一种基于图的近似最近邻（ANN）搜索算法。构建多层图：顶层节点稀疏（高速公路），底层包含全部向量节点（密集本地路网）。查询时从顶层某个入口节点出发，贪心寻找当前层距离查询向量最近的邻居并跳转，到达局部最优后下沉到下一层继续搜索，直到最底层找到 Top-K。搜索复杂度约 O(log N)，牺牲 1%~5% 召回率换取毫秒级百万/亿级检索速度。核心参数：M（每个节点最大连接边数）和 efSearch（搜索时动态候选队列宽度，越大越准但越慢）。
4. **向量数据库选型**：
   - **Milvus / Qdrant**：专业独立向量数据库，支持十亿级海量数据、丰富索引（HNSW/IVF/DiskANN）、GPU 加速、分布式高可用、标量过滤。适合数据量大（千万级以上）、并发高、专职向量检索的中大型项目（Qdrant 用 Rust 编写，部署轻量，单机到中小集群性价比高；Milvus 适合超大规模集群）。
   - **pgvector（PostgreSQL 插件）**：在关系库中直接加 vector 列。适合已有 PostgreSQL 技术栈、向量规模在百万级以内（pgvector 新版本 HNSW 可支撑更高）、需要「向量检索 + 复杂 SQL 事务 + 标量过滤」强一致结合的场景，运维成本最低。
   - **FAISS**：Meta 开源的向量检索**库（不是完整数据库）**，无服务进程、无权限管理、无数据持久化 CRUD 能力（需自己序列化文件），适合本地研究、原型验证、嵌入式或离线批处理场景。轻量嵌入式替代还有 Chroma、LanceDB。

### 原理剖析
高维空间存在「维度灾难」：数据点在欧氏空间中的距离趋于平均，暴力线性扫描（Flat Index）需要遍历全部 N 个向量做距离计算，复杂度 O(N × D)，百万级尚可接受（约几十毫秒），上亿级完全不可行。HNSW 借鉴小世界网络「六度分隔」思想，让长边负责跨越大区域快速接近目标，短边负责在局部精细逼近。为什么强调 ANN（近似最近邻）？因为向量检索允许极少量的 Top-K 误差（如 Recall@10 = 98%），来换取百倍的速度提升，而最终还有 Rerank 兜底精度。

### 代码示例
\`\`\`python
import numpy as np

def cosine_similarity(a: list[float], b: list[float]) -> float:
    """纯 numpy 计算余弦相似度，处理零向量边界防止除零"""
    vec_a = np.asarray(a, dtype=np.float32)
    vec_b = np.asarray(b, dtype=np.float32)
    norm_a = np.linalg.norm(vec_a)
    norm_b = np.linalg.norm(vec_b)
    if norm_a == 0 or norm_b == 0:
        return 0.0
    return float(np.dot(vec_a, vec_b) / (norm_a * norm_b))

# 批量计算查询向量与知识库矩阵的余弦相似度（知识库预先归一化后直接矩阵点积更快）
def top_k_search(query_vec: np.ndarray, doc_matrix: np.ndarray, k: int = 3):
    # 假设 doc_matrix 每行已做 L2 归一化：先归一化 query_vec
    q = query_vec / np.linalg.norm(query_vec)
    scores = doc_matrix @ q  # 矩阵乘法一次性算完所有内积，即余弦相似度
    top_indices = np.argsort(scores)[::-1][:k]
    return [(int(i), float(scores[i])) for i in top_indices]

if __name__ == "__main__":
    print("相似度:", cosine_similarity([1, 2, 3], [2, 4, 6])) # 方向完全相同 -> 1.0
\`\`\``,
        relatedPointIds: ['ai-embedding', 'ai-vector-db'],
        relatedDocs: [
          { text: '复习：Embedding 与向量数据库', link: '/ai/rag-agent#embedding' },
          { text: '复习：向量数据库选型', link: '/ai/rag-agent#vector-db' }
        ]
      },
      {
        id: 'ai-agent-react-loop-08',
        question: 'Agent 的核心工作原理与 ReAct 循环是什么？如何保证 Agent 的可控性（防死循环、最大步数、参数校验、人工审批）？',
        tags: ['Agent', 'ReAct', '可控性'],
        difficulty: '高频',
        answer: `### 参考答案
1. **Agent 核心组成**：LLM（大脑，负责推理决策）+ Tools（手脚，执行外部操作）+ Memory（记忆，短期上下文与长期向量库）+ Planning（规划，任务拆解与反思）。与普通单次 LLM 调用不同，Agent 能根据工具返回的环境反馈动态调整后续行动，形成闭环。
2. **ReAct（Reasoning + Acting）循环**：将推理（Thought）与行动（Action）交替进行：
   - **Thought（思考）**：模型分析当前已知信息和目标，推理下一步该做什么；
   - **Action（行动）**：选择并调用一个工具（或输出最终答案 Finish）；
   - **Observation（观察）**：环境/工具返回执行结果，写入上下文；
   - 重复 Thought → Action → Observation，直到模型判断信息充分，直接给出最终答案（Final Answer）。现代工程多基于 Function Calling 隐式实现 Thought（模型内部 reasoning）+ tool_calls。
3. **如何保证 Agent 可控性（生产落地核心）**：
   - **最大迭代轮数（max_iterations）**：硬性限制循环步数（如最多 10~15 步），超步强制终止并返回「当前进度总结」或兜底提示，防止陷入死循环烧光 API 预算。
   - **超时与 Token 预算限制（Budget Guard）**：设置单次 Agent 任务最大执行秒数（wall-clock timeout）与累计 Token 消耗上限。
   - **重复调用检测（Loop Detection）**：记录已执行过的 \`(工具名, 参数指纹)\` 历史，若连续两次或累计多次相同参数调用同一工具，强制拦截或向上下文注入「你已重复调用相同工具，请换思路或直接总结」的警告消息。
   - **参数校验与白名单**：工具参数经 Pydantic/JSON Schema 严格校验，非法参数不执行直接返回错误信息让模型修正；严禁用 eval 执行模型生成的任意代码；工具权限最小化（只读库账号、沙箱运行）。
   - **人工审批（Human-in-the-loop）**：对高危、不可逆、涉及资金/删除/对外发送的动作（如 refund、delete_user、send_email），执行前暂停循环，将待执行参数推送给人工审核确认（支持 interrupt 状态持久化恢复），审批通过才执行。
   - **幻觉兜底**：工具连续报错达到阈值时熔断退出，不无限重试。

### 原理剖析
ReAct 相比纯 Chain-of-Thought（只思考不行动）能减少事实幻觉（思考基于真实观察），相比纯 Action 规划又能动态纠偏。Agent 死循环的典型根因有三种：工具报错信息太笼统导致模型换个姿势反复重试同一个失败操作、目标描述模糊让模型永远无法判断「做完了」、上下文太长模型遗忘了最初目标。因此可控性不能只靠 Prompt 口头劝阻（「请不要重复调用」），而必须由外部状态机用代码硬编码强制终止条件——把终止权从概率模型手里收回到确定性程序逻辑里。

### 代码示例
\`\`\`python
import json
from pydantic import BaseModel, ValidationError

MAX_ITERATIONS = 10
HUMAN_APPROVAL_TOOLS = {"refund_order", "delete_user"} # 高危工具白名单审批
history_calls = []

def run_agent(user_goal: str, max_iterations: int = MAX_ITERATIONS):
    messages = [{"role": "system", "content": "你是任务执行助手，合理调用工具完成目标。"},
                {"role": "user", "content": user_goal}]
    seen_calls = set()

    for step in range(max_iterations):
        resp = llm.chat(messages=messages, tools=tool_schemas, temperature=0)
        msg = resp.choices[0].message
        messages.append(msg)

        # 无工具调用说明模型已给出最终答案，正常结束
        if not msg.tool_calls:
            return {"status": "done", "answer": msg.content, "steps": step + 1}

        for call in msg.tool_calls:
            name = call.function.name
            try:
                args = json.loads(call.function.arguments)
            except json.JSONDecodeError:
                messages.append({"role": "tool", "tool_call_id": call.id, "content": "参数不是合法 JSON"})
                continue

            # 1. 重复调用指纹检测
            fingerprint = f"{name}:{json.dumps(args, sort_keys=True, ensure_ascii=False)}"
            if fingerprint in seen_calls:
                messages.append({"role": "tool", "tool_call_id": call.id,
                                 "content": "警告：相同参数的工具已执行过且结果无变化，禁止重复调用，请换用其他方法或直接总结回答。"})
                continue
            seen_calls.add(fingerprint)

            # 2. 参数 Schema 校验（示例：订单退款必须校验订单号）
            try:
                validated_args = validate_tool_args(name, args) # Pydantic 校验函数
            except ValidationError as e:
                messages.append({"role": "tool", "tool_call_id": call.id, "content": f"参数校验失败: {e}"})
                continue

            # 3. 高危操作人工审批（Human-in-the-loop）
            if name in HUMAN_APPROVAL_TOOLS:
                approved = ask_human_approval(name, validated_args)
                if not approved:
                    messages.append({"role": "tool", "tool_call_id": call.id, "content": "人工审批拒绝执行该操作，请向用户说明。"})
                    continue

            # 4. 真正执行工具并回填 Observation
            obs = safe_execute_tool(name, validated_args)
            messages.append({"role": "tool", "tool_call_id": call.id, "content": str(obs)})

    # 超过最大步数强制熔断退出
    return {"status": "max_iterations_reached", "message": f"已达到最大 {max_iterations} 步限制，任务终止"}
\`\`\``,
        relatedPointIds: ['ai-agent-principle', 'ai-function-tool-calling', 'ai-production'],
        relatedDocs: [
          { text: '复习：Agent 工作原理与 ReAct 循环', link: '/ai/rag-agent#agent-loop' },
          { text: '复习：AI 应用工程化与安全边界', link: '/ai/rag-agent#production' }
        ]
      },
      {
        id: 'ai-mcp-protocol-09',
        question: 'MCP（Model Context Protocol）是什么？与 Function Calling 有什么区别和联系？Host/Client/Server 架构与 stdio / Streamable HTTP 传输原理是什么？',
        tags: ['MCP', '协议', 'Host-Client-Server'],
        difficulty: '高频',
        answer: `### 参考答案
1. **MCP 是什么**：Anthropic 于 2024 年底提出的开放协议，被称为「AI 应用的 USB-C 接口」。它用统一的标准协议规范 AI 应用（LLM 客户端）与外部数据源/工具之间的上下文、工具、资源与提示词交互，解决过去「N 个模型/应用 × M 个外部系统」都要定制开发的 N×M 集成难题，实现一次开发 MCP Server，处处（Claude、Cursor、自研 Agent）复用。
2. **MCP 与 Function Calling 的区别与联系**：
   - Function Calling 是**模型厂商层面的推理能力/API 特性**（模型决定调哪个函数、生成 JSON 参数），定义在单次大模型请求的 JSON 参数里，各模型（OpenAI/Anthropic/Google）格式略有差异；它本身不负责发现外部系统、传输数据或管理进程生命周期。
   - MCP 是**应用与工具提供方之间的通信与集成协议**，基于 JSON-RPC 2.0，标准化了「工具有哪些（tools/list）、调用工具（tools/call）、读资源（resources/read）、获取提示模板（prompts/get）」以及结果回传格式。
   - **联系（协同闭环）**：Host 通过 MCP Client 连接 MCP Server，调用 tools/list 拉到工具列表 → 转换成 LLM 认识的 tools Schema 传给模型 → 模型通过 Function Calling 返回要调用的工具名和参数 → Host 收到后通过 MCP Client 发起 tools/call 请求给 MCP Server 执行 → 把结果回填给模型。Function Calling 管「模型决策」，MCP 管「工具发现与标准化执行管道」。
3. **Host / Client / Server 三角色架构**：
   - **Host（宿主）**：用户直接使用的 AI 应用（如 Claude Desktop、Cursor IDE、自研聊天应用），负责 LLM 交互、管理多个 MCP Client、权限与安全边界。
   - **Client（客户端）**：Host 内部为每个 Server 维护的一个连接器实例，与 Server 保持 **1:1** 连接，负责协议握手、收发 JSON-RPC 消息。
   - **Server（服务端）**：轻量独立进程或服务，封装特定能力（如文件系统、GitHub、Postgres），向 Client 暴露 Tools、Resources（数据资源）、Prompts（提示模板）三类原语。
4. **传输机制（Transport）**：
   - **stdio（标准输入输出）**：Client 在本地拉起 Server 子进程，通过 stdin 写请求、stdout 读响应（日志只能写 stderr 否则会污染协议流）。适合**本地工具/本机桌面场景**，零网络开销、天然隔离，生命周期随 Host 启动关闭。
   - **Streamable HTTP**：用于**远程部署 Server**。基于 HTTP POST 发送 JSON-RPC 请求，服务端可返回普通 JSON 响应，或升级为 SSE（Server-Sent Events）流式推送多条消息/进度通知，并支持断线重连与无状态水平扩展（早期 HTTP+SSE 双端点方案已被 Streamable HTTP 统一替代）。

### 原理剖析
MCP 底层消息格式是 JSON-RPC 2.0（包含 jsonrpc: "2.0"、method、params、id；通知 notification 无 id 不需要响应）。建立连接时有初始化握手 initialize 协商协议版本与 capabilities（能力声明），确认双方支持 tools/resources 后再正常使用。Server 提供的三种原语对应不同控制权：Tools 是模型可决定调用的「模型控制」动作；Resources 是由应用/用户选择挂载进上下文的「应用控制」数据（类似文件附件）；Prompts 是用户主动触发的「用户控制」提示词模板（类似斜杠命令 /slash command）。注意 MCP Server 执行代码的权限来自运行它的操作系统用户权限，因此接入第三方不可信 MCP Server 存在命令执行与数据泄露风险（工具描述投毒 Tool Poisoning），需要沙箱与来源审查。

### 代码示例
\`\`\`python
# 使用官方 MCP Python SDK (FastMCP) 定义一个极简 MCP Server
# 安装：pip install "mcp[cli]"
from mcp.server.fastmcp import FastMCP

# 初始化 Server，名称为 weather-server
mcp = FastMCP("weather-server")

@mcp.tool()
def get_weather(city: str) -> str:
    """查询指定城市的天气（函数 docstring 会自动成为工具的 description 提供给模型）"""
    # 模拟业务查询逻辑
    weather_data = {"北京": "晴，26℃", "上海": "多云，28℃"}
    return weather_data.get(city, f"{city} 暂无实时数据，默认晴天 25℃")

@mcp.resource("weather://cities")
def list_supported_cities() -> str:
    """暴露支持的城市列表作为静态资源"""
    return "支持查询城市：北京、上海"

if __name__ == "__main__":
    # 默认使用 stdio 传输：Host（如 Claude Desktop）将本脚本作为子进程拉起通信
    mcp.run(transport="stdio")
    # 若部署为远程 HTTP 服务，可改为 transport="streamable-http" 并在对应端口监听
\`\`\`

在 Claude Desktop 配置中只需指定 \`command: "python"\` 与脚本参数，Host 即可自动拉起子进程并发现 \`get_weather\` 工具。`,
        relatedPointIds: ['ai-mcp', 'ai-function-tool-calling'],
        relatedDocs: [
          { text: '复习：MCP 协议与核心架构', link: '/ai/rag-agent#mcp' }
        ]
      },
      {
        id: 'ai-agent-workflow-10',
        question: 'Agent 工作流（Workflow）与自主 Agent、多 Agent（Multi-Agent）各自适用场景与代价是什么？如何理解 LangGraph 的节点与状态流转？',
        tags: ['Workflow', 'Multi-Agent', 'LangGraph'],
        difficulty: '进阶',
        answer: `### 参考答案
1. **工作流（Workflow）**：流程路径由开发者**预先定义好**（固定步骤、条件分支、循环），LLM 只在某些节点完成特定子任务（如分类、抽取、生成文案）。
   - 适用场景：步骤清晰、流程标准化、对确定性和可控性要求高的业务（如工单分类流转、合同审查流水线、固定格式的内容生成）。
   - 优点：路径可预测、易调试、延迟和 Token 成本可控、方便在关键节点插人工审批。
   - 代价：灵活性差，遇到预设流程之外的开放问题无法自主探索新路径。
2. **自主 Agent（Autonomous Agent）**：目标给定后，由 LLM **动态决定**下一步调什么工具、走哪条路径、什么时候结束（如 ReAct 循环、OpenManus、深度研究 Deep Research）。
   - 适用场景：开放式、路径无法预先穷举的问题（如「调研某竞品并写分析报告」、「自动修复这个仓库的 Bug」）。
   - 优点：高度灵活、泛化能力强。
   - 代价：不可控性高（易跑偏、死循环、幻觉累积）、Token 消耗大且延迟不可预测、评估测试困难，必须配最大步数、权限沙箱等护栏。
3. **多 Agent（Multi-Agent）**：将复杂任务拆给多个具备不同角色、提示词、工具或上下文窗口的 Agent 协作完成（常见模式：Supervisor 主管-工人模式、Orchestrator-Workers、Group Chat 群聊辩论、Handoff 交接）。例如 产品经理 Agent → 架构师 Agent → 开发 Agent → 测试 Reviewer Agent。
   - 适用场景：单一提示词职责过载（既要写代码又要评审安全）、各领域上下文互相污染过大（如大量独立子调研可并行探索）、需要不同视角对抗评审减少偏见的复杂任务。
   - 优点：关注点分离（每个子 Agent 的 System Prompt 和工具集更精简专注）、子任务可并行执行、上下文隔离。
   - 代价：协调成本高（主管路由本身消耗 LLM 调用）、Agent 间信息传递易失真丢失上下文、Token 消耗成倍放大（可能是单 Agent 的 3~10 倍）、错误会跨 Agent 传播、调试复杂度指数上升。**建议：能单 Agent + 工具解决的，不要上来就多 Agent。**
4. **LangGraph 核心思想（图与状态机）**：将流程抽象为**有向图（StateGraph）**：
   - **State（状态）**：一个共享的数据结构（通常 TypedDict），在节点之间流转累积更新（可通过 Annotated 配合 reducer 函数定义字段合并规则，如消息列表 append）。
   - **Node（节点）**：普通 Python 函数，接收当前 state，执行逻辑（调用 LLM、调工具）后返回部分 state 更新。
   - **Edge（边）**：普通边指定固定跳转；条件边（Conditional Edge）根据当前 state 的某个字段（如模型是否发起 tool_calls）决定下一跳去哪个节点，从而实现循环与分支。
   - 内置 Checkpointer（检查点持久化）机制支持状态落库、断点续跑、人工介入（interrupt）和时间旅行调试。

### 原理剖析
Workflow 与 Agent 的边界在于「谁控制流程循环」：Workflow 中循环和分支由代码 if/for 控制；Agent 中下一跳由模型输出 token 决定。LangGraph 本质上是一个状态机运行时（Pregel 引擎思想，基于 BSP 超步执行节点），每个超步中执行的节点读取共享 State 并产生增量更新，reducer 负责合并（例如 add_messages 会把新消息追加进 messages 列表而不是覆盖），条件边函数读取更新后的 state 决定下一个激活节点，从而用图结构同时表达确定性的 Workflow 与模型驱动的循环 Agent。

### 代码示例
\`\`\`python
from typing import TypedDict, Annotated
from langgraph.graph import StateGraph, START, END
from langgraph.graph.message import add_messages

# 1. 定义共享状态：messages 字段使用 add_messages 合并策略（追加而非覆盖）
class AgentState(TypedDict):
    messages: Annotated[list, add_messages]
    user_type: str

# 2. 定义节点（函数接收 state，返回需要更新的字段字典）
def classify_node(state: AgentState):
    last_msg = state["messages"][-1].content
    category = "vip" if "VIP" in last_msg else "normal"
    return {"user_type": category}

def vip_service_node(state: AgentState):
    return {"messages": [{"role": "assistant", "content": "尊敬的 VIP 客户，已为您优先转接专属客服。"}]}

def normal_service_node(state: AgentState):
    return {"messages": [{"role": "assistant", "content": "您好，已收到您的问题，通用助手为您解答。"}]}

# 3. 条件路由函数：根据 state 决定下一个节点名称
def route_by_user_type(state: AgentState) -> str:
    return "vip_service" if state["user_type"] == "vip" else "normal_service"

# 4. 构图：节点 + 边（固定边与条件边）
builder = StateGraph(AgentState)
builder.add_node("classify", classify_node)
builder.add_node("vip_service", vip_service_node)
builder.add_node("normal_service", normal_service_node)

builder.add_edge(START, "classify") # 入口先到分类节点
builder.add_conditional_edges("classify", route_by_user_type, {
    "vip_service": "vip_service",
    "normal_service": "normal_service"
})
builder.add_edge("vip_service", END)     # 处理完结束（Workflow 固定流向）
builder.add_edge("normal_service", END)

graph = builder.compile()

# 运行示例
result = graph.invoke({"messages": [{"role": "user", "content": "我是 VIP，我要查账单"}], "user_type": ""})
print(result["messages"][-1].content)
# 若构建自主 Agent，则将条件边改回自身（tool_node -> agent_node -> tools_condition 条件判断 END）即构成 ReAct 循环
\`\`\``,
        relatedPointIds: ['ai-agent-workflow', 'ai-langchain-langgraph', 'ai-multi-agent'],
        relatedDocs: [
          { text: '复习：Agent 工作流与 LangGraph', link: '/ai/rag-agent#workflow' },
          { text: '复习：多 Agent 协作模式', link: '/ai/rag-agent#multi-agent' }
        ]
      }
    ]
  }
]
