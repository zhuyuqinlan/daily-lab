# 配置管理

## 学习目标
- 使用 @ConfigurationProperties 完成嵌套对象、List、Map 与 Duration/DataSize 的类型安全绑定
- 说明 relaxed binding 的命名映射规则（yml kebab-case、环境变量 UPPER_SNAKE）
- 使用 spring.profiles.active 切换环境，理解 application-{profile}.yml 的叠加规则
- 列出常见配置源的优先级（命令行 > 环境变量 > application-{profile}.yml > application.yml）并用实验证明
- 使用 @Profile 与 @ConditionalOnProperty 控制装配
- 用 /actuator/env（或 Environment 打印）验证最终生效配置
