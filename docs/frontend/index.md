---
title: 前端开发模块总览
updated: '2026-12-29'
description: 前端模块的求职定位：以 Vue 3 工程与联调协同为主，按需补齐 TS、浏览器与性能八股。
---

# 前端开发模块总览

你的求职主线是 **Java 后端** 与 **GIS / Cesium 三维开发**，前端不是当前最需要重投入的第三座大山——但作为有 1 年全栈经验的工程师，前端是你工作的日常，面试 GIS 或全栈方向时也一定会问到 Vue 和 JS。

**策略定位**：「**后端岗：够用能联调 + 高频八股；GIS/Cesium 岗：Vue 工程能力 + 地图组件集成能力扎实**」。



## 本模块笔记

<InfoGrid :items="[
  { title: 'HTML/CSS/JS、TS 与浏览器原理', desc: '盒子模型与 Flex 居中、闭包与 this 指向、原型与异步 Promise、TS 常用泛型与工具类型、浏览器渲染流水线与 Event Loop、跨域与安全', link: '/frontend/core-browser', tag: '基础原理速补' },
  { title: 'Vue 3 全家桶与 Vite 工程化', desc: 'Vue3 响应式 Proxy 原理、ref 与 reactive 区别、computed/watch 取舍、组件通信、Router 守卫与缓存、Pinia、Vite 打包优化、Cesium 组件封装要点', link: '/frontend/vue-engineering', tag: '工作主力栈 P1' },
  { title: '网络请求、WebSocket 与性能优化', desc: 'Axios 封装与拦截器、Token 无感刷新、HTTP 与 WebSocket/SSE 实时通信选型、前端首屏与长列表/三维地图性能优化指标', link: '/frontend/network-perf', tag: '工程实战与八股' },
  { title: '前端面试八股（带解析）', desc: 'JS 事件循环与 this、Vue3 响应式与 diff、Router 与 Pinia、工程化与性能优化高频题，含代码示例', link: '/interview/frontend-ai/frontend', tag: '面试自测' }
]" />

## 前端知识如何与求职主线配合

原有的 `frontend/` 纯目标骨架目录（含大量已被标为「跳过」且只有几行学习目标的章节）已清理，不再作为独立目录占用精力。前端知识集中在本模块的三篇专题笔记和题库中，按需查阅即可：

- **必补的通用基础**：HTML/CSS 布局、JS 闭包/this/Promise/Event Loop、跨域与浏览器缓存（已在[核心与浏览器原理](/frontend/core-browser)中浓缩），以及 [WebSocket 与前端性能指标](/frontend/network-perf)。
- **Vue 3 主力栈**：Vue 3 Composition API、Router、Pinia、Vite 与组件封装（见 [Vue 3 与工程化](/frontend/vue-engineering)）。
- **面向 GIS/Cesium 的专项前端能力**：TypeScript 接口与泛型约束（在 [核心笔记](/frontend/core-browser)中已讲清），以及把 Cesium 封装进 Vue 组件时的生命周期与性能边界（见 [Vue 组件中封装 Cesium](/frontend/vue-engineering#vue-组件中封装-cesium-的实践要点)）。React 等与求职方向无关的内容直接不学，不再保留分散注意力的目录。
