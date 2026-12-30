---
title: 微服务治理进阶：Spring Cloud Alibaba、Seata、Nacos、Sentinel 与链路追踪
updated: '2026-12-30'
description: Spring Cloud / Spring Cloud Alibaba 与 Spring Boot 版本对应矩阵；Nacos 2.x gRPC 长连接、CP/AP 一致性与配置监听；Sentinel 滑动窗口与熔断降级规则；OpenFeign / RestClient 负载均衡；Seata AT/TCC/Saga 源码级原理与脏写防护；OpenTelemetry + Micrometer Tracing 分布式链路追踪。
---

微服务入门概念（服务发现、网关、CAP/BASE、限流熔断入门）见 [中间件与微服务基础笔记](/java/middleware#microservices) 和 [限流熔断基础](/java/middleware#resilience)，分布式事务通用方案见 [分布式事务基础](/java/middleware#distributed-tx)。本文聚焦组件真实运行机制、版本矩阵与生产级配置细节。

## Spring Cloud 与 Spring Cloud Alibaba 版本对应 {#spring-cloud-versions}

### 版本命名与 BOM 依赖管理

Spring Cloud 采用「地铁线路站名」大版本（如 Hoxton、Greenwich）及后续日历版本（`2021.0.x`、`2022.0.x`、`2023.0.x`、`2025.0.x`），每个 Spring Cloud 大版本严格绑定特定 Spring Boot 小版本区间；Spring Cloud Alibaba（SCA）版本号规则为 `<Spring Cloud 大版本号>.<SCA 第3段>.<SCA 第4段>`，同时内部管理 Nacos Client、Sentinel、Seata、RocketMQ 客户端版本。

核心兼容矩阵（以官方发布说明核实为准）：

| Spring Cloud Alibaba 版本分支 / 代表版本 | 对应 Spring Cloud 版本 | 对应 Spring Boot 版本 | 备注（JDK / 内置组件） |
| --- | --- | --- | --- |
| 2.2.x（如 2.2.10-RELEASE） | Hoxton.SR12 | 2.2.x ~ 2.3.x | JDK 8 老项目维护分支 |
| 2021.0.5.0 / 2021.0.6.2 | Spring Cloud 2021.0.x（如 2021.0.5） | 2.6.x（如 SCA 2021.0.5.0 官方配 Boot 2.6.13） | JDK 8，适配 Spring Cloud 2021.0 |
| 2022.0.0.0-RC2 / 2022.0.0.0 | Spring Cloud 2022.0.0 | 3.0.x（如 3.0.2） | JDK 17 起步，`jakarta.*` 迁移节点 |
| **2023.0.x**（如 2023.0.1.0、2023.0.3.2） | Spring Cloud **2023.0.x** | **3.2.x**（2023.0.1.0 官方配 Boot 3.2.4；2023.0.3.2 常配 3.2.12） | JDK 17+，SCA 2023.0.1.0 管理 Nacos 2.3.2、Sentinel 1.8.6、Seata 2.0.0（社区 2023.0.3.2 升级 Nacos 至 2.4.x、Sentinel 1.8.8） |
| **2025.0.x**（如 2025.0.0.0） | Spring Cloud **2025.0.x** | **3.5.x**（如 3.5.0） | JDK 17+，适配 Boot 3.5 与 Spring Cloud 2025.0 |
| Spring Cloud 2025.1.x（官方 Spring Cloud） | Spring Cloud 2025.1.x | Spring Boot **4.0.x / 4.1.x** | 截至 Boot 4 GA 初期，SCA 传统分支仍主要面向 Boot 3.5/3.2，Boot 4 需核实 SCA 专门的适配分支，不能强套 2025.0.x |

Maven 正确引入姿势：三个 BOM 用 `<dependencyManagement>` + `<type>pom</type><scope>import</scope>` 按 Boot → Cloud → Alibaba 顺序导入（或只指定各自 `version` 属性交给父 pom 仲裁），子模块不要手写组件版本号以免子依赖传递冲突（如 classpath 出现两个不同版本的 `nacos-client` 导致 gRPC 序列化类 `NoSuchMethodError`）。

```xml
<properties>
    <spring-boot.version>3.5.0</spring-boot.version>
    <spring-cloud.version>2025.0.0</spring-cloud.version>
    <spring-cloud-alibaba.version>2025.0.0.0</spring-cloud-alibaba.version>
</properties>
<dependencyManagement>
    <dependencies>
        <dependency>
            <groupId>org.springframework.boot</groupId>
            <artifactId>spring-boot-dependencies</artifactId>
            <version>${spring-boot.version}</version>
            <type>pom</type><scope>import</scope>
        </dependency>
        <dependency>
            <groupId>org.springframework.cloud</groupId>
            <artifactId>spring-cloud-dependencies</artifactId>
            <version>${spring-cloud.version}</version>
            <type>pom</type><scope>import</scope>
        </dependency>
        <dependency>
            <groupId>com.alibaba.cloud</groupId>
            <artifactId>spring-cloud-alibaba-dependencies</artifactId>
            <version>${spring-cloud-alibaba.version}</version>
            <type>pom</type><scope>import</scope>
        </dependency>
    </dependencies>
</dependencyManagement>
```

## Nacos 2.x 架构、CP/AP 与长连接机制 {#nacos-internals}

### 注册中心：1.x HTTP 短轮询 vs 2.x gRPC 长连接

Nacos 1.x 客户端做服务发现时通过 HTTP 接口定时向 Nacos Server 拉取实例列表（默认 10 秒一次定时 `poll` 拉取对比 MD5 是否变化），并每 5 秒发送一次 HTTP 心跳维持临时实例健康。

Nacos 2.x 架构重构：客户端（Java Client 内部基于 Netty 封装的 gRPC 长连接，`RPC Client`）与服务端建立持久 gRPC 连接（默认服务端主端口 8848 偏移 +1000 即 **9848** 用于客户端 gRPC，+1001 即 **9849** 用于服务端集群间 gRPC 通信——因此部署 Docker/K8s 时只开 8848 不开 9848 是 Nacos 2.x 最常见的连接超时根因！）。

```text
Nacos Client (2.x)                                Nacos Server (2.x)
   |                                                    |
   |--- gRPC 双向流 (TCP 长连接, 端口 9848) ------------> |  记录连接元数据 ConnectionMeta
   |--- 服务注册 (Request, UDP报文废弃) ---------------> |  写入实例元数据，触发 PushService
   |<-- 连接建立推送变更 (PushCallback 反向调用) ------- |  服务端主动推送实例列表变更，毫秒级生效
   |--- 连接保活：底层 gRPC KeepAlive + 主动健康检查 ----> |  若连接断开主动标记不健康/摘除临时实例
```

- 实例分临时实例（`ephemeral = true`，默认）与持久实例（`ephemeral = false`）：
  - **临时实例**：客户端通过 gRPC 长连接注册并维持活性，一旦客户端进程崩溃或网络断开导致 gRPC 连接断开，服务端检测到连接断开即**主动摘除实例**（无需等客户端主动注销）。对应 AP 模式。
  - **持久实例**：服务端主动发起 TCP/HTTP 健康检查（默认端口探测）判定实例存活，即使客户端连接断开，实例也不会被立即摘除（除非健康检查失败）。对应 CP 模式。
- 2.x 客户端依然保留对 1.x Server 的兼容逻辑与 HTTP 降级路径，若连接 9848 失败会报 `Server check fail, please check server 127.0.0.1 ,port 9848 is available`。

### Nacos 一致性协议：Distro vs Raft

Nacos 同时支持 AP 和 CP，按服务/数据维度动态选择一致性协议（核心判断依据：`ephemeral` 属性）：
- **临时实例 → AP → Distro 协议（阿里自研，类 Eureka Peer-to-Peer）**：
  - 每个 Nacos 节点都可以处理写请求，写入本机内存后通过异步方式将数据同步给其他节点（最终一致性），同时对每个本机负责的实例数据定期与其他节点校验数据哈希（Data checksum），发现不一致时从其他节点拉取数据修复（自愈合并）。
  - **路由分片（ responsible 节点归属）**：对实例 key 做哈希取模把数据归属到某个特定 Nacos 节点负责对外同步，写请求若落到非负责节点，先本机处理再异步路由转发/同步给负责节点，减少脑裂冲突；配合租约（lease）超时剔除。
- **持久实例 / 服务元数据 → CP → JRaft（SOFAJRaft）**：基于 Raft 共识算法实现强一致性（Leader 选举 + 日志多数派复制提交），适合配置元数据、持久化注册信息，集群过半节点存活才能对外提供写服务。

### Nacos 配置中心：长轮询保留与 gRPC 推送、动态刷新原理

配置中心与注册中心机制不同：
- Nacos 1.x 配置中心用 **HTTP 长轮询（Long Polling）**：客户端发起 POST `/v1/cs/configs/listener`，将关心的 dataId/group 及其 MD5 打包发给服务端；服务端收到后不立即返回，而是把请求挂起（DeferredResult）并开启 **29.5 秒** 定时器，期间服务端每 10ms 对比一次配置 MD5，一旦变更立刻唤醒返回变更的 dataId，客户端拿到变更列表后再发起 GET 拉取配置详情。若 29.5 秒无变化返回空响应，客户端立刻发起下一轮。
- Nacos 2.x 配置中心走 **gRPC 长连接**：配置变更时服务端通过长连接主动推送 `ConfigChangeNotifyRequest` 给监听客户端，客户端收到通知再拉取配置详情并本地比对 MD5，实时性从秒级提升到毫秒级且大幅降低服务端挂起连接开销。

Spring Cloud 侧配置动态刷新机制：
1. Nacos 监听器触发回调 → 客户端用最新内容重建 `Environment` 中的 `PropertySource`（替换同名 NacosPropertySource）。
2. Spring Cloud Context 发布 `EnvironmentChangeEvent` 事件。
3. `ConfigurationPropertiesRebinder` 监听该事件，调用 `ConfigurationPropertiesBindingPostProcessor` 对 `@ConfigurationProperties` 标注的 Bean **重新绑定新属性值**——因此 `@ConfigurationProperties` Bean 即使不加 `@RefreshScope` 也能自动刷新属性！
4. 而普通 `@Value` 注解的 Bean 属性值在 Bean 创建时就注入死值，必须加 `@RefreshScope`（AOP 作用域代理，配置变更后下一次访问 Bean 方法时销毁旧实例并从新 Environment 懒加载重建实例）才能更新。
5. 踩坑：`@RefreshScope` Bean 内用 `final` 字段注入的其他 Bean 或缓存了的局部变量不会重建；`@ConfigurationProperties` 类如果是 `record`（不可变对象）同样支持构造器重绑定。配置优先级：`spring.config.import` 远程配置优先级默认高于本地 `application.yml`（2021.0+ 移除了 `bootstrap.yml` 默认启用，需引 `spring-cloud-starter-bootstrap` 才走旧 bootstrap 阶段，推荐用 `spring.config.import: optional:nacos:xxx.yaml` 新式导入）。

## Sentinel 核心机制与生产规则配置 {#sentinel-rules}

### Sentinel 处理链（ProcessorSlotChain）源码级流程

资源进入 Sentinel 入口 `SphU.entry("resourceName", EntryType.IN)` 时，按顺序经过一组处理槽（Slot）：
1. `NodeSelectorSlot`：构建调用链路树（Context → EntranceNode → DefaultNode），按调用方来源聚合统计指标节点。
2. `ClusterBuilderSlot`：为每个资源创建 `ClusterNode` 维护全局统计（无论经过哪个调用方入口过来，统计同一资源的全局 QPS/并发数）。
3. `StatisticSlot`：统计成功/异常/RT 数据到 `StatisticNode` 实时滑动窗口指标（最核心节点，通过 MetricBucket 计数）。
4. `AuthoritySlot`：黑白名单授权（来源 `origin` 鉴权，如限制只有网关 IP 或指定服务能调用内部接口）。
5. `SystemSlot`：系统自适应保护规则（系统级全局保护：Load 负载、CPU 使用率、平均 RT、并发线程数、入口 QPS）。
6. `FlowSlot`：流量控制规则检查（超出阈值抛 `FlowException`）。
7. `DegradeSlot`：熔断降级规则检查（熔断中抛 `DegradeException`）。

### 底层滑动窗口统计原理（LeapArray）

Sentinel 实时指标统计不用定时器扫表，而是采用**环形桶数组（`LeapArray<MetricBucket>`）**：
- 例如统计最近 1 秒（`intervalInMs = 1000`），窗口样本数 `sampleCount = 2`（或流控细化场景更多，如 20 或 50 等），每个桶代表 `windowLengthInMs = interval / sampleCount`（如 500ms）的时间片。
- `MetricBucket` 内部维护一组 `LongAdder` 计数器数组（pass 放行数、block 拒绝数、success 成功数、exception 异常数、rt 耗时和、occupied 占用并发）——用 `LongAdder` 正是为了避免多线程并发 `increment` 同一计数器时的锁竞争（见 [原子类对比](/java/juc-jvm-internals#atomic-classes)）。
- 每次写窗口时先计算当前时间戳对应数组下标 `idx = (time / windowLength) % array.length()`：如果该槽位桶的窗口起始时间已过期，用 CAS 原子地把桶重置为新窗口（`resetWindowTo`），无需加锁；读取统计值时遍历所有桶，过滤掉窗口已过期或尚未开始的桶累加。这就是滑动窗口平滑限流能抗「秒末突发」的数学基础。

### 流量控制（FlowRule）高级属性

| 属性 | 可选值 | 行为说明 |
| --- | --- | --- |
| `grade`（阈值类型） | `FLOW_GRADE_QPS`（1） / `FLOW_GRADE_THREAD`（0） | 按 QPS 限流 或 按并发线程数（并发请求数）限流 |
| `count` | 阈值数字 | QPS 阈值或最大并发线程数 |
| `controlBehavior`（流控效果） | `CONTROL_BEHAVIOR_DEFAULT`（直接拒绝）<br>`CONTROL_BEHAVIOR_WARM_UP`（冷启动/预热）<br>`CONTROL_BEHAVIOR_RATE_LIMITER`（匀速排队/漏桶）<br>`CONTROL_BEHAVIOR_WARM_UP_RATE_LIMITER`（预热+匀速排队） | 见下方详解 |
| `warmUpPeriodSec` | 秒数（默认 10） | 冷启动预热时长 |
| `maxQueueingTimeMs` | 毫秒 | 匀速排队模式下最大等待时间，超时直接拒绝，防止请求无限堆积在内存队列把服务拖垮 |
| `strategy`（流控模式） | 直接（0）/ 关联（1）/ 链路（2） | 关联：如写接口（`/update`）压力大时限流同资源组的读接口（`/query`）保护数据库；链路：只限制来自指定入口（`context`）的调用 |

四种流控效果详解：
- **直接拒绝**：超过阈值立即抛 `FlowException`，交给 BlockHandler 处理或返回默认错误。简单硬限流，用于保护不可超配的下游。
- **Warm Up（冷启动/预热）**：系统刚启动时缓存是冷的、连接池未热身、JIT 尚未编译，如果瞬间打入满负荷 QPS 会把 DB 打挂。Sentinel 基于 Guava `SmoothRateLimiter` 冷启动思想，从「最小允许通过速率 = `count / coldFactor`（默认 coldFactor 默认 3，即初始只放 1/3 阈值）」开始，经过 `warmUpPeriodSec` 秒逐步线性爬升到 `count`。适用于缓存重建、秒杀开抢、定时任务批量触发的场景。
- **Rate Limiter（匀速排队 / 漏桶）**：不直接拒绝超出 QPS 的请求，而是要求相邻请求之间的通过时间间隔不小于 `1000 / count` 毫秒（如 QPS=10，则每次 `sleep` 补齐到 100ms 间隔再放行），把突发流量拉平成匀速流出。必须设 `maxQueueingTimeMs`（例如 500ms），否则瞬时来 1000 个请求每个排队 100ms 会导致最后一个请求等 100 秒而占满所有 Web 线程引发服务雪崩！

### 熔断降级（DegradeRule）策略与恢复

Sentinel 1.8+ 提供三种熔断策略（`CircuitBreaker` 滑动时间窗内计算指标）：

| 熔断策略（`grade`） | 触发条件 | 熔断时长（`timeWindow` 秒）与恢复机制 |
| --- | --- | --- |
| 慢调用比例（`DEGRADE_GRADE_RT`） | 统计时长（`statIntervalMs`）内请求响应时间 > `slowRatioThreshold` 阈值耗时（即 `count` 字段含义在此策略下代表慢调用判定毫秒数），且慢调用比例超过阈值，并且请求数超过 `minRequestAmount`（最小请求数，防止极低流量误熔断） | 熔断器打开进入 `Open` 状态持续 `timeWindow` 秒，期间所有请求直接熔断；时间窗结束进入 **`Half-Open`（半开）状态**，放**一笔**试探请求通过，成功则闭合熔断器恢复（`Closed`），失败则再次熔断 `timeWindow` 秒 |
| 异常比例（`DEGRADE_GRADE_EXCEPTION_RATIO`） | 统计时间内异常比例超过阈值（0.0~1.0），且请求数 ≥ `minRequestAmount` | 同上，时间窗到后单请求半开试探 |
| 异常数（`DEGRADE_GRADE_EXCEPTION_COUNT`） | 统计时间内异常数超过 `count` 阈值 | 同上（注意统计窗口若小于熔断时长，需关注窗口重叠配置） |

**Sentinel 与 Resilience4j 限流熔断对比**：Sentinel 流量维度极强（QPS 冷启动、匀速排队、热点参数限流 `ParamFlowRule`、系统自适应保护，且控制台支持实时推送规则到客户端），适合流量入口和阿里系微服务；Resilience4j 函数式装饰器模型更轻、与 Spring Cloud CircuitBreaker 抽象标准集成更紧，适合非阿里系微服务或纯客户端侧容错。

### Sentinel 注解与持久化

`@SentinelResource` 属性对比：
- `blockHandler`：处理 **BlockException**（被 Sentinel 限流/熔断/热点参数限制拦截时抛出的控制异常），签名要求与原方法一致，可额外加一个 `BlockException` 参数。
- `fallback`：处理 **业务方法内部抛出的 Throwable 业务异常**（不包含 `blockHandler` 已处理的 BlockException，除非配 `fallback` 且未匹配 blockHandler 时 BlockException 属于 Throwable 也可走 fallback，默认 BlockException 优先走 `blockHandler`）。`fallbackClass` 指定外部兜底类，方法需 `static`。
- `value`：资源名；`entryType` 入/出站方向。

**规则持久化坑**：在 Sentinel Dashboard 控制台页面手工新增的流控规则默认只保存在内存并推送至客户端内存，客户端重启或 Nacos 控制台配置被覆盖后**规则全部丢失**。生产必须实现「推送模式」——规则配置在 **Nacos 配置中心**（dataId 如 `sentinel-flow-rules.json`），配置 `spring.cloud.sentinel.datasource.nacos` 让客户端定时/监听拉取 Nacos 规则；同时把 Dashboard 的推送修改为改 Nacos 配置（改造 Dashboard 源码或直接约定在 Nacos 控制台维护 JSON 规则），保证单一事实源。

```yaml
spring:
  cloud:
    sentinel:
      transport:
        dashboard: localhost:8858
      eager: true # 取消 Sentinel 默认懒加载，应用启动立即注册资源，防止启动瞬间未接入限流保护
      datasource:
        flow:
          nacos:
            server-addr: localhost:8848
            dataId: sentinel-flow-rules.json
            groupId: DEFAULT_GROUP
            data-type: json
            rule-type: flow
        degrade:
          nacos:
            server-addr: localhost:8848
            dataId: sentinel-degrade-rules.json
            groupId: DEFAULT_GROUP
            data-type: json
            rule-type: degrade
```

## 服务调用：OpenFeign、Spring Cloud LoadBalancer 与 RestClient {#service-invocation}

### OpenFeign 执行链路与常见超时/性能坑

`@EnableFeignClients` → `FeignClientFactoryBean` 创建 Feign 代理（基于 Java `Proxy` 而非 Spring AOP 代理）→ `ReflectiveFeign.FeignInvocationHandler.invoke` → `SynchronousMethodHandler.invoke`：
1. **Contract 解析**：`SpringMvcContract` 把 `@FeignClient` 接口上的 `@GetMapping` 等注解解析成内部 `MethodMetadata`。
2. **RequestTemplate 构建**：拼接 Path、Query（`@RequestParam`）、Header（`RequestInterceptor` 拦截器在此注入 traceId / 用户 token 透传，如自定义 `RequestInterceptor` Bean 把当前请求的 token 写入 Feign 请求头）。
3. **负载均衡目标选择**：如果 URL 写的是服务名（如 `http://order-service/api`）且 classpath 有 LoadBalancer，Spring Cloud 默认 `LoadBalancerFeignClient` 拦截请求，把 `order-service` 替换为从注册中心选择出的具体实例 `ip:port`（LoadBalancer 默认使用**轮询 `RoundRobinLoadBalancer`**，支持 `RandomLoadBalancer` 或自定义基于权重/同机房的 `ServiceInstanceListSupplier`）。
4. **底层 HTTP Client**：Feign 默认的 `Client.Default` 基于 JDK `HttpURLConnection`——**默认不支持连接池复用**，每次请求新建 TCP 连接！高并发下会产生大量 `TIME_WAIT` 状态连接，拖垮内核。生产必须替换为 **Apache HttpClient 5**（`feign-hc5`）或 **OkHttp**（`feign-okhttp`）。

```yaml
spring:
  cloud:
    openfeign:
      httpclient:
        hc5:
          enabled: true # 引入 feign-hc5 后开启连接池（Boot 3 / Cloud 2023 属性路径）
      client:
        config:
          default: # 全局默认，或针对单个服务名配置
            connectTimeout: 1000 # 建立 TCP 连接超时（含路由寻址）：1 秒足够
            readTimeout: 3000    # 建立连接后等待对方返回响应的超时：按业务 P99 设置，切勿无脑设 30 秒
            loggerLevel: basic   # 日志级别 NONE/BASIC/HEADERS/FULL，压测环境调 BASIC 防日志 IO 拖慢
      compression:
        request:
          enabled: true
          mime-types: text/xml,application/xml,application/json
          min-request-size: 2048
```

**OpenFeign 致命坑：时间配置不生效与 Hystrix/Retry 叠加放大**
- 自定义 `feign.Request.Options` Bean 并加了 `@Configuration` 后被 Spring Boot 主类全局扫描到，导致覆盖了所有 Feign Client 的超时，或者自定义类没标 `@Configuration` 放对了包才能作为 Feign 子上下文生效（`FeignClientsConfiguration` 的子上下文加载机制与主容器隔离）。最佳做法：直接在 `application.yml` 配 `connectTimeout`/`readTimeout`。
- **超时重试雪崩放大**：如果 Feign 配了 `Retryer` 重试 3 次、Sentinel/Resilience4j 又配了 3 次重试、上游 OpenFeign 调用方外层还有一层重试，一次用户请求最坏被放大成 `4 × 4 × 4 = 64` 次下游调用，瞬间把下游打挂。原则：**重试只在链路最外层（或网关边界）做一次，内部微服务间禁止多层隐式自动重试**；确需重试必须满足接口幂等并设置最大尝试上限与抖动退避。
- **Header 透传与异步丢失**：同步 OpenFeign 拦截器里用 `RequestContextHolder.getRequestAttributes()` 获取当前 HTTP 请求头，一旦 Feign 调用发生在 `@Async` 异步线程或 Hystrix 线程池隔离线程中，`RequestAttributes` 为 null（ThreadLocal 不跨线程），Header 透传失效——需在提交异步任务前捕获 Header Map 再手动塞给 Feign 调用或设置 TTL。

### Spring Framework 7 HTTP Service Client（`@HttpExchange`）补充

在 Boot 3.2 / Framework 6.1+ 项目中即可用 `@HttpExchange` + `RestClient` 声明式调用，在 Spring Cloud 2025.1+ 中官方 HTTP 服务接口也支持负载均衡集成。`RestClient` 默认底层走 JDK `HttpClient` 或 Apache HttpClient 5（按 classpath 自动检测），自带现代同步链式 API，代码示例见 [Spring Boot 4 新特性笔记](/java/java25-springboot4#boot4-resilience-http)。

## Seata 分布式事务：AT、TCC 与 Saga 源码级原理 {#seata}

### Seata 三大角色与全局事务生命周期

- **TC（Transaction Coordinator，事务协调者）**：独立部署的 Seata Server 集群（高可用模式：Nacos 注册中心 + 数据库存储全局事务会话或 Raft 存储模式）。负责维护全局事务与分支事务状态、驱动全局提交或回滚。
- **TM（Transaction Manager，事务管理器）**：嵌在发起方业务服务里（`@GlobalTransactional` 注解由 `GlobalTransactionalInterceptor` 拦截）。负责开启全局事务（`TM -> TC: begin` 获取全局唯一 `XID`）、提交或回滚全局事务。
- **RM（Resource Manager，资源管理器）**：嵌在每个参与分支事务的微服务里（如 `DataSourceProxy` 代理了业务数据源）。负责管理分支事务的提交、回滚并向 TC 注册分支事务状态、定时汇报。

生命周期流程（默认 XID 跨服务通过微服务 RPC 请求头 `TX_XID` 传递）：

```text
1. TM (@GlobalTransactional) ---- begin ----> TC 创建全局事务 (XID = 30.1.0.1:8091:12345)
2. TM/RM-A 本地执行业务 SQL     --> 注册分支1到 TC（分支1状态 BranchRegistered）
3. TM/RM-B 远程 RPC 携带 XID    --> 服务B的 RM 拦截后注册分支2到 TC，执行本地事务并提交本地事务
4. TM 所有分支执行完毕：
   ├── 全部成功：TM 通知 TC 全局提交 (GlobalCommit) -> TC 异步通知各 RM 异步提交（删除 undo_log，秒级完成）
   └── 有异常： TM 通知 TC 全局回滚 (GlobalRollback) -> TC 通知各 RM 根据各自 undo_log 做反向补偿回滚本地数据
```

**AT 模式为什么第一阶段就提交本地事务，能避免传统 XA 两阶段提交的锁占用问题？**
传统 XA（2PC）第一阶段 Prepare 后，数据库行锁和连接资源必须一直锁着直到全局二阶段 Commit/Rollback 到达，跨网络与微服务调用时锁持有时间长达数百毫秒甚至数秒，严重拖垮数据库并发。Seata AT 在**第一阶段直接提交本地数据库事务释放行锁和连接**，同时记录回滚日志，把锁冲突窗口缩短到单次本地 SQL 执行时间，属于「最终一致性」柔性事务。

### AT 模式详细源码级机制：一阶段、二阶段与两大核心问题

**一阶段（Branch Register & Local Commit）**：
RM 通过 `DataSourceProxy` 代理 `ConnectionProxy`，业务 SQL 执行被拦截（`ExecuteTemplate`）：
1. 查询并解析 SQL 类型（`INSERT`/`UPDATE`/`DELETE`），构造前镜像（beforeImage：执行 UPDATE 前 `SELECT` 查出被改行的原数据快照）与后镜像（afterImage：执行 UPDATE 后查出新快照）。
2. 在同一个本地事务内执行业务 SQL，并向当前业务库 Seata 自动创建的 `undo_log` 表插入一条回滚记录（内容包含分支 ID、全局 XID、`beforeImage` + `afterImage` JSON、SQL 类型）。
3. **提交本地事务**（业务数据与 `undo_log` 原子一起提交），释放数据库连接和行锁。
4. 异步向 TC 汇报分支事务状态（TC 已先收到分支注册）。

**二阶段提交**：异步清理任务删除各分支对应的 `undo_log` 记录（无需重执行业务 SQL，性能极高）。若二阶段删除失败，有后台定时兜底任务重试清理。

**二阶段回滚（Undo 逆向补偿）**：RM 读取 `undo_log` 中的前后镜像：
1. **脏写校验（Data Validation）**：执行回滚前，先从数据库 `SELECT` 当前行的最新数据，与 `undo_log` 中保存的 `afterImage`（一阶段提交后的数据）逐字段对比。
   - **完全一致**：说明一阶段提交后没有其他事务修改过这行数据 → 执行 `beforeImage` 生成的反向补偿 SQL（如 `UPDATE product SET stock = 原值 WHERE id = ...`）恢复原数据，提交本地事务，删除 `undo_log`。
   - **不一致**：说明其他事务或外部系统已经改动了这条数据，发生了**脏写（Dirty Write）**！Seata **不会盲目覆盖**，而是记录异常日志并标记全局回滚失败，需要人工或业务对账介入处理。

**全局锁（Global Lock）机制——解决写隔离脏写问题**：
为什么 Seata 能在绝大多数情况阻止脏写？
- 若业务方法未加 `@GlobalLock` 且未开启全局锁隔离（`seata.tx-service-group` 未限制），普通本地事务（不加 XID）不受 TC 协调直接改数据，就可能造成脏写，此时只能靠二阶段回滚的前后镜像对比报错兜底。
- 引入 `@GlobalLock`：非全局事务方法只需要对全局事务已锁定的数据做写操作时，Seata 通过代理在本地事务提交前向 TC 申请 **全局锁（本质是 TC 端按主键维护的 `lock_table` 全局互斥锁记录）**。分支一阶段提交前也向 TC 申请全局锁，如果某个全局事务已经持有该行记录的全局锁，其他分支事务在提交前拿不到锁就会**自旋重试等待（默认重试超时后回滚本地事务）**。这就用「极短时间的全局锁互斥」避免了脏写；同时对于只读场景，若全局事务配置了 `@GlobalTransactional` 全局读隔离（`SELECT ... FOR UPDATE` 代理改写带全局锁检查），可防脏读。

```sql
-- Seata AT 模式每个参与业务库都必须建 undo_log 表（MySQL InnoDB）
CREATE TABLE IF NOT EXISTS `undo_log` (
  `branch_id`     BIGINT       NOT NULL COMMENT '分支事务ID',
  `xid`           VARCHAR(128) NOT NULL COMMENT '全局事务ID',
  `context`       VARCHAR(128) NOT NULL COMMENT 'undo_log上下文,如序列化方式',
  `rollback_info` LONGBLOB     NOT NULL COMMENT '回滚信息(Before/After Image 二进制或JSON)',
  `log_status`    INT          NOT NULL COMMENT '状态，0正常 1全局已完成需立即清理',
  `log_created`   DATETIME(6)  NOT NULL,
  `log_modified`  DATETIME(6)  NOT NULL,
  UNIQUE KEY `ux_undo_log` (`xid`, `branch_id`) -- 唯一索引：防止同一分支重复插入回滚日志（天然幂等！）
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;
```

### AT 模式的四大生产限制（面试高频）

1. **只支持关系型数据库**：依赖 JDBC `DataSource` 代理和 SQL 解析器（`sqlparser`）解析 SQL 生成镜像。复杂 SQL、存储过程、部分多表 `UPDATE JOIN` 或 DDL 不支持（DDL 自带隐式提交无法回滚）。Redis、MongoDB、ES、MQ 操作无法通过 AT 回滚——混用场景必须结合 TCC（对缓存/MQ 手写回滚清理逻辑）或最终一致性消息表。
2. **支持的主键限制**：表必须有主键（AT 镜像通过主键定位行），且不支持非主键的复合定位精准回滚复杂语句。
3. **不是强隔离，而是「默认读未提交 + 全局锁写隔离」**：分支一阶段各自提交了本地事务，其他未参与全局事务的普通查询立刻能读到中间态数据（相当于隔离级别 READ UNCOMMITTED）；全局写隔离靠全局锁防脏写，读隔离（`@GlobalLock` + select for update）性能代价较高，业务上通常接受短暂中间态。
4. **跨库与微服务超时的 TC 压力**：`@GlobalTransactional(timeoutMills = 60000)` 默认 60 秒超时。若网络抖动导致某个分支回滚超时，TC 会按定时任务（默认每 10s）不断重试回滚，必须保证反向 SQL 本身幂等（靠主键值覆盖写天然幂等）。

### Seata AT vs TCC vs Saga vs XA 选型对比

| 模式 | 业务侵入性 | 隔离性与一致性 | 适用场景 | 核心代价 / 注意点 |
| --- | --- | --- | --- | --- |
| **AT（默认）** | **零业务代码侵入**（一个 `@GlobalTransactional` 注解 + undo_log 表） | 最终一致性，写隔离靠全局锁，读默认本地未提交级别 | 同构关系型数据库（MySQL/Oracle/PG）跨微服务 CRUD 操作（下单扣库存、改订单状态） | 仅限关系型 SQL；长事务并发冲突高时全局锁竞争大；全局事务尽量控制在秒级内完成，不要把人工审批等慢操作包进 AT |
| **TCC（Try-Confirm-Cancel）** | 高（每个接口拆成 3 个接口：`try` 预留资源、`confirm` 确认扣减、`cancel` 释放预留） | 一致性最好（预留资源期间其他业务看不到扣减额度，业务层面实现准隔离） | 金融资金转账、积分扣减、库存预占等对隔离性要求高或涉及非关系型资源（扣 Redis 库存、调三方支付） | 业务开发量 ×3；必须解决 **TCC 三大经典坑**（见下） |
| **Saga** | 中（按正序编排多个子事务 T1..Tn 及其逆向补偿事务 C1..Cn） | 无隔离性（已提交子事务对其他事务可见），纯最终一致性，靠重试补偿实现最终成功或最终补偿完 | 长流程业务（跨多个外部系统、人工审批节点、流程耗时几分钟到几天，状态机驱动） | 补偿不一定能业务回滚（如已发出的短信、已发出的实物快递只能补发通知或退货单而非物理撤销），需设计业务语义补偿 |
| **XA** | 低（数据库驱动原生支持） | 强一致性 ACID | 单体或少量跨库短事务（或同库多 Schema） | 行锁全局持有跨两阶段提交，吞吐极低，互联网高并发核心交易不推荐 |

### TCC 模式三大经典问题与 Seata 解决方案

1. **空回滚（Try 未执行，Cancel 执行了）**：原因：Try 请求网络超时未到达参与者，但全局事务已超时触发全局回滚，TC 向参与者发 Cancel。如果 Cancel 直接给账户加钱就白送了。**解法**：Cancel 先查本地事务记录表 `tcc_tx_log`（记录 branch_id 与 status），若查不到对应 Try 记录，插入一条状态为「已回滚（STATUS_CANCELLED）」的空记录并直接返回成功，阻止后续迟到的 Try 执行。
2. **幂等控制（Confirm / Cancel 被 TC 重试调用多次）**：TC 收不到 Confirm 响应会定时重试。**解法**：执行 Confirm/Cancel 前检查 `tcc_tx_log` 中该 `branch_id` 状态，若已是 `CONFIRMED` 或 `CANCELLED` 直接返回成功；更新状态用乐观锁条件 `UPDATE tcc_tx_log SET status = ... WHERE branch_id = ? AND status = 'TRYING'` 防并发重复更新。
3. **悬挂（Cancel 执行完后，迟到的 Try 才到达并执行成功）**：原因：Try 请求在网络中延迟，比 Cancel 晚到服务器。结果：Cancel 认为没 Try 已关闭事务，随后 Try 却执行了，预留的资源永远没人释放（卡单悬挂）。**解法**：执行 Try 前先查 `tcc_tx_log` 是否已存在该 `branch_id` 的 `CANCELLED` 或 `TIMEOUT` 记录，若存在说明事务已回滚结束，**拒绝执行 Try 直接抛异常**！利用数据库唯一键或悲观行锁在 Try 和 Cancel 间串行化控制。Seata TCC 框架通过 `ActionInterceptor` 与业务侧状态表（可配合 Seata 的 TCC 围栏 `tcc_fence_log` 组件自动完成空回滚、幂等与防悬挂校验）实现自动拦截。

配置示例（Seata 客户端与 Server 注册到 Nacos）：

```yaml
seata:
  enabled: true
  application-id: order-service
  tx-service-group: my_tx_group # 事务分组名：客户端通过它去 Nacos 找对应的 TC 集群服务名
  registry:
    type: nacos
    nacos:
      server-addr: 127.0.0.1:8848
      namespace: public
      cluster: default           # 必须与 Seata Server 启动配置的 cluster 名完全一致，否则报 no available service!
  config:
    type: nacos
    nacos:
      server-addr: 127.0.0.1:8848
  service:
    vgroup-mapping:
      my_tx_group: default       # 兼容配置：将 vgroup 映射到 TC 集群名
```

## 分布式链路追踪：OpenTelemetry 与 Micrometer Tracing {#observability-tracing}

### 核心概念：Trace、Span 与上下文传播 W3C Trace Context

分布式链路追踪标准（W3C Trace Context 规范）定义了跨进程传递的 HTTP 请求头：
- `traceparent: 00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01`
  - 前 2 位 `00`：版本号；
  - 中间 **32 位十六进制 `trace-id`**：一次完整请求链路的唯一标识（全局所有服务共享同一个 Trace ID）；
  - 接下来 **16 位十六进制 `span-id`**：当前操作（Span）的唯一标识（代表链路树中的一个节点）；
  - 最后 2 位 `01`：采样标志位（`01` 表示已采样需要记录上报，`00` 表示不采样）。
- `tracestate`：厂商扩展元数据（如供应商调试标记）。

一个请求从前端/网关进来产生根 Span（ParentId 为空），经过服务 A 调用 B、B 查询 MySQL 和 Redis，每一跳生成子 Span，记录开始/结束时间、属性（如 HTTP 状态码 `http.status_code`、SQL 语句脱敏 `db.statement`、服务名 `service.name`），形成一棵调用树：

```text
Trace ID: 4bf92f3577b34da6a3ce929d0e0e4736
└── [Gateway] GET /order/confirm (total 145ms)
    ├── [Order-Service] POST /orders (120ms)
    │   ├── [Order-Service] SELECT order_db.order_info ... (8ms)
    │   └── [Order-Service -> Stock-Service] HTTP POST /stock/deduct (75ms)
    │       └── [Stock-Service] 处理扣减 (68ms)
    │           └── [Stock-Service] UPDATE stock SET available = available - 2 ... (5ms)
    └── [Order-Service -> MQ] Send rocketmq order-topic (10ms)
```

### OpenTelemetry（OTel）与 Micrometer Tracing 的关系与桥接

- **Micrometer Tracing**：Spring 官方提供的链路追踪**抽象门面**（类似 SLF4J 之于日志门面），定义 `Tracer`、`Span`、`CurrentTraceContext` 接口，业务代码面向接口编程（`tracer.nextSpan()`、`Span.current()`），底层桥接实现可选 OpenTelemetry 或 Brave（Zipkin 旧实现）。Spring Framework 6+ 把原来的 Sleuth 替换成了 Micrometer Observation API + Micrometer Tracing（Spring Cloud Sleuth 已停止维护进入 EOL）。
- **OpenTelemetry**：CNCF 主导的开放可观测性标准与 SDK，定义了 Traces（链路）、Metrics（指标）、Logs（日志）统一数据模型与 **OTLP（OpenTelemetry Protocol）** 传输协议（支持 HTTP/Protobuf 端口 4318 或 gRPC 端口 4317）。Collector（OTel Collector 或 Jaeger 内置 OTLP 接收器）负责接收并分发到后端存储（Jaeger、Tempo、SkyWalking、Elastic APM 等）。
- Spring Boot 3.1+ 接入方式（二选一，生产推荐 OTel 桥接）：
  - 引入 `micrometer-tracing-bridge-otel` + `opentelemetry-exporter-otlp` + Actuator，即可在日志 pattern 中自动输出 `%X{traceId}` 和 `%X{spanId}`（MDC 自动注入）。
  - Spring Boot 4 直接引入 **`spring-boot-starter-opentelemetry`**（内置 OTel SDK、OTLP Exporter 与 Micrometer Tracing Bridge）即可通过 `management.opentelemetry.tracing.export.otlp.endpoint` 上报链路。

```xml
<!-- Spring Boot 3.2 / 3.5 依赖（Boot 4 直接用 spring-boot-starter-opentelemetry） -->
<dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-actuator</artifactId>
</dependency>
<dependency>
    <groupId>io.micrometer</groupId>
    <artifactId>micrometer-tracing-bridge-otel</artifactId>
</dependency>
<dependency>
    <groupId>io.opentelemetry</groupId>
    <artifactId>opentelemetry-exporter-otlp</artifactId>
</dependency>
```

```yaml
management:
  tracing:
    sampling:
      probability: 1.0 # 采样率 0.0~1.0，默认 0.1（10%）。压测或排障时动态调高，大流量生产切忌无采样全量上报打爆存储
    propagation:
      type: w3c        # 跨服务传播头格式：w3c（traceparent，标准推荐）或 b3（Zipkin 格式，老系统对接用）
  zipkin:
    tracing:
      endpoint: http://localhost:9411/api/v2/spans # 若引 bridge-zipkin 则上报 Zipkin
  otlp:
    tracing:
      endpoint: http://localhost:4318/v1/traces    # 上报 OTLP HTTP 端点（Jaeger 2.x / OTel Collector 均支持）
  endpoints:
    web:
      exposure:
        include: health,info,prometheus,metrics

logging:
  pattern:
    level: "%5p [${spring.application.name:},%X{traceId:-},%X{spanId:-}]" # 日志自动带 traceId/spanId，ELK 可按 traceId 全文检索串联所有服务日志
```

### 自定义 Span、异步线程与跨线程传播陷阱

Micrometer Tracing 的 `CurrentTraceContext` 底层也是 `ThreadLocal`（存储当前 Span Scope）！一旦业务代码用了 `CompletableFuture.supplyAsync()`、自定义 `new Thread()` 或手动开的 `ExecutorService` 线程池，子线程中默认**丢失当前 traceId**（日志里 traceId 为空，链路断开变成两条独立 Trace）。

解决办法：
- Spring `@Async`：Spring Boot 自动配置的 `TaskExecutor` 在 Micrometer Context Propagation 下会自动装饰任务包装（将提交时的 Observation/Trace Context 捕获并在异步执行时恢复）。
- 自定义线程池 / `CompletableFuture`：使用 Micrometer `io.micrometer.context.ContextSnapshot.captureAll()` 捕获当前上下文，执行时用 `snapshot.wrap(runnable)` 或 `ContextExecutorService.wrap(executor)` 包装线程池，保证跨线程追踪连续。
- 手动开业务 Span：

```java
import io.micrometer.tracing.Tracer;
import io.micrometer.tracing.Span;

@Service
public class RiskCheckService {
    private final Tracer tracer;

    public RiskCheckService(Tracer tracer) {
        this.tracer = tracer;
    }

    public boolean checkRisk(String userId) {
        // inScope 自动处理 Span 的开启、MDC 上下文绑定与 finally close，避免忘记 end() 导致 Span 悬挂不关闭！
        Span span = tracer.nextSpan().name("risk-evaluate").tag("user.id", userId).start();
        try (Tracer.SpanInScope ws = tracer.withSpan(span)) {
            // 业务代码中观察 child span：调规则引擎 RPC 会自动继承 span 作为父节点
            boolean pass = doRules(userId);
            span.tag("risk.passed", String.valueOf(pass));
            return pass;
        } catch (Exception e) {
            span.error(e); // 把异常事件与堆栈记录到 Span 属性里，便于链路平台按错误筛选
            throw e;
        } finally {
            span.end(); // 必须手动 end 非托管 nextSpan() 创建的 Span（与 ws.close() 不同职责：ws.close 只恢复上下文不结束 Span）
        }
    }

    private boolean doRules(String userId) { return !userId.isEmpty(); }
}
```

## 微服务网关与服务网格补充对比 {#gateway-mesh}

- **Spring Cloud Gateway（WebFlux + Netty）**：非阻塞异步网关，核心概念 `Route`（路由：`id`、`uri`、`predicates` 断言、`filters` 过滤器）→ `RouteLocator` → `RoutePredicateHandlerMapping` → `FilteringWebHandler` 执行过滤器链（`GlobalFilter` 与 `GatewayFilter` 通过 `Ordered` 排序，如 Token 鉴权 Filter、限流 `RequestRateLimiter` 依赖 Redis Lua 脚本令牌桶）。常见坑：在 `GlobalFilter` 里执行同步阻塞 JDBC 查询会把 Netty EventLoop 卡死（网关应调非阻塞 WebClient 或切到 `boundedElastic` 调度器）；请求体只能读一次（`ServerHttpRequest` body 是 Flux 流），自定义 ModifyRequestBody 需缓存重编码。
- **SCA 的 Dubbo 与 Feign 选型**：Dubbo 3 支持 Triple 协议（基于 HTTP/2 gRPC 兼容）与 Rest 协议、应用级服务发现（降低大规模实例注册中心推送开销，接口级全量推送在大规模集群易引发 Nacos/注册中心 OOM），适合内部高性能 RPC；OpenFeign/HTTP Interface 走标准 REST/HTTP，跨语言通用性与可观测性更好。
- **服务网格 Service Mesh（Istio + Envoy Sidecar）**：把服务发现、熔断、限流、mTLS 双向认证、流量染色金丝雀发布从应用代码下沉到与 Pod 伴生的 Envoy 代理（数据平面）与 Istiod 控制平面。优势是业务代码零侵入、多语言统一治理；代价是每跳流量多一次本地代理转发增加 1~3ms 延迟、运维复杂度和硬件资源开销。Spring Cloud / SCA 适合 Java 技术栈为主、希望治理逻辑在应用内精确可控的团队。
