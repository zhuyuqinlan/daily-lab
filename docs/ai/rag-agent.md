---
title: RAG、Agent 工作流、MCP 与工程化
updated: '2026-12-29'
description: Embedding 与向量数据库原理选型、RAG 全流程与混合检索/Rerank 调优、ReAct Agent 循环、Agent 工作流状态机、MCP 协议架构、多 Agent 与 AI 工程化落地。
---

# RAG、Agent 工作流、MCP 与工程化

本篇进入 AI 应用岗位面试最核心的领域：**RAG（检索增强生成）** 和 **Agent（智能体）** 的工程实践，以及连接模型与外部工具的标准协议 **MCP**。

## Embedding（向量表示）与向量数据库 {#embedding}

### Embedding 是什么？

**Embedding（嵌入向量）** 是用一个高维浮点数数组（例如长度 **1024 维** 或 **768 维** 的一串小数 `[0.012, -0.45, 0.33, ...]`）把一个词、一句话、一段文档甚至一张图片映射到高维空间中的一个点。

核心性质：**语义越相近的内容，在这个高维空间里的距离越近**。
- 「武汉怎么走」和「如何去武汉市」字面重合字少，关键词搜索（`LIKE '%武汉%'`）可能搜不到，但语义接近使两者的 Embedding 向量方向接近，向量检索即可召回。这是语义搜索（Semantic Search）相对传统关键词搜索的核心优势。
- Embedding 模型与生成大模型（LLM）是两类模型：Embedding 模型（如 BGE-M3、text-embedding-3 等）只负责把文本压缩编码成固定长度向量（不理解对话生成回复），独立部署通过 Embedding API 调用。

### 相似度度量与向量索引

- **余弦相似度（Cosine Similarity）**：计算两个向量夹角的余弦值，取值 `[-1, 1]`，越接近 **1** 表示方向越一致语义越相似（衡量角度方向而非向量长度大小，因此一段 50 字的描述和 500 字含同样意思的描述方向也接近）。计算夹角即把向量归一化（长度变为 1）后的点积（Dot Product）。一般 RAG 经验相关阈值在 **0.6～0.8 以上**（具体阈值取决于所用 Embedding 模型的分布，不同模型分数不能直接横比，需要用自己的测试集实测标定，不要盲信网上给的 0.75 万能阈值）。
- **向量索引算法（为什么不能暴力比对）**：如果有 1000 万个向量，每次查询都挨个算余弦相似度（暴力 Flat 检索）要算 1000 万次点积，太慢。近似最近邻算法（ANN）用少量精度损失换取百倍速度提升，主流是 **HNSW（Hierarchical Navigable Small World，分层可导航小世界图）**：
  - 把向量看成图上的节点，图分层组织（上层稀疏高速公路，下层密集街道），从顶层随机/入口节点出发「贪心爬山」：每一步跳到当前节点邻居里离目标向量更近的邻居，走到局部最近后下沉到下一层继续搜索。
  - 查询复杂度近似 **`O(log N)`**（百万级向量检索几毫秒返回），缺点是需要额外内存存图索引结构（参数 `M` 控制每个节点最大连接数、`ef` 控制搜索时考察的候选集大小，`ef` 越大召回率越高但搜索越慢）。

### 向量数据库选型（面试常问怎么选）

- **Milvus / Qdrant / Weaviate**：专业独立向量数据库（专为海量向量分布式存储、高效索引、高并发检索设计，Qdrant 用 Rust 写部署轻量性能好，Milvus 适合亿级以上超大规模集群）。适合向量规模大（千万级以上）或高 QPS 检索场景。
- **pgvector（PostgreSQL 扩展）**：在已有的 PostgreSQL 数据库里直接装 `pgvector` 插件，给表加一个 `vector(1024)` 类型的列，支持 HNSW 索引，**向量数据和业务关系数据存在同一个数据库里**（支持 SQL 联合查询、事务一致性、权限管理不用额外同步两套库）！
  - 对于**个人项目、中小型项目（几十万到几百万向量以内）强烈推荐 pgvector**——尤其你本身就在学 PostgreSQL/PostGIS，一个数据库同时搞定 `PostGIS` 空间数据 + `pgvector` 向量知识库，简历讲架构时非常统一简洁。
- **Redis（RediSearch 向量能力）**：对已经在用 Redis 栈且数据量适中、追求极低延迟缓存式检索的场景可用，但内存成本高，纯做大规模知识库持久化不如专业库划算。
- **FAISS**：Meta 开源的向量检索算法库（注意它**是 C++/Python 算法库不是带服务管理的数据库**，没有持久化事务管理、权限隔离和 CRUD 服务接口，适合本地嵌入式原型测试或自己写服务封装）。

## RAG 完整链路与调优评估 {#rag}

### 什么是 RAG？为什么需要 RAG？

**RAG（Retrieval-Augmented Generation，检索增强生成）**：在让大模型回答问题之前，先根据用户的问题去**外部知识库检索**相关的文档片段，把这些检索到的资料作为上下文塞进 Prompt 一起发给大模型，让大模型**「根据给定资料回答，并标注引用来源」**。

解决大模型三大痛点：
1. **知识截止与缺乏私域知识**：大模型训练数据只到某个日期，且不知道你公司内部规范、项目文档、最新法律法规（训练一次大模型几千万美元，微调也贵且知识更新难；RAG 只需更新数据库文档立刻生效）。
2. **抑制幻觉**：有明确资料依据时，模型照资料总结比凭记忆瞎编准确得多。
3. **可溯源性**：回答附上引用自哪篇文档哪一节，用户可核查，建立信任。

### RAG 完整流水线（分为离线建库与在线问答两阶段）

**阶段一：离线知识库构建（Indexing）**
原始文档（PDF、Word、HTML、Markdown） → **① 文档解析与清洗**（去页眉页脚页码乱码、提取表格与标题层级） → **② 文本切分（Chunking）** → **③ Embedding 向量化** → 存入向量数据库（同时保存原文 chunk、向量、元数据 metadata：来源文件、章节标题、页码、时间等）。

**阶段二：在线问答（Retrieval & Generation）**
用户提问 Query → **（可选）Query 改写/扩展** → **④ 向量检索（+ 关键词 BM25 混合检索）取 Top-K 候选片段** → **⑤ Rerank 重排序精排选 Top-N** → **⑥ 组装 Prompt 注入上下文 + 调用 LLM 生成带引用的回答** → 评估与反馈记录。

### RAG 效果差怎么调优？（核心场景排查方法论）

RAG 人人会搭 Demo（LangChain 几行代码连起来就跑通了），真正拉开差距的是「准确率上不去怎么系统排查」。**答这类题的第一原则：先定位问题出在「检索召回」还是「生成总结」，不要瞎调 Prompt！**

**第一环节：切分（Chunking）不合理导致检索召回不到**
- **切太大（如 3000 字一大块）**：Embedding 向量把很多不相关主题混在一个向量里导致「语义稀释」，而且把无关内容塞进上下文干扰模型、浪费 Token。表格或代码块切一半上下文断裂。
- **切太小（如 50 字一小段）**：语义不完整失去指代（「它的高度是 50 米」——不知道「它」是哪栋楼）。
- **实用策略**：
  - **按文档结构切分（Structure-aware）**：优先按 Markdown 的标题层级（`#`、`##`）切，保证每个 chunk 带上父级标题路径（如 chunk 内容前面拼上「文档名 > 第三章 建筑高度规范 > 具体条文」，解决指代丢失问题，效果很好！）；段落内部再按固定长度（经验参考 **300～600 中文字符 / 或按 Token 约 256～512**）切。
  - **重叠窗口（Overlap，重叠率一般 10%～15%）**：相邻两个 chunk 重叠一小段文字（如 50 字），防止关键句子恰好从边界处被一刀两断。
  - **父子块检索（Parent-Child / Small-to-Big 检索）**：切小 chunk（小粒度向量更精准匹配问题）做向量检索命中后，**取它所属的大父块（上下文更完整）喂给大模型**，兼顾「检索精准」与「上下文完整」。

**第二环节：检索召回率低（正确文档片段根本没被召回进候选集）**
- **混合检索（Hybrid Search，生产标配）**：纯向量检索对语义理解好，但对**专有名词、精确型号、地名编码（如「EPSG:4547」「GB/T 18316」、文号「自然资规〔2023〕1号」）** 有时匹配不准（向量会把数字泛化掉）。**BM25（基于词频 TF-IDF 改进的关键词稀疏检索算法）** 对精确关键词匹配极强。
  - 把**向量检索（抓语义）+ BM25 关键词检索（抓精确词）** 并行查两路，用 **RRF（Reciprocal Rank Fusion，倒数排名融合）** 算法合并两路排名结果：分数公式 `score(d) = Σ 1 / (k + rank_i(d))`（k 常取 60，与排名直接相关而非原始分数可比，不需要归一化两路分数），两路都排前列的文档总分会非常高，召回率显著高于单一路径。
- **元数据过滤（Metadata Filtering）**：用户问「2024 年武汉市规范」时，先用 `metadata.year == 2024 AND city == '武汉'` 做字段过滤再向量检索，避免把北京的或 2015 年旧规范检索进来（减少噪声）。
- **Query 改写与扩展（Query Rewriting / Multi-Query）**：用户口语化问「楼挨太近会不会挡光违法」，直接拿去搜规范条文效果差。先让 LLM 把口语改写成专业检索词「建筑日照间距 采光权 最小间距 规范条文」，或者生成 3 个不同角度的同义问题分别检索再合并去重结果，召回率大幅提升。
- **Rerank（重排序模型精排）**：向量检索 Top-K（例如先粗取 Top-20～50 候选，保证高召回率），再用专门的 **Cross-Encoder Rerank 模型**（如 `bge-reranker-v2-m3`）把「用户问题 + 候选文档片段」**拼在一起输入模型做深度交互语义打分**（向量双塔模型是问题和文档各自独立算向量再点积，信息交互少；Cross-Encoder 把问题和文档拼在一起逐词注意力交互，判断相关性准确得多，但计算量大不能对全库算只能对 Top-20 精算），精排出最相关的 **Top 3～5 条** 给 LLM。**加 Rerank 是性价比极高、立竿见影的 RAG 提准手段**。

**第三环节：检索到了但模型答错 / 幻觉**
- Prompt 约束明确写：「**请严格根据 `<context>` 标签内的参考资料回答问题；如果资料中没有提到相关内容，请明确回答『根据现有资料无法确认该问题』，禁止根据你自己的常识编造数值或条文**」。
- 强制要求**引用标注**：回答每句话后标注引用来源编号（如 `[来源1]`），代码侧把来源编号映射回具体文档名与段落链接展示给用户。
- 过滤低相关度片段：如果 Rerank 最高分都低于设定阈值（比如相关度分数很低说明库里根本没相关文档），**直接短路返回「知识库未收录相关内容」不调用 LLM 自由发挥**，比把一堆不相关文档塞给模型让它硬答更可控。
- 控制上下文信噪比：Top-N 不要贪多（塞 20 个不相关 chunk 会稀释模型注意力造成「迷失在中间 Lost in the Middle」现象），宁要精准 3 条不要噪声 20 条。

**第四环节：怎么评估 RAG 好坏（面试加分项：有评测意识而非拍脑袋）**
构建一套人工标注的测试集（如 100～200 条「问题 → 标准答案 / 标准引用文档段落」），跑离线评估指标：
- **检索端指标**：**Recall@K（前 K 条检索结果中是否包含正确答案所在段落的召回率）**、MRR（平均倒数排名，正确答案排第几名）。
- **生成端指标**（常用 RAGAS 框架或 GPT-4 当裁判模型评测）：**Faithfulness（忠实度，回答中的每个事实陈述是否都能在检索到的上下文里找到依据，检测幻觉）**、Answer Relevance（答案是否切题回答了用户问题）、Context Precision/Recall（检索上下文的相关度占比与覆盖度）。

## Embedding / 向量数据库补充：混合检索代码思路 {#vector-db}

用 PostgreSQL `pgvector` 演示一条带元数据过滤的余弦相似度检索 SQL：
```sql
-- 安装扩展 CREATE EXTENSION vector;
-- embedding 列类型为 vector(1024)，建立 HNSW 余弦距离索引：
-- CREATE INDEX idx_doc_vec_hnsw ON doc_chunks USING hnsw (embedding vector_cosine_ops);

-- 余弦距离 <=> 越小越相似（相似度 = 1 - 距离），<-> 是欧氏距离，<#> 是内积（负内积越小越相似）
SELECT id, doc_title, content, 1 - (embedding <=> $1::vector) AS similarity
FROM doc_chunks
WHERE city = '武汉' AND year >= 2020   -- 元数据过滤减少噪声
ORDER BY embedding <=> $1::vector      -- 直接按距离升序排，才能走 HNSW 索引！
LIMIT 20;                              -- Top-K 召回 20 条送 Rerank
```
注意写 SQL 优化细节：**排序 `ORDER BY embedding <=> 查询向量` 时不要在外面套 `1 - (...)` 表达式再 ORDER BY**，否则 PostgreSQL 无法匹配索引的 `vector_cosine_ops` 操作符导致退化为全表 Seq Scan 暴力排序！保持 `ORDER BY embedding <=> $1` 原样才能让 HNSW 索引生效。

## Agent 工作原理与 ReAct 循环 {#agent-loop}

### 什么是 Agent？和「一次 LLM 调用 + 工具调用」有什么区别？

普通 Function Calling 通常只做 1～2 步固定调用。而 **Agent（智能体）** 的核心定义是：**具备「感知环境 → 推理决策 → 调用工具行动 → 观察结果反馈 → 再决策」自主循环能力，并能围绕一个开放目标自主规划多步骤直至完成任务或达到终止条件的系统**。

LLM 是 Agent 的「大脑」（推理决策核心），外围工程框架给大脑配齐了四样东西：
1. **规划（Planning）**：任务拆解（把复杂目标拆成子任务步骤）与自我反思（Reflection，执行失败后分析原因调整策略重试）。
2. **工具使用（Tools）**：搜索、查库、执行代码、API 调用等手脚。
3. **记忆（Memory）**：短期记忆（当前任务上下文消息列表，Session 内）+ 长期记忆（跨会话的用户偏好、历史经验存向量库，需要时检索注入）。
4. **执行循环（Loop）**：驱动上面三者不断迭代直到完成。

### ReAct（Reasoning + Acting，推理与行动交替）模式

ReAct 是 Agent 最经典的范式，让模型交替输出「思考（Thought）」和「行动（Action）」，由程序解析 Action 执行工具得到「观察（Observation）」，再拼回 Prompt 让模型继续下一轮 Thought：
```text
用户问题：武汉光谷广场附近的公园面积之和大约多少？（示例）
Thought: 我需要先查询光谷广场附近的公园列表，再查询每个公园的面积，最后求和。先调用 POI 查询工具。
Action: query_pois_nearby({"center_name": "光谷广场", "category": "park"})
Observation: [{"name": "光谷中央公园", "id": 101}, {"name": "喻家山森林公园", "id": 102}]
Thought: 已找到两个公园，接下来分别查询它们的面积属性。
Action: get_park_area({"ids": [101, 102]})
Observation: [{"id": 101, "area_hectare": 20}, {"id": 102, "area_hectare": 150}]
Thought: 面积已知，总和为 20 + 150 = 170 公顷。信息齐全可以回答用户了。
Final Answer: 光谷广场附近两个主要公园面积合计约 170 公顷……
```
现代工程实现里，因为有了原生 Function Calling（模型直接输出结构化 `tool_calls` JSON 而非手写文本 `Action: xxx`），代码里不再需要写脆弱的正则解析 `Action:` 文本，直接用 `tool_calls` 驱动循环（前面 `run_agent` 那个 for 循环的代码本质上就是一个原生 Tool Calling 驱动的轻量 ReAct 循环！）。

**自主 Agent 的核心工程难点（面试必问：Agent 可控性怎么保证？）**：
1. **无限循环 / 原地打转**：Agent 调工具报错 → 重试 → 又同样报错 → 无限死循环烧钱。
   - 解决：硬性限制 `max_iterations`（最大迭代步数上限，如 10 步）；记录已执行工具及参数哈希，**检测连续 2～3 次重复相同工具相同参数调用直接干预终止或提示模型换思路**；Token/费用预算上限熔断。
2. **幻觉调用不存在的工具或参数**：工具执行层加严格 Schema 校验（Pydantic 验证类型与范围），非法参数直接返回清晰的报错给模型让它修正，代码层设白名单只执行注册过的工具函数。
3. **不可控的副作用（安全边界）**：写操作需人类确认（Human-in-the-loop 断点审批）；执行代码类工具放到**隔离沙箱环境（Docker 容器限制网络与文件系统权限）** 中运行，严禁直接在宿主机跑模型生成的 `os.system` 命令。
4. **状态跟踪**：把中间步骤结果结构化存到一个 `state` 字典（如 `state["found_parks"]`），避免全靠超长 messages 历史让模型去长文里找已查到过的数据。

## Agent 工作流（Workflow）与框架选型 {#workflow}

### 工作流（Workflow） vs 自主 Agent（Autonomous Agent）

Anthropic 在工程指南《Building Effective Agents》中给出的核心建议是：**能用简单工作流解决的问题，优先使用确定性工作流而非自主 Agent**。
- **工作流（Workflow）**：由开发者预先定义好固定步骤、分支条件、并行任务和循环规则，LLM 只在其中某些节点作为「处理单元」参与（比如固定流程：① 分类用户意图 → ② 若是政策咨询走 RAG 检索分支 / 若是空间统计走 SQL 查询分支 → ③ 格式化校验结果 → ④ 生成回答）。**确定性强、延迟可控、成本可预测、测试容易**。
- **自主 Agent**：只给目标和工具集，具体走几步、先调哪个后调哪个由模型动态决定。**灵活性高适合路径无法预知的研究/探索任务**（如「帮我调研某个课题并写报告」），但不可预测性和调试难度也最高。
- 落地优先级：提示词工程优化 → 带检索/工具的固定工作流 → 有状态图编排的多节点 Agent → 万不得已再上开放多 Agent 协作。

### LangChain 与 LangGraph 核心思想 {#frameworks}

- **LangChain**：大模型应用的组件封装库（把模型调用、Prompt 模板、向量库检索、文档加载器统一封装成可插拔接口，用 LCEL 管道符 `prompt | model | parser` 串成线性链 RunnableSequence）。适合快速拼装标准 RAG 或简单链式调用。缺点是被吐槽「过度封装黑盒多、版本迭代快 API 变动大」，复杂分支和循环逻辑写在纯线性链里很别扭。
- **LangGraph**：LangChain 团队推出的**基于图状态机（Graph State Machine）**的 Agent 编排框架（灵感来自 Pregel/谷歌图计算模型），是目前写复杂可控 Agent 的主流选择。
  - 三个核心概念：**State（共享状态对象，如一个包含 messages、step_count、retrieved_docs、next_action 字段的 TypedDict 结构）**、**Nodes（节点，每个节点是一个函数：接收当前 State → 执行模型调用或工具操作 → 返回对 State 的更新补丁）**、**Edges（边，决定执行完一个节点后下一个去哪个节点，支持普通固定边 `add_edge` 和条件分支边 `add_conditional_edges` 根据节点返回值/状态字段决定走哪条路）**。
  - **循环在 LangGraph 里就是一条指回上游节点的边**（例如 Agent 节点判断有 tool_calls 就走到 Tool 节点，Tool 执行完通过边再回到 Agent 节点，Agent 判断无 tool_calls 就走 `END` 结束节点），天然清晰可视化。
  - 内置**持久化检查点（Checkpointer，把每一步的 State 快照存到 Postgres/SQLite 里）**，天然支持**断点恢复（程序崩了从上次 checkpoint 继续跑）、时间旅行调试（回放到某一步状态重跑）和人工审批中断（在危险节点前 interrupt 暂停等用户点批准再继续执行）**——这是手写裸 for 循环最难自己补齐的工程能力，也是选 LangGraph 的核心理由。
- **Java 后端技术栈的 AI 方案**：在 Java 栈内落地 AI 主要有两套主流框架（详细版本线、完整代码与双栈微服务协作见 [Java 程序员落地 AI](/ai/java-ai-spring-ai)）：
  - **Spring AI**：Spring 官方推出的 AI 应用框架，与 Spring Boot 集成（`ChatClient` 链式调用、`ChatModel` 接口抽象、`@Tool` 注解声明工具、`VectorStore` 接口支持 pgvector/Milvus/Redis、Advisor 拦截器链实现记忆与 RAG）。
  - **LangChain4j**：独立 JVM AI 库，提供 AI Services 声明式接口（接口注解自动生成代理实现）、Tools、RAG 组件与 MCP 支持。

## MCP 协议（Model Context Protocol） {#mcp}

### 为什么有了 Function Calling 还要 MCP？两者关系是什么？

面试超高频考点：「MCP 和 Function Calling 有什么区别？」一句话定位：**Function Calling 是「模型 API 提供的一种让模型按结构化 Schema 请求调用工具的模型能力/接口规范」（模型与调用方之间怎么表达调用意图）；MCP 是一套开放的「应用层标准通信协议」（定义外部工具/数据源服务器与 AI 客户端之间如何发现工具、传输调用请求、返回资源，解决工具生态集成标准化问题）。两者不冲突，而是互补协作！**

理解它的诞生痛点——**M×N 集成难题**：
在没有 MCP 之前，如果你有 5 个 AI 应用客户端（ChatGPT 插件、Cursor IDE、Claude Desktop、自研 Agent、自研 Java 后端），有 10 个外部系统工具（GitHub、Slack、PostgreSQL 数据库、高德地图 API、你的公司工单系统）。每接一个新工具，每个客户端都要写一遍工具 Schema 定义、HTTP 请求适配、鉴权逻辑和结果格式化代码，形成 `5 × 10 = 50` 套重复集成代码，而且各写各的标准互不通用。

MCP（由 Anthropic 于 2024 年底开源推出）参考 **LSP（语言服务器协议 Language Server Protocol）** 的思想（LSP 让所有 IDE 只要实现一次协议就能支持任意编程语言的语法补全和跳转），用一套统一协议把 M×N 降为 **M+N**：
- 工具提供方只需按 MCP 协议实现一个 **MCP Server**（里面写好 PostgreSQL 查询工具或 GitHub 工具）；
- 任意支持 MCP 的 **MCP Host / Client**（Cursor、Claude Desktop、你自研的 LangGraph/Spring AI Agent）都能自动连上这个 Server、自动发现（List Tools）它提供了哪些工具、拿到标准 Schema、按需调用（Call Tool）。

### MCP 核心架构与三角色

1. **Host（宿主应用）**：用户直接交互的 AI 应用程序（如 Claude Desktop、IDE、你自己的聊天产品），负责管理 LLM 交互、用户授权审批和多个 MCP Client 的生命周期。
2. **Client（协议客户端）**：Host 内部的一个轻量连接器，与某一个 MCP Server **保持一对一连接**，负责 JSON-RPC 2.0 消息收发、能力协商与请求转发。
3. **Server（协议服务端）**：轻量级独立进程或服务（可用 Python / TypeScript / Java / Go SDK 几十行代码写出来），对外暴露特定能力（如文件系统读取、数据库查询、高德地图路线规划）。**Server 本身通常不调用大模型（轻量纯工具服务），把智能推理留给 Host 端的 LLM，边界清晰**。

MCP Server 向 Client 暴露三类原语（Primitives）：
- **Tools（工具，最常用）**：可执行的动作函数（带输入 Schema），调用后返回执行结果（文本、JSON 或图片内容）。
- **Resources（资源）**：可读取的只读数据（类似 REST 的 GET，用 URI 标识如 `file:///logs/error.log` 或 `postgres://tables/users`），供模型读取上下文信息（如读取数据库表结构当上下文）。
- **Prompts（提示词模板）**：预定义好的可复用 Prompt 模板（带参数占位符），用户或客户端可按需调起（例如一个「数据库慢查询诊断模板」）。

通信层：底层消息格式统一是 **JSON-RPC 2.0**（请求带 `jsonrpc: "2.0", id, method, params`，响应回相同 `id` 的 `result` 或 `error`），支持两种传输通道（Transport）：
- **stdio（标准输入输出流）**：Host 在本地直接拉起一个子进程运行 MCP Server，通过子进程的 stdin 写 JSON 消息、stdout 读响应。零端口零网络配置，适合**本地桌面工具**（如本地文件系统、本地命令行工具），Client 和 Server 在同一台电脑上生命周期绑定。
- **Streamable HTTP（流式 HTTP，MCP 新版规范替代了早期的 HTTP+SSE 分离双端点方案）**：Server 部署为独立远程 HTTP 服务（统一一个 `/mcp` 端点处理 POST 请求，支持普通 JSON 响应也支持升级为 SSE 流式响应推送服务端通知），**天然支持远程多用户共享服务、标准 OAuth 鉴权和云端部署**（内网团队共享一个 GIS 空间分析 MCP Server 就用这种部署方式）。

写一个极简 MCP Server（Python 官方 `FastMCP` 框架风格）感受一下它的轻量：
```python
from mcp.server.fastmcp import FastMCP

mcp = FastMCP("spatial-helper")

@mcp.tool()
def convert_wgs84_to_mercator(lon: float, lat: float) -> str:
    """将 WGS84 经纬度转换为 Web Mercator (EPSG:3857) 米制坐标。lon: 经度, lat: 纬度"""
    import math
    x = 6378137.0 * math.radians(lon)
    y = 6378137.0 * math.log(math.tan(math.pi / 4 + math.radians(lat) / 2))
    return f'{{"epsg": 3857, "x": {x:.2f}, "y": {y:.2f}}}'

if __name__ == "__main__":
    mcp.run(transport="stdio") # 本地 stdio 运行；远程服务改为 transport="streamable-http"
```
只要把这个 Server 配置到支持 MCP 的客户端配置文件里（写明启动命令或 URL），客户端就能自动发现并调用 `convert_wgs84_to_mercator` 工具，不需要自己写工具注册、schema 转换与协议对接代码。

## 多 Agent 协作 {#multi-agent}

多 Agent（Multi-Agent）思想是模拟人类团队分工：不让一个超大 Prompt 的模型既当产品经理又当程序员又当测试员，而是拆成多个**角色聚焦、上下文独立、各司其职**的子 Agent。
常见架构模式：
- **Supervisor（主管/调度者模式，最实用）**：一个主 Agent 负责理解用户任务、拆解子任务并分派（Delegation）给不同专业子 Agent（如「检索资料 Agent」「SQL 数据分析 Agent」「代码执行 Agent」「报告撰写 Agent」），收集各子 Agent 返回的结果汇总校验，决定是否需要继续追问某个子 Agent。
- **Pipeline / 顺序接力**：A 的输出作为 B 的输入依次流转（相当于多个步骤的工作流）。
- **辩论 / 评审模式**：Generator Agent 生成答案，Critic / Reviewer Agent 挑毛病找漏洞，反复迭代改进（如代码生成 Agent 写完代码，测试 Agent 跑测试失败把报错返回让它改）。
- **Group Chat（群聊自由对话模式）**：多个 Agent 在一个群里自由发言讨论，需要额外的调度器决定谁发言与何时停止，**不可控性和 Token 消耗最高，生产慎用**。

**多 Agent 的现实代价（面试谈权衡加分）**：不要觉得多 Agent 一定比单 Agent 强。多 Agent 会带来：① Token 消耗成倍增加（每个 Agent 有自己的系统提示词与上下文来回传递，中间信息传话失真「传声筒效应」）；② 延迟叠加（串行链路每个 Agent 都要等 LLM 推理十几秒，总响应时间可能拖到 1 分钟）；③ 调试困难（问题出在哪个 Agent 幻觉需要翻长链路日志）。**经验法则：先努力把单 Agent + 清晰工具 + 确定性工作流做好，只有当任务确实跨度很大、单上下文塞不下多个专业领域角色或需要并行独立探索时才引入 Supervisor 模式的多 Agent**。

## AI 应用工程化（落地生产必做） {#production}

把 Demo 做成稳定可靠的生产服务，必须补齐这六个工程维度：
1. **统一网关与可观测性（Observability）**：接入 Langfuse（开源自托管的 LLM 可观测平台，无需商业 SaaS）或自建链路追踪——记录每次请求的完整 Prompt 输入、模型输出、工具调用入参出参、耗时（TTFT 首 Token 延迟与总延迟）、Token 消耗数与折算成本、关联用户会话 ID。线上出了幻觉 Bad Case 能回放完整上下文定位是 Prompt 问题、检索问题还是工具数据错了。
2. **模型路由与分级降本**：不是所有任务都要调最贵的大模型！意图分类、简单关键词提取、格式改写用便宜快速的「小模型」（如轻量级 Flash/Mini 模型，便宜 10～20 倍且快）；复杂推理和多步规划才路由给旗舰大模型（Model Routing 路由策略）。
3. **可靠性兜底**：设置请求超时（Timeout，LLM API 偶发响应慢不能无限挂起拖垮应用线程池）、重试（Retry 带指数退避，只对 429 限流/5xx 网络抖动重试，不对 400 参数错误盲目重试）、限流（Rate Limit 保护下游 API 并发配额 TPM/RPM）、**降级（Fallback）**：主模型服务宕机时自动切换到备用模型供应商（如 OpenAI 挂了切国产模型 API）。
4. **缓存降本加速**：① 精确缓存（相同问题查询结果缓存 Redis，相同 embedding 缓存避免重复向量化）；② **语义缓存（Semantic Cache，GPTCache 思路）**：如果新问题与历史缓存问题的向量余弦相似度极高（如 > 0.95 且非时效敏感问题），直接返回缓存答案省去大模型调用（适合 FAQ 高频重复提问，时效性强的场景慎用）。
5. **安全与合规护栏**：输入端过滤敏感词/防 Prompt 注入检测、敏感数据脱敏（用户手机号身份证不直接明文发给外部大模型 API，先本地替换占位符 `[PHONE]` 模型回答后再还原）、输出端内容审核与事实校验；数据隐私敏感行业（政务/军工）选**本地私有化部署开源模型**（如 Qwen 系列、DeepSeek 开源权重模型通过 vLLM / Ollama 在内网 GPU 服务器部署，数据不出内网——这也和你 GIS 离线部署内网场景天然契合！）。
6. **持续评测闭环（Evals）**：建立带标准答案的测试集，每次修改 Prompt、换模型版本或调整切分/Rerank 策略前，先跑自动化评测对比准确率/忠实度有没有提升，**禁止凭感觉改一行 Prompt 直接全量上线**（Prompt 微调往往按下葫芦浮起瓢，解决了一个 case 搞坏了十个别的 case）。

进阶阅读推荐：
- [MCP 深入：规范演进、Tasks、Elicitation、OAuth 安全与实战](/ai/mcp-advanced)——深入 2025-11-25 与 2026-07-28 规范、长任务与鉴权安全。
- [进阶 RAG：Agentic RAG、GraphRAG、多模态 RAG 与评测实战](/ai/rag-advanced-multimodal)——CRAG、知识图谱检索与多模态免 OCR 方案。
- [上下文工程、记忆系统与 Agent Skills](/ai/context-memory-skills)——上下文压缩、记忆管理与技能包规范。
- [Java 程序员落地 AI：Spring AI、LangChain4j 与编码 Agent 实践](/ai/java-ai-spring-ai)——Java 栈直接落地 AI 或对接 Python AI 微服务。

相关题目见 [AI 应用与 Agent 高频面试题](/interview/frontend-ai/ai-agent)。
