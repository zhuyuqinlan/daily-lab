---
title: AI 与 Agent 开发模块总览
updated: '2026-12-29'
description: 面向工程实践（非数学理论）的 AI 与 Agent 开发模块：Python、LLM API、Prompt、Function Calling、RAG、MCP、工作流与工程化。
---

# AI 与 Agent 开发模块总览

你明确了学习边界：**不把机器学习、深度学习数学理论（反向传播推导、Transformer 公式推导、训练调参）作为当前主线，聚焦 AI 应用开发与 Agent 工程实践**。

这个定位非常准确：对后端开发者和求职市场而言，当前最稀缺的是能把大模型能力**接入业务系统、控制幻觉与成本、调工具完成实际任务、构建可靠 RAG 与工作流**的 AI 应用工程师，而不是再训练一个底层大模型。



## 学习节奏定位（与你的主线如何排期）

按照原规划与修正后的路线：
- **跳槽前（阶段一～三主力期）**：AI 不是最高优先级（除非目标公司明确招 AI 应用岗），保持每周少量认知输入或把 AI 用作学习辅助工具（帮你看 JVM 报错堆栈、解释坐标转换公式、生成单元测试用例）。
- **跳槽准备后期或入职新岗位后（阶段五，第 14～20 周）**：集中 4～6 周系统吃透本模块，并做一个**与你 GIS 背景深度绑定的 AI 应用作品**——例如「空间规划规范 RAG 知识库问答 + 调用 PostGIS 空间查询与坐标转换工具的 GIS Agent」（见 [AI+GIS 项目实战](/projects/ai-gis-agent)）。这种「AI + 空间数据」的组合比烂大街的「图书管理系统聊天机器人」更有个人辨识度。

## 本模块笔记与题库

<InfoGrid :items="[
  { title: 'Python 基础、大模型原理与工具调用', desc: '够用的 Python 语法与 asyncio、Token/上下文/Temperature、Prompt 工程与 JSON Schema 结构化输出、Function Calling 完整调用闭环代码', link: '/ai/fundamentals', tag: '基础篇' },
  { title: 'RAG、Agent 工作流、MCP 与工程化', desc: 'Embedding 与向量数据库选型、RAG 完整链路与调优评估、ReAct 循环、LangGraph 工作流状态机、MCP 协议与多 Agent、成本与安全工程化', link: '/ai/rag-agent', tag: '核心篇' },
  { title: 'AI 应用与 Agent 面试八股', desc: 'RAG 调优、幻觉抑制、Function Calling 原理、MCP 与 Function Calling 区别、Agent 可控性等高频题精解', link: '/interview/frontend-ai/ai-agent', tag: '面试自测' },
  { title: '创新项目：GIS 智能问答与分析 Agent', desc: '结合你的 Java/PostGIS/Cesium 栈构建一个能查空间数据库、转坐标、答规范问题的 Agent 项目方案', link: '/projects/ai-gis-agent', tag: '项目作品' }
]" />

## 为什么已清理原 `ai-agent/` 的 150 个任务骨架？

原 `ai-agent/` 目录包含 15 章共 150 个 `REQUIREMENT.md` 文件，每个文件只有 4～5 行「学习目标」，没有任何笔记正文或代码实现，且内部存在明显重复：
- `04-tool-calling` 与 `05-function-calling` 本质上是同一个机制，拆成两套共 20 个任务纯属重复。
- `06-rag` 与 `07-embedding`、`08-vector-database` 大量内容互相交叉，孤立做 30 个小实验割裂了 RAG 完整链路。
- 原 README 将整 15 章全部标为「跳过」，对当前学习没有实际指导作用。

因此已将这批纯骨架清理掉，把学习路径收敛为本模块的[大模型与工具调用](/ai/fundamentals)、[RAG 与 Agent 工程实践](/ai/rag-agent)两篇系统笔记和 [AI 应用与 Agent 八股](/interview/frontend-ai/ai-agent)（10 道带代码与原理的精解题），并在[项目实战](/projects/ai-gis-agent)提供了一个可真正写进简历的「AI + GIS」综合项目方案。学到阶段五时直接按这三处动手实现即可。
