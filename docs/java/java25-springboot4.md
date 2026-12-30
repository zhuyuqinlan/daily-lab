---
title: Java 25 LTS 新特性与 Spring Boot 4 / Framework 7 全解析
updated: '2026-12-30'
description: Java 21 到 Java 25 LTS 语言、并发、JVM 与 GC 关键 JEP 演进（Scoped Values、Structured Concurrency、Compact Object Headers、AOT Cache、Stream Gatherers 等）；Spring Boot 4.0 / Framework 7（Jackson 3、JSpecify、API Versioning、@Retryable、HTTP Service Clients、模块化 Starter）原理与迁移清单。
---

虚拟线程基础（JEP 444）见 [现代并发笔记](/java/jvm-concurrency#modern-concurrency)，Spring IoC/AOP/自动配置见 [Spring 与数据笔记](/java/spring-data#spring)。本文核实并整理 Java 21→25（Java 25 于 2025-09-16 GA，属 LTS）以及 Spring Boot 4.0（2025-11-20 GA，基于 Spring Framework 7.0，2025-11-13 GA）的已发布特性，严格区分**正式特性（Final）**与**预览特性（Preview）**，避免在工程或面试中把预览特性当成生产可用 API。

## Java 21 到 24 的关键演进盘点 {#java-21-to-24}

从 Java 21（LTS，class 主版本号 65）到 Java 25（LTS，class 主版本号 69）跨了 4 个非 LTS 版本，面试常问「21 之后新增了什么」，下面只列正式落地或对工程有实际影响的特性：

| 版本 | JEP / 特性 | 状态 | 核心内容与工程价值 |
| --- | --- | --- | --- |
| JDK 21 | JEP 444 Virtual Threads 虚拟线程 | Final | 轻量级用户态线程，适合高并发 I/O 阻塞场景（同步 JDBC、`Thread.sleep`、阻塞 HTTP） |
| JDK 21 | JEP 440 Record Patterns、JEP 441 Switch 模式匹配 | Final | `if (shape instanceof Rect(double w, double h))` 记录解构；`switch` 支持类型模式与 `when` 守卫条件 |
| JDK 21 | JEP 431 Sequenced Collections | Final | 新增 `SequencedCollection` / `SequencedSet` / `SequencedMap` 接口，统一 `addFirst` / `getLast` / `reversed()` 语义（`List`、`LinkedHashSet`、`LinkedHashMap` 均实现） |
| JDK 22 | JEP 456 Unnamed Variables `_` | Final | 不用变量时用 `_` 占位（如 `for (int _ : list)` 或 `catch (Exception _)`），编译器强制禁止对 `_` 赋值或引用，减少未使用变量警告噪音 |
| JDK 22 | JEP 458 Launch Multi-File Source-Code Programs | Final | 多文件源码直接 `java Main.java` 运行（自动编译同目录依赖的 `.java` 源码文件），适合快速写原型脚本 |
| JDK 22 | JEP 454 Foreign Function & Memory API (FFM) | Final | `java.lang.foreign` 包取代传统 JNI，纯 Java 声明调用 C 原生库函数与堆外内存段（`Arena` 自动管理生命周期边界防 use-after-free），Panama 项目核心落地 |
| JDK 23 | JEP 467 Markdown Documentation Comments | Final | Javadoc 支持以 `///` 开头的 Markdown 注释编写（支持代码块、列表、链接），不再强制写 HTML `<p>` 标签 |
| JDK 23 | JEP 474 Generational ZGC 默认开启 | Final | 分代 ZGC 成为 `-XX:+UseZGC` 默认模式（`NonGenerational` 模式在 JDK 23 标记废弃、JDK 25 移除），大堆分配吞吐与停顿表现进一步改善 |
| JDK 23 | 字符串模板 String Templates (JEP 459) | **撤回（Withdrawn）** | Java 21/22 预览过的 `STR."..."` 字符串模板在 JDK 23 **被撤回**，Java 25 中**不存在**，不要使用，仍用字符串拼接、`String.formatted` 或 `StringBuilder` |
| JDK 24 | JEP 485 Stream Gatherers（`Stream.gather()`） | Final | 弥补 Stream 内置 `map/filter/reduce` 无法自定义有状态中间操作的短板，内置 `Gatherers.windowFixed(n)`（固定窗口分批）、`windowSliding(n)`（滑动窗口）、`scan`、`fold`、`mapConcurrent(limit)`（并行映射限流） |
| JDK 24 | JEP 491 Synchronize Virtual Threads without Pinning | Final | **虚拟线程在 `synchronized` 块/方法内阻塞时不再钉住（pin）载体平台线程**。JVM 会将虚拟线程栈帧卸载（unmount）到堆，释放载体线程给其他虚拟线程用，消除虚拟线程在 `synchronized` 块内查 JDBC 时的吞吐量塌陷问题 |
| JDK 24 | JEP 484 Class-File API | Final | `java.lang.classfile` 标准类文件解析与生成 API，取代第三方 ASM 的部分场景和 JDK 内部非标准 ASM |
| JDK 24 | JEP 483 AOT Class Loading and Linking | Final | 提前记录训练运行时加载并链接好的类快照，后续启动直接跳过类加载链接阶段，加速 Java 冷启动 |
| JDK 24 | JEP 486 Permanently Disable the Security Manager | Final | 安全管理器被永久禁用：`System.setSecurityManager()` 直接抛 `UnsupportedOperationException`，`-Djava.security.manager` 阻止 JVM 启动，旧沙箱方案必须移除 |

### Stream Gatherers 实战示例

```java
import java.util.stream.Gatherers;
import java.util.stream.IntStream;

public class GathererDemo {
    public static void main(String[] args) {
        // windowFixed：按 3 个一组切块，常用于批量 INSERT（每批 500/1000 条）
        var batches = IntStream.rangeClosed(1, 7)
                .boxed()
                .gather(Gatherers.windowFixed(3))
                .toList();
        System.out.println(batches); // [[1, 2, 3], [4, 5, 6], [7]]

        // scan：返回中间累积结果流（类似函数式 scan）
        var runningSum = java.util.List.of(1, 2, 3, 4).stream()
                .gather(Gatherers.scan(() -> 0, Integer::sum))
                .toList();
        System.out.println(runningSum); // [1, 3, 6, 10]
    }
}
```

### JEP 491 为什么能解决 synchronized Pinning（钉住）

JDK 21 中虚拟线程执行 `synchronized` 代码块时，JVM 尚未实现监视器解锁时的栈帧卸载，虚拟线程只能一直挂载在载体线程（Carrier Thread）上执行。一旦虚拟线程在 `synchronized` 内发起阻塞 I/O（例如竞争单连接池锁查数据库），载体线程就被迫跟着一起挂起，无法切换到其他虚拟线程。若并发量上来且业务大量使用 `synchronized`，实际并发度退化回固定平台线程池大小。JEP 491 改造了 HotSpot 对象监视器（ObjectMonitor）与栈帧冻结/恢复机制，使得虚拟线程在进入 synchronized 监视器阻塞时也能正常 unmount 载体线程（只有极少量 JNI 临界区/native 帧仍可能 pin）。因此升级到 JDK 24/25 后，`ReentrantLock` 与 `synchronized` 对虚拟线程的 pin 风险已基本拉平，但仍需注意 `synchronized` 本身的串行阻塞语义并未消失。

## Java 25 LTS 全部 18 个 JEP 全景 {#java-25-jeps}

Java 25 共包含 18 个 JEP，其中 **12 个 Final（正式）**、4 个 Preview（预览，需 `--enable-preview`）、1 个孵化（Incubator，需 `--add-modules`）、1 个实验性特性。其中 7 个为首次在 Java 25 达到 Final（另有继承自更早预览轮次的正式化）。

| JEP | 名称 | 领域 | Java 25 状态 | 启用条件 / 说明 |
| --- | --- | --- | --- | --- |
| **512** | Compact Source Files and Instance Main Methods（紧凑源文件与实例 Main） | 语言 | **Final** | 默认开启；去 class 外壳写 `void main()`，配套 `java.lang.IO` |
| **511** | Module Import Declarations（模块导入声明） | 语言 | **Final** | 默认开启；`import module java.base;` 导入模块全部导出包 |
| **513** | Flexible Constructor Bodies（灵活构造器主体） | 语言 | **Final** | 默认开启；允许在 `super(...)` / `this(...)` 之前写参数校验等前置代码 |
| **506** | Scoped Values（作用域值） | 库 | **Final** | 默认开启；替代请求上下文场景的 `ThreadLocal` |
| **510** | Key Derivation Function API（密钥派生函数 API） | 安全 | **Final** | 默认开启；`javax.crypto.KDF` 原生支持 HKDF-SHA256 等 |
| **519** | Compact Object Headers（紧凑对象头） | 性能 | **Final（可选开启）** | `-XX:+UseCompactObjectHeaders`，默认在 JDK 25 关闭（JDK 27 才转默认） |
| **521** | Generational Shenandoah（分代 Shenandoah） | GC | **Final（可选开启）** | `-XX:+UseShenandoahGC -XX:ShenandoahGCMode=generational`（产品选项，不需 UnlockExperimentalVMOptions；需 OpenJDK 发行版包含 Shenandoah） |
| **514** | Ahead-of-Time Command-Line Ergonomics（AOT 命令行简化） | 性能 | **Final** | `-XX:AOTCacheOutput=app.aot` 单条命令完成训练运行并输出 AOT 缓存 |
| **515** | Ahead-of-Time Method Profiling（AOT 方法画像） | 性能 | **Final** | AOT 缓存中同时保存训练期热点方法画像，JIT 更早介入热点编译 |
| **520** | JFR Method Timing and Tracing（JFR 方法计时与追踪） | 诊断 | **Final** | 精确记录指定方法调用次数与耗时（`jdk.MethodTiming` / `jdk.MethodTrace`） |
| **518** | JFR Cooperative Sampling（JFR 协作式采样） | 诊断 | **Final** | 在 safepoint 安全点进行栈采样，避免旧版启发式栈遍历导致 JVM 崩溃风险 |
| **503** | Remove the 32-bit x86 Port（移除 32 位 x86 平台支持） | 平台 | **Final** | 不再提供 32 位 x86 构建（不影响 ARM32 或 x86_64） |
| 506→505 | Structured Concurrency（结构化并发） | 库 | **第五次预览**（JEP 505） | 需 `--enable-preview`；API 再次调整，使用 `StructuredTaskScope.open(Joiner...)` |
| 502 | Stable Values（稳定值 / 惰性常量） | 库 | **预览**（Preview） | 需 `--enable-preview`；单次初始化且 JVM 视为常量折叠，JDK 26 更名为 `LazyConstant` |
| 507 | Primitive Types in Patterns（原始类型模式匹配） | 语言 | **第三次预览** | 需 `--enable-preview`；支持 `case int x when x > 0`、`switch(boolean)`、`instanceof int` 安全窄化 |
| 470 | PEM Encodings of Cryptographic Objects | 安全 | **预览** | 需 `--enable-preview`；`PEMEncoder` / `PEMDecoder` 原生解析 OpenSSL PEM 格式密钥证书 |
| 508 | Vector API | 库 | **第十次孵化** | `--add-modules jdk.incubator.vector`（等待 Valhalla 值类型定型后再转正） |
| 509 | JFR CPU-Time Profiling | 诊断 | **实验性** | 仅 Linux，按线程实际消耗 CPU 时间而非墙上时钟采样（I/O 等待不计入热点） |

> 语言与类文件兼容性：Java 25 字节码主版本号为 **69**（21 为 65、17 为 61）。低版本 JVM 无法运行 Java 25 编译产物；而 Java 25 JVM 可以运行 Java 8/11/17/21 的旧 jar（前提是不依赖 Security Manager、已移除的 Thread.suspend/resume 等 API）。

## Java 25 语言与上下文新特性代码实战 {#java-25-language}

### Scoped Values（JEP 506，正式）替代 ThreadLocal

`ThreadLocal` 的三大痛点：可变值被下游任意修改、必须手动 `remove()` 否则在线程池泄漏、百万虚拟线程各持有独立 Map 带来高内存占用。`ScopedValue` 的核心设计：
- **不可变**：绑定后作用域内只读，无法被下游篡改。
- **作用域自动回收**：通过 `ScopedValue.where(KEY, value).run(() -> ...)` 或 `.call(() -> ...)` 限定绑定区间，`run/call` 返回后绑定**自动解除**（没有 `remove()` 方法，外层读取 `get()` 会抛 `NoSuchElementException`，`isBound()` 返回 false，`orElse(defaultValue)` 提供默认值，注意正式版 `orElse` 参数不允许为 null）。
- **支持重绑定遮蔽与恢复**：内层再次 `where` 绑定新值，退出内层后自动恢复外层值。
- **结构化子线程天然继承**：`StructuredTaskScope` `fork` 出的子虚拟线程会继承父作用域绑定的 `ScopedValue` 快照，无需像 `ThreadLocal` 那样做复制传递。但普通 `new Thread` 或普通线程池任务**不会**继承。

```java
import java.lang.ScopedValue;
import java.util.concurrent.StructuredTaskScope;

public class ScopedValueDemo {
    // 通常声明为 static final 常量
    private static final ScopedValue<String> TRACE_ID = ScopedValue.newInstance();

    public static String handleRequest(String traceId) throws Exception {
        return ScopedValue.where(TRACE_ID, traceId).call(() -> {
            serviceA(); // 内部任意深层方法都可读取
            return fetchDownstream();
        });
        // 离开 call 后 TRACE_ID.isBound() == false，自动清理，无泄漏风险
    }

    static void serviceA() {
        System.out.println("serviceA traceId = " + TRACE_ID.get());
        // 内层覆盖测试（值恢复语义）
        ScopedValue.where(TRACE_ID, TRACE_ID.get() + "-child").run(() ->
            System.out.println("inner = " + TRACE_ID.get()));
        System.out.println("restored = " + TRACE_ID.get());
    }

    static String fetchDownstream() {
        return TRACE_ID.orElse("no-trace");
    }
}
```

### Structured Concurrency（JEP 505 第五次预览，非正式 API）

Java 25 的结构化并发第五次预览与 Java 21 预览版 API 不兼容：`ShutdownOnFailure` / `ShutdownOnSuccess` 子类已删除，统一改为 `StructuredTaskScope.open(Joiner, configuration)` 工厂方法，并用 `Subtask<T>` 代替旧的 `Future<T>` 句柄。内置策略：
- `Joiner.awaitAllSuccessfulOrThrow()`：等全部子任务成功；任一失败立刻取消其余子任务并抛 `FailedException`。
- `Joiner.anySuccessfulResultOrThrow()`：任一子任务先成功返回即关闭作用域取消其余任务（对冲请求、多副本读加速场景神器）；全部失败则抛异常。
- `Joiner.allSuccessfulOrThrow()` / `awaitAll()`：收集流式结果 / 只等完成。

```java
// 预览特性，编译与运行均需加 --enable-preview --release 25
public class StructuredDemo {
    public record Offer(int price, int stock) {}

    public Offer queryOffer(String sku) throws Exception {
        try (var scope = StructuredTaskScope.open(
                Joiner.awaitAllSuccessfulOrThrow(),
                cf -> cf.withTimeout(java.time.Duration.ofMillis(500)))) { // 超时抛 TimeoutException
            Subtask<Integer> priceTask = scope.fork(() -> queryPrice(sku)); // 每个子任务运行在独立虚拟线程
            Subtask<Integer> stockTask = scope.fork(() -> queryStock(sku));
            scope.join();
            return new Offer(priceTask.get(), stockTask.get()); // get() 返回结果
        }
        // try-with-resources 关闭 scope 时确保所有子任务终结，绝不泄漏孤儿线程
    }

    private int queryPrice(String sku) { return 120; }
    private int queryStock(String sku) { return 42; }
}
```

### 紧凑源文件、模块导入、灵活构造器与原始类型预览

```java
// 文件名：Hello25.java —— JEP 512 紧凑源文件 + 实例 main（正式特性，直接 java Hello25.java 运行）
// 隐式导入整个 java.base 模块与 java.lang.IO，无需写 class 声明和 public static
void main() {
    String name = IO.readln("请输入名字: "); // java.lang.IO 为 Java 25 正式新增标准输入输出工具类
    IO.println("Hello, " + name + "!");     // IO 不是 static import，需写 IO.println
}
```

- **JEP 511 模块导入**：写 `import module java.base;` 等价于导入该模块 `exports` 的所有公共包类型（不限于已声明 module-info 的工程，普通 classpath 代码也能用）。若出现同名类冲突（如同时导入 `java.base` 和 `java.desktop` 后的 `List`），**单类型显式 import 优先级高于模块导入**，`import java.util.List;` 即可消歧。
- **JEP 513 灵活构造器主体（Flexible Constructor Bodies）**：允许在 `super(...)` 之前写前置语句块（prologue），做参数校验、甚至给**当前子类自己的字段**赋值（但不能读取实例字段或调用实例方法，也不能在 prologue 里引用 `this` 传给超类构造器）。

```java
public class EBook extends Book {
    private final String format;

    public EBook(String title, int pages, String format) {
        // 1. super(...) 之前先校验，避免父类构造器白跑一半才发现非法参数
        if (pages <= 0) throw new IllegalArgumentException("页数必须为正数");
        // 2. 在 super() 之前初始化子类自己的 final 字段：
        //    这样父类构造器里若调用了被子类重写的 summary() 方法，读到的 format 不再是 null！
        this.format = java.util.Objects.requireNonNull(format).strip().toUpperCase();
        super(title, pages);
    }

    @Override
    public String summary() { return getTitle() + " [" + format + "]"; }

    static class Book {
        private final String title;
        Book(String title, int pages) { this.title = title; }
        public String getTitle() { return title; }
        public String summary() { return title; }
    }
}
```

## Java 25 运行时、内存与启动加速（JEP 519/521/514/515） {#java-25-runtime}

### 紧凑对象头 Compact Object Headers（JEP 519）

64 位 HotSpot 默认对象头为 **12 字节**（8 字节 Mark Word 存哈希码/GC 年龄/锁状态 + 4 字节压缩类指针 Klass Word，若关闭压缩指针则 16 字节）。JEP 519（源自 Project Lilliput）把对象头压缩到 **8 字节（64 位）**，把压缩类指针信息挤入 Mark Word 空闲位（需启用指针压缩，且对象哈希码高位存储有限制优化）。

- 开启参数：`-XX:+UseCompactObjectHeaders`（JDK 24 是实验选项需加 `-XX:+UnlockExperimentalVMOptions`，JDK 25 已是正式产品选项无需解锁，JDK 25 默认关闭，JDK 27 起默认开启）。
- 收益：对大量小对象（如两个 int 的 record：12 字节头 + 8 字节字段 = 20 字节，按 8 字节对齐填充成 **24 字节**；开启紧凑头后 8 字节头 + 8 字节字段 = 16 字节，**无需填充，单对象从 24B 降到 16B，省 33%**！）。SPECjbb2015 测试堆占用降低约 22%、CPU 时间降低约 8%。

### 分代 Shenandoah 与 G1 / ZGC 选型补充

Shenandoah 核心采用**并发压缩（Concurrent Compaction）+ Brooks 指针转发（Forwarding Pointer）**实现低停顿（停顿通常亚毫秒级）。旧版 Shenandoah 只有单一代（整堆收集），分代 Shenandoah（JEP 521）将堆划分为年轻代与老年代，频繁回收朝生夕死的年轻对象，避免老对象反复参与标记与整理，降低 CPU 开销。

| 收集器 | 设计目标与适用堆内存 | Java 25 启用方式与定位 |
| --- | --- | --- |
| G1 | 吞吐与延迟平衡（几十 GB 内堆默认首选） | 默认收集器，`-XX:+UseG1GC` 无需显式指定 |
| Generational ZGC | 超低停顿（<1ms）且高分配速率，数 GB 到数 TB 堆 | `-XX:+UseZGC`（JDK 23 起默认即分代模式） |
| Generational Shenandoah | 超低停顿、并发压缩、大堆场景替代方案 | `-XX:+UseShenandoahGC -XX:ShenandoahGCMode=generational`（需确认 JDK 发行版内置，Oracle 商业 JDK 不包含，Eclipse Temurin / Corretto 部分版本包含） |

### AOT 缓存（JEP 514/515）加速冷启动

Java 启动慢的主要原因之一是类加载、验证、字节码链接和早期解释执行开销。Project Leyden 的 AOT Cache 演进：
- JDK 24 JEP 483 引入 AOT 类加载与链接缓存；JDK 25 JEP 514 把过去「先跑 `-XX:DumpLoadedClassList` → 再 `-XX:SharedArchiveFile`」的两步流程合并为**单命令训练**：`java -XX:AOTCacheOutput=app.aot -jar app.jar`（正常跑一遍业务预热后退出，退出时自动落盘缓存）。
- JEP 515 额外把训练期间收集的**方法执行画像（Method Profile，如分支走向与热点调用计数）**存入 AOT 缓存，生产启动时 JVM 无需重新积累解释执行次数就能更早用 C1/C2 JIT 编译热点方法。
- 使用：`java -XX:AOTCache=app.aot -jar app.jar`。限制：要求训练与生产使用**相同 JDK 版本、CPU 架构、操作系统、一致的 classpath（必须是 jar 文件，非空目录会被拒绝）**。Spring Boot 3.3+/4.x 官方推荐结合 Spring 的 AOT 预热与 CDS/AOT Cache 配合容器镜像加速（对比 GraalVM Native Image：AOT Cache 无需闭世界静态分析、不改动态代理行为，兼容性远高于 Native Image，但加速幅度低于 Native Image 的原生毫秒级启动）。

## Java 25 升级避坑清单（Java 17/21 升 25） {#java-25-migration}

1. **构建工具与插件最低版本**：maven-compiler-plugin ≥ 3.14.x、Gradle ≥ 8.14/9.x、Lombok ≥ 1.18.38/40、JaCoCo ≥ 0.8.13、ByteBuddy / Mockito ≥ 5.17+，否则遇到 class 主版本 69 报 `Unsupported class file major version 69`。
2. **注解处理器不再自动从 classpath 运行（JDK 23+ 行为变化）**：`javac` 默认不再隐式发现 classpath 上的 `META-INF/services` 注解处理器！Lombok、MapStruct 必须显式写进 `<annotationProcessorPaths>` 或编译参数加 `-proc:full`，否则编译报找不到 `log` 变量或 getter。
3. **移除 Security Manager 与安全管理器启动参数**：老鉴权沙箱或老旧中间件设了 `-Djava.security.manager` 会直接启动失败。
4. **sun.misc.Unsafe 与 JNI 警告**：JDK 24/25 对调用 `sun.misc.Unsafe` 内存操作方法打印「terminally deprecated method」终端废弃警告（计划未来移除内存访问方法），对 FFM 外 native 调用默认受限（需 `--enable-native-access=ALL-UNNAMED`）。
5. **预览特性编译隔离**：用 `--enable-preview` 编译的类带有特殊次版本号（major.65535），换小版本或换不带该 flag 的运行时都无法加载，预览 API 严禁用于对外发布的库依赖与生产关键链路。

## Spring Boot 4 / Framework 7 基线与模块化 Starter {#boot4-baseline}

Spring Boot 4.0.0 于 **2025-11-20** GA，底层基于 Spring Framework 7.0、Spring Data 4.0、Spring Security 7.0、Hibernate 7.x（Boot 4.0 对应 Hibernate 7.0/7.1 起，后续补丁升级）、Jackson 3、JUnit 6。

### 核心基线升级对照

| 维度 | Spring Boot 3.5 | Spring Boot 4.0 |
| --- | --- | --- |
| 最低 Java 版本 | Java 17 | **Java 17（保留兼容底线），官方大力推荐并一等支持 Java 25 LTS**（推荐组合即 JDK 25 + Boot 4） |
| 规范基线 | Jakarta EE 10（Servlet 6.0） | **Jakarta EE 11**（Servlet **6.1**、JPA 3.2、Validation 3.1），不再支持任何 `javax.*` 注解（如 `@javax.annotation.PostConstruct` 已彻底不支持，必须 `jakarta.annotation.PostConstruct`） |
| 内嵌 Web 容器 | Tomcat 10.1、Jetty 12.0、Undertow | **Tomcat 11.0、Jetty 12.1**；**Undertow 支持被移除**（因其不支持 Servlet 6.1 基线），若原项目用 Undertow 必须切回 Tomcat 或 Jetty |
| 默认 JSON 库 | Jackson 2.x（`com.fasterxml.jackson`） | **Jackson 3**（`tools.jackson`）为默认；Jackson 2 自动配置保留在废弃模块过渡 |
| 默认测试框架 | JUnit 5.12（`@MockBean` / `@SpyBean` 已废弃） | **JUnit 6**（最低 Java 17，Platform/Jupiter/Vintage 统一版本号为 6.0.0）；`@MockBean` / `@SpyBean` **彻底移除**，统一用 Spring 原生的 `@MockitoBean` / `@MockitoSpyBean` |
| Spring 核心新能力 | 依赖外部 `spring-retry`、Resilience4j | 内置弹性注解 `@Retryable` / `@ConcurrencyLimit`、原生 API 版本控制、HTTP 服务客户端注册中心 |
| 废弃与移除项 | — | 移除经典可执行 jar 内嵌启动脚本（`launch.script`）与 `CLASSIC` 嵌套 jar 加载器（改用新 `tools` 模式）、移除对 Jersey 的老自动配置组合、弃用 `RestTemplate`（文档已弃用，7.1 计划标注 `@Deprecated`，新项目统一用 `RestClient`） |

### 模块化重构与 Starter 重命名（最容易踩坑的升级点）

Boot 3.x 只有一个巨大的 `spring-boot-autoconfigure` jar 装着所有技术的自动配置，导致「只要 classpath 上碰巧引入了 `flyway-core`，就触发 Flyway 自动配置」。Boot 4 将整个代码库模块化：拆成大量细粒度模块 `spring-boot-<technology>` 与配套 starter `spring-boot-starter-<technology>`，**自动配置类跟随对应模块，classpath 只有裸库 jar 不会自动触发配置**。

| 原 Boot 3.5 依赖 / 配置 | Spring Boot 4 新依赖 | 说明 |
| --- | --- | --- |
| `spring-boot-starter-web` | `spring-boot-starter-webmvc` | 旧名在 4.0 保留为废弃别名，4.1 起逐步清理，建议尽早改 |
| `spring-boot-starter-aop` | `spring-boot-starter-aspectj` | 已重命名（旧名在 4.x 不再更新版本管理） |
| `spring-boot-starter-oauth2-client` | `spring-boot-starter-security-oauth2-client` | resource-server 同理改为 `security-oauth2-resource-server` |
| 只引 `flyway-core` / `liquibase-core` | `spring-boot-starter-flyway` / `spring-boot-starter-liquibase` | **只加 flyway-core 不会执行数据库迁移脚本！** 必须换成官方 starter |
| `spring-boot-starter-test` | `spring-boot-starter-webmvc-test`、`-data-jpa-test` 等领域测试 starter | 各领域测试切片移到对应 `-test` 模块；它们内部仍会引入基础测试 starter |
| 想先跑通编译再逐步重构 | `spring-boot-starter-classic` 和 `spring-boot-starter-test-classic` | 过渡桥梁：把 Boot 3 风格的传统全量模块都拉回来，修复代码后再替换成精简 starter |

配套迁移工具：
- 在 pom 临时加 `<dependency><groupId>org.springframework.boot</groupId><artifactId>spring-boot-properties-migrator</artifactId><scope>runtime</scope></dependency>`，启动时打印并临时映射被改名或移除的配置项（例如部分 `spring.jackson.*` 与 `management.*` 属性移动），升级完成后务必移除。
- 官方 OpenRewrite recipe（`org.openrewrite.recipe:rewrite-spring` 中的 `UpgradeSpringBoot_4_0`）可自动改写包名、starter 和属性键。

## Jackson 3、JSpecify 与 API Versioning 实战 {#boot4-json-null-version}

### Jackson 3 包名与行为变化

Jackson 3 最大的破坏性变更：**groupId 与核心 Java 包名从 `com.fasterxml.jackson` 改为 `tools.jackson`**（`jackson-databind`、`jackson-core` 等核心包均变为 `tools.jackson`）。**唯一例外是注解模块 `jackson-annotations` 仍留在 `com.fasterxml.jackson.annotation`**（`@JsonProperty`、`@JsonIgnore`、`@JsonFormat` 等无需改 import，实现新旧桥接兼容）。

其他关键变化：
- 默认构建器类型：`ObjectMapper` 演变为 `tools.jackson.databind.json.JsonMapper`（Spring Boot 4 默认注入 `JsonMapper` Bean，自定义 Bean 覆盖时也返回 `JsonMapper`，写自定义器用 `JsonMapperBuilderCustomizer` 替代 `Jackson2ObjectMapperBuilderCustomizer`）。注意若项目已有代码以 `ObjectMapper` 类型注入字段，Jackson 3 的 `JsonMapper` 继承自 `ObjectMapper` 基类但自动配置按类型匹配行为有调整，优先改为注入 `JsonMapper`。
- 异常去受检化：`JsonProcessingException`（继承 IOException 的受检异常）被改为继承 `RuntimeException` 的 `JacksonException`（核心子类为 `StreamReadException` / `DatabindException`）。调用 `readValue()` / `writeValueAsString()` **不再强制写 try-catch**！
- `java.time` 支持内建：`jackson-datatype-jsr310` 不再需要单独手动注册模块，日期时间直接内置支持；JSON 属性命名策略等配置属性前缀调整（如部分 read/write feature 在 4.0 移到 `spring.jackson.json.read.*` / `spring.jackson.json.write.*`，4.1 又统一回跨格式的 `spring.jackson.read.*` / `spring.jackson.write.*`）。
- 过渡期配置：`spring.jackson.use-jackson2-defaults=true` 让 Jackson 3 采用与 Boot 3.5 相同的默认序列化设置（如默认是否写 ISO 日期而非时间戳的差异），便于先切包再对齐行为。

### JSpecify 空安全注解（替代 Spring 旧注解）

Spring Framework 7 与 Boot 4 全家族（Spring Data 4、Security 7、Kafka 4、Micrometer 1.16 等）已完成 API 的 **JSpecify** 标注，旧的 `org.springframework.lang.Nullable` / `@NonNullApi` 已废弃（`jspecify` 包已随 `spring-core` 自动传递到 classpath）。

JSpecify 是基于 Java 类型注解（`TYPE_USE`）的开放规范，本身只做标记，需要工具消费：
1. **IDE 消费**：IntelliJ IDEA 2025.3+ 原生支持 JSpecify（甚至优先于 JetBrains 自带注解），Kotlin 2 自动把 `@Nullable` 映射为 Kotlin 可空类型 `T?`，消除平台类型歧义。
2. **业务代码最佳实践**：在包的 `package-info.java` 上标 `@NullMarked`，约定该包下所有参数与返回值默认非空，个别可为 null 的位置显式标 `@Nullable`（支持泛型位置如 `List<@Nullable String>`）。
3. **编译期强校验 NullAway**：引入 Uber 的 NullAway（跑在 Error Prone `javac` 插件上）后，把 `item`（`@Nullable`）直接解引用写 `item.getName()` 会在**编译阶段直接报错**而不是线上 NPE。注意 NullAway JSpecify 模式依赖新版 javac 的 `-XDaddTypeAnnotationsToSymbol=true`（Java 25 原生良好支持，JDK 21 需 21.0.8+ 非 Oracle 发行版并加该参数）。

```java
// package-info.java
@NullMarked
package com.example.order;

// OrderService.java
public interface OrderService {
    // 默认非空：返回 null 会被 NullAway 判错
    Order getRequired(long id);
    // 明确可空：调用方不判空直接调用方法会被 IDE/NullAway 拦截
    @Nullable Order findById(long id);
}
```

### API Versioning 原生 API 版本控制（Framework 7）

过去做接口版本控制要手写 `headers = "X-Version=1"` 或路径 `/v1/users`，且无法处理「新版本默认兼容老版本未变接口」「旧版本下线 Sunset 响应头」。Framework 7 在 MVC 和 WebFlux 同时引入 `ApiVersionStrategy` 与 `version` 属性：

服务端配置（Spring Boot 4 属性）：

```yaml
# 方式一：从请求头读取版本（推荐内部/开放 API）
spring:
  mvc:
    apiversion:
      use:
        header: API-Version   # 也可配置 use.query-parameter: v 或 use.media-type-parameter.version
      default: "1.0"          # 请求未携带版本时使用的默认版本（老客户端无感兼容）
      supported: "1.0,1.1,2.0" # 声明支持的版本集合，用于提前拒绝非法版本
```

若把版本放在 URL 路径（如 `/api/v1.0/users`），配置 `spring.mvc.apiversion.use.path-segment=1`（指定段索引）或将版本声明为 URI 模板变量 `/{version}/users`，框架通过 `ApiVersionParser`（默认 `SemanticApiVersionParser`，按 `主版本.次版本.修订号` 语义化版本比较，省略部分补 0）解析。

Controller 映射规则：
- `@GetMapping(path = "/users", version = "1.0")` 精确匹配 `1.0`。
- **基线版本（Baseline Version）`"1.0+"`**：表示「支持 `1.0` 以及所有高于 `1.0` 的版本」。例如支持版本为 `1.0`、`1.1`，某接口在 `1.0` 和 `1.1` 中都没变，只需声明一次 `version = "1.0+"`；若 `1.1` 改了某接口响应结构，则为该接口新增一个 `version = "1.1"` 的方法，精确版本优先于基线版本匹配。
- 请求携带了不在支持列表中的版本（如 `3.0`）抛出 `InvalidApiVersionException`，由框架转换为 `400 Bad Request`。
- 支持配置废弃策略自动按 **RFC 9745 / RFC 8594** 返回 `Deprecation`、`Sunset`（弃用日期）和 `Link`（迁移文档链接）响应头。

客户端侧（`RestClient` 或 `WebClient`）通过 `ApiVersionInserter` 统一注入版本头：

```java
RestClient client = RestClient.builder()
        .baseUrl("https://api.example.com")
        .apiVersionInserter(ApiVersionInserter.useHeader("API-Version"))
        .build();

// 发起请求时链式指定 .apiVersion(...)（Spring Framework 7 支持）
// 在 Spring Boot 4 配置文件中也可全局配置：
// spring.http.client.restclient.apiversion.insert.header=API-Version
```

## 内置弹性组件、HTTP 服务客户端与 BeanRegistrar {#boot4-resilience-http}

### `@Retryable` 与 `@ConcurrencyLimit`（无需 spring-retry / Resilience4j）

Spring Framework 7 将原 Spring Retry 项目的核心能力合并进 `spring-core` / `spring-context`，包名为 `org.springframework.core.retry` 和 `org.springframework.resilience.annotation`。**开启方式**：在配置类加 `@EnableResilientMethods`（或手动声明 `RetryAnnotationBeanPostProcessor` Bean）。注意：**Boot 4 不再在依赖管理中管理旧 `spring-retry` 版本号**，老项目继续引 `spring-retry` 会报缺版本号，建议迁移到内置注解。

`@Retryable` 关键语义（官方源码文档核实）：
- **总调用次数 = `1`（首次调用）+ `maxRetries`（最大重试次数）**。默认 `maxRetries = 3`（即最多执行 4 次），默认 `delay = 1000ms`，默认对**任何异常**都重试！
- 常用属性：`includes`（哪些异常重试，支持嵌套 cause 链匹配）、`excludes`（排除异常）、`predicate`（自定义 `MethodRetryPredicate` 精细判断）、`delay`、`jitter`（随机抖动毫秒，防多实例同时重试惊群）、`multiplier`（退避乘数，如 2 实现指数退避）、`maxDelay`（最大退避间隔封顶）。
- **耗尽重试后的异常**：把目标方法最后一次抛出的原始异常原样抛给调用方（不会像 `RetryTemplate.execute` 那样包成受检 `RetryException`，只有 `RetryTemplate.execute` 才包 `RetryException` 并暴露全部历史异常列表 `getExceptions()`）。
- **响应式支持**：如果方法返回 `Mono` / `Flux`，注解处理器会直接把 Reactor 的 `retryWhen` 装饰到响应式管道上，而不是在订阅外层阻塞循环。
- **事件与编程式重试**：每次目标调用抛异常时发布 Spring 应用事件 `MethodRetryEvent`（可监听做监控打点）；编程式重试使用 `new RetryTemplate(RetryPolicy.withMaxRetries(4)).invoke(() -> ...)`（`invoke` 抛出最后一个原始异常，`execute` 抛出汇总型 `RetryException`）。

**AOP 通知顺序（面试/实战大坑）**：
1. 与 `@Transactional` 组合：固定顺序为 **`Retry`（外层） → `Transaction`（内层） → 目标方法**。每次重试都开启一个全新事务，前一次失败的事务已回滚干净。强烈建议重试范围只包含 `includes = TransientDataAccessException.class` 等明确的瞬时数据访问异常，**排除 `TransactionSystemException`**——因为数据库其实已经提交成功、只是 commit 响应网络超时丢失时，盲目重试会导致业务重复执行！
2. 与 `@Cacheable` 组合：`Retry`（外层）→ `Cache`（内层）：每次重试先查缓存。
3. 与 `@Async` 组合：`Async`（外层）→ `Retry`（内层）：先提交到异步线程池，所有重试（含 sleep 等待）都在异步线程中执行，不阻塞调用方线程。

`@ConcurrencyLimit`：基于经典 `ConcurrencyThrottleInterceptor` 实现的并发闸门注解（例如 `@ConcurrencyLimit(10)` 限制同一时刻最多 10 个线程进入该方法，其余阻塞等待）。在虚拟线程无限并发场景下保护下游数据库或外部接口不被打垮；设 `@ConcurrencyLimit(1)` 等价于对 Bean 方法加同实例串行锁。

```java
@Configuration
@EnableResilientMethods // 启用内置弹性注解处理
public class ResilienceConfig {
}

@Service
public class RemoteNotifyService {
    // 最多调用 1+4=5 次；仅超时或 5xx 重试，4xx 业务参数错误绝不重试
    @Retryable(includes = {java.io.IOException.class, HttpServerErrorException.class},
               maxRetries = 4, delay = 100, jitter = 30, multiplier = 2, maxDelay = 1000)
    @ConcurrencyLimit(20) // 限制该方法最多 20 个并发线程同时调用下游，防雪崩
    public void pushMessage(String channel, String body) {
        // 调用远程推送接口（要求下游接口具备幂等能力！重试安全的前提是接口幂等）
        restClient.post().uri("/push/{channel}", channel)
                  .body(body).retrieve().toBodilessEntity();
    }
}
```

### HTTP Service Clients：`@HttpExchange` + `@ImportHttpServices`（替代 OpenFeign 的新趋势）

`@HttpExchange` 声明式 HTTP 接口自 Framework 6 已存在，但以前每写一个客户端接口都要手动写 `@Bean` 创建 `HttpServiceProxyFactory` 来生成代理。Framework 7 引入 HTTP Service Registry 与 `@ImportHttpServices` 注解，把接口按「组（group）」注册成 Spring Bean，同组共享同一个 `RestClient`（默认）或 `WebClient` 实例。

```java
import org.springframework.web.service.annotation.GetExchange;
import org.springframework.web.service.annotation.HttpExchange;

@HttpExchange("/api/inventory")
public interface InventoryClient {
    // 原生支持 API 版本属性 version
    @GetExchange(url = "/stock/{sku}", version = "1.0")
    StockView getStock(@PathVariable("sku") String sku);
}
```

```java
import org.springframework.web.service.registry.ImportHttpServices;

@Configuration
@ImportHttpServices(group = "inventory", basePackages = "com.example.client.inventory")
// 也可以多组分别配置：@ImportHttpServices(group = "order", types = {OrderClient.class})
public class HttpClientsConfig {
}
```

在 Boot 4 配置文件按组配参数（`spring.http.serviceclient.<group>.*`）：

```yaml
spring:
  http:
    serviceclient:
      inventory:
        base-url: http://inventory-service:8080
        connect-timeout: 1s
        read-timeout: 2s
      github:
        base-url: https://api.github.com
```

底层代理在 Bean 定义阶段（`ImportBeanDefinitionRegistrar`）就注册完成，自动应用 Boot 的 `RestClient.Builder` 自动配置（链路追踪拦截器、度量拦截器、自定义消息转换器）。Spring Cloud 2025.1+ 进一步为 HTTP 接口组提供透明的负载均衡与断路器集成。与 OpenFeign 对比：Spring 官方原生维护、零额外抽象层、与 `RestClient` 拦截器生态完全统一；Spring Cloud OpenFeign 在存量大型 Spring Cloud Netflix/Alibaba 项目中仍有大量使用惯性，新项目更推荐 `@HttpExchange` 原生方案。

### 其他 Framework 7 新特性速览

- `BeanRegistrar` 契约：编程式批量注册 Bean 的新接口（实现 `void register(BeanRegistry registry, Environment env)`，在 `ApplicationContext` 刷新早期通过 `@Import(MyRegistrar.class)` 引入），相比传统 `BeanDefinitionRegistryPostProcessor` 写法更简洁安全。
- `JmsClient`：流畅链式 API 的 JMS 客户端（风格与 `RestClient` 一致，逐步替代繁琐回调的 `JmsTemplate`）。
- 新增 `RestTestClient`：融合 `MockMvc`（不启动真实服务器、直接测 DispatcherServlet 链）与 `WebTestClient`（流式断言、支持真实 HTTP 连接）优点的全新测试客户端，搭配 `MockMvcTester`（AssertJ 风格断言 `assertThat(mvc.get().uri(...)).hasStatusOk()`）。

## Spring Boot 4 测试与完整迁移清单 {#boot4-testing-migration}

### Spring Boot 4 测试关键破坏性变化

1. `@MockBean` / `@SpyBean` 已移除 → 换成 `org.springframework.test.context.bean.override.mockito.MockitoBean` 和 `@MockitoSpyBean`（注意这两个注解不能直接写在自定义 `@Configuration` 测试配置类的方法上，只能标在测试类字段上）。
2. 测试切片注解包名迁移：如 `@WebMvcTest` 移到 `org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest`，需搭配 `spring-boot-starter-webmvc-test`。
3. `@SpringBootTest` **默认不再自动装配 `MockMvc` 或 `TestRestTemplate`**！必须显式加 `@AutoConfigureMockMvc` 或 `@AutoConfigureTestRestTemplate`；用新的 `RestTestClient` 则加 `@AutoConfigureRestTestClient`。健康探针 `liveness` / `readiness` 分组在 Boot 4 默认开启（`management.endpoint.health.probes.enabled`）。

```java
@WebMvcTest(InventoryController.class)
class InventoryControllerTest {
    @Autowired
    MockMvcTester mvc; // Boot 4 推荐的 AssertJ 风格断言客户端，免启动 Servlet 容器

    @MockitoBean // 替代已移除的 @MockBean
    InventoryClient inventoryClient;

    @Test
    void shouldReturnStockForV1() {
        org.mockito.BDDMockito.given(inventoryClient.getStock("SKU-1"))
                .willReturn(new InventoryController.StockView("SKU-1", 99));

        org.assertj.core.api.Assertions.assertThat(
            mvc.get().uri("/api/stock/SKU-1").header("API-Version", "1.0")
        ).hasStatusOk()
         .bodyJson().extractingPath("$.count").isEqualTo(99);
    }
}
```

### Spring Boot 3.5 → 4.x 有序迁移步骤

1. **前置条件**：确认当前 Boot 版本已升到最新的 **3.5.x**（OSS 支持已于 2026-06-30 结束，先消除 3.5 所有废弃 API 警告），第三方依赖（如 MyBatis、Druid、Spring Cloud）确认有支持 Jakarta EE 11 / Framework 7 / Jackson 3 的版本（Spring Cloud 需切到支持 Boot 4 的版本如 2025.1.x；Spring Cloud Alibaba 传统 2023.x/2025.0.x 分支绑定的是 Spring Boot 3.2 / 3.5，升级 Boot 4 前务必核实 SCA 是否有对应 Spring Cloud 2025.1 的兼容分支，切勿硬混版本！）。
2. **JDK 与构建工具**：可保持 Java 17 底线先编译通过（推荐切到 Java 25 LTS 获取完整新特性与工具链支持）；maven-compiler-plugin 显式配置 `annotationProcessorPaths`。
3. **加桥接依赖先跑起来**：临时加 `spring-boot-starter-classic`、`spring-boot-starter-test-classic` 与 `spring-boot-properties-migrator`（runtime），替换 Undertow 为 Tomcat 或 Jetty。
4. **批量修代码**：`javax.*` 改 `jakarta.*`；`@MockBean` 改 `@MockitoBean`；`@AutoConfigureMockMvc` 显式补齐；Jackson 核心类 import 从 `com.fasterxml.jackson.databind/core` 改为 `tools.jackson.databind/core`（或先保留 `spring-boot-jackson2` 过渡模块，标记为废弃终将移除）；移除 `spring-retry` 或补显式版本并迁移到 `@EnableResilientMethods` 内置注解。
5. **替换精细 Starter**：把 classic starter 拆回 `spring-boot-starter-webmvc`、`spring-boot-starter-flyway`、领域 `-test` starter，删除迁移桥与 properties-migrator，跑全量集成测试与契约测试。
