# 链路追踪

## 难度: ★★★★☆ | 预计时间: 4-6小时

## 背景

一次用户请求穿过网关、订单、库存、支付多个服务，出问题只看单机日志如同盲人摸象。分布式链路追踪用 traceId 串联全链路、spanId 标注每跳，配合采样与聚合呈现拓扑与耗时。OpenTelemetry 已成为事实标准。

本任务手写最小追踪上下文传播，再接入 OpenTelemetry + Zipkin 观察完整链路。

## 目标

完成本任务后，你将能够：
- 解释 Trace/Span/上下文传播（W3C traceparent）模型
- 手写跨 HTTP 的 traceId 透传与 span 记录
- 部署 Zipkin 并接入 OpenTelemetry Java Agent 无侵入埋点
- 用调用链定位一次跨服务慢请求的根因

## 功能需求

1. **模型笔记（tracing-notes.md）**
   - Trace/Span/parent span 关系图；采样策略（头部采样/尾部采样）说明
2. **手写上下文传播（MiniTracer.java + 过滤器）**
   - TraceContext（traceId/spanId/parentSpanId）ThreadLocal 管理
   - HTTP Filter：入站解析 W3C traceparent（无则生成），出站 HttpClient 注入
   - span 记录：名称、开始/结束时间、标签（http.status），输出结构化日志
3. **三服务链路（order→stock→payment 演示服务）**
   - 一次请求跨三服务，日志中 traceId 一致；手工按 traceId 串联三段日志输出
4. **OpenTelemetry + Zipkin 实战（otel-zipkin-lab.md）**
   - OTel Java Agent（-javaagent）无侵入接入三个服务，Zipkin 收集
   - Zipkin UI 截图/描述：完整拓扑、每 span 耗时、依赖图
5. **根因定位演练**
   - 给 stock 服务注入 800ms 延迟：在 Zipkin 中一眼定位慢 span；对照手写日志验证同结论

## 输入

- 三个演示服务（Spring Boot）与负载脚本
- OTel agent jar 与 Zipkin 容器

## 输出

- 手写追踪日志样例；Zipkin 实验记录；定位演练报告

## 约束

1. Spring Boot 3 + JDK 17；OTel agent 版本写明
2. 手写版仅覆盖 HTTP 传播（异步/MQ 传播在笔记讨论）
3. traceId 用 16 字节 hex（128bit），符合 W3C 规范

## 性能要求

- 手写埋点单请求开销 <1ms（对比开关前后耗时）

## 异常情况

- 异步线程池导致 ThreadLocal 丢失的问题：演示 + 手写装饰器（TaskDecorator）修复
- traceparent 格式非法时的容错（降级为新建 trace）

## 验收标准

1. 三服务同请求 traceId 一致（日志证据）
2. span 树结构正确（parent 指向无误）
3. Zipkin 中三服务链路与耗时分布完整可见
4. 延迟注入定位实验成功且与手写版结论一致
5. 编译运行无错误

## 测试要求

1. 并发 50 请求下 traceId 无串号（每请求唯一且线程内一致）
2. 服务间异常（500）时 span 标记 error 的传播
3. 四层调用嵌套的 span 层级正确性

## 交付要求

1. MiniTracer 代码与三服务过滤器集成
2. `otel-zipkin-lab.md`、`tracing-notes.md`
3. 定位演练报告

## 提示

- traceId 生成一次全链路共用，spanId 每跳新生成，parent 指向发起方
- ThreadLocal 是传播的载体，线程切换处（异步/MQ）是所有追踪方案的难点
- OTel agent 自动埋点覆盖 HTTP/gRPC/JDBC，先无侵入后按需手动 span
- 采样率是成本与观测性的权衡：头部采样实现简单，尾部采样保慢请求
