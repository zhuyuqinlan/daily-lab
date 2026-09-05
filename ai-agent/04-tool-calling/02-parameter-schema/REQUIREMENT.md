# 参数 Schema

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

模型传的参数是"建议"不是"事实"：类型错、枚举越界、格式不对（日期写成中文）都常态。参数 Schema + 程序侧校验与规范化，是"模型输出→可信调用"之间必经的质检站。

## 目标

完成本任务后，你将能够：
- 为工具参数编写精细 JSON Schema（类型/格式/枚举/范围/互斥）
- 实现参数校验与自动规范化（宽容解析）
- 校验失败时生成"参数修复反馈"回传模型
- 统计参数错误类型分布指导 schema 优化

## 功能需求

1. **精细 Schema（升级 01 工具）**
   - get_weather.date：format date、默认今天；priority：enum；create_ticket：description minLength、title maxLength；calculate.expression：pattern 限制安全字符集
   - search_orders：status 枚举 + user_id 格式；增加互斥示例（anyOf）
2. **校验与规范化（param_validator.py）**
   - `validate_args(tool, args) -> ValidatedArgs|ParamErrors`
   - 规范化：日期中文/斜杠格式→ISO、数字字符串→int、枚举走 03-06 的对齐器思路
   - 错误结构化：{path, message, suggestion}（suggestion 给出期望格式）
3. **修复反馈闭环（fix_loop.py）**
   - 校验失败→把错误列表回传模型重新出参→再校验（≤2 轮）
   - Mock 注入错误参数实验：修复成功率
4. **错误分布统计（param-lab.md）**
   - 50 条含噪请求（Mock 生成：日期中文、枚举变体、缺必填、类型错）
   - 统计：各错误类型频次、规范化挽回率、需回传重试的比例
5. **schema 反哺**
   - 根据频次表优化 schema（如日期 format 说明加示例）后的错误率对比

## 输入

- 01 的工具集；Mock 参数污染配置
- 规范化规则表（normalizers.yaml）

## 输出

- 精细 schema、校验/规范化/修复闭环代码、分布统计报告

## 约束

1. Python 3.10+；规范化必须无损且有日志（原始值→规范值）
2. calculate.expression 的 pattern 必须拒绝调用类字符串（防注入预演，09 展开）
3. 修复回传 ≤2 轮，之后失败透出

## 性能要求

- 校验+规范化 ≤2ms/次

## 异常情况

- 规范化歧义（01/02/2024 是哪国格式）的策略：配置声明 + 不确定即拒绝
- 模型修复后引入新错误的循环防御（轮次上限）
- anyOf/互斥参数的校验错误可读性

## 验收标准

1. 精细 schema 全部生效（自检+校验用例）
2. 规范化挽回率数据完整（预期 ≥60% 噪声被挽回）
3. 修复闭环成功率与轮次统计
4. 错误频次表与 schema 反哺迭代记录
5. 全流程可重放

## 测试要求

1. 各规范化规则单测（含歧义拒绝）
2. 修复反馈消息的可读性断言
3. pattern 校验对恶意字符串的拒绝

## 交付要求

1. `param_validator.py`、`fix_loop.py`、`normalizers.yaml`、升级版工具 schema
2. `param-lab.md`
3. `test_param.py`

## 提示

- 校验器的产出不是 True/False 而是"给模型的修改建议"——建议质量决定修复速度
- 格式类错误（日期/电话）九成能靠规范化解决，别浪费重试预算
- schema 里给 example 是参数质量的免费杠杆：模型模仿示例比读规则准
- 互斥参数用 anyOf 描述太绕时，宁可拆成两个工具——工具边界清晰优于大而全
