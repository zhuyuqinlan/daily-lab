# Spring 面试题

> **优先级：P0** | Java 后端面试必问

## 学习目标
- 系统整理 Spring / Spring Boot 高频面试题
- 能流畅回答 IoC、AOP、事务、Bean 生命周期相关问题
- 能解释 Spring Boot 自动配置原理

## 高频面试题清单
- IoC 和 DI 的概念和区别
- Spring Bean 的生命周期（实例化 → 属性填充 → 初始化 → 销毁）
- BeanFactory 与 ApplicationContext 的区别
- Spring 循环依赖及解决方式（三级缓存）
- AOP 的概念、术语（切点/通知/切面/织入）
- AOP 的实现原理（JDK 动态代理 vs CGLIB）
- Spring 事务传播机制（7 种，重点 REQUIRED / REQUIRES_NEW / NESTED）
- Spring 事务失效的场景（自调用、异常被吞、非 public、rollbackFor）
- Spring Boot 自动配置原理（@EnableAutoConfiguration → AutoConfiguration.imports → @Conditional）
- @Component / @Service / @Repository / @Controller 的区别
- @Configuration 与 @Component 的区别（proxyBeanMethods）
- Spring 常用设计模式（工厂/单例/代理/模板方法/观察者）

## 验收标准
- [ ] 整理一份 Spring 面试题文档，每题有完整答案
- [ ] 能画出 Bean 生命周期流程图
- [ ] 能说出三级缓存如何解决循环依赖
- [ ] 能列举至少 3 种事务失效场景及原因
- [ ] 能解释 Spring Boot 自动配置的加载链路
- [ ] 模拟面试中能流畅回答 Spring 相关提问
