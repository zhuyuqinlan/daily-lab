# 测试

## 学习目标
- 用 @SpringJUnitConfig 在 JUnit 5 中启动 AnnotationConfigApplicationContext
- 编写纯单元测试（不启动容器、手写 stub 注入）并说明与集成测试的取舍
- 使用 @Sql 注解准备与清理测试数据
- 使用 @Transactional + @Rollback 实现测试后自动回滚，保证测试无副作用
- 使用 @DirtiesContext 控制容器缓存的失效场景
- 用 ReflectionTestUtils 与自定义 stub 完成难以构造的依赖注入
