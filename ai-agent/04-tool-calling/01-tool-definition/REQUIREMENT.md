# 工具定义

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

Tool Calling 让模型从"会说话"进化为"会做事"：把函数以 schema 形式声明给模型，模型决定何时调用与传什么参数。工具定义的质量直接决定模型选择的准确率——名字、描述、参数说明都是 Prompt 的一部分。

## 目标

完成本任务后，你将能够：
- 用 OpenAI tools 格式定义一组工具（含 JSON Schema 参数）
- 从 Python 函数自动生成工具定义（docstring→描述）
- 实现工具注册表与 schema 导出
- 验证定义质量对模型选择准确率的影响

## 功能需求

1. **手工定义 5 个工具（tools/builtin.py）**
   - get_weather(city, date?)、search_orders(user_id, status?)、create_ticket(title, priority, description)、get_knowledge(query)、calculate(expression)
   - 完整 OpenAI tools 格式：name/description/parameters(JSON Schema)
2. **自动生成器（tool_decorator.py）**
   - `@tool` 装饰器：从函数签名与 docstring（Google 风格 Args 段）生成 schema
   - 类型映射：str/int/float/bool/list/Optional/Enum/Literal → JSON Schema
   - `to_openai_spec()` 导出与手工版格式一致
3. **工具注册表（registry.py）**
   - 注册/按名获取/列出；重名冲突检测；执行入口 `invoke(name, args)`（本任务先直接调用，03 扩展）
4. **选择准确率实验（tool-lab.md）**
   - 20 条用户请求 → Mock 返回"模型会调哪个工具"（按描述关键词匹配）
   - 实验组：完整描述 vs 描述被清空（只有名字）vs 参数说明缺失——选择准确率对比
   - 相似工具区分实验：search_orders vs get_knowledge 对模糊请求的选择分布

## 输入

- 20 条用户请求（每条标注期望工具）
- Mock 工具选择行为（关键词匹配规则外置）

## 输出

- 工具定义与装饰器、注册表、选择准确率实验报告

## 约束

1. Python 3.10+；自动生成的 spec 必须通过 jsonschema 自检
2. 每个工具描述 ≥2 句：做什么+什么时候用
3. 实验判定自动化（Mock 返回 vs 期望）

## 性能要求

- 装饰器生成 ≤1ms/工具；注册表查询 O(1)

## 异常情况

- 无 docstring 函数装饰时报错并给出修复示例
- 不支持的类型注解（dict[str, Any] 深嵌套）的显式拒绝与文档说明
- 重名注册冲突报错

## 验收标准

1. 5 个手工定义 schema 合法（自检通过）
2. 装饰器对各类类型注解映射正确
3. 手工 vs 自动生成的一致性（同一函数两写法 diff 为空）
4. 描述质量实验数据完整（三组对比）
5. 相似工具区分结论明确

## 测试要求

1. 类型映射矩阵（每类型 ≥1 用例）
2. docstring 解析（含缺 Args 段）
3. 注册表冲突与查询

## 交付要求

1. `tools/builtin.py`、`tool_decorator.py`、`registry.py`
2. `tool-lab.md`
3. `test_tool_definition.py`

## 提示

- 工具描述是给模型看的"函数文档"：写清"何时该用我"比"我是什么"更重要
- 参数 description 里写清格式约束（"日期 YYYY-MM-DD"）能大幅降低参数错误
- 相似工具是选择错误的重灾区：在描述里写明与相邻工具的分工边界
- @tool 装饰器让"定义"与"实现"永不分家——手写 schema 迟早漂移
