---
title: 第 1 课：HTML 与 CSS 网页搭建
description: 零基础网页搭建自学课：从第一个 HTML5 页面、常用标签、CSS 选择器与盒模型，到 Flex/Grid 布局与手机 H5 响应式适配，边看边敲做出个人主页。
updated: '2026-12-30'
---

# 第 1 课：HTML 与 CSS 网页搭建

这一课不需要任何基础。你唯一需要准备的工具是一台电脑、一个现代浏览器（推荐 Chrome 或 Edge）和一个文本编辑器（推荐免费的 VS Code，用记事本也可以）。

**学习方法**：每看到一段代码，都新建一个 `.html` 文件把代码敲进去（不要只复制），保存后双击用浏览器打开。改一改颜色、文字或尺寸，再刷新看变化——网页开发就是这样学会的。文中的「H5」泛指用手机浏览器打开的移动端网页（Mobile Web）。

## HTML 是什么：浏览器如何读懂网页 {#html-basics}

HTML（HyperText Markup Language，超文本标记语言）不是编程语言，而是一种**标记语言**。它的作用是用「标签」告诉浏览器：哪段文字是标题、哪段是正文、哪张是图片、哪里可以点击跳转。

一个标签通常由三部分组成：开始标签、内容和结束标签。比如 `<h1>你好</h1>` 中，`<h1>` 是开始标签，`</h1>` 是结束标签（注意斜杠），中间是内容。标签里还可以写「属性」来补充信息，例如 `<a href="https://example.com">` 里的 `href` 规定了链接地址。

标签可以一层套一层（嵌套），形成一棵树：

- 浏览器下载到 HTML 文件后，会逐个读取标签，把它解析成内存中的一棵对象树，叫做 **DOM 树**（Document Object Model，文档对象模型）。
- 外层标签叫「父元素」，里面套的标签叫「子元素」，同一层的相邻标签叫「兄弟元素」。
- 标签一定要正确闭合、不要交叉嵌套：`<strong><em>重点</em></strong>` 是对的，而交叉写 `<strong><em>重点</strong></em>` 会让浏览器被迫「猜」结构。

有些标签不需要包裹内容，称为「空元素」（或自闭合标签），比如换行 `<br>`、图片 `<img src="a.png">`、输入框 `<input>`。

## 第一个完整 HTML5 页面 {#first-html}

新建一个名为 `hello.html` 的文件，完整输入下面这段代码，保存并双击打开：

```html
<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>我的第一个网页</title>
  </head>
  <body>
    <h1>你好，网页世界！</h1>
    <p>这是我用 HTML 写的第一段文字。</p>
  </body>
</html>
```

逐行理解这个骨架：

- `<!doctype html>`：声明文档类型为 HTML5。少了它浏览器会进入「怪异模式」，盒模型等排版行为会出现奇怪的兼容问题。它必须放在第一行。
- `<html lang="zh-CN">`：整个页面的根元素，`lang` 声明页面主要语言是简体中文，能帮助屏幕阅读器正确发音、让搜索引擎识别语言。
- `<head>`：放「给浏览器看的元信息」，这里面的内容不会直接显示在网页正文里。
  - `<meta charset="UTF-8">`：指定字符编码为 UTF-8。不写或写错，中文很容易出现乱码（鍟婂悧之类的怪字符）。
  - `<meta name="viewport" ...>`：**手机 H5 适配的生命线**。早期智能手机为了兼容桌面网站，会把网页假装放在约 980px 宽的屏幕上再整体缩小，导致字小得像蚂蚁。`width=device-width, initial-scale=1.0` 的意思是「让网页布局宽度等于手机真实屏幕宽度，初始缩放比例为 1」。不写这一行，你后面精心写的移动端样式在手机上根本对不上号。
  - `<title>`：显示在浏览器标签页和收藏夹里的标题。
- `<body>`：所有「给人看的内容」（标题、段落、图片、按钮）都放在这里。

## 常用 HTML 标签速学 {#common-tags}

先把最常用的标签过一遍，看到效果就明白一半了。

**文字、列表与链接**

- 标题 `<h1>` 到 `<h6>`：字号依次变小。一个页面主标题通常只用一个 `<h1>`，小节用 `<h2>`、`<h3>`，按层级递进，别只为了字号大就乱用 `<h1>`。
- 段落 `<p>`：一段文字自动换行并带上下间距；`<strong>` 表示重要加粗，`<em>` 表示强调斜体。
- 无序列表 `<ul>` 与有序列表 `<ol>`：列表项统一用 `<li>`。菜单、卡片列表多用 `ul`；步骤、排名用 `ol`（会自动显示 1、2、3）。
- 链接 `<a href="...">`：`href` 是跳转地址，可以是外部网址、`./about.html` 这样的相对路径或 `#contact` 这样的页内锚点。`target="_blank"` 会在新标签页打开，此时最好加上 `rel="noopener noreferrer"` 防止新页面通过 `window.opener` 操控原页面（安全习惯）。
- 图片 `<img>`：`src` 是图片路径，`alt` 是替代文本（图片加载失败时显示，也是视障用户屏幕阅读器朗读的内容），`width`/`height` 建议写上原始尺寸以减少加载跳动。加上 `loading="lazy"` 后，浏览器会等图片快滚动到屏幕内才加载，首屏能快不少。

**语义化布局标签**

以前大家全用 `<div>` 搭页面，人看代码分不清哪块是导航。HTML5 提供了一组「有名字的 div」，浏览器渲染样式上和普通块级盒子几乎一样，但结构一目了然：

- `<header>`：页头（Logo、标题、顶部导航）。
- `<nav>`：导航链接区域。
- `<main>`：页面主体内容（一个页面只放一个，不包含页头和页脚）。
- `<section>`：内容章节（比如「关于我」「作品列表」）；`<article>`：独立完整的内容单元（一篇博客、一张新闻卡）。
- `<footer>`：页脚（版权、联系方式、备案号）。

**表格与表单**

表格用于展示二维数据（不要用表格做页面排版），由 `<table>`、表头 `<thead>`、表体 `<tbody>`、行 `<tr>`、表头单元格 `<th>` 和普通单元格 `<td>` 组成。

表单用于收集用户输入。把这段加进上面页面的 `<body>` 里试试：

```html
<section id="contact">
  <h2>给我留言</h2>
  <form>
    <p>
      <label for="username">昵称</label>
      <input id="username" name="username" type="text" placeholder="输入你的昵称" required />
    </p>
    <p>
      <label for="email">邮箱</label>
      <input id="email" name="email" type="email" placeholder="name@example.com" required />
    </p>
    <p>
      <label for="bio">一句话介绍</label>
      <textarea id="bio" name="bio" rows="3" placeholder="多写一点也可以"></textarea>
    </p>
    <p>
      <label for="city">所在城市</label>
      <select id="city" name="city">
        <option value="bj">北京</option>
        <option value="sh">上海</option>
        <option value="hz">杭州</option>
      </select>
    </p>
    <button type="submit">提交</button>
  </form>
</section>
```

关键细节：

- `<label for="username">` 的 `for` 对应输入框的 `id`。这样用户点文字「昵称」也能聚焦到输入框，点击区域变大，手机上特别好用。
- 常用 `type`：`text` 普通文本、`password` 密码（显示为圆点）、`email` 邮箱（提交时自动校验格式，手机弹出带 @ 的键盘）、`number` 数字、`tel` 电话（弹出数字键盘）、`date` 日期、`checkbox` 复选框、`radio` 单选框（同组 radio 要设置相同的 `name` 才能互斥）。
- `required` 让浏览器在提交时自动拦截空值；`placeholder` 是输入框里的灰色提示语，输入后消失（它只是提示，不能替代 label）。

## CSS 怎么写：引入方式、层叠与选择器 {#css-basics}

HTML 负责结构，CSS（层叠样式表）负责外观。CSS 规则的基本写法是：`选择器 { 属性: 值; }`。

**三种引入方式**

1. 行内样式：写在标签的 `style` 属性里，如 `<p style="color: red">红字</p>`。优先级高但把样式和结构混在一起，只用于临时测试或极少数动态样式。
2. 内部样式表：写在 `<head>` 里的 `<style>` 标签中，适合单文件练习。
3. 外部样式表：新建 `style.css` 文件写 CSS，在 `<head>` 里用 `<link rel="stylesheet" href="./style.css" />` 引入。正式项目首选，方便多个页面复用与浏览器缓存。

**层叠（Cascading）、优先级与继承**

同一个元素匹配到多条规则时，浏览器按下面的顺序决定听谁的：

- 比较来源与优先级：内联 `style` 高于选择器；选择器里 **ID 选择器（100）> 类选择器/伪类/属性选择器（10）> 标签选择器（1）**。把数字粗略相加比较即可（例如 1 个 ID + 1 个类 = 110，胜过 10 个类）。
- 优先级相同时，**后写的规则覆盖先写的**（这就是「层叠」）。
- `!important` 能强行提到最高，但会让后续调试非常困难，日常尽量不要用，优先靠合理的选择器解决。
- 继承：文字颜色 `color`、字体 `font-family`、行高 `line-height` 会从父元素传给子元素；而宽度、`margin`、`padding`、`border` 不会继承。

**常用选择器**

假设有一段 HTML：

```html
<ul class="menu">
  <li>首页</li>
  <li class="active">课程</li>
  <li data-badge="hot">新课</li>
</ul>
```

| 选择器写法 | 含义 | 选中上面哪项 |
| --- | --- | --- |
| `li` | 标签选择器 | 所有 li |
| `.menu` | 类选择器（最常用，可复用） | ul |
| `#main` | ID 选择器（页面内唯一） | 有 id="main" 的元素 |
| `.menu li` | 后代选择器（空格隔开，不限层级） | 3 个 li |
| `.menu > li` | 直接子代选择器（只要儿子不要孙子） | 3 个直接子 li |
| `li, p` | 并集选择器（逗号隔开） | 所有 li 和 p |
| `li:first-child` / `li:last-child` | 第一个 / 最后一个子元素 | 「首页」/「新课」 |
| `li:nth-child(2)` | 第 2 个子元素（`2n+1` 表示奇数行） | 「课程」 |
| `li.active` | 同时有 li 标签和 active 类 | 「课程」 |
| `[data-badge="hot"]` | 属性选择器（`^=` 开头、`$=` 结尾） | 「新课」 |

伪类 `:hover` 也很重要，比如 `.menu li:hover { background: #eee; }` 表示鼠标悬停时变色。

## 盒模型、display 与 position 定位 {#box-position}

**盒模型与 `box-sizing: border-box`**

浏览器里每个元素都可以看成一个盒子，从里到外四层：

1. `content`：内容区（文字或图片实际占的地方）。
2. `padding`：内边距（内容与边框之间的留白，背景色会延伸到这里）。
3. `border`：边框。
4. `margin`：外边距（这个盒子与其他盒子之间的距离，透明）。

默认情况下 CSS 是「标准盒模型」（`content-box`）：你写 `width: 200px; padding: 20px`，盒子实际占的宽度是 `200 + 20×2 = 240px`，非常反直觉。所以在现代前端第一行 CSS 都会写上：

```css
*,
*::before,
*::after {
  box-sizing: border-box;
}
```

开启 `border-box` 后，`width` 就是「含内边距和边框的总宽度」。此时 `width: 200px; padding: 20px` 的内容区会自动缩小为 `160px`，盒子依然只占 200px，布局立刻听话了。

**完整可运行示例：盒模型对比**

把下面代码保存为 `box.html` 打开，你能直观看到左边盒子比右边宽出一截的原因：

```html
<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>盒模型对比</title>
    <style>
      body { font-family: system-ui, sans-serif; padding: 20px; }
      .card { width: 240px; padding: 20px; margin-bottom: 20px; border: 2px solid #2563eb; background: #eff6ff; }
      .content-box { box-sizing: content-box; }
      .border-box { box-sizing: border-box; }
      .note { color: #555; font-size: 14px; }
    </style>
  </head>
  <body>
    <h2>content-box（总宽 240+44 = 284px）</h2>
    <div class="card content-box">width 240px + padding 40px + border 4px</div>
    <h2>border-box（总宽严格 240px）</h2>
    <div class="card border-box">总宽被锁定为 240px</div>
    <p class="note">小技巧：按 F12 打开开发者工具，选中元素可看右侧盒模型图。</p>
  </body>
</html>
```

**display 四种常见取值**

- `block`（块级）：独占一行，能设置宽高、`margin`、`padding`。`div`、`p`、`h1`、`ul` 默认都是块级。
- `inline`（行内）：不独占一行，像文字一样排在一行里；上下 `margin` 和宽高设置无效。`span`、`a` 默认是行内。
- `inline-block`（行内块）：像行内元素一样排在一行，又能像块级一样设置宽高和内外边距。
- `none`：完全从页面消失，不占据任何位置，屏幕阅读器也读不到（对比 `visibility: hidden`：只是隐身，原来占的位置还留着）。

**position 五种定位**

- `static`：默认值，按正常文档流排版，设置 `top`/`left` 无效。
- `relative`：相对定位。**相对于自己原本的位置偏移**（如 `top: 10px`），原位置的空间仍然保留。它还有一个极重要的用途：作为内部绝对定位子元素的「定位参照物」。
- `absolute`：绝对定位。脱离文档流（原来位置不再保留，兄弟元素会补上来），**相对于最近的、非 `static` 定位的祖先元素**定位；如果一路都找不到这样的祖先，就相对于整个页面初始包含块（可视窗口初始区域）定位。
- `fixed`：固定定位。脱离文档流，**相对于浏览器视口（屏幕）定位**，页面滚动它也不动。常用于固定在右下角的「回到顶部」按钮或底部悬浮栏。
- `sticky`：粘性定位。平时像 `relative` 正常排版，当滚动到设定的临界位置（如 `top: 0`）时就粘在视口顶部不动。做吸顶导航栏只要三行：`position: sticky; top: 0; z-index: 10;`。

`z-index` 决定重叠时谁盖在谁上面（数值越大越靠上），但它只对非 `static` 定位的元素（以及 flex/grid 子项）生效。另外注意：父元素如果有 `transform`、`opacity < 1` 等属性会形成新的「层叠上下文」，子元素的 `z-index` 只能在这个局部圈子里比大小。

## Flex 弹性布局：一维排列神器 {#flex-layout}

写 CSS 最头疼的事之一就是「水平居中」「两端对齐」「几个按钮均匀分布」。Flex（弹性盒）就是专门解决**一行或一列里元素排列**的布局方案，现代网页 90% 的局部排版都靠它。

给父容器加上 `display: flex`，它的直接子元素就自动变成「弹性项」，默认从左到右排成一行。

先建立两根轴的概念：

- **主轴**：弹性项排列的方向。`flex-direction: row`（默认）时主轴水平向右；设为 `column` 时主轴垂直向下。
- **交叉轴**：与主轴垂直的那根轴。水平主轴时，交叉轴就是垂直方向。

**父容器（控制整体排布）的 5 个核心属性**

- `flex-direction: row | column`：决定主轴方向。
- `justify-content`：**主轴**方向怎么对齐。`flex-start`（起点）、`center`（居中）、`flex-end`（终点）、`space-between`（两端对齐，中间均分）、`space-around`（每项两侧均分留白）、`space-evenly`（所有间隙相等）。
- `align-items`：**交叉轴**方向怎么对齐。`stretch`（默认拉伸等高）、`center`（交叉轴居中）、`flex-start` / `flex-end`。因此 `display: flex; justify-content: center; align-items: center;` 就是经典的一行水平垂直居中。
- `gap: 16px`：子项之间的间距。比给每个子项写 `margin-right` 干净得多（最后一个子项不会多出一块空隙）。
- `flex-wrap: wrap`：默认 `nowrap`（子项再挤也不换行，只会被压缩或溢出），设为 `wrap` 后宽度不够会自动换行。

**子项（控制单个伸缩）的 2 个关键属性**

- `flex: 1`：是 `flex-grow: 1; flex-shrink: 1; flex-basis: 0%` 的缩写。意思是「尽量平分剩下的空间并允许缩小」。两个兄弟都写 `flex: 1` 就各占一半。
- `min-width: 0`：**新手最容易踩的坑**。flex 子项默认 `min-width: auto`（最小宽度等于内容宽度）。如果里面是一长串英文或带 `text-overflow: ellipsis` 的单行省略文字，子项会被内容撑得超宽、把布局顶破。给弹性文字容器加上 `flex: 1; min-width: 0;`（需要省略号时再配 `overflow: hidden; text-overflow: ellipsis; white-space: nowrap;`）就能正常收缩。

**实战：手机端个人名片 + 底部导航栏**

下面这份完整代码把名片（头像 + 文字区 + 按钮）和固定在底部的三栏导航都做好了。保存为 `card.html` 打开，拖动窗口变窄看效果：

```html
<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Flex 名片与导航</title>
    <style>
      * { box-sizing: border-box; margin: 0; }
      body { font-family: system-ui, sans-serif; background: #f3f4f6; color: #111827; padding: 24px 16px 96px; }
      .card { max-width: 420px; margin: 0 auto; background: #fff; border-radius: 16px; padding: 20px; box-shadow: 0 4px 20px rgba(0, 0, 0, 0.06); }
      .profile { display: flex; align-items: center; gap: 14px; }
      .avatar { width: 60px; height: 60px; border-radius: 50%; background: #2563eb; color: #fff; font-size: 24px; flex-shrink: 0; display: flex; justify-content: center; align-items: center; }
      /* min-width: 0 允许文字区收缩，防止长简介撑破卡片 */
      .info { flex: 1; min-width: 0; }
      .info p { margin-top: 4px; color: #6b7280; font-size: 14px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .actions { display: flex; gap: 10px; margin-top: 18px; }
      .actions button { flex: 1; min-height: 44px; border: none; border-radius: 8px; font-size: 15px; cursor: pointer; }
      .actions .primary { background: #2563eb; color: #fff; }
      .actions .ghost { background: #e5e7eb; color: #374151; }
      .tabbar { position: fixed; left: 0; right: 0; bottom: 0; display: flex; background: rgba(255, 255, 255, 0.95); border-top: 1px solid #e5e7eb; }
      .tabbar a { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 56px; text-decoration: none; color: #6b7280; font-size: 12px; gap: 4px; }
      .tabbar a.active { color: #2563eb; font-weight: 600; }
      .tabbar .icon { font-size: 20px; }
    </style>
  </head>
  <body>
    <div class="card">
      <div class="profile">
        <div class="avatar">林</div>
        <div class="info">
          <h2>林小满</h2>
          <p>前端初学者 · 喜欢做漂亮的移动端小产品</p>
        </div>
      </div>
      <div class="actions">
        <button class="primary">关注我</button>
        <button class="ghost">发消息</button>
      </div>
    </div>
    <nav class="tabbar">
      <a href="#" class="active"><span class="icon">⌂</span>首页</a>
      <a href="#"><span class="icon">✎</span>笔记</a>
      <a href="#"><span class="icon">☺</span>我的</a>
    </nav>
  </body>
</html>
```

## Grid 网格布局：二维自适应卡片 {#grid-layout}

Flex 擅长「一行或一列」，Grid（网格）擅长**同时管理行和列**的二维布局，比如商品列表、图片墙、仪表盘卡片。

最实用的一行公式是「自适应响应式栅格」：

```css
.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 20px;
}
```

拆开看这句配置：

- `grid-template-columns`：定义列宽轨道。
- `minmax(240px, 1fr)`：每一列最小不小于 `240px`，最大不超过 `1fr`（`fr` 是 fraction 缩写，代表剩余可用空间的份额）。
- `repeat(auto-fill, ...)`：让浏览器自己算——容器够宽就放 3 列、4 列；窗口收窄到放不下两列 240px 时，自动变成 1 列。你不需要写一堆断点，它在手机和电脑上天然都是合适的列数。
- 延伸区别：`auto-fit` 与 `auto-fill` 很像，区别是当一行没放满时，`auto-fit` 会折叠空白列让已有卡片拉伸铺满，`auto-fill` 则保留空白轨道。普通卡片列表用哪个视觉差别通常不大，`auto-fill` 更直观。

把 `.grid` 套在一个 `div` 上，里面放几张 `<div class="card">`，你就拥有了一个自适应卡片墙。

## H5 移动端适配实战指南 {#h5-mobile}

「H5」页面既要在电脑上看着大气，又要在手机上不横向溢出、按钮好点。下面这套做法是目前行业通用做法。

**1. viewport 与视口宽度**

再次确认 `<head>` 里写了：

```html
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
```

- 不要为了禁止用户缩放而加 `user-scalable=no` 或 `maximum-scale=1`：视力不好的用户需要放大看字，且现代 iOS 会忽略它。
- `viewport-fit=cover` 让页面延伸到全面屏手机的刘海和底部圆角区域，配合后面的 `env()` 安全区属性使用。

**2. 尺寸单位：rem、vw、百分比与 max-width**

- **px**：固定像素。边框 1px、圆角 8px 用 px 最精确。
- **百分比（%）**：相对父元素宽度。`width: 100%` 表示占满父容器内容宽。
- **vw / vh**：相对浏览器可视视口宽度/高度。`1vw` 等于视口宽度的 1%，在 375px 宽的手机上 `10vw` 就是 `37.5px`。它适合做全屏 Banner 或随屏幕微缩的字号，比如 `font-size: clamp(16px, 4vw, 24px)`（最小 16px、中间随视口缩放、最大 24px）。
- **rem**：相对于根元素（`<html>`）的字号，根字号默认 `16px` 时 `1rem = 16px`。`1rem` 设置内边距和间距比 px 更易统一维护。
- **max-width 是最温柔的响应式**：不要写死 `width: 1200px`，而是写 `width: 100%; max-width: 1080px; margin: 0 auto;`。屏幕小于 1080px 时自动占满，大于 1080px 时居中留白。同理图片写 `max-width: 100%` 永远不会撑破屏幕。

**3. 媒体查询 `@media`（移动优先）**

先写手机端样式（窄屏默认样式），再用 `@media (min-width: ...)` 逐步给大屏加规则，这就是「移动优先」：

```css
.hero-title { font-size: 24px; }
.nav-links { display: none; } /* 手机上默认收起导航 */

@media (min-width: 768px) {
  .hero-title { font-size: 40px; }
  .nav-links { display: flex; }
}
```

**4. 触控目标尺寸 ≥ 44px**

手指指尖的接触面积比鼠标指针大得多。苹果人机指南建议可点击区域不小于 `44 × 44px`（WCAG 2.2 的 AA 标准最小值也有 24px，移动端最好直接按 44px 做）。所以手机上的按钮、导航链接不要只包一行 12px 小字，要给它足够的 `min-height: 44px`、`padding` 以及相邻按钮之间至少 `8px` 的 `gap`。

**5. 刘海屏与底部横条安全区**

iPhone 全面屏底部的 Home 指示条（小黑条）会盖住紧贴底部的按钮。用 `env(safe-area-inset-bottom)` 可以拿到这块区域的系统高度：

```css
.bottom-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  padding: 12px 16px calc(12px + env(safe-area-inset-bottom, 0px));
}
```

`env(safe-area-inset-bottom, 0px)` 里的 `0px` 是兜底值：在不支持安全区的浏览器上返回 `0`，不影响原样式。顶部刘海对应 `env(safe-area-inset-top)`。

**6. 杜绝横向滚动条（横向溢出）**

手机网页左右能滑出一截空白，通常是这三个元凶：

- 内容写了 `width: 100vw`：在桌面浏览器里 `100vw` 包含了纵向滚动条的宽度（约 15px），导致多出 15px 横向滚动。普通容器请用 `width: 100%`。
- 图片太宽：全局写 `img { max-width: 100%; height: auto; }`。
- 超长无空格字符串（URL、英文单词）：中文会自动断行，但一长串英文字符不会。给容器加 `overflow-wrap: anywhere;`（或 `overflow-wrap: break-word`）让它在必要时强制折行。排查时也可以在开发者工具 Console 里跑 `document.querySelectorAll('*').forEach(el => { if (el.scrollWidth > document.documentElement.clientWidth) console.log(el) })` 找出超宽元素。

**7. 移动端点击高亮与 300ms 延迟的历史**

- 早期 iOS Safari 为了判断用户「单击」还是「双击放大」，点击链接或按钮后会等约 300ms 才触发 `click`，手感黏滞。自从设置了 `width=device-width` 的 viewport 后，现代移动浏览器已经移除了这 300ms 延迟；在 CSS 里再写一句 `touch-action: manipulation;` 就能明确告诉浏览器「不要双击缩放，立即响应点击」（双指捏合缩放依然保留，不影响无障碍）。
- 手指点按时屏幕出现的半透明灰色矩形叫「点击高亮」，在 iOS 上想自定义它，可以写 `-webkit-tap-highlight-color: rgba(37, 99, 235, 0.12);`，或者设为 `transparent` 后用自己的 `:active` 背景色反馈。

**8. CSS 变量与暗色模式**

CSS 变量（自定义属性）以 `--` 开头，用 `var()` 读取。把颜色集中定义在 `:root`（根元素伪类）里，改主题只需改一处；再配合媒体查询 `prefers-color-scheme: dark` 检测系统是否开启了深色模式，页面就能自动跟随系统切换明暗。

**综合实战：手机电脑都好看的响应式个人主页**

下面这份完整代码约 120 行，融合了本课全部重点：语义化标签、CSS 变量暗色模式、Flex 顶栏、Grid 自适应作品卡片、44px 触控按钮、防溢出、安全区与媒体查询。保存为 `me.html` 双击打开，再用手机模式（F12 后点设备工具栏图标）看看：

```html
<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
    <title>林小满的个人主页</title>
    <style>
      :root {
        --bg: #f8fafc;
        --surface: #ffffff;
        --text: #0f172a;
        --muted: #64748b;
        --primary: #2563eb;
        --border: #e2e8f0;
      }
      @media (prefers-color-scheme: dark) {
        :root {
          --bg: #0f172a;
          --surface: #1e293b;
          --text: #f1f5f9;
          --muted: #94a3b8;
          --primary: #60a5fa;
          --border: #334155;
        }
      }
      *, *::before, *::after { box-sizing: border-box; }
      body {
        margin: 0;
        font-family: system-ui, -apple-system, sans-serif;
        background: var(--bg);
        color: var(--text);
        line-height: 1.6;
        overflow-wrap: anywhere;
      }
      img { max-width: 100%; height: auto; }
      .container { width: 100%; max-width: 1040px; margin: 0 auto; padding: 0 20px; }

      .site-header {
        position: sticky;
        top: 0;
        z-index: 10;
        background: var(--surface);
        border-bottom: 1px solid var(--border);
      }
      .nav { display: flex; justify-content: space-between; align-items: center; min-height: 60px; }
      .logo { font-weight: 800; font-size: 18px; color: var(--text); text-decoration: none; }
      .nav-links { display: flex; gap: 8px; list-style: none; margin: 0; padding: 0; }
      .nav-links a { display: flex; align-items: center; min-height: 44px; padding: 0 14px; color: var(--muted); text-decoration: none; border-radius: 8px; }
      .nav-links a:hover { color: var(--primary); background: var(--bg); }

      .hero { padding: 48px 0 32px; text-align: center; }
      .hero h1 { font-size: 28px; margin: 0 0 12px; }
      .hero p { color: var(--muted); margin: 0 auto 24px; max-width: 560px; }
      .btn { display: inline-flex; justify-content: center; align-items: center; min-height: 44px; padding: 0 24px; border-radius: 10px; background: var(--primary); color: #fff; text-decoration: none; font-weight: 600; touch-action: manipulation; -webkit-tap-highlight-color: rgba(37, 99, 235, 0.2); }

      .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 20px; padding-bottom: 32px; }
      .card { background: var(--surface); border: 1px solid var(--border); border-radius: 14px; padding: 20px; }
      .card h3 { margin: 0 0 8px; font-size: 18px; }
      .card p { margin: 0 0 12px; color: var(--muted); font-size: 14px; }
      .tag { display: inline-block; font-size: 12px; color: var(--primary); background: var(--bg); padding: 2px 10px; border-radius: 999px; }

      .site-footer { border-top: 1px solid var(--border); background: var(--surface); color: var(--muted); text-align: center; font-size: 14px; padding: 20px 20px calc(20px + env(safe-area-inset-bottom, 0px)); }
      @media (min-width: 768px) {
        .hero { padding: 72px 0 48px; }
        .hero h1 { font-size: 44px; }
      }
    </style>
  </head>
  <body>
    <header class="site-header">
      <nav class="container nav" aria-label="主导航">
        <a class="logo" href="#">林小满</a>
        <ul class="nav-links">
          <li><a href="#works">作品</a></li>
          <li><a href="#contact">联系</a></li>
        </ul>
      </nav>
    </header>

    <main class="container">
      <section class="hero">
        <h1>用代码搭出有温度的界面</h1>
        <p>你好，我是林小满。正在自学 HTML、CSS 与 JavaScript，喜欢研究手机端交互与响应式布局。</p>
        <a class="btn" href="#works">看看我的作品</a>
      </section>

      <section id="works" class="grid" aria-label="作品集">
        <article class="card">
          <h3>天气小卡片</h3><p>用 Flex 与 Grid 排版的作品，支持深色模式。</p><span class="tag">CSS 入门</span>
        </article>
        <article class="card">
          <h3>记账清单 H5</h3><p>适配手机安全区与触控尺寸，单手也能记账。</p><span class="tag">H5 适配</span>
        </article>
        <article class="card">
          <h3>读书笔记站</h3><p>语义化 HTML，电脑、平板、手机三端自适应。</p><span class="tag">响应式</span>
        </article>
      </section>
    </main>

    <footer id="contact" class="site-footer">
      © 2026 林小满 · 邮箱 hi@example.com
    </footer>
  </body>
</html>
```

## 动手练习 {#practice}

1. **个人名片改版**：把「Flex 名片与导航」例子中的名片改为上下结构（头像在上、文字居中、两个按钮并排），手机宽度小于 360px 时两个按钮各占一行全宽显示。
   <details><summary>提示思路</summary>

   把 `.profile` 的 `flex-direction` 改为 `column`，加 `text-align: center`；外层用一个媒体查询 `@media (max-width: 360px)` 把 `.actions` 设为 `flex-direction: column`，里面的 `button` 宽度就会自然撑满。

   </details>
2. **斑马纹表格**：做一个 5 行 4 列的课程表（表头用 `<thead>`），用选择器让偶数行背景变浅灰色，鼠标悬停某一行时整行高亮，且表格外层在手机上宽度不够时可以左右滑动而不撑破页面。
   <details><summary>提示思路</summary>

   给 `<table>` 外面包一个 `<div style="overflow-x: auto">`，表格设 `min-width: 560px`；斑马纹用 `tbody tr:nth-child(even)`，悬停用 `tbody tr:hover`。

   </details>
3. **文章排版页**：用 `<article>`、`<section>` 和列表写一个「我的周末计划」页面，正文段落行高设为 `1.8`，链接点击前是蓝色、访问后是紫色（伪类 `:visited`）。
   <details><summary>提示思路</summary>

   链接颜色规则写成 `a:link { color: #2563eb; }` 和 `a:visited { color: #7c3aed; }`。注意 `:visited` 出于隐私限制只能改颜色等少数字段。

   </details>
4. **悬浮客服按钮与吸顶提示**：基于个人主页例子，加一个滚动时始终停在右上角的「回到顶部」悬浮圆钮（圆形 48×48px，不挡正文），再让作品区上方的标题栏吸顶显示。
   <details><summary>提示思路</summary>

   回到顶部用 `position: fixed; right: 16px; bottom: calc(20px + env(safe-area-inset-bottom, 0px))`（放右下角更顺手，避开右下角滚动条）；吸顶标题用 `position: sticky; top: 60px; z-index: 9`（避开高度 60px 的顶栏）。

   </details>

学到这里，你已经能用 HTML 搭结构、用 CSS 让网页在手机和电脑上漂亮了。下一课我们开始给网页注入「灵魂」——让按钮能点击、表单能处理、列表能动态增删：[第 2 课：JavaScript 语言与 DOM 交互](/frontend/js-dom-start)。
