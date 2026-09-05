# CompletableFuture

## 难度: ★★★★☆ | 预计时间: 4-6小时

## 背景

CompletableFuture 弥补了 Future 的三大缺陷：可注册回调、可链式编排、可组合多个异步结果。它是 Java 异步编程的核心工具，也是理解响应式编程、虚拟线程时代回调地狱演进的基础。

本任务实现真实业务的异步编排：并行聚合、依赖编排、超时兜底与异常恢复。

## 目标

完成本任务后，你将能够：
- 区分 thenApply/thenCompose/thenCombine 的使用场景
- 掌握 Async 后缀版本与线程池指定
- 编排"并行聚合 + 任一失败降级"的业务流程
- 使用超时与异常恢复构造健壮的异步链

## 功能需求

1. **并行聚合（ParallelAggregation.java）**
   - 模拟商品详情页：商品信息、价格、库存、评论四个服务并行查询（各 sleep 不同）
   - 用 allOf + join 聚合，总耗时接近最慢者；统计同步串行 vs 异步并行耗时
2. **依赖编排（DependentFlow.java）**
   - 下单流程：查库存→(成功)锁库存→创建订单→发送通知，用 thenCompose 串接
   - 中间环节失败时链条终止并携带失败原因
3. **组合与竞速（CombineAndRace.java）**
   - thenCombine 合并两个独立结果（如价格×折扣）
   - applyToEither 实现主备两个服务竞速：谁先返回用谁
4. **超时与异常（ResilientChain.java）**
   - orTimeout/completeOnTimeout 实现超时兜底（JDK9+，JDK8 用 scheduledExecutor 方案并注释说明）
   - exceptionally/handle 实现降级：失败返回缓存值并记录日志
5. **线程池实验**
   - 对比默认 ForkJoinPool 与自定义池下的线程名（证明 Async 任务池来源）

## 输入

- 各模拟服务的延迟与返回值为程序内定义
- 线程池参数可配置

## 输出

- 各编排的最终结果与耗时数据
- 失败/超时路径的降级结果与日志

## 约束

1. 使用 Java 8 或更高版本（JDK9+ API 需注释说明版本）
2. 生产代码禁止使用无参 Async 版本跑阻塞任务（默认池饥饿问题），笔记说明原因
3. 每条链路必须处理异常，不允许裸 join 吞异常挂死

## 性能要求

- 四服务（各 200ms）并行聚合总耗时 ≤ 400ms

## 异常情况

- 链中任一环节异常：后续 thenApply 不执行、handle/exceptionally 接管，验证传递规则
- allOf 有失败时 join 抛 CompletionException，getCause 得原异常

## 验收标准

1. 并行聚合耗时达标并打印串行/并行对比
2. 依赖编排失败即停且原因可追溯
3. 竞速实验证明先到者胜（打印两服务实际完成时间）
4. 超时与降级路径全部验证
5. 线程池实验结论清晰；编译运行无错误

## 测试要求

1. 全部成功、中间失败、全部失败三种链路
2. 超时阈值大于/小于任务时长两种配置
3. thenApply 与 thenCompose 在"返回 CF"时的差异验证（嵌套 CF 展平）

## 交付要求

1. `ParallelAggregation.java`、`DependentFlow.java`、`CombineAndRace.java`、`ResilientChain.java`
2. 附编译运行命令
3. 耗时数据与"默认池风险"笔记

## 提示

- thenApply 转换值，thenCompose 扁平化 CF<CF<T>>，类比 map 与 flatMap
- allOf 返回 CF<Void>，需再逐个 join 取各结果
- 超时兜底的 JDK8 实现思路：调度一个延时 complete 的任务竞速
- 阻塞 IO 任务务必传自定义池：supplyAsync(task, pool)
