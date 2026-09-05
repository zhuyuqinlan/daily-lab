# 自动配置

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

Spring Boot 的"约定优于配置"核心是自动配置：启动时按条件（@ConditionalOnClass、@ConditionalOnMissingBean 等）批量注册 Bean。理解自动配置才能明白"为什么引入依赖就能用"，也为自定义 Starter（10 任务）打基础。Spring Boot 3.x 使用 `META-INF/spring/org.springframework.boot.autoconfigure.AutoConfiguration.imports` 文件取代了 2.7 之前的 spring.factories。

本任务解读真实自动配置的加载链路，并动手写一个带条件的自动配置类，用调试手段观察条件评估结果。

## 目标

完成本任务后，你将能够：
- 说明 Spring Boot 3.x 自动配置的加载链路（@SpringBootApplication -> @EnableAutoConfiguration -> AutoConfiguration.imports）
- 编写带 @ConditionalOnClass/@ConditionalOnMissingBean/@ConditionalOnProperty 的自动配置类
- 使用 --debug 启动并阅读 CONDITIONS EVALUATION REPORT（正/负匹配）
- 解释用户自定义 Bean 覆盖自动配置 Bean 的"后退语义"
- 区分 @Configuration 与 @AutoConfiguration（proxyBeanMethods、加载时机）
- 排查"自动配置没生效"问题（条件不满足 vs 未注册 imports 文件）

## 功能需求

1. **GreetingAutoConfiguration 类（自写自动配置）**
   - @AutoConfiguration，条件：`@ConditionalOnClass(GreetingService.class)` 且 `@ConditionalOnProperty(name = "app.greeting.enabled", havingValue = "true", matchIfMissing = true)`
   - 注册 `@Bean @ConditionalOnMissingBean GreetingService greetingService()`，默认实现返回 `"hello, auto-config"`
2. **GreetingService 接口与默认实现**
   - `interface GreetingService { String greet(String name); }`，`DefaultGreetingService` 在自动配置类内部或同包注册
3. **imports 注册文件**
   - `src/main/resources/META-INF/spring/org.springframework.boot.autoconfigure.AutoConfiguration.imports`，内容为自动配置类全限定名
4. **GreetingProperties 类**
   - @ConfigurationProperties("app.greeting")，属性 `enabled`（默认 true）与 `prefix`（默认 "hello"），DefaultGreetingService 按 prefix 输出
5. **AutoConfigInspectDemo（SpringBootApplication 运行类）**
   - 以 `--debug` 启动，控制台输出 CONDITIONS EVALUATION REPORT
   - 演示三种场景：默认启用、`app.greeting.enabled=false` 关闭、用户自定义 @Bean 覆盖默认实现
6. **观察真实自动配置**
   - 引入 spring-boot-starter-data-redis（不连接），在报告中引用 RedisAutoConfiguration 的正/负条件匹配结果；DataSource 自动配置在无依赖时的负匹配
7. **AutoConfigReport.md**
   - 加载链路图（文字）、三场景实验记录、真实自动配置的条件摘录与解读

## 输入

- 配置项：`app.greeting.enabled`（true/false，默认 true）、`app.greeting.prefix`（字符串，默认 "hello"）
- 启动参数：`--debug` 或 `debug=true` 属性
- 覆盖 Bean：主类或 @TestConfiguration 中手动定义的 GreetingService Bean

## 输出

- 默认场景：`greetingService.greet("boot")` 返回 `"hello, boot"`（prefix 拼接）
- enabled=false：容器中无 GreetingService Bean，getBean 抛 NoSuchBeanDefinitionException
- 用户覆盖：注入的是用户 Bean，REPORT 中该自动配置的 @ConditionalOnMissingBean 显示负匹配
- REPORT 输出：GreetingAutoConfiguration 出现在 Positive matches 或 Negative matches 区块，附带不满足的具体条件
- 类路径无 redis 客户端时 RedisAutoConfiguration 出现在 Negative matches

## 约束

1. JDK 17+，Spring Boot 3.2+，Maven 构建，使用 spring-boot-maven-plugin 打包可运行 jar
2. 自动配置类必须通过 AutoConfiguration.imports 注册（Spring Boot 3.x 方式），禁止使用 spring.factories 注册自动配置（可对比说明被废弃的原因）
3. GreetingAutoConfiguration 与使用方分开：自动配置部分放独立模块 `greeting-spring-boot`（多模块工程），demo 作为使用方依赖它
4. @ConfigurationProperties 需 @EnableConfigurationProperties 或 @ConfigurationPropertiesScan 显式启用，写明采用哪种
5. README 必须包含 REPORT 的解读方法（Positive/Negative/Unconditional classes 三区块）

## 性能要求

无特殊性能要求，重点在于理解条件装配；应用启动（不含 REPORT）不超过 5 秒。

## 异常情况

1. imports 文件中写了不存在的类全限定名：启动报错（IllegalArgumentException: Could not find class），需验证错误信息
2. @ConditionalOnProperty 的属性值非法（enabled=abc）：条件不满足且无报错（静默），需在报告中说明这种静默行为与排查方法
3. @ConfigurationProperties 绑定类型不匹配（prefix 设为数字）：启动抛 ConfigurationPropertiesBindException
4. 自动配置 Bean 与用户 Bean 同时存在时的歧义：验证 @ConditionalOnMissingBean 使用户 Bean 获胜，并说明如果两个都是普通 @Component 会发生什么

## 验收标准

1. 多模块工程中 greeting-spring-boot 模块的自动配置被 demo 正确加载（默认场景 greet 返回 "hello, boot"）
2. enabled=false 时 Bean 消失，REPORT 中 GreetingAutoConfiguration 出现在 Negative matches
3. 用户自定义 GreetingService Bean 覆盖默认实现成功
4. prefix 修改为 "hi" 后输出变为 "hi, boot"
5. REPORT 摘录（正/负匹配各至少 1 条真实自动配置）写入 AutoConfigReport.md 并有解读
6. imports 文件错误类名的启动报错被验证并记录
7. `mvn test` 全部通过

## 测试要求

1. 正常场景：默认启用、覆盖 Bean、prefix 自定义三种上下文（ApplicationContextRunner 多上下文）
2. 边界场景：matchIfMissing 缺省属性、enabled=false、prefix 为空串
3. 异常场景：imports 注册错误类名、属性类型不匹配
4. 使用 ApplicationContextRunner 断言 Bean 存在与否（withPropertyValues/withBean），不依赖启动整包应用
5. 真实自动配置观察以报告形式交付，不强制断言

## 交付要求

```
16-spring-boot/01-auto-configuration/
├── pom.xml                       # 父工程
├── greeting-spring-boot/
│   ├── pom.xml
│   ├── src/main/java/greeting/autoconfigure/
│   │   ├── GreetingAutoConfiguration.java
│   │   ├── GreetingService.java
│   │   ├── DefaultGreetingService.java
│   │   └── GreetingProperties.java
│   └── src/main/resources/META-INF/spring/
│       └── org.springframework.boot.autoconfigure.AutoConfiguration.imports
├── demo/
│   ├── pom.xml
│   ├── src/main/java/demo/AutoConfigInspectDemo.java
│   └── src/main/resources/application.yml
├── AutoConfigReport.md
└── src/test/java/                # ApplicationContextRunner 测试（greeting-spring-boot 模块内）
    └── GreetingAutoConfigurationTest.java
```

## 提示

- @SpringBootApplication 是三个注解的组合，其中 @EnableAutoConfiguration 才是自动配置开关，读它指向的 AutoConfigurationImportSelector
- @ConditionalOnMissingBean 的评估时机在用户配置之后，这正是"用户 Bean 优先"的实现机制，也是它不能随意用在普通 @Configuration 的原因
- CONDITIONS EVALUATION REPORT 是排查自动配置的第一工具，正/负匹配都会给出原因（哪个条件不满足）
- @AutoConfiguration 相比 @Configuration 默认 proxyBeanMethods=false，且强制通过 imports 文件注册
- 条件注解的顺序敏感：@ConditionalOnClass 在 @ConditionalOnMissingBean 之前评估，类不存在时后面的条件都不会执行
