---
title: 创新项目：GIS 空间智能问答与分析 Agent
updated: '2026-12-29'
description: 把 AI Agent 学习与 GIS 专业背景结合的差异化项目：规划规范 RAG 知识库 + PostGIS 空间查询与坐标转换工具调用的智能体设计。
---

# 创新项目：GIS 空间智能问答与分析 Agent

这是一个**为你量身定制的差异化项目方案**。纯 Java CRUD 项目满大街都是，纯 LangChain 聊天 Demo 也遍地都是，但「懂空间数据、能查空间数据库、会做坐标转换、还能读懂 GIS 政策法规规范」的 Agent 项目，在 GIS 公司、智慧城市部门甚至 AI 应用团队的面试中都会让人眼前一亮。

## 一、项目解决什么真实痛点？

GIS 业务和规划审批中有两类非常痛的日常问题：
1. **查规范慢**：规划师经常要翻《城市用地分类与规划建设用地标准 GB 50137》《建筑设计防火规范 GB 50016》及各种地方技术规定，找「工业用地和居住用地相邻退让距离」「容积率怎么算」这种条文，传统 Ctrl+F 搜关键词经常找不到或漏掉上下文。
2. **查数据门槛高**：非技术人员想知道「XX 区目前小学 1000 米范围内有哪些公园绿地？」「把这份经度纬度表格转成 4547 平面坐标看看范围对不对」，得找 GIS 工程师写 SQL 或开 ArcGIS 操作半天。

本 Agent 把这两件事统一到一个自然语言对话入口里。

## 二、系统整体架构设计

```text
用户自然语言提问（Vue3 聊天对话框 + 右侧 Cesium 地图视图）
   │  POST /api/agent/chat（SSE 流式返回思考状态与最终答案）
   ▼
后端 Agent 编排服务（二选一，或先用 Python FastAPI 写 Agent 独立微服务，Java Spring Boot 管业务与鉴权转发）
   │
   ├── ① 意图理解与规划节点（LLM 决策：查规范条文 / 查空间数据 / 坐标转换计算 / 需要组合多步）
   │
   ├── 分支 A：RAG 规范检索链路
   │     ├── 查询改写（把口语改写成专业条文关键词）+ 元数据过滤（规范适用范围/年份）
   │     ├── pgvector 向量检索 Top-20 + BM25 全文检索 Top-20 -> RRF 融合 -> Rerank Top-5
   │     └── 带引用来源（规范名 + 章节号）的条文片段 -> LLM 生成条文解释
   │
   ├── 分支 B：空间数据查询工具（Function Calling 或 MCP Tool）
   │     ├── 工具 1：query_spatial_features —— 支持预定义安全模板查询（周边 POI、行政区、路网），或受严格只读校验的自定义 SQL 生成
   │     ├── 工具 2：convert_coordinates —— 调用 PROJ/pyproj 转换坐标系（4326 / 4490 / 3857 / 4547）
   │     └── 工具 3：calculate_distance_area —— 计算两点球面距离或多边形椭球面积
   │
   └── 结果聚合与可视化指令生成
         ├── 返回给对话窗口：流式文字答案（带条文引用编号 + SQL 执行依据说明）
         └── 返回给前端地图的结构化 Action 指令：{ "flyTo": [lon, lat, height], "layers": [GeoJSON 结果], "drawBuffer": {...} }
```

**亮点设计：「对话 + 地图联动」**
AI 回答「光谷广场 3 公里内有 5 个公园」时，右边 Cesium 地图自动飞到光谷广场上空，画出 3 公里蓝色半透明缓冲区圆，并把这 5 个公园的面或高亮图标打点到地图上。这个效果比纯文字聊天机器人直观十倍，面试官一眼就能看到你的全栈 + GIS + AI 综合能力。

## 三、核心技术实现细节

### 1. 安全的空间查询工具设计（防止 SQL 注入与删库，面试亮点）

千万**不要**裸写 `jdbcTemplate.execute(llmGeneratedSql)`！大模型生成的 SQL 不可信，可能漏写 `LIMIT` 查出 500 万行把内存撑爆，也可能被用户诱导生成 `DELETE FROM`（提示注入）。

分层防护三道防线：
- **首选「参数化模板工具」（最安全、准确率最高）**：不开放任意 SQL，只封装 5～8 个高频预定义 SQL 模板工具函数供模型填参数（JSON Schema 强约束参数类型）：
  - `search_pois_within_radius(center_lng, center_lat, radius_meters, category)`：固定写死只读 SQL `SELECT id, name, ST_X(geom), ST_Y(geom) FROM poi WHERE ST_DWithin(...) LIMIT 100`；
  - `count_features_by_district(district_name, layer_type)`：固定统计 SQL。
  90% 业务查询用模板就能解决，稳定可控。
- 如果一定要支持自由 SQL（Text2SQL 进阶），必须同时做到：
  1. 使用**专用的数据库只读账号**连接（在 PostgreSQL 数据库层面给该用户 `REVOKE INSERT, UPDATE, DELETE, TRUNCATE, DDL` 权限，**数据库权限层面硬限制只读**，就算代码校验被绕过它也删不了数据！）；
  2. 连接事务强制只读（`connection.setReadOnly(true)` / 连接串加 `options=-c default_transaction_read_only=on`）+ 设置语句超时 `statement_timeout = 5000`（防复杂笛卡尔积 SQL 跑死数据库）；
  3. SQL 解析白名单校验：用 JSqlParser（Java 库）解析 SQL 抽象语法树，**必须 `instanceof Select` 类型**且拒绝包含 `INTO`、`FOR UPDATE`、多语句（分号后还有其他语句）以及敏感系统表查询的语句；
  4. 强制在 SQL 最外层包裹 `SELECT * FROM (模型生成的SQL) t LIMIT 200` 限制最大返回行数。

### 2. 规范文档 RAG 入库脚本示例（Python 核心思路）

规范 PDF 下载后清洗文本按条款切分，条款编号（如「4.2.3」）本身就是最好的切分边界！
```python
import re

def split_regulation_text(text: str) -> list[dict]:
    # 匹配中文规范典型条款编号如 "4.2.1" 或 "第3.1.2条"
    pattern = re.compile(r'(?=(?:第?\d+\.\d+\.\d+条?|\n\d+\.\d+\.\d+))')
    raw_clauses = pattern.split(text)
    chunks = []
    current_chapter = ""
    for block in raw_clauses:
        block = block.strip()
        if not block:
            continue
        # 识别章标题，附到每个 chunk 的 metadata 和前缀中，增强检索语义上下文
        if re.match(r'^第.+章', block):
            current_chapter = block.split('\n')[0]
            continue
        chunks.append({
            "content": f"{current_chapter}\n{block}" if current_chapter else block,
            "metadata": {"chapter": current_chapter, "clause_no": block[:12]}
        })
    return chunks
```
入库时把 `content` 转成 Embedding 向量存入 pgvector 表 `regulation_chunks(id, doc_title, chapter, content, embedding vector(1024))`，同时利用 PostgreSQL `pg_trgm` 或 ES 建一个关键词检索表（或全文索引 `to_tsvector('simple', content)` 配合中文分词）支持 BM25/关键词混合召回。

### 3. Agent 工具集配置清单（4 个精工具胜过 20 个乱工具）

| 工具名 | 类型 | 输入参数 | 返回内容 |
| --- | --- | --- | --- |
| `search_regulation` | RAG 检索工具 | `query`（检索词）, `standard_code`（可选指定规范编号如 `GB50137`） | 最相关 5 条条文内容 + 规范名称与条款编号（供模型引用） |
| `query_poi_nearby` | PostGIS 只读模板 | `longitude`, `latitude`, `radius_meters`, `category`（枚举：学校/医院/公园/地铁） | 匹配 POI 名称与坐标列表（上限 50 条） |
| `convert_crs` | 坐标计算工具 | `coordinates`（坐标数组）, `from_epsg`（如 4326）, `to_epsg`（如 4547） | 转换后的平面坐标数组（Python 调 pyproj / Java 调 proj4j） |
| `spatial_stats_summary` | PostGIS 统计模板 | `boundary_wkt`（或行政区名）, `buffer_radius_meters`（可选缓冲区） | 总面积、各用地类型面积占比（SQL `ST_Area` + `GROUP BY` 聚合结果） |

工具之间如何协同（多步推理展示）：
用户问：「帮我把这个点 `(114.305, 30.593)`（经纬度）周边 2 公里的公园查一下，顺便告诉我以米为单位的缓冲范围在 EPSG:3857 下中心坐标是多少」。
1. 模型第一轮并行发起 `query_poi_nearby`（传原始经纬度）和 `convert_crs`（传 `to_epsg=3857`）两个独立工具调用；
2. 你的后端并发执行这两个工具并回填结果；
3. 模型第二轮拿到公园列表和 3857 中心坐标，整理成最终中文答案，同时后端把公园 GeoJSON 和中心坐标附带在 SSE 事件流末尾推送给前端地图高亮。

## 四、开发实施顺序建议（分 4 个 Sprint，不要一口吃成胖子）

- **第 1 周（最小 RAG 跑通）**：选 2～3 份公开的国家标准 PDF 文本 → 清洗切分 → 调用 Embedding API 存 pgvector → 写一个简单接口「提问 → 检索 Top-5 → 拼 Prompt 给 LLM 回答」，先把规范问答做准，打印出每次召回了哪几条内容方便调优。
- **第 2 周（加 Function Calling 工具）**：用 Python（OpenAI SDK）或 Spring AI 接入 3 个工具（坐标转换、POI 周边查询、规范检索），打通多轮工具调用消息循环与参数校验容错。
- **第 3 周（MCP 化 + 工程化加固）**：把坐标转换和 PostGIS 查询封装成一个独立的 **MCP Server** 让 Agent 通过 MCP 协议调用（能讲清 MCP 架构）；加上只读 SQL 保护、最大迭代轮数限制、Token 消耗与调用日志记录（或接入 Langfuse）。
- **第 4 周（前端联动与测试评估）**：Vue 3 聊天页面 + Cesium 视图联动渲染查询结果；整理 30～50 条测试问题（纯规范题、纯空间查询题、跨工具混合题）跑准确率统计，把评测结果写进项目 README。

## 五、简历亮点提炼模板（真实完成后）

- **项目名称**：GeoMind —— 空间规划规范与地理数据智能分析 Agent
- **技术栈**：Python / FastAPI（或 Spring AI）、LangGraph、PostgreSQL（PostGIS + pgvector）、MCP、BGE-M3 / Reranker、Vue 3、Cesium
- **核心工作（示例方向，据实填写）**：
  1. 构建面向 GIS 规划规范的 RAG 问答链路，采用「按条款语义切分 + 向量/BM25 混合检索（RRF 融合）+ Cross-Encoder 重排序 + 条款来源引用」策略提升条文召回准确率与可追溯性。
  2. 设计并实现空间数据查询、坐标系转换与空间统计等 Function Calling 工具（并将工具封装为 MCP Server 支持标准化接入），通过「数据库只读权限隔离 + SQL AST 白名单校验 + 强制行数上限与超时」保障模型生成查询的安全性。
  3. 实现对话结果与 Cesium 三维地图的可视化联动（自动定位视野、绘制缓冲区与分析结果图层渲染），形成「自然语言提问 → 空间数据分析 → 地图直观呈现」的闭环体验。
