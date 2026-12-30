---
title: AI 与 Agent 应用开发自学文档树
updated: '2026-12-30'
description: 面向自学的 AI 应用工程教程树：Python 零基础与虚拟环境 → 本地免费大模型 Ollama 跑通对话与结构化输出 → Function Calling 与手写 RAG → 上下文工程、MCP、进阶 RAG 与 Java Spring AI 落地。
---

# AI 应用开发自学文档树 {#ai-doc-tree}

这个模块教你的是**「把大模型稳定接入业务系统」的工程能力**：写代码调 API、让模型按固定格式吐数据、给模型接上外部工具和你的私有资料库（RAG），最后搭出能完成实际任务的 Agent 工作流。

它不假设你已经会 Python，也不假设你有付费的 OpenAI API Key。前 3 课里：

- Python 语法从安装环境和变量讲起，并提供**不需要任何模型也能本地运行的 asyncio 并发实验**；
- 大模型调用默认教你用 **Ollama 在自己电脑上免费运行本地模型**（也兼容 DeepSeek 等云端接口，换两行配置即可切换），零基础零预算就能跟着把代码跑通；
- RAG 部分不用黑盒框架一把梭，而是带你用纯 Python 亲手实现「切块 → 向量 → 余弦相似度检索 → 组装提示词」的完整链路，真正明白每一步为什么这么做。

## 零基础怎么读？ {#how-to-start}

- **完全不会 Python**：从第 1 课开始按顺序敲一遍（约需 2～3 小时），特别是「四大容器、函数默认参数、Pydantic、文件 JSON」四节，后面全都会用到。
- **会 Python 但没调过大模型**：跳过第 1 课，从第 2 课的 Ollama 安装开始，当天就能写出带多轮记忆和 JSON 校验的对话程序。
- **已经会调简单 API，想做真正的产品**：读第 3 课理解 Function Calling 和手写 RAG 原理，再进入上下文工程、MCP 与生产级进阶 RAG 专题。

## 自学文档树总览 {#doc-tree}

- **阶段 0：Python 与大模型零基础起步**
  - [第 1 课：Python 零基础速成与开发环境](/ai/python-zero-start)（Python/VS Code/uv 虚拟环境搭建、`ModuleNotFoundError` 解释器自检、list/dict/set、函数默认参数坑、Pydantic 数据校验、JSON 文件读写、asyncio 3 秒变 1 秒并发实验）
  - [第 2 课：大模型 API 本地跑通与对话程序实战](/ai/llm-app-zero-start)（Token 与无状态上下文本质、Ollama 本地免费模型安装、OpenAI 兼容 SDK、流式打字机输出、多轮记忆与历史截断、四段式 Prompt、JSON 结构化输出三层保障与失败自纠重试）
- **阶段 1：Function Calling、RAG 与 Agent 核心闭环**
  - [第 3 课：Function Calling、RAG 与 Agent 从零实战](/ai/agent-rag-zero-start)（工具调用六步时序与防注入白名单分发、Embedding 向量与余弦相似度、手写文本切块与 Top-K 检索、本地知识库问答完整代码与纯检索调试模式、Agentic RAG 与 MCP 直觉）
  - [大模型原理、Prompt 与工具调用进阶](/ai/fundamentals)（Python 工程差异、Temperature/Top-p/Top-k 采样原理、约束解码 Structured Outputs 与 Prompt 注入防护）
  - [RAG 系统、Agent 工作流与工程化落地](/ai/rag-agent)（向量数据库选型、混合检索 RRF 与 Rerank 重排、ReAct 循环与 LangGraph 状态机、多 Agent 协作与成本/安全边界）
- **阶段 2：上下文工程、MCP 协议、进阶 RAG 与 Java 落地**
  - [上下文工程、记忆系统与 Agent Skills](/ai/context-memory-skills)（上下文 Write/Select/Compress/Isolate、对话历史压缩、长短期记忆分层与冲突遗忘、Agent Skills 渐进式披露与防死循环治理）
  - [MCP 协议深入：规范、安全与 FastMCP 实战](/ai/mcp-advanced)（MCP Host/Client/Server 与传输协议、Tasks 异步任务、Elicitation 征询、OAuth 认证与防 Token 透传、FastMCP 服务端代码实战）
  - [进阶 RAG：Agentic RAG、GraphRAG 与多模态](/ai/rag-advanced-multimodal)（CRAG 纠错检索、知识图谱 GraphRAG / LightRAG、ColPali 视觉文档免 OCR 检索、RRF 与 NDCG 评测指标与自动化门禁）
  - [Java 程序员落地 AI：Spring AI 与协同架构](/ai/java-ai-spring-ai)（Spring AI 版本选型、`ChatClient` 流式调用、`Advisor` 责任链、`@Tool` 工具、pgvector 向量库与 Java + Python SSE 微服务协作）

## 阶段产出与学习重点 {#milestones}

| 学习阶段 | 学完后能做出的东西 | 最容易踩的坑（正文中都有专门讲解） |
| --- | --- | --- |
| 第 1 课 | 能独立写带数据校验、读写 JSON 文件的 Python 脚本 | 包明明 pip 装了却报错：终端 Python 与项目虚拟环境不是同一个解释器 |
| 第 2 课 | 一个支持流式打字机、多轮上下文记忆和结构化 JSON 抽取的命令行助手 | 以为模型记得上一轮说了什么：模型本身无状态，靠客户端把 `messages` 数组一起发回去 |
| 第 3 课 | 一个能查询本地私有制度/笔记知识库并标注资料来源的问答机器人 | 让模型直接输出 SQL 或代码执行：工具调用必须由后端白名单分发执行，绝不 `eval` |
| 进阶与生产阶段 | 带权限控制、引用溯源、评测门禁、成本预算控制的 Java/Python AI 微服务 | 盲目堆上下文、盲目上多 Agent：先用简单可控的工作流解决问题，再上复杂自主循环 |

## 学完之后：自测检验（可选） {#self-check}

建议能独立跑通上面各课的代码之后，再来做对应题库，检验原理是否理解透彻：

- 基础自测：[AI 应用与 Agent 高频面试题](/interview/frontend-ai/ai-agent) · [Agent 工程化与大模型治理](/interview/frontend-ai/ai-agent-interview-plus)
- 进阶自测：[MCP、Skills 与上下文工程](/interview/frontend-ai/ai-mcp-skills-context-plus) · [进阶 RAG、Spring AI 与生产实战](/interview/frontend-ai/ai-rag-java-prod-plus)

想做一个有亮点的个人项目，直接参考 [GIS 智能问答与分析 Agent 项目实战](/projects/ai-gis-agent)，把空间查询工具（PostGIS）和 RAG 结合起来。
