# 配置管理

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

Spring Boot 将配置统一收敛到 application.yml 与 Environment 抽象：多 profile 分环境、 relaxed binding 映射命名、@ConfigurationProperties 类型安全绑定、命令行与环境变量覆盖优先级。理解配置加载顺序与绑定规则，是排查"配置为什么不生效"的基本功。

本任务围绕 @ConfigurationProperties 与 profile 体系，完成类型安全配置绑定、多环境切换与优先级实验。

## 目标

完成本任务后，你将能够：
- 使用 @ConfigurationProperties 完成嵌套对象、List、Map 与 Duration/DataSize 的类型安全绑定
- 说明 relaxed binding 的命名映射规则（yml kebab-case、环境变量 UPPER_SNAKE）
- 使用 spring.profiles.active 切换环境，理解 application-{profile}.yml 的叠加规则
- 列出常见配置源的优先级（命令行 > 环境变量 > application-{profile}.yml > application.yml）并用实验证明
- 使用 @Profile 与 @ConditionalOnProperty 控制装配
- 用 /actuator/env（或 Environment 打印）验证最终生效配置

## 功能需求

1. **AppProperties 类（@ConfigurationProperties("app")）**
   - 嵌套结构：`app.name`（String）、`app.security.token-ttl`（Duration）、`app.security.max-upload-size`（DataSize）
   - 集合：`app.servers[0..n]`（List<ServerDef>，ServerDef 含 host、port）
   - Map：`app.feature-flags`（Map<String, Boolean>）
   - 校验：@Validated + @NotBlank(name)、@Min/@Max(port 1-65535)、@NotNull(tokenTtl)
2. **多环境配置文件**
   - `application.yml`：默认值（name=default-app，servers 含 1 项）
   - `application-dev.yml`：token-ttl=30m、feature-flags 开关 2 项
   - `application-prod.yml`：token-ttl=24h、max-upload-size=100MB、servers 含 2 项
3. **ProfileServiceConfig 配置类**
   - `@Bean @Profile("dev") RuntimeMode devMode()` 与 `@Bean @Profile("prod") RuntimeMode prodMode()`
   - `@Bean @ConditionalOnProperty(name = "app.mock-data", havingValue = "true") MockDataLoader mockDataLoader()`
4. **PriorityExperiment（优先级实验）**
   - 同一属性 `app.name` 分别在命令行（--app.name=cmd-name）、环境变量（APP_NAME=env-name）、prod yml、默认 yml 设置
   - 按四种启动组合运行，打印 `effective app.name=xxx`，验证优先级顺序
5. **BindingPrintRunner**
   - 启动后打印全部 AppProperties 值（含嵌套、List、Map），作为各实验的观察输出
6. **ConfigNotes.md**
   - relaxed binding 映射表（yml/环境变量/字段名对照）、优先级实测结论、Duration/DataSize 支持的单位列表

## 输入

- application.yml 系列（三份），属性取值如上
- 命令行参数：`--app.name=cmd-name`、`--spring.profiles.active=prod`
- 环境变量：`SPRING_PROFILES_ACTIVE=dev`、`APP_NAME=env-name`
- Duration 值：支持 `30m`、`24h`、`PT30M`（ISO-8601）三种写法
- DataSize 值：`100MB`、`1GB`

## 输出

- BindingPrintRunner 输出：`name=prod-app tokenTtl=24h maxUpload=100MB servers=[host1:8080, host2:8081] flags={pay=true, audit=false}`（prod 环境）
- 优先级实验四行结论：`cmd-line wins`、`env-var beats yml`、`profile yml beats default yml`、`default fallback`
- dev 环境注入 RuntimeMode 为 devMode，prod 为 prodMode
- app.mock-data=true 时 MockDataLoader 装配，缺省不装配
- 非法配置（port=70000）：启动抛 BindValidationException，消息含字段路径与约束

## 约束

1. JDK 17+，Spring Boot 3.2+，Maven 构建
2. 配置绑定必须用 @ConfigurationProperties + @Validated，禁止用 @Value 读取 app.* 配置（@Value 仅允许在优先级实验的对照演示中使用）
3. 三份 yml 必须真实存在且值互斥可区分（同一属性不同值），保证实验可观测
4. 禁止通过 System.getenv 手动读取环境变量充当配置源
5. ConfigNotes.md 必须包含实测的优先级顺序（不得只抄文档）

## 性能要求

无特殊性能要求，重点在于理解配置体系；应用启动不超过 5 秒。

## 异常情况

1. 绑定校验失败（name 为空、port 越界）：启动抛 BindValidationException，含 `app.servers[0].port` 类路径信息，需验证
2. Duration 值非法（token-ttl=abc）：启动抛 BindException，需验证错误消息可读
3. profile 不存在（active=nonexist）：无该 profile 文件时正常启动（回退默认值），需验证并说明这是合法行为
4. 环境变量 APP_NAME 与 yml 同时存在：环境变量胜出（优先级实验的一部分）
5. Map 值类型不匹配（feature-flags.pay=abc）：启动抛绑定异常，需验证

## 验收标准

1. AppProperties 在 dev/prod 两环境绑定值与 yml 一致（嵌套/List/Map/Duration/DataSize 全部正确）
2. 优先级实验四条结论全部实测复现（命令行 > 环境变量 > profile yml > application.yml）
3. @Profile 在 dev/prod 各装配正确 Bean
4. @ConditionalOnProperty 开关行为正确（true 装配、缺省不装配）
5. 非法配置的启动报错被验证且信息含属性路径
6. relaxed binding：yml 写 token-ttl、环境变量写 TOKEN_TTL 均映射到 tokenTtl
7. `mvn test` 全部通过

## 测试要求

1. 正常场景：三环境绑定断言（ApplicationContextRunner withPropertyValues 或 @SpringBootTest(properties)）
2. 边界场景：port=1 与 65535、token-ttl=1ms、空 List、空 Map
3. 异常场景：校验失败三类（name/port/token-ttl）、非法 Duration
4. 优先级场景：命令行属性覆盖 yml（withPropertyValues 与 yml 同属性对照）
5. 装配场景：@Profile 与 @ConditionalOnProperty 的开与关
6. 配置文件测试放 src/test/resources，不影响 main 配置

## 交付要求

```
16-spring-boot/03-properties/
├── pom.xml
├── ConfigNotes.md
├── src/main/java/demo/config/
│   ├── AppProperties.java
│   ├── model/ServerDef.java
│   ├── model/RuntimeMode.java
│   ├── ProfileServiceConfig.java
│   ├── MockDataLoader.java
│   ├── BindingPrintRunner.java
│   └── PropertiesDemoApplication.java
├── src/main/resources/
│   ├── application.yml
│   ├── application-dev.yml
│   └── application-prod.yml
└── src/test/java/demo/config/
    ├── AppPropertiesBindingTest.java
    ├── ProfileConfigTest.java
    └── PriorityTest.java
```

## 提示

- @ConfigurationProperties 的绑定发生在容器刷新期，比 @Value 更晚、信息更全，出错时报错含完整路径
- Duration/DataSize 是 Boot 特有的"智能绑定"，写 30m 还是 PT30M 都行，但纯 Spring 不支持
- 优先级实验用同一个属性打四种来源，一次实验比十页文档管用
- @Profile 本质是 @Conditional(ProfileCondition) 的快捷方式，与 @ConditionalOnProperty 一个管环境一个管开关
- 环境变量的映射规则：`app.security.tokenTtl` -> `APP_SECURITY_TOKENTTL`（点变下划线、去横线、全大写）
