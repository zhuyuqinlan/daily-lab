# synchronized

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

synchronized 是 Java 内置的互斥锁：方法级、代码块级、类级三种粒度，底层依托对象头 Mark Word 与 Monitor。它是解决竞态条件最直接的工具，其锁升级（偏向→轻量级→重量级）也是 JVM 高频考点。

本任务先复现竞态条件，再用 synchronized 修复，并实测锁粒度对吞吐的影响。

## 目标

完成本任务后，你将能够：
- 复现并解释线程不安全的计数器
- 正确选择 synchronized 的三种用法
- 说明对象锁与类锁的关系
- 实测锁粒度对并发性能的影响

## 功能需求

1. **竞态复现与修复（CounterRace.java）**
   - 无锁版 Counter：N 线程各加 1 万次，观察丢失更新
   - synchronized 方法版、synchronized(this) 块版、synchronized(Counter.class) 版三种修复，全部验证正确
2. **锁对象实验（LockScopeDemo.java）**
   - 两个实例的 synchronized 方法可并行、静态 synchronized 方法互斥的验证
   - synchronized(不同锁对象) 不互斥、synchronized(同一锁对象) 互斥的矩阵实验
3. **可重入验证（ReentrantDemo.java）**
   - 同一线程嵌套调用两个 synchronized 方法不死锁，打印进入/退出顺序
4. **粒度基准（LockGranularityBenchmark.java）**
   - 方法级粗锁 vs 块级细锁（只保护共享变量）在 8 线程下的吞吐对比

## 输入

- 线程数 N（默认 8），每线程迭代次数（默认 1 万）

## 输出

- 各版本最终计数与期望值对比
- 锁互斥矩阵实验结果表；吞吐基准数据

## 约束

1. 使用 Java 8 或更高版本
2. 禁止使用 AtomicLong 完成本任务（原子类任务再对比）
3. 基准每组预热一次，计时取 3 次平均

## 性能要求

- 无硬性指标，但细锁吞吐应不低于粗锁（如实记录）

## 异常情况

- synchronized 块内抛异常时锁自动释放：实验中验证（异常后其他线程可继续）
- 对 null 对象加锁抛 NullPointerException，演示

## 验收标准

1. 无锁版复现丢失更新（最终值 < 期望值）
2. 三种修复版结果全部正确
3. 锁互斥矩阵 4 组实验结论正确
4. 可重入实验与粒度基准数据完整
5. 编译运行无错误

## 测试要求

1. 线程数 1/2/8/16 下无锁版的错误率变化
2. 锁对象为字段 vs 局部变量（每次新对象无互斥效果）的陷阱验证
3. 异常路径下锁释放与其他线程继续执行

## 交付要求

1. `CounterRace.java`、`LockScopeDemo.java`、`ReentrantDemo.java`、`LockGranularityBenchmark.java`
2. 附编译运行命令
3. 数据记录与结论（含锁升级的笔记链接或简述）

## 提示

- "丢失更新"是 read-modify-write 三步被穿插的结果
- 类锁 ≈ 锁 Class 对象，与实例锁互不相干
- 锁粒度原则：临界区只包含必须互斥的操作
- jstack 里可看到 BLOCKED 线程等待的 monitor 地址，可作佐证
