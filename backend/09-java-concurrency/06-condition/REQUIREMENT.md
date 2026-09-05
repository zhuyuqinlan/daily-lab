# Condition

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

Condition 是 Lock 配套的等待/通知机制，替代 Object.wait/notify，且一把锁可挂多个条件队列——这是它相对 synchronized 的核心优势。生产者-消费者、有界缓冲、线程池的空闲等待都基于它。

本任务实现多条件的有界缓冲，并与 wait/notify 版本对比。

## 目标

完成本任务后，你将能够：
- 正确使用 await/signal 模板（while 循环防虚假唤醒）
- 用两个 Condition 实现非满才写、非空才读
- 对比 Condition 与 Object 监视器的差异
- 实现线程安全的阻塞队列

## 功能需求

1. **有界阻塞缓冲（BoundedBuffer.java）**
   - 内部数组容量 N；notFull/notFull.await、notEmpty.await 两个条件
   - `void put(T item)`：满则等待；`T take()`：空则等待
   - 全部等待必须包裹在 while 条件检查中
2. **多生产多消费压测（BoundedBufferTest.java）**
   - 4 生产者各投 1 万件、4 消费者各取 1 万件，验证无丢失、缓冲从未超容
   - 记录缓冲占用峰值（原子计数或同步统计）
3. **wait/notify 对照版（WaitNotifyBuffer.java）**
   - 用 synchronized+wait/notifyAll 实现同样功能，对比代码量与唤醒开销
4. **虚假唤醒说明**
   - 笔记解释虚假唤醒来源与 while 检查的必要性（可引用 POSIX 文档定义）

## 输入

- 缓冲容量 N（默认 16）；生产/消费者数量与条数可配置

## 输出

- 压测统计：总投入/总取出/峰值占用
- 两版本耗时对比数据

## 约束

1. 使用 Java 8 或更高版本；ReentrantLock + Condition 实现
2. 禁止直接使用 ArrayBlockingQueue 完成核心实现（可作对照验证）
3. signal 前必须持有锁；await 必须在循环条件内

## 性能要求

- 8 线程 × 1 万件压测 ≤5 秒

## 异常情况

- 未持锁调用 await/signal 抛 IllegalMonitorStateException，演示
- put 中断路径：线程在 await 中被 interrupt 抛 InterruptedException 并恢复状态

## 验收标准

1. 压测零丢失且峰值占用 ≤ N
2. while 检查存在且能解释其必要性
3. 对照版功能等价，唤醒策略差异（notifyAll 广播 vs signal 定向）说明清晰
4. 两版本性能数据记录完整
5. 编译运行无错误

## 测试要求

1. 容量为 1 的极端缓冲
2. 生产快于消费/消费快于生产的不对称压测
3. 中断消费者后其余线程继续正常工作

## 交付要求

1. `BoundedBuffer.java`、`BoundedBufferTest.java`、`WaitNotifyBuffer.java`
2. 附编译运行命令
3. 压测数据与对比结论

## 提示

- while(条件不满足) await(); 是唯一正确姿势，if 在虚假唤醒下会破坏不变量
- signal 唤醒同一条件队列中的一个等待者，signalAll 等价 notifyAll
- 条件队列与同步队列是两条队列，await 释放锁入条件队列，被 signal 后回到同步队列抢锁
- 统计峰值用 AtomicInteger 递增递减配合 max 更新
