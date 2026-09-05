# SpEL

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

SpEL（Spring Expression Language）是 Spring 生态的表达式语言，能力覆盖属性访问、方法调用、算术逻辑运算、集合投影/选择与类型操作。它不只在 @Value 中出现——@Cacheable 的 key、Spring Security 的 hasRole、@EventListener 的 condition、Spring Batch 的处理器配置，底层都是 SpEL。掌握 SpEL 才能看懂框架中形如 `#result`、`#root` 的表达式。

本任务用 Spring Framework 6 的 SpelExpressionParser 与容器内 @Value、@EventListener condition 两条路径练习表达式求值，并实现一个基于 SpEL 的规则判断器。

## 目标

完成本任务后，你将能够：
- 使用 SpelExpressionParser 编程式解析与求值表达式（含 StandardEvaluationContext）
- 在 @Value 与 @Bean 中使用 @ 泛型、#{systemProperties}、#root 等容器表达式
- 访问对象属性、安全导航（?.）、集合投影（.![]）与选择（.?[]）
- 在自定义注解切面中解析含 #参数名 的 SpEL（method 参数绑定）
- 说明 SpEL 表达式注入风险与 SimpleEvaluationContext 的防护意义
- 实现"表达式即规则"的通用判断组件（RuleEvaluator）

## 功能需求

1. **SpelBasics 类（编程式 API）**
   - 使用 `SpelExpressionParser` 求值：字符串拼接、算术、三元、属性访问、集合投影/选择共 8 个固定表达式，结果写入 Map 返回
   - 安全导航演示：`user?.address?.city`，user 为 null 时返回 null 而非抛异常
2. **SpelInContainer 配置类（容器内使用）**
   - `@Value("#{2 * 1024}") int bufferSize`
   - `@Value("#{systemProperties['user.dir']}") String workingDir`
   - `@Value("#{T(java.lang.Math).max(10, 20)}") int maxValue`
   - Bean 间引用：`@Value("#{systemClock.nowString()}") String startupTime`
3. **RuleEvaluator 类（核心交付：切面内 SpEL）**
   - `boolean evaluate(String expression, Object[] args, Map<String, Object> extraVars)`
   - 使用 `MethodBasedEvaluationContext` 或手动 `setVariable` 绑定方法参数（#orderId 等形式）与额外变量
   - 解析缓存：表达式 -> Expression 的 ConcurrentHashMap 缓存，避免重复 parse
4. **@Check 注解与 RuleCheckService**
   - `@Check("args.length > 0 && #amount != null && #amount > 0")` 风格的自定义注解（也可直接用方法参数 Map 演示），由 RuleEvaluator 驱动校验，不满足抛 `RuleViolationException(expression)`
5. **SpelSafetyDemo 可运行类**
   - 演示 StandardEvaluationContext 可执行 `T(java.lang.Runtime)` 类操作的危险性，再演示 SimpleEvaluationContext 拒绝类型引用，输出两者对比结论
6. **集合投影/选择数据源**
   - `List<OrderStats>`（orderId、amount、paid 布尔），演示 `paid.?[#this.amount > 100].![orderId]` 类表达式

## 输入

- 表达式：`String`，长度 1 到 500，UTF-8
- 方法参数绑定：`#参数名`，参数为 String/Long/Boolean 原始包装类型
- OrderStats 列表：amount 范围 0 到 1000000，paid 为布尔
- extraVars：Map<String, Object>，key 为合法标识符

## 输出

- SpelBasics：8 个表达式结果 Map，如 `{"concat":"ab-cd", "ternary":"big", ...}`，断言具体值
- 容器表达式：bufferSize=2048、maxValue=20、startupTime 非空
- RuleEvaluator：`#amount > 100` 且 amount=200 时返回 true，amount=50 返回 false
- 规则校验失败：抛 RuleViolationException，异常消息中包含原始表达式文本
- 安全对比：StandardEvaluationContext 执行类型引用成功、SimpleEvaluationContext 抛 SpelEvaluationException

## 约束

1. Java 17+，Spring Framework 6.x（spring-context 内含 spring-expression），AnnotationConfigApplicationContext 启动，禁止 Boot
2. RuleEvaluator 必须缓存 Expression 对象（parse 一次求值多次），缓存放 ConcurrentHashMap
3. 容器内表达式的解析时机（启动时一次性）与编程式（运行时按需）的差异需在 README 说明
4. @Check 注解的表达式只允许引用方法参数与白名单变量，禁止调用类型引用（文档说明）

## 性能要求

RuleEvaluator 对同一表达式连续求值 10 万次（缓存命中）总耗时不超过 1 秒；未缓存的 parse 10 万次允许显著变慢，用于对比并写入 README。

## 异常情况

1. 表达式语法错误（如括号不配对）：parse 阶段抛 `SpelParseException`，需捕获并返回明确错误信息
2. 求值时引用未定义变量：抛 `SpelEvaluationException`（EL1007E 类），需验证并提示缺失的变量名
3. 类型不匹配（字符串与数字比较）：验证抛出的异常与消息
4. SimpleEvaluationContext 下使用 T() 类型引用：抛 SpelEvaluationException，作为安全实验输出
5. @Value 引用不存在的 Bean 方法属性：容器启动失败，需演示错误定位方法

## 验收标准

1. 8 个编程式表达式结果全部正确
2. 容器内 @Value 三种来源（字面量计算、systemProperties、类型引用）注入成功
3. RuleEvaluator 支持参数绑定、结果正确、有解析缓存（10 万次 < 1 秒）
4. 安全导航与集合投影/选择表达式按预期工作
5. SimpleEvaluationContext 的防护行为被实验证实
6. 规则失败时异常包含原始表达式
7. `mvn test` 全部通过

## 测试要求

1. 正常场景：全部 8 个基础表达式、容器注入、规则通过路径
2. 边界场景：amount=0（规则边界）、null 参数与 ?.、空集合投影返回空列表
3. 异常场景：语法错误、未定义变量、类型不匹配、安全上下文拒绝
4. 性能场景：缓存命中与未缓存的耗时对比（记录数据，不断言具体毫秒）
5. 所有表达式以常量形式写在测试中，不依赖外部配置

## 交付要求

```
15-spring/07-spring-expression/
├── pom.xml
├── README.md                     # SpEL 语法速查 + 安全上下文对比 + 性能对比数据
├── src/main/java/spring/spel/
│   ├── AppConfig.java
│   ├── SpelBasics.java
│   ├── SpelInContainer.java
│   ├── SystemClock.java
│   ├── RuleEvaluator.java
│   ├── RuleCheckService.java
│   ├── exception/RuleViolationException.java
│   ├── model/OrderStats.java
│   └── SpelSafetyDemo.java
└── src/test/java/spring/spel/
    ├── SpelBasicsTest.java
    ├── ContainerExpressionTest.java
    ├── RuleEvaluatorTest.java
    └── SafetyContextTest.java
```

## 提示

- Expression 是线程安全且可复用的，parse 是大头，所以生产代码永远要缓存 parse 结果
- `#root` 是当前求值上下文的根对象，@Cacheable 里的 #result 就来自框架预置的变量
- MethodBasedEvaluationContext 由 spring-core 提供，专门用于把 Method 参数名绑定为变量
- SimpleEvaluationContext 只支持属性读写与基本运算，T()、构造器、bean 引用全部被禁——用户输入的表达式必须用它
- 容器内 @Value 的 SpEL 在 Bean 初始化阶段求值，改属性文件不会热更新，这是与配置中心的本质区别
