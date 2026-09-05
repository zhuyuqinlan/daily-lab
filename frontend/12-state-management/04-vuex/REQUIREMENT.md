# Vuex

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

Vuex 是 Vue 的经典状态库：单源 store、state/getter/mutation/action 四件套、严格单向流。虽被 Pinia 取代，但读懂 Vuex 是维护存量 Vue2/3 项目的必修课——它的"显式 mutation"是理解 Redux 的好过渡。

## 目标
完成本任务后，你将能够：
- 搭建 Vuex4 模块化 store（state/getter/mutation/action）
- 遵守单向流纪律（组件只 dispatch，不改 state）
- 实现模块化与命名空间
- 评估 Vuex 与 Pinia 的迁移点

## 功能需求
1. **store 设计（stores/）**
   - 根 store（主题）+ recipes 模块（列表/收藏）+ user 模块——模块划分依据文档
   - getter：filteredRecipes/favoriteCount；mutation：同步变更全枚举；action：异步请求+commit
2. **单向流纪律实验（vuex-lab.md）**
   - 严格模式开启：组件直改 state 的报错复现（不通过 mutation）
   - mutation 只做同步的原则违反案例（mutation 里发请求）与纠正
3. **模块化与命名空间**
   - namespaced 模块的 mapState/mapActions 使用；跨模块调用（rootState/registerModule 概念）
4. **插件初探**
   - 持久化插件（localStorage 同步收藏——手写简化版）
5. **迁移评估（vuex-to-pinia.md）**
   - mutation 的冗余/Pinia 的对应（state/getter/action 直改）——迁移映射表

## 输入
- 菜谱站 Vue 版与 01 状态清单

## 输出
- Vuex store、实验与迁移评估

## 约束
1. 严格模式开启；组件禁直改 state（报错实验证明）
2. mutation 全同步、全枚举（字符串常量或类型）
3. 异步全部进 action（commit 收口）

## 性能要求
- 无特殊性能要求

## 异常情况
- 直改 state 的严格模式报错复现
- mutation 异步导致的 devtools 时序混乱记录
- 命名空间遗漏导致的 dispatch 找不到

## 验收标准
1. 模块化 store 结构清晰（划分依据文档）
2. 单向流纪律实验通过（报错复现）
3. getter/action 覆盖状态清单
4. 持久化插件可用
5. 迁移映射表完整

## 测试要求
1. 严格模式报错记录
2. devtools 时序截图
3. 持久化验证

## 交付要求
1. stores/ 目录
2. `vuex-lab.md`、`vuex-to-pinia.md`
3. 插件代码

## 提示
- Vuex 的灵魂是"显式 mutation"：所有变更必须走 mutation——啰嗦但可追溯（devtools 时间旅行全靠它）
- 严格模式的报错是最好的纪律老师：直改 state 当场炸——生产关掉它（性能），开发必须开
- mutation 同步原则的原因：异步会让"变更记录"失序，devtools 回放就废了——异步住 action
- 学 Vuex 的收益是"读懂存量"：新项目用 Pinia，但存量 Vue2 项目的 Vuex 会陪你很久
