---
title: 前端开发自学文档树
updated: '2026-12-30'
description: 从 HTML/CSS 与手机 H5 适配、原生 JavaScript 与 DOM、Vue 3 组件化零基础开始，逐步深入 TypeScript、构建工程化、网络性能与浏览器底层原理。
---

# 前端开发自学文档树 {#frontend-doc-tree}

前端最容易掉进的坑是「收藏了一堆框架源码解析，却连一个表单校验、跨域请求、手机端布局都写不利索」。

这个模块的文档树按**真实写网页的顺序**来排：先让浏览器把页面画出来并适配手机屏幕 → 再用原生 JS 让页面能响应点击和数据变化 → 然后用 Vue 3 把页面组件化 → 最后补齐 TypeScript 类型安全、工程化构建、网络性能与底层原理。

## 零基础怎么读？ {#how-to-read}

- **完全没写过网页**：严格按第 1 课 → 第 2 课 → 第 3 课顺序来，这三篇里的代码都可以直接保存成 `.html` 双击运行（第 3 课使用 Vite 工程），每一步都能看到网页变化。
- **会一点 jQuery 或只写过服务端模板**：快速浏览第 1 课的 Flex 布局和 H5 适配章节，把重点放在第 2 课的 Promise/异步与第 3 课的 Vue 组件化。
- **已经在写 Vue 业务代码**：从第 4 阶段的 TypeScript、构建工程化、浏览器渲染与安全补深度。

## 自学文档树总览 {#doc-tree}

- **阶段 1：网页结构与样式（含 H5 移动端适配）**
  - [第 1 课：HTML 与 CSS 网页搭建](/frontend/html-css-start)（HTML5 页面骨架与语义标签、表单、CSS 选择器与优先级、盒模型、Flex/Grid 布局、响应式与移动端 H5 适配完整实战）
- **阶段 2：JavaScript 语言、DOM 与浏览器**
  - [第 2 课：JavaScript 语言与 DOM 交互](/frontend/js-dom-start)（变量类型、数组方法、DOM 增删改查、事件冒泡与事件委托、表单校验、原生待办清单完整实战）
  - [JS 语言原理、TypeScript 基础与浏览器机制](/frontend/core-browser)（闭包、`this` 五种绑定、原型链、Promise 与 async/await、Event Loop、浏览器存储与 XSS/CSRF 基础）
- **阶段 3：Vue 3 组件化与工程化全家桶**
  - [第 3 课：Vue 3 组件化入门与实战](/frontend/vue-start)（Vite 创建项目、模板指令与响应式、computed/watch、props/emits、生命周期与第三方库集成、待办清单组件化重构）
  - [Vue 3 全家桶、Vite 与 Cesium 集成](/frontend/vue-engineering)（Proxy 响应式原理、Vue Router 路由守卫、Pinia 状态管理、Vite 分包与 Vue 中封装 Cesium 防坑）
  - [Vue 3 底层原理、编译优化与新特性](/frontend/vue-advanced)（编译三阶段、patchFlag 与 Block Tree、LIS Diff、手写 mini 响应式、Vue 3.5/3.6 新特性与 Vapor Mode）
- **阶段 4：TypeScript、构建工程化、网络与底层深挖**
  - [TypeScript 类型体操与工程级类型安全](/frontend/ts-engineering)（结构化类型、协变逆变、infer 递归条件类型、工具类型源码手写、API 泛型封装与 tsconfig 严格选项）
  - [前端工程化、构建工具链与微前端](/frontend/engineering-build)（pnpm 硬链接寻址与幽灵依赖、AST 与构建器演进、Tree Shaking、Vite 8 Rolldown、模块联邦与 Tailwind）
  - [网络请求、WebSocket 与前端性能优化](/frontend/network-perf)（Axios 拦截器与 Token 无感刷新、请求取消与竞态、SSE 流式对话、首屏指标与长列表优化、Web Worker）
  - [浏览器渲染深水区、安全与 SSR](/frontend/browser-sec-ssr)（合成层与 GPU 内存、V8 分代 GC 与内存泄漏排查、CSP/Trusted Types、CSR/SSG/SSR/ISR 选型与 Nuxt 4）

## 四阶段能力验收表 {#checkpoints}

| 阶段 | 学完你应该能独立做到（不看教程手写） | 推荐练手项目 |
| --- | --- | --- |
| 阶段 1 | 手写一个手机端无横向滚动条、按钮大小合适的响应式个人主页 | 个人名片 + 作品卡片列表页 |
| 阶段 2 | 用原生 JS 操作 DOM 完成列表增删筛选、处理表单提交并用 `fetch` 请求后端 JSON 接口 | 原生 JS 天气预报查询页 |
| 阶段 3 | 用 Vue 3 `<script setup>` 拆分组件、父子通信、封装 composable 管理异步状态与路由 | Vue 3 TodoList（含组件拆分与自定义 Hooks） |
| 阶段 4 | 为接口定义严格 TS 泛型返回类型、封装 Axios Token 刷新队列、用 Vite 分包优化首屏、排查一次页面卡顿 | 完整的 Vue 3 + TS 后台管理系统模块 |

## 学完之后：自测检验（可选） {#self-check}

读完对应阶段后，可以用下面的题目检验自己能否把原理讲清楚：

- 入门检验：[前端核心与 Vue 基础](/interview/frontend-ai/frontend) · [JS/安全/工程化补强](/interview/frontend-ai/frontend-interview-plus)
- 进阶检验：[TS 与工程化进阶](/interview/frontend-ai/frontend-ts-engineering-plus) · [浏览器、内存与 Vue 深水区](/interview/frontend-ai/frontend-browser-vue-plus)
