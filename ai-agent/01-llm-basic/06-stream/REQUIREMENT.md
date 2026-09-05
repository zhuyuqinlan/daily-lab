# 流式输出

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

长回答等 30 秒才出一屏是灾难体验，流式（SSE）让 token 边生成边到达。OpenAI 兼容接口用 `stream=true` + SSE 分片（`data: {...}` 行）实现。理解分片结构、增量拼接与异常中断处理，是做打字机效果与实时管道的基础。

## 目标

完成本任务后，你将能够：
- 解释 SSE 流式响应的报文结构与分片语义
- 实现流式调用与增量文本拼接
- 处理流中断、超时与 usage 统计（stream_options）
- 用终端实现打字机效果并统计首 token 延迟

## 功能需求

1. **流式方法（llm_client.py 扩展）**
   - `stream_chat(messages) -> Iterator[str]`：逐片产出增量文本（delta.content）
   - 处理 `[DONE]` 终止标记与 usage 分片（`stream_options={"include_usage": true}`，Mock 支持可简化并注明）
2. **Mock 流式（mock_server.py 扩展）**
   - 返回 `text/event-stream`，按 20ms 分片推送一段预置文本
   - 支持模拟中断：header `X-Mock-Abort` 触发中途断流
3. **打字机 CLI（stream_cli.py）**
   - 逐 token 打印（flush）；统计首 token 延迟（TTFT）与总耗时
   - Ctrl+C 中断时打印已收到部分
4. **中断实验（stream-lab.md）**
   - 正常流：分片计数、拼接结果与非流式结果一致性对比
   - 模拟中断：已收片段保留、异常类型记录、重试衔接策略讨论
5. **延迟对比**
   - 同一长回答：非流式"总等待"vs 流式 TTFT+总时长，形成体感对比数据

## 输入

- 预置长回答文本（Mock 内置）
- stream_cli 的用户提问

## 输出

- 流式拼接完整文本；TTFT/总耗时数据；实验记录

## 约束

1. Python 3.10+；SDK 流式迭代器或 httpx 手解 SSE 二选一（写明）
2. 中断不得静默：必须抛出或返回可辨识状态
3. usage 分片缺失时（旧实现）记录为不可用而非报错

## 性能要求

- Mock TTFT ≤100ms；分片解析开销 <1ms/片

## 异常情况

- 网络中断（Mock Abort）：抛 `StreamAbortedError` 且已收文本可访问
- 服务端超时（无 DONE）：超时器触发并保留部分结果
- 非法分片（非 JSON）跳过并计数，不中断整流

## 验收标准

1. 流式拼接文本与非流式语义一致
2. TTFT 统计准确（Mock 可校验）
3. 中断路径的异常与部分结果处理正确
4. 打字机 CLI 体验正常（Ctrl+C 干净退出）
5. 延迟对比数据完整

## 测试要求

1. 分片乱序防御（按序拼接断言；SSE 本身有序，验证假设）
2. 空流（立即 DONE）返回空串
3. usage 分片解析（若实现）

## 交付要求

1. `llm_client.py`/`mock_server.py`/`stream_cli.py` 更新
2. `stream-lab.md`
3. `test_stream.py`

## 提示

- SSE 格式是"事件行 + data 行"，OpenAI 风格每片一个 JSON，最后一片 data: [DONE]
- delta.content 为 None 的分片（角色帧/usage 帧）要跳过而不是拼出 "None"
- TTFT 是流式最大价值指标，用户体感由它决定而非总时长
- 中断续传（把已收文本作为前缀重新请求）是实用技巧，笔记里记录思路
