# 嵌套结构

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

真实数据是嵌套的：订单含明细、明细含商品、商品含标签。嵌套越深，模型越容易在字段路径、类型、数量上出错。pydantic 递归模型 + 分层 schema 说明 + 深度限制是三板斧。

## 目标

完成本任务后，你将能够：
- 定义多层嵌套的递归 pydantic 模型
- 编写让模型可靠输出嵌套结构的 Prompt（逐层示例）
- 校验嵌套数据并精确定位深层错误
- 处理嵌套特有问题（深层截断、数组元素漂移）

## 功能需求

1. **任务场景：会议纪要结构化**
   - MeetingMinutes：meeting{title, date, attendees[User]}、topics[{title, decisions[], action_items[{owner: User, due_date, priority}]}]
   - 三层嵌套、含对象数组与引用（owner 引用 attendees 中的名字）
2. **模型定义（models_meeting.py）**
   - 全链 pydantic 模型：递归/数组/Literal(priority)/date 解析（字符串→date 校验）
   - 引用完整性校验：action_item.owner 必须 ∈ attendees（model_validator）
3. **Prompt 设计（prompts/minutes.j2）**
   - 逐层说明+完整示例（含一个 action_item 的完整写法）
   - 输出大小控制策略：限制 topics ≤5、action_items ≤20（防失控）
4. **深度错误定位（deep_validate.py）**
   - 错误路径中文化（topics[1].action_items[0].due_date 格式错误）+ 错误聚合统计（按层级/字段频次）
5. **实验（nested-lab.md）**
   - 输入 3 份真实感纪要文本（Mock 生成不同污染）
   - 污染注入：深层字段类型错/引用不存在/数组超限——定位与修复闭环表现
   - 对比：有逐层示例 vs 只有顶层 schema 的嵌套成功率

## 输入

- 3 份会议纪要原始文本（500 字级别）
- Mock 污染配置

## 输出

- 模型/Prompt/校验代码、嵌套实验报告

## 约束

1. Python 3.10+，pydantic v2
2. 输出超限（topics>5）时截断+告警而非拒绝（业务可用性优先，记录权衡）
3. 引用校验失败列出合法名字建议

## 性能要求

- 三层结构校验 ≤2ms；100 个 action_items 校验 ≤10ms

## 异常情况

- attendees 为空但 action_items 非空：引用校验的清晰报错
- 日期多种格式（2024-01-02/1月2日）的宽容解析策略与记录

## 验收标准

1. 递归模型定义正确且语义校验生效
2. 逐层示例 Prompt 使嵌套成功率 ≥90%（Mock 口径）且高于仅顶层版
3. 深层错误定位信息可直接指导修复
4. 超限截断+告警行为符合权衡设计
5. 实验报告含对比数据

## 测试要求

1. 引用完整性校验（合法/非法/空 attendees）
2. 日期宽容解析的用例矩阵
3. 错误路径中文化的准确性

## 交付要求

1. `models_meeting.py`、`prompts/minutes.j2`、`deep_validate.py`
2. `nested-lab.md`
3. `test_nested.py`

## 提示

- 嵌套输出的黄金法则：示例里给一个"完整最深路径"的实例，胜过十行文字说明
- 数组是嵌套错误重灾区：明确"元素数量上限"和"元素必填字段"
- 引用完整性是 LLM 的弱项（它可能创造不存在的人名），程序侧必须兜底
- 错误路径友好化（数组下标→"第 2 个议题的第 1 个行动项"）能大幅提升修复回传质量
