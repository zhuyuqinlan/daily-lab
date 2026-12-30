---
title: 上下文工程、记忆系统与 Agent Skills
updated: '2026-12-30'
description: Context Engineering 四大操作（Write/Select/Compress/Isolate）、记忆分层与冲突遗忘、Agent Skills 开放规范与渐进式披露、Skills vs MCP vs Function Calling、长任务 HITL 可靠性与模型路由。
---

# 上下文工程、记忆系统与 Agent Skills

提示词工程（Prompt Engineering）解决的是「单条指令怎么写得更清楚」，而上下文工程（Context Engineering）解决的是「在模型每一次推理的那一刻，往有限的上下文窗口里放哪些信息、以什么顺序和粒度放」。当 Agent 运行步数从 3 步变成 50 步、工具返回从几百字变成几十 KB 日志时，决定成败的往往不是模型智商，而是上下文是否被噪声淹没。

本篇衔接 [Token 与上下文窗口基础](/ai/fundamentals#llm-basics) 与 [Agent 工作原理](/ai/rag-agent#agent-loop)，聚焦上下文工程、长期记忆、2026 年快速普及的 Agent Skills 规范，以及长任务可靠性与模型路由。

## 上下文工程：Write、Select、Compress、Isolate {#context-engineering}

行业通用的上下文工程框架把上下文管理拆成四个动词：

| 操作 | 核心动作 | 典型实现手段 | 解决的问题 |
| --- | --- | --- | --- |
| **Write（写入）** | 把信息写到上下文窗口之外 | Scratchpad 草稿本、结构化 `state` 状态对象、临时文件系统（如 `notes.md`、`plan.json`） | 防止关键中间结论随消息截断丢失；避免所有中间数据都挤在对话历史里 |
| **Select（选择）** | 按需拉取相关信息进窗口 | RAG 检索文档、工具检索（Tool RAG，只传 Top-5 工具 Schema）、按当前阶段加载对应 Skill | 工具过多导致选错工具、上下文信噪比下降 |
| **Compress（压缩）** | 缩减已有上下文 Token 量 | 历史消息滚动摘要（Summarization）、工具结果裁剪（Context Pruning / Compaction）、观察掩码（Observation Masking） | 多轮 ReAct 上下文线性膨胀、Token 成本平方级增长 |
| **Isolate（隔离）** | 把上下文拆到互不干扰的独立空间 | 子 Agent 独立上下文窗口（Sub-agent Context Isolation）、多线程会话隔离、沙箱进程隔离 | 子任务海量探索日志污染主 Agent 的决策上下文 |

### 为什么长任务上下文会「劣化」

1. **Lost in the Middle（迷失在中间）**：模型对上下文开头（系统指令）和结尾（最新用户输入/最新工具结果）的注意力最强，夹在十几万 Token 中间的关键约束容易被忽略。
2. **Context Poisoning（上下文中毒）**：一次错误判断或幻觉结论写入历史后，后续每一轮模型都会把它当成「已知事实」继续推理，错误不断放大。
3. **Context Distraction（上下文分心）**：历史里堆积了大量早期失败的工具调用和报错堆栈，模型倾向于模仿这些历史模式反复重试同一个失败动作。
4. **前缀缓存与 KV Cache 失效**：如果每轮都把历史摘要重写一遍并放在 System Prompt 最前面，或频繁在消息列表头部插入动态时间戳，会让模型服务端的前缀缓存（Prefix Cache）失效，导致首 Token 延迟（TTFT）和输入计费上升。**稳定不变的系统指令放最前、易变内容放最后、追加式写入而非修改前文**是保护缓存的基本原则。

### 隔离与写入的工程范式：外置状态文件

长任务编码或调研 Agent 常采用「文件即记忆」模式：Agent 维护一个结构化的 `plan.md`（目标、已完成步骤、未决问题、关键文件路径），把大段搜索日志写入磁盘文件，只在对话上下文里保留结论摘要和文件路径指针。主 Agent 需要细节时再按需读取对应片段。这与 [多 Agent 协作](/ai/rag-agent#multi-agent) 中的 Supervisor 模式天然契合——子 Agent 在独立上下文里读 20 个文件，最终只向主 Agent 返回 500 字结构化结论，主 Agent 上下文保持干净。

## 历史压缩与上下文预算实战 {#context-compression}

常见的三种压缩手段各有适用边界，不能无脑一把梭「全部交给 LLM 总结」：

- **滑动窗口截断（Sliding Window）**：只保留最近 N 条消息。风险是把成对的 `assistant(tool_calls)` 和 `tool` 消息从中间切断，触发模型 API 报 400 错误（协议要求每个 tool 结果必须有对应的 assistant tool_calls 前置消息）。截断时必须以「完整工具调用回合」为最小单位。
- **观察掩码（Observation Masking）**：不调用 LLM，纯代码处理。把较早的 `tool` 消息内容替换为 `[历史工具输出已省略，原长度 8420 字符，可通过 read_file 重新读取]`，只保留最近 K 轮工具输出原文。确定性高、零额外 Token 成本，适合编码 Agent 的日志清理。
- **滚动摘要（Rolling Summary）**：调用便宜的小模型把旧对话压缩成结构化摘要（固定保留：用户目标、硬约束条件、已确认事实、未完成任务清单），替换旧历史。**硬约束（如「预算不超过 5000 元」「禁止删除生产表」）必须放在独立的 pinned_constraints 字段中原样保留，绝不交给摘要模型自由概括**——自由摘要最容易丢的就是否定性约束。

下面是一个可直接嵌入 ReAct 循环的上下文压缩器实现，组合了观察掩码、成对截断保护与结构化约束保留：

```python
import json
from openai import OpenAI

client = OpenAI(api_key="sk-xxx", base_url="https://api.deepseek.com")

def mask_old_tool_outputs(messages: list[dict], keep_recent_turns: int = 4) -> list[dict]:
    """观察掩码：把较早的 tool 结果替换为简短占位符，保留最近几轮原文。"""
    tool_indices = [i for i, m in enumerate(messages) if m.get("role") == "tool"]
    # 需要掩码的旧 tool 消息下标（排除末尾 keep_recent_turns 个工具输出）
    cutoff_set = set(tool_indices[:-keep_recent_turns]) if len(tool_indices) > keep_recent_turns else set()

    masked = []
    for i, m in enumerate(messages):
        if i in cutoff_set:
            old_len = len(str(m.get("content", "")))
            masked.append({**m, "content": f"[旧工具输出已省略，原长度 {old_len} 字符；如需详情请重新调用工具]"})
        else:
            masked.append(m)
    return masked

def safe_trim_pairs(messages: list[dict], max_messages: int) -> list[dict]:
    """安全滑动截断：保留首条 system 消息，确保截断后不会遗留孤立的 tool 消息。"""
    if len(messages) <= max_messages:
        return messages
    head = [messages[0]] if messages and messages[0].get("role") == "system" else []
    tail = messages[-(max_messages - len(head)):]
    # 从尾部向前丢弃开头的孤立 tool 消息（它们对应的 assistant tool_calls 已被裁掉）
    while tail and tail[0].get("role") == "tool":
        tail.pop(0)
    return head + tail

def summarize_old_history(old_messages: list[dict], pinned_constraints: list[str]) -> str:
    """调用小模型对早期对话做结构化摘要，硬约束通过 pinned_constraints 独立保留。"""
    # 过滤掉纯工具细节，只把用户与助手的文字交流交给摘要模型
    text_lines = []
    for m in old_messages:
        if m.get("role") in ("user", "assistant") and m.get("content"):
            text_lines.append(f"{m['role']}: {m['content']}")
    dialogue_text = "\n".join(text_lines)

    resp = client.chat.completions.create(
        model="deepseek-chat",
        temperature=0,
        messages=[
            {"role": "system", "content": (
                "将对话压缩为结构化 JSON，字段：goal(用户目标)、facts(已确认关键事实数组)、"
                "decisions(已做决策数组)、pending(未完成事项数组)。只输出 JSON，不要遗漏数字与专有名词。"
            )},
            {"role": "user", "content": dialogue_text},
        ],
    )
    summary_json = resp.choices[0].message.content or "{}"
    # 硬约束原样注入，绝不依赖摘要模型概括（结构化字段可直接给下游程序读取）
    return json.dumps({
        "pinned_constraints": pinned_constraints,
        "summary": json.loads(summary_json),
    }, ensure_ascii=False)

def build_compacted_messages(system_prompt: str, old_messages: list[dict], pinned_constraints: list[str]) -> list[dict]:
    summary_text = summarize_old_history(old_messages, pinned_constraints)
    return [
        {"role": "system", "content": system_prompt},
        {"role": "user", "content": f"[早期上下文压缩存档，请严格遵循其中约束]\n{summary_text}"},
        {"role": "assistant", "content": "已理解历史存档与所有约束条件，将继续执行任务。"},
    ]
```

生产环境推荐按顺序触发降级策略：先掩码旧工具输出（零成本）→ 仍超预算（如达到模型窗口 70%）再触发滚动摘要 → 最后才做安全窗口截断。

## 记忆系统：短期记忆、长期记忆三类与存储 {#memory-system}

Agent 的记忆（Memory）和 RAG 知识库有本质区别：RAG 存的是**领域共享的静态文档资料**（如规范条文、产品手册），记忆存的是**特定用户或特定 Agent 在交互过程中产生的经验与状态**（如「该用户偏好公制单位」「上次执行某 SQL 因权限不足失败」）。

### 记忆分层模型

| 记忆类型 | 生命周期 | 内容举例 | 存储介质 | 检索方式 |
| --- | --- | --- | --- | --- |
| **工作记忆 / 短期记忆（Working / Short-term Memory）** | 单次会话（Session）或单次任务运行 | 当前 `messages` 对话历史、当前计划步骤、已查到的中间变量 `state` | 内存字典、Redis（设 TTL）、LangGraph Checkpointer（Postgres/SQLite） | 直接按会话 ID 全量或窗口读取 |
| **语义记忆（Semantic Memory）** | 长期、跨会话 | 用户画像与偏好（「习惯使用 EPSG:4490 坐标系」）、领域事实、实体关系 | 关系数据库（PostgreSQL JSONB）+ 向量库（pgvector / Milvus） | 按 `user_id` 过滤 + 向量相似度检索 |
| **情景记忆（Episodic Memory）** | 长期、跨会话 | 过去发生的具体事件与任务轨迹（「2026-10-12 处理订单 A 时先调用了退款接口再发通知」） | 时序数据库 / PostgreSQL 事件表 + 向量索引 | 按时间范围 + 语义相似度检索相似历史案例 |
| **程序性记忆（Procedural Memory）** | 长期、跨会话 | 怎么做事的技能、规则、工作流与 SOP（如「代码审查五步清单」） | Agent Skills（`SKILL.md`）、Prompt 模板库、MCP Prompts | 按任务类型或技能描述匹配激活 |

把长期记忆粗暴等同于「把聊天记录全部塞进向量库」是常见误区：用户随口说的一句客套话也会被检索出来污染上下文。长期记忆的核心是**提取（Extraction）出有持久价值的结构化条目**，而非原始对话堆积。

## 记忆写入、冲突解决与遗忘策略 {#memory-conflict}

一条生产级记忆生命周期包含四个阶段：提取 → 冲突裁决 → 存储索引 → 检索注入与遗忘。

1. **写入触发（何时写）**：后台异步在会话结束时批量提取（不阻塞用户响应），或在 Agent 显式调用 `save_memory` 工具时写入。用一个小模型充当「记忆提取器」，输出候选记忆条目和置信度。
2. **冲突裁决（Conflict Resolution）**：用户先说「我住在北京」，三个月后说「我搬到上海了」。直接把两条都塞进向量库会导致检索时模型左右为难。常见做法是把新候选记忆与同一用户已有的相近记忆做向量检索（Top-3），连同新输入一起交给 LLM 做三选一决策：`ADD`（全新事实）、`UPDATE`（更新旧条目，保留旧值历史或覆盖）、`DELETE`（用户要求忘掉）/ `NOOP`（重复信息跳过）。
3. **遗忘策略（Forgetting）**：记忆只增不减会让检索噪声越来越大。常用遗忘权重 = `α × 语义相关度 + β × 时间衰减因子（如 e^(-λt)） + γ × 访问频率（重要性）`。给用户隐私相关的记忆加严格 TTL 和显式删除接口（遵循数据合规要求）。

下面用伪代码与 SQL 结构展示记忆冲突裁决管线的核心实现（使用 OpenAI 兼容接口做结构化输出）：

```python
from pydantic import BaseModel
from typing import Literal

class MemoryDecision(BaseModel):
    action: Literal["ADD", "UPDATE", "NOOP", "DELETE"]
    target_id: str | None = None       # UPDATE / DELETE 时指向已有记忆 ID
    canonical_text: str = ""           # 规范化后的一句话记忆，如「用户当前居住城市：上海」
    confidence: float = 1.0

def upsert_user_memory(user_id: str, new_fact: str, vector_store, client) -> str:
    """向量库检索同用户相近记忆 + LLM 裁决冲突，避免矛盾记忆并存。

    注：vector_store 为项目内封装的检索器，提供 similarity_search(text, top_k, filters)
    与 add_texts / update_text / delete 方法，底层可对接 pgvector 或 Milvus。
    """
    # 1. 只检索同一用户的已有记忆（user_id 强隔离，防跨用户泄露！）
    candidates = vector_store.similarity_search(new_fact, top_k=3, filters={"user_id": user_id})
    existing_lines = "\n".join(
        f"- id={c['id']}: {c['text']}" for c in candidates if c.get("metadata", {}).get("user_id") == user_id
    )

    # 2. 用 OpenAI SDK Structured Outputs 让 LLM 输出严格符合 Pydantic 模型的裁决结果
    resp = client.beta.chat.completions.parse(
        model="deepseek-chat",
        temperature=0,
        response_format=MemoryDecision,
        messages=[
            {"role": "system", "content": (
                "判断新事实与已有记忆的关系：全新则 ADD；修正或更新了已有事实则 UPDATE 并给出 target_id；"
                "重复则 NOOP；用户明确否定旧事实则 UPDATE 为新值。只依据给定文本判断。"
            )},
            {"role": "user", "content": f"新事实：{new_fact}\n已有相近记忆：\n{existing_lines or '（无）'}"},
        ],
    )
    decision = resp.choices[0].message.parsed

    # 3. 执行存储变更（向量库与关系表保持一致）
    if decision.action == "ADD":
        vector_store.add_texts([decision.canonical_text], metadatas=[{"user_id": user_id}])
    elif decision.action == "UPDATE" and decision.target_id:
        vector_store.update_text(decision.target_id, decision.canonical_text)
    elif decision.action == "DELETE" and decision.target_id:
        vector_store.delete(ids=[decision.target_id])
    return decision.action
```

**多租户隔离铁律**：任何记忆检索都必须把 `user_id`（或 `tenant_id`）作为强制的元数据过滤条件，不能仅靠向量相似度检索后靠 Prompt 告诉模型「别说出别人的信息」。

## Agent Skills 开放规范：目录、Frontmatter 与渐进式披露 {#agent-skills}

Agent Skills（技能包）最初由 Anthropic 推出，随后发展为开放规范（官网 `agentskills.io`），到 2026 年已成为 Claude Code、OpenCode、Codex 等编码 Agent 扩展领域能力的标准方式。它的核心思想是：**模型不需要预先记住所有领域知识，只要给它一套「按需翻手册」的机制。**

### 目录结构与 `SKILL.md` 规范

一个 Skill 是一个目录，目录名必须与 `SKILL.md` 里的 `name` 完全一致：

```text
spatial-map-export/          # 目录名 = name 字段
├── SKILL.md                 # 必填：YAML frontmatter + Markdown 正文指令
├── scripts/                 # 可选：可执行脚本（Python / Bash / JS），确定性计算与批量操作
│   └── export_shp.py
├── references/              # 可选：按需查阅的详细参考文档（字段字典、坐标系对照表）
│   └── field-mapping.md
└── assets/                  # 可选：模板、样式文件、查找表等静态资源
    └── layout-template.mxd
```

`SKILL.md` 的 frontmatter 字段规则（来自开放规范）：

| 字段 | 必填 | 约束规则 |
| --- | --- | --- |
| `name` | 是 | 1～64 字符，仅限小写字母 `a-z`、数字 `0-9` 和连字符 `-`；不能以 `-` 开头或结尾，不能包含连续 `--`；必须与所在目录名一致 |
| `description` | 是 | 1～1024 字符，非空；必须同时写清「做什么」和「什么时候用」，包含具体触发关键词 |
| `license` | 否 | 许可证名称或随包许可证文件引用 |
| `compatibility` | 否 | 1～500 字符，说明环境依赖（如「需要 git、docker、Python 3.11+ 与外网访问」） |
| `metadata` | 否 | 字符串键值对映射，供客户端存自定义信息（作者、版本号等） |
| `allowed-tools` | 否 | 空格分隔的预授权工具列表字符串（实验性字段，各客户端支持程度不同） |

`SKILL.md` 完整示例：

```markdown
---
name: spatial-map-export
description: 将 PostGIS 空间查询结果导出为标准 Shapefile 并配置 CGCS2000 投影。当用户要求导出 GIS 矢量数据、生成 Shapefile 或转换空间数据格式时使用。
compatibility: 需要 Python 3.11+、pyogrio、psycopg 和可访问的 PostGIS 实例
metadata:
  author: gis-team
  version: "1.0"
---

# 空间矢量数据导出规范

## 执行步骤
1. 先确认目标坐标系：未指定时默认使用 EPSG:4490（CGCS2000 地理坐标系），切勿擅自使用 Web Mercator 做面积计算。
2. 运行导出脚本（参数说明见脚本内 `--help`）：
   `python scripts/export_shp.py --table <表名> --srid 4490 --out <输出目录>`
3. 若导出字段超过 Shapefile DBF 10 字符长度限制，先阅读 `references/field-mapping.md` 按映射表重命名。

## 常见边界
- 包含 MultiPolygon 时检查几何有效性，导出前先执行 ST_MakeValid。
```

### 渐进式披露（Progressive Disclosure）三层加载

Skills 能解决「给模型塞几百页 SOP 手册太贵」的问题，靠的是严格的三层按需加载：

```text
第 1 层：元数据层（启动时加载全部 Skill 的 name + description，每个约 100 tokens）
   ↓ 模型根据用户当前任务，判断某个 description 匹配（或由用户显式 /skill-name 指定）
第 2 层：指令层（读取该 Skill 的 SKILL.md 正文注入上下文，官方建议 < 5000 tokens / < 500 行）
   ↓ 模型执行正文指令时，发现需要特定参考资料或需要运行脚本
第 3 层：资源层（按需读取 references/ 下的某个 md 文件，或通过 Bash 工具执行 scripts/ 下脚本）
```

注意第 3 层的精妙之处：**执行脚本时，代码在本地进程运行，消耗的是 CPU 而不是 LLM Token；只有脚本 stdout 打印出来的几行结果会进入模型上下文**。脚本源码本身也不必读进模型（除非需要修改它）。这就是 Skills 相比「把所有文档塞进 RAG 或系统提示词」在确定性任务上的巨大优势。

**编写高质量 Skill 的要点**：
- `description` 是唯一的「广告位」，因为第 1 层只加载 `name` 和 `description`。写 `Helps with PDFs` 太模糊，要写清触发场景，例如 `Extracts text and tables from PDF files, fills PDF forms... Use when working with PDF documents, forms, or document extraction`。
- 正文写清晰的步骤编号、输入输出示例和异常分支，文件引用保持一层深度（从 `SKILL.md` 直接链接到 `references/xxx.md`，避免 A 文件引用 B 再引用 C 的多层跳转让模型迷路）。
- 确定性强的操作（格式转换、校验、正则清洗）写成 `scripts/` 脚本，不要写长篇 Prompt 求模型每次「仔细心算」。
- 官方提供校验工具 `skills-ref validate ./my-skill` 检查命名和 frontmatter 合法性。

## Skills vs MCP vs Function Calling：边界与协作 {#skills-vs-mcp-fc}

这是 2026 年 AI 应用岗面试的超高频辨析题。三者不在同一个抽象层次，是**互补关系而非替代关系**：

| 维度 | Function Calling（工具调用） | MCP（Model Context Protocol） | Agent Skills（技能包） |
| --- | --- | --- | --- |
| 本质定位 | **模型 API 的接口能力**：模型输出符合 Schema 的调用意图 JSON | **通信与集成协议**：标准化发现、连接、调用外部工具与数据资源 | **领域知识与 SOP 封装格式**：可移植的文件夹规范（指令 + 脚本 + 参考） |
| 解决的问题 | 模型怎么以机器可读的方式表达「我要调某函数、参数是 X」 | M 个 AI 应用与 N 个外部系统之间的 M×N 重复集成难题 | 领域 know-how、操作流程、脚本工具怎么跨平台复用与按需加载 |
| 提供的内容 | 单次调用的函数名 + 参数 Schema | Tools、Resources、Prompts（以及 Tasks、Elicitation 等扩展能力） | `name`/`description` 元数据、Markdown SOP 指令、本地可执行脚本 |
| 运行位置 | 函数执行永远在调用方后端代码（模型从不直接执行） | MCP Server 进程（本地 stdio 子进程或远程 Streamable HTTP 服务） | Skill 脚本由宿主 Agent 在本地沙箱/终端运行，Markdown 注入模型上下文 |
| 上下文开销 | 每次请求都要携带所暴露工具的 Schema 定义 | `tools/list` 返回的工具 Schema 同样要传给模型，服务多时需工具检索 | 初始仅约 100 Token/个的元数据，正文与资源按需加载 |
| 一句话比喻 | 「扣动扳机的动作信号」 | 「标准化的 USB 接口和外设插头」（给模型**手**） | 「写给操作工看的岗位作业指导书 + 随附小工具箱」（给模型**脑中的操作手册**） |

### 典型协作链路

用户说「把本月华东区销售数据拉出来做成 PPT」：
1. **MCP** 提供连接企业数据仓库的能力——模型通过 MCP Client 调用 `query_warehouse` 工具（底层走的是 **Function Calling** 机制让模型决定调用并生成参数）。
2. **Skill（`sales-report-ppt`）** 告诉模型拿到数据后该遵循公司的哪套汇报结构、图表配色规范，并指导模型执行 `scripts/build_pptx.py` 生成符合模板规范的 PPTX 文件。
3. 这里 `query_warehouse` 的外部 API 通信由 MCP 标准化，而「怎么把原始数据组织成老板爱看的汇报」这门隐性知识由 Skill 承载，Function Calling 则贯穿其中作为单次工具调用的表达格式。

### Skills over MCP 与 `skill://` 实践

除了把 Skill 文件夹放在本地磁盘供 Agent 扫描，社区也在推进通过 MCP 远程分发 Skill。需要注意版本演进：

- 早期社区常见做法是用 `@mcp.resource("skill://...")` 自定义 URI 暴露 `SKILL.md`，客户端自行约定读取，格式并未统一。
- 后续官方推出了 **Skills over MCP 扩展**（扩展标识 `io.modelcontextprotocol/skills`，规范提案 SEP-2640 已通过，随客户端矩阵逐步落地），规定了标准方法：`skills/list`（列出技能及其 `frontmatter` 与包含 SHA-256 摘要、字节大小的完整文件清单）、`skills/get`（按 URI 查询单个技能条目），文件正文统一通过已有的 `resources/read` 读取（URI 形如 `skill://code-review/SKILL.md`）。
- **安全要求**：Host 不能把「读到 `SKILL.md`」等同于「激活技能」，必须经过宿主加载通道做用户审批，并在加载前校验文件字节数与 SHA-256 摘要是否与清单一致（防内容被篡改）；不同来源服务器的同名 Skill 必须保留来源标识防止覆盖。**由于该扩展仍在演进且各客户端支持矩阵不同，面试或写方案时应说明它是「可选扩展 + 本地文件夹仍是基础形态」，不要假设所有 MCP 客户端都原生支持。**

## 长任务可靠性：状态机、HITL 与循环治理 {#reliable-agent}

LLM 本质是非确定性函数（即使 temperature=0，不同批次和硬件下输出也可能有细微差异）。生产级 Agent 的铁律是：**用确定性的代码状态机（State Machine）包裹非确定性的 LLM 节点**，而不是把控制权完全交给一个 `while True` 的自由循环。

### 1. HITL（Human-in-the-loop）中断与恢复

危险操作（转账、发邮件、删库、修改生产配置）必须由代码拦截并暂停流程，等待人类审批：

- **LangGraph 方式**：在工具节点前配置 `interrupt()`（或 `interrupt_before=["tools"]` 编译选项），状态由 Checkpointer 持久化到 Postgres。人类在前端点击「批准/拒绝」后，代码通过 `graph.invoke(Command(resume={"approved": True}), config={"configurable": {"thread_id": ...}})` 恢复执行，`Command(resume=...)` 的返回值就是当初 `interrupt()` 调用的返回值。
- **自研状态机方式**：工具执行前把待执行参数写入 `approval_requests` 表（状态 `PENDING`）并返回任务挂起状态；审批接口更新状态为 `APPROVED` 后，消息队列投递恢复消息重新驱动状态机。
- **幂等性保护**：恢复重试时防止副作用重复执行。所有写操作工具必须携带业务幂等键（如 `Idempotency-Key: order_123_refund`），后端数据库通过唯一约束或 Redis `SET NX` 保证同一幂等键只执行一次。**网关层重试（LLM API 429/5xx 自动重试）是安全的，工具执行层重试（HTTP POST 下单）必须配合幂等键。**

### 2. 防死循环四重防线

| 防线 | 检测信号 | 触发动作 |
| --- | --- | --- |
| 最大步数限制（Max Steps） | 循环次数 ≥ `max_steps`（如 15 步） | 强制退出循环，返回当前已完成进度与未完成原因 |
| Token / 成本预算熔断 | 累计 `total_tokens` 或折算费用超过预算上限 | 熔断主循环，通知用户或降级到小模型收尾 |
| 循环指纹检测 | `hash(tool_name + canonical_json(args))` 连续出现 ≥ 3 次且返回结果相似 | 拦截工具执行，向上下文注入「检测到重复无效调用，请更换策略或直接回答」的系统提示；再次重复则终止 |
| 进度停滞检测（No Progress） | 连续 3 轮工具返回状态与 state 关键字段完全无变化 | 触发反思节点（Reflection）或直接升级给人工处理 |

### 3. 工具结果护栏（Guardrails）

- **输入护栏（Input Guardrail）**：工具执行前用 Pydantic / JSON Schema 校验参数范围（半径 `gt=0, le=50000`），非法参数不执行真实逻辑，直接返回结构化校验错误给模型自纠。
- **输出护栏（Output Guardrail）**：工具返回后先裁剪到合理长度（如前 3000 字符）防上下文爆炸；LLM 最终回复前用 Pydantic 校验格式，或用独立的轻量模型做 **LLM-as-Judge** 审核（检查是否泄露敏感信息、是否包含未经工具验证的数字）。

下面是一个带循环指纹检测与预算熔断的健壮 Agent 循环骨架：

```python
import hashlib
import json
from collections import Counter

def fingerprint(tool_name: str, args: dict) -> str:
    """生成工具调用指纹：参数按键排序序列化后做哈希，忽略键顺序差异。"""
    canonical = json.dumps(args, sort_keys=True, ensure_ascii=False)
    return hashlib.sha256(f"{tool_name}:{canonical}".encode()).hexdigest()[:16]

def run_guarded_agent(client, messages: list[dict], tools_schema: list[dict],
                      tool_funcs: dict, max_steps: int = 15, max_tokens: int = 80000) -> str:
    """带步数上限、Token 预算熔断与重复调用拦截的 Agent 主循环。"""
    calls_counter: Counter[str] = Counter()
    total_tokens = 0

    for step in range(max_steps):
        if total_tokens > max_tokens:
            return "已触发 Token 预算熔断，任务暂停。已保留当前进度，请调整预算后继续。"

        resp = client.chat.completions.create(
            model="deepseek-chat",
            messages=messages,
            tools=tools_schema,
            temperature=0,
            timeout=60,
        )
        total_tokens += (resp.usage.total_tokens if resp.usage else 0)
        msg = resp.choices[0].message

        # 模型不再请求工具，直接输出最终回复
        if not msg.tool_calls:
            return msg.content or ""

        messages.append(msg)  # 必须原样保留含 tool_calls 的 assistant 消息

        for tc in msg.tool_calls:
            try:
                args = json.loads(tc.function.arguments or "{}")
            except json.JSONDecodeError as e:
                # JSON 格式错误属于模型可自纠错误，返回清晰提示让模型重试
                messages.append({"role": "tool", "tool_call_id": tc.id, "content": f"参数 JSON 解析失败：{e}"})
                continue

            fp = fingerprint(tc.function.name, args)
            calls_counter[fp] += 1

            if calls_counter[fp] >= 3:
                # 同一工具同一参数已调用 3 次：拦截执行并提示换思路
                result_str = "系统拦截：你已使用相同参数重复调用该工具 3 次且未产生新信息。请更换参数/工具，或基于现有信息直接给出结论。"
            else:
                func = tool_funcs.get(tc.function.name)
                if not func:
                    result_str = f"错误：工具 {tc.function.name} 未在白名单中注册"
                else:
                    try:
                        # 工具内部自行完成 Pydantic 参数校验与权限检查
                        result_str = json.dumps(func(**args), ensure_ascii=False)[:4000]
                    except Exception as e:
                        # 把业务错误信息回传给模型自纠，而非让程序崩溃
                        result_str = f"工具执行失败：{type(e).__name__}: {e}"

            messages.append({"role": "tool", "tool_call_id": tc.id, "content": result_str})

    return f"已达到最大步数上限（{max_steps} 步），为避免无限循环已主动终止，请缩小任务范围后重试。"
```

## 模型路由与成本分级 {#model-routing}

不同难度的子任务对模型能力的要求差异巨大，全部调用旗舰模型既慢又贵。模型路由（Model Routing）的核心是按任务特征动态选择性价比最高的模型：

1. **规则路由（零成本最优先）**：能写死代码判断的绝不调 LLM 路由。例如「输入长度 < 20 字且命中 FAQ 关键词」走缓存或轻量意图分类；「纯 JSON 格式转换」走本地脚本。
2. **分类器/小模型路由**：用一个便宜的小模型（Flash / Mini 级模型）先做意图分类与难度打分，输出 `{"route": "small|large|code|rag", "confidence": 0.9}`：
   - **小模型（便宜、高吞吐）**：意图分类、敏感词/话题初筛、Query 改写、格式抽取、简单闲聊、工具参数预填。
   - **旗舰推理模型（贵、强推理）**：多步规划、复杂数学/空间逻辑推理、跨多文档矛盾归纳、高难度代码调试。
3. **级联降级链（Cascade Fallback）**：主模型超时、返回 5xx 或限流 429 时，按预先配置的降级链自动切换备用模型（如「旗舰模型 A → 旗舰模型 B → 私有化部署开源模型」）。注意**降级链切换要检查参数兼容性**（例如推理模型不支持 `temperature` 参数或工具调用格式有差异，需做请求参数适配）。
4. **置信度升级（Escalation）**：小模型先尝试回答，若自评置信度低或输出未通过 Schema 校验，再升级到旗舰模型重试——适合「80% 请求都很简单、20% 很难」的业务分布。

## 编码 Agent 与 Browser Use / Computer Use 原理 {#browser-agent}

### 终端编码 Agent 的核心循环

Claude Code、OpenCode、Codex 这类终端编码 Agent 并没有神秘的「代码专用魔法」，它们的核心就是**一套极简工具集 + 迭代反馈闭环 + 上下文工程**：

1. **检索定位（Search First）**：给模型 `glob`（按文件名模式找文件，如 `**/*.vue`）和 `grep`（基于 ripgrep 的正则内容搜索）工具，而不是一上来就把整个仓库目录树或全部源码塞进上下文。仓库大时目录树本身就会耗掉几万 Token。
2. **精准读取（Read）**：按行号范围读取文件片段（如 `offset=100, limit=80`），只把相关函数读进上下文。
3. **局部补丁（Edit / Patch）**：优先用「查找精确字符串并替换」的 `edit` 工具或 unified diff 补丁，而不是每次重写整个 2000 行文件——既减少输出 Token 和延迟，也避免模型无意间覆盖不相关代码（这也解释了为什么系统提示词通常要求模型改文件前先读文件，以及 `oldString` 必须在文件中唯一匹配）。
4. **测试闭环验证（Verify Loop）**：模型改完代码后调用 `bash` 运行测试、类型检查或构建命令，把真实的报错堆栈（截取首尾关键部分）读回上下文自我修正。没有测试闭环的编码 Agent 只是「代码生成器」，有了可执行的验证信号（编译通过、单测变绿、截图对比）才形成真正的 Agent 闭环。
5. **工程约束文件**：通过项目根目录的 `AGENTS.md`（跨工具通用约定）或 `CLAUDE.md` 固化构建命令、代码规范与禁区，替代每次口头重复交代。实践要点见 [Java 程序员落地 AI](/ai/java-ai-spring-ai#coding-agent-workflow)。

### Browser Use 与 Computer Use：DOM 可访问性树 vs 视觉截图

浏览器与桌面 GUI Agent 的目标是让模型操作「为非视觉模型设计的软件界面」，目前有两条技术路线：

| 路线 | 感知输入 | 元素定位方式 | 优势 | 局限 |
| --- | --- | --- | --- | --- |
| **DOM / Accessibility Tree（可访问性树）** | 从浏览器提取简化后的 DOM 或可访问性树文本，给每个可交互元素编号（如 `[12] <button>提交订单</button>`） | 模型输出元素编号或 CSS/XPath 选择器（`click(index=12)`），代码执行精确 DOM 点击 | 定位精确、Token 消耗比图片小、不受分辨率缩放影响、可直接读取输入框文本 | 复杂前端虚拟 DOM/Shadow DOM 树巨大需清洗；看不懂纯 Canvas 图表或图片验证码；弹窗遮挡判断弱 |
| **视觉多模态（Multimodal Vision）** | 浏览器或屏幕截图（Vision Tokens） | 模型直接输出屏幕像素坐标 `(x, y)`，代码模拟鼠标移动点击 | 接近人类视角，能处理 Canvas、游戏界面、复杂布局视觉遮挡、跨桌面原生软件（Computer Use） | **坐标幻觉与点击漂移**（模型预估像素不准点偏按钮）；每步截图编码 Token 成本高、推理延迟大 |

**生产实践是混合模式（Hybrid）**：优先用可访问性树/DOM 做精确点击和表单填充；遇到 Canvas 地图（如 Cesium 三维地球交互）、自定义复杂图表或 DOM 结构异常时，叠加截图让视觉模型判断当前界面状态与大致区域，再结合局部 DOM 校验。针对坐标幻觉的缓解手段包括：截图降采样到模型最佳分辨率、叠加网格坐标参考线（Set-of-Mark 标注法在元素旁画编号标签）、点击后回读页面状态断言（确认按钮是否进入「已提交」态，而非盲目继续下一步），以及所有支付/提交类动作强制人工确认。

相关自测题：

- [MCP 新规范、Agent Skills 与上下文工程专题](/interview/frontend-ai/ai-mcp-skills-context-plus)
- [进阶 RAG、Spring AI 与生产级 Agent 专题](/interview/frontend-ai/ai-rag-java-prod-plus)
- [AI 应用与 Agent 高频面试题](/interview/frontend-ai/ai-agent)
