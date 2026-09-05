# Agent 架构

## 难度: ★★★★☆ | 预计时间: 4-6小时

## 背景

单循环 Agent 之外还有多种架构模式：Router（意图分发）、Plan-and-Execute（05 已建）、Reflection（自我改进）、Multi-Agent 前奏（分层委派）。本任务实现 Router 与 Reflection 两种模式并与单循环对比，形成架构选型方法论。

## 目标
完成本任务后，你将能够：
- 实现 Router 模式（意图分类→子 Agent 分发）
- 实现 Reflection 模式（生成→评审→修订循环）
- 对比四种架构在任务集上的表现
- 输出架构选型决策框架

## 功能需求
1. **Router 模式（router_agent.py）**
   - 意图分类（LLM 结构化输出：task_type/complexity）→ 路由到专属子 Agent（各自工具集与 system prompt）
   - 分类失败的兜底路由（通用 Agent）；路由决策日志
2. **Reflection 模式（reflection_agent.py）**
   - 三角色循环：Generator（产出答案）→ Critic（按 rubric 评审：正确性/完整性/格式）→ Generator 修订（最多 2 轮）
   - 评审 rubric 可配置；通过判定（Critic 输出 pass/fail+理由）
3. **四种架构对比（architecture-lab.md）**
   - 任务集：简单问答 10 条/复杂多步 5 条/多领域混合 5 条
   - 四架构（单循环/Router/Reflection/Plan-Execute）：完成率/成本/延迟/可维护性（代码行数与扩展点评估）
4. **选型框架（architecture-choice.md）**
   - 决策树：任务异构性→Router；质量要求高且可验证→Reflection；步骤可预知→Plan-Execute；默认→单循环
   - 混合架构讨论（Router + 各子 Agent 内部不同模式）
5. **可扩展性验证**
   - Router 新增一个子 Agent 的接入成本实测（代码改动量记录）

## 输入
- 任务集与多领域工具组（复用前序）
- Mock 模型（分类/评审行为可控）

## 输出
- 两种架构实现、对比实验、选型框架

## 约束
1. Python 3.10+；Router 的分类输出结构化校验（03 组件）
2. Reflection 的轮次上限 2（修订成本控制）；Critic rubric 版本化
3. 四架构共用同一底层组件（循环/工具/记忆），确保对比公平

## 性能要求
- Router 分发决策 ≤3 秒；Reflection 单轮评审 ≤5 秒

## 异常情况
- Router 分类低置信：兜底通用 Agent 而非硬选
- Critic 永不通过（完美主义循环）：轮次上限+末轮取最优
- 子 Agent 间上下文传递的丢失问题（Router 传递用户上下文的完整性）

## 验收标准
1. 两架构端到端可用且决策/评审日志完整
2. 四架构对比数据完整（四维度）
3. 各架构在适配任务上胜出（结论与任务特征关联）
4. 选型决策树可直接使用
5. 新子 Agent 接入成本量化

## 测试要求
1. Router 分类与兜底
2. Reflection 轮次上限与取最优
3. 四架构对比的公平性（共用组件断言）

## 交付要求
1. `router_agent.py`、`reflection_agent.py`
2. `architecture-lab.md`、`architecture-choice.md`
3. `test_architecture.py`

## 提示
- 架构选型的第一变量是"任务分布"：单一领域别上 Router（纯开销），异构请求流才值得
- Reflection 的成本是"每答案 ×（1+评审）"，只配给高价值输出（对外报告/支付决策）
- 对比实验要控制公平：四种架构用同一套工具与记忆组件，差值才归功于架构本身
- 混合架构是终极形态：Router 外层分发，内层各用各的模式——但先跑通单一架构再组合
