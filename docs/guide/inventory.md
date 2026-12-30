---
title: 仓库重构与旧内容去向说明
updated: '2026-12-29'
description: 说明原仓库学习骨架清理结果与知识体系迁移去向。
---

# 仓库重构与旧内容去向说明

原仓库是一个以 `REQUIREMENT.md` 为主的练习任务仓库。升级完成后，本站转型为**纯静态的知识库网站**，所有目录只承担「路线、笔记、八股」三类内容。

## 清理结果

- **已删除原 `backend/`、`frontend/`、`ai-agent/` 目录**：原 587 个 `REQUIREMENT.md` 中，绝大多数只有 4～5 行学习目标、无笔记正文也无代码，且互相重复（如 Tool Calling 与 Function Calling、HTTP 多处重复）。经确认这些练习骨架不再使用，已连同 3 个本地 Java 示例文件一并从工作区清理（Git 历史提交中仍可追溯）。
- **不维护任何 `practice` 练习模块或代码同步脚本**：不做在线运行器、不在网站保存代码草稿。

## 原知识点的现在位置

| 原内容方向 | 现在的网站位置 |
| --- | --- |
| Java 基础 / 集合 / IO / 泛型 / 设计模式 | [Java 核心笔记](/java/core) + [Java 八股](/interview/java/java-basic-collection) |
| 并发编程与 JVM | [JVM 与并发笔记](/java/jvm-concurrency) |
| 操作系统与计算机网络 | [操作系统与网络笔记](/cs-basics/os-network) + [基础八股](/interview/cs-basics/network-os) |
| 数据结构与算法 | [算法套路笔记](/cs-basics/algorithm)（做题建议直接刷 LeetCode 高频题） |
| Spring / MySQL / Redis / MQ / 微服务分布式 | [Spring 与数据库缓存](/java/spring-data)、[中间件与分布式](/java/middleware) + [八股](/interview/java/spring-mysql-redis) |
| 旧八股题单（只有问题无答案） | [面试八股专区](/interview/)（各技术栈分专题的精解题库，题量与套数见总览实时统计，每题附参考答案、原理剖析与代码示例） |
| 前端 HTML/CSS/JS/TS/Vue/工程化 | [前端模块](/frontend/) |
| GIS / Cesium（原仓库空白） | [GIS 与 Cesium 独立模块](/gis/) + GIS/Cesium/WebGIS 分专题八股题库 |
| AI Agent（原纯目标骨架） | [AI 与 Agent 模块](/ai/) |
| 项目实战（原平铺项目骨架） | [项目方案与简历指南](/projects/) |
