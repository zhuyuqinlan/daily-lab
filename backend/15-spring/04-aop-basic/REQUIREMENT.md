# AOP 基础

## 学习目标
- 用 @EnableAspectJAutoProxy + @Aspect 定义切面，写出正确的 execution 切点表达式
- 实现五种通知并验证执行顺序（含正常返回与抛异常两种路径）
- 在 @Around 中用 ProceedingJoinPoint 控制目标方法执行与返回值
- 获取连接点信息：方法名、参数、返回值、异常
- 区分 JDK 动态代理与 CGLIB 代理的触发条件，并查看代理类
- 说明 Spring AOP 的失效场景（自调用、final 方法）并复现
