# 自定义 Starter

## 学习目标
- 按"starter + autoconfigure"双模块模式设计并交付可发布组件
- 实现带默认值、校验与过期刷新的 @ConfigurationProperties 配置体系
- 综合运用条件注解（OnClass/OnMissingBean/OnProperty）设计可覆盖的装配
- 为组件配套 HealthIndicator 与 Micrometer 指标，融入 Actuator 生态
- 用 ApplicationContextRunner 完成自动配置的矩阵测试
- 将 Starter 安装到本地仓库并在第三方应用中依赖接入
