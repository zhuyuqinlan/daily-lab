# AOP 基础

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

AOP（面向切面编程）将日志、安全、监控等横切逻辑从业务代码中剥离，是 Spring 两大基石之一。Spring AOP 基于动态代理实现：接口用 JDK Proxy，无接口用 CGLIB；切点表达式（AspectJ 语法）决定拦截位置，五种通知（@Before/@After/@AfterReturning/@AfterThrowing/@Around）覆盖方法执行的各个时机。

本任务用纯注解容器开启 @EnableAspectJAutoProxy，手写切面完成方法耗时统计与参数校验，并观察代理对象的本质。

## 目标

完成本任务后，你将能够：
- 用 @EnableAspectJAutoProxy + @Aspect 定义切面，写出正确的 execution 切点表达式
- 实现五种通知并验证执行顺序（含正常返回与抛异常两种路径）
- 在 @Around 中用 ProceedingJoinPoint 控制目标方法执行与返回值
- 获取连接点信息：方法名、参数、返回值、异常
- 区分 JDK 动态代理与 CGLIB 代理的触发条件，并查看代理类
- 说明 Spring AOP 的失效场景（自调用、final 方法）并复现

## 功能需求

1. **OrderService 类（被代理目标）**
   - `String createOrder(String userId, long amountCents)`：sleep 50ms 模拟耗时后返回 `"order-" + userId + "-" + amountCents`
   - `void cancelOrder(String orderId)`：amountCents 相关校验失败时抛出 `IllegalArgumentException("order not found: " + orderId)`
   - `final String fixedOrder()`：final 方法，用于验证无法被 CGLIB 增强
2. **LoggingAspect 切面**
   - @Component + @Aspect，切点：`execution(* spring.aop.basic.OrderService.createOrder(..))`
   - @Before 打印 `before: args=[userId, amount]`
   - @AfterReturning(returning = "result") 打印返回值
   - @AfterThrowing(throwing = "ex") 打印异常类名与消息
   - @After 打印 `after: finally`
   - @Around 统计耗时，打印 `[timing] createOrder took=xxms`
3. **ValidationAspect 切面（多切面顺序）**
   - @Order(1)，@Before 拦截 `execution(* spring.aop.basic.OrderService.*(..))`，校验 userId 非空，为空抛 IllegalArgumentException
   - 与 LoggingAspect 形成多切面嵌套，验证 @Order 对链序的影响
4. **ProxyInspectionDemo 可运行类**
   - 打印 `orderService.getClass()`，验证是否为代理类；提供 `proxyTargetClass=true` 与默认两种配置对照
5. **SelfInvocationDemo 可运行类**
   - 在 OrderService 内部方法 `this.createOrder(...)` 自调用，复现切面失效，并给出修复方案（注入自身代理 `ObjectProvider<OrderService>`）的对照实现
6. **AopDemo 可运行类**
   - 正常路径与异常路径各执行一次，输出完整通知链日志

## 输入

- createOrder 参数：`String userId`（1 到 32 字符）、`long amountCents`（1 到 10000000）
- cancelOrder 参数：`String orderId`，格式 `order-` 前缀，非此前缀视为不存在
- @EnableAspectJAutoProxy 配置：`proxyTargetClass` 布尔值

## 输出

- 正常路径日志顺序：`[validate] pass -> [before] -> [around start] -> 业务 -> [around end took=xxms] -> [afterReturning result=...] -> [after finally]`（实际嵌套顺序以运行输出为准并记录到 README）
- 异常路径：cancelOrder 抛出后触发 @AfterThrowing 与 @After，异常继续向上抛出（不被通知吞掉）
- 代理类名：形如 `OrderService$$SpringCGLIB$$0` 或 `com.sun.proxy.$Proxy12`
- 自调用复现：`SelfInvocationDemo` 输出 `self-call advised=false`（无通知日志），修复后输出 `proxy-call advised=true`

## 约束

1. Java 17+，Spring Framework 6.x（spring-context + spring-aop + aspectjweaver），AnnotationConfigApplicationContext 启动，禁止 Boot 与 XML
2. 切点表达式必须使用 execution 精确到类或包前缀，禁止使用 `execution(* *..*(..))` 全局通配
3. 切面不得修改业务返回值（@Around 只做计时）；ValidationAspect 抛出的异常类型必须是 RuntimeException
4. OrderService 不实现接口（强制走 CGLIB），另提供一个实现接口的 UserService 用于观察 JDK 代理（proxyTargetClass=false 对照）

## 性能要求

无特殊性能要求，重点在于理解代理机制；同一方法经两层切面后额外开销（除 sleep 外）不超过 10ms。

## 异常情况

1. 业务异常穿透：@AfterThrowing 观察异常但异常仍抛给调用方，需验证调用方 catch 到原始类型
2. ValidationAspect 抛异常后：LoggingAspect 的 @Around 需正确传播异常（不得吞掉），验证 createOrder 的调用方收到异常
3. final 方法增强失败：fixedOrder 调用无任何通知日志，需复现并说明 CGLIB 子类无法覆写 final
4. 自调用失效：复现并给出两种修复（ObjectProvider 自代理或 AopContext.currentProxy()）之一
5. 切点表达式错误（匹配不到任何方法）：容器启动正常但通知不生效，需在 README 说明该静默失败及排查方法（`AopUtils.isAopProxy`）

## 验收标准

1. 正常与异常两条路径的通知日志齐全，顺序与实测一致并记录在 README
2. @Order 使 ValidationAspect 先于 LoggingAspect 执行（从日志顺序可证）
3. proxyTargetClass=false 且目标实现接口时，代理类名为 JDK 代理；为 true 时为 CGLIB
4. 自调用失效复现成功，且修复方案运行后通知生效
5. @Around 打印的耗时包含 sleep 的时间（50ms 左右）
6. final 方法增强失效复现成功
7. `mvn test` 全部通过

## 测试要求

1. 正常场景：createOrder 全通知链、返回值捕获
2. 边界场景：amountCents=1、userId 恰好 32 字符
3. 异常场景：cancelOrder 异常路径、校验切面拦截空 userId
4. 代理机制场景：JDK 与 CGLIB 代理类名断言、final 与自调用失效
5. 测试直接启动 AnnotationConfigApplicationContext，断言日志用 LifecycleTracker 式收集器或返回值，不依赖肉眼

## 交付要求

```
15-spring/04-aop-basic/
├── pom.xml
├── README.md                     # 通知执行顺序实测记录 + 代理类型对照 + 失效场景
├── src/main/java/spring/aop/basic/
│   ├── AppConfig.java
│   ├── OrderService.java
│   ├── UserService.java
│   ├── LoggingAspect.java
│   ├── ValidationAspect.java
│   ├── ProxyInspectionDemo.java
│   ├── SelfInvocationDemo.java
│   └── AopDemo.java
└── src/test/java/spring/aop/basic/
    ├── AdviceChainTest.java
    ├── ProxyTypeTest.java
    └── SelfInvocationTest.java
```

## 提示

- @Around 包裹其他通知，理解"洋葱模型"后，五种通知的顺序不用死记
- 判断代理类型：目标有接口且 proxyTargetClass=false 时用 JDK Proxy，否则 CGLIB——注意 Spring 6 默认 CGLIB
- 自调用是 AOP 失效第一名：this 指向原始对象而非代理，事务注解同样会因此失效
- AspectJ 表达式先从 execution 起步，匹配不到时用 Spring 的 `AopUtils.isAopProxy(bean)` 排查
- CGLIB 通过生成子类实现增强，所以 final 方法、private 方法天然无法被拦截
