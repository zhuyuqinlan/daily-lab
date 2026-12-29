---
title: 前端核心与 Vue 八股
updated: '2026-12-29'
description: JS 事件循环、闭包与 this、Vue 3 响应式、ref/reactive、watch/computed、Router、Pinia 与性能优化 10 道高频题精解
---

> 点击题目展开「参考答案」与「原理剖析」，卡壳的题可标记为「待复习」稍后集中回顾。

<InterviewBoard set="frontend" />

## 模拟面试补充贴士 {#mock-tips}

面试前端或全栈题时，同样遵循「先给结论 → 再讲原理 → 最后结合你真实写过的功能举例」三步法。例如被问 Vue 响应式时，除了讲 Proxy 和依赖收集，补一句“我在写地图组件时把 Viewer 实例放在普通变量里而不是 reactive 里，就是因为深层响应式代理会影响 Cesium 渲染性能”，会让面试官感觉你真的在工程一线踩过坑。
