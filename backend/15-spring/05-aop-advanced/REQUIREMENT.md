# AOP 进阶

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

AOP 基础任务覆盖了 execution 表达式与五种通知，本任务进阶到工程实践中真正落地的部分：@annotation 自定义注解切面（业务解耦的关键手段）、@args 与 within 组合切点、Introduction（让目标对象动态实现接口）、以及如何用 ProceedingJoinPoint 实现带元数据的重试、限流类通用组件。理解这些才能设计团队级的注解式基础设施。

本任务仍使用 Spring Framework 6 纯注解容器，核心交付是一个自定义 @Idempotent 注解 + 幂等切面，以及一个 Introduction 代理实战。

## 目标

完成本任务后，你将能够：
- 用 @annotation 切点实现"注解即开关"的自定义切面
- 编写组合切点（execution + within + @annotation，&&/||/! 连接）并说明匹配逻辑
- 通过 Introduction（@DeclareParents）让已有 Bean 运行时实现新接口
- 用 ProceedingJoinPoint 读取注解元数据（方法级与参数级）实现通用逻辑
- 理解 Spring AOP 无法拦截的情况（非 public 方法在 CGLIB 下、静态方法）并验证
- 掌握 @DeclareMixin 与 @DeclareParents 的区别

## 功能需求

1. **@Idempotent 自定义注解**
   - `@Target(ElementType.METHOD) @Retention(RetentionPolicy.RUNTIME)`，属性 `String key()`（支持 SpEL 占位符简化版：仅支持 `#参数名` 形式）与 `long ttlSeconds() default 60`
2. **IdempotentAspect 切面（核心交付）**
   - 切点：`@annotation(idempotent)` 绑定注解实例
   - @Around 中解析 key（如 `#orderId`），用内存 ConcurrentHashMap（带过期时间戳）实现幂等窗口
   - 重复调用时抛出 `DuplicateRequestException("duplicate key=" + key)`，不执行目标方法
   - 目标方法正常返回后记录 `key -> expireAt`
3. **RateLimitAspect 切面（参数级注解）**
   - 自定义 `@RateLimit(qps = 5)` 注解，@Around 内用简单滑动窗口（每秒计数）实现限流，超限抛 `RateLimitExceededException`
4. **CombinedPointcut 切面（组合表达式）**
   - 切点：`execution(public * spring.aop.advanced..*Service.*(..)) && within(spring.aop.advanced.service..*) && @annotation(Traced)`
   - 仅当三个条件同时满足时打印 `[trace] method=...`
5. **IntroductionAspect**
   - `@DeclareParents(value = "spring.aop.advanced.service.ReportService", defaultImpl = AuditSupportImpl.class)`，使 ReportService 运行时实现 `Auditable` 接口（`void audit()`）
6. **AopAdvancedDemo 可运行类**
   - 演示幂等注解（首次成功、重复抛异常、TTL 过期后成功）、限流、组合切点命中/未命中、Introduction 强转调用

## 输入

- 幂等 key：来自方法参数，`String orderId`（1 到 32 字符）或 `long requestId`
- ttlSeconds：`long`，测试用 2 秒，范围 1 到 86400
- RateLimit qps：`int`，默认 5，范围 1 到 1000
- 被代理类：`ReportService`（无接口）与实现 `PaymentChannel` 接口的 `PayService`（用于 JDK 代理对照）

## 输出

- 幂等：首次调用打印 `[idempotent] key=O1 pass`；2 秒内重复调用抛 DuplicateRequestException；过期后再次调用成功
- 限流：1 秒内第 6 次调用抛 RateLimitExceededException，前 5 次正常
- 组合切点：带 @Traced 的 ReportService 方法打印 trace，未带注解的方法无输出
- Introduction：`(Auditable) reportService` 强转成功，调用 audit() 打印 `[audit] reportService audited`
- 代理检查：PayService（有接口）与 ReportService（无接口）的代理类类型输出

## 约束

1. Java 17+，Spring Framework 6.x + aspectjweaver，AnnotationConfigApplicationContext 启动，禁止 Boot
2. 幂等存储使用进程内 ConcurrentHashMap，禁止引入 Redis；实现需线程安全（compute 或 synchronized 段）
3. 切面顺序：Validation（@Order(1)）-> RateLimit（@Order(2)）-> Idempotent（@Order(3)），须可从日志验证
4. key 解析仅支持 `#参数名` 占位符，自行实现解析器（不超过 30 行），禁止引入完整 SpEL（SpEL 是 07 任务）
5. @Idempotent 标注在 public 方法上

## 性能要求

幂等切面单线程 10 万次"重复拦截判定"（不执行目标方法）总耗时不超过 2 秒；限流窗口计数判定单次不超过 10 微秒。重点在实现正确性，性能仅作量级约束。

## 异常情况

1. key 参数缺失（方法签名无对应参数名）：解析器抛出 `IllegalStateException("no parameter for #xxx")`，编译时参数名需保留（maven-compiler-plugin 配置 -parameters，写明）
2. 重复请求与业务异常叠加：目标方法抛出业务异常时，幂等记录不得写入（下次调用应重试成功），需验证
3. 限流异常与幂等异常同时触发：由切面顺序决定先抛 RateLimitExceededException，验证顺序
4. @DeclareParents 的 defaultImpl 类不可实例化（无 public 构造器）：容器启动报错，需验证错误信息
5. Introduction 强转失败（对未匹配的 Bean 强转）：抛 ClassCastException，需演示

## 验收标准

1. @Idempotent 首次/重复/过期三态行为全部正确
2. 目标方法抛异常后幂等记录未写入（第二次调用可重试）
3. 限流切面在 1 秒窗口内准确放行 qps 次
4. 组合切点仅命中同时满足三条件的方法
5. ReportService 可强转为 Auditable 并成功调用
6. 三个切面按 @Order 顺序执行（日志可证）
7. `mvn test` 全部通过

## 测试要求

1. 正常场景：幂等三态、限流窗口、组合切点命中
2. 边界场景：ttlSeconds=1 恰好过期、并发同 key 同时首次调用（仅一个成功）、qps=1
3. 异常场景：key 参数缺失、业务异常后重试、限流与幂等异常叠加、强转失败
4. 并发场景：10 线程同时用同 key 调用，目标方法只执行 1 次
5. Introduction 场景：audit() 可调用且 defaultImpl 生效
6. 所有测试基于 JUnit，不依赖控制台输出

## 交付要求

```
15-spring/05-aop-advanced/
├── pom.xml
├── README.md                     # 组合切点笔记 + 幂等实现设计说明
├── src/main/java/spring/aop/advanced/
│   ├── AppConfig.java
│   ├── annotation/Idempotent.java
│   ├── annotation/RateLimit.java
│   ├── annotation/Traced.java
│   ├── aspect/IdempotentAspect.java
│   ├── aspect/RateLimitAspect.java
│   ├── aspect/CombinedPointcut.java
│   ├── aspect/IntroductionAspect.java
│   ├── aspect/Auditable.java
│   ├── aspect/AuditSupportImpl.java
│   ├── exception/DuplicateRequestException.java
│   ├── exception/RateLimitExceededException.java
│   ├── service/ReportService.java
│   ├── service/PayService.java
│   └── AopAdvancedDemo.java
└── src/test/java/spring/aop/advanced/
    ├── IdempotentAspectTest.java
    ├── RateLimitAspectTest.java
    └── IntroductionTest.java
```

## 提示

- `@annotation(binding)` 的绑定变量名必须与切面方法参数名一致，这是最常见的低级错误
- 幂等的"异常不记账"语义：先判定、再执行、成功后写入，天然保证失败可重试——顺序就是语义
- -parameters 编译选项决定能否用反射拿到参数名，Spring Boot 默认开启而纯 Maven 需要手动配置
- Introduction 是"给现有类补接口"的钩子，底层同样走代理；@DeclareMixin 支持按需组合多个实现
- 并发幂等测试时注意：目标方法执行与记录写入之间若有并发窗口，会出现两个线程都执行——用 ConcurrentHashMap.putIfAbsent 的原子性解决
