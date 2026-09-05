# 自定义 Starter

## 难度: ★★★★☆ | 预计时间: 4-6小时

## 背景

自定义 Starter 是前面所有 Boot 知识的收官综合：自动配置（01）+ 双模块交付（02）+ 类型安全配置（03）+ AOP/组件化能力，最终产出一个"引入即用、配置即改"的可复用工程件。本任务实现一个生产级样貌的短链接生成 Starter，覆盖属性绑定、条件装配、健康检查、指标与完整测试，交付后应在独立 demo 应用中零代码接入。

## 目标

完成本任务后，你将能够：
- 按"starter + autoconfigure"双模块模式设计并交付可发布组件
- 实现带默认值、校验与过期刷新的 @ConfigurationProperties 配置体系
- 综合运用条件注解（OnClass/OnMissingBean/OnProperty）设计可覆盖的装配
- 为组件配套 HealthIndicator 与 Micrometer 指标，融入 Actuator 生态
- 用 ApplicationContextRunner 完成自动配置的矩阵测试
- 将 Starter 安装到本地仓库并在第三方应用中依赖接入

## 功能需求

1. **shortlink-spring-boot-starter 模块（无源码）**
   - 仅依赖 shortlink-spring-boot-autoconfigure
2. **shortlink-spring-boot-autoconfigure 模块（核心）**
   - `ShortLinkService` 接口：`String shorten(String originalUrl)`、`String resolve(String shortCode)`（短码 -> 原始 URL，未命中抛 `ShortLinkNotFoundException`）
   - `RandomShortLinkService`（默认实现，62 进制随机短码）与 `HashShortLinkService`（Murmur/MD5 哈希截断实现），按 `shortlink.strategy`（random/hash）选择
   - 存储：`ShortLinkStore` 接口 + `InMemoryShortLinkStore`（ConcurrentHashMap，含 TTL 过期清理线程，@ConditionalOnMissingBean 允许使用方替换为 Redis 实现）
3. **ShortLinkProperties（@ConfigurationProperties("shortlink")）**
   - `strategy`（random/hash，默认 random）、`codeLength`（4-12，默认 6）、`ttlMinutes`（默认 60，0 表示不过期）、`baseUrl`（@NotBlank，用于拼装短链）
   - @Validated 校验：codeLength 范围、baseUrl 非空
4. **ShortLinkAutoConfiguration**
   - @AutoConfiguration + @EnableConfigurationProperties
   - `@Bean @ConditionalOnMissingBean ShortLinkService`（按 strategy 分支）、`@Bean @ConditionalOnMissingBean ShortLinkStore`
   - `@ConditionalOnClass(HealthIndicator.class) @Bean ShortLinkHealthIndicator`：检查 store 是否可用（size 采样）
   - `@ConditionalOnClass(MeterRegistry.class) @Bean ShortLinkMetrics`：Counter `biz.shortlink.created`（tag: strategy）、Timer `biz.shortlink.resolve`
5. **注册与元数据**
   - AutoConfiguration.imports 注册；additional-spring-configuration-metadata.json 描述 shortlink.* 全部属性
6. **shortlink-demo 使用方应用**
   - 仅依赖 starter + starter-web + starter-actuator，application.yml 配 `shortlink.base-url=http://localhost:18090`、`shortlink.strategy=hash`
   - 端点：`POST /links`（body `{"url":"https://example.com/a/b?c=1"}` -> `{"shortUrl":"http://localhost:18090/Ab3xZ9"}`）、`GET /{code}`（302 重定向到原始 URL，未命中 404 + JSON 错误）
7. **README（使用方视角）**
   - 三步接入指南（依赖、配置、使用）、可覆盖点清单（Service/Store 两个 Bean）、属性表

## 输入

- originalUrl：`String`，必须以 http:// 或 https:// 开头，长度 10-2048
- shortCode：`String`，62 进制（A-Za-z0-9），长度 4-12
- 配置项：如上 ShortLinkProperties，全部有默认值（除 baseUrl）
- TTL 过期：ttlMinutes=1 供测试使用

## 输出

- shorten：返回 `baseUrl + "/" + code`，code 全局唯一（InMemoryStore 内），重复 URL 复用已有短码
- resolve：命中返回原始 URL 并触发 302；未命中抛 ShortLinkNotFoundException -> 404 + `{"code":"SL-404","message":"short code not found"}`
- URL 非法（无协议前缀）：IllegalArgumentException -> 400 + `{"code":"SL-400",...}`
- codeLength=4 时短码恰 4 字符；strategy 切换 hash 后同 URL 生成稳定短码（幂等）
- /actuator/health 含 shortLink 组件；/actuator/metrics/biz.shortlink.created 可查询
- TTL 过期后 resolve 返回 404（过期清理生效）

## 约束

1. JDK 17+，Spring Boot 3.2+，Maven 多模块；starter 模块零源码；autoconfigure 仅依赖 spring-boot-autoconfigure/spring-context/slf4j（禁止依赖 web/actuator 强绑定，用 @ConditionalOnClass 软依赖）
2. URL 校验必须自行实现（协议白名单 + 长度），禁止依赖 java.net.URL 的宽松解析作为唯一校验
3. InMemoryShortLinkStore 的过期清理必须后台线程化（单线程 daemon，60 秒周期），线程在容器关闭时停止（DisposableBean）
4. 短码生成在 codeLength=12 时碰撞概率可忽略，但实现必须处理碰撞（重试最多 5 次，仍冲突抛 `ShortLinkCollisionException`）
5. 自动配置的所有 Bean 必须可被使用方覆盖（@ConditionalOnMissingBean），覆盖实验写入 README

## 性能要求

shorten 单次 P95 不超过 5ms；resolve 单次 P95 不超过 2ms（内存实现）；10000 次 shorten 总耗时不超过 10 秒；清理线程单周期扫描 10 万条不超过 500ms。

## 异常情况

1. originalUrl 非法：IllegalArgumentException，demo 层翻译为 400/SL-400
2. resolve 未命中：ShortLinkNotFoundException，404/SL-404
3. 短码碰撞（模拟：注入固定序列生成器）：重试 5 次后抛 ShortLinkCollisionException（500 语义），测试中用 stub 验证
4. ttlMinutes 到期：自动清理，resolve 404；ttlMinutes=0 永不过期（清理线程跳过）
5. 使用方未配置 baseUrl：@NotBlank 校验失败，启动抛 BindValidationException（信息含 shortlink.baseUrl）
6. 容器关闭时清理线程必须退出（destroy 回调验证，线程存活则测试失败）

## 验收标准

1. 双模块结构合规：starter 无源码、dependency:tree 可证、imports 文件注册正确
2. demo 零自定义 Bean 接入成功：POST /links 与 302 重定向全链路可用
3. strategy=random/hash 两种实现按配置切换且行为符合各自定义
4. codeLength、ttlMinutes、baseUrl 三项配置生效（含非法值启动报错）
5. HealthIndicator 与两项 Micrometer 指标在 demo 的 actuator 中可见
6. TTL 过期、碰撞重试、线程关闭三个内部行为均有测试佐证
7. `mvn install` 后 README 三步指南可在全新工程复现

## 测试要求

1. 正常场景：两种 strategy 的 shorten/resolve、URL 复用、302 重定向（MockMvc followRedirect）
2. 边界场景：codeLength=4 与 12、url 恰 2048 字符、ttlMinutes=0、重复 shorten 同 URL
3. 异常场景：非法 URL、未命中短码、碰撞 stub、缺 baseUrl 启动失败
4. 生命周期场景：TTL 过期清理、容器关闭后清理线程终止
5. 矩阵场景：ApplicationContextRunner 验证（strategy x 覆盖 Bean x 条件开关）至少 6 组组合
6. 指标场景：MeterRegistry 断言计数与 Timer 记录

## 交付要求

```
16-spring-boot/10-custom-starter/
├── pom.xml                                     # 父工程
├── shortlink-spring-boot-starter/
│   └── pom.xml                                 # 零源码
├── shortlink-spring-boot-autoconfigure/
│   ├── pom.xml
│   ├── src/main/java/shortlink/autoconfigure/
│   │   ├── ShortLinkAutoConfiguration.java
│   │   ├── ShortLinkService.java
│   │   ├── ShortLinkStore.java
│   │   ├── InMemoryShortLinkStore.java
│   │   ├── RandomShortLinkService.java
│   │   ├── HashShortLinkService.java
│   │   ├── ShortLinkProperties.java
│   │   ├── ShortLinkHealthIndicator.java
│   │   ├── ShortLinkMetrics.java
│   │   └── exception/ShortLinkNotFoundException.java
│   │   └── exception/ShortLinkCollisionException.java
│   ├── src/main/resources/META-INF/spring/
│   │   └── org.springframework.boot.autoconfigure.AutoConfiguration.imports
│   ├── src/main/resources/META-INF/
│   │   └── additional-spring-configuration-metadata.json
│   └── src/test/java/shortlink/autoconfigure/
│       ├── ShortLinkAutoConfigurationMatrixTest.java
│       ├── TtlExpiryTest.java
│       └── CollisionRetryTest.java
├── shortlink-demo/
│   ├── pom.xml
│   ├── src/main/java/demo/shortlink/ShortLinkDemoApplication.java
│   ├── src/main/java/demo/shortlink/LinkController.java
│   └── src/main/resources/application.yml
└── README.md                                   # 三步接入指南 + 覆盖点 + 属性表
```

## 提示

- 先写使用方期望的样子（demo 三行代码接入），再倒推自动配置需要什么——这是组件设计的正确顺序
- 双模块里 autoconfigure 的依赖都是"可选"的（optional），@ConditionalOnClass 让 Web/Actuator 相关 Bean 只在类路径存在时才装配
- TTL 存储注意"惰性删除 + 周期清扫"两层：查询时判过期是正确性兜底，后台清扫是内存回收
- 碰撞重试要靠"生成器抽象"才可测：把随机源抽成接口，测试注入固定序列即可复现碰撞
- 自查清单：无源码 starter、imports 注册、MissingBean 覆盖点、元数据、健康指标、矩阵测试——六件齐了才算生产级
