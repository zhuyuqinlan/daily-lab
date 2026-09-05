# React 基础

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

React 的心智模型是"UI = f(state)"：状态是唯一事实源，视图是状态的纯函数投影。本任务用 Vite 搭建 React 18 + TS 项目，建立该模型并与 Vue 的响应式心智对比。

## 目标
完成本任务后，你将能够：
- 搭建 Vite React-TS 项目并理解入口结构
- 建立"UI=f(state)"心智模型（setState→重渲染）
- 使用 useState 基础（批量更新/函数式更新）
- 对比 React 与 Vue 响应式哲学的差异

## 功能需求
1. **项目搭建（react-recipes/）**
   - Vite 模板结构解读（入口/StrictMode/根渲染）；DevTools（React Developer Tools）安装
2. **重渲染实验（labs/render-lab）**
   - setState 触发函数组件整体重执行的验证（console 计数）；批量更新实验（同一事件内多次 setState 只渲染一次）
   - 函数式更新 `setCount(c => c+1)` 与直接值的差异（连续更新场景——两连击实验）
3. **菜谱列表页（RecipeList.tsx）**
   - 搜索词 state、列表渲染（map+key——复用 08-08 key 认知）、受控输入
4. **哲学对比（react-vs-vue.md）**
   - "拉模型（重渲染+diff）vs 推模型（依赖追踪细粒度更新）"的对比笔记；可变 vs 不可变状态的差异
5. **StrictMode 双调用**
   - StrictMode 下 effect/渲染双跑的现象记录与"为什么"（暴露副作用）

## 输入
- 菜谱数据

## 输出
- React 项目骨架、列表页、对比笔记

## 约束
1. 全程 TS（复用 04 类型库）；函数组件+Hooks（禁 class，说明为什么）
2. 不可变更新纪律（禁 push 直接改 state 数组——实验证明为何：引用不变不触发更新）
3. 实验以 console 计数为证据

## 性能要求
- 无特殊性能要求

## 异常情况
- 直接修改 state 数组（push）不触发更新的复现
- StrictMode 双执行对副作用的影响（生产消失）
- setState 后立即读 state 的旧值问题（快照语义）

## 验收标准
1. 项目结构解读清晰
2. 重渲染/批量更新实验证据齐全
3. 函数式更新的必要性实验通过
4. 列表页功能正常（key 正确）
5. 哲学对比笔记有深度（两模型对比）

## 测试要求
1. 渲染计数记录
2. 批量更新实验
3. 不可变更新对照

## 交付要求
1. react-recipes/ 工程
2. `react-vs-vue.md`
3. 实验代码

## 提示
- React 的第一性原理："UI 是状态的函数"——你不操作 DOM，你只是重新计算 UI，diff 交给 React
- setState 不是"改值"是"预约重渲染"：同一轮里改三次也只渲染一次（批量），读到的还是旧快照——函数式更新救你于连续更新
- 不可变更新不是洁癖：React 靠引用比较决定要不要 diff——原地 push 改了内容但引用没变，React 就"看不见"
- StrictMode 的双跑是故意的：把"不纯的渲染/漏清理的副作用"当场暴露——开发期的噪音是生产期的保险
