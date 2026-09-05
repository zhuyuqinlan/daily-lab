# Schema 定义

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

"是 JSON"不等于"是对的 JSON"。JSON Schema 用声明式规则描述期望结构：类型、必填、枚举、范围。schema 同时是三样东西：给模型的提示（示例）、给解析器的校验规则、给调用方的类型契约。

## 目标

完成本任务后，你将能够：
- 编写工单分类任务的完整 JSON Schema
- 实现 schema→Prompt 提示片段的自动生成
- 用 schema 驱动校验并给出人话错误信息
- 维护 schema 版本与兼容性

## 功能需求

1. **Schema 编写（schemas/ticket_analysis.schema.json）**
   - 字段：label(enum 4 值)/sentiment(enum)/confidence(0-1 number)/tags(array of string)/reply_draft(string, maxLength)
   - required 全部、additionalProperties: false
2. **Schema→Prompt 生成（schema_to_prompt.py）**
   - 把 JSON Schema 渲染为模型友好的字段说明（类型/枚举值/范围/示例），插入 Prompt 模板
   - 与手写 Prompt 对比效果（解析成功率+schema 校验通过率）
3. **校验器（validator.py）**
   - `validate(data, schema) -> list[str]`：自实现核心校验（类型/enum/required/范围/额外字段），错误信息中文化并指出字段路径（如 tags[2] 不是字符串）
   - 与 jsonschema 库实现交叉对拍（安装为开发依赖）
4. **版本兼容（schema_versions/）**
   - v1→v2：新增字段 priority（可选）；验证旧输出对新 schema 仍通过（向后兼容设计）
   - 破坏性变更示例（改枚举值）的迁移说明文档
5. **集成**
   - complete_json(schema=...) 链路：Prompt 注入 schema 说明 + 响应校验 + 不通过时返回结构化错误

## 输入

- schemas/*.json；10 条工单文本；Mock 按提示质量返回不同合规度的输出

## 输出

- Schema 文件、生成器、校验器、集成链路、兼容性文档

## 约束

1. Python 3.10+；自实现校验器不允许调库（jsonschema 仅用于对拍）
2. 错误信息必须是"人话+路径"，可直接展示给开发者
3. schema 文件带 $id 与版本注释

## 性能要求

- 校验 ≤1ms（中等对象）

## 异常情况

- schema 本身非法（JSON 结构错误）的启动自检
- data 非 dict 的快速失败
- 枚举外值/超范围数字的错误信息准确性

## 验收标准

1. Schema 覆盖六类约束且通过 jsonschema 自检
2. 自动生成 Prompt 与手写版对比数据完整
3. 自实现校验器与 jsonschema 对拍 ≥20 用例零分歧
4. v1→v2 兼容性验证通过；破坏性变更文档清晰
5. complete_json 集成链路可用

## 测试要求

1. 各约束类型的正反用例（每个约束 ≥3 用例）
2. 错误路径信息的正确性断言
3. schema→prompt 渲染的快照测试

## 交付要求

1. `schemas/`、`schema_to_prompt.py`、`validator.py`
2. 兼容性文档（schemas/CHANGELOG.md）
3. `test_validator.py`

## 提示

- additionalProperties:false 必须写——不然模型送你一堆额外字段
- 枚举校验是最高频失败点：把枚举值直接写进 Prompt 并给一个"其他"出口
- schema 驱动生成 Prompt 消灭"提示与校验不一致"这类低级错误
- 字段命名用 snake_case 并与代码 dataclass 对齐，减少转换层
