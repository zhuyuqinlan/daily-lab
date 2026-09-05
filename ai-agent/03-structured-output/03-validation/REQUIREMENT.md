# 数据校验

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

JSON Schema 管结构，pydantic 管语义：字段联动（起止时间）、自定义校验器、类型强转、默认值。校验的目标不只是"拒绝"，更是"给出可修复的信息"——错误对象应该能直接驱动重试。

## 目标

完成本任务后，你将能够：
- 用 pydantic 定义带语义校验的模型
- 把校验错误转为结构化对象（驱动重试）
- 实现"校验→错误反馈→重试"闭环
- 区分可自动修复与需人工的错误

## 功能需求

1. **模型定义（models.py）**
   - TicketAnalysis(BaseModel)：复用 02 schema 的字段
   - 语义校验：confidence ∈ [0,1] 且 label=其他 时 confidence 必须 <0.8（业务规则）；tags 去重与长度上限
   - Field 约束：reply_draft 最大长度、label 用 Literal/Enum
2. **错误结构化（ValidationErrorVO）**
   - pydantic ValidationError → list[ErrorVO{path, message, type}]，转中文可读信息
   - 错误分类：format（JSON 坏）/structure（字段缺失类型错）/semantic（业务规则违例）
3. **重试闭环（retry_with_feedback.py）**
   - 校验失败→把错误列表+原输出回传给 LLM"修复你的 JSON"→重试（次数可配）
   - 实验：注入三类坏输出，统计一轮/两轮修复成功率
4. **修复策略表（repair-strategies.md）**
   - 可自动修复：数字越界 clamp、字符串去首尾空格、tags 去重——做成 sanitizer（明确标注这是"程序修正"而非"模型修正"，记录修正日志）
   - 不可自动修复：枚举值不存在、必填缺失——必须走 LLM 重试

## 输入

- Mock 三类坏输出：缺字段/类型错/语义违规（可组合）
- 10 条工单文本

## 输出

- models/校验/重试闭环代码、修复成功率实验报告

## 约束

1. Python 3.10+，pydantic v2
2. sanitizer 只做无损修复（有损修改禁止，如截断 reply_draft 必须告警而非静默）
3. 每次重试记录（原始输出/错误/修复版本）到修复日志

## 性能要求

- 校验 ≤1ms；重试闭环端到端 ≤10 秒（2 轮上限）

## 异常情况

- LLM 修复后的输出仍不合规：达到最大轮次后抛 ValidationErrorVO 汇总
- 修复回传 Prompt 本身导致输出格式漂移的防御（修复请求也用固定模板）

## 验收标准

1. 模型定义含全部约束且语义校验生效
2. 错误结构化对象信息完整（路径/类型/中文消息）
3. 重试闭环对三类坏输出修复成功率数据完整
4. sanitizer 修正日志与告警可查
5. 修复策略表清晰（自动/人工边界）

## 测试要求

1. 各约束的 pydantic 校验用例
2. 错误转结构化对象的字段完整性
3. 重试闭环的轮次上限与日志

## 交付要求

1. `models.py`、`retry_with_feedback.py`、修复日志存储
2. `repair-strategies.md`、实验报告
3. `test_validation.py`

## 提示

- pydantic 的 validator 分字段级与模型级：跨字段规则（confidence 联动）用 model_validator
- "错误回传修复"是性价比最高的恢复手段：模型自己知道哪里错，给它的错误越具体越好
- 无损修正（去空格/去重）程序做最快，但必须留痕——用户数据容不得静默篡改
- 修复 prompt 要包含原 schema：只给错误不给契约，模型会越修越偏
