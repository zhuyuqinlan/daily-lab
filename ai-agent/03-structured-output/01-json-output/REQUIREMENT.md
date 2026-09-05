# JSON 输出

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

Agent 要与程序交互就必须让 LLM 输出结构化数据，JSON 是通用语。难点：模型爱夹带解释文字、爱用 markdown 代码围栏、爱输出非法 JSON。本任务建立"请求约束+稳健解析"的基础能力。

## 目标

完成本任务后，你将能够：
- 用 Prompt 约束模型只输出 JSON
- 实现稳健的 JSON 提取与解析（容错 markdown 围栏/前后缀文本）
- 使用 response_format（json_object）能力（若可用）
- 统计解析成功率并建立失败样本库

## 功能需求

1. **Prompt 约束（prompts/json_basic.j2）**
   - 明确"只输出 JSON，无解释无围栏"；给出字段与类型示例
   - temperature 建议 0（结构化任务）并说明理由
2. **解析器（json_parser.py）**
   - `extract_json(text) -> dict`：剥离 ```json 围栏、定位首个 {...} 或 [...]、json.loads
   - `parse_llm_json(text) -> ParseResult(data, raw, ok, error)`：不抛异常版本
3. **json_mode 实验（json-lab.md）**
   - 有/无 response_format={"type":"json_object"} 的解析成功率对比（Mock 模拟两种行为）
   - 有/无 Prompt 约束的对比；temperature 0 vs 1 的格式稳定性
   - 三种"污染"用例：夹带解释、代码围栏、尾随逗号——解析器的容错表现
4. **失败样本库（failures.jsonl）**
   - 解析失败的原始输出自动归档，供 08-error-recovery 使用
5. **封装进 LLMClient**
   - `complete_json(messages, schema_hint=None) -> dict`，内部接解析器

## 输入

- 10 条工单文本（转 JSON：类别/紧急度/用户情绪）
- Mock 三档行为配置（干净输出/围栏输出/夹带解释）

## 输出

- 解析器与封装方法、实验报告、失败样本库

## 约束

1. Python 3.10+；解析器零第三方依赖（json + re）
2. 所有实验记录成功率分母（调用次数）
3. Mock 行为档位可配置，保证实验可复现

## 性能要求

- 解析器处理 100KB 文本 ≤50ms

## 异常情况

- 空响应/纯文本响应：ok=False 且 error 明确
- 嵌套代码围栏（JSON 内含 ``` 字符串）的解析边界记录
- 超大输出（截断的 JSON）识别为 truncation 而非格式错误

## 验收标准

1. 解析器对三种污染用例的正确处理（至少围栏与前缀剥离）
2. 实验矩阵数据完整（4 组对比）
3. fail-fast 与 parse_llm_json 两种 API 语义正确
4. 失败样本自动归档生效
5. complete_json 集成可用

## 测试要求

1. 各污染形态的解析用例（正/反）
2. 截断 JSON 的识别
3. 完整调用链（Mock→解析）集成测试

## 交付要求

1. `json_parser.py`、Prompt 模板、LLMClient 扩展
2. `json-lab.md`、`failures.jsonl`
3. `test_json_parser.py`

## 提示

- "只输出 JSON"要写两遍：system 里一次、user 末尾再强调一次——实测遵守率差异
- json_object 模式不是银弹：字段名和类型仍会漂移，schema 校验（下一任务）才是终点
- 解析器先处理最常见的三种污染（围栏/前后缀/解释句），覆盖 90% 现场
- 失败样本是最有价值的资产：它们驱动后续所有恢复与优化工作
