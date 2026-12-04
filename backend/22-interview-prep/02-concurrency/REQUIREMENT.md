# Java 并发面试题

> **优先级：P0** | 面试高频，区分候选人水平的关键考点

## 学习目标
- 系统整理 Java 并发的高频面试题
- 能流畅回答锁机制、线程池、volatile 相关问题
- 能用并发知识分析实际场景问题

## 高频面试题清单
- synchronized 与 Lock 的区别
- synchronized 的锁升级过程（偏向锁 → 轻量级锁 → 重量级锁）
- volatile 的作用（可见性、有序性、禁止指令重排）及应用场景
- volatile 不能保证原子性的原因
- 线程池七大核心参数
- 线程池工作流程（核心线程 → 队列 → 最大线程 → 拒绝策略）
- 四种拒绝策略及适用场景
- AQS 原理（state + CLH 队列 + 独占/共享模式）
- ThreadLocal 原理及内存泄漏问题
- CountDownLatch vs CyclicBarrier vs Semaphore
- CompletableFuture 的使用场景

## 验收标准
- [ ] 整理一份并发面试题文档，每题有完整答案
- [ ] 能画出 AQS 的队列结构图并讲解获取锁流程
- [ ] 能说出线程池参数配置的实际场景（CPU 密集型 vs IO 密集型）
- [ ] 能写出线程安全的单例模式（DCL + volatile）
- [ ] 模拟面试中能流畅回答并发相关提问
