---
title: 第 2 课：JavaScript 语言与 DOM 交互
description: 零基础 JavaScript 与 DOM 交互自学课：变量、类型、函数、数组与对象、DOM 增删改查、事件冒泡与委托、表单校验，手写可运行的内存待办清单。
updated: '2026-12-30'
---

# 第 2 课：JavaScript 语言与 DOM 交互

上一课我们用 HTML 搭好了骨架、用 CSS 穿上了衣服，但网页还不会「动」。这一课的 JavaScript（简称 JS）就是网页的大脑：它能接收用户点击、修改页面文字、校验表单、向服务器请求数据。全文不需要任何环境安装，所有代码都能直接在浏览器里运行。

## 开始之前：打开浏览器控制台 {#console-setup}

浏览器自带了 JS 运行环境，按 `F12`（Mac 上按 `Cmd + Option + I`）打开开发者工具，切到 **Console（控制台）** 标签页。

- 在里面输入 `1 + 1` 回车，立刻看到 `2`——这就是最好的 JS 草稿纸。
- 代码里写 `console.log('你好')` 或 `console.log('结果：', 123)`，就会把值打印到控制台。写代码时遇到不理解的地方，第一反应就是 `console.log` 把变量打出来看。
- 红色报错不要怕，点开看最后一行通常告诉你哪一行出了什么问题（比如 `Uncaught ReferenceError: xxx is not defined` 表示变量名写错或没声明）。

**JS 写进网页的三种方式**

1. 行内事件属性：`<button onclick="alert('hi')">点我</button>`。HTML 与逻辑混杂，正式项目不要用。
2. 内部 `<script>` 标签：把 JS 代码写在 HTML 的 `<script>...</script>` 里。
3. 外部脚本文件：把 JS 写到 `app.js` 里，用 `<script src="./app.js" defer></script>` 引入。

**为什么推荐 `<script defer src="...">` 放在 `<head>` 里？**

浏览器解析 HTML 时遇到普通 `<script>` 会**立刻停下来**去下载并执行它——如果脚本在 `<head>` 里，而你的按钮 `<button>` 写在后面的 `<body>` 里，脚本执行时按钮还没被解析出来，代码里找按钮就会拿到 `null`。`defer` 属性让浏览器「并行下载脚本、等整页 HTML 解析完后再执行」，多个带 `defer` 的脚本还会按书写顺序执行。如果不写 `defer`，那就把普通 `<script>` 标签放在 `</body>` 前面，效果类似。

## JavaScript 语言核心：变量、类型与函数 {#js-basics}

**变量声明：let、const 与 var**

- `const`（常量）：声明时必须赋值，之后**不能重新赋值**（`const a = 1; a = 2` 会报错）。注意：`const user = { name: '小明' }` 不能重新给 `user` 赋新对象，但 `user.name = '小红'` 改属性是允许的。
- `let`（变量）：会改变的值用 `let`，如计数器、列表数组。只在声明它的花括号 `{}` 代码块内有效（块级作用域）。
- `var`：JS 早期的声明方式，存在函数作用域提升、可重复声明、不遵守块级作用域等历史怪癖。现代代码统一用 `const` 优先、需要改值再用 `let`，不用 `var`。

**八种数据类型与 typeof 的历史坑**

JS 有 7 种原始类型和 1 种引用类型：

- `string`（字符串）：`'你好'`、`"hello"`，或反引号 `` `模板` ``。
- `number`（数字）：`42`、`3.14`。JS 不区分整数和小数类型，还有一个特殊值 `NaN`（Not a Number，无效运算的结果，且 `NaN === NaN` 为 false，要用 `Number.isNaN(x)` 判断）。
- `boolean`（布尔）：`true` / `false`。
- `null`：表示「故意置为空」，通常用于初始化一个未来会指向对象的变量。
- `undefined`：表示「还没赋值」。声明了 `let x` 没赋值时，`x` 就是 `undefined`；访问对象不存在的属性也是 `undefined`。
- `object`：对象、数组 `[]`、`Date` 等都算这一类，装一组有结构的数据。
- `symbol`：生成唯一不可重复的标识符，`Symbol('id')` 每次调用都不相等。
- `bigint`：处理超过 `2^53 - 1` 的大整数，数字末尾加 `n`，如 `9007199254740993n`。

用 `typeof` 检查类型：`typeof 'abc'` 是 `'string'`，`typeof []` 是 `'object'`。最著名的历史坑是 **`typeof null` 返回 `'object'`**——这是 1995 年第一版 JS 实现遗留下来的 bug，为了兼容性一直没改，所以判断 `null` 请直接写 `x === null`。另外判断数组要用 `Array.isArray(arr)`，因为 `typeof []` 也是 `'object'`。

**模板字符串、解构与展开运算符**

模板字符串用反引号包起来，内部用 `${}` 插值，还能直接换行：

```javascript
const name = '小满'
const age = 22
const info = `${name}今年 ${age} 岁，明年 ${age + 1} 岁`
// 对比老式字符串拼接：name + '今年 ' + age + ' 岁'，模板字符串清晰得多
```

解构赋值是从对象或数组里「拆包」取出值，展开运算符 `...` 是「打包展开」，合并对象或数组时极常用：

```javascript
const user = { name: '小满', city: '杭州', role: 'student' }
const { name, city, role: title } = user // name='小满', city='杭州', title='student'（重命名）

const nums = [1, 2, 3]
const more = [...nums, 4, 5] // 新数组 [1,2,3,4,5]，原 nums 不变
const updatedUser = { ...user, age: 18 } // 复制 user 并覆盖/新增 age，不改原对象
```

**可选链 `?.` 与空值合并 `??`**

假设后端返回的用户信息里可能没有地址字段，直接写 `user.address.street` 会在 `address` 为 `null` 时抛出 TypeError 中断整段脚本。

- 可选链 `user.address?.street`：左边是 `null` 或 `undefined` 时立即停止往下读，安全地返回 `undefined`。数组取第一项可写 `list?.[0]`，函数调用可写 `fn?.()`。
- 空值合并 `??`：`const port = config.port ?? 8080` 表示「左边是 `null` 或 `undefined` 时才用右边默认值」。注意它和 `||` 的区别：`||` 遇到空字符串 `""`、数字 `0`、`false` 也会用默认值，而 `??` 只认 `null` 和 `undefined`，所以 `count ?? 10` 当 `count` 是 `0` 时结果仍是 `0`，更符合直觉。

**三种函数写法**

```javascript
// 1. 函数声明：有提升特性，可以在声明之前调用
greet('小明')
function greet(name) {
  return `你好，${name}`
}

// 2. 函数表达式：把匿名函数赋值给变量，必须先定义再调用
const add = function (a, b) {
  return a + b
}

// 3. 箭头函数：写回调最简洁，箭头左边是参数，右边直接是返回值（省略 return 与大括号）
const add2 = (a, b) => a + b
const square = x => x * x // 只有一个参数时括号可省略
const users = [{ name: 'A' }, { name: 'B' }]
const names = users.map(u => u.name) // ['A', 'B']
```

箭头函数还有一个关键特性：**它没有自己的 `this`**，而是从定义时的外层作用域继承。这使得它在回调函数（如 `setTimeout`、数组方法）里不会像老式 `function` 那样丢失外层 `this` 指向，但反过来也意味着它不适合用来当需要动态 `this` 的对象方法（此处只需记住：数组回调优先用箭头函数）。

## 数组、对象与 JSON {#array-object}

**数组：增删改查常用方法**

- 改长度（会修改原数组）：`push(x)` 尾部追加并返回新长度；`pop()` 删掉尾部最后一项并返回它；对应的 `unshift(x)` / `shift()` 操作头部。
- `slice(start, end)`：**切一片，不修改原数组**，返回新数组。`slice(1, 3)` 取下标 1 到 2（含 1 不含 3），`slice()` 常用于复制一份数组。
- `splice(start, deleteCount, ...items)`：**原地修改原数组**，从下标 `start` 开始删 `deleteCount` 个并插入新项，返回被删掉的元素组成的数组。因为会改原数组，React/Vue 等现代框架里更推荐用 `slice` 或 `toSpliced` 等不可变写法。

**高阶方法（接收一个函数作为参数）**

下面这组方法几乎每天都会用到，它们都不修改原数组（`map`、`filter` 返回新数组）：

```javascript
const todos = [
  { id: 1, text: '学 HTML', done: true },
  { id: 2, text: '学 CSS', done: true },
  { id: 3, text: '学 JS', done: false },
]

// map：一对一变换，返回等长的新数组
const texts = todos.map(t => t.text) // ['学 HTML', '学 CSS', '学 JS']

// filter：按条件过滤，返回通过条件的项组成的新数组
const active = todos.filter(t => !t.done) // 只剩「学 JS」

// find：找第一个满足条件的元素，找不到返回 undefined（常用于按 id 找一项）
const item = todos.find(t => t.id === 2)

// some / every：判断「有没有一项满足」/「是否全部满足」，返回布尔值
const hasDone = todos.some(t => t.done) // true
const allDone = todos.every(t => t.done) // false

// reduce：把数组聚合成一个值（累加求和、分组、拼对象）
// acc 是累计值，item 是当前项，0 是初始值
const doneCount = todos.reduce((acc, t) => acc + (t.done ? 1 : 0), 0) // 2
const sum = [10, 20, 30].reduce((acc, n) => acc + n, 0) // 60
```

链式调用很爽，例如筛选未完成的再把标题转大写：`todos.filter(t => !t.done).map(t => t.text)`。

**sort 自定义比较器的坑**

`sort()` 默认会先把元素转成字符串，再按 Unicode 字典序排序！所以 `[10, 2, 5].sort()` 得到的是 `[10, 2, 5]`（因为字符串 `'10'` 排在 `'2'` 前面）。排数字或对象字段一定要写比较函数：

- `(a, b) => a - b`：数字升序（负数说明 a 排前面）。
- `(a, b) => b - a`：数字降序。
- 按对象日期排：`(a, b) => b.createdAt - a.createdAt`。另外现代浏览器推荐用不可变的 `arr.toSorted(...)`，它不改原数组。

**对象操作与 JSON**

对象用花括号存键值对：`const book = { title: 'JS 入门', pages: 300 }`。读取属性用点号 `book.title` 或方括号 `book['title']`（属性名是动态变量时只能用方括号，如 `obj[key]`）。删除属性用 `delete obj.pages`，判断有没有某属性用 `'title' in book`。

配合三个静态方法快速处理对象：

- `Object.keys(obj)`：拿到所有键组成的数组 `['title', 'pages']`。
- `Object.values(obj)`：拿到所有值组成的数组。
- `Object.entries(obj)`：拿到 `[键, 值]` 二元组数组，常配合 `for (const [key, value] of Object.entries(obj))` 遍历对象。

**JSON 序列化与反序列化**：JS 对象存在内存里，传给服务器或存成字符串时要转成 JSON 文本。`JSON.stringify(obj)` 把对象/数组转成 JSON 字符串（对象键会变成双引号）；`JSON.parse(str)` 把符合格式的 JSON 字符串还原成 JS 对象，解析用户或网络来的脏数据要用 `try { JSON.parse(text) } catch { /* 处理格式错误 */ }` 兜底，否则解析失败会抛错。

## DOM 操作：让 JS 摸到网页元素 {#dom-operation}

浏览器把页面上的每个标签变成 JS 可以操作的对象，这就是 DOM。JS 与网页交互的核心循环只有四步：**找到元素 → 读/改内容或属性 → 创建/删除节点 → 监听事件**。

**1. 查找元素**

现代 JS 只推荐两个统一接口，CSS 选择器怎么写这里就怎么写：

- `document.querySelector('.item')`：返回**第一个**匹配元素，找不到返回 `null`。
- `document.querySelectorAll('.item')`：返回所有匹配元素的静态集合（NodeList），可以用 `for (const el of list)` 遍历，也有 `forEach` 和 `Array.from(list)` 转真数组。

**2. 修改内容、类名、样式与数据集**

- `textContent`：读写元素里的**纯文本**。设置 `el.textContent = '<b>粗体</b>'` 时，页面会原样显示这行文字，尖括号不会被当成标签。
- `innerHTML`：读写元素里的 **HTML 源码**。设置 `el.innerHTML = '<b>粗体</b>'` 会真的渲染成粗体。注意 `innerHTML` 在读取时也会把内部标签结构返回，且修改它会销毁并重建内部所有子节点（上面的输入框焦点、子元素事件监听都会丢失）。
- **安全红线：绝对不要用 `innerHTML` 拼接用户输入！** 比如用户评论框输入了 `<img src=x onerror="alert('xss')">`，你用 `box.innerHTML = userInput` 插进页面，浏览器就会把 `onerror` 里的恶意脚本执行掉（这就是 XSS 跨站脚本攻击）。展示用户输入一律用 `el.textContent = userInput` 或 `createElement` 后设 `textContent`。
- `classList`：操作 CSS 类最安全的方式。`el.classList.add('active')`、`remove('active')`、`toggle('active')`（有则去无则加）、`contains('active')`。优先用加/删类名控制样式，比直接改内联 `style` 好维护；临时改样式可以用 `el.style.color = 'red'` 或 CSS 变量 `el.style.setProperty('--x', '10px')`。
- `dataset`：读写 HTML 的 `data-*` 自定义属性。比如 `<li data-id="42">`，在 JS 里 `li.dataset.id` 就是字符串 `'42'`（驼峰转换，如 `data-user-name` 对应 `dataset.userName`）。给每个动态生成的列表项挂上 `data-id`，点击时就知道点的是哪条数据。

**3. 创建、插入与删除节点**

- `const li = document.createElement('li')`：在内存里新建一个 `<li>`（此时还没上屏）。
- `li.textContent = '买牛奶'`：安全地填内容。
- `list.append(li)`：追加到 `list` 的最后（`prepend` 加到最前，`insertBefore(newNode, refNode)` 插到指定节点前）。
- `node.remove()`：把节点自己从页面上移除。

```javascript
const ul = document.querySelector('#fruit-list')
const li = document.createElement('li')
li.dataset.id = '1'
li.classList.add('fruit-item')
li.textContent = '苹果' // 安全，不解析 HTML
ul.append(li) // 上屏！
// li.remove() // 需要删除时调用这一句即可
```

## 事件监听、冒泡与事件委托 {#events}

**addEventListener 与 removeEventListener**

给元素绑定事件用 `el.addEventListener('click', handler)`，第一个参数是事件名（`'click'`、`'input'`、`'submit'`、`'keydown'`、`'mouseover'` 等），第二个参数是处理函数。不要用 `el.onclick = fn` 的老写法，因为后者同一事件只能绑一个函数，后写的会覆盖先写的；`addEventListener` 可以给同一按钮绑多个独立功能。

移除监听必须用**同一个函数引用**才能生效——直接传匿名函数是移除不掉的：

```javascript
const onBtnClick = () => console.log('点了按钮')
button.addEventListener('click', onBtnClick)
// 当组件销毁或不需要该监听时：
button.removeEventListener('click', onBtnClick)
```

**事件对象 `e` 与 `e.preventDefault()`**

浏览器调用处理函数时，会自动传入一个事件对象 `e`：

- `e.target`：**实际触发事件的最内层元素**。比如你在 `<button>` 里套了一个 `<span>文字</span>`，用户点在文字上，`e.target` 是那个 `<span>` 而不是 `<button>`。所以想找处理逻辑的按钮应该用 `e.currentTarget`（绑定监听的那个元素）或 `e.target.closest('button')`（向上找最近的 button 祖先）。
- `e.preventDefault()`：阻止浏览器默认行为。最常用在两个地方：① 表单提交 `<form>` 默认会刷新页面跳转，在 `submit` 里阻止它才能用 JS 接管；② `<a href="#">` 默认会跳到顶部或改 URL 哈希。注意如果给 `<a>` 绑了事件没写 `preventDefault`，页面照样会跳走。

**事件冒泡与事件委托（动态列表的核心技巧）**

假设页面结构是 `div > ul > li`。点击 `li` 时，点击事件不会只停留在 `li` 上，而是会沿着 DOM 树**一层层向上传递**：`li` → `ul` → `div` → `body` → `document`，这个过程叫「事件冒泡」（可以在处理函数里调 `e.stopPropagation()` 阻止继续向上传，但要小心别把不该挡的事件挡住）。

冒泡特性带来了一个极其有用的技巧——**事件委托**：不在每个 `li` 上单独绑监听，而是只把监听器绑在它们的**共同父元素 `ul`** 上。子项将来怎么增删，父元素一直在，点击子项时事件冒泡到 `ul`，再用 `e.target.closest(...)` 判断用户具体点的是哪个子项。

为什么这很重要？如果你在循环渲染待办项时给每个「删除」按钮绑事件，后来用户又动态新增了一条待办，**新加的那个按钮根本没绑事件，点了没反应**。事件委托彻底解决了这个问题：

```html
<ul id="todo-list">
  <li><span>学 HTML</span> <button class="del">删除</button></li>
</ul>
<button id="add-btn">新增一项</button>

<script>
  const list = document.querySelector('#todo-list')

  // 只给父容器 ul 绑一次监听
  list.addEventListener('click', (e) => {
    const btn = e.target.closest('button.del')
    if (!btn) return // 点到 li 空白处、不是删除按钮，直接忽略
    const li = btn.closest('li')
    li.remove()
  })

  document.querySelector('#add-btn').addEventListener('click', () => {
    const li = document.createElement('li')
    const span = document.createElement('span')
    span.textContent = '动态新增的待办'
    const btn = document.createElement('button')
    btn.className = 'del'
    btn.textContent = '删除'
    li.append(span, btn) // append 支持一次插多个节点
    list.append(li)
    // 注意：新加的按钮没有单独绑 click，但点击它一样能删！
  })
</script>
```

## 表单 submit 事件与输入校验 {#form-validate}

处理表单的黄金法则是：**监听 `<form>` 的 `submit` 事件，而不是只监听按钮的 `click`**。因为用户按键盘回车也会提交表单，按回车只触发 `submit` 而不触发按钮 `click`。

```javascript
const form = document.querySelector('#signup-form')
const input = form.querySelector('input[name="nickname"]')
const errorEl = document.querySelector('#error-msg')

form.addEventListener('submit', (e) => {
  e.preventDefault() // 阻止默认刷新页面
  const value = input.value.trim() // .value 拿输入值，.trim() 去掉首尾空格

  // 自定义校验：非空、长度
  if (!value) {
    errorEl.textContent = '昵称不能为空'
    input.focus()
    return // 提前返回，不往下执行
  }
  if (value.length < 2) {
    errorEl.textContent = '昵称至少 2 个字'
    return
  }

  errorEl.textContent = ''
  console.log('校验通过，提交昵称：', value)
  input.value = '' // 清空输入框
})
```

也可以在 `<input>` 上加 HTML 原生属性 `required minlength="2"`，浏览器会自动弹出气泡提示。另外监听 `input` 事件可以实现边打字边响应（比如实时字数统计），监听 `change` 事件则在输入框失焦且值改变时触发。

## 综合实战：纯原生 JS「本地待办清单」 {#todo-app}

把前面的知识串起来，做下面这个完整的单文件网页。保存为 `todo.html` 双击打开就能用，支持：新增、勾选完成、删除、全部/进行中/已完成三种筛选、非空与长度校验。

> **为什么不用 `localStorage` 存数据？**
> 状态统一放在 JS 内存变量（数组 `todos`）中，刷新页面后重置为初始演示数据。本知识库网站坚持「纯静态、零本地持久化」规范，不写任何 `localStorage` / `sessionStorage` / IndexedDB / Cookie 业务状态，保证多设备行为一致、无隐私残留，所以我们的示例也遵守同一原则。如果你想自己留着数据，以后可在理解隐私影响后自行扩展存储逻辑。

```html
<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>本地待办清单（原生 JS）</title>
    <style>
      * { box-sizing: border-box; }
      body { font-family: system-ui, sans-serif; background: #f1f5f9; color: #0f172a; margin: 0; padding: 24px 16px; }
      .app { max-width: 480px; margin: 0 auto; background: #fff; border-radius: 16px; padding: 24px; box-shadow: 0 4px 20px rgba(0,0,0,.06); }
      h1 { font-size: 22px; margin: 0 0 16px; }
      .input-row { display: flex; gap: 8px; }
      .input-row input { flex: 1; min-width: 0; min-height: 44px; padding: 0 12px; border: 1px solid #cbd5e1; border-radius: 8px; font-size: 16px; }
      button { min-height: 44px; padding: 0 16px; border: none; border-radius: 8px; font-size: 15px; cursor: pointer; }
      .primary { background: #2563eb; color: #fff; }
      .error { color: #dc2626; font-size: 13px; min-height: 20px; margin: 6px 0; }
      .filters { display: flex; gap: 8px; margin-bottom: 12px; }
      .filters button { background: #f1f5f9; color: #475569; padding: 0 12px; }
      .filters button.active { background: #dbeafe; color: #1d4ed8; font-weight: 600; }
      ul { list-style: none; padding: 0; margin: 0; }
      li { display: flex; align-items: center; gap: 10px; padding: 10px 0; border-bottom: 1px solid #f1f5f9; }
      li.done .text { text-decoration: line-through; color: #94a3b8; }
      .text { flex: 1; min-width: 0; overflow-wrap: anywhere; }
      .del { background: transparent; color: #ef4444; padding: 0 8px; }
      .empty { color: #94a3b8; text-align: center; padding: 20px 0; }
    </style>
  </head>
  <body>
    <main class="app">
      <h1>我的待办清单</h1>
      <form id="todo-form">
        <div class="input-row">
          <input id="todo-input" type="text" placeholder="今天要做点什么？" maxlength="50" autocomplete="off" />
          <button class="primary" type="submit">添加</button>
        </div>
      </form>
      <p id="error-msg" class="error" aria-live="polite"></p>

      <div class="filters" id="filters">
        <button type="button" data-filter="all" class="active">全部</button>
        <button type="button" data-filter="active">进行中</button>
        <button type="button" data-filter="done">已完成</button>
      </div>

      <ul id="todo-list"></ul>
      <p id="empty-tip" class="empty" hidden>这里空空如也，去添加一条吧</p>
    </main>

    <script>
      // 1. 状态只放在内存变量里，不写入 localStorage
      let nextId = 4
      let filter = 'all'
      const todos = [
        { id: 1, text: '读完第 1 课 HTML 与 CSS', done: true },
        { id: 2, text: '动手敲一遍个人主页', done: true },
        { id: 3, text: '学会原生 JS 操作 DOM', done: false },
      ]

      const form = document.querySelector('#todo-form')
      const input = document.querySelector('#todo-input')
      const errorMsg = document.querySelector('#error-msg')
      const list = document.querySelector('#todo-list')
      const emptyTip = document.querySelector('#empty-tip')
      const filtersEl = document.querySelector('#filters')

      // 2. 渲染函数：根据当前内存状态重新绘制列表
      function render() {
        const visible = todos.filter(item => {
          if (filter === 'active') return !item.done
          if (filter === 'done') return item.done
          return true
        })

        list.replaceChildren() // 清空旧列表节点
        emptyTip.hidden = visible.length > 0

        for (const item of visible) {
          const li = document.createElement('li')
          if (item.done) li.classList.add('done')
          li.dataset.id = String(item.id)

          const checkbox = document.createElement('input')
          checkbox.type = 'checkbox'
          checkbox.checked = item.done
          checkbox.dataset.action = 'toggle'

          const span = document.createElement('span')
          span.className = 'text'
          span.textContent = item.text // 用 textContent 防 XSS

          const delBtn = document.createElement('button')
          delBtn.type = 'button'
          delBtn.className = 'del'
          delBtn.dataset.action = 'delete'
          delBtn.textContent = '删除'

          li.append(checkbox, span, delBtn)
          list.append(li)
        }

        // 同步筛选按钮的高亮状态
        for (const btn of filtersEl.querySelectorAll('button')) {
          btn.classList.toggle('active', btn.dataset.filter === filter)
        }
      }

      // 3. 新增：监听表单 submit
      form.addEventListener('submit', (e) => {
        e.preventDefault()
        const text = input.value.trim()
        if (!text) {
          errorMsg.textContent = '内容不能为空，请输入点什么吧'
          input.focus()
          return
        }
        todos.unshift({ id: nextId++, text, done: false })
        input.value = ''
        errorMsg.textContent = ''
        render()
      })

      // 4. 勾选与删除：事件委托在 ul 上
      list.addEventListener('click', (e) => {
        const target = e.target.closest('[data-action]')
        if (!target) return
        const id = Number(target.closest('li').dataset.id)
        if (target.dataset.action === 'delete') {
          const idx = todos.findIndex(t => t.id === id)
          if (idx !== -1) todos.splice(idx, 1)
          render()
        }
      })
      list.addEventListener('change', (e) => {
        const cb = e.target.closest('input[type="checkbox"]')
        if (!cb) return
        const id = Number(cb.closest('li').dataset.id)
        const item = todos.find(t => t.id === id)
        if (item) item.done = cb.checked
        render()
      })

      // 5. 筛选切换：事件委托在按钮组上
      filtersEl.addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-filter]')
        if (!btn) return
        filter = btn.dataset.filter
        render()
      })

      render() // 首次打开先渲染一次
    </script>
  </body>
</html>
```

对照代码看一遍它的设计思路：**数据是唯一真相来源（`todos` 数组 + `filter` 变量）**，任何用户操作都先去改数据，再统一调 `render()` 重画界面。这其实就是下一课 Vue 这类框架「响应式」思想的雏形——手撸 DOM 只是把这个过程手动写出来而已。

## 新手常见坑与异步初步 {#common-pitfalls}

**1. `==` 与 `===`（隐式类型转换）**

`==` 会在比较前偷偷做类型转换，结果常常反直觉：`0 == ''` 是 `true`，`null == undefined` 是 `true`，`[] == false` 也是 `true`。`===`（严格相等）不做类型转换，类型不同直接返回 `false`。**日常永远用 `===` 和 `!==`**，唯一偶尔用到的例外是 `x == null`（它同时匹配 `null` 和 `undefined`），但新手阶段写 `x === null || x === undefined` 或 `x == null` 加注释更清楚。

**2. 数组 `sort` 默认按字典序**

前面强调过：`[30, 4, 100].sort()` 结果是 `[100, 30, 4]`。凡是数字排序必写 `arr.sort((a, b) => a - b)`。另一个坑：`sort` 和 `splice` 会直接改原数组，如果数组是只读参数或共享数据，先 `[...arr].sort(...)` 拷贝一份。

**3. `forEach` 不能 `break` 或中途 `return` 跳出**

`forEach` 里的回调函数只是被逐个调用的普通函数，在里面写 `return` 只能跳过当前这一次（相当于 `continue`），写 `break` 会直接报语法错误！

- 想中途退出循环：用 `for (const item of arr) { if (...) break }`。
- 想找某个元素：直接用 `arr.find(...)` 或 `arr.findIndex(...)`，它自己找到就会停。
- 想判断是否存在：`arr.some(...)`。

**4. 异步与 `setTimeout`：引出 Promise**

JS 在浏览器里是单线程执行主逻辑的。像网络请求、定时器这类「要等一会儿才有结果」的事，如果干等（同步阻塞）整个网页就会卡死。JS 用「异步回调」解决：先把要做的事交给浏览器后台计时器或网络模块，主线程继续往下跑，等结果好了再回来执行你留给它的函数。

```javascript
console.log('1. 开始')
setTimeout(() => {
  console.log('3. 1 秒到了，执行回调') // 大约 1000ms 后才打印
}, 1000)
console.log('2. 继续往下走') // 立刻打印，不会等定时器
```

注意 `setTimeout(fn, 1000)` 是「至少 1000ms 后把回调放进任务队列等待执行」，不是精确卡在第 1000ms 执行。Promise 和 `async/await` 就是为了让这种「等结果」的代码写起来像同步代码一样自上而下清晰——后面第 3 课的 `fetch` 请求会用 `await` 拉取数据，你也可以接着看 [浏览器原理与事件循环](/frontend/core-browser#event-loop) 深入理解。

## 动手练习 {#practice}

1. **数组成绩单处理**：给定 `const scores = [{ name: '小明', score: 78 }, { name: '小红', score: 92 }, { name: '小刚', score: 55 }]`，用数组方法算出平均分、不及格（低于 60 分）名单，并按分数从高到低生成一段排名文字。
   <details><summary>提示思路</summary>

   平均分用 `scores.reduce((s, x) => s + x.score, 0) / scores.length`；不及格用 `filter`；先 `[...scores].sort((a, b) => b.score - a.score)` 再 `map` 拼姓名和分数，最后 `.join(' > ')`。

   </details>
2. **给待办清单加「双击编辑」或「全选复选框」**：在待办例子基础上，在筛选栏加一个「全选当前筛选」复选框，勾选后当前可见的待办全部变成已完成，取消勾选则全部恢复进行中。
   <details><summary>提示思路</summary>

   注意「当前筛选」意味着先算出 `visible` 数组，把其中每一项 id 收集起来，遍历原 `todos` 时如果 `id` 在可见集合里就修改它的 `done` 值，最后调 `render()`。复选框状态放 `change` 事件里处理。

   </details>
3. **实时字符统计器**：做一个 `<textarea>`，下面实时显示「已输入 N 字，剩余 M 字」（上限 100 字），超过 90 字时字数变橙色，达到 100 字变红。禁止直接拼接 HTML。
   <details><summary>提示思路</summary>

   监听 `textarea` 的 `input` 事件，每次用 `textarea.value.length` 更新提示元素的 `textContent`，再按长度调用 `classList.toggle('warn', len > 90)` 切换样式类。

   </details>

下一课，我们摆脱手动 `querySelector` 和 `render()`，用现代前端框架 Vue 3 重写待办清单：[第 3 课：Vue 3 组件化入门与实战](/frontend/vue-start)。
