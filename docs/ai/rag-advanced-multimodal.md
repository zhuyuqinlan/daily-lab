---
title: 进阶 RAG：Agentic RAG、GraphRAG、多模态 RAG 与评测实战
updated: '2026-12-30'
description: Agentic RAG 与 CRAG 纠错检索、GraphRAG 与 LightRAG 原理成本对比、多模态视觉抽取与 ColPali 免 OCR 检索、BGE-M3 多模式 Embedding 与微调、RRF/Rerank 完整代码与 RAG 评测流水线。
---

# 进阶 RAG：Agentic RAG、GraphRAG、多模态 RAG 与评测实战

基础 RAG 链路（切分、Embedding、向量库、BM25 + RRF 混合检索、Rerank、RAGAS 概念）见 [RAG 完整链路与调优评估](/ai/rag-agent#rag)。本篇解决进阶问题：固定流水线遇到复杂问题不会自我纠偏怎么办、跨文档全局总结和多跳关系查询为什么搜不准、扫描图纸和复杂表格如何免 OCR 检索，以及如何用量化评测体系驱动每次迭代。

## 从 Naive RAG 到 Agentic RAG 与 CRAG {#agentic-rag}

传统（Naive / 固定流水线）RAG 无论用户问什么，都机械执行「向量检索 Top-K → 拼进 Prompt → 生成」。它在以下场景失效：
1. **问题根本不需要检索**（如用户打招呼、闲聊、让模型改写自己刚写的一段话），硬塞 5 段无关文档反而引起幻觉。
2. **问题表述不适合直接检索**（口语化指代「上次那个规范第几条？」、包含错别字或术语别名），单次检索召回为空后系统照样硬答。
3. **检索回来的内容跑题或互相矛盾**，系统不会判断「资料不够，需要换个问法再搜一次」或「内网知识库没有，该去联网搜」。
4. **复杂问题需要分步拆解**：例如「对比 A 市和 B 市 2024 年控规容积率上限差异」，需要先检索 A 市规范 → 再检索 B 市规范 → 对比归纳，单次混合检索会把两个城市片段混成一团。

**Agentic RAG（智能体化检索增强生成）** 的核心变化：**把检索器（Vector Store、BM25、SQL 库、Web 搜索、知识图谱）封装成工具（Tools），由 Agent 在循环中决定何时检索、检索哪个数据源、用什么查询词、结果够不够好、要不要再来一轮**。

### CRAG（Corrective RAG，纠错型检索增强生成）

CRAG 是 Agentic RAG 中最经典、工程上最容易落地的子模式，核心是一个**检索质量评估器（Retrieval Evaluator）+ 三分支纠错动作**：

```text
用户提问 → 查询改写 → 初始检索（向量 + BM25）→ 检索评估器给相关性打分
   ├─ 分数高（Correct 置信）        → 直接使用检索结果（或做知识精炼去噪）→ LLM 生成
   ├─ 分数中等（Ambiguous 模糊）    → 检索结果与外部搜索（或查询扩展补充检索）结果合并 → LLM 生成
   └─ 分数低（Incorrect 检索错误）  → 丢弃当前检索结果 → 查询重写 + 触发 Web 搜索/扩大库兜底 → LLM 生成
```

评估器可以用专门微调的轻量分类模型（CRAG 原论文思路），也可以用现有 LLM 配合结构化输出做相关性判断（成本可控、更通用）。同时配合 **Self-RAG** 的反思思想：生成后模型再自评「答案是否被检索到的资料支撑（IsSup，支撑度）」「是否切题有用（IsUse）」，不达标则重新检索或修正答案。

下面是一个不依赖重型框架、可直接运行的 Python CRAG 状态机示例，演示「初检 → 结构化评分 → 改写与外部兜底 → 生成带引用答案」闭环：

```python
import json
from pydantic import BaseModel
from openai import OpenAI

client = OpenAI(api_key="sk-xxx", base_url="https://api.deepseek.com")
MODEL = "deepseek-chat"

class GradeResult(BaseModel):
    grade: str          # "correct" | "ambiguous" | "incorrect"
    reason: str         # 评分理由，便于日志追踪与离线评测分析

def llm_json(system_prompt: str, user_prompt: str, response_model: type[BaseModel]):
    """结构化输出辅助函数：让模型严格按 Pydantic 模型返回对象。"""
    resp = client.beta.chat.completions.parse(
        model=MODEL,
        temperature=0,
        response_format=response_model,
        messages=[
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ],
    )
    return resp.choices[0].message.parsed

def rewrite_query(query: str, reason: str) -> str:
    """根据上一轮检索失败原因改写查询（去口语、补同义词、换专业术语）。"""
    resp = client.chat.completions.create(
        model=MODEL,
        temperature=0.2,
        messages=[
            {"role": "system", "content": "把口语化或失败的检索词改写为更适合关键词/向量搜索的专业查询语句，只输出改写后的查询文本本身，不要解释。"},
            {"role": "user", "content": f"原问题：{query}\n上次检索失败原因：{reason}"},
        ],
    )
    return (resp.choices[0].message.content or query).strip()

def grade_documents(query: str, docs: list[dict]) -> GradeResult:
    """评估器：判断召回文档集合能否回答用户问题。docs 为空直接判 incorrect。"""
    if not docs:
        return GradeResult(grade="incorrect", reason="未召回任何文档")
    context = "\n\n".join(f"[文档{i+1}] {d['text']}" for i, d in enumerate(docs))
    return llm_json(
        "你是检索质量评估员。判断给定参考资料能否支撑回答用户问题："
        "correct=资料充分切题；ambiguous=部分相关但信息不全或不够聚焦；incorrect=资料跑题或关键实体对不上。"
        "必须给出简短 reason。",
        f"用户问题：{query}\n\n参考资料：\n{context[:6000]}",
        GradeResult,
    )

def crag_answer(user_query: str, local_retrieve_fn, web_search_fn, max_rounds: int = 2) -> dict:
    """CRAG 主流程：local_retrieve_fn(query, top_k)->list[dict]，web_search_fn(query)->list[dict]。"""
    current_query = user_query
    final_docs: list[dict] = []
    trace: list[str] = []

    for round_idx in range(max_rounds):
        docs = local_retrieve_fn(current_query, top_k=8)
        grade = grade_documents(user_query, docs)
        trace.append(f"第{round_idx+1}轮检索[{current_query}] -> {grade.grade} ({grade.reason})")

        if grade.grade == "correct":
            final_docs = docs[:4]  # 保留最相关的精排结果
            break
        elif grade.grade == "ambiguous":
            # 模糊分支：内网部分相关文档 + 外部补充结果合并
            web_docs = web_search_fn(current_query)
            final_docs = docs[:3] + web_docs[:2]
            break
        else:
            # incorrect：丢弃错误检索，改写查询重试
            current_query = rewrite_query(current_query, grade.reason)
    else:
        # 多轮内部库仍失败：最后兜底走一次外部搜索（若业务不允许联网则返回拒答）
        web_docs = web_search_fn(current_query)
        final_docs = web_docs[:4]
        trace.append("内部检索未达标，已兜底外部搜索")

    if not final_docs:
        return {"answer": "现有资料与外部检索均未找到可靠依据，无法确认该问题。", "trace": trace, "citations": []}

    context = "\n\n".join(f"[来源{i+1}] {d['text']}" for i, d in enumerate(final_docs))
    resp = client.chat.completions.create(
        model=MODEL,
        temperature=0,
        messages=[
            {"role": "system", "content": "严格依据给定资料回答，每个关键结论标注[来源X]，资料未提及的不要编造。"},
            {"role": "user", "content": f"问题：{user_query}\n\n资料：\n{context}"},
        ],
    )
    citations = [{"index": i + 1, "source": d.get("source", "web"), "text": d["text"][:120]} for i, d in enumerate(final_docs)]
    return {"answer": resp.choices[0].message.content, "trace": trace, "citations": citations}
```

**Agentic RAG 工程避坑**：
- **必须给检索循环设硬上限**（如最多 3 轮检索），否则用户问一个知识库里根本没有的问题时，Agent 会无限改写查询刷爆搜索 API 费用。
- **检索工具按数据源解耦**：一个工具查向量库（语义），一个查 SQL/关系库（精确统计数值与结构化报表），一个查 Web。复杂数据查询优先让模型生成只读参数或 DSL 走精确查询，而不是指望向量库检索出精确平均数。
- **缓存中间检索结果**：同一轮会话中相同规范化查询 + 过滤条件命中 Redis 缓存直接返回，避免 Agent 反复搜同一句话。

## GraphRAG：知识图谱、社区摘要与 LightRAG 对比 {#graphrag}

### 向量 RAG 解决不了的两类问题

1. **全局总结与主题归纳类问题（Query-Focused Summarization）**：用户问「这 500 页会议纪要里反复讨论的核心争议有哪些？」——答案是分散在所有文档中的**全局共性主题**，不存在某几个具体 chunk 能直接匹配「核心争议」四个字。Top-K 向量检索只能捞到零星片段，必然以偏概全。
2. **跨文档多跳关系推理（Multi-hop Reasoning）**：「A 公司的控股股东还投资了哪些中标了 B 项目的供应商？」——向量检索只懂语义像不像，不懂图上的「股权持有 → 投资 → 中标」拓扑关系链条。

**GraphRAG（以微软开源 GraphRAG 为代表范式）** 的思路是：**用 LLM 在离线阶段把非结构化文本「编织」成知识图谱并预生成社区摘要，查询时把图结构与社区报告一起作为上下文**。

### GraphRAG 离线建索引五步流程

1. **分块（Text Units）**：把原始文档按合理粒度切块（如 600～1200 tokens，带少量重叠），保留 chunk 到原文档的溯源映射。
2. **实体与关系抽取（Extraction）**：用 LLM 对每个 chunk 抽取结构化信息——`实体（名称、类型、描述）` 与 `关系（源实体、目标实体、关系描述、权重）`，还可抽取事实性 Claim（主张/事件）及其时间区间。跨 chunk 同名实体做实体消解与合并（Canonicalization）。
3. **图谱构建（Graph Construction）**：把合并后的实体作为节点、关系作为边，构建属性图（存 NetworkX 内存图或 Neo4j / NebulaGraph 图数据库）。
4. **社区检测（Community Detection）**：使用 **Leiden 算法**（一种基于模块度最大化 Modularity Maximization 的层级社区发现算法，相比 Louvain 能避免产生内部不连通的「坏社区」）把图递归划分成多层社区：底层小社区是紧密关联的实体簇（如「武汉光谷某地块规划项目」），上层大社区是宏观主题（如「武汉市国土空间规划体系」）。
5. **社区报告生成与向量化（Community Reports）**：自底向上让每个 LLM 读取某个社区内全部实体、关系、关联原文摘要，生成一份**社区报告**（主题概述、关键发现列表、涉及核心实体、重要性评分）；再把实体描述、社区报告文本向量化存入向量库（供 Local Search 检索实体）。

### GraphRAG 在线查询：Global Search vs Local Search

- **Global Search（全局搜索，对付全局总结类问题）**：不去搜零碎原文 chunk，而是拿出全部**社区报告**做 **Map-Reduce**：
  - Map 阶段：把用户问题和一批社区报告一起发给 LLM（可并行），让它从中提取与该问题相关的要点列表，并为每个要点打重要性分数（0～100）及引用来源。不相关的报告返回空要点。
  - Reduce 阶段：把 Map 阶段收集到的所有高分要点汇总去重，交给 LLM 生成结构化的全局总结答案。
  - 意义：Map-Reduce 把超出模型单次上下文窗口的海量社区信息折叠成了可处理的全局答案，这是向量 Top-K 检索完全做不到的。
- **Local Search（局部搜索，对付具体实体相关的问题）**：先用问题向量检索最相关的**实体节点**，从图数据库扩展它们的直接邻居实体、关系边、关联的社区报告片段和原始 Text Units 原文片段，组合成上下文给 LLM 回答。
- **Drift Search（动态漂移搜索）**：结合 Global 与 Local 思想——先从社区摘要切入确定宏观方向，再顺着图关系逐步向具体实体细节「漂移」深入，适合开放式复杂探索问题。

### GraphRAG 的代价与 LightRAG 的折中

| 维度 | 传统向量 RAG | 微软 GraphRAG | LightRAG |
| --- | --- | --- | --- |
| 索引构建核心 | 切块 + Embedding | 切块 + LLM 抽实体/关系 + Leiden 社区划分 + LLM 逐社区写报告 + 向量化 | LLM 抽取实体/关系并去重（仅做一轮轻量键值摘要）+ 直接构建图 + 对实体和关系描述做向量索引 |
| 离线 Token 成本 | **低**（几乎只有 Embedding 调用费） | **极高**（实体抽取 + 每个 chunk 多轮抽取 gleaning + 成百上千个社区报告生成，通常比纯向量建库贵数十倍甚至上百倍） | **中高**（主要贵在 LLM 抽实体关系，但**省掉了海量社区报告预生成和多层更新开销**） |
| 增量更新 | 极简单（新文档切块插入向量表） | **麻烦**（新文档加入改变图拓扑，Leiden 社区边界变了，旧社区报告可能失效需重跑） | **友好**（新实体/关系直接追加合并进图和向量表，无需全局重算社区报告） |
| 擅长查询 | 具体事实片段、精确条文检索 | 全局主题归纳（Global Search）+ 关系推理（Local Search） | **双层检索**：Low-level（精确实体名及其属性细节）+ High-level（抽象主题概念、跨实体关系模式），兼顾具体查询与跨文档主题推理 |
| 延迟 | 低（几十毫秒检索 + 一次 LLM） | Local 中等；Global 较高（多次并行 Map 调用 + 一次 Reduce） | 较低（向量检索实体/关系 + 一跳邻居扩展 + 一次生成） |

LightRAG 的「双层检索」概念值得掌握：抽取实体/关系时，每个实体和关系同时带有**描述文本（生成向量）**和**关键词标签**；查询时 LLM 先从用户问题里提炼出**低层关键词**（具体名词，如「容积率上限」「光谷大道」）和**高层关键词**（抽象主题，如「城市密度管控政策影响」），分别去向量库检索具体实体节点（Low-level）与高层关系边（High-level），再带上邻居与关联原文片段生成答案。因为没有全局社区报告，LightRAG 在建库成本与增量更新上远优于经典 GraphRAG，但面对「横跨几千个节点的全局主题聚类归纳」时，预生成社区报告的 Global Search 依然有独特优势。

**工程选型结论**：
- 80% 的「查某条规定/某产品参数」场景用**混合向量检索 + Rerank** 就够，千万别为了赶时髦硬上 GraphRAG（贵、慢、难维护）。
- 真有多跳关系诉求：评估能否用**关系数据库/PostGIS SQL** 或简单图谱邻域查询（给 Agent 一个图查询工具）解决，往往比离线建 GraphRAG 更准。
- 真要上 GraphRAG：优先用**查询路由（Query Router）**——先用小模型分类问题类型，全局归纳类走社区报告 Global Search，具体事实类走混合向量 RAG，避免全局搜索的高成本覆盖所有简单查询。

## 多模态 RAG 与视觉文档检索（ColPali 思路） {#multimodal-rag}

### Vision Token：图片是怎么进大模型的？

多模态视觉语言模型（VLM，如 Qwen-VL 系列、Gemini、Claude 等）处理图像的基本原理：
1. **图像切块（Patchify）**：把图片切分成固定尺寸的小方块（如 `14×14` 或 `16×16` 像素一个 Patch），按从左到右、从上到下顺序排成序列。
2. **Patch 编码与映射**：每个小 Patch 经过视觉编码器（ViT，Vision Transformer）和投影层映射成一个与文本 Token 同一维度的向量（**Vision Token**），并注入二维位置信息。
3. **联合推理**：这些 Vision Token 序列和用户的文本 Token 序列拼在一起送入大模型主干网络做自注意力计算。

**关键认知：图片分辨率越高，切出的 Patch 越多，Vision Token 数量呈平方级膨胀**。一张 `2000×1400` 像素的高清工程图纸如果按 `28×28` 有效块切，光这一张图就消耗几千个 Token！因此生产调用 VLM 时：
- 按模型要求控制图片长边分辨率（很多模型内部会自动缩放或动态切 tile），避免盲目传 4K 原图导致 Token 费暴涨和注意力稀释。
- 整页小字文档如果直接塞原图让模型读小字，字号太小容易识别错——可做局部区域裁切放大（Region-of-Interest）后再问。

### OCR-free 结构化视觉抽取

传统 PDF/图纸解析流水线是：`PDF 解析或 OCR 识别文字坐标 → 版面分析 → 表格线检测与单元格合并还原 → 按顺序拼接纯文本 → 交给文本 LLM`。问题出在中间环节：跨页表格断行、合并单元格表头层级错乱、双栏论文左右串行、工程图上的引线标注和尺寸数字位置关系丢失。

**多模态直读（OCR-free / Vision-based Extraction）**：把 PDF 某一页渲染成高清 PNG 截图（Python 用 `pymupdf` 即 `fitz` 库 `page.get_pixmap(dpi=200)`），直接作为图片输入给 VLM，配合 JSON Schema 结构化输出抽取字段，模型靠视觉理解直接看懂表格合并关系与图面布局。

适用：发票/合同关键字段抽取、工程图纸参数表提取、扫描版历史档案数字化。不适用：单页几十列超密集大表的高精度逐格计算（VLM 也可能数错行），此类场景仍需专业表格解析工具或 OCR + VLM 双路校验。

下面是调用 OpenAI 兼容多模态接口直接读取图纸/表格截图并做 Schema 校验的代码：

```python
import base64
from pathlib import Path
from pydantic import BaseModel, Field
from openai import OpenAI

client = OpenAI(api_key="sk-xxx", base_url="https://your-multimodal-endpoint/v1")

class TableRow(BaseModel):
    item_name: str = Field(description="项目或构件名称")
    quantity: float | None = Field(description="数量数值，图中看不清则为 null，禁止猜测")
    unit: str = Field(default="", description="计量单位，如 m²、m³、根")

class ExtractedTable(BaseModel):
    title: str = Field(description="表格标题")
    rows: list[TableRow]
    uncertain_cells: list[str] = Field(default_factory=list, description="模糊或遮挡不确定的字段说明")

def image_to_data_url(image_path: str) -> str:
    b64 = base64.b64encode(Path(image_path).read_bytes()).decode("utf-8")
    return f"data:image/png;base64,{b64}"

def extract_table_from_image(image_path: str) -> ExtractedTable:
    resp = client.beta.chat.completions.parse(
        model="qwen-vl-max",  # 替换为支持结构化输出的视觉模型端点
        temperature=0,
        response_format=ExtractedTable,
        messages=[
            {"role": "system", "content": "从表格图片中精确提取表头与每一行数据。看不清的数值必须返回 null 并记入 uncertain_cells，严禁编造数字。"},
            {
                "role": "user",
                "content": [
                    {"type": "text", "text": "请提取这张表格图片的全部行数据。"},
                    {"type": "image_url", "image_url": {"url": image_to_data_url(image_path)}},
                ],
            },
        ],
    )
    return resp.choices[0].message.parsed
```

### ColPali / 视觉文档检索：免 OCR 直接检索 PDF 页面截图

传统 RAG 处理 PDF 时，「解析排版」这一步经常毁掉检索质量。后来研究者提出一个反直觉但极其有效的思路（代表工作是 **ColPali** 及其后续 Qwen-VL 系改进模型）：**不解析文字，直接把 PDF 每一页渲染成一张图片，用 VLM 直接对整张页面图片算向量 Embedding，做「图片页到问题」的检索！命中哪一页，就把那一页的原始高清图片直接塞给 VLM 回答问题。**

ColPali 的底层技术细节（面试深挖点）：
- **多向量表征（Multi-vector Embeddings）**：传统文本 Embedding 把一整页浓缩成 **1 个向量**（信息瓶颈）；ColPali 保留视觉编码器输出的**每个图像 Patch 对应的独立向量**（一页文档会产生几十到几百个 patch 向量，如 1030 个向量，每个维度较小如 128 维）。因此一张页面在向量库里存的是一个**向量矩阵（Multi-vector）**而非单个向量。
- **Late Interaction（迟交互）与 MaxSim 打分**：继承自 ColBERT 的思想——查询也编码为若干个 Query Token 向量；计算相似度时不把两边揉成单向量点积，而是对**查询的每个 Token 向量，去页面矩阵里找与它最相似的 Patch 向量（MaxSim）取最大值**，再把所有 Query Token 的最大值**求和（Sum）**得到最终相关性分数：
  `score(q, page) = Σ_{t ∈ query_tokens} max_{p ∈ page_patches} (q_t · p)`。
  这种打分保留了词与图块之间的细粒度交互，能理解页面上角落里的某个标题或某个图例与查询词的对应关系，同时避免了 Cross-Encoder 逐对全注意力的高昂在线计算成本（离线算好页面 patch 向量，在线只对 query 算一次向量再查库）。
- **存储与加速优化**：多向量库（如 Qdrant、Milvus 的多向量/ColBERT 索引、Vespa、pgvector 存数组做自定义 MaxSim 或先用均值池化成单向量粗排再精排）支持多向量检索；为了压缩存储体积，工程上常对 patch 向量做**层次化池化/聚类合并（Hierarchical Pooling）**，把上千 patch 压缩到几十~一两百个向量，精度几乎不掉但存储省好几倍。

**视觉文档 RAG 的完整架构**：
```text
离线：PDF 逐页渲染为 PNG → 原图存对象存储(OSS/MinIO，路径写元数据) → ColPali/多模态Embedding 模型编码页面 Patch 向量入库
在线：用户问题 → 编码为查询向量 → 多向量检索命中 Top-3 页面 ID → 取出这 3 页的原始 PNG 图片 → 连同问题交给 VLM 生成带页码引用的回答
```
优势：彻底规避扫描件 OCR 错误、跨栏阅读顺序错乱、图表信息丢失；对排版复杂的财报、论文、GIS 图集效果惊艳。代价：每页向量数多于纯文本单向量方案（需多向量索引或池化），且把多页高清图传给 VLM 生成时输入 Token 比纯文本多，所以检索阶段精准选出 Top 3～5 页尤其重要。

## BGE-M3 多模式 Embedding 与向量模型微调 {#bge-m3-embedding}

### BGE-M3 的「M3」含义与稠密+稀疏+多向量

**BGE-M3**（智源 BAAI 开源）是中文与多语言 RAG 场景最常用的开源 Embedding 模型之一。`M3` 代表三个 Multi-：
1. **Multi-Linguality（多语言性）**：支持 100 多种语言，跨语言检索（中文问题搜英文文档）能力强，且开源可私有化部署（数据不出内网）。
2. **Multi-Functionality（多功能性 / 多检索模式）**：**同一个模型一次前向计算可输出三种检索表征**：
   - **Dense（稠密向量）**：常规 `1024` 维向量，抓语义相似度。
   - **Sparse（稀疏词项权重，Lexical Weights）**：为输入文本中的词项预测重要性权重（类似学习型 BM25，未出现词权重为 0），输出词表 ID 与权重的稀疏映射。相比传统 BM25 不会漏掉同义词权重，且保留了精确词项匹配能力（搜编码、专有名词准）。
   - **Multi-Vector（多向量，ColBERT 式）**：为每个 Token 输出一个细粒度向量用于迟交互 MaxSim 精排（类似上面讲的 ColPali 思路的文本版）。
   - 三种分数还能线性组合（如 `0.6 * Dense + 0.3 * Sparse + 0.1 * Multi-Vector`），或者用 RRF 融合。
3. **Multi-Granularity（多粒度）**：支持最长 **8192 Token** 输入，短到一句话查询、长到一个长段落都能编码。

**工程意义**：以前做混合检索要同时维护 Milvus（向量）和 Elasticsearch/OpenSearch（BM25 + 分词插件），中文分词器词典维护很头疼。使用 BGE-M3 的 **Dense + Sparse** 双路输出，可以直接存入支持稀疏+稠密混合检索的 Milvus/Qdrant，或在 PostgreSQL 中同时用 `pgvector` 存稠密向量、用稀疏向量列/pg_bm25 做精确检索，减轻多中间件运维负担。

### 什么时候微调 Embedding 模型？怎么微调？

通用 Embedding 模型在互联网文本上训练，遇到**行业黑话或企业内部术语**时会把语义理解偏（例如 GIS 领域里「飞地」「宗地」「图斑」的细微区别，或者医疗/电力领域专有缩写，通用模型向量区分度不够）。当混合检索 + Rerank 调到头召回率仍不达标，且错例主要是「领域语义理解偏差」时，考虑微调 Embedding（微调 Rerank 模型同理，见 [RAG 基础调优](/ai/rag-agent#rag)）。

- **核心原理：对比学习（Contrastive Learning）与 InfoNCE 损失**：一个 batch 里放 N 组「查询 Q + 正样本段落 P+」配对，把 `(Q, P+)` 在向量空间的余弦距离拉近，把 Q 与同 batch 其他段落（以及专门的**难负样本 Hard Negatives**）的距离推远。
- **数据格式（三元组 Triplets）**：`{"query": "...", "pos": ["相关段落原文"], "neg": ["相似但不相关的段落1", "..."]}`。
- **成败关键：难负样本挖掘（Hard Negative Mining）**：如果只拿随机无关段落当负样本（太简单），模型学不到精细边界。必须用当前未微调的 Embedding 模型先召回 Top-20 相似段落，剔除真正正确的段落，剩下的「看起来很像但答案不对」的段落就是最有训练价值的难负样本。
- **数据合成**：领域标注数据少时，可用强 LLM 对文档段落反推生成 3～5 个「用户可能会问的问题」作为伪 Query，配合原文段落做正样本、检索难负例。
- **微调成本与工具**：Embedding 模型参数量通常只有 0.5B～1B，一张 24G 显存的消费级/单卡 GPU 用 LoRA 或全量微调几小时就能跑完（可用 FlagEmbedding 的 `finetune` 脚本或 sentence-transformers 的 `SentenceTransformerTrainer`）。微调后必须在独立的评测集上验证 Recall@K / NDCG@10 提升且没有过拟合，再替换线上模型——**注意换 Embedding 模型必须全库重建索引**（不同模型的向量空间不兼容，混在一个表里检索完全失效）。

## 混合检索与 RRF 融合完整实现 {#hybrid-rrf-code}

在生产环境，向量检索走 `pgvector` 或向量库 API，BM25 走 Elasticsearch/OpenSearch（或 PG `tsvector`/`pg_bm25`）。两路返回的是各自体系的分数（向量余弦相似度范围在 -1~1 且分布随模型而变；BM25 分数从 0 到几十不等，**直接把原始分数相加没有意义**）。RRF（Reciprocal Rank Fusion）只使用排名不用原始分：

`RRF(d) = Σ_{i ∈ 检索路} weight_i / (k + rank_i(d))`
其中 `rank_i(d)` 从 1 开始计数，`k` 是平滑常数（标准默认 **60**，防止排名第 1 和第 5 的差距被拉得过大），未在某路结果中出现的文档该路贡献为 0。

下面是**无需安装第三方包即可运行**的纯 Python 完整演示，实现了中文 bigram 分词的简化 BM25 检索、余弦稠密检索（可替换为真实 API）、元数据过滤与带权 RRF 融合：

```python
import math
import re
from collections import Counter

# 模拟文档库（生产替换为 PostgreSQL/pgvector + Elasticsearch 的真实查询）
DOCS = [
    {"id": "doc1", "text": "CGCS2000 国家大地坐标系的 EPSG 代码是 4490，经纬度单位为度", "city": "全国", "year": 2018},
    {"id": "doc2", "text": "Web Mercator 投影 EPSG:3857 使用米作为平面坐标单位，不能用于直接计算真实面积", "city": "全国", "year": 2010},
    {"id": "doc3", "text": "武汉市东湖高新区 2024 年建设用地容积率控制规范说明", "city": "武汉", "year": 2024},
    {"id": "doc4", "text": "成都市高新区国土空间规划容积率与建筑密度管控要求", "city": "成都", "year": 2024},
]

def tokenize(text: str) -> list[str]:
    """中英混合简易分词：英文单词/数字整词提取，中文提取单字与相邻双字（bigram）提高召回。"""
    tokens = re.findall(r"[a-zA-Z]+|\d+(?:\.\d+)?", text.lower())
    chinese_chars = re.findall(r"[一-龥]", text)
    tokens.extend(chinese_chars)
    tokens.extend(chinese_chars[i] + chinese_chars[i + 1] for i in range(len(chinese_chars) - 1))
    return tokens

class SimpleBM25:
    """纯 Python 实现的经典 Okapi BM25（用于演示排序原理；生产建议 ES 或专用 C++ 库）。"""
    def __init__(self, corpus: list[list[str]], k1: float = 1.5, b: float = 0.75):
        self.k1, self.b = k1, b
        self.doc_freqs = [Counter(doc) for doc in corpus]
        self.doc_lens = [len(doc) for doc in corpus]
        self.avgdl = sum(self.doc_lens) / max(len(self.doc_lens), 1)
        df = Counter()
        for doc in corpus:
            for term in set(doc):
                df[term] += 1
        n = len(corpus)
        # 使用非负平滑 IDF（标准 BM25 常见改进形式）
        self.idf = {term: math.log(1 + (n - freq + 0.5) / (freq + 0.5)) for term, freq in df.items()}

    def search(self, query: str, top_k: int = 5) -> list[tuple[str, float]]:
        """返回 [(doc_index_str, score), ...] 按分数降序。传入外部维护的文档 id 列表映射。"""
        scores = []
        q_terms = Counter(tokenize(query))
        for idx, tf_counter in enumerate(self.doc_freqs):
            score = 0.0
            dl = self.doc_lens[idx]
            for term, qf in q_terms.items():
                tf = tf_counter.get(term, 0)
                if tf == 0 or term not in self.idf:
                    continue
                denom = tf + self.k1 * (1 - self.b + self.b * dl / self.avgdl)
                score += self.idf[term] * (tf * (self.k1 + 1) / denom) * qf
            scores.append((idx, score))
        scores.sort(key=lambda x: x[1], reverse=True)
        return scores[:top_k]

def cosine_similarity(vec_a: list[float], vec_b: list[float]) -> float:
    dot = sum(a * b for a, b in zip(vec_a, vec_b))
    norm_a = math.sqrt(sum(a * a for a in vec_a))
    norm_b = math.sqrt(sum(b * b for b in vec_b))
    return dot / (norm_a * norm_b) if norm_a and norm_b else 0.0

def reciprocal_rank_fusion(ranked_lists: list[list[str]], weights: list[float] | None = None, k: int = 60) -> list[tuple[str, float]]:
    """RRF 核心算法：输入多个已按分数降序排好的 doc_id 列表（排第 1 的放最前面）。"""
    if weights is None:
        weights = [1.0] * len(ranked_lists)
    rrf_scores: dict[str, float] = {}
    for doc_list, w in zip(ranked_lists, weights):
        for rank, doc_id in enumerate(doc_list, start=1):  # 排名从 1 开始
            rrf_scores[doc_id] = rrf_scores.get(doc_id, 0.0) + w / (k + rank)
    return sorted(rrf_scores.items(), key=lambda x: x[1], reverse=True)

def hybrid_search_demo(query: str, query_embedding: list[float], doc_embeddings: dict[str, list[float]],
                       city_filter: str | None = None, top_k: int = 5) -> list[dict]:
    """完整混合检索示例：先做元数据过滤 → 两路并行召回 → RRF 融合。"""
    # 1. 元数据过滤（重要：先过滤再检索或索引内过滤，防止把外城市结果塞进 Top-K）
    valid_ids = [d["id"] for d in DOCS if city_filter is None or d["city"] in (city_filter, "全国")]
    valid_docs = [d for d in DOCS if d["id"] in valid_ids]

    # 2. 稠密向量检索（对过滤后的候选集计算余弦相似度；生产由向量库 ANN 索引完成）
    vec_ranked = sorted(
        valid_ids,
        key=lambda doc_id: cosine_similarity(query_embedding, doc_embeddings[doc_id]),
        reverse=True,
    )[:20]

    # 3. BM25 稀疏检索（在过滤后的语料上打分）
    bm25 = SimpleBM25([tokenize(d["text"]) for d in valid_docs])
    bm25_ranked = [valid_docs[idx]["id"] for idx, _score in bm25.search(query, top_k=20) if _score > 0]

    # 4. RRF 融合两路排名
    fused = reciprocal_rank_fusion([vec_ranked, bm25_ranked], weights=[1.0, 1.0], k=60)
    doc_map = {d["id"]: d for d in DOCS}
    return [{**doc_map[doc_id], "rrf_score": round(score, 5)} for doc_id, score in fused[:top_k]]

if __name__ == "__main__":
    # 模拟 Embedding 向量（实际调用 BGE-M3 或 Embedding API 获取向量）
    fake_vecs = {"doc1": [1, 0, 0], "doc2": [0.9, 0.1, 0], "doc3": [0, 1, 0], "doc4": [0, 0, 1]}
    results = hybrid_search_demo("EPSG 4490 坐标单位", [1, 0, 0], fake_vecs)
    print(results)
```

### Cross-Encoder Rerank 实战用法

粗排（向量 + BM25）保证**高召回**（先捞出 30～50 条候选），精排（Rerank）保证**高精度**（把最相关的 3～5 条挑出来给 LLM）。

**原理回顾**：向量双塔（Bi-Encoder）各自编码 Query 和 Doc，交互只有一次最后的点积；**Cross-Encoder（交叉编码器）把 `[Query, Doc]` 拼成一条序列输入 Transformer，所有 Token 之间做全注意力交互**，最后用一个分类头输出一个相关性 logit/score。代价是每对 `(Q, Doc)` 都要单独跑一次模型，所以绝不能对全库 100 万条跑，只对粗排的 Top 30～50 跑。

真实 Python 调用（`sentence-transformers` 库，支持本地加载开源 `BAAI/bge-reranker-v2-m3`）：

```python
# 安装：uv pip install sentence-transformers torch
# 首次运行会自动从 HuggingFace 下载模型（内网环境可提前下载模型权重放到本地目录路径加载）
from sentence_transformers import CrossEncoder

# device="cuda" 有 GPU 时推理快几十倍；CPU 也能跑小批量精排
reranker = CrossEncoder("BAAI/bge-reranker-v2-m3", max_length=512, device="cuda")

def rerank_documents(query: str, candidates: list[dict], top_n: int = 4) -> list[dict]:
    if not candidates:
        return []
    # Cross-Encoder 要求输入为 (query, document) 二元组列表
    pairs = [(query, doc["text"]) for doc in candidates]
    # predict 返回每个 pair 的分数；bge-reranker-v2-m3 默认原始 logit 分数，非严格 [0,1] 概率
    scores = reranker.predict(pairs, batch_size=16)

    for doc, score in zip(candidates, scores):
        doc["rerank_score"] = float(score)

    # 按精排分数从高到低排序
    ranked = sorted(candidates, key=lambda d: d["rerank_score"], reverse=True)
    # 阈值过滤：若最高分极低（说明都不相关），可在此短路触发拒答，不拿垃圾喂 LLM
    return ranked[:top_n]

# 若生产使用 vLLM / TEI / Xinference 部署的 Rerank HTTP 服务（兼容 Jina / Cohere rerank 接口）：
# POST {base_url}/rerank  Body: {"model": "bge-reranker-v2-m3", "query": query, "documents": [d["text"] for d in candidates], "top_n": 4}
# 返回 results 列表含 index 与 relevance_score，注意 relevance_score 通常是 sigmoid 归一化后的概率分。
```

注意区分分数尺度：`bge-reranker-v2-m3` 在 `sentence-transformers` 里 `predict()` 默认输出原始 logit（正值偏相关、负值偏不相关，具体阈值要用自己的标注集标定，不要盲信网上的固定 0.5）；而通过 Cohere/Jina 兼容的 HTTP `/rerank` 接口返回的 `relevance_score` 往往已经过了 sigmoid 压缩到 `0~1`。

## RAG 评测体系与自动化评测流水线 {#rag-eval-pipeline}

没有评测集的 RAG 调优就是「闭眼调参」。生产级评测分两层：**检索层指标**（用精确的段落 ID 标注算，不依赖 LLM 裁判，便宜且绝对客观）和**生成层指标**（RAGAS 或 LLM-as-Judge 评估回答质量）。

### 1. 检索层核心指标公式

假设测试集中某条问题的标准相关文档 ID 集合为 `Rel`，系统检索排序返回的前 K 个文档列表为 `TopK = [d_1, d_2, ..., d_K]`：

- **Recall@K（召回率）**：前 K 条里包含的相关文档数占所有相关文档总数的比例。公式：`Recall@K = |TopK ∩ Rel| / |Rel|`。如果每条问题只标了 1 个正确段落，Recall@5 就退化为「正确段落是否出现在前 5 名里」。它回答：「该捞回来的捞回来了没有？」
- **Precision@K（精确率）**：前 K 条里相关文档占比 `|TopK ∩ Rel| / K`。它回答：「塞给大模型的上下文里噪声多不多？」K 越大 Precision 天然越低。
- **MRR@K（平均倒数排名，Mean Reciprocal Rank）**：只看**第一个**相关文档排在第几位。排名 `rank` 处首次命中时得分为 `1 / rank`（第 1 名得 1 分，第 2 名得 0.5 分，前 K 都没命中得 0 分），对所有测试问题取平均。适合「只关心第一条对不对」的精确问答场景。
- **NDCG@K（归一化折损累计增益）**：考虑**多个相关文档的相关程度分级（如 0=无关、1=相关、2=高度相关）以及排序位置折损**。单条贡献 `DCG@K = Σ_{i=1}^{K} (2^{rel_i} - 1) / log2(i + 1)`，再除以理想排序（把最相关的排最前）的 `IDCG@K` 得到 `[0, 1]` 区间的 NDCG。它衡量**整个排序列表的质量**，是最全面的检索排序指标。

### 2. 生成层指标与 LLM-as-Judge 陷阱

- **Faithfulness（忠实度 / 抗幻觉核心指标）**：评估答案中的事实陈述是否能被检索到的上下文支撑。标准计算流程分两步：① 让 LLM 把生成答案拆解成独立的**原子事实陈述（Claims）**列表（如「武汉 2024 年容积率上限为 3.0」拆成一句话一个事实）；② 让 LLM 逐条判断每条 Claim 在给定 Context 中能否找到依据（支持=1，不支持=0），`Faithfulness = 被支撑的 Claim 数 / 总 Claim 数`。注意：如果答案合理拒答「根据资料无法确认」，这条应单独标为「正确拒答」计入业务指标，不要误判为 0 分。
- **Answer Relevance（答案相关性）**：生成的答案是否正面回答了用户问题（有没有答非所问、只回答了一半、夹杂无关废话）。常用评估方式：让 LLM 根据生成的答案反向生成 3 个问题，算反向问题与原问题的 Embedding 相似度均值。
- **Context Precision / Context Recall**：Context Precision 衡量检索回来的上下文里相关片段的占比及排序是否靠前；Context Recall 衡量标准答案（ground truth）所需的事实点中有多少能在检索上下文里找到（检验检索完整性）。

**LLM-as-Judge（用大模型当裁判）的常见坑与规避方法**：
1. **位置偏差（Position Bias）**：比较答案 A 和 B 时，裁判模型倾向于选排在前面的（或更后面的）那个。规避：交换 A/B 顺序跑两次，只有两次结论一致才采信（Pairwise 评测必做）。
2. **长度偏见（Verbosity Bias）**：模型天然给更长、排版更漂亮、分点更多的答案打高分，哪怕长答案是在啰嗦跑题。规避：设计评分标准 Rubric 时明确写「不因答案更长或排版更精美而加分，只评估准确性与覆盖度」，并给出 1、3、5 分的具体锚点示例。
3. **自我偏好（Self-Preference）**：用 GPT 系列模型当裁判去评 GPT 自己生成的答案，分数会偏高。规避：用异构旗舰模型当裁判（如生成用 DeepSeek，评测用不同厂商强模型），或对关键指标做**人工抽样校准**——找领域专家标注 100～200 条样本，计算 Judge 打分与人类打分的皮尔逊相关系数或 Cohen's Kappa 一致性系数，相关系数低于 0.7 说明 Judge Prompt 要重调。
4. **评分漂移**：每次评测模型升级或 Judge Prompt 一改，历史分数就不可比。规避：固定 Judge 模型快照版本、`temperature=0`、Judge Prompt 纳入 Git 版本控制，每次出报告附带配置哈希。

### 3. 自动化评测流水线完整代码

下面实现一套可直接跑在本地测试集上的离线评测脚本：前半部分精确计算 Recall@K、MRR@K、NDCG@K（纯 Python 零依赖），后半部分用 LLM 抽取原子事实并核算 Faithfulness，最后输出 JSON 报告并支持 CI 阈值门禁（指标低于阈值退出码非零，拦截上线）：

```python
import json
import math
from pathlib import Path
from pydantic import BaseModel
from openai import OpenAI

client = OpenAI(api_key="sk-xxx", base_url="https://api.deepseek.com")

# ---------------- 1. 纯 Python 检索指标计算 ----------------

def recall_at_k(retrieved_ids: list[str], relevant_ids: set[str], k: int = 5) -> float:
    if not relevant_ids:
        return 1.0
    hit = len(set(retrieved_ids[:k]) & relevant_ids)
    return hit / len(relevant_ids)

def mrr_at_k(retrieved_ids: list[str], relevant_ids: set[str], k: int = 10) -> float:
    for rank, doc_id in enumerate(retrieved_ids[:k], start=1):
        if doc_id in relevant_ids:
            return 1.0 / rank
    return 0.0

def ndcg_at_k(retrieved_ids: list[str], rel_grades: dict[str, int], k: int = 10) -> float:
    """rel_grades: {doc_id: 相关度等级(0~3)}，支持多级相关度；未在字典中的 doc_id 视为 0。
    DCG 标准公式：第 idx 位（1-based）贡献为 (2^rel - 1) / log2(idx + 1)。
    """
    dcg = sum(
        (2 ** rel_grades.get(doc_id, 0) - 1) / math.log2(idx + 1)
        for idx, doc_id in enumerate(retrieved_ids[:k], start=1)
        if rel_grades.get(doc_id, 0) > 0
    )
    ideal_rels = sorted(rel_grades.values(), reverse=True)[:k]
    idcg = sum((2 ** r - 1) / math.log2(idx + 1) for idx, r in enumerate(ideal_rels, start=1) if r > 0)
    return dcg / idcg if idcg > 0 else 0.0

# ---------------- 2. LLM-as-Judge 忠实度评测 ----------------

class ClaimsExtraction(BaseModel):
    claims: list[str]

class ClaimVerification(BaseModel):
    supported: list[bool]  # 与输入 claims 顺序一一对应，True=上下文可支撑

def evaluate_faithfulness(answer: str, context_texts: list[str]) -> float:
    """提取答案原子事实并逐条核对上下文支撑情况，返回 0~1 忠实度分数。"""
    if not answer.strip():
        return 1.0
    context = "\n\n".join(f"[片段{i+1}] {t}" for i, t in enumerate(context_texts))

    # 第一步：拆解原子事实（拒答/无事实陈述时直接给满分）
    c_resp = client.beta.chat.completions.parse(
        model="deepseek-chat",
        temperature=0,
        response_format=ClaimsExtraction,
        messages=[
            {"role": "system", "content": (
                "把用户答案拆解为独立、可验证的原子事实陈述列表（保留数字、单位、实体名）。"
                "如果答案只是明确说明『资料中没有相关信息/无法确认』而没有编造具体事实，返回空列表 claims=[]。"
            )},
            {"role": "user", "content": answer},
        ],
    )
    claims = c_resp.choices[0].message.parsed.claims if c_resp.choices[0].message.parsed else []
    if not claims:
        return 1.0  # 正确拒答不产生幻觉，视为忠实

    # 第二步：逐条核对上下文支撑
    v_resp = client.beta.chat.completions.parse(
        model="deepseek-chat",
        temperature=0,
        response_format=ClaimVerification,
        messages=[
            {"role": "system", "content": "判断每条事实是否被给定上下文直接或间接逻辑支撑。只能依据上下文，不能用你的外部常识。返回的布尔数组长度必须与 claims 数量完全一致。"},
            {"role": "user", "content": f"上下文：\n{context}\n\n待核查事实列表：\n" + "\n".join(f"{i+1}. {c}" for i, c in enumerate(claims))},
        ],
    )
    supported = v_resp.choices[0].message.parsed.supported if v_resp.choices[0].message.parsed else []
    if len(supported) != len(claims):
        raise RuntimeError("裁判模型返回的判定数组长度与 claims 不一致，该样本标记为评测失败需重试")
    return sum(1 for s in supported if s) / len(claims)

# ---------------- 3. 评测集格式与执行主流程 ----------------

# 测试集 golden_dataset.jsonl 每行 JSON 示例：
# {"id": "q1", "query": "武汉容积率规范", "relevant_ids": ["chunk_102", "chunk_105"], "rel_grades": {"chunk_102": 3, "chunk_105": 1}}
# rag_pipeline_fn(query) 约定返回 {"retrieved_ids": [...], "context_texts": [...], "answer": "..."}

def run_evaluation(golden_path: str, rag_pipeline_fn, top_k: int = 5) -> dict:
    records = [json.loads(line) for line in Path(golden_path).read_text(encoding="utf-8").splitlines() if line.strip()]
    results = []
    for item in records:
        out = rag_pipeline_fn(item["query"])
        rel_set = set(item["relevant_ids"])
        r_k = recall_at_k(out["retrieved_ids"], rel_set, k=top_k)
        mrr = mrr_at_k(out["retrieved_ids"], rel_set, k=top_k)
        ndcg = ndcg_at_k(out["retrieved_ids"], item.get("rel_grades", {d: 1 for d in rel_set}), k=top_k)
        faith = evaluate_faithfulness(out["answer"], out["context_texts"])
        results.append({"id": item["id"], "recall": r_k, "mrr": mrr, "ndcg": ndcg, "faithfulness": faith})

    n = max(len(results), 1)
    summary = {
        "count": len(results),
        f"recall@{top_k}": round(sum(r["recall"] for r in results) / n, 4),
        f"mrr@{top_k}": round(sum(r["mrr"] for r in results) / n, 4),
        f"ndcg@{top_k}": round(sum(r["ndcg"] for r in results) / n, 4),
        "faithfulness": round(sum(r["faithfulness"] for r in results) / n, 4),
        "details": results,
    }
    return summary

def check_gates(summary: dict, thresholds: dict[str, float]) -> bool:
    """CI 门禁：任意核心指标低于设定基线阈值则返回 False，阻断合并/上线。"""
    ok = True
    for metric, min_val in thresholds.items():
        actual = summary.get(metric, 0.0)
        passed = actual >= min_val
        print(f"[{'PASS' if passed else 'FAIL'}] {metric}: {actual:.4f} (要求 >= {min_val:.4f})")
        ok = ok and passed
    return ok
```

### 如何构建与维护 Golden Dataset（黄金测试集）

- **规模与来源**：初期 100～200 条高质量标注题即可开始发挥门禁作用。题目来源三类：① 业务方/用户真实提问日志中高频问题；② 历史线上 Bad Case（线上答错一题，脱敏后立刻补进测试集回归，防止下次改 Prompt 又犯同样的错——这叫回归测试集）；③ 用 LLM 基于已有文档段落反向合成候选问题再由人工审核润色（合成题容易过于书面化、用词与原文完全重合导致高估检索召回率，必须人工改写加入口语、简称和错别字）。
- **分层标注难度**：简单事实直查（60%）、多条件过滤或跨段落综合（25%）、知识库中根本没有答案需要拒答的「陷阱题/越界题」（15%）。**很多团队只测前两类，上线后用户一追问超纲问题模型就瞎编，加入越界题能直接考核拒答准确率与幻觉率**。
- **对照实验驱动迭代**：每次改动（换 Chunk 大小 300→500、加不加 Rerank、开不开 HyDE、换 Embedding 模型）固定其他变量跑一遍流水线，对比四项指标的绝对变化与延迟/P95 耗时。检索层 Recall@K 没提升时，换生成 Prompt 往往只是白折腾。

相关自测题见 [进阶 RAG、Spring AI 与生产级 Agent 专题](/interview/frontend-ai/ai-rag-java-prod-plus)。
