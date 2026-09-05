# Starter

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

Starter 是 Spring Boot 的依赖管理单元：引入 spring-boot-starter-web 就获得了 Spring MVC + Jackson + 内嵌 Tomcat 的整套可用配置。Starter 本身通常不含代码（官方模式），只负责聚合依赖；实际自动配置逻辑放在同名 autoconfigure 模块中。理解"starter + autoconfigure"的双模块结构是开发自定义 Starter（10 任务）前的必要铺垫。

本任务拆解官方 Starter 的组成，并手写一个功能完整的简易 Starter（文本摘要工具），体验"引入即用、配置即改"的交付形态。

## 目标

完成本任务后，你将能够：
- 说明 Starter 与 autoconfigure 模块的职责划分（依赖聚合 vs 条件装配）
- 解析 spring-boot-starter-web 的依赖树（mvn dependency:tree），指出它拉进了哪些组件
- 按"空 starter + autoconfigure 模块"的官方模式搭建双模块工程
- 为 Starter 编写配置属性类与元数据（additional-spring-configuration-metadata.json）
- 在使用方应用中通过修改 application.yml 切换 Starter 的行为，不改一行代码
- 编写 Starter 的单元测试（ApplicationContextRunner）

## 功能需求

1. **text-summary-spring-boot-starter 模块（纯依赖聚合）**
   - 无任何 Java 源码，pom 仅声明依赖：text-summary-spring-boot-autoconfigure
   - README 中给出 `mvn dependency:tree` 输出，证明它只传递 autoconfigure 模块
2. **text-summary-spring-boot-autoconfigure 模块（核心逻辑）**
   - `SummaryService` 接口：`String summarize(String text, int maxChars)`
   - `SimpleSummaryService`：截取 maxChars 内的文本，超出部分以 `...` 结尾；`SmartSummaryService`：按句子边界截断（以 。！？.!? 分句，不切断句子）
   - `SummaryAutoConfiguration`：@ConditionalOnClass(SummaryService.class)、@ConditionalOnProperty(name="app.summary.enabled", havingValue="true", matchIfMissing=true)
   - `@Bean @ConditionalOnMissingBean(SummaryService.class)` 按 `app.summary.strategy`（simple/smart）选择实现，缺省 simple
   - `SummaryProperties`：@ConfigurationProperties("app.summary")，属性 enabled、strategy、maxChars（默认 50，范围 10-1000）
3. **配置元数据**
   - `src/main/resources/META-INF/additional-spring-configuration-metadata.json`：为 app.summary.* 三项提供 description 与 defaultValue，IDE 补全可见
4. **AutoConfiguration.imports**
   - 注册 SummaryAutoConfiguration
5. **summary-demo 使用方模块**
   - 仅依赖 text-summary-spring-boot-starter + spring-boot-starter
   - CommandLineRunner 中对一段 200 字文本分别按默认与 smart 策略输出摘要
   - 通过 application.yml 切换 strategy=smart 与 maxChars=80，验证行为变化
6. **官方 Starter 解析报告（StarterReport.md）**
   - spring-boot-starter-web 依赖树摘录（tomcat/jackson/mvc 各自来自哪个传递依赖）、starter vs autoconfigure 职责说明、自定义 Starter 与官方模式的对照表

## 输入

- 待摘要文本：`String text`，UTF-8，长度 10 到 10000，包含中英文与句读
- maxChars：`int`，范围 10 到 1000，默认 50
- strategy：`String`，取值 `simple` 或 `smart`，其他值启动报错（配置绑定校验）
- 配置示例：`app.summary.strategy=smart`、`app.summary.max-chars=80`（relaxed binding：maxChars 与 max-chars 等价，README 说明）

## 输出

- simple 策略：`summarize(text, 50)` 返回前 50 字符 + `...`（不足 50 字返回原文）
- smart 策略：返回完整句子拼接且总长不超过 maxChars（句子放不下则截断在上一句末）
- strategy=smart 时 demo 输出 `[smart] xxx...`，strategy 切回 simple 无需改代码
- 无效 strategy（如 "fast"）：启动抛 ConfigurationPropertiesBindException 或校验失败信息（自行实现 Setter 校验）
- 元数据生效：application.yml 中 app.summary.maxChars 有 IDE 提示（以文件存在与 JSON 内容为交付证据）

## 约束

1. JDK 17+，Spring Boot 3.2+，多模块 Maven 工程（starter、autoconfigure、demo 三模块）
2. starter 模块禁止包含 Java 源码（官方模式），autoconfigure 模块禁止依赖 spring-boot-starter-web 之类重依赖（只依赖 spring-boot-autoconfigure + spring-context）
3. 必须使用 AutoConfiguration.imports 注册，配置属性必须用 @ConfigurationProperties（禁用 @Value 读配置）
4. demo 引入 starter 后不得再写任何 GreetingService/SummaryService 的 @Bean 声明（默认策略下）
5. 两实现类的选择逻辑在自动配置内部完成，使用方对实现类无感知

## 性能要求

无特殊性能要求，重点在于理解交付形态；demo 启动不超过 5 秒；summarize 单次调用（1 万字符文本）不超过 10ms。

## 异常情况

1. strategy 配置非法值：启动阶段报错并给出合法取值提示
2. maxChars 超出范围（<10 或 >1000）：@ConfigurationProperties 绑定后校验抛异常（实现 Validator 或 JSR-303）
3. 使用方自定义了 SummaryService Bean：@ConditionalOnMissingBean 让位，自动配置不注册默认实现，需验证
4. imports 文件缺失或类名错误：自动配置不生效或启动报错，两种情况都要演示并记录
5. 文本长度 0 或 null：summarize 抛 IllegalArgumentException（null）与返回空串（空串）

## 验收标准

1. 三模块结构符合官方模式，starter 模块无源码，dependency:tree 可证
2. demo 未写任何 Bean 声明即注入 SummaryService 成功（默认 simple）
3. 修改 yml 的 strategy/max-chars 后行为变化，无需改代码
4. smart 策略不切断句子（可从输出验证句子完整性）
5. 非法 strategy/maxChars 在启动时报错且信息明确
6. 配置元数据文件存在且含 description/defaultValue
7. `mvn test` 全部通过

## 测试要求

1. 正常场景：ApplicationContextRunner 下 simple/smart 两种策略的注入与行为
2. 边界场景：maxChars=10、文本恰等于 maxChars、无句读文本（smart 退化为截断）
3. 异常场景：非法 strategy、超范围 maxChars、imports 缺失（Bean 不存在断言）
4. 覆盖场景：withBean(SummaryService) 用户 Bean 优先
5. relaxed binding：application.yml 用 max-chars 与 maxChars 各测一次
6. 测试集中在 autoconfigure 模块，starter 模块无测试

## 交付要求

```
16-spring-boot/02-starter/
├── pom.xml                                # 父工程
├── text-summary-spring-boot-starter/
│   └── pom.xml                            # 仅依赖聚合，无源码
├── text-summary-spring-boot-autoconfigure/
│   ├── pom.xml
│   ├── src/main/java/summary/autoconfigure/
│   │   ├── SummaryAutoConfiguration.java
│   │   ├── SummaryService.java
│   │   ├── SimpleSummaryService.java
│   │   ├── SmartSummaryService.java
│   │   └── SummaryProperties.java
│   ├── src/main/resources/META-INF/spring/
│   │   └── org.springframework.boot.autoconfigure.AutoConfiguration.imports
│   └── src/main/resources/META-INF/
│       └── additional-spring-configuration-metadata.json
├── summary-demo/
│   ├── pom.xml
│   ├── src/main/java/demo/SummaryDemoApplication.java
│   └── src/main/resources/application.yml
├── StarterReport.md
└── text-summary-spring-boot-autoconfigure/src/test/java/
    └── SummaryAutoConfigurationTest.java
```

## 提示

- 官方命名规律：功能 starter 叫 xxx-spring-boot-starter，官方自家的叫 spring-boot-starter-xxx——模仿前者
- starter 聚合依赖、autoconfigure 装配 Bean，把代码放进 starter 模块会让使用者无法排除实现
- @ConditionalOnMissingBean 是 Starter 的"礼貌"：永远给使用方留覆盖入口
- additional-spring-configuration-metadata.json 只影响 IDE 提示，不影响运行行为，但它是 Starter 交付质量的一部分
- relaxed binding 的规则：yml 里写 max-chars，Java 字段 maxChars，环境变量 MAX_CHARS——三种来源最终绑定到同一属性
