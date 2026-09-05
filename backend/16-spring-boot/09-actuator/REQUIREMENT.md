# Actuator

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

Spring Boot Actuator 是生产级运维入口：健康检查、指标采集、环境审计、线程转储等端点开箱即用，也是 Prometheus/Grafana 监控体系与 Kubernetes 探针的数据源。理解端点暴露规则（management.endpoints.web.exposure）与健康指示器聚合机制，是上线前的必修课。

本任务启用并定制 Actuator 端点，实现自定义 HealthIndicator 与业务指标，模拟 K8s 探针接法。

## 目标

完成本任务后，你将能够：
- 启用 Actuator 并按需暴露端点（默认仅 health，手动放开 info/metrics/env）
- 访问 /actuator/health 及其细节（DOWN 时聚合状态与组件明细）
- 实现 MICrometer 自定义指标（Counter/Gauge/Timer）并在 /actuator/metrics 查询
- 编写自定义 HealthIndicator 并验证 UP/DOWN 聚合逻辑
- 配置 liveness/readiness 探针端点（K8s 场景）
- 理解端点暴露（exposure）与启用（enabled）两层开关的区别

## 功能需求

1. **依赖与暴露配置（application.yml）**
   - `management.endpoints.web.exposure.include=health,info,metrics,env,threaddump`
   - `management.endpoint.health.show-details=always`、`management.endpoints.web.base-path=/manage`（自定义 base-path）
   - `management.endpoint.health.probes.enabled=true`
2. **info 端点内容（InfoContributor）**
   - `management.info.java.enabled=true` 与 build 信息（pom 中 spring-boot-maven-plugin 的 build-info goal）
   - 自定义 `BizInfoContributor implements InfoContributor`：贡献 `{"biz": {"module": "actuator-demo", "version": "1.0"}}`
3. **自定义健康指示器**
   - `ExternalApiHealthIndicator extends AbstractHealthIndicator`：doHealthCheck 中探测 `app.external-api.url`（本地起一个可控的 Mock 服务或可用/不可用开关属性），DOWN 时返回 details（url、错误）
   - `management.health.<key>.enabled` 开关验证
4. **业务指标（Micrometer）**
   - `OrderMetricsService`：`Counter orderCreatedCounter`（Counter.builder("biz.order.created").tag("channel","web")）、`Gauge` 监控内存 Map 大小、`Timer` 统计 `simulateProcess()` 耗时
   - `GET /biz/orders`：调用上述方法产生指标
5. **探针端点**
   - `/manage/health/liveness` 与 `/manage/health/readiness` 可访问，readiness 通过 `ApplicationAvailability` 状态切换（模拟优雅上下线：手动改变 readiness 状态的接口 `POST /biz/availability?state=REFUSING_TRAFFIC`）
6. **安全提示（文档要求）**
   - actuator-notes.md：env/threaddump 等敏感端点的暴露风险、生产建议（只放 health/prometheus、management 端口分离 `management.server.port`）

## 输入

- 配置项：如上 application.yml
- 外部 API 地址：`app.external-api.url`（默认 `http://localhost:19999/ping`，由测试内嵌服务提供）
- 业务触发：`GET /biz/orders`（创建订单计数）、`POST /biz/availability`（state=ACCEPTING_TRAFFIC/REFUSING_TRAFFIC）
- 指标查询：`/manage/metrics/biz.order.created?tag=channel:web`

## 输出

- GET /manage/health：`{"status":"UP","components":{"externalApi":{"status":"UP","details":{...}},"ping":...,"diskSpace":...}}`
- 外部 API 不可用时：health 整体 DOWN，components.externalApi.details 含错误信息
- GET /manage/info：含 `{"biz":{"module":"actuator-demo","version":"1.0"}}` 与 java 版本
- GET /manage/metrics/biz.order.created：`{"name":"biz.order.created","measurements":[{"statistic":"COUNT","value":N}],"availableTags":[...]}`
- GET /manage/metrics/biz.order.process：Timer 指标，含 COUNT/TOTAL_TIME/MAX
- readiness 切为 REFUSING_TRAFFIC 后：`/manage/health/readiness` 返回 `{"status":"OUT_OF_SERVICE"}`（或等价状态）

## 约束

1. JDK 17+，Spring Boot 3.2+（spring-boot-starter-actuator + micrometer-core），Maven 构建
2. 禁止把 env/threaddump 暴露在默认 8080 端口作为"最终配置"：演示后 notes 中给出生产收敛配置（management.server.port 分离）
3. 自定义指标命名遵循 Micrometer 规范（点分隔小写，禁止驼峰），tag value 非空
4. ExternalApiHealthIndicator 的探测超时必须设置（不超过 2 秒），禁止无限等待拖垮 health 端点
5. readiness 切换必须用 ApplicationAvailability API（ApplicationAvailabilityBeanManager 或事件），禁止只改内存布尔值

## 性能要求

health 端点 P95 不超过 200ms（含外部探测超时上限 2 秒的场景单独说明）；指标计数在 10000 次请求下无锁竞争导致的延迟劣化（Counter 内部为长加法），10000 次 /biz/orders 总耗时不超过 10 秒。

## 异常情况

1. 外部 API 不可达：ExternalApiHealthIndicator 返回 DOWN，整体 health 变 DOWN（聚合最差状态），details 含异常摘要
2. 未暴露端点被访问（如 /manage/heapdump 未 include）：404，验证 exposure 与 enabled 的区别（enabled=true 但未暴露同样 404）
3. readiness 强制 REFUSING_TRAFFIC 后业务端点仍可用：说明探针只影响路由层感知，不影响应用本身，记录结论
4. Gauge 绑定的对象被 GC/置空：指标消失或为 NaN，需验证并说明 Gauge 需持强引用
5. 指标名不合法（含空格/大写）：Micrometer 自动规范化，验证实际存储名

## 验收标准

1. /manage/health 返回聚合状态，show-details=always 时可见 externalApi 组件
2. 外部 API 探测失败时整体 DOWN，恢复后 UP（可切换的 Mock 服务）
3. /manage/info 包含 biz 自定义信息与 build/java 信息
4. biz.order.created 计数随请求递增，tag 过滤查询正确
5. Timer 指标记录了 simulateProcess 的调用次数与总耗时
6. liveness/readiness 两个探针端点可访问，readiness 切换生效
7. `mvn test` 全部通过

## 测试要求

1. 正常场景：health/info/metrics 三个端点的结构断言
2. 边界场景：指标 tag 过滤、外部 API 超时（Mock 服务 delay 3 秒触发 2 秒超时 DOWN）
3. 异常场景：Mock 服务宕机 -> DOWN -> 重启 -> UP 的状态流转
4. 探针场景：readiness 两态切换断言
5. 暴露场景：未 include 的端点 404
6. 指标断言用 MeterRegistry 直接查询（测试内），HTTP 层断言 measurements JSON

## 交付要求

```
16-spring-boot/09-actuator/
├── pom.xml                                    # actuator + build-info goal
├── actuator-notes.md                          # 端点清单、暴露/启用区别、生产收敛建议
├── src/main/java/demo/actuator/
│   ├── ActuatorDemoApplication.java
│   ├── health/ExternalApiHealthIndicator.java
│   ├── info/BizInfoContributor.java
│   ├── metrics/OrderMetricsService.java
│   ├── metrics/BizOrderController.java        # GET /biz/orders、POST /biz/availability
│   └── config/AvailabilityToggler.java
├── src/main/resources/application.yml
└── src/test/java/demo/actuator/
    ├── HealthEndpointTest.java
    ├── CustomMetricsTest.java
    └── AvailabilityProbeTest.java
```

## 提示

- 默认只暴露 health 是刻意的安全设计：exposure.include 是白名单，而不是"关闭了就安全"
- HealthIndicator 的聚合规则是"最差状态获胜"，一个组件 DOWN 整体 DOWN——K8s 会因此摘流量，这是它存在的意义
- Gauge 不自己累积，它只是"某时刻读一下"的钩子，计数场景要用 Counter
- liveness 关注"进程死没死"（挂了重启），readiness 关注"能不能接流量"（挂了摘除）——两者混用会引发重启风暴
- management.server.port 与主端口分离后，运维端点不再暴露给公网，这是最朴素有效的隔离
