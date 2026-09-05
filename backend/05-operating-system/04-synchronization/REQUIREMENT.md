# 同步

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

多个线程并发访问共享资源时，必须用同步机制保证互斥与协作，否则会产生竞态条件。生产者-消费者问题要求缓冲区满时生产者等待、空时消费者等待；读者-写者问题要求写者互斥、读者可并发。这两个经典模型覆盖了并发编程中最常见的两类协作模式。

本任务在上一任务"看见竞态"的基础上，用 Java 基础设施亲手实现同步机制并验证正确性，理解 wait/notify 与信号量的原理，而不是只会调用现成并发容器。

## 目标

完成本任务后，你将能够：
- 用 synchronized + wait/notify 实现线程安全的有界缓冲
- 手工实现一个计数信号量类并说明其语义
- 搭建生产者-消费者实验并验证元素不丢失、不重复
- 用信号量解决读者-写者问题并观察读写并发行为
- 说明忙等与阻塞等待的区别及 wait 释放锁的意义

## 功能需求

1. **BoundedBuffer**：有界缓冲
   - 构造器 `BoundedBuffer(int capacity)`（1~64）
   - `void put(int item)`：满时阻塞；`int take()`：空时阻塞
   - 必须基于 `synchronized` + `wait`/`notifyAll` 实现，禁止使用 `java.util.concurrent` 现成工具
   - 内部用环形数组存取，统计字段 `long putCount`、`long takeCount`
2. **SimpleSemaphore**：手工计数信号量
   - `SimpleSemaphore(int permits)`（permits ≥ 0）
   - `void acquire()`：许可不足时阻塞；`void release()`：释放一个许可并唤醒等待者
   - 基于 synchronized + wait/notifyAll 自行实现
3. **ProducerConsumerDemo**：生产者消费者实验
   - 启动 P 个生产者与 C 个消费者（各 1~8），生产固定总数（如 1000）个元素，每个元素有唯一编号
   - 消费侧校验收到的编号集合恰好完整且无重复，结束时打印 `verify passed`
4. **ReadersWritersDemo**：读者写者实验
   - 基于 `SimpleSemaphore` 与一个受锁保护的 int 计数器实现读者优先策略：读者可并发进入临界区，写者独占
   - 运行 4 读者 + 2 写者，打印每次进入/退出临界区的日志及并发读者数峰值

## 输入

- 缓冲容量 N：1~64；生产者数 P、消费者数 C：1~8
- 生产总数：100~100000
- 写者临界区时长与读者阅读时长：以毫秒计 1~50
- 所有数值参数超出范围时按异常处理

## 输出

- `ProducerConsumerDemo` 结束输出 `verify passed, received=1000, distinct=1000`
- `ReadersWritersDemo` 日志示例：`[t=120ms] reader-1 enter (concurrent=3)`、`[t=350ms] writer-1 enter`
- 并发读者峰值 > 1 证明读者并发；写者进入期间并发读者数必为 0
- 边界：容量 N=1 时退化为严格交替的同步管道，程序仍应正确结束

## 约束

1. 使用 Java（JDK 8+）实现
2. 核心同步逻辑只允许 `synchronized`、`wait`、`notifyAll`、`volatile`；禁止 `ReentrantLock`、`BlockingQueue`、`Semaphore`、`AtomicXxx` 等 `java.util.concurrent` 工具（SimpleSemaphore 自身除外）
3. 必须用 `while` 循环检查等待条件（防虚假唤醒），不得用 `if`
4. 消费校验必须覆盖"不丢失、不重复"两个维度
5. 代码需要说明每处 wait/notify 的协作语义

## 性能要求

- 100000 个元素的生产消费（容量 16、4+4 线程）应在 10 秒内完成
- 无特殊性能要求，重点在于同步语义的正确性而非吞吐

## 异常情况

1. 容量 N、permits、P、C 超出范围：抛出 `IllegalArgumentException`
2. `put` 的 item 无取值约束（任意 int）
3. 线程被中断：向上传播 `InterruptedException` 或恢复中断标志，不得静默吞掉
4. 生产/消费过程中出现重复或缺失编号：Demo 打印 `verify failed` 并列出差异（正确实现不应出现）

## 验收标准

1. `BoundedBuffer` 在 8 线程并发压测下不丢失、不重复、不越界，最终 putCount == takeCount == 总数
2. `SimpleSemaphore` 语义正确：并发 acquire 不超过许可数，release 能唤醒等待者
3. 生产者消费者实验编号校验通过（不丢失、不重复）
4. 读者写者实验日志证明读者并发峰值 > 1，且写者独占成立
5. 所有等待均基于 while 条件检查（代码可检查）
6. 所有非法参数按约定抛异常，中断不被吞掉
7. 代码通过全部单元测试

## 测试要求

1. 编写单元测试覆盖：
   - BoundedBuffer：单线程满阻塞/空阻塞（用辅助线程配合）、多线程生产消费总数校验
   - SimpleSemaphore：permits=1 时互斥、permits=3 时并发上界、release 唤醒
   - 生产者消费者：小规模（100 元素）校验
   - 异常：非法容量与许可数
2. 压测：10 万元素、多轮运行，断言校验恒通过
3. 手工验收：观察读者并发峰值与写者独占日志

## 交付要求

1. `BoundedBuffer.java` - 有界缓冲
2. `SimpleSemaphore.java` - 手工信号量
3. `ProducerConsumerDemo.java` - 生产者消费者实验
4. `ReadersWritersDemo.java` - 读者写者实验
5. 对应单元测试文件

## 提示

- 有界缓冲的经典写法：notFull/notEmpty 两个条件可借助两个普通 Object 监视器分别 wait/notifyAll
- wait 必须持有锁且放在 while 里，notifyAll 唤醒后各自重新检查条件
- 信号量就是"许可计数 + 等待队列"：acquire 减、release 增，计数不足就 wait
- 读者写者的读者计数本身也是共享变量，记得也要在锁内维护
- 先用小参数（容量 2、各 1 个线程）调试，再放大参数做压测
