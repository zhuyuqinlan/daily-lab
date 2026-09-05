# List 集合

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

List 是最常用的有序集合。ArrayList 与 LinkedList 的底层差异（动态数组 vs 双向链表）决定了它们在随机访问、中间插入、内存占用上的巨大不同。理解这些差异，才能在"读多写少"与"头尾操作多"的场景间正确选型。

本任务在数据结构阶段自研链表/数组的基础上，转向 JDK 实现的源码级理解与基准对比。

## 目标

完成本任务后，你将能够：
- 说清 ArrayList 扩容机制与 LinkedList 节点结构
- 依据操作类型（get/add/remove 位置）预估两者复杂度
- 正确使用 List 常用 API 与视图方法（subList/asList）
- 识别 Arrays.asList 与 List.of 的不可变陷阱

## 功能需求

1. **基准对比（ListBenchmark.java）**
   - 对 ArrayList 与 LinkedList 各测：尾部追加 10 万、头部插入 1 万、随机读取 1 万次、随机删除 1 千次
   - 输出各项耗时并给出复杂度解释
2. **扩容观察（ArrayListGrowth.java）**
   - 反射读取（或用 size 变化推断）ArrayList 容量增长过程，验证 1.5 倍扩容策略
   - 输出从 1 加到 100 时的容量变化序列
3. **视图陷阱笔记（list-notes.md）**
   - Arrays.asList 定长与修改联动问题、subList 与原表联动、ConcurrentModificationException 触发条件

## 输入

- 基准参数：各操作次数常量，可在代码中调整
- 无外部 IO 输入

## 输出

- 各基准项耗时（ms）与操作次数
- 扩容序列打印（如 1→4→7→10...）

## 约束

1. 使用 Java 8 或更高版本，仅用 JDK 标准集合
2. 计时使用 System.nanoTime，每组预热一次再计
3. 不使用 JMH（说明为何 JMH 更严谨即可）

## 性能要求

- 全部基准在 10 秒内完成

## 异常情况

- subList 上的结构性修改导致原表修改时报 ConcurrentModificationException 的验证
- ArrayList 初始容量为 0、负容量参数的行为验证

## 验收标准

1. 基准结果与理论复杂度定性一致（头插 LinkedList 快、随机读 ArrayList 快）
2. 扩容序列验证 1.5 倍策略正确
3. 三个视图陷阱都有可复现代码与解释
4. 笔记给出选型建议表
5. 编译运行无错误

## 测试要求

1. 不同数据规模（1 千/1 万/10 万）下基准趋势稳定
2. 反射读取容量时处理 SecurityManager/模块系统限制的替代方案
3. ConcurrentModificationException 的触发与规避（迭代器 remove）

## 交付要求

1. `ListBenchmark.java`、`ArrayListGrowth.java`
2. `list-notes.md` 数据记录与选型结论
3. 附编译运行命令与示例输出

## 提示

- ArrayList 扩容为 oldCapacity + (oldCapacity >> 1)，注意第一次从 0 到 10 的特例
- LinkedList 头插是 O(1)，但节点对象内存开销大，耗时之外也对比内存
- Arrays.asList 返回的是 Arrays 内部类，不支持 add 但支持 set
- 遍历中删除必须用 Iterator.remove 或 removeIf
