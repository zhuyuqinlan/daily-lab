# AQS 与同步工具类

## 难度: ★★★★☆ | 预计时间: 4-6小时

## 背景

CountDownLatch/CyclicBarrier/Semaphore 是并发协同的三大利器，它们的共同底座是 AQS（AbstractQueuedSynchronizer）：state + CLH 变体队列 + 独占/共享两种模式。本任务先学工具再用 AQS 手写同步器，打通"使用"与"原理"。

## 目标

完成本任务后，你将能够：
- 按场景正确选用四类同步工具（Latch/Barrier/Semaphore/Exchanger）
- 描述 AQS 的核心结构（state/队列/独占共享）与获取-释放流程
- 基于 AQS 手写一个简化同步器
- 解释常用并发类的 AQS 血统

## 功能需求

1. **四大工具场景对照（SyncToolsDemo.java）**
   - 同一场景三实现：主任务等 N 个子任务完成（CountDownLatch/CyclicBarrier/CompletableFuture allOf——复用 09-11）
   - 限流场景：Semaphore 控制 3 并发（复用 09-01）；Exchanger 的两线程交换数据一例
   - 选型表：一次性 vs 可重用/等完成 vs 等许可/有无回调
2. **AQS 原理（aqs-notes.md）**
   - 核心三件：volatile int state、CLH 变体双向队列、独占（acquire/release）与共享（acquireShared）模式
   - 图解：线程获取失败入队、park 挂起、前驱释放唤醒的完整时序（自绘）
   - CountDownLatch（共享）/Semaphore（共享）/ReentrantLock（独占+可重入）的 AQS 视角对照
3. **手写同步器（MySync.java）**
   - 基于 AQS（继承 AbstractQueuedSynchronizer）实现一个简化二元闭锁：await/signal
   - 状态迁移与队列行为的日志验证（重写 tryAcquire/tryRelease 并打印）
4. **组合实验**
   - 超时变体：latch.await(timeout)/semaphore.tryAcquire(timeout) 的用法
   - CyclicBarrier 的 broken 状态（参与线程中断）实验

## 输入

- 线程池与任务集（复用 09-07）

## 输出

- 工具对照、AQS 笔记、手写同步器

## 约束

1. 手写同步器必须基于 AQS（禁 synchronized 糊弄）——这正是任务目的
2. 场景对照控制变量（同一任务集三实现）
3. AQS 图解自绘（队列节点/park/唤醒的时序）

## 性能要求

- 无特殊性能要求

## 异常情况

- CountDownLatch 计数归零后不可重置的语义（对比 CyclicBarrier reset）
- Semaphore 公平模式的吞吐代价实验
- 手写同步器的虚假唤醒防护（循环检查）

## 验收标准

1. 四工具场景对照与选型表完成
2. AQS 图解准确（三件要素齐全）
3. 手写同步器行为正确（await 阻塞/signal 放行）
4. 常用类的 AQS 血统表完整
5. 组合实验记录齐全

## 测试要求

1. 同场景三实现对照记录
2. 手写同步器状态迁移断言
3. tryAcquire 超时验证

## 交付要求

1. `SyncToolsDemo.java`、`MySync.java`
2. `aqs-notes.md`（含自绘图）
3. 演示页

## 提示

- AQS 的心智模型："一个 int 状态 + 一条等待队列"——acquire 失败就排队 park，release 就唤醒后继，万变不离其宗
- 三工具的一句话选型：等齐了再走用 Latch、反复集合用 Barrier、限制人数用 Semaphore——按"要不要复用"分
- AQS 的两种模式：独占（锁一次一人）与共享（Latch 放行一批/Semaphore 发 N 张票）——ReentrantReadWriteLock 是两者合体
- 手写 MySync 的意义：AQS 把排队挂起都封装好了，你只需要定义"state 什么时候算获取成功"——模板方法的又一次胜利
