# 工具发现

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

工具数量上百后，全量塞进 Prompt 不可行。工具发现让模型"先查目录再取详情"：搜索工具目录→按需加载 schema→调用。这是 MCP 与插件市场的核心机制。

## 目标

完成本任务后，你将能够：
- 实现工具目录与两级发现协议（search→load）
- 实现语义搜索（关键词倒排 + 可选 embedding）
- 对比两级发现与全量注入的成本与准确率
- 设计目录元数据规范（命名/分组/版本）

## 功能需求

1. **工具目录（tool_catalog.py）**
   - 50+ 工具注册（生成器造：分类×动词组合），元数据：name/description/group/keywords/version/visibility
   - 目录统一存放（SQLite/JSON）
2. **发现协议（discovery_protocol.py）**
   - 特殊工具 `search_tools(query) -> 工具摘要列表（≤10，含 name+一句话描述）`
   - 特殊工具 `load_tool(name) -> 完整 schema`（注入后续轮次）
   - 协议 Prompt：告诉模型"先 search 再 load 再调用"的流程
3. **搜索引擎（searcher.py）**
   - 层 1：关键词倒排（name/description/keywords 分词）；层 2（可选）：embedding 相似度（接 07-embedding）
   - 排序：相关性+使用频次加权
4. **实验（discovery-lab.md）**
   - 50 工具场景：全量注入 vs 两级发现的 token 成本对比（按轮次累计）
   - 发现准确率：20 条请求 → search 命中正确工具 Top3 的比例；load→调用成功率
   - 模糊查询测试（同义词/拼写近似）
5. **目录治理文档（catalog-guidelines.md）**
   - 命名规范（域_动词）、description 模板、版本与废弃策略

## 输入

- 工具生成器配置（8 组 × 7 工具）
- 20 条测试请求（标注期望工具）

## 输出

- 目录/协议/搜索代码、实验报告、治理文档

## 约束

1. Python 3.10+；search 结果必须含"下一步动作提示"（引导 load）
2. load 幂等：重复 load 不重复注入（会话内去重）
3. embedding 路径若实现需离线可用（本地模型或 Mock 向量）

## 性能要求

- search ≤10ms（50 工具）；Top3 命中率 ≥85%（Mock 口径）

## 异常情况

- search 无结果时的引导话术（换关键词/看分组列表）
- load 不存在的工具名：返回相近工具建议（编辑距离）
- 会话内 load 的工具集上限（防无限注入，如 15 个）

## 验收标准

1. 两级协议全流程可演示（search→load→call）
2. token 成本对比数据完整（全量 vs 发现）
3. Top3 命中率达标；模糊查询表现记录
4. load 去重与上限防注入机制生效
5. 治理文档可直接用于新增工具

## 测试要求

1. 倒排检索的准确性（多关键词 AND/OR 语义声明）
2. load 去重与上限
3. 相近工具建议（编辑距离）

## 交付要求

1. `tool_catalog.py`、`discovery_protocol.py`、`searcher.py`
2. `discovery-lab.md`、`catalog-guidelines.md`
3. `test_discovery.py`

## 提示

- 两级发现的 token 账：全量注入是"每轮都付"，发现是"一次搜索+按需 load"——轮次越多差距越大
- search 的输出设计决定成败：一句话描述+分组信息，让模型能自己判断要不要 load
- 治理先行：50 个工具若没有命名规范，搜索与模型理解会同时崩塌
- 这正是 MCP 工具列表机制的思想原型——09-agent 阶段会再次遇到它
