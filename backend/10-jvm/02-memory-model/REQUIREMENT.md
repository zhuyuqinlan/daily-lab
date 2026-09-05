# 内存模型与对象布局

## 难度: ★★★☆☆ | 预计时间: 4-5小时


## 背景

JVM 运行时数据区（堆、栈、方法区/元空间、程序计数器、本地方法栈）划定了对象的生存空间。OOM 的八股之外，更要紧的是：每个区溢出时错误信息长什么样、-Xmx/-Xss/-XX:MetaspaceSize 如何控制它们。

本任务逐区构造溢出实验，并画出一张自己验证过的内存结构图。

## 目标

完成本任务后，你将能够：
- 画出运行时数据区结构及线程共享/私有划分
- 区分堆溢出、栈溢出、元空间溢出的报错特征
- 使用 -Xmx/-Xms/-Xss/-XX:MaxMetaspaceSize 参数
- 用 jstat/jconsole 观察各区实际占用

## 功能需求

1. **堆溢出实验（HeapOOM.java）**
   - -Xmx32m 下无限 new 大对象（持有 List 引用），记录 java.lang.OutOfMemoryError: Java heap space 报错与发生时机
   - 用 jstat -gc PID 1000 观察溢出前 Eden/Survivor/Old 的增长
2. **栈溢出实验（StackOOM.java）**
   - 无限递归触发 StackOverflowError，记录默认栈深度；用 -Xss160k 与 -Xss1m 对比可递归深度
   - 线程数耗尽实验（可选）：大量创建线程观察 unable to create native thread
3. **元空间溢出实验（MetaspaceOOM.java）**
   - 用 CGLIB 或 javassist（或 JDK 动态代理批量生成类）持续生成类，-XX:MaxMetaspaceSize=32m 下触发 Metaspace OOM
4. **内存结构笔记（jvm-memory-notes.md）**
   - 结构图 + 每区的存放内容、溢出特征、控制参数表格
5. **对象创建与内存布局（ObjectLayout.java）**
   - new 的五步过程：类加载检查→分配内存（指针碰撞/空闲列表与 TLAB）→零值初始化→设置对象头→执行构造
   - 对象头解剖（用 jol 或 heap snapshot 辅助）：Mark Word 的锁标志位/分代年龄/哈希——与 09-03 的锁升级实验联动
   - 指针压缩实验：-XX:+UseCompressedOops 开关下的对象大小对照（jol 输出）
   - 创建对象的多种方式辨析：new/clone/反射/反序列化（各自的入口与差异）

## 输入

- 各实验的 JVM 参数（文档中列明）
- 程序内构造的分配压力

## 输出

- 三类 OOM 的完整异常信息与复现步骤
- jstat 观察数据片段

## 约束

1. 使用 Java 8 或更高版本（JDK8 永久代 vs JDK11+ 元空间的差异写进笔记）
2. OOM 实验用 -XX:+HeapDumpOnOutOfMemoryError 生成堆转储并说明文件用途
3. 元空间实验允许引入 cglib 依赖，或用 JDK 原生 Proxy 循环生成（写明选择）

## 性能要求

- 无特殊性能要求，重点在于复现与观察

## 异常情况

- 栈溢出实验递归深度受 JIT/栈帧大小影响，如实记录而非追求固定值
- 元空间实验若未及时触发，检查参数写法（MaxMetaspaceSize 单位）

## 验收标准

1. 三类溢出全部稳定复现且异常信息记录完整
2. 参数对比实验（-Xss）数据齐全
3. 结构图与表格经过本机实验验证（每个论断有出处）
4. 堆转储文件生成且说明分析入口（如 jhat/MAT 用法一句话）
5. 编译运行无错误
6. 对象头结构能对照 jol 输出解释，new 的五步过程表述准确

## 测试要求

1. -Xmx 不同取值下堆溢出发生时长的变化
2. 逃逸分析开启/关闭（-XX:-DoEscapeAnalysis）对栈上分配影响的观察（可选加分项）
3. 大数组在 -Xmx32m 下的最大可分配长度实验

## 交付要求

1. `HeapOOM.java`、`StackOOM.java`、`MetaspaceOOM.java`
2. `jvm-memory-notes.md`
3. 附复现命令（含全部 JVM 参数）

## 提示

- 程序计数器是唯一不会 OOM 的区域
- 递归深度 ≈ 栈大小 / 单帧大小，改小局部变量可加深深度
- 元空间存类元数据，"动态生成类"是它溢出的唯一现实途径
- jstat -gc 的各列含义值得抄进笔记（S0C/S1C/EC/OC/MC…）
