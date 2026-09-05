# 上下文管理

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

上下文窗口有限且按 token 计费：历史越长越贵越慢，超限直接报错。上下文管理是所有对话系统的必答题——保留什么、丢弃什么、如何压缩。滑窗与摘要压缩是两个基础策略。

## 目标

完成本任务后，你将能够：
- 检测对话接近窗口上限并用可控方式裁剪
- 实现滑动窗口与摘要压缩两种策略
- 对比两种策略在"记忆保持"与"成本"上的表现
- 设计可插拔的上下文策略接口

## 功能需求

1. **策略接口（context_strategies.py）**
   - `class ContextStrategy: fit(messages, token_budget) -> messages`（保持 system 在首位）
   - `SlidingWindow(max_tokens)`：保留最近 N 轮，从最旧丢弃
   - `SummaryCompression(keep_recent, client)`：旧历史交给 LLM 生成摘要，替换为一条 system/assistant 摘要消息
2. **窗口检测（复用 04 的计数器）**
   - `estimate(messages) -> int`；接近预算 80% 时触发压缩的钩子
3. **实验对比（context-lab.md）**
   - 构造 40 轮对话脚本（每轮埋一个事实，如"第 3 轮说我喜欢苹果"）
   - 滑窗：窗口外事实必然丢失——验证遗忘现象
   - 摘要：验证摘要后早期事实的保持率（10 个埋点答对几个）
   - 成本对比：两策略在 40 轮时的累计 token 消耗
4. **长对话 CLI 集成**
   - chat_cli（03）加 `--strategy window|summary --budget N` 参数

## 输入

- 40 轮对话脚本（facts.json 定义埋点与问题）
- token 预算参数（如 2000）

## 输出

- 策略实现与实验对比表（保持率/成本/延迟）

## 约束

1. 摘要调用失败时降级为滑窗并记录日志
2. system 消息永远保留且不参与压缩
3. 摘要 prompt 单独文件（prompts/summary.txt），可被 02-prompt 阶段复用迭代

## 性能要求

- 摘要压缩单次触发 ≤5 秒（含 LLM 调用）
- fit() 纯计算部分 ≤100ms（40 轮规模）

## 异常情况

- 预算小于"system+最新一轮"时抛 `ContextOverflowError`
- 摘要返回空文本时保留原历史并告警（安全优先）

## 验收标准

1. 两种策略实现符合接口且行为正确
2. 滑窗遗忘现象与摘要保持率有数据
3. 成本对比表完整
4. 80% 阈值触发机制生效（日志证据）
5. CLI 集成可用

## 测试要求

1. fit() 后 token 数 ≤ 预算（用计数器断言）
2. system 消息始终存在且为第一条
3. 摘要降级路径（Mock LLM 抛错）

## 交付要求

1. `context_strategies.py` 与 CLI 更新
2. `context-lab.md` 与 facts.json
3. `test_context.py`

## 提示

- 摘要丢细节是本质缺陷：数字/名称类关键信息建议结构化外存（Memory 阶段展开）
- 滑窗的成本可预测，摘要多一次调用但省长期成本——按对话时长选型
- "事实埋点"是评估记忆能力的土办法，够本任务用；严谨评估留到 14-evaluation
- 压缩触发点放在 80% 而非 100%，给摘要调用本身留 token 余量
