---
title: Java 核心：集合、泛型、IO 与反射
updated: '2026-12-29'
description: 面向有工作经验开发者的 Java 语言核心原理复盘：集合源码、HashMap 扩容、ConcurrentHashMap、泛型擦除、IO/NIO 与现代 Java 特性。
---

# Java 核心：集合、泛型、IO 与反射

> **给自学者的一段导读**：这篇笔记面向已经掌握 Java 基础语法的读者，侧重于集合源码、泛型擦除、并发容器与 IO/NIO 的底层原理剖析。如果你刚刚接触 Java、连变量循环或类与对象都还不熟悉，**建议先回到 [Java 后端自学文档树](/java/) 从 [第 1 课：环境搭建与第一个 Java 程序](/java/start-env-syntax) 按顺序学起**，读完零基础三课（[环境搭建与语法](/java/start-env-syntax) → [流程控制与方法](/java/start-control-oop) → [面向对象与集合异常](/java/start-class-exception)）后再回到这里，理解源码机制会轻松很多。

## 语法与面向对象 {#语法与面向对象}

日常业务代码大家都会写，面试真正考察的是**边界与设计语义**：

1. **`==` 与 `equals`**：`==` 比较基本类型的值或引用类型的地址；`equals` 默认继承自 `Object` 也是比较地址，只有重写了 `equals`（如 `String`、`Integer`、`LocalDate`）才比较内容。
2. **`hashCode` 与 `equals` 契约**：相等对象必须有相同的 `hashCode`；否则放进 HashMap/HashSet 后无法正确命中。重写 `equals` 而不重写 `hashCode` 是典型面试陷阱。
3. **`String`、`StringBuilder`、`StringBuffer`**：`String` 底层为不可变的 `final byte[] value`（Java 9+，之前是 `char[]`，改用 byte 数组配合 coder 压缩 Latin-1 内存）；字符串常量池减少重复对象；`StringBuilder` 非线程安全但快，单线程拼接首选；`StringBuffer` 方法加 `synchronized`，日常已很少用。
4. **重载（Overload）与重写（Override）**：重载看编译期参数列表；重写看运行期动态分派（多态），不能降低访问权限、不能扩大抛出的受检异常范围。`private` 方法和静态方法（`static` 隐藏而非重写）不参与多态。
5. **值传递**：Java **只有值传递**。方法参数传递的是引用值的副本——在方法内修改对象字段会影响外部对象，但让形参指向新对象（`reassign = new X()`）不会影响外部引用。

## 异常泛型与反射 {#异常泛型与反射}

### 异常处理体系

- `Throwable` 分为 `Error`（OOM、StackOverflowError，程序通常无法恢复）和 `Exception`。
- `Exception` 分为受检异常（编译期强制处理，如 `IOException`、`SQLException`）与运行时异常（非受检，如 `NullPointerException`、`IllegalArgumentException`）。
- **资源关闭首选 `try-with-resources`**：实现 `AutoCloseable` 的流/连接会自动关闭，且若 `try` 块和 `close()` 同时抛异常，关闭时的异常会被压制（suppressed），避免覆盖主异常。

### 泛型、擦除与 PECS 原则

Java 泛型是**编译期类型检查工具**，JVM 运行期基本不知道泛型参数具体类型（大部分被擦除为 `Object` 或上界类型），编译器会在边界处自动插入强转并生成**桥接方法（Bridge Method）**保证多态。

由此推出三条铁律：
- 不能 `new T()`，不能 `new T[10]`（运行期数组必须知道确切组件类型），不能对基本类型使用泛型（自动装箱为包装类）。
- `List<String>` 和 `List<Integer>` 的 `getClass()` 相同。
- 反射获取 `Field.getGenericType()` 在字段声明为泛型字段（如 `List<String> list`）时可拿到 `ParameterizedType` 真实参数，因为类文件常量池保留了 `Signature` 属性。

**PECS（Producer Extends, Consumer Super）**：
- `List<? extends Number>`：只能安全地**取**出（至少当 Number 用），不能往里 `add`（除了 `null`），适合作为**生产者**（如 `Collections.max` 遍历源）。
- `List<? super Integer>`：能安全地**写入** `Integer` 及其子类，但取出来只能当 `Object`，适合作为**消费者**（如 `Collections.copy` 的目标容器）。
- 注意无界 `List<?>` 既能装入对象又不能取出具体类型时，通常是你压根不该修改该列表。

### 反射与动态代理（Spring AOP 的地基）

反射入口：`Class.forName("全限定类名")`（会触发类初始化）与 `Xxx.class`（不触发初始化）。性能开销主要来自访问检查与方法/字段解析，可通过缓存 `Method` 句柄或 JDK `MethodHandles` 缓解。

- **JDK 动态代理**：基于接口，利用 `Proxy.newProxyInstance` 在运行期生成实现相同接口的代理类，核心回调在 `InvocationHandler.invoke`。
- **CGLIB 代理**：基于继承目标类生成子类（ASM 字节码生成），因此目标类或目标方法若为 `final` 则无法代理。Spring Boot 2.x 起 AOP 默认使用 CGLIB（`proxyTargetClass=true`），所以即使没有接口也能代理。
- 深入阅读：[JDK 动态代理与 CGLIB/ByteBuddy 底层对比](/java/juc-jvm-internals#dynamic-proxy)、[字节码指令与 invokedynamic 原理](/java/juc-jvm-internals#method-invocation)。

## 集合框架 {#集合框架}

List 家族的核心差异：

| 实现类 | 底层结构 | 随机访问 | 尾部插入/扩容 | 中间插入删除 | 线程安全 |
| --- | --- | --- | --- | --- | --- |
| `ArrayList` | 动态 `Object[]` 数组 | `O(1)`（按下标） | 平均 `O(1)`，扩容时拷贝 `O(n)` | 需移动元素 `O(n)` | 否（非同步） |
| `LinkedList` | 双向链表 | `O(n)`（两端近则 `O(1)`） | `O(1)` | 找到节点后 `O(1)` | 否 |
| `CopyOnWriteArrayList` | 写时复制 `volatile Object[]` | `O(1)` | 每次写都复制数组 `O(n)` | 复制数组 | **是**（适合读多写极少的监听器/白名单场景） |

**ArrayList 扩容细节**：无参构造默认是**空数组 `DEFAULTCAPACITY_EMPTY_ELEMENTDATA`**，第一次 `add` 时才扩容到 **10**（懒加载节省内存）；后续扩容按 `oldCapacity + (oldCapacity >> 1)` 即 **1.5 倍**增长，并使用 `Arrays.copyOf` 迁移。`ensureCapacity` 只是预设容量减少扩容次数。

**fail-fast 机制**：`ArrayList` 维护 `modCount`（结构修改次数），迭代器的 `expectedModCount` 若发现不相等立即抛 `ConcurrentModificationException`。注意：多线程下它**不能保证一定抛异常**（只是尽力诊断，不可作为线程安全依赖），单线程用 `for-each` 循环里直接 `list.remove(obj)` 也会触发；正确做法是 `Iterator.remove()` 或 Java 8+ 的 `list.removeIf(...)`。

## HashMap 核心源码与扩容机制 {#hashmap}

HashMap 是 Java 面试出现频率最高的问题，建议能手画这张结构并讲出完整 `put` 流程。

### 底层结构与关键参数

- JDK 8+ 结构：**哈希桶数组 `Node<K,V>[] table` + 链表 + 红黑树**。
- 默认初始容量 **16**，默认负载因子 **0.75**，阈值 `threshold = capacity * loadFactor = 12`。
- **为什么是 2 的幂？** 因为哈希取桶位置用 `(n - 1) & hash` 代替 `hash % n`：当 `n` 为 2 的幂时，`n - 1` 二进制低位全 1，位运算既快又分布均匀；扩容时 `oldCap` 翻倍成 `2n`，元素新下标只有两种可能：`原下标` 或 `原下标 + oldCap`（只看原 hash 多出来的那一位 `oldCap` 是 0 还是 1），无需重新计算哈希。
- **负载因子为什么是 0.75？** 时间（碰撞概率低）与空间（数组不太稀疏）的泊松分布折中。当负载因子 0.75、链表长度达到 8 时，同一桶出现第 8 个节点的概率按泊松分布算不到千万分之一，所以树化是极端哈希冲突兜底，不是常态。

### 链表什么时候转红黑树 / 退化？

- **树化条件**：桶内链表长度 **≥ 8**（源码判断是插入新节点后 `binCount >= 7`）**且** 数组容量 **≥ 64（`MIN_TREEIFY_CAPACITY`）**。如果容量小于 64，优先**扩容（resize）**来稀释哈希冲突，而不是树化。
- **退化条件**：红黑树节点数收缩到 **≤ 6**（`UNTREEIFY_THRESHOLD`）时转回链表。中间留 6～8 的缓冲区是为了防止在阈值附近频繁插入删除导致链表/树反复转换（抖动）。

### `put(K key, V value)` 全流程

1. 若 `table` 为空或长度为 0，先扩容初始化（首次容量 16）。
2. 计算扰动哈希 `(h = key.hashCode()) ^ (h >>> 16)`（让高 16 位也参与低位运算，减少高位碰撞），通过 `(n - 1) & hash` 定位桶 `i`。
3. 若 `table[i] == null`，直接放入新 `Node`。
4. 若桶不为空：先看首节点 key 是否相同（`==` 或 `equals`）——相同则记录；若是树节点走红黑树插入；否则遍历链表，找到相同 key 则标记覆盖（value 替换，key 不变），遍历到末尾长度仍未树化则尾插（JDK8 改为了**尾插法**，避免 JDK7 头插法在并发扩容下形成环形链表导致死循环）。
5. 若发生替换（`oldValue != null`）直接返回旧值，**不增加 size**；只有新增节点后才 `++size` 并判断是否 `size > threshold`，超过则扩容至 `2n`。

::: warning 经典追问
`hashCode()` 为什么扰动一次就够？两次哈希结合的好处是在容量较小（低位桶少）时利用高位信息打散低位规律。另外 `HashMap` **线程不安全**：多线程同时 put 会丢数据、size 累加不准确，并发场景请用 `ConcurrentHashMap` 而不是 `Collections.synchronizedMap` 的高锁竞争方案。
:::

## ConcurrentHashMap 与 Set / 并发容器 {#concurrentmap}

### ConcurrentHashMap（JDK 7 vs JDK 8）

| 维度 | JDK 7 | JDK 8+ |
| --- | --- | --- |
| 并发控制结构 | **Segment 分段锁**（默认 16 段，继承 ReentrantLock） | **CAS + synchronized** 控制到单个桶首节点 |
| 锁粒度 | 段锁（一个 Segment 对应一条数组子链，并发度上限为 Segment 数） | 桶级锁，并发度 = 桶数组长度，锁冲突更少 |
| 扩容机制 | 段内扩容 | 支持**多线程协同扩容**（`transfer` 把桶标记为 `ForwardingNode` 迁移中） |
| 读操作 | 不加锁（Segment 内用 volatile） | **完全无锁**，靠 `volatile` 保证 table 与 Node.val/next 的可见性 |

- 为什么不用 `HashTable`？`HashTable` 全表一把 `synchronized` 大锁，`get`/`put` 互斥，并发性能极差；`ConcurrentHashMap` 读不加锁。
- **弱一致性迭代器**：迭代器不会抛 `ConcurrentModificationException`，遍历时反映的是创建迭代器之后某时刻看到的数据状态，适合并发读写。
- `size()` 不精确（边遍历边有线程修改），需要精确计数可用 `mappingCount()` 的近似值或加全局控制；统计用 `LongAdder` 思想维护的 `CounterCell[]` 分散热点（分段计数再求和，避免单变量 CAS 自旋）。

### Set 的本质与 TreeMap

- `HashSet` 就是包装了一个 value 为固定 `PRESENT` 对象的 `HashMap`，去重完全依赖 `hashCode` + `equals`。
- `LinkedHashMap` 在 HashMap 基础上维护一条双向链表保持插入序（或访问序 `accessOrder=true`），可轻松实现简易 LRU（重写 `removeEldestEntry`）。
- `TreeMap` 基于红黑树，元素需实现 `Comparable` 或构造时传 `Comparator`，保证有序，插入删除 `O(log n)`；`ConcurrentSkipListMap` 是其并发替代（跳表实现）。

## 现代 Java：Lambda、Stream 与 Optional {#现代-java}

- **Lambda 与函数式接口**：Lambda 在底层通过 `invokedynamic` 指令动态生成调用点（而非每次都反射生成匿名内部类），有状态 lambda 捕获非 `final` 局部变量会编译报错（effectively final 语义）。
- **Stream 惰性求值**：`filter`/`map` 等中间操作不立即执行，遇到 `collect`/`count`/`forEach` 终端操作才触发流水执行。并行流 `parallelStream()` 底层共用 ForkJoinPool 公共线程池，在 IO 密集或递归过深场景容易引发线程饥饿，业务接口慎用。
- **Optional**：用于显式表达「返回值可能为空」，避免在方法签名上用注释假装约定；推荐 `map` / `orElseGet` 链式处理。注意 `orElse(x)` 的参数会**无条件执行**，若构造 x 很昂贵应改用 `orElseGet(() -> x)`。

## IO / NIO 模型 {#io-nio}

- **BIO（阻塞 IO）**：一个连接一个线程（或线程池），线程在 `read()` 上没有数据时会阻塞挂起。连接数上万时线程上下文切换与内存开销巨大（C10K 问题）。
- **NIO（非阻塞 / IO 多路复用）**：三大核心组件 **Buffer（缓冲区）**、**Channel（通道）**、**Selector（多路复用选择器）**。一个线程可通过 `Selector.select()` 监听多个 Channel 的就绪事件（读/写/连接），只有有事件时才处理，极大减少阻塞线程数。
- **Linux 底层多路复用演进**：`select`（fd 集合有 1024 限制，每次全量拷贝并轮询 `O(n)`）→ `poll`（去掉数量上限但仍轮询）→ **epoll**（红黑树维护 fd，事件就绪回调放入就绪链表，`epoll_wait` 只返回活跃 fd，复杂度近似 `O(1)`）。Redis、Netty 的高性能都建立在 epoll 多路复用上。
- **BIO 装饰器模式**：`BufferedInputStream` 装饰 `FileInputStream` 加一层 8KB 内存缓冲区，减少频繁的系统调用（用户态 ↔ 内核态切换），这正是「**设计模式源于 JDK 源码**」的经典例子。
- 深入阅读：[从 NIO 到 Netty：EventLoop 与 ByteBuf 网络编程](/java/netty-jpa#netty-architecture)、[select/poll/epoll 与零拷贝底层机制](/cs-basics/os-linux-deep#io-syscall-epoll)。

## 常见设计模式（结合 JDK 与 Spring） {#设计模式}

| 模式 | 核心思想 | 在 JDK / Spring 中的真实体现 |
| --- | --- | --- |
| **单例** | 保证全局唯一实例 | `Runtime.getRuntime()`；Spring 容器默认 Bean 作用域 singleton（注意是容器内唯一，非严格类加载器全局唯一） |
| **工厂方法 / 抽象工厂** | 将对象创建与使用解耦 | `BeanFactory#getBean`、`Calendar.getInstance`；复杂对象装配交给 Spring 容器工厂 |
| **动态代理（代理模式）** | 不修改原对象，在调用前后织入增强逻辑 | Spring AOP 事务/权限/日志切面、`Proxy.newProxyInstance` |
| **模板方法** | 父类定义流程骨架，子类实现可变步骤 | `JdbcTemplate` 的 `execute` 回调流程；`AbstractList` 部分模板结构 |
| **策略模式** | 一族算法可互换，消除 `if-else` | Spring `ResourceLoader` 不同资源加载策略；Spring Security 认证策略；Comparator 排序策略 |
| **责任链模式** | 请求沿处理者链条传递，每个节点决定是否处理或放行 | `Servlet FilterChain`、Spring Security 的过滤器链、`HandlerInterceptor` 拦截器链 |
| **观察者模式** | 状态变化自动通知订阅者 | Spring `ApplicationEventPublisher` 发布事件 + `@EventListener` 监听（解耦事务内异步副作用，如发消息/发短信） |

学习模式不要背 23 个定义，面试时挑 3～4 个能在自己项目或 Spring 源码里指出具体类的模式讲透最有说服力。
