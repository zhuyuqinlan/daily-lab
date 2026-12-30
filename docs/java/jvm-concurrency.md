---
title: JVM 原理与并发编程
updated: '2026-12-29'
description: JVM 内存结构、类加载、垃圾回收、JMM 内存模型、volatile、synchronized、AQS、线程池与线上排查调优。
---

# JVM 原理与并发编程

并发与 JVM 是 Java 后端面试拉开分差的核心。这一部分的学习方法是：**先建立内存模型，再理解为什么需要这些关键字与工具**。

## JVM 运行时数据区与垃圾回收 {#jvm}

### 运行时数据区（JDK 8 及以后）

| 区域 | 线程私有/共享 | 存储内容 | 常见异常 |
| --- | --- | --- | --- |
| 程序计数器 PC | 线程私有 | 当前线程执行字节码指令的地址（方法执行完恢复现场用） | **唯一不会发生 OOM 的区域** |
| Java 虚拟机栈（Stack） | 线程私有 | 每个方法调用对应一个栈帧：局部变量表、操作数栈、动态链接、返回地址 | 递归过深 `StackOverflowError`；线程过多无法分配栈 `OutOfMemoryError` |
| 本地方法栈 | 线程私有 | Native 方法（JNI，C/C++ 实现）栈 | 同上 |
| **堆（Heap）** | 线程共享 | 对象实例、数组（GC 主要管理区域；TLAB 是堆内给线程私有预分配的小块内存） | **`java.lang.OutOfMemoryError: Java heap space`** |
| **元空间（Metaspace）** | 线程共享 | 类的元数据（类结构、常量池、方法字节码）。JDK8 从永久代移到**本地内存（Native Memory）** | 加载类过多导致 `OutOfMemoryError: Metaspace`（如大量动态代理生成类） |

### 对象生死判定与引用类型

- 不用引用计数法（无法解决两个对象互相引用的循环依赖问题），JVM 用**可达性分析（Reachability Analysis）**：从一组 **GC Roots** 出发向下搜索引用链，走不到的对象判定可回收。
- **GC Roots 包括**：虚拟机栈局部变量表引用的对象、方法区中静态属性/常量引用的对象、本地方法栈 JNI 引用的对象、活跃的 Java 线程对象、同步锁（synchronized）持有的对象等。
- 四种引用强度（强到弱）：**强引用**（普通 new，OOM 也不回收）→ **软引用 SoftReference**（内存不足时才回收，适合做内存敏感缓存）→ **弱引用 WeakReference**（只要发生 GC 就回收，如 `WeakHashMap`、ThreadLocal 的 key）→ **虚引用 PhantomReference**（无法通过它 get 到对象，用于跟踪对象被回收时机，配合堆外内存 DirectBuffer 回收管理）。

### 分代收集与垃圾回收器

对象分配遵循：**优先在 Eden 区分配** → Eden 满触发 Minor GC（Young GC）→ 存活对象复制到 Survivor（S0/S1 互相倒腾，年龄加 1）→ 年龄达到阈值（默认 15，或同年龄对象总大小超过 Survivor 一半则动态晋升）进入老年代。大对象（如超大数组）直接进老年代（避免 Eden/Survivor 大量复制）。

常见收集器速记：
- **ParNew + CMS**：老年代的 CMS（Concurrent Mark Sweep）主打低停顿，流程为「初始标记（STW）→ 并发标记 → 重新标记（STW）→ 并发清除」。缺点是标记清除产生**内存碎片**，且对 CPU 敏感、浮动垃圾处理不好会触发 Concurrent Mode Failure 退化为 Serial Old。JDK14 起已移除。
- **G1（Garbage First，JDK9 起默认）**：不再物理划分连续的新生代/老年代，而是把堆划分为多个等大的 **Region（约 1～32MB）**，每个 Region 可扮演 Eden、Survivor 或 Old 角色；通过维护 **Remembered Set（记忆集，解决跨代引用扫描问题）** 追踪引用；优先回收**价值最大（回收收益高）的垃圾 Region 集合**，基于用户设定的 `-XX:MaxGCPauseMillis` 目标做可预测停顿。超大对象（超过 Region 一半）放 Humongous Region。
- **ZGC / Shenandoah（进阶了解）**：超低延迟目标（STW 控制在亚毫秒级），核心靠染色指针/读屏障实现**并发整理**（解决 G1 仍有少量 STW 停顿的问题），适合超大堆内存（几十 GB 到 TB 级）高要求服务，中小堆业务默认 G1 足够。

## 类加载机制与双亲委派 {#classload}

类的生命周期：**加载 → 验证 → 准备 → 解析 → 初始化**（后三个合称连接）。

- **准备（Preparation）**：为类的 `static` 变量分配内存并赋**零值**（如 `static int a = 10`，此步 `a = 0`，到初始化阶段才赋 10）；`static final` 常量若编译期可确定值会直接在准备阶段赋值。
- **初始化（Initialization）**：执行 `<clinit>()` 方法（由编译器收集所有静态变量赋值语句和静态代码块生成）。触发初始化的典型时机：`new` 对象、访问非 final 静态字段、调用静态方法、`Class.forName`。
- **双亲委派模型**：一个类加载器收到加载请求时，先委托给父加载器去加载，父加载器找不到才自己加载。层级：**启动类加载器 BootstrapClassLoader**（加载核心 `rt` 模块）→ **平台扩展类加载器 PlatformClassLoader**（JDK8 为 ExtensionClassLoader）→ **应用类加载器 AppClassLoader**（加载 classpath 下的业务类）。
- **好处**：保证核心类库安全不被用户同名类篡改（自己写一个 `java.lang.String` 也不会被加载执行），并避免类被重复加载造成类型混乱（两个类加载器加载的同名类不相等，`instanceof` 返回 false）。
- **何时打破双亲委派**：典型如 **SPI 机制（JDBC 的 DriverManager、Dubbo SPI）**——核心类库需要加载厂商提供的第三方实现类，而 Bootstrap/AppClassLoader 委托层级限制导致无法加载，于是通过**线程上下文类加载器（Thread Context ClassLoader）** 指定用 AppClassLoader 去加载实现类。另外 Tomcat 为隔离不同 Web 应用的依赖也打破了严格的双亲委派（WebAppClassLoader 优先自己加载）。

## JMM 与 volatile 内存可见性 {#jmm}

并发三大问题的根源：**原子性、可见性、有序性**。
- 可见性问题来自 **CPU 高速缓存（Cache）与内存不一致**：线程 A 改了缓存中的变量，线程 B 还在读自己的缓存副本。
- 有序性问题来自 **编译器指令重排序 / 处理器乱序执行**（只要不改变单线程内数据依赖结果，硬件和编译器会重排指令提速）。

**Java 内存模型（JMM）** 抽象了主内存（共享）与工作内存（线程私有缓存副本）之间的交互规则，并定义了 **happens-before 原则**，用来保证一个操作的结果对另一个操作可见且有序：
1. **程序次序规则**：同一线程内，前面的代码 happens-before 后面的代码（语义上，不排斥重排但重排结果须一致）。
2. **锁规则**：对一个锁的解锁（unlock）happens-before 后续对同一个锁的加锁（lock）。
3. **volatile 变量规则**：对 volatile 变量的写操作 happens-before 后续对它的读操作。
4. **传递性**：若 A happens-before B，B happens-before C，则 A happens-before C。

### volatile 的作用与局限

`volatile` 保证两件事：
1. **可见性**：写 volatile 变量会立即刷回主内存并使其他线程缓存失效（JMM 层面）；读 volatile 直接从主内存/最新缓存读。底层靠 JVM 插入**内存屏障（Memory Barrier）** 指令（x86 上为 `lock` 前缀指令）阻止指令重排并冲刷缓存。
2. **禁止指令重排**：volatile 写之前的操作不能被重排到写之后，volatile 读之后的操作不能被重排到读之前（典型应用：**双重检查锁单例 `DCL`** 中 `instance` 必须加 volatile，防止「分配内存 → 赋值引用 → 初始化对象」重排导致其他线程拿到未初始化完成的对象引用）。

**局限：volatile 不保证原子性！** `i++` 是「读取 → 加 1 → 写回」三步操作，两个线程同时读 `i=0` 都写回 `1` 就会丢更新。复合操作请使用 `AtomicInteger`（基于 CAS）或加锁。

## CAS、synchronized 锁升级与 AQS {#lock}

### CAS（Compare-And-Swap）

无锁乐观锁技术，由 CPU 指令保证（x86 `cmpxchg`）：包含三个值——内存位置 V、预期值 A、新值 B，只有当 V == A 时才原子地将 V 更新为 B，否则重试（自旋）。
- 缺点：**ABA 问题**（A→B→A 被当成没变过，若中间指针复用会出错，用 `AtomicStampedReference` 加版本号解决）；高并发自旋空转消耗 CPU（可用 LongAdder 分散热点解决）；只能保证单个变量的原子操作。

### synchronized 锁升级（JDK 6+ 优化后）

Mark Word（对象头标记字段）记录锁状态，轻量级锁不再需要重量级操作系统互斥量：

1. **无锁**：普通对象，Mark Word 存哈希码、分代年龄。
2. **偏向锁（Biased Locking）**：同一个线程反复进入同步块，只需检查 Mark Word 中是否存有自己的线程 ID，无 CAS 开销。（JDK15 后默认禁用/废弃，因为现代应用启动后线程交替频繁收益变低，了解思想即可，重点在面试常问的锁膨胀概念）。
3. **轻量级锁（Lightweight Locking）**：多线程交替执行（锁不激烈竞争）时，线程在自己栈帧创建锁记录（Lock Record），通过 **CAS** 将对象头 Mark Word 指向自己的锁记录，失败则自旋尝试（自适应自旋）。
4. **重量级锁（Heavyweight Locking）**：自旋失败或竞争激烈时膨胀为重量级锁，底层依赖操作系统 `Mutex` 互斥量，线程竞争不到进入 **EntryList 队列阻塞挂起**（用户态切内核态，代价高），释放时唤醒。

### ReentrantLock 与 AQS

`synchronized` 是 JVM 原生关键字自动释放锁；`ReentrantLock` 是 API 层显式锁，必须手动 `lock()` 与在 `finally` 中 `unlock()`。它额外支持：**可中断锁（lockInterruptibly）**、**尝试非阻塞获取（tryLock(timeout)）**、**公平锁/非公平锁可选**、**多个 Condition 条件队列**。

**AQS（AbstractQueuedSynchronizer）** 是 `ReentrantLock`、`CountDownLatch`、`Semaphore`、`ReentrantReadWriteLock` 的共同底座：
- 内部维护一个 **`volatile int state` 同步状态**（通过 CAS 修改）和一个 **CLH 双向变体虚拟队列**（FIFO 等待队列，Node 封装线程及前后指针）。
- 线程获取锁失败时，会被封装成 Node 加入队列尾部，并通过 `LockSupport.park()` 阻塞；前驱节点释放锁时 `unpark` 后继节点竞争锁。
- `ReentrantLock` 非公平实现中，`state == 0` 时线程可直接 CAS 抢锁（非公平能减少唤醒开销），抢不到再入队；可重入性靠同一个线程重入时 `state` 累加实现。

### CountDownLatch / CyclicBarrier / Semaphore 区别

- `CountDownLatch`：计数器减到 0 时一次性放行所有等待线程，计数不可重置（一个线程等一组线程完成，如多线程下载合并）。
- `CyclicBarrier`：一组线程互相等待彼此都到达屏障点后同时放行，计数可循环重置（`reset`）。
- `Semaphore`：信号量控制同时访问资源的许可数（限流经典工具，如限制同时访问第三方接口的并发数为 20）。

## 线程池与并发工具 {#pool}

### 为什么不推荐直接用 Executors 创建线程池？

`Executors.newFixedThreadPool` / `newSingleThreadExecutor` 的任务队列是无界队列 `LinkedBlockingQueue`（容量 `Integer.MAX_VALUE`），任务积压会导致**队列无限增长撑爆堆内存（OOM）**；`newCachedThreadPool` 最大线程数为 `Integer.MAX_VALUE`，高峰时可能创建海量线程把系统 CPU/内存耗尽（阿里 Java 规范明令禁止直接用 Executors 快捷方法，要求手动 `new ThreadPoolExecutor(...)`）。

### 七大参数与任务执行流程

`ThreadPoolExecutor(corePoolSize, maximumPoolSize, keepAliveTime, unit, workQueue, threadFactory, handler)`：

1. 提交任务时，当前线程数 `< corePoolSize`：直接创建核心线程执行（即便核心线程有空闲判断逻辑，标准实现是按当前池内数判断）。
2. 线程数 `≥ corePoolSize`：尝试放入 `workQueue` 队列排队。
3. 队列满了且线程数 `< maximumPoolSize`：创建新线程（非核心线程）执行。
4. 队列满且线程数 `= maximumPoolSize`：执行**拒绝策略 Handler**。

**四种默认拒绝策略**：
- `AbortPolicy`（默认）：直接抛 `RejectedExecutionException`（快速失败，后端核心接口常用，配合告警）。
- `CallerRunsPolicy`：由提交任务的调用方线程自己执行该任务（自带背压限流效果，但可能拖慢 Tomcat 工作线程导致接口整体响应变慢，需评估）。
- `DiscardPolicy`：静默丢弃新任务（有损业务慎用）。
- `DiscardOldestPolicy`：丢弃队列头部最老未执行的任务，重试提交（可能丢关键消息）。

**线程池大小估算**：CPU 密集型设为 `N_cpu + 1`（核数附近，避免过多上下文切换）；IO 密集型（大量时间等数据库/HTTP/MQ 响应）可设为 `N_cpu / (1 - 阻塞系数)`，阻塞系数常见 0.8～0.9，即约 `2N_cpu` 到 `10N_cpu`，最终应结合压测调整。

### CompletableFuture 与 ThreadLocal

- `CompletableFuture` 支持异步编排：`supplyAsync` 提供值 → `thenApply`（同步转换）/ `thenApplyAsync`（指定线程池异步）→ `thenCombine`（合并两个任务结果）→ `exceptionally` / `whenComplete`（异常兜底与收尾）。IO 并发调用多第三方接口时用它代替串行调用可把接口耗时从总和降到最大值。
- **ThreadLocal**：为每个线程维护独立的变量副本（Thread 内部持有 `ThreadLocalMap`，key 是 ThreadLocal 对象本身，value 是要存的值，ThreadLocalMap 里的 Entry 对 key 是**弱引用**）。
  - 经典坑：线程池里的线程会被复用，若不清理，上一个请求留在 ThreadLocal 里的用户身份信息会**串号污染**下一个请求；且 key 被 GC 回收后 value 因 key 为 null 仍可达形成**内存泄漏**。
  - 正确姿势：使用完务必在 `finally` 中调用 `remove()`。Spring 的 `RequestContextHolder` 就是这么做的（请求拦截器 afterCompletion 里清理）。

## JVM 参数与线上问题排查调优 {#jvm-tuning}

常用参数：`-Xms`（初始堆大小）与 `-Xmx`（最大堆大小，生产通常设为相等避免动态扩缩堆抖动）、`-Xss`（单个线程栈大小）、`-XX:MetaspaceSize` / `-XX:MaxMetaspaceSize`、`-XX:+UseG1GC`、`-XX:MaxGCPauseMillis=200`、`-XX:+HeapDumpOnOutOfMemoryError -XX:HeapDumpPath=...`（OOM 时自动 dump 堆快照供事后分析）。

两个典型线上故障的标准排查套路（面试高频）：
1. **CPU 100% 排查**：
   `top` 找到高 CPU 进程 PID → `top -Hp <PID>` 找到高 CPU 的线程 TID → 把十进制 TID 转成十六进制（`printf '%x\n' <TID>`）→ `jstack <PID> | grep -A 20 <16进制tid>` 定位到具体类名与行号。常见原因：死循环、正则回溯爆炸、频繁 Full GC（GC 线程吃满 CPU）或锁自旋。
2. **频繁 Full GC / OOM 排查**：开启 GC 日志（`-Xlog:gc*:file=gc.log` JDK9+）观察老年代回收后是否依然增长 → `jmap -dump:live,format=b,file=heap.hprof <PID>` 或用 MAT（Eclipse Memory Analyzer）打开快照 → 看 **Leak Suspects（支配树 Dominator Tree）** 找出占内存最大的对象被谁引用。常见原因：无界本地缓存、ThreadLocal 未清理、SQL 未分页一次性查出百万行数据装入 List。

## Java 并发进阶：虚拟线程（JDK 21） {#modern-concurrency}

JDK 21 正式引入**虚拟线程（Virtual Threads，`Thread.ofVirtual()`）**，由 JVM 调度挂载（mount）到少量平台载体线程上运行，遇到 IO 阻塞会自动让出载体线程，无需占用昂贵的操作系统线程。
- 对**高并发 IO 密集型**服务（大量调数据库、HTTP 微服务）非常友好：以前受线程池大小限制并发上限，用虚拟线程可以开几十万个虚拟线程（编码仍是同步阻塞风格，不用写复杂的响应式回调链）。
- **不适用**：CPU 密集型计算（计算不会让出载体线程，多开虚拟线程不提升吞吐）；注意避免在 `synchronized` 块内做长耗时阻塞 IO（早期 JDK21 中 synchronized 内阻塞会导致载体线程也被钉住 pinning，JDK24 JEP 491 已大幅改善这一限制）。

延伸进阶阅读：
- [LongAdder 分段累加、StampedLock 与 ThreadLocal TTL](/java/juc-jvm-internals#atomic-classes)
- [Java 21～25 并发演进：JEP 491 去 Pinning 与 Scoped Values](/java/java25-springboot4#java-25-language)
- [Arthas 在线诊断进阶](/java/observability-devops#arthas) 与 [JVM 容器感知及 K8s 优雅停机](/java/observability-devops#kubernetes-deploy)

相关面试题精练见 [Java 基础、集合与并发八股](/interview/java/java-basic-collection)。
