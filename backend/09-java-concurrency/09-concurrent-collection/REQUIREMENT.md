# 并发集合

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

普通集合在并发下要么数据损坏要么抛 CME。Java 并发集合分三个流派：synchronized 包装（粗锁）、并发容器（细粒度/CAS）、写时复制。选错流派轻则性能差，重则踩语义坑（如 CopyOnWriteArrayList 的弱一致性迭代）。

本任务实测各流派正确性与性能，掌握 ConcurrentHashMap 的语义细节。

## 目标

完成本任务后，你将能够：
- 说清 ConcurrentHashMap 与 Hashtable/synchronizedMap 的锁粒度差异
- 掌握 CHM 的复合操作原子化（putIfAbsent/computeIfAbsent）
- 理解 CopyOnWriteArrayList 的适用场景与代价
- 会用阻塞队列并解释其与普通并发队列的差异

## 功能需求

1. **计数安全实验（MapSafety.java）**
   - 多线程对 HashMap 并发 put（可能丢数据/死循环风险，JDK8 为丢数据），对 Hashtable、synchronizedMap、ConcurrentHashMap 分别验证正确性
   - 各跑 100 万次 put 计时对比
2. **复合操作陷阱（ChmCompound.java）**
   - 复现"先 get 后 put"的竞态：并发去重注册场景出现覆盖
   - 用 putIfAbsent/computeIfAbsent 修复并验证
   - 演示 size() 与 isEmpty() 在并发下的近似语义
3. **CopyOnWrite 实验（CowDemo.java）**
   - 迭代中修改列表不抛 CME（弱一致），记录"迭代看到旧快照"现象
   - 写多场景的复制开销测量（1 万元素列表上 1000 次写耗时）
4. **阻塞队列体验（BlockingQueueIntro.java）**
   - 用 ArrayBlockingQueue 重接 06-condition 的生产者消费者（put/take 自动阻塞），对比自研版本代码量

## 输入

- 线程数（8）、迭代次数（10 万~100 万）为程序常量

## 输出

- 各容器的正确性与耗时数据表
- 复合操作修复前后结果对比；Cow 现象记录

## 约束

1. 使用 Java 8 或更高版本
2. HashMap 并发实验需设置超时兜底，防止意外死循环挂死
3. 禁止用 Collections.synchronizedXxx 之外的 hack

## 性能要求

- 100 万 put：CHM 应明显快于 synchronizedMap（记录倍数）

## 异常情况

- HashMap 并发实验中若程序挂死由超时机制报告（这本身就是结论）
- Cow 列表迭代器不支持 remove，抛 UnsupportedOperationException，演示

## 验收标准

1. 四种 Map 正确性与性能数据完整
2. 复合操作竞态复现并修复成功
3. Cow 弱一致与复制开销实验记录完整
4. 阻塞队列版生产者消费者通过压测
5. 编译运行无错误

## 测试要求

1. CHM 并发 computeIfAbsent 同一 key 只计算一次的验证（用计数器）
2. Cow 读多写少场景的读性能测量
3. LinkedBlockingQueue 与 ArrayBlockingQueue 的有无界差异说明

## 交付要求

1. `MapSafety.java`、`ChmCompound.java`、`CowDemo.java`、`BlockingQueueIntro.java`
2. 附编译运行命令
3. 数据记录与选型结论

## 提示

- CHM JDK8 用 CAS+synchronized 锁单个桶头，锁粒度是"桶"而非表
- computeIfAbsent 里的计算函数必须短小且不再操作同一 map（避免死锁/递归）
- Cow 的写是"复制全量数组"，适合监听器列表这类读多写极少场景
- 阻塞队列的 put/take 就是 Condition 任务的成品化，体会 API 设计
