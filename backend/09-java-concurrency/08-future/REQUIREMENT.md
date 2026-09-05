# Future

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

Future 代表一个"尚未完成的结果"，把异步任务的提交与获取解耦。get 的阻塞语义、超时与取消、isDone 轮询，是异步编程的基础词汇；其"只能阻塞等待"的局限也直接引出 CompletableFuture。

本任务用 Future 编排异步任务，踩一遍阻塞与取消的坑，为异步进阶做铺垫。

## 目标

完成本任务后，你将能够：
- 用 submit/FutureTask 提交异步任务并获取结果
- 正确处理超时、取消与异常
- 理解 cancel 的 mayInterruptIfRunning 语义
- 说出 Future 的三大局限

## 功能需求

1. **基础编排（FutureBasics.java）**
   - 并行调用三个模拟 RPC（各 sleep 不同时长），总耗时接近最慢者而非三者之和
   - 按提交顺序 get，统计总耗时验证并行效果
2. **超时与降级（FutureTimeout.java）**
   - get(500, MILLISECONDS) 超时后取消任务并使用默认值，打印降级路径
3. **取消语义实验（FutureCancel.java）**
   - 三种状态取消：任务未开始（cancel 成功且不执行）、运行中（mayInterruptIfRunning=true/false 两种行为）、已完成（返回 false）
   - 验证取消后 get 抛 CancellationException
4. **异常传递（FutureException.java）**
   - 任务内抛异常：get 时抛 ExecutionException 且 getCause 为原异常
   - 对比 FutureTask.runAndReset 场景下异常被吞的说明（笔记）

## 输入

- 模拟 RPC 时长、超时阈值等程序常量

## 输出

- 各实验的耗时、路径与异常打印

## 约束

1. 使用 Java 8 或更高版本，仅用 Future/FutureTask/ExecutorService
2. 禁止使用 CompletableFuture（下一任务的主角）
3. 所有任务响应中断（循环里检查 isInterrupted 或 sleep 可中断）

## 性能要求

- 三任务（100/200/300ms）并行总耗时 ≤ 500ms

## 异常情况

- get 阻塞中被 interrupt 抛 InterruptedException 并恢复中断标志
- cancel(true) 后运行中任务收到中断，验证其确实退出

## 验收标准

1. 并行编排耗时达标并打印证据
2. 超时降级路径正确（任务被取消、默认值返回）
3. 三种取消场景行为记录完整且符合规范
4. 异常传递路径验证正确
5. 编译运行无错误

## 测试要求

1. 任务先完成/后完成两种 get 顺序
2. 超时阈值大于任务时长时不触发超时
3. cancel(false) 时运行中任务继续完成且 get 返回正常结果

## 交付要求

1. `FutureBasics.java`、`FutureTimeout.java`、`FutureCancel.java`、`FutureException.java`
2. 附编译运行命令
3. 输出记录与"Future 局限"笔记（引出下一任务）

## 提示

- get 无参版本会无限阻塞，生产代码必须带超时
- cancel(true) 只是发出中断信号，任务代码不响应中断就无法真正取消
- ExecutionException 包装了任务内异常，getCause 才是元凶
- Future 的局限：不能注册回调、不能链式编排、不能合并多个 Future——写进笔记
