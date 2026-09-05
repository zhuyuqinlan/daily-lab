# 自定义 Hook

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

自定义 Hook 是 React 的逻辑复用正解：以 use 开头的函数，内部组合内置 Hook，返回数据与方法。它把 06~08 的 Effect/Context/Reducer 组装成可复用的"逻辑积木"。

## 目标
完成本任务后，你将能够：
- 提炼并实现三个生产级自定义 Hook
- 遵守 Hook 规则（顶层调用/命名）与设计约定
- 组合 Hook（hook 内用 hook）
- 测试自定义 Hook（renderHook）

## 功能需求
1. **useRecipes（数据 Hook）**
   - 封装：请求+加载/错误态+竞态清理（复用 06）+参数变化自动重取——三态完整
2. **useLocalStorage（存储 Hook）**
   - 泛型化（复用 04-03）：类型安全读写+跨标签同步（storage 事件）+异常降级（复用 05-07）
3. **useDebounce/useMediaQuery**
   - useDebounce（值防抖——复用 04/07）；useMediaQuery（matchMedia 订阅+清理——暗色主题联动复用）
4. **规则与设计（custom-hook-notes.md）**
   - Hook 规则的本质（调用顺序依赖）复现（条件调用 Hook 的报错）；返回值设计（数组 vs 对象——取舍记录）
5. **测试**
   - renderHook+act：三 Hook 的单测（竞态/持久化/防抖 fake timers）

## 输入
- 菜谱站 Effect/Context/Reducer 成果

## 输出
- 三 Hook、测试、笔记

## 约束
1. Hook 全部 use 前缀+顶层调用纪律（条件调用实验验证）
2. 数据 Hook 的竞态清理必做（复用 06 方案）
3. 每个 Hook 独立可测（不依赖具体业务组件）

## 性能要求
- useRecipes 竞态：快速切换零旧响应落地（证据）
- useDebounce 的 N 次输入一次生效（计数）

## 异常情况
- 条件调用 Hook 的规则报错复现
- Hook 内 effect 依赖对象的引用稳定性问题
- 泛型 Hook 的类型推断边界

## 验收标准
1. 三 Hook 功能完整且类型安全
2. 竞态/清理/降级全合规（复用前序方案）
3. 规则本质实验（条件调用报错）清楚
4. renderHook 测试全绿
5. 返回值设计取舍记录

## 测试要求
1. renderHook 用例（三 Hook）
2. 竞态断言
3. 规则报错复现

## 交付要求
1. hooks/ 目录 + 测试
2. `custom-hook-notes.md`
3. 菜谱站接入 diff

## 提示
- 自定义 Hook 是 React 的"逻辑乐高"：useRecipes 组合了 useDebounce+请求+竞态清理——组合式复用的威力在 Vue（composables）与 React（Hooks）间完全同构
- Hook 规则的本质是"顺序即身份"：React 靠调用顺序对应状态槽位——条件调用会让槽位错乱，所以是铁律
- 返回数组（useState 风格）自由命名、返回对象（useReducer 风格）自解释——两个以上返回值时对象更稳
- 测 Hook 用 renderHook：它给 Hook 一个"临时宿主组件"——逻辑复用物也能像组件一样被测试
