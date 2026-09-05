# 函数执行

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

04-03 的执行器是同步线程模型；本任务在 asyncio 世界重建执行管线：async 函数、事件循环中的超时、并发聚合、结构化结果。这也是后续异步 Agent（09-agent 的循环）的执行底座。

## 目标

完成本任务后，你将能够：
- 实现 async 原生的函数执行器
- 掌握 asyncio.wait_for/TaskGroup 的超时与并发语义
- 处理同步函数在异步世界的桥接（to_thread）
- 建立异步执行的取消与清理语义

## 功能需求

1. **异步执行器（async_executor.py）**
   - `async execute(name, args, ctx) -> ToolResult`：FuncDef 声明 sync/async，sync 自动 `asyncio.to_thread` 桥接
   - 超时：`asyncio.wait_for` 包裹；取消语义：CancelledError 传播与 finally 清理验证
2. **并发聚合（async_aggregate.py）**
   - `gather_results(calls, strategy)`：gather 全并发 / 有序输出（保序对齐 call_id）/ 信号量限流（复用 01-08 概念到 asyncio.Semaphore）
   - 异常策略：return_exceptions 对照自定义聚合（部分失败聚合对象）
3. **取消实验（async-lab.md）**
   - 超时取消：异步函数内部 try/finally 验证清理代码执行
   - to_thread 桥接的同步阻塞函数：超时后线程仍在跑的事实记录（与真正异步的差异）
   - 取消风暴：整批超时时全部任务的状态
4. **性能对比**
   - 10 个 IO Mock（各 500ms）：串行 vs 并行 vs 限流（3 并发）三档耗时
5. **与 04-03 的对照文档（async-vs-thread.md）**
   - 线程模型 vs 事件循环模型：开销/并发上限/取消能力/适用场景

## 输入

- 6 个函数改写为 async（IO 模拟 sleep）
- 取消/超时/并发测试脚本

## 输出

- async 执行器与聚合、实验报告、对照文档

## 约束

1. Python 3.10+（TaskGroup 为 3.11+，若用需注明版本或用 gather 等价实现）
2. 同步函数桥接必须显式标注（自动检测 sync/async）
3. 全部实验输出含事件循环内时间戳（验证并发性）

## 性能要求

- 并发 10×500ms 总耗时 ≤800ms；执行器单次开销 ≤0.5ms

## 异常情况

- 事件循环阻塞（同步长任务误直调）的检测与告警（loop 监控或文档化）
- CancelledError 被业务代码吞掉的防御（finally 中吞掉后重新抛出的模式示范）
- 聚合时部分任务已被取消的结果语义（cancelled 状态字段）

## 验收标准

1. async 执行器超时/取消/桥接三语义正确
2. 聚合三策略（全并发/保序/限流）行为与数据达标
3. 取消风暴实验：清理代码全部执行（日志证据）
4. 性能对比三档数据完整
5. 对照文档结论清晰

## 测试要求

1. 超时与 finally 清理的断言
2. 保序聚合（完成顺序随机 × 输出顺序固定）
3. to_thread 超时后线程行为的记录测试

## 交付要求

1. `async_executor.py`、`async_aggregate.py`
2. `async-lab.md`、`async-vs-thread.md`
3. `test_async_executor.py`

## 提示

- asyncio 的超时是"协作式取消"：函数要配合（可 await 点），纯 CPU 循环杀不动
- to_thread 是同步库进异步世界的桥，但要清楚：超时取消后那个线程还活着
- 保序聚合靠"提交序号→完成回填"，是并行任务对齐的异步版标准做法
- 09-agent 的 Agent 循环将直接复用本执行器——把它做对，后面一路绿灯
