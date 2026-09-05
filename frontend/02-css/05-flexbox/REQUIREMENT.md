# Flexbox

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

Flexbox 是一维布局的正解：一行或一列的元素分配空间与对齐。容器两概念（主轴/交叉轴）、六个常用属性（justify/align/gap/flex/wrap）覆盖 80% 的日常布局。本任务用它重构菜谱站布局。

## 目标
完成本任务后，你将能够：
- 熟练使用容器属性（justify-content/align-items/flex-wrap/gap）
- 熟练使用项目属性（flex-grow/shrink/basis、align-self）
- 区分主轴与交叉轴（含 flex-direction 变化时的轴变化）
- 用 Flexbox 完成导航/卡片列表/居中三大经典布局

## 功能需求
1. **轴概念实验（flex-axis.html）**
   - row/column 下 justify/align 的作用轴对比演示（同一组属性两种方向的结果截图）
   - flex-direction: row-reverse 对主轴起点的影响
2. **经典布局实现**
   - 导航栏：左 logo 右菜单（space-between）；完美居中（justify+align center）
   - 卡片列表：flex-wrap + gap 的自适应多列（flex-basis + grow 的响应式卡片）
3. **flex 属性深入（flex-grow-lab.html）**
   - flex: 1 vs flex: auto vs flex: none 的行为差异实验（内容长短不同时的分配）
   - flex-shrink 的收缩次序实验（不同 basis 项目的收缩比例）
4. **菜谱站重构**
   - 导航栏/卡片列表/详情页图片与文字并排（图片固定宽文字自适应）三处用 Flexbox 重构
5. **对齐细节（css-lab.md）**
   - align-items 四值对比；align-self 局部覆盖；等高卡片（stretch 默认）的实现

## 输入
- 菜谱站页面

## 输出
- 重构页面、实验页面、记录

## 约束
1. 一维场景用 flex（多维留给 grid，纪律声明）
2. gap 优先于 margin 实现间隔（现代写法）
3. 每个布局标注容器/项目的角色（教学注释）

## 性能要求
- 无特殊性能要求

## 异常情况
- min-width:auto 导致 flex 子项不收缩（长单词溢出）的经典 bug 复现与修复
- gap 与 margin 混用的间距翻倍问题
- direction 变化后 align/justify "反直觉"的现象解释

## 验收标准
1. 轴概念实验截图与解释正确
2. 三大经典布局全部实现
3. flex 三值差异与 shrink 实验结论清晰
4. 菜谱站三处重构生效
5. min-width 陷阱复现并修复

## 测试要求
1. 布局截图（桌面+窄屏）
2. flex 值差异实验记录
3. 陷阱复现与修复对照

## 交付要求
1. `flex-axis.html`、`flex-grow-lab.html`、重构后页面
2. `css-lab.md`
3. 截图记录

## 提示
- 记住两根轴：主轴由 flex-direction 决定，justify 管主轴、align 管交叉轴——方向一变全部反转
- flex: 1 的真身是 flex: 1 1 0：basis 归零才是"等分"；flex: auto 是 basis auto（内容优先）
- 长内容撑破 flex 的元凶是 min-width: auto：给子项 min-width: 0 是年度高频修复
- gap 写在容器上：比子项 margin 干净一个数量级，旧代码里的 margin-right 现在都可以退休
