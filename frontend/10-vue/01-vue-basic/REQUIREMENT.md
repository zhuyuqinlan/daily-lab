# Vue 基础

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

Vue 3 的响应式系统让"数据变→视图自动更新"：ref/reactive 声明响应式数据，组合式函数组织逻辑。本任务用 Vite 搭建菜谱站 Vue 版，掌握响应式核心。

## 目标
完成本任务后，你将能够：
- 用 Vite 创建 Vue 3 + TS 项目并理解其结构
- 使用 ref/reactive 及其规则（.value/解构丢失/何时用哪个）
- 实现事件绑定与双向绑定
- 理解响应式背后的 Proxy 机制（概念级）

## 功能需求
1. **项目搭建（vue-recipes/）**
   - Vite + Vue3 + TS；目录结构（components/views/composables）说明；DevTools 安装与使用
2. **响应式实验（labs/reactivity）**
   - ref vs reactive：基本类型必须 ref、对象两种均可的选择；reactive 解构丢失响应式的复现与修复（toRefs）
   - ref 的 .value 语义（模板中自动解包 vs JS 中必须 .value）实验
3. **菜谱列表页（views/RecipeList.vue）**
   - script setup：菜谱数据 ref、搜索词 ref、computed 过滤（预告）、@input 事件、v-model 搜索框
4. **机制笔记（reactivity-notes.md）**
   - Proxy 响应式原理概念图（track/trigger）与 Vue2 defineProperty 的差异；为什么解构会断开

## 输入
- 菜谱数据（复用前序 JSON）

## 输出
- Vue 项目骨架、列表页、实验与笔记

## 约束
1. 全程 `<script setup lang="ts">` + TS 类型（复用 04 类型库）
2. reactive 仅用于"组合对象"（表单/配置），列表数据用 ref——纪律声明
3. 实验结论以代码+控制台证据为准

## 性能要求
- 无特殊性能要求

## 异常情况
- 解构 reactive 丢失响应式的"UI 不更新"复现
- 模板自动解包与 JS 中 .value 的混淆案例
- ref 包 ref 的解包行为记录

## 验收标准
1. 项目结构清晰且 DevTools 可用
2. ref/reactive 实验证据齐全
3. 列表页搜索过滤正常
4. v-model 与事件绑定正确
5. 机制笔记图解准确

## 测试要求
1. 解构丢失复现记录
2. 列表页功能走查
3. DevTools 面板截图

## 交付要求
1. vue-recipes/ 工程
2. `reactivity-notes.md`
3. 实验代码

## 提示
- ref/reactive 选择的心法："基本类型必须 ref，组合状态看心情，团队统一最重要"——但解构 reactive 会断，这是硬规则
- .value 的纪律：JS 里忘 .value 是 Vue3 第一大坑——TS 会提示，别嫌烦
- Proxy 响应式的优雅：不用重写数组方法、新增属性自动响应——Vue2 的十几条限制一夜清零
- DevTools 是 Vue 的 X 光：组件树/状态/时间旅行——第一天就装上
