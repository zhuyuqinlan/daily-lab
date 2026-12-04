# AOP 进阶

## 学习目标
- 用 @annotation 切点实现"注解即开关"的自定义切面
- 编写组合切点（execution + within + @annotation，&&/||/! 连接）并说明匹配逻辑
- 通过 Introduction（@DeclareParents）让已有 Bean 运行时实现新接口
- 用 ProceedingJoinPoint 读取注解元数据（方法级与参数级）实现通用逻辑
- 理解 Spring AOP 无法拦截的情况（非 public 方法在 CGLIB 下、静态方法）并验证
- 掌握 @DeclareMixin 与 @DeclareParents 的区别
