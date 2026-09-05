# Reducer

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

useReducer 把"状态更新逻辑"集中为纯函数：action 进、新 state 出。当状态关系复杂（多字段联动/多入口修改）时，它比多个 useState 更可测、更可追溯——也是 Redux 思想的内置版。

## 目标
完成本任务后，你将能够：
- 设计 action 类型与 reducer 纯函数
- 用判别联合类型化 action（复用 04-03）
- 组合 useReducer+Context 替代"多 useState 散乱"
- 测试 reducer（纯函数易测——复用 08-09 思想）

## 功能需求
1. **reducer 设计（reducers/favorites.ts）**
   - action 判别联合：{type:'add',recipe}|{type:'remove',id}|{type:'clear'}；状态迁移纯函数
   - 与多 useState 版的对照：收藏+筛选+加载态三状态联动的散乱 vs 集中
2. **useReducer+Context**
   - 复用 07 的拆分策略：StateContext 与 DispatchContext 分离
   - reducer 的位置（组件内 vs 模块导出——可测性对比）
3. **reducer 测试**
   - 纯函数测试：各 action→状态断言（复用 08-09 体系）——不需要渲染的测试
4. **immer 实验（可选加分）**
   - useImmerReducer：可变写法的糖与不可变底层的对照
5. **笔记（reducer-notes.md）**
   - useState→useReducer 的切换信号（三类信号）；与 Redux 的关系（概念血缘）

## 输入
- 菜谱站收藏/筛选逻辑

## 输出
- reducer 体系、测试、笔记

## 约束
1. reducer 必须纯（禁请求/随机/Date.now——测试性纪律）
2. action 全判别联合（禁 type: string 宽类型）
3. 测试不依赖渲染（纯函数断言）

## 性能要求
- 无特殊性能要求

## 异常情况
- reducer 里的副作用（请求）违反案例
- 相邻 action 的状态依赖错误（不可变失误复现）
- dispatch 的批量合并问题（多次 dispatch 的批处理语义）

## 验收标准
1. action 判别联合与纯 reducer 完整
2. useReducer+Context 双分离落地
3. 纯函数测试全绿（零渲染）
4. immer 对照（若做）有结论
5. 切换信号笔记清晰

## 测试要求
1. 各 action 断言矩阵
2. 纯度验证（重复调用同结果）
3. Context 分离的重渲染对照

## 交付要求
1. reducers/ + Context 集成
2. `reducer-notes.md`
3. 测试文件

## 提示
- useReducer 的切换信号："同一个事件要改三个状态""状态修改入口超过三个""更新逻辑需要测试"——中两条就上 reducer
- reducer 的纯度是它的超能力：不渲染就能测试、重放 action 就能复现问题——时间旅行调试的地基
- 判别联合的 action 是"类型安全的命令模式"：漏处理一个分支编译器（穷尽检查）就报错
- useReducer+双 Context 就是"微型 Redux"：理解了它，Redux/RTK 只剩工具链的差异
