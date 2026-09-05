# Pinia

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

Pinia 是 Vue 官方现代状态库：去 mutation、天然 TS、组合式 store、模块即文件。它把 Vuex 的仪式感削减为"直觉 API"——Vue3 项目的事实标准。

## 目标
完成本任务后，你将能够：
- 用 defineStore（选项式/组合式两种写法）建 store
- 实现 state/getter/action 全类型化
- 掌握 storeToRefs 与响应式解包规则
- 完成从 Vuex 的迁移（复用 04 的映射表）

## 功能需求
1. **Store 实现（stores/）**
   - recipes/user 两个 store：组合式写法（setup store）为主，选项式对照一例
   - getter（filteredRecipes 复用 10-06 逻辑）/action（请求+本地变更）
2. **storeToRefs 实验（pinia-lab.md）**
   - 直接解构 store 丢失响应式复现→storeToRefs 修复；state 与 getter（action）的解包差异
3. **持久化**
   - pinia-plugin-persistedstate 或手写插件（复用 04-04 的 Vuex 版对照）
4. **迁移执行**
   - 按 04 映射表把 Vuex store 迁到 Pinia：删除 mutation、直改 action——迁移 diff 与回归测试
5. **DevTools 与调试**
   - Pinia devtools 的状态/时间旅行；$patch 批量变更的实验

## 输入
- 04 的 Vuex store

## 输出
- Pinia store、迁移 diff、实验记录

## 约束
1. 组合式 store 为主；state 用 ref、getter 用 computed、action 普通函数——形态纪律
2. 解构纪律（storeToRefs）实验证明后执行
3. 迁移后功能回归全过（测试清单）

## 性能要求
- 无特殊性能要求

## 异常情况
- 直接解构丢响应式的复现（与 10-01 同源）
- 组合式 store 内 useOtherStore 的循环依赖
- $patch 对象与函数两种形态的合并语义差异

## 验收标准
1. 双写法 store 完成且类型安全
2. storeToRefs 实验与纪律落地
3. 持久化生效（刷新保持）
4. 迁移完成回归全过
5. devtools 调试流程记录

## 测试要求
1. 解构实验记录
2. 迁移回归清单
3. $patch 实验记录

## 交付要求
1. stores/ Pinia 版
2. `pinia-lab.md`
3. 迁移 diff

## 提示
- Pinia 删掉 mutation 的深意："直接改 state 也可以，只要通过 store 实例"——它把 Vuex 的仪式换成了 devtools 的自动追踪
- storeToRefs 是解构的正解：直接解构 store 会把响应式连接拧断——和 10-01 的 reactive 解构是同一个坑
- 组合式 store 的最大红利："store 里能用任何 composables"——useRecipes 里调 useFavorites 天经地义
- 迁移的映射口诀：mutation+action → action、getter → computed、payload 不变——80% 是机械翻译
