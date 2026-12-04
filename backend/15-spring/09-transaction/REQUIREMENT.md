# 事务管理

## 学习目标
- 用 @EnableTransactionManagement + DataSourceTransactionManager 启用声明式事务
- 验证 REQUIRED、REQUIRES_NEW、NESTED、SUPPORTS 四种传播行为的边界划分
- 配置 rollbackFor 并验证"受检异常默认不回滚"的规则
- 使用 TransactionTemplate 编程式事务并说明其适用场景
- 复现 @Transactional 自调用失效并给出修复
- 使用 TransactionSynchronizationManager 在事务提交前后注册回调
