# 动态代理

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

动态代理让"不改源码就给方法加行为"成为可能：Spring AOP 的切面、MyBatis 的 Mapper、Feign 的接口调用，全部建立在它之上。JDK 动态代理（接口）与 CGLIB（子类）是两大实现——"两者区别"是 Spring 面试的前置必考题。

## 目标

完成本任务后，你将能够：
- 手写 JDK 动态代理（Proxy/InvocationHandler）并解释生成的代理类
- 使用 CGLIB 实现子类代理并说明两者限制
- 对比两种代理的原理/限制/性能/使用方
- 理解代理模式在框架中的应用映射

## 功能需求

1. **JDK 动态代理（JdkProxyLab.java）**
   - InvocationHandler 实现：计时代理/日志代理（方法前后插行为）
   - 观察：代理类对象的真实类名（$Proxy0）、生成的代理类源码导出（sun.misc.ProxyGenerator 或 -Djdk.proxy.ProxyGenerator.saveGeneratedFiles）
   - 限制验证：只能代理接口；对具体类代理的失败
2. **CGLIB 代理（CglibLab.java）**
   - MethodInterceptor 实现子类代理；final 类/方法不可代理的失败复现
   - 与 JDK 代理的对比表：原理（实现接口 vs 继承子类）/依赖/限制/性能
3. **拦截器链雏形（MiniAop.java）**
   - 多个 Interceptor 串联（日志→权限→目标方法）——责任链+代理的组合，为 Spring AOP 与 17-03 网关过滤链铺路
4. **应用映射（proxy-notes.md）**
   - Spring AOP 的代理选择规则（有接口 JDK/无接口 CGLIB 及版本默认值变化）、MyBatis Mapper 代理、Feign——框架实例连线

## 输入

- 菜谱服务接口与实现（复用前序数据模型）

## 输出

- 两种代理实现、代理类源码证据、映射笔记

## 约束

1. InvocationHandler 内必须处理参数与返回值的透传正确性
2. 两种代理的限制（接口/类/final）都要有失败复现
3. 代理类生成源码的观察至少完成一次（理解"代理也是普通类"）

## 性能要求

- 代理调用 vs 直接调用的开销测量（百万次对比，记录数据量级）

## 异常情况

- 目标方法抛异常时 InvocationHandler 的异常透传验证
- CGLIB 对 final 方法的静默绕过（不增强）行为记录
- 循环代理（handler 内再调代理）的死循环风险

## 验收标准

1. JDK 代理功能正确（计时/日志增强可演示）
2. CGLIB 代理可用且限制复现
3. 拦截器链雏形按序执行
4. 框架应用映射表完成
5. 性能开销数据记录

## 测试要求

1. 增强行为断言（前后插桩顺序）
2. 限制失败复现记录
3. 拦截链顺序验证

## 交付要求

1. `JdkProxyLab.java`、`CglibLab.java`、`MiniAop.java`
2. `proxy-notes.md`
3. 代理类源码存档

## 提示

- JDK 动态代理的本质："运行时生成一个实现同一接口的类，把所有方法调用转发给你的 InvocationHandler"——导出源码亲眼看一次
- 两者的选择规则一句话："有接口走 JDK，没接口才 CGLIB"——Spring Boot 2.x 默认全部 CGLIB 的原因与代价值得查证
- 代理类也是普通类：$Proxy0 就是字节码里的真实类——理解这一点，AOP 的"魔法"就祛魅了
- 拦截器链 + 代理 = AOP 的全部骨架：前置/后置/环绕/异常四种时机就是 MiniAop 里插桩的位置
