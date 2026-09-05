# Lock

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

ReentrantLock 是 synchronized 之外的显式锁：支持公平锁、可中断获取、超时获取、多条件等待。AQS（AbstractQueuedSynchronizer）是其底座，也是理解并发工具类的万能钥匙。

本任务对比两种锁的能力差异，实现超时与可中断获取，并初探 AQS 的队列行为。

## 目标

完成本任务后，你将能够：
- 熟练使用 ReentrantLock 的标准模板（finally 释放）
- 使用 tryLock 超时获取与 lockInterruptibly 可中断获取
- 对比公平锁与非公平锁的吞吐与饥饿
- 描述 AQS 的 CLH 变体队列与 state 的角色

## 功能需求

1. **标准用法实验（LockBasics.java）**
   - ReentrantLock 重写 03-synchronized 的计数器实验，验证正确性
   - 演示忘记 unlock 导致死锁的现象（10 秒超时检测兜底）
2. **超时获取（TryLockDemo.java）**
   - 线程 A 持锁 3 秒，线程 B tryLock(1, SECONDS) 获取失败走降级逻辑，打印两条路径
3. **可中断获取（InterruptibleLockDemo.java）**
   - 线程 A 长期持锁，线程 B lockInterruptibly 阻塞中；主线程 interrupt B，B 中断退出不死等
   - 对比 synchronized 下 interrupt 无效（B 仍阻塞）的现象
4. **公平性实验（FairnessBenchmark.java）**
   - 公平/非公平锁各跑 8 线程 × 10 万次竞争，统计吞吐与最大等待时间差（饥饿观察）

## 输入

- 线程数、迭代次数、持锁时长为程序常量或参数

## 输出

- 计数正确性结果；超时/中断路径打印；公平性数据表

## 约束

1. 使用 Java 8 或更高版本
2. lock 必须配 finally unlock；tryLock 分支不得遗漏释放
3. 公平性实验需固定随机种子保证可复现

## 性能要求

- 无硬性指标，非公平锁吞吐通常高于公平锁（如实记录并解释）

## 异常情况

- unlock 由未持锁线程调用抛 IllegalMonitorStateException，演示
- tryLock 零参数与带超时参数的语义差异在注释中说明

## 验收标准

1. 计数实验结果正确且模板规范
2. 超时获取与可中断获取行为与预期一致
3. 公平/非公平对比数据完整，饥饿结论明确
4. 忘记 unlock 的死锁现象与兜底策略记录
5. 编译运行无错误

## 测试要求

1. 可重入性验证（同线程多次 lock）
2. 多线程同时 tryLock 只有一个成功
3. interrupt 发生在获取成功前后的两种时序

## 交付要求

1. `LockBasics.java`、`TryLockDemo.java`、`InterruptibleLockDemo.java`、`FairnessBenchmark.java`
2. 附编译运行命令
3. 数据记录与 AQS 要点笔记

## 提示

- 标准模板：lock(); try { ... } finally { unlock(); }
- tryLock 立即返回版本适合"忙则降级"，带超时版本适合"有限等待"
- 公平锁按队列顺序唤醒，代价是吞吐；非公平锁允许插队
- AQS 要点：state 表同步状态，获取失败的线程入队并 park，释放时唤醒后继
