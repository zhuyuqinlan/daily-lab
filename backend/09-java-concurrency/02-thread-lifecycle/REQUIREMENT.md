# 线程生命周期

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

Java 线程有六种状态（NEW/RUNNABLE/BLOCKED/WAITING/TIMED_WAITING/TERMINATED），状态迁移是读懂并发问题堆栈的基础。sleep、wait、join、park 各自触发什么状态、如何唤醒，必须精确掌握。

本任务用程序把六种状态全部"摆出来"，用 getState 观察迁移过程。

## 目标

完成本任务后，你将能够：
- 画出六状态迁移图并标注触发方法
- 区分 BLOCKED 与 WAITING 的进入条件
- 正确使用 join/sleep/interrupt
- 解释 interrupt 对不同状态的线程的不同效果

## 功能需求

1. **状态观察器（ThreadStateDemo.java）**
   - 六个实验各起一个线程，构造并打印：BLOCKED（抢锁）、WAITING（wait 无参/join）、TIMED_WAITING（sleep/wait 有参）、TERMINATED
   - 每个实验在关键节点用 t.getState() 打印状态迁移序列
2. **join 协作实验（JoinDemo.java）**
   - 三个线程按依赖串行（A→B→C），用 join 保证顺序，打印执行顺序
   - 带超时 join(timeout) 的行为观察
3. **中断实验（InterruptDemo.java）**
   - 分别对 RUNNABLE（sleep 中）、WAITING（wait 中）、正常运行中的线程调用 interrupt
   - 记录异常、中断标志位（isInterrupted）与 interrupted() 静态方法的区别

## 输入

- 均为程序内构造的场景，无外部输入

## 输出

- 每个实验的状态迁移打印（如 NEW→RUNNABLE→TIMED_WAITING→TERMINATED）
- 中断实验的三种行为记录

## 约束

1. 使用 Java 8 或更高版本
2. 状态打印必须真实调用 getState，不允许直接写预期值
3. 线程全部显式命名并 join 收尾，避免 JVM 残留

## 性能要求

- 无特殊性能要求，重点在于理解概念

## 异常情况

- interrupt 处于 wait/sleep 的线程抛 InterruptedException 并清空中断标志——实验中必须验证"标志位被清除"
- 对已终止线程 interrupt 无效果，验证 isInterrupted 仍为 false

## 验收标准

1. 六种状态均被真实观察到（打印证据齐全）
2. BLOCKED 与 WAITING 的触发差异解释正确
3. join 实现的三线程顺序稳定复现
4. interrupt 三场景行为记录完整
5. 编译运行无错误

## 测试要求

1. 两个线程争抢同一把锁构造 BLOCKED，打印状态
2. 超时 join 在任务未完成/已完成两种情况的行为
3. interrupt 后循环正确退出（isInterrupted 检查）的写法验证

## 交付要求

1. `ThreadStateDemo.java`、`JoinDemo.java`、`InterruptDemo.java`
2. 状态迁移图（手绘或文本图）纳入注释或笔记
3. 附编译运行命令与输出

## 提示

- RUNNABLE 在 Java 语义里包含"等 CPU"与"等 IO"，与 OS 状态不同
- wait 必须持锁调用，notify 唤醒后线程要先重新抢锁（这就是 BLOCKED 短暂出现的原因）
- interrupted() 是静态方法且会清除标志，isInterrupted 不清除
- 状态实验打印时加 Thread.sleep 小间隔，避免观察窗口错过
