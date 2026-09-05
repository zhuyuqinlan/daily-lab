# 原子类

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

原子类基于 CAS（Compare-And-Swap）实现无锁的原子操作：AtomicInteger、AtomicReference、AtomicStampedReference 与 LongAdder 各司其职。CAS 是 Java 并发的底层引擎（AQS、CHM 都依赖它），理解其 ABA 问题与自旋成本是无锁编程的门槛。

本任务复现 ABA、对比高竞争下原子类的表现，并手写自旋锁。

## 目标

完成本任务后，你将能够：
- 解释 CAS 的硬件语义（cmpxchg）与 Java 层封装（Unsafe/VarHandle）
- 复现 ABA 问题并用版本号解决
- 对比 AtomicLong 与 LongAdder 在高竞争下的吞吐
- 手写基于 CAS 的自旋锁

## 功能需求

1. **CAS 基础实验（CasBasics.java）**
   - AtomicInteger 的 incrementAndGet/compareAndSet 循环重试模式实现安全计数
   - 演示 CAS 失败重试：多线程竞争下打印重试次数分布
2. **ABA 实验（AbaDemo.java）**
   - 用 AtomicReference<Integer> 演示：A→B→A 的变化逃过 CAS 检查
   - 用 AtomicStampedReference（版本戳）修复并验证
3. **LongAdder 对比（AdderBenchmark.java）**
   - 8/16 线程 × 100 万次自增：AtomicLong 与 LongAdder 各测吞吐
   - 解释 Cell 分段热点的原理（striping）
4. **自旋锁（SpinLock.java）**
   - `void lock()`/`void unlock()`：AtomicBoolean CAS 实现
   - 多线程临界区计数验证正确性；记录高竞争下 CPU 占用观察

## 输入

- 线程数与迭代次数为程序参数（默认 8 × 100 万）

## 输出

- 计数正确性、重试分布、ABA 实验证据、吞吐对比表

## 约束

1. 使用 Java 8 或更高版本（VarHandle 说明可写进笔记）
2. ABA 实验需要精心安排两个线程的时序（sleep 控制交错），必须稳定复现
3. 自旋锁临界区必须极短，注明"生产环境勿用自旋锁处理长临界区"

## 性能要求

- 高竞争下 LongAdder 吞吐应显著高于 AtomicLong（记录倍数）

## 异常情况

- AtomicStampedReference 的 compareAndSet 需要同时比较引用与戳，参数写错的失败路径演示
- 自旋锁在单核环境公平性差的现象说明（笔记）

## 验收标准

1. CAS 重试模式计数正确
2. ABA 问题稳定复现且版本号方案修复成功
3. LongAdder 对比数据完整且结论正确
4. 自旋锁保护的计数器结果正确
5. 编译运行无错误

## 测试要求

1. 多线程同时 CAS 同一变量只有一个成功
2. getAndIncrement 与 incrementAndGet 返回值语义
3. 自旋锁在临界区加 sleep 时的退化观察（记录即可）

## 交付要求

1. `CasBasics.java`、`AbaDemo.java`、`AdderBenchmark.java`、`SpinLock.java`
2. 附编译运行命令
3. 数据记录与 CAS/ABA 笔记

## 提示

- CAS 三参数：内存值 V、预期值 E、新值 N，V==E 才写 N
- ABA 的修复思路：值不够，还要"版本"——乐观锁 version 字段同理
- LongAdder 写热点分摊到 Cell[]，读时求和（弱一致）
- 自旋锁适合"临界区极短+竞争不激烈"，否则自旋烧 CPU
