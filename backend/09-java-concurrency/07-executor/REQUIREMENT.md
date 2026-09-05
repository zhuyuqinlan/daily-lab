# 线程池

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

线程的创建与销毁成本高，线程池以复用换性能并提供了排队、拒绝、监控等治理能力。ThreadPoolExecutor 的七大参数与执行流程是并发面试必考，Executors 静态工厂的缺陷（无界队列、无界线程）是生产事故常见来源。

本任务吃透执行流程、拒绝策略与参数调优，并写一个参数动态可调的池。

## 目标

完成本任务后，你将能够：
- 默写 ThreadPoolExecutor 七参数与任务提交流程
- 解释四种拒绝策略的适用场景
- 依据任务类型（CPU/IO）估算核心参数
- 观察池状态与队列积压并做监控

## 功能需求

1. **执行流程实验（ExecutorFlowDemo.java）**
   - 构造 core=2、max=4、队列=2、自定义线程名的池
   - 连续提交 8 个慢任务，打印每个任务被第几个线程执行、何时入队、何时扩到 max、何时触发拒绝
2. **拒绝策略对比（RejectionPolicyDemo.java）**
   - 四种内置策略各跑一次打满场景，记录行为（异常/丢弃/丢弃最老/调用者执行）
   - 实现自定义拒绝策略：写日志+落盘待重试队列
3. **参数估算实验（PoolSizing.java）**
   - CPU 密集任务（素数计算）与 IO 密集任务（Thread.sleep 模拟）分别在 core=1/2/4/8 下的吞吐对比
   - 按 Ncpu 与 Ncpu*(1+W/C) 理论值对比实测，写结论
4. **动态调参（DynamicPool.java）**
   - 运行中调用 setCorePoolSize/setMaximumPoolSize 动态扩缩容并观察行为

## 输入

- 任务数、线程数、队列长度、任务时长等均为程序参数
- 拒绝实验需将队列打满

## 输出

- 执行流程时间线打印
- 拒绝策略行为表、参数吞吐表、动态调参观察记录

## 约束

1. 使用 Java 8 或更高版本
2. 所有池必须显式 new ThreadPoolExecutor（禁用 Executors 快捷方法，笔记说明原因）
3. 任务必须捕获异常，验证"未捕获异常导致任务静默消失"的现象并解释 afterExecute 监控方案

## 性能要求

- 参数实验数据完整即可，无硬性指标

## 异常情况

- 提交到已 shutdown 的池抛 RejectedExecutionException，演示
- 任务内抛 RuntimeException 的现象记录（其余任务不受影响）

## 验收标准

1. 执行流程时间线与理论流程一致（核心→队列→max→拒绝）
2. 四种拒绝策略行为记录正确
3. 两类任务的吞吐曲线与理论估算对照并有结论
4. 动态调参观察记录完整
5. 编译运行无错误

## 测试要求

1. shutdown 与 shutdownNow 的差异（队列中任务与运行中任务的处理）
2. awaitTermination 的正确收尾用法
3. allowCoreThreadTimeOut 行为观察

## 交付要求

1. `ExecutorFlowDemo.java`、`RejectionPolicyDemo.java`、`PoolSizing.java`、`DynamicPool.java`
2. 附编译运行命令
3. 数据记录与"禁用 Executors 的原因"笔记

## 提示

- 提交顺序：core 未满建线程 → 入队 → 队满建至 max → 再满拒绝
- IO 密集估算需要 W/C（等待/计算比），实验里 sleep 时长即 W
- CallerRunsPolicy 让提交线程自己执行，天然形成背压
- getActiveCount/getQueue().size() 可做简易监控面板
