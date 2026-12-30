import type { DomainCard, KnowledgePoint, LearningStage } from './types'

/**
 * 学习路线单一数据源。
 * 说明：status 表示路线的时间顺序建议，不代表个人已掌握程度；
 * 路线页仅作学习顺序与知识点导航，不维护个人打卡进度。
 */
export const stages: LearningStage[] = [
  {
    id: 'stage-1',
    number: 1,
    title: '阶段一：计算机基础与 Java 基础补齐',
    shortTitle: '计算机与 Java 基础',
    period: '第 1 ～ 5 周（建议每周 15～20 小时）',
    status: 'in-progress',
    statusLabel: '建议当前主线起点',
    color: '#2563eb',
    goal: '在已有全栈开发经验的基础上，把「会写」升级为「讲得清底层原理」，补齐 Java 集合/并发/JVM、计算机网络与算法数据结构四大面试硬门槛。',
    basis: '依据：仓库 README 自述「Java 基础一般」，且 Java 基础、集合、并发是后端面试第一轮筛选的核心；已完成变量/流程控制/函数 3 个练习任务，但尚未标记掌握，故从补齐原理开始。',
    outcomes: [
      '能手写并讲清 HashMap / ConcurrentHashMap 结构与扩容、线程安全实现',
      '能解释 JMM、volatile、synchronized、AQS、线程池参数与拒绝策略',
      '能说清 JVM 运行时数据区、对象分配、垃圾回收算法与常见 GC 日志排查思路',
      '能口述 TCP 三次握手/四次挥手、HTTPS 握手、HTTP 缓存与跨域',
      '形成 40～60 道 LeetCode 高频题（数组、链表、哈希、双指针、二叉树、DP 入门）的错题本',
    ],
    weeklyRhythm: {
      theory: '每天 1～1.5 小时精读 Java 集合/并发/JVM 或网络笔记，画出自己的结构图与流程图',
      practice: '每天 1～2 个算法小题 + 每周 1 个 Java 小实验（如手写简易线程池、LRU 缓存、实现 ArrayList 扩容）',
      interview: '每周末用面试专区「Java 基础与集合」「JVM 与并发」「网络与操作系统」分组做口头自测，卡壳题标为「待复习」',
    },
    deliverables: [
      'HashMap 源码阅读笔记（put/resize/树化流程）',
      '手写 LRU 缓存 + 简易阻塞队列 / 生产者消费者 Demo',
      'JVM 调优与 OOM 排查演练记录（可用本地 -Xmx 小堆参数模拟）',
      '个人算法模板库 v1（Git 仓库内持续更新）',
    ],
    groups: [
      {
        title: 'Java 语言与核心类库',
        summary: '语法已有基础，重点放在面试深挖点：容器源码、泛型、IO 与反射代理。',
        points: [
          { id: 'java-syntax-oop', name: '基础语法与面向对象', level: '必学', priority: 'P1', deps: [], doc: '/java/core#语法与面向对象', note: '快速过一遍继承、多态、接口与抽象类区别' },
          { id: 'java-exception-generics', name: '异常处理与泛型擦除', level: '必学', priority: 'P1', deps: ['java-syntax-oop'], doc: '/java/core#异常泛型与反射', note: '泛型擦除、桥接方法、类型边界' },
          { id: 'java-collection-list', name: 'List 与 ArrayList 扩容', level: '必学', priority: 'P0', deps: ['java-syntax-oop'], doc: '/java/core#集合框架', note: '扩容 1.5 倍、fail-fast 机制' },
          { id: 'java-hashmap', name: 'HashMap 与哈希表源码', level: '必学', priority: 'P0', deps: ['java-collection-list'], doc: '/java/core#hashmap', note: '数组+链表+红黑树、容量 2 的幂、负载因子 0.75' },
          { id: 'java-collection-map', name: 'ConcurrentHashMap 与 Set', level: '必学', priority: 'P0', deps: ['java-hashmap'], doc: '/java/core#concurrentmap', note: 'JDK7 分段锁 vs JDK8 CAS+synchronized' },
          { id: 'java-stream-lambda', name: 'Lambda / Stream / Optional', level: '选学', priority: 'P1', deps: ['java-syntax-oop'], doc: '/java/core#现代-java', note: '日常开发与 Stream 去重/分组高频考点' },
          { id: 'java-io-nio', name: 'BIO / NIO / IO 模型', level: '选学', priority: 'P1', deps: ['java-exception-generics'], doc: '/java/core#io-nio', note: '缓冲区、通道与多路复用概念，向 Netty 过渡的基础' },
        ],
      },
      {
        title: 'JUC 源码进阶与 JVM 字节码',
        summary: '区分初级与中级的底层细节：并发工具进阶、类文件结构、方法分派与动态代理。',
        points: [
          { id: 'java-atomic-varhandle', name: '原子类、LongAdder 与 VarHandle', level: '进阶', priority: 'P1', deps: ['concurrent-jmm-volatile', 'concurrent-synchronized-aqs'], doc: '/java/juc-jvm-internals#atomic-classes', note: 'ABA、缓存伪共享填充、LongAdder 分段思想与 VarHandle 内存语义' },
          { id: 'java-juc-locks-tl', name: 'JUC 高级锁、ThreadLocal 泄漏与工作窃取', level: '进阶', priority: 'P1', deps: ['concurrent-synchronized-aqs'], doc: '/java/juc-jvm-internals#juc-locks', note: 'StampedLock 乐观读、ThreadLocal 弱引用与 TTL 池污染、ForkJoinPool' },
          { id: 'java-bytecode-proxy', name: '类文件字节码、invokedynamic 与字节码代理', level: '进阶', priority: 'P1', deps: ['java-exception-generics', 'jvm-classload'], doc: '/java/juc-jvm-internals#class-file-bytecode', note: 'javap 反汇编、invokevirtual/invokespecial/invokestatic/invokedynamic 对比、ASM 与 Java Agent' },
        ],
      },
      {
        title: '并发编程与 JVM',
        summary: 'Java 后端面试区分度最高的模块，必须结合代码与 JVM 内存模型理解。',
        points: [
          { id: 'jvm-memory-gc', name: 'JVM 内存区域与垃圾回收', level: '必学', priority: 'P0', deps: [], doc: '/java/jvm-concurrency#jvm', note: '堆/栈/方法区、可达性分析、G1/ZGC 基础概念' },
          { id: 'jvm-classload', name: '类加载与双亲委派', level: '必学', priority: 'P1', deps: ['jvm-memory-gc'], doc: '/java/jvm-concurrency#classload', note: '加载-链接-初始化、双亲委派及打破场景' },
          { id: 'concurrent-jmm-volatile', name: 'JMM 与 volatile', level: '必学', priority: 'P0', deps: [], doc: '/java/jvm-concurrency#jmm', note: 'happens-before、可见性、有序性与内存屏障' },
          { id: 'concurrent-synchronized-aqs', name: 'synchronized 与 AQS', level: '必学', priority: 'P0', deps: ['concurrent-jmm-volatile'], doc: '/java/jvm-concurrency#lock', note: '锁升级、ReentrantLock、CAS 与 ABA' },
          { id: 'concurrent-threadpool', name: '线程池与并发工具', level: '必学', priority: 'P0', deps: ['concurrent-synchronized-aqs'], doc: '/java/jvm-concurrency#pool', note: '七大参数、执行流程、拒绝策略、CompletableFuture' },
          { id: 'jvm-tuning-troubleshoot', name: 'JVM 参数与线上排查入门', level: '进阶', priority: 'P1', deps: ['jvm-memory-gc'], doc: '/java/jvm-concurrency#jvm-tuning', note: 'jstack/jmap/Arthas 排查 CPU 飙高与 Full GC' },
        ],
      },
      {
        title: '计算机基础与数据算法',
        summary: '优先网络、数据结构与操作系统高频题；计算机组成原理只保留缓存/二进制基础概念。',
        points: [
          { id: 'ds-array-list-hash', name: '数组、链表与哈希表', level: '必学', priority: 'P0', deps: [], doc: '/cs-basics/algorithm#基础数据结构', note: '链表反转、环检测、两数之和等必会' },
          { id: 'ds-tree-stack-queue', name: '栈队列与二叉树遍历', level: '必学', priority: 'P0', deps: ['ds-array-list-hash'], doc: '/cs-basics/algorithm#树与递归', note: '递归与迭代遍历、层序遍历、最近公共祖先' },
          { id: 'algo-two-pointer-dp', name: '双指针 / 滑动窗口 / 回溯 / DP 入门', level: '必学', priority: 'P1', deps: ['ds-tree-stack-queue'], doc: '/cs-basics/algorithm#高频算法套路', note: '优先刷面试高频标签，不盲目追难题' },
          { id: 'os-process-thread-memory', name: '进程线程、死锁与内存管理', level: '必学', priority: 'P1', deps: [], doc: '/cs-basics/os-network#操作系统核心', note: '虚拟内存、页面置换、死锁四条件' },
          { id: 'net-tcp-udp', name: 'TCP / UDP 与可靠传输', level: '必学', priority: 'P0', deps: [], doc: '/cs-basics/os-network#tcp-udp', note: '三次握手、四次挥手、TIME_WAIT、拥塞与流量控制' },
          { id: 'net-http-https', name: 'HTTP / HTTPS 与 TLS', level: '必学', priority: 'P0', deps: ['net-tcp-udp'], doc: '/cs-basics/os-network#http-https', note: '状态码、缓存、跨域、HTTP1.1/2/3、TLS 握手' },
          { id: 'linux-git-basic', name: 'Linux 常用命令与 Git 协作', level: '必学', priority: 'P1', deps: [], doc: '/cs-basics/os-network#linux-git', note: '日志排查、端口/进程查看、rebase vs merge' },
          { id: 'design-patterns-common', name: '常见设计模式（单例/工厂/代理/策略/模板）', level: '选学', priority: 'P1', deps: ['java-syntax-oop'], doc: '/java/core#设计模式', note: '结合 Spring 源码场景理解' },
        ],
      },
      {
        title: '计网与操作系统深挖、抓包与性能排障',
        summary: '从「背八股」升级到能解释异常连接、零拷贝与线上 CPU/负载问题。',
        points: [
          { id: 'cs-tcp-state-retrans', name: 'TCP 11 状态机、异常连接与重传/Nagle', level: '必学', priority: 'P1', deps: ['net-tcp-udp'], doc: '/cs-basics/network-deep#tcp-state-machine', note: 'CLOSE_WAIT 堆积、全连接队列溢出、滑动窗口与 40ms 延迟' },
          { id: 'cs-bbr-mtu-nat', name: '拥塞控制 BBR、MTU/PMTUD 黑洞与 NAT 穿透', level: '进阶', priority: 'P1', deps: ['net-tcp-udp'], doc: '/cs-basics/network-deep#congestion-bbr', note: 'Reno/CUBIC/BBR 对比、VPN 卡顿与 MSS 钳制、STUN/TURN' },
          { id: 'cs-packet-troubleshoot', name: 'tcpdump / Wireshark 抓包与网络分层定位', level: '必学', priority: 'P1', deps: ['net-http-https'], doc: '/cs-basics/network-deep#network-troubleshooting', note: 'ss/curl 计时、mtr 路由追踪、三次握手与重传抓包分析' },
          { id: 'cs-cpu-cache-epoll', name: 'CPU 缓存伪共享、epoll LT/ET 与零拷贝', level: '进阶', priority: 'P1', deps: ['os-process-thread-memory', 'java-io-nio'], doc: '/cs-basics/os-linux-deep#cpu-cache-microarch', note: 'MESI 与 False Sharing、select/poll/epoll、ET 必读至 EAGAIN、sendfile' },
          { id: 'cs-linux-mem-perf', name: 'Linux 页缓存/内存回收与性能排障方法论', level: '必学', priority: 'P1', deps: ['os-process-thread-memory', 'linux-git-basic'], doc: '/cs-basics/os-linux-deep#linux-memory', note: 'Page Cache、OOM Killer 与 cgroup OOM、load 高 CPU 低、USE 方法' },
        ],
      },
      {
        title: '算法进阶：图论、堆、字符串与 DP 深化',
        summary: '在双指针与二叉树之上覆盖笔试与二轮手撕高频题型。',
        points: [
          { id: 'algo-graph-topo', name: '图遍历、拓扑排序、并查集与 Dijkstra', level: '必学', priority: 'P1', deps: ['ds-tree-stack-queue'], doc: '/cs-basics/algorithm-advanced#graph-topology', note: 'Kahn 拓扑与字典序、并查集路径压缩、堆优化最短路' },
          { id: 'algo-heap-bits', name: '手写堆、TopK 与位运算技巧', level: '必学', priority: 'P1', deps: ['ds-array-list-hash'], doc: '/cs-basics/algorithm-advanced#heap-priority-queue', note: 'siftUp/siftDown、TopK 优先队列选型、异或与 lowbit' },
          { id: 'algo-diff-kmp', name: '前缀和差分、区间合并与 KMP 字符串匹配', level: '选学', priority: 'P1', deps: ['algo-two-pointer-dp'], doc: '/cs-basics/algorithm-advanced#interval-diff-prefix', note: '差分数组区间修改、KMP next 数组构建与不回退匹配' },
          { id: 'algo-dp-deep', name: '01/完全背包、LIS 与编辑距离 DP', level: '必学', priority: 'P1', deps: ['algo-two-pointer-dp'], doc: '/cs-basics/algorithm-advanced#dp-advanced', note: '背包正序/倒序遍历原理、LIS O(n log n) 贪心二分、状态转移表' },
        ],
      },
    ],
    relatedLinks: [
      { text: 'Java 核心笔记', link: '/java/core' },
      { text: 'JVM 与并发笔记', link: '/java/jvm-concurrency' },
      { text: 'JUC 与字节码深入', link: '/java/juc-jvm-internals' },
      { text: '计网深入与抓包排障', link: '/cs-basics/network-deep' },
      { text: 'OS 深入与 Linux 调优', link: '/cs-basics/os-linux-deep' },
      { text: '算法进阶手撕模板', link: '/cs-basics/algorithm-advanced' },
      { text: 'Java 面试八股', link: '/interview/java/java-basic-collection' },
    ],
  },
  {
    id: 'stage-2',
    number: 2,
    title: '阶段二：Spring Boot、数据库、Redis 与消息队列',
    shortTitle: '框架、数据库与缓存消息',
    period: '第 4 ～ 10 周（与阶段一后半段并行 2 周，主线逐步切换）',
    status: 'planned',
    statusLabel: '主线核心 · 求职收益最高',
    color: '#059669',
    goal: '掌握企业级后端开发的完整链路：Spring 生态、MySQL/PostgreSQL 原理与调优、Redis 缓存体系、消息队列可靠性与一个可讲透的项目后端。',
    basis: '已从事全栈开发，对业务开发不陌生；求职 Java 后端岗位时，Spring Boot + MySQL + Redis + MQ 是项目追问的主要战场。',
    outcomes: [
      '能讲清 IoC/DI、AOP 代理、Bean 生命周期、循环依赖与 Spring 事务传播/失效场景',
      '能手写 Spring Boot RESTful 接口、参数校验、统一异常处理与 Spring Security JWT 鉴权',
      '精通 B+ 树索引、最左前缀、覆盖索引、MVCC、间隙锁/临键锁与 EXPLAIN 慢 SQL 优化',
      '掌握 Redis 数据结构应用场景、持久化、缓存穿透/击穿/雪崩及缓存一致性方案',
      '掌握 RabbitMQ（或 Kafka 二选一深入）的消息不丢失、幂等消费与死信队列',
    ],
    weeklyRhythm: {
      theory: 'Spring/事务/MySQL 锁与 MVCC/Redis 原理各 3～4 天，边学边画请求链路与事务提交流程图',
      practice: '围绕主项目迭代模块：用户权限模块（Security+JWT）、核心业务 CRUD 与事务、Redis 缓存与分布式锁、MQ 异步通知',
      interview: '开始按专题刷「Spring/MySQL/Redis」八股，把项目里的技术选型写成「为什么选它、有什么坑」的回答',
    },
    deliverables: [
      '一个结构规范的 Spring Boot 多模块后端工程（含统一响应、参数校验、全局异常、接口文档）',
      'MySQL 慢查询优化实战记录（前后 EXPLAIN 对比截图与索引说明）',
      'Redis 缓存 + 分布式锁防超卖小实验（含压力测试脚本）',
      'RabbitMQ 可靠消息与幂等消费 Demo',
    ],
    groups: [
      {
        title: 'Spring 全家桶与 Web 工程',
        summary: '会配更要懂原理，重点是代理、事务、自动配置与常见中间件整合。',
        points: [
          { id: 'maven-gradle', name: 'Maven 依赖管理与生命周期', level: '必学', priority: 'P1', deps: [], doc: '/java/spring-data#maven', note: '依赖冲突调解、scope、打包插件' },
          { id: 'spring-ioc-aop', name: 'Spring IoC / DI 与 AOP', level: '必学', priority: 'P0', deps: ['java-syntax-oop'], doc: '/java/spring-data#spring', note: 'BeanFactory vs ApplicationContext、JDK/CGLIB 动态代理' },
          { id: 'spring-bean-lifecycle', name: 'Bean 生命周期与循环依赖', level: '必学', priority: 'P0', deps: ['spring-ioc-aop'], doc: '/java/spring-data#bean-cycle', note: '三级缓存解决单例 setter/字段循环依赖原理' },
          { id: 'springmvc-rest', name: 'Spring MVC 与 RESTful API', level: '必学', priority: 'P0', deps: ['spring-ioc-aop'], doc: '/java/spring-data#springmvc', note: 'DispatcherServlet 执行链路、参数绑定与拦截器' },
          { id: 'springboot-autoconfig', name: 'Spring Boot 自动配置与 Starter', level: '必学', priority: 'P0', deps: ['spring-bean-lifecycle'], doc: '/java/spring-data#springboot', note: '@EnableAutoConfiguration、条件装配、自定义 Starter 思路' },
          { id: 'spring-validation-exception', name: '参数校验与统一异常处理', level: '必学', priority: 'P1', deps: ['springmvc-rest'], doc: '/java/spring-data#validation', note: 'Jakarta Validation、@ControllerAdvice' },
          { id: 'spring-transaction', name: '事务管理与失效场景', level: '必学', priority: 'P0', deps: ['spring-ioc-aop'], doc: '/java/spring-data#transaction', note: '传播级别、隔离级别、自调用失效、回滚异常类型' },
          { id: 'mybatis-mybatisplus', name: 'MyBatis 与 MyBatis-Plus', level: '必学', priority: 'P0', deps: ['springmvc-rest'], doc: '/java/spring-data#mybatis', note: '#{} 与 ${} 区别、一级/二级缓存、分页与 N+1' },
          { id: 'spring-security-jwt', name: 'Spring Security 与 JWT', level: '必学', priority: 'P0', deps: ['springmvc-rest'], doc: '/java/spring-data#security', note: '过滤器链、认证与授权流程、JWT 续签与注销' },
        ],
      },
      {
        title: '数据库与 SQL 优化',
        summary: '以 MySQL 为绝对核心，PostgreSQL 因 GIS 岗位 PostGIS 需求顺带掌握。',
        points: [
          { id: 'mysql-index-btree', name: 'MySQL 索引与 B+ 树', level: '必学', priority: 'P0', deps: ['ds-array-list-hash'], doc: '/java/spring-data#mysql-index', note: '聚簇/非聚簇索引、回表、覆盖索引、最左前缀' },
          { id: 'mysql-transaction-lock', name: '事务 ACID、MVCC 与锁', level: '必学', priority: 'P0', deps: ['mysql-index-btree'], doc: '/java/spring-data#mysql-mvcc', note: 'undo/redo log、ReadView、行锁/间隙锁/Next-Key Lock' },
          { id: 'sql-explain-optimize', name: 'SQL 编写与 EXPLAIN 优化', level: '必学', priority: 'P0', deps: ['mysql-index-btree'], doc: '/java/spring-data#sql-optimize', note: 'type/key/rows/Extra、深分页优化、慢查询日志' },
          { id: 'postgresql-basics', name: 'PostgreSQL 基础与差异', level: '必学', priority: 'P1', deps: ['sql-explain-optimize'], doc: '/gis/tools-data#postgis', note: '与 MySQL 的类型/分页/Schema 差异，为 PostGIS 铺垫' },
          { id: 'db-design-normalization', name: '数据库表结构设计', level: '必学', priority: 'P1', deps: ['sql-explain-optimize'], doc: '/java/spring-data#db-design', note: '范式与反范式权衡、字段类型与索引设计规范' },
        ],
      },
      {
        title: 'Redis、消息队列与搜索引擎',
        summary: '缓存与 MQ 是面试必考；ES 了解核心概念与使用场景即可。',
        points: [
          { id: 'redis-data-structures', name: 'Redis 数据结构与底层编码', level: '必学', priority: 'P0', deps: [], doc: '/java/spring-data#redis', note: 'SDS、跳表、ziplist/listpack、常用命令复杂度' },
          { id: 'redis-persistence-ha', name: 'Redis 持久化与高可用', level: '必学', priority: 'P1', deps: ['redis-data-structures'], doc: '/java/spring-data#redis-ha', note: 'RDB/AOF、主从复制、哨兵与 Cluster 槽位' },
          { id: 'redis-cache-problems', name: '缓存三大问题与一致性', level: '必学', priority: 'P0', deps: ['redis-data-structures'], doc: '/java/spring-data#redis-cache', note: '穿透/击穿/雪崩、先更库还是先删缓存、延迟双删与 Canal' },
          { id: 'redis-distributed-lock', name: 'Redis 分布式锁与限流', level: '必学', priority: 'P1', deps: ['redis-data-structures'], doc: '/java/spring-data#redis-lock', note: 'SET NX PX、看门狗、Lua 脚本原子性、Redisson' },
          { id: 'mq-rabbitmq-kafka', name: 'RabbitMQ 或 Kafka 核心模型', level: '必学', priority: 'P0', deps: ['springmvc-rest'], doc: '/java/middleware#mq', note: '先精通一种（RabbitMQ 易上手，Kafka 偏吞吐与日志）' },
          { id: 'mq-reliability-idempotent', name: '消息可靠性、幂等与顺序性', level: '必学', priority: 'P0', deps: ['mq-rabbitmq-kafka'], doc: '/java/middleware#reliability', note: '生产者确认、持久化、手动 ACK、唯一键/状态机防重' },
          { id: 'distributed-transaction-intro', name: '分布式事务基础方案', level: '选学', priority: 'P1', deps: ['mq-reliability-idempotent'], doc: '/java/middleware#distributed-tx', note: '本地消息表、事务消息、TCC/Seata 概念对比' },
          { id: 'elasticsearch-intro', name: 'Elasticsearch 基础', level: '选学', priority: 'P2', deps: [], doc: '/java/middleware#elasticsearch', note: '倒排索引、分词、近实时搜索与 ES 适用场景' },
          { id: 'java-netty-core', name: 'Netty EventLoop、ByteBuf 与粘包拆包', level: '进阶', priority: 'P1', deps: ['java-io-nio', 'concurrent-threadpool'], doc: '/java/netty-jpa#netty-architecture', note: 'Reactor 模型、ChannelPipeline 责任链、池化内存与引用计数泄漏、LengthField 拆包' },
          { id: 'java-jpa-hibernate', name: 'JPA / Hibernate 持久化上下文与 N+1', level: '进阶', priority: 'P1', deps: ['spring-transaction', 'sql-explain-optimize'], doc: '/java/netty-jpa#jpa-persistence-context', note: '实体四态、一级缓存脏检查、懒加载与 N+1 四种解法、与 MyBatis 选型对比' },
          { id: 'java-testing-system', name: 'JUnit 6、Mockito 与 Testcontainers 测试', level: '必学', priority: 'P1', deps: ['springboot-autoconfig'], doc: '/java/testing-system#junit5-junit6', note: '测试金字塔、测试替身、@WebMvcTest 切片、真实中间件集成测试' },
        ],
      },
    ],
    relatedLinks: [
      { text: 'Spring 与数据库笔记', link: '/java/spring-data' },
      { text: '中间件笔记（MQ/ES）', link: '/java/middleware' },
      { text: 'Spring/MySQL/Redis 八股', link: '/interview/java/spring-mysql-redis' },
      { text: '主项目实战设计', link: '/projects/spatial-platform' },
    ],
  },
  {
    id: 'stage-3',
    number: 3,
    title: '阶段三：Java 高级特性、高并发与系统设计',
    shortTitle: '高并发与系统设计进阶',
    period: '第 9 ～ 14 周（与阶段二收尾交叠，侧重拔高与差异化）',
    status: 'planned',
    statusLabel: '进阶拉分 · 控制投入深度',
    color: '#7c3aed',
    goal: '从「能写 CRUD」迈向「能分析系统瓶颈与权衡方案」，为简历补充高并发、分布式与微服务的体系化认知，避免只会背八股不会落地。',
    basis: '8K～12K 区间社招开始区分候选人的系统观；但微服务/Spring Cloud 全家桶不宜重资产手写，重在理解组件职责与常见场景设计。',
    outcomes: [
      '能结合场景讲清限流、熔断、降级、隔离与负载均衡策略',
      '理解 CAP/BASE、分布式锁、分布式 ID、一致性哈希与分库分表思路',
      '了解微服务核心组件（注册中心、网关、配置中心、链路追踪）与适用边界',
      '能完整设计 1～2 个经典场景（如高并发预约/抢票、短链、Feed 或空间数据检索）并画出架构图',
      '掌握 Docker 部署 Spring Boot + Nginx 反向代理 + CI/CD 基本流程',
    ],
    weeklyRhythm: {
      theory: '每周精读 2 个系统设计专题，画架构图并推演流量/存储估算过程',
      practice: '给主项目加入限流、异步削峰、接口压测与监控（Actuator + Prometheus 概念），Docker Compose 一键编排',
      interview: '专项练习场景题：「如果 QPS 翻 10 倍怎么改？」「数据不一致怎么排查？」，练结构化表达',
    },
    deliverables: [
      '一张主项目的完整部署架构图（含 Nginx、应用实例、Redis、MySQL/PostGIS、MQ）',
      '一次 JMeter / wrk 压测报告与瓶颈分析记录',
      '2 篇系统设计复盘笔记（附容量估算与权衡点）',
    ],
    groups: [
      {
        title: '高并发与性能优化',
        summary: '从单机优化到缓存、队列削峰与水平扩容的思路演进。',
        points: [
          { id: 'concurrent-virtual-thread', name: '虚拟线程与并发编程进阶', level: '选学', priority: 'P1', deps: ['concurrent-threadpool'], doc: '/java/jvm-concurrency#modern-concurrency', note: 'JDK21 虚拟线程适用 IO 密集场景与注意点' },
          { id: 'perf-jvm-tuning-deep', name: 'JVM 调优与 GC 日志分析', level: '进阶', priority: 'P1', deps: ['jvm-tuning-troubleshoot'], doc: '/java/jvm-concurrency#jvm-tuning', note: '结合压测看吞吐、停顿时间与分配速率' },
          { id: 'perf-high-concurrency', name: '高并发三板斧：缓存/异步/削峰', level: '必学', priority: 'P0', deps: ['redis-cache-problems', 'mq-reliability-idempotent'], doc: '/java/middleware#high-concurrency', note: '本地缓存+Redis、MQ 削峰填谷、读写分离' },
          { id: 'perf-rate-limit-circuit', name: '限流、熔断、降级与隔离', level: '必学', priority: 'P0', deps: ['redis-distributed-lock'], doc: '/java/middleware#resilience', note: '令牌桶/漏桶/滑动窗口、Sentinel/Resilience4j 思想' },
          { id: 'perf-load-testing', name: '压测与全链路性能排查', level: '选学', priority: 'P1', deps: ['perf-high-concurrency'], doc: '/java/middleware#benchmark', note: '学会看 P95/P99、CPU/IO 瓶颈定位方法' },
        ],
      },
      {
        title: '分布式与微服务认知',
        summary: '社招初级/中级岗位重原理与场景，不要求独立从零搭建复杂微服务平台。',
        points: [
          { id: 'dist-cap-base', name: 'CAP 定理与 BASE 理论', level: '必学', priority: 'P1', deps: [], doc: '/java/middleware#distributed-theory', note: '分区容错下一致性 vs 可用性的取舍' },
          { id: 'dist-lock-id-consistency', name: '分布式锁、ID 与一致性', level: '必学', priority: 'P1', deps: ['redis-distributed-lock'], doc: '/java/middleware#distributed-theory', note: '雪花算法、UUID/号段模式、RedLock 争议' },
          { id: 'microservice-core', name: '微服务核心组件（Nacos/Gateway/Sentinel）', level: '选学', priority: 'P1', deps: ['springboot-autoconfig'], doc: '/java/middleware#microservices', note: '理解服务发现、网关路由与配置中心原理' },
          { id: 'dist-sharding', name: '分库分表与读写分离概念', level: '进阶', priority: 'P2', deps: ['sql-explain-optimize'], doc: '/java/middleware#sharding', note: '知道什么时候不该分库分表，理解拆分键选择' },
          { id: 'sys-design-patterns', name: '常见架构设计与场景题方法', level: '必学', priority: 'P0', deps: ['perf-high-concurrency', 'dist-cap-base'], doc: '/java/middleware#system-design', note: '短链/秒杀/IM/检索系统的通用拆解框架' },
        ],
      },
      {
        title: '部署运维基本功',
        summary: '后端必须能把自己的服务跑起来并排查问题。',
        points: [
          { id: 'linux-docker-deploy', name: 'Linux 部署与 Docker / Compose', level: '必学', priority: 'P1', deps: ['linux-git-basic'], doc: '/cs-basics/os-network#docker-nginx', note: '镜像分层、容器网络、数据卷与日志挂载' },
          { id: 'nginx-gateway-proxy', name: 'Nginx 反向代理与负载均衡', level: '必学', priority: 'P1', deps: ['net-http-https'], doc: '/cs-basics/os-network#docker-nginx', note: '反向代理、静态资源托管、HTTPS 证书与跨域配置' },
        ],
      },
      {
        title: '微服务治理深入与云原生可观测',
        summary: '从概念认知升级到能配置、能排障、能讲清生产组件协作原理。',
        points: [
          { id: 'ms-nacos-sentinel', name: 'Nacos 2.x gRPC 长连接与 Sentinel 规则', level: '进阶', priority: 'P1', deps: ['microservice-core'], doc: '/java/microservice-governance#nacos-internals', note: 'Distro AP 与 Raft CP 选型、推模式长连接、滑动窗口流控与熔断持久化' },
          { id: 'ms-seata-detail', name: 'Seata AT / TCC / Saga 深入', level: '进阶', priority: 'P1', deps: ['distributed-transaction-intro'], doc: '/java/microservice-governance#seata', note: 'AT undo_log 镜像回滚与全局锁、TCC 空回滚/幂等/悬挂、Saga 补偿' },
          { id: 'obs-micrometer-prom', name: 'Micrometer + Prometheus PromQL 监控', level: '进阶', priority: 'P1', deps: ['linux-docker-deploy', 'perf-load-testing'], doc: '/java/observability-devops#prometheus-promql', note: 'Actuator 端点安全、Counter/Timer/Summary/Histogram、rate/increase 与告警' },
          { id: 'obs-otel-tracing', name: 'OpenTelemetry 分布式链路追踪与日志关联', level: '进阶', priority: 'P2', deps: ['obs-micrometer-prom'], doc: '/java/microservice-governance#observability-tracing', note: 'TraceId/SpanId 透传、Tail Sampling 尾部采样与 Collector 架构' },
          { id: 'ops-k8s-jvm', name: 'Kubernetes 探针、优雅停机与 JVM 容器感知', level: '进阶', priority: 'P1', deps: ['linux-docker-deploy', 'jvm-tuning-troubleshoot'], doc: '/java/observability-devops#kubernetes-deploy', note: 'startup/readiness/liveness 区别、preStop 摘流量、cgroup CPU 限额与 MaxRAMPercentage' },
          { id: 'java25-springboot4', name: 'Java 25 LTS 与 Spring Boot 4 新特性体系', level: '进阶', priority: 'P1', deps: ['springboot-autoconfig', 'concurrent-virtual-thread'], doc: '/java/java25-springboot4#java-25-jeps', note: 'Scoped Values、AOT 缓存、紧凑对象头；Boot 4 Jackson 3、JSpecify、API Versioning 与 @Retryable' },
        ],
      },
    ],
    relatedLinks: [
      { text: '中间件与分布式笔记', link: '/java/middleware' },
      { text: 'JVM 与并发进阶', link: '/java/jvm-concurrency#jvm-tuning' },
      { text: '微服务治理与云原生', link: '/java/microservice-governance' },
      { text: '可观测性与 DevOps', link: '/java/observability-devops' },
      { text: 'Java 25 与 Spring Boot 4', link: '/java/java25-springboot4' },
      { text: '项目部署与架构实践', link: '/projects/spatial-platform#architecture' },
    ],
  },
  {
    id: 'stage-4',
    number: 4,
    title: '阶段四：GIS、Cesium 系统化补课（结合已有项目经验）',
    shortTitle: 'GIS 与 Cesium 系统化',
    period: '第 6 ～ 16 周并行推进（每周固定 4～6 小时，作为第二主线与差异化王牌）',
    status: 'planned',
    statusLabel: '独立重点模块 · 岗位差异化',
    color: '#0d9488',
    goal: '把工作中「会用 Cesium 画东西」的经验升级为「懂坐标系与投影、懂空间数据、懂 3D Tiles 规范与性能优化」的体系化能力，形成 Java 后端 + GIS/Web3D 双标签竞争力。',
    basis: '用户当前工作已涉及 Cesium、Three.js，目标岗位同时包含 GIS/Web3D/Cesium 开发；GIS 岗位的面试核心区分点在投影坐标系、数据服务标准（WMS/WFS/WMTS/XYZ）与 3D Tiles/性能优化原理。',
    outcomes: [
      '彻底分清 WGS84、CGCS2000、Web Mercator 与经纬度/平面坐标转换，熟练使用 EPSG 与 proj4',
      '掌握矢量/栅格数据、GeoJSON/Shapefile/GeoTIFF、空间索引与 OGC 服务标准差异',
      '能独立用 QGIS / GDAL / GeoServer / PostGIS 完成数据处理、入库、空间查询与服务发布切片',
      '讲透 Cesium 渲染架构、Entity 与 Primitive 取舍、坐标变换、拾取交互与自定义材质特效',
      '吃透 3D Tiles 1.0/1.1、LOD 与 SSE、倾斜摄影加载链路与大规模场景性能优化手段',
      '具备离线三维场景部署与模型轻量化完整方案经验',
    ],
    weeklyRhythm: {
      theory: '每周 2 小时阅读 GIS 基础与 Cesium/3D Tiles 专题，把公式和渲染管线画成图',
      practice: '每周 2～3 小时动手实验：用 GDAL 转换数据 → PostGIS 空间查询 → 发布服务 → Cesium 加载与交互 → 性能参数调优',
      interview: '每周自测 4～5 道 GIS/Cesium 八股，重点练「原理 + 项目中遇到的问题 + 怎么解决的」三段式回答',
    },
    deliverables: [
      '坐标系与投影转换速查手册 + 一套常用 EPSG/坐标转换代码片段',
      '一套本地 GIS 数据流水线：Shapefile/GeoTIFF → GDAL 处理 → PostGIS / GeoServer → 前端加载',
      '一个可离线运行的 Cesium 三维场景 Demo（含地形、3D Tiles、点选、图层控制与性能面板）',
      '一份三维场景性能排查清单（draw call、瓦片数、纹理内存、SSE 调优实测对比）',
    ],
    groups: [
      {
        title: 'GIS 核心基础与坐标系',
        summary: 'GIS 面试的灵魂所在，也是 90% 自学前端 GIS 的人最容易露怯的地方。',
        points: [
          { id: 'gis-concepts', name: 'GIS 基本概念与空间参考', level: '必学', priority: 'P0', deps: [], doc: '/gis/fundamentals#gis-basics', note: '地理实体、属性与空间关系、空间参考系 SRID' },
          { id: 'gis-coordinate-projection', name: 'WGS84 / CGCS2000 / Web Mercator 与投影', level: '必学', priority: 'P0', deps: ['gis-concepts'], doc: '/gis/fundamentals#projection', note: '大地坐标系 vs 投影坐标系、EPSG:4326 vs 3857、高斯克吕格带号' },
          { id: 'gis-coord-transform', name: '经纬度与平面坐标转换', level: '必学', priority: 'P0', deps: ['gis-coordinate-projection'], doc: '/gis/fundamentals#coord-convert', note: 'proj4、pyproj 与 Cesium 坐标转换实战' },
          { id: 'gis-vector-raster', name: '矢量与栅格数据（GeoJSON/SHP/GeoTIFF）', level: '必学', priority: 'P0', deps: ['gis-concepts'], doc: '/gis/fundamentals#data-models', note: '点线面拓扑、波段、分辨率、NoData 与空间元数据' },
          { id: 'gis-spatial-index-analysis', name: '空间索引与空间分析', level: '必学', priority: 'P1', deps: ['gis-vector-raster'], doc: '/gis/fundamentals#spatial-analysis', note: 'R-Tree 原理、缓冲区、叠加、相交与裁剪分析' },
          { id: 'gis-ogc-services', name: 'OGC 标准：WMS / WFS / WMTS / XYZ / TMS', level: '必学', priority: 'P0', deps: ['gis-vector-raster'], doc: '/gis/fundamentals#ogc', note: '动态出图 vs 要素查询 vs 预切瓦片；TMS 与 XYZ 原点差异' },
        ],
      },
      {
        title: 'GIS 工具链与数据处理',
        summary: '用一条完整的数据生产流水线把工具串起来学，效率最高。',
        points: [
          { id: 'gis-qgis-gdal', name: 'QGIS 与 GDAL / OGR', level: '必学', priority: 'P1', deps: ['gis-vector-raster'], doc: '/gis/tools-data#qgis-gdal', note: 'gdalwarp / gdal_translate / ogr2ogr 高频命令' },
          { id: 'gis-geoserver', name: 'GeoServer 服务发布', level: '必学', priority: 'P1', deps: ['gis-ogc-services'], doc: '/gis/tools-data#geoserver', note: '工作区、数据存储、图层发布、样式 SLD 与跨域/切片缓存' },
          { id: 'gis-postgis', name: 'PostGIS 空间查询与空间索引', level: '必学', priority: 'P0', deps: ['postgresql-basics', 'gis-spatial-index-analysis'], doc: '/gis/tools-data#postgis', note: 'geometry vs geography、ST_Intersects / ST_Distance / ST_Transform、GiST 索引' },
          { id: 'gis-tiling-terrain', name: '地理数据切片与地形数据处理', level: '必学', priority: 'P1', deps: ['gis-ogc-services'], doc: '/gis/tools-data#tiling', note: '矢量切片 MVT、栅格切片、DEM/DOM、quantized-mesh 地形瓦片' },
        ],
      },
      {
        title: 'Cesium 核心架构与交互',
        summary: '结合已有项目经验查漏补缺，重点在底层机制而非 API 背诵。',
        points: [
          { id: 'cesium-arch-scene', name: 'Cesium 架构：Viewer / Scene / Camera', level: '必学', priority: 'P0', deps: [], doc: '/gis/cesium-core#architecture', note: '渲染循环、PrimitiveCollection、帧状态与相机状态' },
          { id: 'cesium-entity-primitive', name: 'Entity 与 Primitive 取舍', level: '必学', priority: 'P0', deps: ['cesium-arch-scene'], doc: '/gis/cesium-core#entity-primitive', note: '高级数据模型 vs 底层图元、批量渲染与性能开销' },
          { id: 'cesium-datasource-imagery-terrain', name: 'DataSource / ImageryLayer / TerrainProvider', level: '必学', priority: 'P0', deps: ['cesium-arch-scene'], doc: '/gis/cesium-core#layers-terrain', note: 'GeoJSON/CZML/KML 加载、影像图层叠加与地形服务接入' },
          { id: 'cesium-3dtiles-gltf', name: '3D Tiles、glTF / GLB 与 B3DM', level: '必学', priority: 'P0', deps: ['cesium-arch-scene'], doc: '/gis/cesium-core#3dtiles-gltf', note: 'tileset.json 组织、glTF 模型格式与 B3DM 内嵌结构' },
          { id: 'cesium-coords-camera-pick', name: '坐标变换、相机控制与拾取交互', level: '必学', priority: 'P0', deps: ['gis-coord-transform', 'cesium-arch-scene'], doc: '/gis/cesium-core#coord-camera-pick', note: 'Cartesian3 / Cartographic / ENU、flyTo、scene.pick 与 pickPosition 差异' },
          { id: 'cesium-material-effect', name: '材质与视觉特效', level: '选学', priority: 'P1', deps: ['cesium-entity-primitive'], doc: '/gis/cesium-core#material-effect', note: 'Material、CustomShader、后处理与动态扩散/扫光效果' },
        ],
      },
      {
        title: '3D GIS 进阶、轻量化与性能优化',
        summary: 'Cesium 高级岗位与普通调包侠的分水岭，也是八股高频。',
        points: [
          { id: '3dtiles-spec-lod-sse', name: '3D Tiles 规范、1.0 与 1.1 差异、LOD 与 SSE', level: '必学', priority: 'P0', deps: ['cesium-3dtiles-gltf'], doc: '/gis/cesium-advanced#lod-sse', note: 'SSE = (geometricError * screenHeight) / (distance * 2 * tan(fov/2))' },
          { id: '3d-photogrammetry-reconstruction', name: '倾斜摄影、无人机三维重建与点云', level: '必学', priority: 'P1', deps: ['gis-vector-raster'], doc: '/gis/cesium-advanced#reconstruction', note: '倾斜摄影建模流程、空三、OSGB 数据结构与点云分类' },
          { id: '3d-formats-pipeline', name: 'OSGB / OBJ / PLY / LAS 格式与转换', level: '必学', priority: 'P1', deps: ['3d-photogrammetry-reconstruction'], doc: '/gis/cesium-advanced#formats', note: '用工具链将原始数据转为 3D Tiles 的标准流程' },
          { id: '3d-crs-model-transform', name: '模型坐标与地理坐标转换、空间裁剪', level: '必学', priority: 'P1', deps: ['gis-coordinate-projection', 'cesium-coords-camera-pick'], doc: '/gis/cesium-advanced#model-transform', note: '4x4 矩阵、ENU 局部坐标系放置模型、ClippingPlanes' },
          { id: '3d-lightweight', name: '三维模型轻量化（Draco / KTX2 / meshopt）', level: '必学', priority: 'P1', deps: ['3d-formats-pipeline'], doc: '/gis/cesium-advanced#lightweight', note: '几何压缩、纹理压缩、合并 Draw Call 与精简材质' },
          { id: 'cesium-perf-preload-offline', name: '大规模场景优化、预加载与离线部署', level: '必学', priority: 'P0', deps: ['3dtiles-spec-lod-sse'], doc: '/gis/cesium-advanced#perf-offline', note: 'maximumScreenSpaceError、cacheBytes、预加载策略与纯内网服务' },
        ],
      },
      {
        title: '空间数据库进阶、3DGS 与 BIM 前沿',
        summary: '面向中高级 WebGIS/三维岗位补充的空间计算与 2026 年新型三维数据能力。',
        points: [
          { id: 'gis-postgis-advanced', name: 'PostGIS 拓扑/BRIN 索引/空间聚类与 pgRouting', level: '进阶', priority: 'P1', deps: ['gis-postgis'], doc: '/gis/postgis-spatial-analysis#postgis-topology', note: '超大几何 ST_Subdivide、BRIN vs GiST、路径规划与等时圈' },
          { id: 'gis-vector-tiles-maplibre', name: 'MVT 矢量切片调优与 MapLibre GL JS', level: '必学', priority: 'P1', deps: ['gis-ogc-services', 'gis-tiling-terrain'], doc: '/gis/postgis-spatial-analysis#vector-tiles-mvt', note: 'Tippecanoe 抽稀参数、MapLibre 样式表达式与渲染管线' },
          { id: 'gis-terrain-hydro', name: 'DEM 地形分析、通视与水文分析', level: '进阶', priority: 'P2', deps: ['gis-tiling-terrain'], doc: '/gis/postgis-spatial-analysis#terrain-hydro-analysis', note: '坡度坡向、视域分析、填洼与汇水网络提取' },
          { id: 'gis-3dgs-spz', name: '3D 高斯泼溅（3DGS）原理与 KHR_gaussian_splatting / SPZ', level: '进阶', priority: 'P1', deps: ['cesium-3dtiles-gltf', '3d-lightweight'], doc: '/gis/spatial-3d-formats#gaussian-splatting-theory', note: '协方差/球谐函数、对比 NeRF、SPZ 压缩流式加载与 CustomShader' },
          { id: 'gis-copc-i3s', name: 'COPC 激光点云与 I3S/SLPK 互操作', level: '进阶', priority: 'P2', deps: ['gis-3dtiles-gltf'], doc: '/gis/spatial-3d-formats#copc-pointcloud', note: 'COPC 八叉树超大数据懒加载、I3S 与 3D Tiles 差异' },
          { id: 'gis-bim-metadata', name: 'BIM/CAD 工作流、构件元数据与单体化', level: '进阶', priority: 'P1', deps: ['3dtiles-spec-lod-sse'], doc: '/gis/bim-digital-twin-frontier#ext-structural-metadata', note: 'EXT_structural_metadata、IFC/Revit 转换、版本对比与四种单体化方案' },
          { id: 'gis-feature-layers-3dtiles2', name: 'CesiumJS 1.148 featureLayers 与 3D Tiles 2.0', level: '进阶', priority: 'P2', deps: ['cesium-datasource-imagery-terrain', '3dtiles-spec-lod-sse'], doc: '/gis/bim-digital-twin-frontier#feature-layers-1148', note: '按要素集显隐、3D Tiles 2.0 矢量瓦片与非地球椭球、高精度坐标' },
          { id: 'gis-web-perf-profiling', name: 'Web 空间性能剖析（Worker / OffscreenCanvas / GPU）', level: '进阶', priority: 'P1', deps: ['cesium-arch-scene', 'cesium-perf-preload-offline'], doc: '/gis/web-spatial-perf#cpu-vs-gpu-profiling', note: 'Transferable 零拷贝、CPU 遍历 vs GPU 填充率瓶颈定位工具链' },
        ],
      },
    ],
    relatedLinks: [
      { text: 'GIS 基础知识', link: '/gis/fundamentals' },
      { text: 'GIS 工具与 PostGIS', link: '/gis/tools-data' },
      { text: 'Cesium 核心原理', link: '/gis/cesium-core' },
      { text: '3D 进阶与性能优化', link: '/gis/cesium-advanced' },
      { text: 'PostGIS 空间分析与 MapLibre', link: '/gis/postgis-spatial-analysis' },
      { text: '3DGS / COPC 新型三维格式', link: '/gis/spatial-3d-formats' },
      { text: 'BIM 与 3D Tiles 2.0 前沿', link: '/gis/bim-digital-twin-frontier' },
      { text: 'GIS / Cesium 面试八股', link: '/interview/gis-cesium/gis-basics' },
    ],
  },
  {
    id: 'stage-5',
    number: 5,
    title: '阶段五：AI Agent 工程化开发',
    shortTitle: 'AI Agent 工程实践',
    period: '第 14 ～ 20 周（在前四阶段基本成型后集中突破，日常可先保持认知输入）',
    status: 'later',
    statusLabel: '第二曲线 · 聚焦应用工程',
    color: '#ea580c',
    goal: '避开重数学的机器学习理论，聚焦「大模型应用开发 + Agent 工程实践」，能独立做出有 RAG、工具调用与工作流的真实 AI 应用。',
    basis: '用户希望逐步学习 AI Agent 开发，明确不以机器学习/深度学习数学理论为主线；AI 工程化能力也是当前后端与全栈岗位的明显加分项。',
    outcomes: [
      '能使用 Python 或 Java（Spring AI / LangChain4j）调用主流大模型 API，处理流式输出与 Token 成本',
      '掌握 Prompt 结构化设计、Few-shot、结构化 JSON 输出与输出校验纠错',
      '彻底理解 Function Calling / Tool Calling 调用闭环，能封装安全可靠的自定义工具',
      '能独立搭建一条 RAG 链路：文档切分 → Embedding → 向量库 → 检索/混合检索 → 重排 → 生成与评估',
      '掌握 ReAct / Plan-and-Execute Agent 工作流、MCP 协议、多 Agent 协作基本模式',
    ],
    weeklyRhythm: {
      theory: '学习 LLM 基础概念、Agent 架构模式与 MCP 规范，关注工程约束（延迟、幻觉、上下文窗口）',
      practice: '从「GIS 规范/空间数据知识库问答 RAG」切入做实战项目，再扩展一个可查询 PostGIS/调用空间分析工具的 GIS Agent',
      interview: '准备 RAG 调优、Function Calling 原理、Agent 可控性与评估等高频 AI 应用面试题',
    },
    deliverables: [
      '一个带引用来源的垂直知识库 RAG 问答系统（含切分策略与检索效果对比）',
      '一个支持 Function Calling / MCP 调用数据库查询与坐标转换工具的 Agent Demo',
      '一份 Agent 项目工程化清单（超时重试、限流降级、Token 成本统计与效果评估集）',
    ],
    groups: [
      {
        title: '大模型调用与工具使用',
        summary: '先把模型当成「不稳定的外部服务」来对待，做好结构化约束与容错。',
        points: [
          { id: 'ai-python-basic', name: 'Python 应用开发基础（够用即可）', level: '必学', priority: 'P1', deps: [], doc: '/ai/fundamentals#python-basics', note: '虚拟环境、包管理、类型注解、asyncio 异步基础' },
          { id: 'ai-llm-basics', name: '大模型基础：Token、上下文与采样参数', level: '必学', priority: 'P0', deps: ['ai-python-basic'], doc: '/ai/fundamentals#llm-basics', note: 'Temperature、Top-p、上下文窗口、流式 SSE 输出' },
          { id: 'ai-prompt-engineering', name: 'Prompt Engineering 与结构化输出', level: '必学', priority: 'P0', deps: ['ai-llm-basics'], doc: '/ai/fundamentals#prompt', note: 'System Prompt、Few-shot、JSON Schema 约束与校验重试' },
          { id: 'ai-function-tool-calling', name: 'Function Calling 与 Tool Calling', level: '必学', priority: 'P0', deps: ['ai-prompt-engineering'], doc: '/ai/fundamentals#tool-calling', note: 'Schema 描述、模型决策、业务代码执行、结果回填闭环' },
        ],
      },
      {
        title: 'RAG 与检索增强',
        summary: '企业落地最多、面试最常问的 AI 应用形态。',
        points: [
          { id: 'ai-embedding', name: 'Embedding 向量表示', level: '必学', priority: 'P0', deps: ['ai-llm-basics'], doc: '/ai/rag-agent#embedding', note: '语义相似度、余弦距离与向量归一化' },
          { id: 'ai-vector-db', name: '向量数据库与索引', level: '必学', priority: 'P1', deps: ['ai-embedding'], doc: '/ai/rag-agent#vector-db', note: 'Milvus / Qdrant / pgvector 选型与 HNSW 索引概念' },
          { id: 'ai-rag-pipeline', name: 'RAG 完整链路与调优评估', level: '必学', priority: 'P0', deps: ['ai-embedding'], doc: '/ai/rag-agent#rag', note: '切分重叠、元数据过滤、混合检索（BM25+向量）、Rerank 与幻觉抑制' },
        ],
      },
      {
        title: 'Agent 原理、MCP 与工程化',
        summary: '理解 Agent 循环本质，不迷信框架黑盒；优先掌握单 Agent + 工作流，再了解多 Agent。',
        points: [
          { id: 'ai-agent-principle', name: 'Agent 工作原理与 ReAct 循环', level: '必学', priority: 'P0', deps: ['ai-function-tool-calling'], doc: '/ai/rag-agent#agent-loop', note: 'Thought → Action → Observation 循环与终止条件控制' },
          { id: 'ai-agent-workflow', name: 'Agent 工作流（顺序/分支/并行/循环状态）', level: '必学', priority: 'P1', deps: ['ai-agent-principle'], doc: '/ai/rag-agent#workflow', note: '确定流程用工作流，开放探索用自主 Agent 的取舍' },
          { id: 'ai-mcp', name: 'MCP 协议（Model Context Protocol）', level: '必学', priority: 'P0', deps: ['ai-function-tool-calling'], doc: '/ai/rag-agent#mcp', note: 'Host / Client / Server、Tools / Resources / Prompts、stdio 与 Streamable HTTP' },
          { id: 'ai-langchain-langgraph', name: 'LangChain / LangGraph 与 Java 生态方案', level: '选学', priority: 'P1', deps: ['ai-agent-workflow'], doc: '/ai/rag-agent#frameworks', note: '图状态机思维；后端岗位可同步了解 Spring AI / LangChain4j' },
          { id: 'ai-multi-agent', name: '多 Agent 协作模式', level: '选学', priority: 'P2', deps: ['ai-agent-workflow'], doc: '/ai/rag-agent#multi-agent', note: 'Supervisor / 分工协作适用场景与通信成本问题，避免过度设计' },
          { id: 'ai-production', name: 'AI 应用工程化（评估/安全/成本/可观测）', level: '进阶', priority: 'P1', deps: ['ai-rag-pipeline', 'ai-mcp'], doc: '/ai/rag-agent#production', note: 'Prompt 注入防护、工具权限隔离、评测集与链路追踪' },
        ],
      },
      {
        title: '上下文工程、Agent Skills 与 MCP 2026 新规范',
        summary: '2026 年 Agent 岗面试新增高频区：上下文管理、渐进式技能加载与最新协议规范。',
        points: [
          { id: 'ai-context-engineering', name: '上下文工程四策略与压缩预算', level: '必学', priority: 'P0', deps: ['ai-llm-basics', 'ai-rag-pipeline'], doc: '/ai/context-memory-skills#context-engineering', note: 'Write/Select/Compress/Isolate、观察掩码、摘要压缩与 Token 预算控制' },
          { id: 'ai-memory-system', name: '记忆系统：三类长期记忆与冲突遗忘', level: '进阶', priority: 'P1', deps: ['ai-context-engineering'], doc: '/ai/context-memory-skills#memory-system', note: '语义/情景/程序性记忆、写入冲突解决与混合存储' },
          { id: 'ai-agent-skills', name: 'Agent Skills 规范与渐进式披露', level: '必学', priority: 'P0', deps: ['ai-context-engineering'], doc: '/ai/context-memory-skills#agent-skills', note: 'SKILL.md frontmatter、scripts/references、Skills vs MCP vs Function Calling 边界' },
          { id: 'ai-mcp-tasks-security', name: 'MCP 2025-11-25 与 2026-07-28 演进、Tasks 与 OAuth', level: '进阶', priority: 'P1', deps: ['ai-mcp'], doc: '/ai/mcp-advanced#mcp-version-evolution', note: 'Tasks 转官方扩展、MRTR 无状态交互、URL Elicitation、CIMD 与防令牌透传' },
          { id: 'ai-reliable-agent-routing', name: '长任务可靠性、HITL 与模型路由', level: '必学', priority: 'P1', deps: ['ai-agent-workflow'], doc: '/ai/context-memory-skills#reliable-agent', note: '中断恢复、幂等重试、循环指纹检测、大小模型分级路由与降级链' },
        ],
      },
      {
        title: '进阶 RAG、多模态与 Java AI 落地',
        summary: '从 Demo 级向量检索升级到 GraphRAG/Agentic RAG，并用 Spring AI 接入 Java 业务系统。',
        points: [
          { id: 'ai-agentic-graphrag', name: 'Agentic RAG、CRAG 与 GraphRAG', level: '进阶', priority: 'P1', deps: ['ai-rag-pipeline'], doc: '/ai/rag-advanced-multimodal#agentic-rag', note: '多轮检索反思、CRAG 纠错触发器、社区摘要解决全局问题与 LightRAG 对比' },
          { id: 'ai-multimodal-rag', name: '多模态 RAG、ColPali 视觉检索与 BGE-M3', level: '进阶', priority: 'P2', deps: ['ai-rag-pipeline'], doc: '/ai/rag-advanced-multimodal#multimodal-rag', note: '免 OCR 文档页面检索、BGE-M3 稠密+稀疏+多向量与微调' },
          { id: 'ai-rag-eval-code', name: '混合检索 RRF 代码与自动化评测流水线', level: '必学', priority: 'P1', deps: ['ai-rag-pipeline'], doc: '/ai/rag-advanced-multimodal#hybrid-rrf-code', note: '可运行的 RRF 融合实现、Faithfulness 评测与回归测试集门禁' },
          { id: 'ai-spring-ai', name: 'Spring AI 2.x / 1.x：ChatClient、Advisor 与 MCP', level: '进阶', priority: 'P1', deps: ['springboot-autoconfig', 'ai-function-tool-calling'], doc: '/ai/java-ai-spring-ai#spring-ai-chatclient', note: 'Flux 流式、Advisor 链、@Tool 注解、VectorStore 对接 pgvector、Boot 4 版本选择' },
          { id: 'ai-java-python-coding-agent', name: 'Java+Python AI 微服务架构与编码 Agent 工作流', level: '进阶', priority: 'P2', deps: ['ai-spring-ai'], doc: '/ai/java-ai-spring-ai#java-python-architecture', note: 'Java 业务后端调 Python AI 服务流式转发、AGENTS.md 与测试闭环驱动编码' },
        ],
      },
    ],
    relatedLinks: [
      { text: 'LLM 基础与工具调用', link: '/ai/fundamentals' },
      { text: 'RAG、Agent 与 MCP 笔记', link: '/ai/rag-agent' },
      { text: '上下文工程与 Skills', link: '/ai/context-memory-skills' },
      { text: 'MCP 2026 新规范深入', link: '/ai/mcp-advanced' },
      { text: 'Spring AI 与 Java 落地', link: '/ai/java-ai-spring-ai' },
      { text: 'AI Agent 面试八股', link: '/interview/frontend-ai/ai-agent' },
      { text: 'AI + GIS 创新项目实战', link: '/projects/ai-gis-agent' },
    ],
  },
  {
    id: 'stage-6',
    number: 6,
    title: '阶段六：综合项目、简历优化与面试冲刺',
    shortTitle: '综合项目与面试冲刺',
    period: '第 18 ～ 24 周（冲刺期集中 3～4 周，日常穿插模拟面试）',
    status: 'later',
    statusLabel: '求职收口 · 用作品证明能力',
    color: '#dc2626',
    goal: '将前五个阶段的学习成果收敛为「2 个有深度的简历项目 + 1 套自我介绍的叙事主线 + 稳定的模拟面试通过率」。',
    basis: '结合用户 4～6 个月跳槽窗口期与 8K～12K 目标薪资：靠「Java 后端扎实 + GIS/Cesium 经验差异化」组合求职，比纯卷通用 CRUD 更具竞争力。',
    outcomes: [
      '形成 1 个主项目（Java 后端 + GIS 空间数据服务）和 1 个亮点项目（高并发业务模块或 AI+GIS Agent），全部能本地/服务器演示',
      '简历每条项目描述遵循 STAR/量化原则，只写自己真正做过、经得起 3 层追问的内容，不编造指标',
      'Java 核心八股与 GIS/Cesium 核心八股「已掌握」比例达到 85% 以上，剩余标记「待复习」定期回顾',
      '完成至少 3 轮全真模拟面试（自我介绍 → 项目深挖 → 八股 → 算法手撕 → 反问）',
    ],
    weeklyRhythm: {
      theory: '不再大面积学新知识，只针对面试暴露的盲区回看笔记与错题',
      practice: '打磨项目 README、架构图、部署文档与可访问 Demo；把踩坑经历整理成 5～8 个 STAR 故事',
      interview: '每周 2 次模拟面试 + 1 次复盘；保持每天 1～2 道算法保持手感；针对性投递并记录面试反馈',
    },
    deliverables: [
      '定稿中文简历（一页纸）与针对不同岗位方向（Java 后端版 / GIS 开发版）的两个微调版本',
      '两个项目的完整 GitHub/Gitee 仓库（含架构图、ER 图、核心代码说明与启动文档）',
      '模拟面试问题清单与复盘记录表',
    ],
    groups: [
      {
        title: '项目作品与简历打磨',
        summary: '真实性第一：把自己的真实工作项目讲深，比虚构项目更加分。',
        points: [
          { id: 'proj-main-backend', name: '主项目一：Java 后端 + 空间信息服务', level: '必学', priority: 'P0', deps: ['spring-security-jwt', 'mybatis-mybatisplus', 'gis-postgis', 'gis-geoserver'], doc: '/projects/spatial-platform', note: '权限、空间数据管理、服务发布对接、缓存与消息队列全链路' },
          { id: 'proj-highlight', name: '亮点项目二：高并发模块或 AI+GIS Agent', level: '选学', priority: 'P1', deps: ['redis-cache-problems', 'mq-reliability-idempotent'], doc: '/projects/high-concurrency', note: '二选一或合并为同一项目的两个亮点模块，简历更易讲透' },
          { id: 'resume-storytelling', name: '简历结构与 STAR 项目叙事', level: '必学', priority: 'P0', deps: [], doc: '/projects/resume-guide', note: '背景-任务-行动-结果；真实可溯源的数据指标与难点复盘' },
        ],
      },
      {
        title: '前端工程体系补强（按需穿插学习，支撑联调与 GIS 前端岗）',
        summary: '面向全栈协同与 GIS 开发岗的前端进阶知识链，不必挤占后端 P0 时间。',
        points: [
          { id: 'fe-js-ts-core', name: 'JS/浏览器原理与 TypeScript 工程类型安全', level: '必学', priority: 'P1', deps: [], doc: '/frontend/core-browser#event-loop', note: 'Event Loop、闭包与 this、TS 泛型收窄与泛型请求封装' },
          { id: 'fe-ts-advanced', name: 'TS 类型体操与 tsgo / TypeScript 7 现状', level: '进阶', priority: 'P2', deps: ['fe-js-ts-core'], doc: '/frontend/ts-engineering#infer-and-conditional', note: 'infer、条件类型、模板字面量与工具类型手写源码' },
          { id: 'fe-vue-core', name: 'Vue 3 组合式 API、Router 与 Pinia', level: '必学', priority: 'P1', deps: ['fe-js-ts-core'], doc: '/frontend/vue-engineering#vue-3-响应式原理与-api', note: 'ref/reactive、watch/computed、组件通信与状态管理' },
          { id: 'fe-vue-internals', name: 'Vue 3 编译优化、Block Tree 与 Vapor Mode', level: '进阶', priority: 'P2', deps: ['fe-vue-core'], doc: '/frontend/vue-advanced#compiler-and-block-tree', note: 'patchFlag 与静态提升、手写 mini 响应式、markRaw 防代理、Vapor' },
          { id: 'fe-build-pnpm-vite8', name: 'pnpm 寻址原理、Vite 8 Rolldown 与微前端', level: '进阶', priority: 'P1', deps: ['fe-vue-core'], doc: '/frontend/engineering-build#package-managers', note: '硬链接与幽灵依赖、Tree Shaking、模块联邦与 CSS 工程' },
          { id: 'fe-net-security-ssr', name: '前端安全（XSS/CSRF/CSP）、V8 内存与 SSR', level: '进阶', priority: 'P1', deps: ['net-http-https', 'fe-js-ts-core'], doc: '/frontend/browser-sec-ssr#web-security-deep', note: 'CSP、SameSite 与 XSS/CSRF 区别、V8 GC 内存泄漏、SSR hydrate' },
          { id: 'fe-perf-network', name: 'Axios 无感刷新、SSE/WebSocket 与前端性能', level: '必学', priority: 'P1', deps: ['fe-net-security-ssr'], doc: '/frontend/network-perf', note: 'Token 并发刷新、长列表渲染、Core Web Vitals 与 AI 流式前端' },
        ],
      },
      {
        title: '查漏补缺与模拟面试',
        summary: '用网站内置的面试专区做闭环管理：未掌握 → 待复习 → 已掌握。',
        points: [
          { id: 'mock-java-basics', name: 'Java / 数据库 / 网络八股闭环', level: '必学', priority: 'P0', deps: ['java-hashmap', 'concurrent-threadpool', 'spring-transaction', 'mysql-transaction-lock', 'net-tcp-udp'], doc: '/interview/', note: '目标：看到题目 10 秒内组织出结构化回答提纲' },
          { id: 'mock-gis-cesium', name: 'GIS / Cesium 八股与项目追问闭环', level: '必学', priority: 'P0', deps: ['gis-coordinate-projection', 'gis-ogc-services', 'cesium-entity-primitive', '3dtiles-spec-lod-sse'], doc: '/interview/gis-cesium/gis-basics', note: '把八股答案中的技术细节与自己做过的项目场景绑定' },
          { id: 'mock-algorithm-coding', name: '手撕算法与线上 coding 保持手感', level: '必学', priority: 'P0', deps: ['algo-two-pointer-dp'], doc: '/cs-basics/algorithm#面试策略', note: '先暴力解再优化、边说思路边写边界条件与测试用例' },
          { id: 'mock-full-interview', name: '完整模拟面试与复盘机制', level: '必学', priority: 'P0', deps: ['mock-java-basics', 'mock-gis-cesium'], doc: '/interview/frontend-ai/frontend#mock-tips', note: '录音回放检查语速/逻辑词/是否有「嗯啊然后」口头禅' },
        ],
      },
    ],
    relatedLinks: [
      { text: '项目一：空间信息综合服务平台', link: '/projects/spatial-platform' },
      { text: '简历编写与表达指南', link: '/projects/resume-guide' },
      { text: '面试冲刺专区', link: '/interview/' },
    ],
  },
]

export const domainCards: DomainCard[] = [
  {
    id: 'java',
    name: 'Java 后端开发',
    en: 'Java Backend',
    badge: '主线 P0',
    color: '#2563eb',
    summary: '从 Java 核心、并发与 JVM 到 Spring Boot、MySQL、Redis、MQ 与系统设计，形成完整后端求职竞争力。',
    href: '/java/',
    tags: ['Spring Boot', 'JVM 并发', 'MySQL', 'Redis', 'MQ'],
    docCountLabel: '10 篇专题精讲 + 7 套分专题八股',
    priorityLabel: '第一主线',
    stageLabel: '阶段一 · 阶段二 · 阶段三',
  },
  {
    id: 'gis',
    name: 'GIS 与 Cesium',
    en: 'GIS & 3D Web',
    badge: '重点新增 · 独立模块',
    color: '#0d9488',
    summary: '坐标系与投影、OGC 标准、GDAL/GeoServer/PostGIS 工具链、Cesium 渲染与交互、3D Tiles 规范与大规模场景优化。',
    href: '/gis/',
    tags: ['坐标系投影', 'PostGIS', 'Cesium', '3D Tiles', '倾斜摄影'],
    docCountLabel: '8 篇专题精讲 + 6 套分专题八股',
    priorityLabel: '差异化王牌',
    stageLabel: '阶段四（与主线并行）',
  },
  {
    id: 'cs-basics',
    name: '计算机基础与八股',
    en: 'CS Fundamentals',
    badge: '面试地基 P0',
    color: '#4f46e5',
    summary: '数据结构与算法、操作系统、计算机网络、HTTP/TCP、Linux、Git、设计模式与高频面试题合集。',
    href: '/cs-basics/',
    tags: ['算法套路', 'TCP/HTTP', 'OS', 'Linux', '设计模式'],
    docCountLabel: '5 篇专题精讲 + 4 套基础与算法八股',
    priorityLabel: '贯穿全程',
    stageLabel: '阶段一 · 阶段六',
  },
  {
    id: 'frontend',
    name: '前端开发',
    en: 'Frontend Engineering',
    badge: '工作协同与加分',
    color: '#0891b2',
    summary: 'HTML/CSS/JS、TypeScript、Vue 3 / Router / Pinia / Vite、浏览器原理、WebSocket 与性能优化、前端八股。',
    href: '/frontend/',
    tags: ['Vue 3', 'TypeScript', 'Pinia', '工程化', '性能优化'],
    docCountLabel: '7 篇专题笔记 + 4 套前端八股',
    priorityLabel: '按需补强',
    stageLabel: '工作日常 + 面试查缺',
  },
  {
    id: 'ai',
    name: 'AI 与 Agent 开发',
    en: 'AI & Agent Engineering',
    badge: '第二成长曲线',
    color: '#ea580c',
    summary: 'Python 基础、大模型调用、Prompt 与结构化输出、Function Calling、RAG、向量数据库、Agent 工作流与 MCP。',
    href: '/ai/',
    tags: ['RAG', 'Function Calling', 'MCP', 'Agent 工作流', '工程化'],
    docCountLabel: '6 篇工程向笔记 + 4 套 AI 八股',
    priorityLabel: '后期重点',
    stageLabel: '阶段五',
  },
  {
    id: 'projects',
    name: '项目实战与求职冲刺',
    en: 'Projects & Career',
    badge: '成果沉淀',
    color: '#dc2626',
    summary: '结合 Java 后端、GIS 三维与 AI Agent 的综合项目设计、简历打磨方法与全真模拟面试清单。',
    href: '/projects/',
    tags: ['空间信息平台', '高并发实战', 'AI+GIS Agent', '简历优化'],
    docCountLabel: '3 个项目方案 + 简历指南',
    priorityLabel: '冲刺收口',
    stageLabel: '贯穿全程 · 阶段六收口',
  },
]

/** 扁平知识点索引，供面试题关联跳转与依赖解析使用 */
export interface KnowledgeIndexItem {
  id: string
  name: string
  level: string
  priority: string
  deps: string[]
  doc?: string
  stageId: string
  stageNumber: number
}

export const knowledgeIndex: Record<string, KnowledgeIndexItem> = {}
export const allPoints: (KnowledgePoint & { stageId: string; stageNumber: number })[] = []

for (const stage of stages) {
  for (const group of stage.groups) {
    for (const point of group.points) {
      knowledgeIndex[point.id] = {
        id: point.id,
        name: point.name,
        level: point.level,
        priority: point.priority,
        deps: point.deps,
        doc: point.doc,
        stageId: stage.id,
        stageNumber: stage.number,
      }
      allPoints.push({ ...point, stageId: stage.id, stageNumber: stage.number })
    }
  }
}

/** 反向依赖：某个知识点被哪些后续知识点依赖 */
export const dependentsIndex: Record<string, string[]> = {}
for (const p of allPoints) {
  for (const dep of p.deps) {
    dependentsIndex[dep] = dependentsIndex[dep] || []
    dependentsIndex[dep].push(p.id)
  }
}
