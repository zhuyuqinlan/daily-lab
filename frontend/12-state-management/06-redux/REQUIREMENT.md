# Redux

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

Redux 是"单向数据流+不可变"的极端范式：单源 store、dispatch action、纯 reducer、不可变更新。样板代码多但心智极稳。本任务用 Redux Toolkit（现代形态）理解其内核，并与手写 reducer（11-08）打通。

## 目标
完成本任务后，你将能够：
- 用 RTK（createSlice/configureStore）实现状态管理
- 理解 reducer 纯度与不可变（Immer 内置）
- 实现 selector 与性能优化（memoized selector）
- 用 Redux DevTools 时间旅行

## 功能需求
1. **Slice 实现（store/）**
   - recipesSlice/favoritesSlice：createSlice+Immer 可变写法（与手写不可变的产物对照）
   - store 配置（configureStore+中间件默认集）
2. **选择器与优化（redux-lab.md）**
   - createSelector（reselect）记忆化 selector：输入不变不重算（缓存计数证据）
   - 组件订阅粒度：selector 返回新对象导致的过度重渲染复现与修复（shallow equal）
3. **异步流**
   - createAsyncThunk：请求/成功/失败三态 action 的处理与状态建模
4. **时间旅行**
   - Redux DevTools：action 历史回放/状态跳转——调试价值演示（与 Vuex 04 对照）
5. **打通手写（redux-notes.md）**
   - 与 11-08 手写 reducer 的关系：RTK=手写内核+样板消除——血缘图

## 输入
- 菜谱站 React 版

## 输出
- RTK store、实验记录

## 约束
1. reducer 纯度纪律（RTK 的 Immer 是"写法可变逻辑纯"——辨析记录）
2. selector 记忆化必须落地（缓存计数）
3. 异步三态建模完整（loading/error/data）

## 性能要求
- selector 缓存命中：输入不变零重算（计数证据）
- 订阅粒度优化后无关组件零重渲染

## 异常情况
- selector 返回新对象的过度渲染复现（filter 每次新数组）
- Immer 写法在 slice 外的混用错误
- thunk 内 dispatch 其他 action 的时序问题

## 验收标准
1. 双 slice+thunk 全功能
2. selector 记忆化数据完整
3. 订阅粒度优化实验通过
4. 时间旅行演示可用
5. 与手写 reducer 的血缘笔记清晰

## 测试要求
1. 缓存计数记录
2. 重渲染对照
3. 时间旅行截图

## 交付要求
1. store/ RTK 版
2. `redux-lab.md`、`redux-notes.md`
3. 证据存档

## 提示
- RTK 的 Immer 打破认知："写法可变、逻辑纯、产物不可变"——手写 11-08 的痛苦它全包了
- selector 的记忆化是 Redux 性能的命门：createSelector 记住输入——filter 每次返回新数组是新引用，必须 memo 化
- 时间旅行是 Redux 的独特价值：action 流回放=bug 复现器——这也是"为什么 action 要可序列化"
- 三态建模（idle/loading/success/error）是异步状态的完整形态：漏了 idle 和 error 的实现迟早返工
