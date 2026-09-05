# Agent 基础

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

Agent = LLM + 工具 + 目标 + 循环。它把"一次性问答"变成"面向目标的多步行动"。本任务建立 Agent 的最小概念模型：感知（输入）→思考（LLM 决策）→行动（工具调用）→观察（结果反馈），并实现一个能完成简单任务的 ReAct 雏形。

## 目标
完成本任务后，你将能够：
- 说出 Agent 四要素（LLM/工具/目标/循环）及各自职责
- 理解 ReAct 范式（Reason+Act 交替）的 message 流转
- 实现最小 Agent：单工具+简单目标
- 观察并解释 Agent 的完整决策轨迹

## 功能需求
1. **最小 Agent 类（mini_agent.py）**
   - Agent{llm, tools, system_prompt, max_steps}
   - 消息结构：system + user(目标) + [assistant(tool_call)/tool(result)] 交替
   - 一次 run 的完整轨迹记录（每步的角色/内容/耗时）
2. **ReAct 文本协议实验（react_text.py）**
   - 不用原生 tool_call，用纯文本协议实现同功能：模型输出 `Thought: ...\nAction: tool\nAction Input: {...}`，程序解析执行
   - 对比原生 tool_call 与文本协议的稳定性（解析失败率）
3. **单工具任务（tasks/calc_task.py）**
   - 目标："计算 (128+372)*3 的结果"——Agent 调用 calculator 工具（复用 04 工具）得出答案
   - 轨迹打印：Thought/Action/Observation 全过程
4. **轨迹分析（agent-lab.md）**
   - 步数分布（10 次运行的 max_steps 命中率）、冗余步分析（重复调用同工具）、失败模式记录

## 输入
- calculator 工具（复用 04-01）；10 条单工具任务
- Mock LLM（可脚本化决策序列，保证可复现）

## 输出
- mini_agent 实现、两种协议对比、轨迹分析报告

## 约束
1. Python 3.10+；工具执行复用 04-03 执行器（校验/超时/审计）
2. Mock 模式下模型决策序列必须可脚本化（fixture 驱动），保证测试确定性
3. 文本协议解析失败的重试提示（带格式修正示例）

## 性能要求
- 单任务 ≤10 步内完成；轨迹记录开销可忽略

## 异常情况
- 模型不调用工具直接回答（跳步）：判定与处理（接受 or 强制走工具，写明选择）
- 工具连续失败 3 次：终止并报告
- max_steps 耗尽的优雅终止（输出当前进展而非报错堆栈）

## 验收标准
1. 最小 Agent 完成单工具任务（轨迹完整可读）
2. 两种协议对比数据完整（失败率/可维护性讨论）
3. 轨迹记录含全部要素（Thought/Action/Observation）
4. 冗余步与失败模式有分析
5. Mock 驱动的确定性测试通过

## 测试要求
1. 轨迹结构的完整性断言
2. 文本协议解析（正/反例）
3. max_steps 终止路径

## 交付要求
1. `mini_agent.py`、`react_text.py`、`tasks/calc_task.py`
2. `agent-lab.md`
3. `test_mini_agent.py`

## 提示
- Agent 的本质是"把模型放进循环里"：每轮它看到全部历史（含工具结果）再做下一步
- ReAct 文本协议是理解 Agent 最好的教具：亲手解析一次 `Action:` 你就懂了 tool_call 的本质
- max_steps 不是摆设：没有它，模型会在循环里"无限思考"烧钱
- 轨迹（trajectory）是调试 Agent 的 X 光片：从第一天的实现就把它记录好
