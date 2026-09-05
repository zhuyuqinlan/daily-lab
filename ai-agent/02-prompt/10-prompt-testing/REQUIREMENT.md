# Prompt 测试

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

Prompt 测试 = 带判定的回归测试：输入固定、输出可变、判定自动化。没有测试的 Prompt 迭代就是赌博。本任务把 01~09 的零散评测统一成"测试框架"：用例管理、判定器、CI 集成、报告。

## 目标

完成本任务后，你将能够：
- 设计多层测试集（冒烟/功能/边界/安全）
- 实现多种判定器（精确/包含/JSON schema/语义近似）
- 搭建 Prompt 回归测试 runner 并接入 CI 脚本
- 输出可读的测试报告与趋势

## 功能需求

1. **测试用例体系（tests/）**
   - 四层：smoke（3 例快检）/ functional（01+03 全集 18 例）/ edge（边界 8 例）/ security（08 攻击集）
   - 用例格式：name/input/expected/assert_type/prompt_version
2. **判定器库（assertions.py）**
   - exact：精确匹配；contains：关键词包含；json_schema：结构+字段校验
   - regex：正则匹配；llm_judge（可选）：用 LLM 按评分标准判 0/1（成本高，标注慎用）
3. **Runner（prompt_test_runner.py）**
   - `run(tests, prompt_version, model)`：并发执行、收集结果、失败详情（实际输出/判定差异）
   - 退出码语义：0 全过 / 1 有失败 / 2 基础设施错误（复用 19 思想）
4. **报告（report.py）**
   - markdown 报告：分层通过率、失败明细、与上一次运行的对比（历史存 SQLite 或 JSON）
   - 趋势：最近 N 次运行的通过率折线（文本图）
5. **CI 接入（run_ci.sh 或 GitHub Actions 片段）**
   - 提交触发 smoke+functional；每日全量（四层）；门禁逻辑复用 09
6. **回归演练（testing-lab.md）**
   - 注入一个劣化 Prompt：CI 拦截记录；修复后绿灯记录

## 输入

- 全部前序测试集与 Prompt 版本库（09）
- Mock 评测环境

## 输出

- 测试框架代码、四层用例、CI 脚本、报告与演练记录

## 约束

1. Python 3.10+；判定器与用例解耦（同用例可换判定）
2. llm_judge 若实现必须标注成本与不稳定风险，不作为门禁依据
3. runner 支持超时（单用例 30s）与重试预算（最多 1 次）

## 性能要求

- functional 层 18 例并发执行 ≤30 秒（Mock）

## 异常情况

- 判定器异常按用例失败处理并标注 infra=false
- 用例文件格式错误的启动自检报错
- 历史报告损坏时的降级（只出当次报告）

## 验收标准

1. 四层用例齐备且分层意图清晰
2. 四种判定器行为正确（含边界）
3. runner 退出码/超时/重试语义正确
4. 报告含趋势对比
5. 劣化拦截演练闭环

## 测试要求

1. 各判定器的单元测试（正/反例）
2. runner 的退出码矩阵（全过/失败/infra 错）
3. 并发执行的结果收集无丢失

## 交付要求

1. `assertions.py`、`prompt_test_runner.py`、`report.py`、tests/ 目录
2. CI 脚本、`testing-lab.md`
3. `test_framework.py`（自测框架的测试）

## 提示

- 冒烟集是"10 秒钟的安全感"，先跑它再决定要不要跑全量
- 判定器选择原则：能精确就精确，模糊判定留给人审或标注为建议
- 把"测试失败"输出做成可行动的（实际输出 vs 期望 diff），否则没人看报告
- CI 里 Prompt 测试和单测同级对待：红就不许合并
