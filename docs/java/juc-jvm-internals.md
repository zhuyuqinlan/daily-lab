---
title: JUC 进阶、JVM 字节码与动态代理字节码增强
updated: '2026-12-30'
description: JUC 原子类与 VarHandle、LongAdder 分段累加、ReadWriteLock 与 StampedLock、ForkJoinPool 工作窃取、ThreadLocal 泄漏；JVM 字节码结构、方法调用指令、invokedynamic、JDK/CGLIB/ByteBuddy 代理与 ASM 实战。
---

JMM、volatile 可见性、CAS 概念与 AQS 队列基础、线程池七大参数已在 [JVM 与并发基础笔记](/java/jvm-concurrency#jmm) 和 [锁与 AQS](/java/jvm-concurrency#lock) 中讲解，本文不重复概念定义，直接深入实现差异、并发容器底层与字节码层面机制。

## 原子类体系、CAS 缺陷与 LongAdder {#atomic-classes}

### java.util.concurrent.atomic 包分类

| 类型 | 代表类 | 实现机制与适用场景 |
| --- | --- | --- |
| 基础类型原子类 | `AtomicInteger`、`AtomicLong`、`AtomicBoolean` | 内部持有 `volatile` 修饰的 `value` 字段，通过 `VarHandle`（JDK 9+）或历史 `Unsafe` 的 `compareAndSet` 直接做 CPU 指令级 CAS |
| 数组原子类 | `AtomicIntegerArray`、`AtomicLongArray` | 内部持有普通数组，`Unsafe`/`VarHandle` 按元素偏移量（`ABASE + index << ASHIFT`）定位内存地址做 volatile 读与 CAS |
| 引用原子类 | `AtomicReference<V>`、`AtomicMarkableReference`、`AtomicStampedReference` | 解决引用类型 CAS 更新；后两者用于解决 ABA 问题（见下文） |
| 字段更新器 | `AtomicIntegerFieldUpdater.newUpdater(User.class, "age")` | 在不修改 POJO 源码（字段必须 `volatile` 且非 `static` 非 `final`）的前提下对普通实例字段做原子更新；内部同样基于 `VarHandle` |
| 累加器 | `LongAdder`、`DoubleAdder`、`LongAccumulator` | 高并发计数场景，牺牲强一致性瞬时精度换取极高吞吐（内部为 `Striped64` 分段 Cell 数组） |

### CAS 底层：Unsafe、VarHandle 与 ABA 问题

Java 层面 CAS 最终编译为 CPU 的 `lock cmpxchg` 指令（`lock` 前缀在多核间锁缓存行，触发 MESI 总线/缓存一致性协议而非昂贵的锁总线）。JDK 9 之前通过 `sun.misc.Unsafe`（反射获取，绕过访问检查）操作内存；JDK 9 之后标准 API 改用 `VarHandle`（位于 `java.lang.invoke`）：

```java
import java.lang.invoke.MethodHandles;
import java.lang.invoke.VarHandle;

public class VarHandleDemo {
    private volatile int state;

    private static final VarHandle STATE_HANDLE;

    static {
        try {
            STATE_HANDLE = MethodHandles.lookup().findVarHandle(
                    VarHandleDemo.class, "state", int.class);
        } catch (ReflectiveOperationException e) {
            throw new ExceptionInInitializerError(e);
        }
    }

    public boolean casState(int expect, int update) {
        // compareAndSet：volatile 语义 + CAS，失败立即返回 false（无锁自旋由调用方写）
        return STATE_HANDLE.compareAndSet(this, expect, update);
    }

    public void lazyUpdate(int value) {
        // setOpaque / setRelease：介于普通赋值与 volatile 写之间的弱内存语义，减少同步开销
        STATE_HANDLE.setRelease(this, value);
    }

    public int getAcquire() {
        return (int) STATE_HANDLE.getAcquire(this);
    }
}
```

`VarHandle` 提供四档内存序访问模式，性能与约束由强到弱排列：
1. `volatile` 模式（`get` / `set` / `compareAndSet`）：严格遵循 JMM volatile 规则，禁止重排序。
2. `Opaque`（`getOpaque` / `setOpaque`）：保证可见性顺序但跨线程不强制加 volatile 屏障。
3. `Release/Acquire`（`setRelease` / `getAcquire`）：释放-获取配对语义，保证写之前的操作对获取到该值的线程可见（类似 C++ memory_order_release/acquire）。
4. `Plain`（`get` / `set` 带 plain 语义对应 `getPlain` / `setPlain`）：等同普通变量读写。

**ABA 问题**：线程 1 读到值 A，准备 CAS 改为 B；期间线程 2 先把 A 改为 B 再改回 A。线程 1 执行 CAS 依然成功，但中间状态可能已导致副作用（如无锁栈弹出了节点后又压回同一引用，而节点内指针已被释放/复用）。
- 解决 1：`AtomicStampedReference<V>`，内部包装 `Pair<V, stamp>`（不可变对象），CAS 同时比较引用值和 `int` 版本号（每次更新版本号递增）。
- 解决 2：`AtomicMarkableReference<V>`，只附带一个 `boolean` 标记位（适合只关心「是否被修改过」而不关心修改次数的场景，如缓存标记）。

### 为什么高并发计数 LongAdder 比 AtomicLong 快

`AtomicLong` 在 32 个线程同时 `incrementAndGet()` 时，所有线程竞争同一个缓存行的同一个 `value` 变量：一个线程 CAS 成功修改值导致该缓存行失效（MESI Invalid 状态），其他 31 个线程立即失败并重新加载缓存行、重试 CAS，CPU 缓存一致性流量和无效重试呈线性放大。

`LongAdder` 继承 `Striped64`：
- 维护一个基础值 `base`（无争用时直接 CAS 更新 `base`，此时开销与 `AtomicLong` 相当）和 `Cell[] cells` 数组。
- 一旦 `base` 的 CAS 失败（出现竞争），线程通过哈希散列定位到 `cells[(n-1) & probe]`，对长度仅为 64 字节左右的独立 `Cell` 对象（加 `@jdk.internal.vm.annotation.Contended` 注解做缓存行伪共享填充）进行 CAS。
- **思想本质：空间换时间 + 分散热点冲突**（将单点冲突拆成多个独立槽位的冲突）。
- **代价与陷阱**：
  - `sum()` 返回的是遍历 `base` 和各 `Cell` 累加的结果，累加过程中若其他线程正在修改某个 Cell，`sum()` **不是原子快照**，不能保证强一致性（仅保证最终看到的各槽值），不适合用于库存扣减等必须严格防止超卖的场景！
  - `LongAccumulator` 比 `LongAdder` 更通用，可自定义二元运算（如 `LongAccumulator((a, b) -> Math.max(a, b), Long.MIN_VALUE)` 求多线程并发上报的最大值）。

## JUC 锁与同步器进阶 {#juc-locks}

### synchronized 字节码、监视器与 JDK 锁优化细节

`javac` 编译 `synchronized` 代码块生成 `monitorenter` 和**两个 `monitorexit`**（一个正常返回路径，一个异常处理表 catch-all 路径保证抛异常也释放锁）。而 `synchronized` 方法不生成 `monitorenter`，而是在方法访问标志 `ACC_SYNCHRONIZED`（0x0020）上标记，JVM 解释器/编译器执行方法前自动获取监视器锁。

HotSpot 监视器（`ObjectMonitor`）底层 C++ 结构关键字段：`_owner`（持有线程指针）、`_EntryList`（BLOCKED 竞争队列）、`_cxq`（连接待唤醒队列，新竞争线程先自旋进入 `_cxq`）、`_WaitSet`（调用 `Object.wait()` 后挂起的线程队列）。`notify()` 将 `_WaitSet` 头结点移动到 `_cxq`（由参数 `QMode` 决定策略），线程被唤醒后还要重新竞争监视器，故 `notify` 后原同步块未执行完前被唤醒线程也无法立刻进入。

`synchronized` 与 `ReentrantLock` 核心差异补充：

| 维度 | `synchronized` | `ReentrantLock` |
| --- | --- | --- |
| 锁释放 | 自动（含异常路径字节码保障） | 必须手动在 `finally` 中 `unlock()` |
| 可中断/超时 | 不可中断，死等 | `lockInterruptibly()` 支持中断，`tryLock(timeout)` 支持超时立即返回避免死锁 |
| 条件队列 | 单条件队列（`wait`/`notify`） | 可绑定多个独立 `Condition`（如生产者队列与消费者队列分离，`signal` 不会错叫对方） |
| 公平性 | 非公平 | 构造参数指定公平或非公平（公平锁吞吐低但防饥饿） |
| 虚拟线程兼容（JDK 24+） | JEP 491 后不再 pin 载体线程 | 天然不 pin 载体线程 |

### ReentrantReadWriteLock 与 StampedLock

`ReentrantReadWriteLock` 基于单个 AQS（用 `state` 高 16 位表示读锁持有次数，低 16 位表示写锁重入次数）实现：
- **读写锁核心规则**：读读共享、读写互斥、写写互斥；支持**锁降级**（持有写锁期间获取读锁，再释放写锁，变为只持有读锁，避免降级过程被其他写线程插队看到中间态），不支持锁升级。
- 公平模式下如果写锁已排队，新来的读线程也会排队（避免写饥饿），非公平模式下读线程可插队导致写饥饿。

`StampedLock`（JDK 8 引入，不可重入！）面向读多写少且读操作极短的场景：
1. **乐观读 `tryOptimisticRead()`**：不加锁直接返回一个戳记（stamp），随后立即读取字段副本到局部变量，再调 `validate(stamp)` 校验期间是否有写锁介入。若校验通过则零锁开销完成读取；失败则回退升级为悲观读锁。
2. **悲观读 `readLock()`** 与 **独占写 `writeLock()`**：返回 `long stamp`，释放时必须传回相同 stamp（`unlockWrite(stamp)`），否则抛 `IllegalMonitorStateException`。
3. 支持 `tryConvertToWriteLock(stamp)` 锁升级、`asReadLock()` 视图转换。因为是**不可重入**锁，在同一线程持有读锁时再次 `readLock()` 若中间夹着写请求会导致自死锁。

```java
public class Point {
    private double x, y;
    private final StampedLock sl = new StampedLock();

    public double distanceFromOrigin() {
        long stamp = sl.tryOptimisticRead();   // 1. 无锁乐观读
        double currentX = x, currentY = y;     // 2. 拷贝到栈上局部变量（防止多次读取间被写线程篡改一半）
        if (!sl.validate(stamp)) {             // 3. 校验 stamp 是否过期
            stamp = sl.readLock();             // 4. 降级为悲观读锁兜底
            try {
                currentX = x;
                currentY = y;
            } finally {
                sl.unlockRead(stamp);
            }
        }
        return Math.hypot(currentX, currentY);
    }

    public void move(double dx, double dy) {
        long stamp = sl.writeLock();
        try {
            x += dx;
            y += dy;
        } finally {
            sl.unlockWrite(stamp);             // 不可重入，切勿在持有写锁时再次调用 move()
        }
    }
}
```

### 并发同步工具细节对比

- `CountDownLatch`：一次性计数门闩，`countDown()` 减 1，计数归零后 `await()` 永久放行（不可重置）。内部基于 AQS 共享模式（`state` 为计数）。
- `CyclicBarrier`：可循环使用的屏障，`await()` 将每个到达线程阻塞直到凑齐 `parties` 个；支持可选 `Runnable barrierAction`（在所有线程放行前由最后一个到达的线程执行汇总动作）；任一等待线程超时或中断会触发**屏障破损（BrokenBarrierException）**，其他所有等待线程也会抛出异常，需调用 `reset()` 恢复。
- `Phaser`（JDK 7）：支持多阶段（phase）递进屏障与**动态注册/注销参与方**（`register()` / `bulkRegister()` / `arriveAndDeregister()`），支持树形 Phaser 降低大规模线程竞争，适合多阶段并行计算。
- `Exchanger`：仅用于**两个线程**之间一对一交换数据（A 带 `T1`、B 带 `T2` 在 `exchange()` 点互换后各取所需）。
- `Semaphore`：许可信号量，注意 `release()` **不要求**必须先持有许可即可调用（与锁不同），容易把许可数越释放越多，使用前需明确不变量。

## ThreadLocal 内存泄漏、InheritableThreadLocal 与 TransmittableThreadLocal {#threadlocal}

### 为什么 value 会被泄漏：强引用链条与弱引用 Entry

`Thread` 对象内部持有 `ThreadLocal.ThreadLocalMap threadLocals`；`ThreadLocalMap` 的数组元素是 `Entry`，其中 `key`（即 `ThreadLocal` 实例）是对 `ThreadLocal` 的**弱引用（WeakReference）**，`value` 是对业务对象（如 20MB 的用户会话或 SimpleDateFormat/数据库连接代理）的**强引用**：

```text
Thread (线程池长生命周期) ──强引用──> ThreadLocalMap ──> Entry[] ──强引用──> value (泄漏对象!)
                                                           |
                                                     key (弱引用) ──> ThreadLocal 实例
```

- 当外部不再持有 `ThreadLocal` 强引用时，GC 会把 `key` 回收为 `null`，于是 Entry 变成「`key = null` 但 `value` 仍被强引用」的孤儿节点。只要线程池线程不销毁（常驻线程），`value` 永远无法回收，造成内存泄漏。
- 弱引用只解决了「Entry 索引键可回收」的一半问题，故意让 key 弱引用正是为了让线程后续调用 `ThreadLocal.get()` 时能通过 `key == null` 探测并清理 stale entry（启发式过期清理），但这只有在后续再次调用 `get/set/remove` 且散列位置相近时才触发，不可靠。
- **铁律**：`private static final ThreadLocal<...>` 定义后，每次业务用完必须在 `finally` 中显式调用 `threadLocal.remove()`（`remove` 同时清空 key 引用、value 引用并把 entry 槽位置 null 防止散列链断裂）。值不要包大对象或 `ThreadLocal.withInitial(() -> new SimpleDateFormat(...))` 在 Web 线程池里不设清理地无限膨胀。

### InheritableThreadLocal 的陷阱与 TransmittableThreadLocal（TTL）

- `InheritableThreadLocal`（ITL）：在 `new Thread()` 创建子线程的构造函数中，把父线程的 `inheritableThreadLocals` 浅拷贝（仅 entry 浅拷贝，value 引用共享）到子线程。
  - **失效场景**：线程池核心线程早已创建并常驻，任务提交时不会再触发 `new Thread()`，因此父子继承只拷贝了线程创建那一刻的值，后续父线程 `set` 新值子线程永远看不到；父子线程修改同一个可变对象 value 还会互相污染。
- **TransmittableThreadLocal（阿里巴巴开源，解决线程池传递）**：不依赖线程创建时机，而是在任务提交点（`TtlRunnable.get(Runnable)` 或包装 `ExecutorService`）做**快照捕获（capture） → 任务执行前回放（replay） → 执行后恢复（restore）**：
  1. `capture`：在父线程提交 Runnable 瞬间抓取当前所有注册过的 TTL 值快照存进 `TtlRunnable` 内部属性；
  2. `replay`：工作线程真正执行任务前，备份工作线程原有 TTL 值并写入父线程快照值；
  3. `restore`：任务执行完 `finally` 恢复工作线程原有 TTL 值，防止不同任务间上下文串污染。

## ForkJoinPool 工作窃取与并发容器进阶 {#forkjoin-containers}

### ForkJoinPool 与 ThreadPoolExecutor 的区别

传统 `ThreadPoolExecutor` 所有任务共享一个阻塞队列（或少量队列），子任务由父任务拆出后放入同一队列，其他线程从队头抢任务。ForkJoinPool 为每个工作线程维护一个**双端队列 `WorkQueue`**：
- **本地 LIFO（后进先出）**：线程自己 `fork()` 拆出的子任务压入自己双端队列的栈顶，自己优先取栈顶执行（符合递归深度局部性，缓存命中率高，且不必一上来就压栈）。
- **窃取 FIFO（先进先出）**：当某线程本地队列空了，它从其他线程队列的**队尾**（最老的任务，往往是大粒度未拆的任务）偷取任务执行（work-stealing），避免和队列拥有者抢同一个槽位，减少锁/CAS 冲突。
- **工作窃取算法价值**：树状递归分治（如归并排序、并行数组遍历 `parallelStream` 底层用的就是公共 `ForkJoinPool.commonPool()`）中天然均衡负载——干得快的小任务线程做完就去偷别人还没拆分的大任务。

注意：`parallelStream()` 默认共用全局唯一的 `commonPool`（并行度 = `CPU核数 - 1`），若在业务里混入慢 I/O 任务，会拖慢全 JVM 所有其他 `parallelStream` 和 CompletableFuture（默认无自定义 Executor 时）！

### ConcurrentHashMap JDK 8 关键实现细节

前置 HashMap 扩容与普通实现见 [HashMap 笔记](/java/core#hashmap)。CHM JDK 8 补充要点：
- 取消 JDK 7 的 Segment 分段锁，直接对桶头节点用 `synchronized` 加锁，空桶用 CAS 放入。锁粒度从「一整段桶」缩到「单个桶」。
- `sizeCtl` 标志位：负数表示正在初始化或扩容（`-1` 初始化中，`-N` 表示有 `N-1` 个线程协助扩容），正数表示下次扩容阈值。
- 扩容协助（help transfer）：某线程 `put` 时发现桶头节点是 `ForwardingNode`（hash 值为 `-1`），说明表正在扩容，它会先调用 `helpTransfer` 帮忙领取一段桶区间一起迁移数据，而不是干等。
- 读取无锁：`get()` 读取节点值和 next 用 `Unsafe`/`VarHandle` 的 `getObjectVolatile`，配合 `Node.val` 和 `next` 用 `volatile` 修饰，保证无锁可见性。
- 统计元素个数 `size()` 用 `baseCount` + 计数桶 `CounterCell[]` 累加（类似 LongAdder 思路），不保证并发修改时的精确值；需精确计数只有加外部锁。

## 类文件结构与 javap 反汇编实战 {#class-file-bytecode}

### Class 文件魔数与整体布局

Java 跨平台本质是「编译一次（javac 生成平台无关 `.class` 字节码），到处运行（各平台 JVM 解释/JIT 执行）」。class 文件是一串无分隔符的二进制字节流，整体结构固定：

```text
u4  magic                = 0xCAFEBABE          (4 字节魔数，固定咖啡宝贝)
u2  minor_version        = 0                    (次版本号；预览特性编译后为 65535 即 0xFFFF)
u2  major_version        = 61 / 65 / 69         (主版本号：Java 17=61, Java 21=65, Java 25=69)
u2  constant_pool_count                         (常量池项数 + 1)
cp_info constant_pool[]                         (字面量 + 符号引用：类名、字段名、方法描述符、字符串等)
u2  access_flags                                (ACC_PUBLIC=0x0001, ACC_FINAL=0x0010, ACC_SUPER=0x0020, ACC_INTERFACE=0x0200...)
u2  this_class                                  (指向常量池中本类全限定名的 CONSTANT_Class 索引)
u2  super_class                                 (父类索引，Object 为 0 之外的唯一特例 super_class=0)
u2  interfaces_count + interfaces[]             (实现的接口索引表)
u2  fields_count + fields[]                     (字段表：access_flags, name_index, descriptor_index, attributes)
u2  methods_count + methods[]                   (方法表：access_flags, name_index, descriptor_index, Code 属性)
u2  attributes_count + attributes[]             (类级属性：SourceFile, InnerClasses, BootstrapMethods, RuntimeVisibleAnnotations 等)
```

描述符（Descriptor）语法速查：`I` = int，`J` = long，`Z` = boolean，`B` = byte，`C` = char，`S` = short，`F` = float，`D` = double；`Ljava/lang/String;` = 对象类型；`[I` = `int[]`；`[Ljava/lang/String;` = `String[]`。例如方法 `String hello(int a, List<String> list)` 的 descriptor 为 `(ILjava/util/List;)Ljava/lang/String;`（注意泛型在字节码层面擦除为 `List`）。

常用属性（Attribute）：
- `Code`：方法字节码指令本体、`max_stack`（操作数栈最大深度）、`max_locals`（局部变量槽位数，long/double 占 2 个槽位）、异常表（`try-catch` 编译后就是异常表记录起始/结束 PC 和 handler_pc，不再是复杂代码结构！）。
- `LineNumberTable`：字节码偏移 PC 与 Java 源码行号的映射（线上报错堆栈行号来自这里；`javac -g:none` 去掉调试信息后报错不显示行号）。
- `LocalVariableTable`：局部变量名与槽位映射（`javac` 默认 `-g` 生成，IDE 调试断点看变量名靠它）。
- `StackMapTable`：Java 6+ 栈帧类型推导验证信息，JVM 字节码校验器（Bytecode Verifier）用它避免运行时逐条模拟类型推导。

### 用 javap 实战观察字符串拼接与 try-finally

```bash
javac -g Demo.java
javap -v -p -c Demo
```

观察下面代码经 `javap -c` 输出的指令：

```java
public String build(String a, int b) {
    String s = a + "-" + b; // JDK 9+：不是 StringBuilder 链式 append，而是 invokedynamic!
    return s;
}

public int calc(int x) {
    try {
        return x + 1;
    } finally {
        System.out.println("finally");
    }
}
```

`build` 方法在 JDK 9+ 的指令为：`aload_1`、`iload_2`、`invokedynamic #7, 0 // InvokeDynamic #0:makeConcatWithConstants`（编译期将拼接常量占位写入 `BootstrapMethods` 属性，运行期由 LambdaMetafactory 风格机制生成拼接策略，避免生成大量中间 `StringBuilder` 对象，且 JVM 后续版本可优化内联）。

`calc` 方法的陷阱：**finally 里的返回值与 return 值覆盖**。字节码会显示在 `ireturn` 前插入一份 finally 的代码块，如果 finally 里写了 `return 2`，原来的 `x + 1` 计算结果就被弹栈丢弃——因此生产代码严禁在 `finally` 中写 `return` 或抛未捕获异常（会吞掉 try 块里原始的业务异常！）。

## JVM 方法调用指令与 invokedynamic {#method-invocation}

JVM 方法分派指令共 5 条，理解这 5 条就理解了多态、动态代理和 Lambda 底层差异：

| 指令 | 调用对象 | 运行期是否重定位（动态分派） | 典型场景 |
| --- | --- | --- | --- |
| `invokestatic` | 静态方法（static） | 否（编译期符号引用解析后固定） | 工具类静态方法调用 |
| `invokespecial` | 构造器 `<init>`、`private` 私有方法、`super.xxx()` 显式调超类方法 | 否（特殊分派，直接锁定类方法） | `super.toString()`、私有方法直接调用（避免子类重写干扰） |
| `invokevirtual` | 普通实例方法（非 private/final/static） | **是**（沿接收者对象真实类 vtable 虚方法表向上查重写实现） | 普通 OOP 多态 `obj.foo()`（若方法 final 或 JIT 单态内联则退化为直接调用） |
| `invokeinterface` | 接口方法 | **是**（查 itable 接口方法表，接口可能有多个默认方法实现） | `List<String> l; l.size()`（底层指向 `ArrayList.size` 或 `LinkedList.size`） |
| `invokedynamic` | 动态语言/Lambda/字符串拼接等动态调用点 | 由 `BootstrapMethod`（引导方法）在首次执行时动态决定，生成 `CallSite`（内含 MethodHandle 链）绑定到调用点 | Lambda 表达式（`LambdaMetafactory`）、字符串拼接、Groovy/JRuby |

**invokevirtual 多态源码级例子**：

```java
class Animal {
    public void speak() { System.out.println("animal"); }
    private void secret() { System.out.println("secret"); } // invokespecial，子类无法重写
}
class Dog extends Animal {
    @Override public void speak() { System.out.println("dog"); }
}
Animal a = new Dog();
a.speak();   // invokevirtual Dog.speak -> 运行时查 Dog 的 vtable 命中 Dog.speak
```

### invokedynamic 与 Lambda 不是匿名内部类

Java 8 的 Lambda 表达式编译后**没有生成额外的 `XXX$$Lambda$1.class` 文件**！`javap -v` 查看会发现 Lambda 体被编译为宿主类中的一个**私有静态方法（`lambda$main$0`）**（若捕获了局部变量则为实例方法或带参数私有方法），`invokedynamic` 指令关联的 `BootstrapMethods` 指向 `LambdaMetafactory.metafactory(...)`。

首次执行到该 `invokedynamic` 时，JVM 调用 `LambdaMetafactory`，通过内部 ASM 动态生成一个实现目标函数式接口的字节码类并在内存中加载，其实例调用目标方法时通过 `MethodHandle` 直接指向那个 `lambda$...` 方法。**好处**：避免 Java 编译期为每个 Lambda 生成一个独立的磁盘 class 文件，把生成延迟到运行期且 JVM 可做激进内联和缓存优化。

## JDK 动态代理、CGLIB 与 ByteBuddy 对比 {#dynamic-proxy}

### JDK Proxy vs CGLIB vs ByteBuddy

| 维度 | JDK 动态代理（`Proxy.newProxyInstance`） | CGLIB（Spring 内置重打包） | ByteBuddy（Hibernate 懒加载、Mockito 5 默认） |
| --- | --- | --- | --- |
| 代理对象类型 | 目标接口的兄弟类（实现相同接口的 `$Proxy0` 子类） | **目标类的子类**（继承目标类） | 目标类的子类或原类（Instrument 重定义时） |
| 目标必须有接口 | **必须**实现至少一个接口 | 不需要接口 | 不需要接口 |
| 不能代理的情况 | 目标未实现接口 | `final` 类、`final` 方法（子类无法重写）、`private` 方法；构造器会执行两次注意点 | `final` 类在纯子类模式下同样受限，但 Instrument attach 模式可修改现有类字节码绕过 |
| 拦截入口 | `InvocationHandler.invoke(proxy, method, args)`，内部通过反射 `method.invoke(target, args)` | `MethodInterceptor.intercept(obj, method, args, methodProxy)`，`methodProxy.invokeSuper` 直接调用 FastClass 索引跳过反射 | 字节码层面插入委托调用，性能最高，可直接拦截 `static` 方法（配合 mockito-inline） |
| Spring Boot 默认选择 | `spring.aop.proxy-target-class=false` 且目标实现接口时 | 自 Spring Boot 2.0 起 `spring.aop.proxy-target-class` **默认就是 `true`**（CGLIB 子类代理） | Hibernate 懒加载代理、Mockito 默认使用 |

### JDK 动态代理源码流程剖析

`Proxy.newProxyInstance(loader, interfaces, handler)` 内部三步：
1. `Proxy.getProxyClass(loader, interfaces)`：通过 `ProxyClassFactory` 在内存中生成一个字节码类 `$Proxy0`（继承 `java.lang.reflect.Proxy`，实现目标接口列表）。它为**每个接口方法**生成重写实现，方法体内是 `super.h.invoke(this, m3, args)`（`m3` 是预先在静态初始化块里通过反射初始化好的 `java.lang.reflect.Method` 常量字段）。
2. 反射调用 `$Proxy0` 构造器，传入 `InvocationHandler`，`Proxy` 父类把它赋给 `protected InvocationHandler h` 字段。
3. 业务代码调用代理对象的接口方法 → 触发 `$Proxy0` 方法体 → 调用 `h.invoke` → 我们的 `InvocationHandler.invoke` 拿到 `method` 和 `args`，可在前后加日志/事务/鉴权，再反射调用真实目标对象方法。

```java
public interface OrderService {
    Order findById(long id);
}

public class TimingInvocationHandler implements InvocationHandler {
    private final Object target; // 真实业务对象

    public TimingInvocationHandler(Object target) {
        this.target = target;
    }

    @Override
    public Object invoke(Object proxy, Method method, Object[] args) throws Throwable {
        // 1. 过滤 Object 自带方法，避免 toString/equals 死循环或拦截干扰
        if (method.getDeclaringClass() == Object.class) {
            return method.invoke(target, args);
        }
        long start = System.nanoTime();
        try {
            return method.invoke(target, args); // 执行真实方法
        } catch (InvocationTargetException e) {
            // 必须拆包抛出原始业务异常，否则上层拿到的是 InvocationTargetException 导致异常匹配失效！
            throw e.getTargetException();
        } finally {
            System.out.printf("%s 耗时 %.3f ms%n", method.getName(), (System.nanoTime() - start) / 1_000_000.0);
        }
    }

    public static void main(String[] args) {
        OrderService raw = id -> new Order("ORD-" + id);
        OrderService proxy = (OrderService) Proxy.newProxyInstance(
                OrderService.class.getClassLoader(),
                new Class<?>[]{OrderService.class},
                new TimingInvocationHandler(raw)
        );
        System.out.println(proxy.findById(1001L));
    }

    public record Order(String id) {}
}
```

> 注意上面 `invoke` 里拆包 `InvocationTargetException` 的细节：Spring 声明式事务 `@Transactional(rollbackFor = BusinessException.class)` 或全局 `@ExceptionHandler(BusinessException.class)` 若拿到未拆包的 `UndeclaredThrowableException` / `InvocationTargetException` 包装异常，就会导致事务不回滚或异常处理器匹配失败。JDK 动态代理内部对 `UndeclaredThrowableException` 有特殊处理（当被检查异常不在方法签名 `throws` 声明中才包装），手动实现时拆包最稳妥。

## ASM 字节码编程与 Java Agent 实战 {#asm-agent}

### ASM Core API（访问者模式）

ASM 是 OpenJDK 自带（`jdk.internal.org.objectweb.asm` 内部封装，业务应引入 Maven 依赖 `org.ow2.asm:asm`）的轻量高性能字节码生成/修改库，Hibernate、Spring、Mockito（早期）、Jackson、JaCoCo 覆盖率插桩底层均使用 ASM。

核心三件套：
- `ClassReader`：读取 `.class` 字节数组并解析，调用 `accept(visitor, flags)` 把解析出的类/字段/方法/指令逐个回调给 Visitor。`SKIP_DEBUG` / `SKIP_FRAMES` 可跳过调试与栈帧信息加速只读扫描。
- `ClassVisitor`：类级访问器，回调顺序为 `visit` → `visitAnnotation` → `visitField` → `visitMethod` → `visitEnd`。
- `MethodVisitor`：方法级访问器，`visitCode` → 一连串 `visitVarInsn` / `visitInsn` / `visitMethodInsn` / `visitLdcInsn` → `visitMaxs` → `visitEnd`。
- `ClassWriter`：继承 `ClassVisitor`，最终 `toByteArray()` 输出修改后的完整 class 字节。若类结构有增删改需重算栈深度与 StackMap，用 `ClassWriter.COMPUTE_FRAMES`（会自动加载类做类型推导，复杂继承注意类加载器问题）或 `COMPUTE_MAXS`。

### 实战：用 ASM 给指定方法织入耗时统计字节码

下面示例用 ASM 给类中 `public void work()` 方法在入口插入 `System.nanoTime()` 存入局部变量，在返回前计算耗时并打印（为了清晰演示插入方法调用的标准写法，用 `ClassVisitor` 包装 `MethodVisitor` 并在原指令流前注入）：

```java
import org.objectweb.asm.*;

import java.io.IOException;

public class TimingClassVisitor extends ClassVisitor {
    public TimingClassVisitor(ClassVisitor classVisitor) {
        super(Opcodes.ASM9, classVisitor);
    }

    @Override
    public MethodVisitor visitMethod(int access, String name, String descriptor,
                                     String signature, String[] exceptions) {
        MethodVisitor mv = super.visitMethod(access, name, descriptor, signature, exceptions);
        // 只给目标实例方法插桩，跳过构造器和静态方法
        if ("work".equals(name) && "(V)V".equals(descriptor) && (access & Opcodes.ACC_STATIC) == 0) {
            return new MethodVisitor(Opcodes.ASM9, mv) {
                @Override
                public void visitCode() {
                    super.visitCode();
                    // System.currentTimeMillis() 存到局部变量槽位（用 ASM 的本地变量编号需避开原有槽位，
                    // 简化示例：用 ThreadLocal 或直接打印进入时间，生产可用 AdviceAdapter 避免槽位冲突）
                    super.visitFieldInsn(Opcodes.GETSTATIC, "java/lang/System", "out", "Ljava/io/PrintStream;");
                    super.visitLdcInsn(">>> work() invoked, timestamp:");
                    super.visitMethodInsn(Opcodes.INVOKEVIRTUAL, "java/io/PrintStream", "print",
                            "(Ljava/lang/String;)V", false);
                    super.visitMethodInsn(Opcodes.INVOKESTATIC, "java/lang/System", "currentTimeMillis", "()J", false);
                    super.visitMethodInsn(Opcodes.INVOKEVIRTUAL, "java/io/PrintStream", "println", "(J)V", false);
                }

                @Override
                public void visitInsn(int opcode) {
                    // 所有正常返回指令前插入退出日志（RETURN 对应 void 方法）
                    if (opcode == Opcodes.RETURN) {
                        super.visitFieldInsn(Opcodes.GETSTATIC, "java/lang/System", "out", "Ljava/io/PrintStream;");
                        super.visitLdcInsn("<<< work() returned");
                        super.visitMethodInsn(Opcodes.INVOKEVIRTUAL, "java/io/PrintStream", "println",
                                "(Ljava/lang/String;)V", false);
                    }
                    super.visitInsn(opcode);
                }
            };
        }
        return mv;
    }
}

// 使用 ClassReader + ClassWriter 转换 class 字节：
// ClassReader cr = new ClassReader(Files.readAllBytes(Path.of("Target.class")));
// ClassWriter cw = new ClassWriter(ClassWriter.COMPUTE_MAXS);
// cr.accept(new TimingClassVisitor(cw), ClassReader.SKIP_DEBUG);
// byte[] enhanced = cw.toByteArray();
```

### Java Instrumentation Agent（premain 与 agentmain）

ASM 本身只负责改字节数组，要让运行中的 JVM 生效需要 Instrumentation API（打包成带 `Premain-Class` 或 `Agent-Class` 与 `Can-Retransform-Classes: true` 清单属性的 jar）：
- **`premain`**：通过 `java -javaagent:agent.jar -jar app.jar` 在 main 方法启动**之前**加载，在类第一次被加载时通过 `ClassFileTransformer.transform(...)` 返回增强后的字节码（如 SkyWalking 探针、Arthas 在线诊断核心原理、Mockito 在 JDK 21+ 规避 self-attach 警告时用的 `-javaagent:mockito-core.jar` 方式）。修改后的类以后新加载的子类也会带上增强。
- **`agentmain`**：目标 JVM 已启动，外部工具通过 Attach API `VirtualMachine.attach(pid)` → `loadAgent("agent.jar")` 动态挂载到运行中的进程（Arthas 即用此机制无侵入 attach 生产进程做 `watch`/`trace`/`redefine`）。
- **限制**：`retransformClasses` 热替换已加载类时，JVM 规范**不允许修改类的 schema**——即不能新增/删除/重命名字段或方法，不能改变方法签名和修饰符，不能改变继承关系！只允许修改已有方法的 method body 字节码指令。

在 Maven Surefire 中显式给 Mockito 配置 Java Agent 以消除 JDK 21~25 的动态 self-attach 警告：

```xml
<properties>
    <mockito.version>5.18.0</mockito.version>
</properties>
<build>
    <plugins>
        <plugin>
            <groupId>org.apache.maven.plugins</groupId>
            <artifactId>maven-surefire-plugin</artifactId>
            <configuration>
                <argLine>
                    -javaagent:${settings.localRepository}/org/mockito/mockito-core/${mockito.version}/mockito-core-${mockito.version}.jar
                </argLine>
            </configuration>
        </plugin>
    </plugins>
</build>
```

> 实际项目中 `${settings.localRepository}` 在路径含空格或依赖尚未下载阶段易出问题，更稳妥做法是 Maven 生命周期中配置 `maven-dependency-plugin` 将 `mockito-core` jar 复制到 `${project.build.directory}/mockito-agent.jar`，或直接使用 Spring Boot 4 / Mockito 新版本的官方 agent 配置建议。
