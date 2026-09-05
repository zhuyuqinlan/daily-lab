# 事件机制

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

Spring 事件机制是容器内的观察者模式：ApplicationEventPublisher 发布事件，@EventListener 监听处理，配合 @Async 实现异步、@TransactionalEventListener 实现事务提交后处理。它是解耦业务流程（如"下单成功后发通知"）的标准手段，也是 Spring Boot 启动事件、Spring Cloud 总线事件的底层基础。

本任务用纯注解容器实现自定义事件体系，覆盖同步、异步、条件、事务绑定四类监听器，并实测事件的传播时序。

## 目标

完成本任务后，你将能够：
- 定义自定义 ApplicationEvent 并用 ApplicationEventPublisher 发布
- 使用 @EventListener 接收事件，支持按事件类型与返回值转发两种方式
- 用 @Order 控制多个同步监听器的执行顺序
- 用 @Async 将监听器转为异步执行（含自定义 Executor 与异常处理）
- 使用 @TransactionalEventListener 区分 BEFORE_COMMIT/AFTER_COMMIT/AFTER_ROLLBACK 三种事务阶段
- 用 @TransactionalEventListener(phase=...) 与条件监听（condition 属性）构建"订单事件流水线"

## 功能需求

1. **事件定义**
   - `OrderCreatedEvent`（字段：orderId、amountCents）、`OrderPaidEvent`（orderId）、`AuditEvent`（message）
   - 继承 `ApplicationEvent` 或为普通 POJO（Spring 4.2+ 支持 POJO 事件，两种都实现并在 README 说明差异）
2. **OrderEventPublisher 类**
   - 注入 ApplicationEventPublisher，提供 `void publishOrderCreated(String orderId, long amountCents)` 与 `void publishOrderPaid(String orderId)`
3. **同步监听器 OrderListeners 类**
   - `@EventListener` 处理 OrderCreatedEvent：按 @Order(1)/(2) 两个方法，依次向 EventTracker 记录
   - 条件监听：`@EventListener(condition = "#event.amountCents > 10000")` 只处理大额订单
   - 返回值转发：监听 OrderCreatedEvent 后返回 AuditEvent，由容器继续发布，最终被 AuditListener 接收
4. **异步监听器 AsyncListeners 类**
   - 自定义 `EventExecutorConfig`（@Configuration + @EnableAsync，定义名为 `eventExecutor` 的 ThreadPoolTaskExecutor Bean，核心 2 最大 4 队列 100）
   - `@Async("eventExecutor") @EventListener` 处理 OrderPaidEvent，记录线程名
   - `AsyncUncaughtExceptionHandler` 捕获异步监听器抛出的异常
5. **事务绑定监听器 TransactionalOrderListener 类**
   - `@TransactionalEventListener(phase = AFTER_COMMIT)` 记录提交后动作
   - `@TransactionalEventListener(phase = AFTER_ROLLBACK)` 记录回滚动作
   - 配合 09 任务前的简单事务使用（此处用 spring-jdbc + H2 的 DataSourceTransactionManager，写明配置），发布端方法标注 @Transactional
6. **EventDemo 可运行类**
   - 依次演示：同步顺序、条件过滤、返回值链、异步线程、事务提交后触发、回滚后触发
7. **EventTracker**
   - singleton 收集器，记录 `序号|事件|线程名|阶段`，供 demo 与测试断言

## 输入

- 订单号：`String orderId`，格式 `O` + 1 到 8 位数字
- 金额：`long amountCents`，范围 1 到 10000000，10000 为条件监听阈值
- 事务结果：布尔值（控制 service 方法内是否抛异常以触发回滚）

## 输出

- 同步顺序：Tracker 中两条 OrderCreatedEvent 记录按 @Order 排列，线程名均为主线程
- 条件过滤：amountCents=50000 的记录存在，amountCents=100 的被过滤
- 返回值链：发布 1 次 OrderCreatedEvent 后 Tracker 中出现 1 条 AuditEvent 记录
- 异步：OrderPaidEvent 处理记录的线程名含 `eventExecutor-`，且不等主流程完成即返回
- 事务场景：提交成功出现 `AFTER_COMMIT` 记录；回滚场景出现 `AFTER_ROLLBACK` 记录且无 AFTER_COMMIT

## 约束

1. Java 17+，Spring Framework 6.x（spring-context + spring-jdbc + spring-tx + H2 2.x），AnnotationConfigApplicationContext 启动，禁止 Boot
2. @Async 必须显式指定自定义 Executor，禁止使用默认 SimpleAsyncTaskExecutor（无复用）
3. @TransactionalEventListener 的默认 phase（AFTER_COMMIT）与 fallbackExecution 行为需在 README 说明：无事务时默认不执行
4. 事件 POJO 与 ApplicationEvent 两种风格都要出现
5. EventTracker 为唯一断言数据来源，日志仅供人读

## 性能要求

无特殊性能要求，重点在于理解传播时序；异步监听器处理 100 个事件的总时长不超过 5 秒（4 线程池）。

## 异常情况

1. 同步监听器抛异常：异常向发布方传播，publish 调用处捕获，需验证发布方收到原异常
2. 异步监听器抛异常：不传播给发布方，由 AsyncUncaughtExceptionHandler 记录，需验证两者行为差异
3. 无事务上下文发布事件：@TransactionalEventListener 默认不触发（fallbackExecution=false），需实测并记录
4. 事务回滚：AFTER_COMMIT 不执行、AFTER_ROLLBACK 执行，用 Tracker 断言
5. 监听器返回不支持的事件类型：验证返回 null 时不发布

## 验收标准

1. 同步监听按 @Order 顺序执行，同线程
2. condition 表达式正确过滤小额订单
3. 返回值转发链完整（一次发布产生一条派生事件记录）
4. 异步监听运行在 eventExecutor 线程池，发布方不被阻塞（发布耗时 < 10ms）
5. AFTER_COMMIT 与 AFTER_ROLLBACK 两个阶段互斥触发
6. 无事务时 @TransactionalEventListener 默认不执行的结论有实验佐证
7. `mvn test` 全部通过

## 测试要求

1. 正常场景：四类监听器各自的触发与记录
2. 边界场景：金额恰为 10000（不满足 > 条件）、事件无监听器（正常不报错）
3. 异常场景：同步/异步监听器异常传播差异、无事务 fallback 行为
4. 并发场景：异步监听器多线程写入 Tracker 的线程安全性
5. 事务场景：提交与回滚各一次，断言记录集合
6. 异步测试使用 CountDownLatch 或轮询等待，禁止 Thread.sleep 固定等待

## 交付要求

```
15-spring/06-event/
├── pom.xml
├── README.md                     # 事件机制笔记：同步/异步/事务监听时序 + POJO 事件说明
├── src/main/java/spring/event/
│   ├── AppConfig.java
│   ├── EventExecutorConfig.java
│   ├── event/OrderCreatedEvent.java
│   ├── event/OrderPaidEvent.java
│   ├── event/AuditEvent.java
│   ├── publisher/OrderEventPublisher.java
│   ├── listener/OrderListeners.java
│   ├── listener/AsyncListeners.java
│   ├── listener/AuditListener.java
│   ├── listener/TransactionalOrderListener.java
│   ├── service/OrderTxService.java
│   ├── EventTracker.java
│   └── EventDemo.java
└── src/test/java/spring/event/
    ├── SyncListenerTest.java
    ├── AsyncListenerTest.java
    └── TransactionalListenerTest.java
```

## 提示

- @TransactionalEventListener 的经典坑：发布在事务外，监听器静默不执行——fallbackExecution 属性就是为它准备的
- 事件监听器默认同步，"发完事件立刻查库发现数据还没落"是 AFTER_COMMIT 语义下的常见误解（同一线程同一连接）
- 返回值转发让事件链成为可能：A 监听器处理后返回 B 事件，容器会继续发布 B
- @Async 生效前提是 @EnableAsync 且容器内存在 Executor Bean；默认 SimpleAsyncTaskExecutor 每次新建线程
- 事务监听器的 AFTER_COMMIT 中再做 DB 写入要小心：事务已提交，失败无法随原事务回滚
