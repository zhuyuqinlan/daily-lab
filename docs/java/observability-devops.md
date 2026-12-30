---
title: Java 可观测性与 DevOps 容器化部署实战
updated: '2026-12-30'
description: Actuator 与 Micrometer 指标体系（Counter/Timer/Gauge 与 SLO 直方图）；Prometheus PromQL 实战与 Grafana 面板；OpenTelemetry Collector 管道与 SkyWalking/Arthas 进阶诊断；Docker 分层镜像与 Buildpacks；Kubernetes 探针、资源限额与优雅停机全链路。
---

JVM 基础内存结构与 OOM 初步排查见 [JVM 调优与排障笔记](/java/jvm-concurrency#jvm-tuning)，分布式链路追踪原理（Trace/Span/OTLP 配置）见 [微服务治理笔记](/java/microservice-governance#observability-tracing)。本文补齐生产环境「指标 Metrics + 日志 Logs + 链路 Traces」三位一体监控、Arthas 在线诊断以及容器与 K8s 部署的完整闭环。

## Actuator 端点与生产安全配置 {#actuator-endpoints}

### Spring Boot Actuator 核心端点清单

引入 `spring-boot-starter-actuator` 后自动暴露管理端点（默认仅 HTTP 暴露 `health` 和 `info`，JMX 默认暴露全部）：

| 端点 ID | 路径（默认前缀 `/actuator`） | 作用 | 生产注意点 |
| --- | --- | --- | --- |
| `health` | `/actuator/health` | 聚合健康状态（`UP`/`DOWN`/`OUT_OF_SERVICE`/`UNKNOWN`），含磁盘、DB、Redis、MQ 子健康指标 | K8s 探针专用分组 `/actuator/health/liveness` 与 `/actuator/health/readiness`（Boot 2.3+/4.x 自动开启） |
| `info` | `/actuator/info` | 自定义应用版本、git commit、构建时间信息（配合 `spring-boot-maven-plugin` 的 `build-info` goal 与 `git-commit-id-plugin`） | 内网暴露方便排障确认发布版本，公网谨慎暴露内部 commit 细节 |
| `metrics` | `/actuator/metrics` | 列出所有 Meter 名称，访问 `/actuator/metrics/jvm.memory.used` 查具体指标当前值与 tag | 排查时手动看方便，持续采集用 `/prometheus` |
| `prometheus` | `/actuator/prometheus` | 输出 Prometheus 文本格式指标（需引 `micrometer-registry-prometheus`） | Prometheus 拉取端点，需内网放开或加 Basic Auth |
| `env` | `/actuator/env` | 查看 Spring Environment 全部配置属性及来源（含本地配置、环境变量、Nacos 远程配置优先级覆盖关系） | **高敏信息**：虽然默认对 password/secret/key 键名脱敏为 `******`，仍建议仅内网/鉴权开启 |
| `heapdump` | `/actuator/heapdump` | 下载当前 JVM 的 HPROF 堆转储文件（自动 gzip 压缩，大小接近堆实际存活内存） | **危险操作**：生成瞬间会触发 Full GC STW 并大量占用磁盘 IO，1GB 堆可能卡数秒到几十秒，仅限排障手动触发，严禁对公网开放！ |
| `threaddump` | `/actuator/threaddump` | 导出所有线程栈（JSON 格式） | 定位线程死锁、线程池打满问题 |
| `loggers` | `/actuator/loggers` | 查看/动态修改包级别日志级别（POST JSON `{"configuredLevel":"DEBUG"}`） | 线上临时开 debug 排查完必须改回 INFO，异步日志大量输出也可能拖慢服务 |
| `caches` | `/actuator/caches` | 查看 Spring Cache 抽象管理的缓存名称与清空缓存（DELETE `/actuator/caches/{cacheName}`） | 清缓存前先评估击穿风险 |
| `mappings` | `/actuator/mappings` | 查看全部 Spring MVC / WebFlux URL 映射与 Handler | 适合核对接口路由冲突、确认接口是否成功注册 |
| `scheduledtasks` | `/actuator/scheduledtasks` | 查看 `@Scheduled` 定时任务 cron 与上次/下次执行信息 | — |
| `shutdown` | `/actuator/shutdown`（默认禁用） | 优雅关闭应用 | 默认关闭，生产一般走 K8s SIGTERM 而非 HTTP 关服务 |

安全配置要点：
1. **独立管理端口**：配置 `management.server.port=9090` 后，Actuator 跑在独立的 Netty/Tomcat 连接器端口上，与业务端口（8080）隔离，K8s Service 只暴露 8080，Prometheus 直接从 Pod IP:9090 拉指标，业务网关无需放行 Actuator。
2. **鉴权与暴露最小化**：`management.endpoints.web.exposure.include=health,info,prometheus,metrics`，配 Spring Security 对 `/actuator/**`（除健康探针）要求 `ACTUATOR` 角色或内网 IP 白名单。
3. **敏感端点非必要不开**：`heapdump`、`threaddump` 需要时可在配置中心临时开启或走 K8s 容器内 `kubectl exec` 执行命令行工具获取。

## Micrometer 指标模型与自定义埋点 {#micrometer-metrics}

### Micrometer 四层指标与核心 Meter 类型

Micrometer 是 JVM 应用指标门面（类似 SLF4J），底层可桥接 Prometheus、InfluxDB、Datadog、OpenTelemetry 等不同后端。Spring Boot 自动配置了核心 JVM 指标（堆/非堆内存、GC 次数与耗时、线程数、加载类数、CPU 使用率）、Tomcat 指标（`tomcat_threads_busy`、`tomcat_sessions_active_current`）、HikariCP 连接池指标（`hikari_connections_active`、`hikari_connections_pending`、`hikari_connections_timeout_total`——**数据库慢查导致连接池打满时 `hikari_connections_pending` 会飙升、`hikari_connections_timeout_total` 持续增长**）。

四种核心 Meter 类型：

| Meter 类型 | 语义 | 典型业务例子 | Prometheus 暴露形态与注意事项 |
| --- | --- | --- | --- |
| `Counter` | **单调递增计数器**（只能加不能减，进程重启清零） | 订单创建总数、支付失败总数、MQ 消费失败重试次数 | 暴露为 `_total` 后缀计数器。PromQL 中必须用 `rate()` 或 `increase()` 计算速率，直接看图因重启归零无意义 |
| `Timer` | 统计事件**调用次数 + 总耗时 + 最大耗时分布**（可配置 SLO 桶生成直方图） | 接口响应时间、下游 RPC 耗时、DB 查询耗时 | 暴露为 `_count`（次数）、`_sum`（总耗时秒数）与 `_bucket`（若开启 Histogram）。平均延迟 = `rate(_sum) / rate(_count)` |
| `Gauge` | 某时刻瞬时值（可增可减，如队列积压长度、在线人数、当前内存缓存大小） | 当前 MQ 堆积消息数、本地缓存 Caffeine 估算大小、剩余库存缓冲值 | **弱引用注意**：`Gauge.builder("name", obj, obj::getSize)` 默认对 `obj` 持**弱引用**！如果传入的是临时匿名对象或局部变量，GC 一回收 Gauge 就读不到了（指标消失或 NaN）——必须保证被观测对象有强引用持有（如 Spring 单例 Bean 属性）！ |
| `DistributionSummary` | 非时间量值的分布统计（如订单金额分布、包体大小分布） | 单笔订单金额分布 | 支持 percentiles-histogram 桶统计 |

### 高基数标签（High Cardinality）——指标系统的头号杀手

Micrometer 通过 `.tag("method", "GET")`、`.tag("uri", "/api/orders/{id}")` 给指标打标签（Tag）。Prometheus 底层时序数据库存储模型为：**每一个唯一的 Label 组合就对应一条全新的时间序列（Time Series）**。

**禁忌标签（严禁作为 Tag）**：
- 用户 ID（`userId`）、订单号（`orderId`）、TraceId、手机号、IP 地址、UUID、完整 URL 路径（`/api/order/1000001`）。
- 后果：一个接口如果 Tag 写了原始 URI 字符串，每来一个不同订单号 ID 就新增 N 条时间序列，瞬间产生**百万级新时间序列（基数爆炸）**，导致 Prometheus 内存暴涨 OOM、查询超时崩溃、TSDB 磁盘被打穿！
- **正确做法**：`uri` 标签使用 Spring MVC 路由模板 `/api/orders/{id}`（Spring Boot 自动通过 Observation 埋点记录模板路径而非真实参数值，但注意未匹配路由的 404 请求也要归一化为 `uri="UNKNOWN"`，否则攻击者扫描随机 URL 也能造成 404 指标标签爆炸！）。业务订单明细分析走日志或链路追踪 Span tag（可容忍一定基数）或 ClickHouse，不要塞进 Prometheus Counter Tag。

### 自定义埋点代码示例（含 SLO 桶配置）

```java
import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.Timer;
import org.springframework.stereotype.Service;

@Service
public class PaymentMetricsService {
    private final MeterRegistry meterRegistry;
    private final Counter paymentSuccessCounter;
    private final Counter paymentFailureCounter;

    public PaymentMetricsService(MeterRegistry meterRegistry) {
        this.meterRegistry = meterRegistry;
        // 计数器：预创建并按固定枚举渠道分 tag（渠道只有 wechat/alipay/bank 三种，基数完全可控）
        this.paymentSuccessCounter = Counter.builder("biz.payment.success.total")
                .description("支付成功订单数")
                .tag("channel", "all") // 如果按渠道统计可在方法内 Counter.builder(...).tag("channel", ch) 获取，MeterRegistry 内部按 meterId 缓存相同 tag 的 Counter
                .register(meterRegistry);
        this.paymentFailureCounter = Counter.builder("biz.payment.failure.total")
                .description("支付失败订单数")
                .register(meterRegistry);
    }

    public void recordPayment(String channel, boolean success, long elapsedMs) {
        // MeterRegistry 缓存机制：同名 + 相同 tag 集合重复 register 返回同一个实例
        Counter.builder("biz.payment.count.total")
                .tag("channel", channel) // 有限枚举值
                .tag("result", success ? "success" : "fail")
                .register(meterRegistry)
                .increment();

        Timer.builder("biz.payment.duration")
                .description("支付链路耗时")
                .tag("channel", channel)
                .serviceLevelObjectives(java.time.Duration.ofMillis(50),
                        java.time.Duration.ofMillis(100),
                        java.time.Duration.ofMillis(300),
                        java.time.Duration.ofSeconds(1)) // 自定义直方图桶边界，用于计算 P95/P99 SLO
                .publishPercentileHistogram(true)
                .register(meterRegistry)
                .record(java.time.Duration.ofMillis(elapsedMs));
    }
}
```

## Prometheus 与 PromQL 核心实战 {#prometheus-promql}

### Prometheus 架构与拉取模型

Prometheus 采用 **Pull（拉取）模型**：按 `scrape_interval`（如 15s/30s）周期向目标 exporter 的 `/actuator/prometheus` HTTP 端点拉取指标存到本地 TSDB（块压缩存储），并通过 Exponential Backoff 记录抓取状态（`up` 指标：1 表示抓取成功，0 表示目标宕机或超时）。拉取模型相比 Push 的优势：Prometheus 服务端能直接感知目标存活状态（`up == 0` 即告警），配置集中，无需业务端缓存队列；若实例处于 NAT/防火墙之后（如公网服务推到内网监控）才用 Pushgateway，但 Pushgateway 不适合多实例高频指标（实例下线后最后状态残留需手动清理）。

Prometheus 在 K8s 中自动发现 Pod 目标（`kubernetes_sd_configs` 角色 `pod`）：给 Pod 加上注解 `prometheus.io/scrape: "true"`、`prometheus.io/port: "9090"`、`prometheus.io/path: "/actuator/prometheus"` 配合 relabel 规则即可实现新上线服务零手工配置自动接入监控。

### PromQL 必会公式（告警规则与 Grafana 面板编写核心）

假设 Actuator 暴露的指标名（`micrometer-registry-prometheus` 会把点号 `.` 转为下划线 `_`）：
- HTTP 服务端请求 Timer：`http_server_requests_seconds_count` 与 `http_server_requests_seconds_sum`（注意单位是秒）。
- JVM 堆已用内存 Gauge：`jvm_memory_used_bytes{area="heap"}`。

常用 PromQL 表达式：

```text
# 1. 接口 QPS（每秒请求数）：rate() 计算过去 5 分钟窗口内计数器每秒平均增量
sum(rate(http_server_requests_seconds_count[5m])) by (application)

# 2. 按 URI 接口维度统计 QPS（排除 actuator 健康检查噪音）
sum(rate(http_server_requests_seconds_count{uri!="/actuator/health"}[1m])) by (uri, status)

# 3. 接口平均响应时间（秒）——rate(sum)/rate(count)，千万别直接 avg(_sum / _count) 混用非同期差值
sum(rate(http_server_requests_seconds_sum[5m])) by (uri)
  /
sum(rate(http_server_requests_seconds_count[5m])) by (uri)

# 4. 接口 P95 / P99 延迟（要求开启 percentiles-histogram 生成 _bucket 桶）
histogram_quantile(0.95,
  sum(rate(http_server_requests_seconds_bucket{application="order-service"}[5m])) by (le, uri)
)
# le = "less than or equal"（桶上界标签）。注意：计算分位数前 sum 只能 by (le, uri)，
# 不能把 le 聚合掉（histogram_quantile 必须保留 le 标签，且各实例桶边界必须一致！）

# 5. HTTP 5xx 错误率（百分比）——sum 分子分母标签集合要对齐
(
  sum(rate(http_server_requests_seconds_count{status=~"5.."}[5m])) by (application)
  /
  sum(rate(http_server_requests_seconds_count[5m])) by (application)
) * 100

# 6. JVM 堆内存使用率（%，按 area="heap" 各堆池求和 / 最大堆，注意 max 为 -1 表示未定义时 max_over_time 处理）
100 * sum(jvm_memory_used_bytes{area="heap"}) / sum(jvm_memory_max_bytes{area="heap"})

# 7. 实例存活与宕机告警：up == 0 持续 2 分钟
up{job="java-apps"} == 0
```

**`rate` vs `irate` vs `increase` 区别（面试高频）**：
- `rate(v[5m])`：在 5 分钟时间窗口内做线性外推求每秒平均增长速率（窗口首尾差值除以时间差并外推补齐边界），适合慢变化计数器（告警、QPS 大盘），曲线平滑。
- `irate(v[5m])`：只看窗口内**最后两个采样点**计算瞬时速率，对突然抖动非常敏感（适合做秒级毛刺排查面板，不适合直接配告警阈值，否则瞬时尖峰频繁触发误报）。
- `increase(v[5m])`：本质等价于 `rate(v[5m]) * 300s`，表示「过去 5 分钟内总共增长了多少次」——适合做「5 分钟支付失败订单总数 > 10 笔告警」。
- 为什么做 Counter 告警有时曲线尖刺翻倍？如果 Prometheus 抓取周期是 15s 而你用 `[30s]` 这么短的窗口，窗口内只有 2~3 个样本点，遇到一次重启 Counter 清零（`rate` 会自动处理 reset 修正，但数据丢失去重后外推）会导致外推放大。**窗口长度至少设为抓取间隔的 4 倍以上**（抓取 15s 则窗口至少 `1m`~`5m`）。

## Grafana 可视化与告警治理 {#grafana-alerting}

### 核心 JVM / Spring Boot 面板指标看板逻辑

导入官方 Grafana Dashboard（如 ID **4701** JVM (Micrometer)、**11378** Spring Boot 2.1+ 综合监控）后，重点盯四组指标（四大黄金信号 Golden Signals：延迟 Latency、流量 Traffic、错误 Errors、饱和度 Saturation）：

| 黄金信号 | 对应面板指标 | 异常特征与排查方向 |
| --- | --- | --- |
| 饱和度（资源瓶颈） | CPU Usage、Load Average、HikariCP Active/Pending Connections、Tomcat Busy Threads | Hikari `pending > 0` 持续不降：DB 连接不够或慢 SQL 占住连接不释放，去查慢查询与 Arthas 线程栈 |
| 延迟 | HTTP P95/P99 Latency、GC Pause Duration | P99 飙升但 P50 平稳：少量请求慢（如缓存击穿打到慢 SQL、大 key 序列化、GC 长停顿） |
| 流量 | 入口 QPS、MQ Consumer Rate | 流量正常但接口 RT 升高 → 下游瓶颈或线程阻塞；流量突降 → 上游网关/调用方问题或实例宕机 |
| 错误 | HTTP 4xx/5xx Rate、业务异常 Counter | 区分 4xx 参数错误（客户端问题/接口安全扫描）和 5xx 服务内部异常 |

**GC 与内存泄漏判别经验**：
- Young GC 频率正常，Full GC（或 G1 Mixed GC 频繁回收老年代失败）次数持续上涨、每次 Full GC 后 `jvm_memory_used_bytes{area="heap"}` 的**谷底值（最低基线）不断抬高**：典型堆内存泄漏信号（如本地无界 `HashMap` 缓存或 ThreadLocal 泄漏，可用 `jmap -histo:live` 或 heapdump 对比 Dominator Tree 定位）。
- Young GC 耗时普遍在几十毫秒以内，Full GC STW 耗时几百毫秒到数秒：配合 Prometheus GC 耗时指标与 JFR 分析。

**告警治理原则（防告警疲劳）**：
1. 只针对**影响用户的症状（Symptom）**或即将耗尽的资源告警（如 5xx 比例 > 2% 持续 5 分钟、P95 > 1s 持续 5 分钟、磁盘可用 < 10%），不要为每个微小瞬时毛刺都发钉钉/企微消息。
2. 必须配置 `for: 2m`（持续时间）与告警抑制（Alertmanager 分组聚合 + 静默 Silence），发布窗口期自动静默对应应用告警。
3. 告警消息里附跳转链接：Grafana 对应面板链接（带时间范围参数）、Trace 查询链接（按 traceId）、运维手册 Runbook 链接。

## OpenTelemetry Collector 与 SkyWalking 体系 {#otel-skywalking}

### OpenTelemetry Collector 管道架构

OTel Collector 是厂商中立的遥测数据收集/处理/转发代理，用 YAML 配置三段流水线（Pipelines），让 Java 应用只向 Collector 上报数据（解耦后端存储切换：今天用 Jaeger，明天换 SkyWalking 或 Grafana Tempo 业务无感）：

```text
Instrumented Java Apps (OTLP HTTP 4318 / gRPC 4317)
                       |
                       v
+-----------------------------------------------------------+
|                   OpenTelemetry Collector                 |
|  Receivers (otlp)  -->  Processors (batch, memory_limiter,|
|                         probabilistic_sampler, attributes)|
|                         --> Exporters (otlphttp/jaeger/    |
|                             prometheus/logging)           |
+-----------------------------------------------------------+
                       |                    |
                       v                    v
              Trace Backend (Jaeger)   Metrics (Prometheus remote_write)
```

核心 Processor 作用：
- `memory_limiter`：内存软/硬限制保护 Collector 自身不被打爆 OOM。
- `batch`：批量聚合 Span 再发给后端（如每 200 条或每 5s 发送一次），显著降低后端写入压力（生产必配）。
- `probabilistic_sampler`：**尾部采样（Tail-based Sampling）前置过滤**或在 Collector 层按比例采样（缓解 Java 端全采样开销；更高级方案是在 Collector 配 `tail_sampling`：等一条 Trace 的所有 Span 汇聚后在内存里判断——**只保留包含 ERROR 异常或耗时 > 2 秒的慢链路全部采样，正常成功链路只保留 1%**，最大化排障信息价值！）。

### SkyWalking 对比 OpenTelemetry + Jaeger

SkyWalking（Apache 顶级项目）是 APM（应用性能监控）一体化方案：探针（Java Agent 无侵入字节码增强）+ OAP（可观测性分析平台后端）+ UI + 存储（Elasticsearch / BanyanDB / MySQL）。

| 维度 | OpenTelemetry + Jaeger / Grafana 全家桶 | Apache SkyWalking |
| --- | --- | --- |
| 接入方式 | Java Agent（官方 `opentelemetry-javaagent.jar` 自动埋点 Tomcat/HTTP Client/JDBC/Kafka/Redis 等）或 Spring Boot Actuator/Micrometer 手动 SDK | 挂载 SkyWalking Java Agent（`-javaagent:skywalking-agent.jar`），增强大量国产中间件插件（Dubbo、gRPC、RocketMQ、Seata、ShardingSphere） |
| 埋点覆盖广度 | OTel 标准语义约定，国际生态广 | 中文社区生态好，国内中间件插件极全，内置服务拓扑图、端点（Endpoint）热度排行、慢 SQL 追踪（自动截取 SQL 语句）与 Java 线程分析（Thread Analysis） |
| 数据能力 | 纯链路追踪为主（OTel 也管指标日志，但后端需自行拼 Prometheus+Grafana+Loki/Tempo） | 开箱即用的「指标 + 链路 + 拓扑 + 告警」一体化平台（后端内置 MAL 指标分析语言计算服务 APDEX 指数、SLA） |
| 探针原理 | Java Agent Instrumentation 修改已加载类的字节码插入拦截器 | 同左（SkyWalking 探针插件基于 ByteBuddy，且做了字段增强不修改原类签名，跨 JVM 通过自定义 ThreadLocal 字段透传 ContextSnapshot） |

探针插件如何在不改变原类 schema 限制（JVM 热替换不能加字段）下跨对象携带上下文？SkyWalking Agent 利用 Instrumentation 的**字节码增强（而非运行时 retransform 限制——因为 Agent 在类首次加载前 premain 阶段就已改写类定义！）**，在目标类里动态添加一个非静态字段 `$SW$CONTEXT$...`（即增强类结构发生在类定义加载那一刻，完全合法），从而把链路上下文对象挂到 Request/Channel 对象上跨线程传递。

## Arthas 在线诊断进阶（生产排障利器） {#arthas}

Arthas（阿里开源）通过 Attach 机制向运行中的 JVM 注入诊断 Agent，不修改业务代码、不重启进程即可在线查看参数返回值、方法耗时、调用链路、内存与线程状态。启动：`java -jar arthas-boot.jar`（或下载全量包执行 `as.sh`）选择目标 Java 进程 PID attach。**安全红线**：线上先用 `watch`/`trace` 配合 `-n 次数` 限制匹配次数与加条件过滤，否则大流量接口的 `watch` 打印海量参数对象 `toString()` 会卡死应用。

### 高频核心命令速查

| 命令 | 常用语法示例 | 用途 |
| --- | --- | --- |
| `dashboard` | `dashboard -n 5` | 实时面板：线程 CPU 占比、堆内存各区使用、GC 次数耗时、运行线程数（类比 top + jstat 合一） |
| `thread` | `thread -n 3`（最忙前 3 个线程并打印栈）<br>`thread -b`（查找死锁线程）<br>`thread --state TIMED_WAITING` | 排查 CPU 飙高（找到最耗 CPU 的线程 ID 十进制转十六进制对应栈）、死锁（直接提示 `Found 1 deadlock` 与互相持有锁地址）、大量线程卡在哪个 Socket 读 |
| `jad` | `jad --source-only com.x.OrderService` | **反编译线上运行的类源码**！排查「明明代码改了上线了行为还是老的」：看线上加载的字节码到底是不是预期版本（还能看 ClassLoader hash 值） |
| `sc` / `sm` | `sc -d com.x.OrderService`（查类详情与加载它的 ClassLoader）<br>`sm com.x.OrderService`（查方法签名与返回类型） | 查类冲突、多版本 jar 包冲突时看类究竟从哪个 jar 路径加载（定位 `NoSuchMethodError` 神器） |
| `watch` | `watch com.x.OrderService create 'params[0],returnObj' '#cost>200' -x 3 -n 5` | 观察方法入参、返回值（或异常 `throwExp`）、耗时；`'#cost>200'` 只打印耗时超 200ms 的调用；`-x 3` 对象展开深度防嵌套太深刷屏 |
| `trace` | `trace com.x.OrderService create '#cost > 100' --skipJDKMethod false -n 3` | 追踪方法内部调用路径与各节点耗时占比，**直接找出慢在哪个下游方法/DB 调用**（`#cost` 指最外层入口耗时，内部各节点显示子耗时与总占比百分比） |
| `stack` | `stack com.x.OrderService pay -n 3` | 只看调用栈路径（不打印每步耗时），排查「这个方法是从哪条代码路径被调进来的」 |
| `monitor` | `monitor -c 10 com.x.OrderService create` | 每 10 秒汇总统计方法的调用次数、成功率、失败率、平均耗时（像实时监控报表） |
| `getstatic` | `getstatic com.x.ConfigHolder INSTANCE` | 查看静态字段当前内存中的真实值（确认配置热更新到底生效没） |
| `ognl` | `ognl '@com.x.ConfigHolder@map.size()'` | 执行 OGNL 表达式读取静态对象或调用 Spring 容器内 Bean 的方法（慎用写操作 OGNL 如清空 Map，救急也可） |
| `tt` (TimeTunnel) | `tt -t com.x.OrderService create -n 5` → 事后 `tt -i 1000` 重放 / `tt -i 1000 -w 'params[0].toString()'` | **时光机**：录制指定方法的每次调用现场（入参和返回值快照），事后反复查看某次异常请求时的具体参数，无需每次线上用户重现问题 |

### 结合 JDK 工具快速定位 CPU 飙高与 OOM

**CPU 100% 标准排查链路**（容器/虚机通用，前提是容器内装了 `top`/`jstack` 或用 Arthas `thread -n 3`）：

```bash
# 1. top 找出占用 CPU 最高的 Java 进程 PID（如 1234）
top
# 2. top -Hp 找出该进程内最耗 CPU 的线程 TID（如 12580）
top -H -p 1234
# 3. 将十进制 TID 12580 转为十六进制（小写）：12580 -> 0x3114
printf '%x\n' 12580
# 4. 打印 Java 线程栈，用十六进制 nid=0x3114 搜索对应线程栈在做什么
jstack 1234 | grep -A 30 -i '3114'
```

常见结果模式：栈顶落在业务正则表达式匹配（灾难性回溯 ReDoS！如 `(a+)+$` 匹配长字符串）、JSON 序列化死循环（双向关联没加 `@JsonIgnore` 导致 Jackson 不断反射序列化）、HashMap 死循环（JDK 7 并发扩容遗留问题）或大量 GC 线程在跑（则栈顶是 `GC task thread` 或 JIT 编译线程，对应排查堆内存）。

**CPU 飙高之外的常用工具对比**：

| 工具 | 用途 | 特点 |
| --- | --- | --- |
| `jcmd <pid> GC.heap_dump -all filename.hprof` | 生成堆转储文件 | 比 `jmap -dump` 更现代（JDK 推荐 `jcmd` 统一诊断入口）；加 `-all` 或默认（JDK 9+ 默认只导存活对象触发 Full GC，`-all` 导所有含垃圾对象） |
| `jcmd <pid> Thread.print` / `VM.flags` / `GC.heap_info` | 看线程栈、JVM 参数、堆布局 | 容器内比 `jps`/`jmap` 更可靠 |
| Eclipse MAT（Memory Analyzer） | 离线分析 `.hprof` 文件 | 核心看 **Dominator Tree（支配树）** 与 **Leak Suspects 报告**：支配树按「Retained Heap（保留堆大小 = 如果释放该对象能连带释放的所有对象内存总和）」从大到小排序，第一名往往就是泄漏的缓存大 Map 或 `byte[]` 缓冲池；「Path to GC Roots」排除弱/软引用找到是谁用强引用拽着它不放 |
| JFR / JMC（JDK Mission Control） | 低开销持续飞行记录 | JDK 25 新增精确方法计时事件 `jdk.MethodTiming`（JEP 520）可精准统计目标方法调用次数/平均耗时/最大耗时，比采样统计更适合定位特定低频慢方法（基础用法见 [Java 25 笔记](/java/java25-springboot4#java-25-jeps)） |

## Docker 镜像构建与 Buildpacks 最佳实践 {#docker-build}

### 多层分层镜像（Layered Jar）原理

传统 Dockerfile 把 `COPY target/app.jar app.jar` 做成单独一层：Spring Boot Fat Jar 通常 100~200MB，里面 90% 是**极少变动的第三方依赖 jar**（Spring、Netty、Jackson、Druid 等），只有 10% 是你每天改的业务代码。每次改一行代码重新构建推送，Docker 都要上传推送整个 150MB 的 jar 层，极慢。

Spring Boot 3.3+ / 4 支持 `tools` 分层模式（Boot 3 的 `layertools` 在 Boot 4 已被 `tools` 替代，层分类为 `dependencies`、`spring-boot-loader`、`snapshot-dependencies`、`application`）：

```dockerfile
# ---------- 第一阶段：构建与拆层 ----------
FROM eclipse-temurin:25-jdk AS builder
WORKDIR /workspace
COPY . /workspace
# 若使用 Maven Wrapper，也可以在 CI 外部先 mvn package，镜像内只拆层加速构建
RUN ./mvnw clean package -DskipTests -B
# 使用 Spring Boot 提取分层目录（Boot 4 使用 tools:jarmode，Boot 3 用 layertools:jarmode）
RUN java -Djarmode=tools -jar target/*.jar extract --layers --destination extracted

# ---------- 第二阶段：精简运行时镜像 ----------
FROM eclipse-temurin:25-jre
WORKDIR /app
# 创建非 root 用户运行容器，满足安全基线
RUN groupadd -r app && useradd -r -g app app
# 按变动频率从低到高依次 COPY：依赖层变动最少，Docker 层缓存命中率最高，日常发布只需推送几 MB 的 application 层！
COPY --from=builder /workspace/extracted/dependencies/ ./
COPY --from=builder /workspace/extracted/spring-boot-loader/ ./
COPY --from=builder /workspace/extracted/snapshot-dependencies/ ./
COPY --from=builder /workspace/extracted/application/ ./

USER app
EXPOSE 8080
# exec 形式启动（不要写 shell 形式 "java -jar ..." 的 sh -c 包装！否则 Java 进程不是 PID 1，收不到 K8s 发的 SIGTERM 信号，优雅停机失效！）
# JVM 参数通过 JAVA_TOOL_OPTIONS 环境变量传入，方便 K8s 部署时外部覆盖
ENTRYPOINT ["java", "org.springframework.boot.loader.launch.JarLauncher"]
```

**关键细节**：
1. 镜像基础镜像用 `-jre` 精简版（或 `eclipse-temurin:25-jre-noble`）减小镜像体积与攻击面；若需要 Arthas/jstack 现场排查，运行时 JDK 工具在 slim JRE 里没有（可单独在排障时用 `kubectl debug` ephemeral 容器挂载排查工具镜像 `kubectl debug -it pod/xxx --image=eclipse-temurin:25-jdk --target=java-container` 共享进程命名空间执行 jstack/jmap，不污染生产镜像）。
2. Spring Boot 4 JarLauncher 类全名为 `org.springframework.boot.loader.launch.JarLauncher`（`launcher` 子包），Boot 3 相同；分层提取目录里 `dependencies` 对应 `BOOT-INF/lib` 内容平铺拷贝，直接运行 JarLauncher 即可识别。

### Cloud Native Buildpacks（Paketo）替代手写 Dockerfile

Spring Boot Maven/Gradle 插件内置 `spring-boot:build-image`（基于 Buildpacks 调用 Docker daemon 构建 OCI 镜像，不需要 Dockerfile）：
- 自动按依赖/类加载拆层、自动选择 Paketo Java 运行时（BellSoft Liberica JRE / Temurin）、自动配置 JVM 内存参数（默认检测 cgroup 内存限制并按比例分配堆/非堆/线程栈）。
- 支持构建 **GraalVM Native Image**（`mvn spring-boot:build-image -Pnative`）或 **Project CRaC** 检查点恢复镜像（极致冷启动方案，启动时间从秒级压到毫秒级，但对反射动态代理和资源加载有兼容性要求，需配合 Spring AOT 预处理适配）。

## Kubernetes 探针、资源配置与 JVM 容器感知 {#kubernetes-deploy}

### 三种探针的职责与 Spring Boot 配置

K8s 对 Pod 健康维护三种探针，配错探针是线上故障放大器（如把 DB 抖动时 `readiness` 与 `liveness` 都配成深度检查，导致 DB 短暂超时 → K8s 把所有 Pod 判定不健康并**重启全部 Java 实例** → 实例重启狂建连接把 DB 彻底压垮的雪崩！）：

| 探针类型 | 作用 | 失败动作 | 应该检查什么 | 禁忌 |
| --- | --- | --- | --- | --- |
| `startupProbe` 启动探针 | 保护慢启动应用（Java 应用冷启动可能要 20~60 秒） | 超过失败次数阈值则重启容器 | 应用进程是否已启动完成 | 启用它后 `livenessProbe` 会等它成功才启动检查 |
| `livenessProbe` 存活探针 | 判断容器是否**死锁/假死**（进程活着但内部死循环、死锁无法工作） | **杀死容器并重启 Pod**（非常粗暴！） | 只检查应用自身内部能否响应（`/actuator/health/liveness`），只反映 Spring `ApplicationAvailability` 内部存活状态 | **严禁检查外部依赖**（如 MySQL、Redis、下游微服务可达性）！外部 DB 宕机你重启自己 Pod 毫无意义反而雪上加霜 |
| `readinessProbe` 就绪探针 | 判断当前 Pod 是否可以**接收用户流量** | 从 K8s Service 的 Endpoints 列表中**摘除该 Pod IP**（不重启容器！流量切给其他健康实例） | 应用自身是否初始化完毕可服务（`/actuator/health/readiness`，可包含内部队列就绪状态，必要时含关键本地缓存预热完成标志） | 同样慎用重外部依赖探针——若所有实例依赖同一个 Nacos/DB，外部一抖动所有实例 readiness 同时 DOWN，整个服务后端 Endpoints 清零全部 503 |

Spring Boot 配置示例（开启 probes 分组）：

```yaml
management:
  endpoint:
    health:
      probes:
        enabled: true # Boot 3.5+/4.x 在 K8s 环境默认启用（检测环境变量 KUBERNETES_SERVICE_HOST），本地默认关
  health:
    livenessstate:
      enabled: true
    readinessstate:
      enabled: true
```

对应 K8s Deployment 探针 YAML：

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: order-service
spec:
  replicas: 4
  strategy:
    rollingUpdate:
      maxSurge: 1        # 滚动升级最多多出 1 个新 Pod（避免一次性挤爆资源配额）
      maxUnavailable: 0  # 保证升级期间可用副本数绝不下降
  selector:
    matchLabels:
      app: order-service
  template:
    metadata:
      labels:
        app: order-service
      annotations:
        prometheus.io/scrape: "true"
        prometheus.io/port: "9090"
    spec:
      terminationGracePeriodSeconds: 60 # K8s 优雅停机总预算（秒）：默认仅 30s，不够长链路请求处理完！
      containers:
        - name: order-service
          image: registry.example.com/order-service:1.0.5
          ports:
            - containerPort: 8080
            - containerPort: 9090
          env:
            - name: JAVA_TOOL_OPTIONS
              value: "-XX:+UseZGC -XX:InitialRAMPercentage=50.0 -XX:MaxRAMPercentage=65.0 -XX:+ExitOnOutOfMemoryError"
            - name: TZ
              value: "Asia/Shanghai"
          startupProbe:
            httpGet:
              path: /actuator/health/liveness
              port: 9090
            periodSeconds: 5
            failureThreshold: 30   # 最长允许 5*30=150 秒启动，避免慢启动被 liveness 误杀陷入 CrashLoopBackOff
          livenessProbe:
            httpGet:
              path: /actuator/health/liveness
              port: 9090
            periodSeconds: 15
            timeoutSeconds: 3
            failureThreshold: 3    # 连续 3 次失败（45秒）才重启，过滤短暂 GC 抖动
          readinessProbe:
            httpGet:
              path: /actuator/health/readiness
              port: 9090
            periodSeconds: 10
            timeoutSeconds: 3
            failureThreshold: 3
          resources:
            requests:
              cpu: "500m"       # 调度保证：K8s 调度器按 requests 找有空闲节点的机器放置 Pod
              memory: "2Gi"     # 关键！内存必须 requests == limits（见下方解释）
            limits:
              cpu: "2"          # CPU 上限：使用超出会被限流（CFS Throttling），不会直接杀 Pod！
              memory: "2Gi"     # 内存硬顶：RSS 超过此值立刻被 cgroup OOM Killer 杀掉（OOMKilled，Exit 137）！
```

### CPU Limits 限流与 JVM 容器感知参数详解

1. **CPU Limits 的「隐式 Throttling」坑**：JVM 启动时根据容器 cgroup 检测到的 CPU 配额（若 limit 为 2 核）计算 `Runtime.getRuntime().availableProcessors() = 2`，GC 线程数、ForkJoinPool commonPool、Netty 默认 EventLoop 线程数（`2 * availableProcessors`）均以此为准。但如果 Pod 配置了 `cpu: limit = "2"` 而机器节点本身有 64 核，若 JVM 版本太老（JDK 8u191 之前）读的是宿主机 64 核，会狂开几十个 GC 线程把 2 核配额瞬间打满，导致 **CFS Quota Throttling**（Linux 按 100ms 为周期配额限制 CPU 使用时间，哪怕只用了 10ms 打满配额，剩下 90ms 整个容器所有 Java 线程被冻结！），表现为**平均 CPU 使用率看着只有 30%，接口 RT 却经常周期性飙高抖动**。
   - 诊断：查看容器内 `/sys/fs/cgroup/cpu.stat`（或 cgroup v1 的 `cpu.stat`）中 `nr_throttled` 和 `throttled_usec` 是否快速增长。
   - 解决：调大 CPU limit、或去掉 CPU limit 只留 `requests`（依赖调度器预留并允许突发利用空闲 CPU）、或显式 `-XX:ActiveProcessorCount=2` 固定 JVM 感知的核数。
2. **内存 requests 必须等于 limits**：K8s 节点内存不足触发驱逐（Eviction）时，优先驱逐 `memory limits > requests`（Burstable 弹性类）的 Pod；而把内存 requests 设为等于 limits 使 Pod 进入 Guaranteed 保障级别，最大限度避免节点压力下被驱逐。
3. **JVM 堆与堆外内存预算**：Java 进程在容器里的总 RSS = **堆内存（`-Xmx`） + Metaspace 元空间 + 直接内存（DirectByteBuf，Netty 大量使用！） + 线程栈（线程数 × 1MB） + CodeCache（JIT 编译代码） + JVM 自身开销**。
   - 若只写 `-Xmx2g` 而 Pod memory limit 是 `2Gi`：堆就吃满了 2GB，加上 512MB 直接内存和 Metaspace，总 RSS 超过 2Gi，Linux 内核直接 **OOMKilled（退出码 137）**——注意这和 Java 的 `OutOfMemoryError: Java heap space` 完全不同，日志里不会有 Java OOM 堆栈！
   - 正确配置：用 `-XX:InitialRAMPercentage=50.0 -XX:MaxRAMPercentage=65.0` 让 JVM 按容器 limits 百分比分配最大堆（例如 2Gi limit 给堆最多 ~1.3Gi，剩下 700MB 留给直接内存、Metaspace 和栈空间），并限制 `-XX:MaxDirectMemorySize=256m` 显式约束 Netty 直接内存上限，配 `-XX:+ExitOnOutOfMemoryError`（发生 Java OOM 时立即退出 JVM 让 K8s 重启，避免半死不活拖着），再把 GC 日志输出到 stdout（`-Xlog:gc*:stdout:time,level,tags`，用 `kubectl logs` 直接看）。

### 优雅停机全链路时序（Java + Spring Cloud + K8s）

K8s 更新/缩容删 Pod 的标准停机流程（最容易出问题的是「新 Pod 起来了，旧 Pod 还在被上游/网关调用」或「Pod 已退出但服务发现还没摘除」）：

```text
t=0s      K8s 决定删除 Pod（如滚动发布新 ReplicaSet 或手动 kubectl delete pod）
          ┌─ 控制面动作：将 Pod 标记 Terminating，并从所有关联 Service Endpoints 中移除（异步传播至 kube-proxy 和 Ingress！）
          └─ kubelet 动作：向容器内 PID 1 进程发送 SIGTERM 信号
t=0~Ns    Spring Boot 收到 SIGTERM（需开启 server.shutdown=graceful 或默认 lifecycle 超时）：
          1. Spring Cloud 服务注册监听器收到 ContextClose 或 SmartLifecycle 停机回调：主动注销 Nacos 实例（或等 gRPC 断开自动摘除）；
          2. Spring Boot Graceful Shutdown 立即把内嵌 Web Server 置为「拒绝新请求」状态（新请求直接拒绝或拒连接），但给已接入的在途请求继续执行的时间；
          3. 继续处理在途请求直到全部完成或超时（spring.lifecycle.timeout-per-shutdown-phase=30s）；
          4. 关闭 @Async 线程池、销毁单例 Bean（关闭 HikariCP 数据源连接池、关闭 Kafka Consumer、MQ 监听器停止拉取消息）、最后关闭 Nacos 客户端连接。
t=Ns      若 N 秒后进程仍未退出，或达到 terminationGracePeriodSeconds：
          K8s 直接发送 SIGKILL（强制杀死，不可捕获！此时未处理完事务强制中断、内存未刷盘数据丢失）！
```

避坑要点与配置：
1. 开启 Spring Boot 优雅停机：

```yaml
server:
  shutdown: graceful # 开启优雅停机（Tomcat 停止接收新连接，等待在途请求处理完）
spring:
  lifecycle:
    timeout-per-shutdown-phase: 30s # 停机阶段最长等待 30 秒，必须小于 K8s 的 terminationGracePeriodSeconds！
cloud: # 若使用 Spring Cloud LoadBalancer 客户端负载均衡，客户端本地缓存服务列表默认有 30 秒左右缓存延迟
  # Nacos 客户端实例列表推送延迟通常 1s 内，但 Ribbon/LoadBalancer 缓存（TTL 默认 30s）可能还在拿旧 IP 列表！
```

2. **为什么不能只靠 K8s 从 Endpoints 摘除就认为流量立刻停了**：
   - K8s Endpoints 更新传给节点 kube-proxy 有延迟（通常 1~3s）；上游如果是直接通过 Nacos 服务发现调用你（微服务 RPC），Nacos 摘除又走客户端本地缓存，上游客户端可能 1~3 秒还会继续向你的旧 IP 发新请求，若此时 Spring 已经把 Tomcat 关了就会报 `Connection refused`。
   - **生产常见解法：加 `preStop` 钩子 sleep 或主动下线**。在 K8s 配置 `lifecycle.preStop.exec.command: ["sh", "-c", "sleep 10"]`（或调用预下线接口把 Nacos 权重设为 0 / 注销实例），让 K8s 在发 SIGTERM **之前**先等待 10 秒，给「注册中心摘除 → 上游客户端刷新本地服务列表缓存 → 链路追踪与负载均衡停止路由到此 IP」留出缓冲时间！这段时间计入 `terminationGracePeriodSeconds` 总预算，所以总超时 60s 时 preStop sleep 10s + Spring graceful 30s 留 20s 余量最稳妥。
3. **优雅停机与消息消费**：Kafka Consumer 在容器收到 SIGTERM 时应主动 `close()` 触发 Consumer Group 再均衡（Rebalance）把分区平滑交接给其他存活消费者，否则死等 session.timeout.ms（默认 10~45 秒）其他消费者才能接管分区，造成消息积压延迟飙升。Spring Kafka 默认容器关闭已带 graceful 处理，自定义消费者要确保 close 在停机超时预算内完成。
