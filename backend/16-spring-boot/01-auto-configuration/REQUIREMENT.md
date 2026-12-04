# 自动配置

## 学习目标
- 说明 Spring Boot 3.x 自动配置的加载链路（@SpringBootApplication -> @EnableAutoConfiguration -> AutoConfiguration.imports）
- 编写带 @ConditionalOnClass/@ConditionalOnMissingBean/@ConditionalOnProperty 的自动配置类
- 使用 --debug 启动并阅读 CONDITIONS EVALUATION REPORT（正/负匹配）
- 解释用户自定义 Bean 覆盖自动配置 Bean 的"后退语义"
- 区分 @Configuration 与 @AutoConfiguration（proxyBeanMethods、加载时机）
- 排查"自动配置没生效"问题（条件不满足 vs 未注册 imports 文件）
