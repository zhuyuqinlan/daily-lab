# 工作流基础

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

工作流（Workflow）把多步骤任务编排成"可定义、可执行、可观测"的流程。与 Agent 的区别：Workflow 路径预定义（确定性），Agent 路径模型决定（灵活性）——"固定流程用工作流，开放任务用 Agent"是第一设计准则。本任务建立工作流的核心概念模型。

## 目标
完成本任务后，你将能够：
- 说出工作流的四要素（节点/边/状态/调度）与 Agent/Workflow 的取舍准则
- 设计工作流的统一数据模型（DAG 定义格式）
- 实现工作流定义的解析与校验
- 用一个最小示例跑通概念

## 功能需求
1. **概念笔记（workflow-notes.md）**
   - Workflow vs Agent 对比表（确定性/灵活性/成本/可解释/适用场景）
   - 四要素图解；与 05-function-calling/09-agent 阶段组件的复用关系
2. **定义模型（workflow_model.py）**
   - WorkflowDef{name, version, nodes[], edges[], inputs_schema, outputs}
   - Node{id, type(function|llm|condition|parallel...), config}；Edge{from, to, condition?}
   - pydantic 模型 + YAML/JSON 双格式序列化
3. **校验器（validate.py）**
   - 结构校验：id 唯一/边引用存在/无环（拓扑判定）/输入输出 schema 匹配
   - 语义校验：节点类型与 config 匹配、必填 config 检查
4. **最小示例（examples/hello.yaml + run_demo.py）**
   - 两节点流（LLM 生成→函数处理）定义→校验→执行→结果
   - 与 05-06 链的复用说明（本任务专注模型，执行器后续任务实现）

## 输入
- 示例工作流定义
- Mock LLM 节点

## 输出
- 数据模型/校验器/示例、概念笔记

## 约束
1. Python 3.10+，pydantic v2；YAML 与 JSON 定义互转一致（往返测试）
2. 校验错误信息定位到节点/边（可行动）
3. 模型设计与 05-06 的 Step 兼容（复用声明）

## 性能要求
- 校验 100 节点的工作流 ≤10ms

## 异常情况
- YAML 解析失败的定位（行号）
- 自环/双入边等非法图的明确报错
- 节点 config 缺失的默认值与报错策略

## 验收标准
1. 数据模型完整且双格式往返一致
2. 校验器抓出注入的六类非法定义
3. 最小示例端到端可跑
4. 笔记的取舍准则与复用关系清晰
5. 与 05-06 的兼容性验证

## 测试要求
1. 序列化往返
2. 校验用例矩阵（六类非法）
3. 拓扑无环判定

## 交付要求
1. `workflow_model.py`、`validate.py`、examples/
2. `workflow-notes.md`
3. `test_model.py`

## 提示
- "确定性优先"原则：能用 Workflow 表达的流程不要用 Agent——便宜、稳定、可审计
- 数据模型是一切的地基：定义好 Node/Edge/State，后面 7 个任务都是在它上面加执行语义
- 校验器把错误拦在执行前：环、悬空边、schema 不匹配——这些错误执行期才发现就晚了
- 与已有组件的复用声明很重要：工作流阶段不重造链引擎，而是升级它
