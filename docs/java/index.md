---
title: Java 后端自学文档树
updated: '2026-12-30'
description: 从零基础环境搭建与语法入门，到 Java 核心、JVM 并发、Spring/MySQL/Redis 与微服务云原生的阶段化自学文档目录树。
---

# Java 后端自学文档树

写给正在自学 Java 的你：这页是一座**按学习顺序排好的文档树**，不是题库导航。如果你是从零开始，请从「阶段 0」的第 1 课按顺序往下读，**每读到一段代码都在自己电脑上敲一遍、跑一遍、改一改参数看输出怎么变**——只靠眼睛看是学不会编程的，一定要配合动手。如果你已经写过一些代码，可以直接跳过入门课，按阶段表格里的「建议前置」找到你需要的章节补漏。阅读完全在网页中进行，手机上用 H5 浏览器也能随时翻阅知识点，遇到不懂的术语就回到前一阶段对应的章节查看。

## 文档树总览 {#doc-tree}

下面是整棵学习树的枝干脉络，点击任意节点即可直达对应正文或小节：

- **阶段 0：零基础起步语法（系统自学正文的起点）**
  - [第 1 课：环境搭建与第一个 Java 程序](/java/start-env-syntax)（JDK 安装配置、HelloWorld、8 种基本类型、运算符与包）
    - 延伸阅读：[包 package 与 import](/java/start-env-syntax#package-import)、[运算符与常见计算坑](/java/start-env-syntax#operators)
  - [第 2 课：流程控制、字符串、数组与方法](/java/start-control-oop)（if/switch/循环、数组、方法重载与值传递、String、Scanner）
    - 延伸阅读：[值传递：改字段 vs 重新赋值](/java/start-control-oop#methods)、[String 不可变性与常量池](/java/start-control-oop#string)
  - [第 3 课：面向对象、集合入门与异常](/java/start-class-exception)（类/继承/多态/接口/record、List/Set/Map 与泛型、异常与控制台小项目）
    - 延伸阅读：[static 与内存语义](/java/start-class-exception#static)、[集合框架与泛型入门](/java/start-class-exception#collections-generics)
- **阶段 1：语言进阶、集合源码、JVM 与并发**
  - [Java 核心：集合、泛型、IO 与反射](/java/core)
    - [HashMap 源码与扩容](/java/core#hashmap)、[ConcurrentHashMap 并发容器](/java/core#concurrentmap)、[IO 与 NIO](/java/core#io-nio)
  - [JVM 原理与并发编程](/java/jvm-concurrency)
    - [JVM 内存与 GC](/java/jvm-concurrency#jvm)、[类加载](/java/jvm-concurrency#classload)、[JMM 内存模型](/java/jvm-concurrency#jmm)、[锁与 AQS](/java/jvm-concurrency#lock)、[线程池](/java/jvm-concurrency#pool)、[虚拟线程与现代并发](/java/jvm-concurrency#modern-concurrency)
  - [JUC 进阶、JVM 字节码与动态代理](/java/juc-jvm-internals)
    - [原子类与 LongAdder](/java/juc-jvm-internals#atomic-classes)、[JUC 锁进阶](/java/juc-jvm-internals#juc-locks)、[ThreadLocal 内存泄漏](/java/juc-jvm-internals#threadlocal)、[字节码与 javap](/java/juc-jvm-internals#class-file-bytecode)、[动态代理对比](/java/juc-jvm-internals#dynamic-proxy)
- **阶段 2：Spring 生态、数据库 MySQL 与缓存 Redis**
  - 工程与 Spring 基础：[Maven 依赖管理](/java/spring-data#maven) → [Spring IoC/AOP](/java/spring-data#spring) → [Bean 生命周期与循环依赖](/java/spring-data#bean-cycle) → [Spring MVC REST](/java/spring-data#springmvc) → [Spring Boot 自动配置](/java/spring-data#springboot)
  - 后端开发核心能力：[参数校验与统一异常](/java/spring-data#validation) → [事务管理与失效场景](/java/spring-data#transaction) → [MyBatis](/java/spring-data#mybatis) → [Spring Security 与 JWT](/java/spring-data#security)
  - 数据存储与缓存：[MySQL 索引与 B+ 树](/java/spring-data#mysql-index) → [事务 ACID 与 MVCC](/java/spring-data#mysql-mvcc) → [SQL 编写与 EXPLAIN 优化](/java/spring-data#sql-optimize) → [Redis 数据结构](/java/spring-data#redis) → [缓存穿透击穿雪崩与一致性](/java/spring-data#redis-cache) → [Redis 分布式锁与限流](/java/spring-data#redis-lock)
- **阶段 3：网络持久化、测试、中间件、微服务与云原生**
  - 网络与持久化：[Netty 核心架构](/java/netty-jpa#netty-architecture)、[ByteBuf 与 Pipeline](/java/netty-jpa#netty-pipeline)、[JPA 生命周期](/java/netty-jpa#jpa-lifecycle)、[JPA N+1 问题](/java/netty-jpa#jpa-n-plus-one)
  - 测试体系：[测试金字塔](/java/testing-system#test-pyramid)、[JUnit 5/6](/java/testing-system#junit5-junit6)、[Mockito](/java/testing-system#mockito)、[Spring Boot 测试切片](/java/testing-system#spring-test-slices)、[Testcontainers](/java/testing-system#testcontainers)
  - 中间件与分布式基础：[消息队列模型](/java/middleware#mq)、[消息可靠性与幂等](/java/middleware#reliability)、[分布式事务](/java/middleware#distributed-tx)、[限流熔断降级](/java/middleware#resilience)、[CAP 与 BASE](/java/middleware#distributed-theory)、[架构设计方法](/java/middleware#system-design)
  - 微服务治理：[版本对应矩阵](/java/microservice-governance#spring-cloud-versions)、[Nacos 注册配置中心](/java/microservice-governance#nacos-internals)、[Sentinel 限流降级](/java/microservice-governance#sentinel-rules)、[服务调用](/java/microservice-governance#service-invocation)、[Seata 分布式事务](/java/microservice-governance#seata)
  - 可观测性与 DevOps：[Actuator 端点](/java/observability-devops#actuator-endpoints)、[Prometheus 与 PromQL](/java/observability-devops#prometheus-promql)、[Arthas 在线诊断](/java/observability-devops#arthas)、[Docker 镜像构建](/java/observability-devops#docker-build)、[Kubernetes 探针与部署](/java/observability-devops#kubernetes-deploy)
  - 新版本演进：[Java 21~24 演进](/java/java25-springboot4#java-21-to-24)、[Java 25 语言与运行时新特性](/java/java25-springboot4#java-25-language)、[Java 25 升级避坑](/java/java25-springboot4#java-25-migration)、[Spring Boot 4 基线与模块化](/java/java25-springboot4#boot4-baseline)

---

## 阶段 0：起步语法（零基础从这里开始） {#stage-0}

这一阶段全是系统讲解正文，从安装软件讲到能独立写出带类、集合和异常处理的控制台程序。每课末尾都有动手练习。

| 课程（点击学习） | 学什么 | 建议前置 | 动手做什么 |
| --- | --- | --- | --- |
| [第 1 课：环境搭建与第一个 Java 程序](/java/start-env-syntax) | JDK/JRE/JVM 关系；Windows/macOS/Linux 装 JDK 21/25、配 `JAVA_HOME` 与 `Path`；手动 `javac`/`java` 运行 HelloWorld；IDEA Community；8 种基本类型、转换溢出、`final`、运算符、`==` 与 `equals` 初步、包与导入 | 无，会用电脑新建文件夹即可 | 关掉教程自己配好环境，分别用记事本+命令行和 IDEA 各跑一次 HelloWorld；完成课后 4 个练习（温度换算、时间拆分等） |
| [第 2 课：流程控制、字符串、数组与方法](/java/start-control-oop) | `if/else`、箭头与传统 `switch`、`for/while/do-while` 与标签跳转；一维/二维数组、`Arrays` 工具；方法定义、重载、可变参数、值传递；String 不可变性、常用 API、`StringBuilder`、常量池；`Scanner` 与 `printf` | 完成第 1 课，能独立编译运行带 `main` 的类 | 练习打印九九乘法表/找数组第二大值/回文判断；写一个小计算器反复接收键盘输入，观察为什么字符串要用 `equals` |
| [第 3 课：面向对象、集合入门与异常](/java/start-class-exception) | 类与对象、构造器、`this`、封装与 4 种访问权限、`static`；继承 `extends/super`、重写与重载、多态；抽象类与接口（`default`）、内部类、`record`；`ArrayList/HashSet/HashMap` 与泛型 `<T>`；异常体系、`try-catch-finally`、`try-with-resources`、自定义异常 | 完成第 2 课，理解方法参数、返回值和引用变量 | 照着手敲文末「学生成绩管理系统控制台小项目」，再加一个自己的功能（如按分数排序）；完成课后 5 题 |

> 学完阶段 0 的里程碑：给你一个新的业务小需求（比如图书借阅登记），你能自己定义类、用集合存数据、处理非法输入，并写出几百行不报错、逻辑清晰的控制台程序。

## 阶段 1：语言进阶与 JVM 并发 {#stage-1}

有了语法基础，接下来搞懂“为什么 HashMap 查得快”“对象在内存里怎么活着”“多线程同时改一个数为什么会出错”。

| 专题 / 小节入口 | 学什么 | 建议前置 | 动手做什么 |
| --- | --- | --- | --- |
| [Java 核心总览](/java/core) · [语法与面向对象](/java/core) | 复习并深化 `==`/`equals` 契约、`hashCode` 约定、String 系列底层结构，认识动态代理 | 第 3 课类与继承 | 给一个自定义类正确重写 `equals` 和 `hashCode` 并放进 `HashSet` 验证 |
| [集合框架](/java/core) 与 [HashMap 源码与扩容](/java/core#hashmap) | 数组与链表结合、哈希冲突、负载因子 0.75、容量为何是 2 的幂、树化阈值 8、`put` 全流程与扩容机制 | 第 3 课 `ArrayList`/`HashMap` | 写代码观察不同容量下放入大量元素的耗时，用断点跟进一次扩容过程 |
| [ConcurrentHashMap 与 Set / 并发容器](/java/core#concurrentmap) | 并发容器为什么要替代 `Hashtable`/`Collections.synchronizedMap`、CAS+synchronized 分段桶锁思想、Set 与 TreeMap | 已理解 HashMap 结构（并发细节可先看阶段 1 的锁与 JMM 再回看） | 对比单线程 `HashMap` 与多线程 `ConcurrentHashMap` 并发 put 的行为差异 |
| 泛型与 IO：[IO / NIO 模型](/java/core#io-nio) 及 [核心总览](/java/core) 中的泛型、反射章节 | 泛型擦除与 PECS 读写原则；BIO/NIO 区别、Buffer/Channel/Selector 概念；文件读写与反射调用 | 第 2 课 String 与异常（第 3 课异常处理） | 用 NIO 的 `Files` 工具读写一个文本文件并统计行数 |
| [JVM 运行时数据区与垃圾回收](/java/jvm-concurrency#jvm) | 栈、堆、程序计数器、元空间；对象生死判定（可达性分析）、引用类型、分代回收思想与常见 GC 收集器 | 第 3 课 `new` 对象与引用 | 写一个小程序循环创建大对象并用 `-Xmx20m` 限制堆大小，观察 OOM 与 GC 日志 |
| [类加载机制与双亲委派](/java/jvm-concurrency#classload) | 加载→连接→初始化过程、类加载器层次、双亲委派为什么能保护 JDK 核心类不被篡改 | JVM 运行时数据区 | 自己写一个同名 `java.lang.String` 类尝试运行，观察双亲委派如何拦截 |
| [JMM 与 volatile 内存可见性](/java/jvm-concurrency#jmm) 与 [CAS、synchronized 与 AQS](/java/jvm-concurrency#lock) | Java 内存模型（主内存/工作内存）、可见性与有序性、volatile 能否保证原子性、CAS 自旋与锁升级、AQS 同步队列 | 类与多态基础 | 开 2 个线程各对共享计数器加 10 万次，对比不加锁、`volatile`、`synchronized` 的最终结果 |
| [线程池与并发工具](/java/jvm-concurrency#pool) | 线程池 7 大核心参数、任务执行流程与拒绝策略、为什么不直接用 `Executors`、`CompletableFuture` 异步编排、`ThreadLocal` | JMM 与锁基础 | 用 `ThreadPoolExecutor` 手动配置核心/最大线程数与队列，提交 100 个任务打印执行线程名 |
| [虚拟线程（JDK 21）](/java/jvm-concurrency#modern-concurrency) | 平台线程 vs 虚拟线程、为什么虚拟线程适合 IO 密集型场景、创建与并发限制注意点 | 线程池基础（需 JDK 21+） | 用虚拟线程同时发起 1 万个模拟延时任务并计时，对比传统线程池 |
| [JUC 进阶、JVM 字节码与动态代理](/java/juc-jvm-internals)（[原子类](/java/juc-jvm-internals#atomic-classes)、[JUC 锁进阶](/java/juc-jvm-internals#juc-locks)、[ThreadLocal 泄漏](/java/juc-jvm-internals#threadlocal)、[javap 反汇编](/java/juc-jvm-internals#class-file-bytecode)、[动态代理](/java/juc-jvm-internals#dynamic-proxy)） | `LongAdder` 分段思想、`StampedLock`/`ReadWriteLock` 选型、`ThreadLocal` 强软弱引用泄漏原因、字节码结构、JDK 动态代理 vs CGLIB | JVM 内存区 + 锁与 AQS 基础扎实之后 | 用 `javap -c` 反汇编一个简单类，再用 JDK Proxy 给接口方法动态加上耗时打印 |

## 阶段 2：Spring / MySQL / Redis（后端开发主战场） {#stage-2}

这一阶段的笔记 [Spring Boot、MyBatis 与数据库缓存](/java/spring-data) 按知识点切分成了下面的独立小节。建议**按下面的顺序逐节学习**，而不是一口气从头扫到尾。

### 2.1 工程构建与 Spring 核心机制

- [Maven 依赖管理与生命周期](/java/spring-data#maven) — 学什么：`pom.xml`、依赖范围 scope、冲突调解与 `mvn package` 生命周期。建议前置：会用命令行编译运行 Java。动手做：本地装 Maven，建一个 Maven 项目引入 `commons-lang3` 并成功打出 jar。
- [Spring 核心：IoC 与 AOP](/java/spring-data#spring) — 学什么：控制反转、依赖注入（构造器注入）、动态代理实现面向切面编程。建议前置：第 3 课接口/多态/封装 + 阶段 1 动态代理概念。动手做：写一个接口两个实现类，用 Spring 容器注入并用一个切面打印方法执行时间。
- [Bean 生命周期与循环依赖三级缓存](/java/spring-data#bean-cycle) — 学什么：实例化→属性填充→初始化回调→代理织入的完整过程，三级缓存解决什么场景的循环依赖。建议前置：理解 IoC/AOP。动手做：给 Bean 加 `@PostConstruct` 和 `@PreDestroy`，启动关闭观察日志顺序。
- [Spring MVC 与 RESTful API](/java/spring-data#springmvc) 与 [参数校验、统一异常处理](/java/spring-data#validation) — 学什么：请求映射注解、`@RequestBody`/`@PathVariable`、参数校验注解与全局异常兜底返回统一 JSON。建议前置：IoC 基础。动手做：写一个用户增删改查 REST 接口，故意传非法参数验证统一错误响应。

### 2.2 Spring Boot 与数据库访问

- [Spring Boot 自动配置与 Starter 原理](/java/spring-data#springboot) — 学什么：约定大于配置、条件注解自动装配、Starter 作用与配置文件优先级。建议前置：Spring IoC、Maven。动手做：创建 Spring Boot 应用，修改端口与自定义配置属性并注入读取。
- [事务管理、传播级别与失效场景](/java/spring-data#transaction) — 学什么：事务 ACID 回顾、7 种传播行为、隔离级别、为什么同类内部自调用会让 `@Transactional` 失效。建议前置：Spring IoC/AOP 代理机制。动手做：写两个方法互相调用并抛异常，用数据库真实数据验证哪些情况回滚、哪些不回滚。
- [MyBatis 与 MyBatis-Plus](/java/spring-data#mybatis) — 学什么：Mapper 接口代理、`#{}` 与 `${}` 区别、动态 SQL、结果映射、CRUD 插件能力。建议前置：SQL 基础查询语句 + Spring 事务概念。动手做：用 MyBatis 写出根据多条件动态拼接 SQL 的分页查询接口。

### 2.3 MySQL 深入、安全认证与 Redis 缓存

- [MySQL 索引与 B+ 树](/java/spring-data#mysql-index) 与 [SQL 编写与 EXPLAIN 优化](/java/spring-data#sql-optimize) — 学什么：聚簇/二级索引、回表与覆盖索引、联合索引最左前缀、用 `EXPLAIN` 看执行计划。建议前置：会写基础 SELECT/JOIN/GROUP BY。动手做：造 10 万条测试数据，给模糊查询/范围查询加索引前后对比执行耗时与 `EXPLAIN` 的 `type` 列。
- [事务 ACID、MVCC 与 InnoDB 锁](/java/spring-data#mysql-mvcc) — 学什么：redo/undo log、ReadView 快照读原理、当前读与行锁/间隙锁/Next-Key Lock。建议前置：MySQL 索引与事务隔离级别概念。动手做：开两个数据库客户端事务并发更新同一行/相邻区间，观察阻塞与快照读现象。
- [Spring Security 与 JWT 认证授权](/java/spring-data#security) — 学什么：认证与授权区别、过滤器链、JWT 无状态令牌结构、接口权限拦截。建议前置：Spring MVC + REST 接口基础。动手做：实现登录颁发 Token，受保护接口不带 Token 返回 401、带正确 Token 放行。
- [Redis 数据结构与底层编码](/java/spring-data#redis)、[缓存三大问题与一致性](/java/spring-data#redis-cache)、[Redis 分布式锁与限流](/java/spring-data#redis-lock) — 学什么：String/Hash/List/Set/ZSet 应用场景；缓存穿透/击穿/雪崩成因与布隆过滤器、互斥锁、逻辑过期方案；`SET NX PX` 与看门狗分布式锁原理。建议前置：MySQL 查询与基本后端接口开发经验。动手做：用 Spring Data Redis 给热门商品查询接口加缓存，模拟数据库更新后验证缓存一致性策略。

## 阶段 3：进阶方向按需选学 {#stage-3}

到了这一阶段，不必把每篇都从头啃完，可以根据你项目或目标岗位的方向按「建议前置」选读。

| 方向 / 文档树入口 | 学什么 | 建议前置 | 动手做什么 |
| --- | --- | --- | --- |
| Netty 网络编程（[netty-jpa](/java/netty-jpa)： [EventLoop 架构](/java/netty-jpa#netty-architecture)、[ByteBuf 与 Pipeline](/java/netty-jpa#netty-pipeline)、[粘包拆包与心跳](/java/netty-jpa#netty-production)、[内存与引用计数](/java/netty-jpa#netty-memory)） | 原生 NIO 的痛点、Reactor 事件循环模型、Pipeline 责任链、粘包半包处理、池化内存泄漏排查 | Java NIO（[IO/NIO](/java/core#io-nio)）+ 线程池基础 | 用 Netty 写一个支持多客户端互相广播消息的聊天室服务端与控制台客户端 |
| JPA / Hibernate 持久化（[JPA 生命周期](/java/netty-jpa#jpa-lifecycle)、[一级缓存与脏检查](/java/netty-jpa#jpa-persistence-context)、[懒加载与 N+1 问题](/java/netty-jpa#jpa-n-plus-one)、[关联映射](/java/netty-jpa#jpa-mapping)、[事务与锁](/java/netty-jpa#jpa-locking-pitfalls)） | ORM 与 JPA 关系、实体四种状态、脏检查自动 update、N+1 产生原因与 `@EntityGraph`/`join fetch` 解决、乐观锁 | Spring Data / Spring 事务基础 + SQL | 建一对多订单与商品表，写查询故意触发 N+1 并用日志 SQL 条数对比优化前后 |
| 单元与集成测试（[testing-system](/java/testing-system)：[测试金字塔](/java/testing-system#test-pyramid)、[JUnit 5/6](/java/testing-system#junit5-junit6)、[Mockito](/java/testing-system#mockito)、[Spring 测试切片](/java/testing-system#spring-test-slices)、[Testcontainers](/java/testing-system#testcontainers)） | 测试替身分类、参数化测试与断言、Mock 行为桩与参数捕获、`@WebMvcTest` 切片边界、用容器跑真实 MySQL 集成测试 | 阶段 2 写过 Spring Boot 接口 | 为你阶段 2 写的用户接口补齐 Service 单测与 `@WebMvcTest` 控制器层测试并全部跑绿 |
| 消息队列与分布式基础（[middleware](/java/middleware)：[MQ 模型](/java/middleware#mq)、[可靠性幂等顺序](/java/middleware#reliability)、[分布式事务](/java/middleware#distributed-tx)、[限流熔断降级](/java/middleware#resilience)、[CAP/BASE](/java/middleware#distributed-theory)、[系统设计方法](/java/middleware#system-design)、[分库分表](/java/middleware#sharding)） | RabbitMQ 与 Kafka 模型对比、三阶段不丢消息、幂等消费设计、本地消息表/TCC/Saga、熔断降级策略、CAP 权衡 | Spring Boot 开发 + MySQL 事务 + Redis 缓存基础 | 本地 Docker 起一个 RabbitMQ 或 Kafka，写生产者消费者实现订单事件通知与消费幂等去重表 |
| 微服务治理深入（[microservice-governance](/java/microservice-governance)：[版本矩阵](/java/microservice-governance#spring-cloud-versions)、[Nacos](/java/microservice-governance#nacos-internals)、[Sentinel](/java/microservice-governance#sentinel-rules)、[服务调用](/java/microservice-governance#service-invocation)、[Seata](/java/microservice-governance#seata)、[分布式链路追踪](/java/microservice-governance#observability-tracing)） | Spring Cloud Alibaba 组件配合、Nacos AP/CP 切换与配置热更新、Sentinel 滑动窗口限流、OpenFeign 调用与超时、Seata AT 原理 | 单体 Spring Boot 熟练 + 中间件基础 + Docker 基础 | 用 Docker 启动 Nacos，把两个 Spring Boot 服务注册进去并互相远程调用，配置限流规则观察效果 |
| 可观测性与容器化部署（[observability-devops](/java/observability-devops)：[Actuator](/java/observability-devops#actuator-endpoints)、[Micrometer 指标](/java/observability-devops#micrometer-metrics)、[Prometheus PromQL](/java/observability-devops#prometheus-promql)、[SkyWalking](/java/observability-devops#otel-skywalking)、[Arthas](/java/observability-devops#arthas)、[Docker 镜像](/java/observability-devops#docker-build)、[K8s 部署](/java/observability-devops#kubernetes-deploy)） | 健康检查端点、指标埋点与高基数危害、P95/P99 分位数计算、线上 CPU 飙高排查、Docker 分层构建、K8s 探针与优雅停机 | 一个可运行的 Spring Boot 项目 + 基础 Linux 命令 | 把项目打成 Docker 镜像跑起来，用 Arthas 查看某个慢接口的调用耗时分布 |
| 新版本 Java 25 与 Spring Boot 4（[java25-springboot4](/java/java25-springboot4)：[Java 21~24 演进](/java/java25-springboot4#java-21-to-24)、[JEP 全景](/java/java25-springboot4#java-25-jeps)、[语言特性](/java/java25-springboot4#java-25-language)、[运行加速](/java/java25-springboot4#java-25-runtime)、[升级避坑](/java/java25-springboot4#java-25-migration)、[Boot 4 基线](/java/java25-springboot4#boot4-baseline)、[JSON/空安全/版本化](/java/java25-springboot4#boot4-json-null-version)、[内置弹性与 HTTP 客户端](/java/java25-springboot4#boot4-resilience-http)） | Scoped Values、结构化并发演进、紧凑对象头、AOT 缓存；Boot 4 模块化 Starter、Jackson 3、JSpecify、`@Retryable` 与声明式 HTTP 客户端 | Java 17/21 语法与 Spring Boot 3 基础（或先学本树阶段 0~2） | 在 JDK 25 环境试跑作用域值与紧凑源文件示例，并把你一个简单 Boot 3 项目按升级清单升到 Boot 4 |

## 学完之后：自测与检验 {#self-check}

如果你已经把对应阶段的正文读懂、代码敲过一遍，想检验自己有没有知识盲区，可以用下面这些面试题集做自测。建议把它们当作“查漏补缺的清单”：答不上来的题，回到上面的文档树对应小节重读即可。

- [Java 基础、集合与并发](/interview/java/java-basic-collection)（对应阶段 0~1）
- [JVM、Spring、MySQL 与 Redis](/interview/java/spring-mysql-redis)（对应阶段 1~2）
- [并发、JVM 与线上排障深挖](/interview/java/java-concurrent-jvm-plus)（对应阶段 1 进阶）
- [Redis 与消息队列进阶](/interview/java/redis-mq-advanced)（对应阶段 2~3）
- [分布式、微服务与场景设计](/interview/java/distributed-scenario-design) 与 [Java 进阶生态题库](/interview/java/java-ecosystem-plus)（对应阶段 3）
- [微服务与云原生进阶题库](/interview/java/microservice-cloud-plus)（对应阶段 3 云原生方向）
- 计算机基础补充：[计算机网络与操作系统](/interview/cs-basics/network-os)
