# GC 基础

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

垃圾回收自动管理堆内存，其核心是两个问题：哪些对象是垃圾（判定）、如何回收（算法）。分代假设（绝大多数对象朝生夕死）催生了新生代/老年代结构与 Minor/Full GC 的分工。

本任务用实验验证分代回收的行为：对象何时晋升、Eden 如何清空、如何被判定为垃圾。

## 目标

完成本任务后，你将能够：
- 解释可达性分析与 GC Roots 的构成
- 说明分代结构与 Minor GC/Full GC 的触发条件
- 用 jstat 观察 GC 日志并解读各代变化
- 验证对象晋升老年龄的年龄阈值

## 功能需求

1. **可达性实验（ReachabilityDemo.java）**
   - 构造对象引用链：强引用、软引用（内存紧张时回收）、弱引用（下次 GC 必回收）、虚引用（仅通知）
   - 手动 System.gc 前后打印各引用可达性，记录行为差异
2. **分代行为观察（GenerationalBehavior.java）**
   - -Xmx64m -Xmn16m 下持续分配短命对象，用 jstat -gcutil 100ms 观察 Eden 快速波动、Survivor 存活
   - 构造长命对象（持续持有）观察其晋升 Old 的过程与 Full GC 触发
3. **晋升年龄实验（PromotionAge.java）**
   - 用 -XX:+PrintGCDetails 与 MaxTenuringThreshold（设为 2）构造对象在 Survivor 中"熬龄"晋升的过程
4. **GC 日志笔记（gc-basics-notes.md）**
   - 解读一段真实 GC 日志：各列含义、触发原因、耗时、回收前后各代大小

## 输入

- 分配速率与对象生命周期模式由程序控制
- JVM 参数在文档中列明

## 输出

- 引用类型行为表
- GC 行为观察数据（jstat 截取片段）与解读

## 约束

1. 使用 Java 8 或更高版本（不同版本默认收集器差异写进笔记）
2. 实验必须用固定堆参数，禁止默认堆（机器差异过大）
3. 引用实验需调用 System.gc 后 sleep 等待，说明其"建议性"

## 性能要求

- 无特殊性能要求，重点在于观察

## 异常情况

- 软引用回收依赖内存压力，实验需在 -Xmx 限制下制造压力，否则可能不回收——记录这一条件性
- 虚引用入队时机不确定，用 ReferenceQueue 阻塞等待验证

## 验收标准

1. 四种引用行为记录完整且解释正确
2. Eden/Survivor/Old 的行为观察与分代理论一致
3. 晋升年龄实验证据齐全
4. GC 日志解读逐列正确
5. 编译运行无错误

## 测试要求

1. 大对象直接进老年代（-XX:PretenureSizeThreshold，Serial 收集器下）观察（可选）
2. Survivor 空间不足时的提前晋升（动态年龄判定）观察
3. System.gc 是否触发 Full GC（DisableExplicitGC 开关对比）

## 交付要求

1. `ReachabilityDemo.java`、`GenerationalBehavior.java`、`PromotionAge.java`
2. `gc-basics-notes.md`
3. 附全部实验命令与 JVM 参数

## 提示

- GC Roots：栈帧局部变量、静态字段、JNI 引用、活跃线程等
- Minor GC 后存活对象在 S0/S1 间复制，年龄+1，达阈值晋升
- jstat -gcutil 输出的是"各代使用百分比"，最适合观察趋势
- 新生代 GC 是复制算法的原因：存活率低，复制比标记整理划算
