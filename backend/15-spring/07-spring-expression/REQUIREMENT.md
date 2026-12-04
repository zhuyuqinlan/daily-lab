# SpEL

## 学习目标
- 使用 SpelExpressionParser 编程式解析与求值表达式（含 StandardEvaluationContext）
- 在 @Value 与 @Bean 中使用 @ 泛型、#{systemProperties}、#root 等容器表达式
- 访问对象属性、安全导航（?.）、集合投影（.![]）与选择（.?[]）
- 在自定义注解切面中解析含 #参数名 的 SpEL（method 参数绑定）
- 说明 SpEL 表达式注入风险与 SimpleEvaluationContext 的防护意义
- 实现"表达式即规则"的通用判断组件（RuleEvaluator）
