# 依赖注入

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

依赖注入（DI）是 IoC 的具体实现：容器把依赖对象"注入"给使用方，实现类之间解耦。Spring 支持构造器注入、Setter 注入、字段注入三种方式，并处理同一类型多候选（@Primary、@Qualifier）、集合注入（List/Map 注入）、可选依赖（@Autowired(required=false)、ObjectProvider）等场景。掌握 DI 的选择策略是写出可测试代码的前提。

本任务在 IoC 基础上深入三种注入方式与多候选消歧机制，并论证为什么构造器注入是生产代码的推荐方式。

## 目标

完成本任务后，你将能够：
- 使用构造器、Setter、字段三种方式完成注入，并说明三者在可测试性与不可变性上的差异
- 处理多候选 Bean：@Primary、@Qualifier、按名称匹配三种消歧手段
- 注入同类型集合：List<PaymentChannel> 与 Map<String, PaymentChannel>，理解注入顺序（@Order）
- 使用 ObjectProvider 处理可选依赖与延迟解析
- 解释循环依赖的三种情况及 Spring 6 对构造器循环依赖的处理行为
- 用 @Value 注入配置属性并理解占位符解析流程

## 功能需求

1. **PaymentChannel 接口与三个实现**
   - `interface PaymentChannel { String name(); void pay(long amountCents); }`
   - `AlipayChannel`（@Component + @Order(2)）、`WechatChannel`（@Component + @Order(1)）、`DefaultChannel`（@Component + @Primary）
2. **PaymentService 类（构造器注入）**
   - 构造器注入 `@Qualifier("alipayChannel") PaymentChannel preferredChannel` 与 `List<PaymentChannel> allChannels`
   - `void pay(long amountCents)`：调用 preferredChannel
   - `List<String> channelNames()`：返回按 @Order 排序的全部渠道名
3. **RefundService 类（Setter 与字段注入对照）**
   - Setter 注入一个依赖、@Autowired 字段注入另一个依赖，供测试对比可测试性
4. **NotificationService 类（可选依赖）**
   - 构造器注入 `ObjectProvider<SmsGateway> smsProvider`，SmsGateway 未注册时 `notify()` 降级打印 `[notify] sms unavailable`，注册时发送
5. **PropertyHolder 类（@Value）**
   - `@Value("${app.name}") String appName` 与 `@Value("${app.timeout:30}") int timeoutSeconds`（含默认值），属性来自 @PropertySource("di.properties")
6. **InjectionDemo 可运行类**
   - 依次演示构造器注入、集合注入顺序、@Qualifier 消歧、ObjectProvider 降级、@Value 读取

## 输入

- 金额：`long amountCents`，范围 1 到 10000000（分），非法值抛 IllegalArgumentException
- 配置文件 `di.properties`：`app.name=di-demo`、`app.timeout=45`
- 注入目标均为上述已定义 Bean

## 输出

- pay：打印 `[pay] channel=alipay amount=xx cents`
- channelNames()：返回 `["WeChat Pay", "Alipay", "Default"]` 形式的有序列表（按 @Order）
- notify：SmsGateway 注册时打印 `[sms] sent to xxx`，未注册打印降级日志
- PropertyHolder：打印 `appName=di-demo, timeout=45`
- 循环依赖演示：A 构造器注入 B、B 构造器注入 A 时，容器启动抛出 `BeanCurrentlyInCreationException`，打印异常类名

## 约束

1. Java 17+，Spring Framework 6.x，AnnotationConfigApplicationContext 启动，禁止 XML 与 Boot
2. 新代码统一构造器注入；Setter 与字段注入仅用于对照实验并在注释中说明缺点
3. @PropertySource 的属性文件放 resources 下，键名前缀 `app.`
4. 禁止使用 Lombok 的 @RequiredArgsConstructor 演示（手写构造器以理解流程），测试代码除外

## 性能要求

无特殊性能要求，重点在于理解注入语义；容器启动 3 秒内完成即可。

## 异常情况

1. 同类型多候选且无 @Primary/@Qualifier 时按类型注入：抛 NoUniqueBeanDefinitionException，需演示
2. @Qualifier 指定不存在的 Bean 名：抛 NoSuchBeanDefinitionException，异常信息需包含 qualifier 值
3. 循环依赖：构造器注入 A<->B 时容器启动抛 BeanCurrentlyInCreationException；演示 Setter 注入的 A<->B 在 Spring 6 默认（spring.main.allow-circular-references 语义不适用于非 Boot，AllowCircularReferences 可通过 context 设置）下的行为并记录结论
4. @Value 引用不存在的属性且无默认值：容器启动抛出占位符解析异常，需验证
5. 金额为 0 或负数：pay 抛出 IllegalArgumentException

## 验收标准

1. 三种注入方式均有可运行的示例且能说明差异
2. channelNames() 返回顺序符合 @Order（Wechat 在 Alipay 前）
3. @Primary Bean 在未加 qualifier 的按类型注入中被选中
4. SmsGateway 未注册时通知降级不抛异常，注册后正常发送
5. @Value 能读取配置文件属性与默认值两种形式
6. 构造器循环依赖启动失败的异常被捕获并打印
7. `mvn test` 全部通过

## 测试要求

1. 正常场景：单依赖注入、集合注入、Map 注入（key 为 Bean 名）
2. 边界场景：空集合注入（无任何实现时 List 注入抛异常还是空集合，验证并记录）、金额边界 1 与 10000000
3. 异常场景：多候选歧义、非法 qualifier、占位符缺失、循环依赖
4. 可测试性场景：PaymentService 用手写 stub 在纯 JUnit 中测试（不启动容器），验证构造器注入的优势
5. ObjectProvider 场景：getIfAvailable 与 stream() 两种用法

## 交付要求

```
15-spring/02-dependency-injection/
├── pom.xml
├── README.md                     # 三种注入方式对比、循环依赖笔记
├── src/main/resources/di.properties
├── src/main/java/spring/di/
│   ├── AppConfig.java
│   ├── PaymentChannel.java
│   ├── AlipayChannel.java
│   ├── WechatChannel.java
│   ├── DefaultChannel.java
│   ├── PaymentService.java
│   ├── RefundService.java
│   ├── NotificationService.java
│   ├── PropertyHolder.java
│   └── InjectionDemo.java
└── src/test/java/spring/di/
    ├── InjectionStyleTest.java
    ├── CollectionInjectionTest.java
    └── CircularDependencyTest.java
```

## 提示

- 构造器注入让依赖不可变（final）且容器外也能 new 出完整对象，这正是单测不需要 Spring 的原因
- @Order 只影响集合注入的顺序，不影响单依赖注入的候选选择
- ObjectProvider 是"延迟 + 可选"的官方方案，比 @Autowired(required=false) 更灵活（可 stream、可 getIfAvailable）
- Spring 6 中构造器循环依赖默认直接失败；Setter 循环依赖在非 Boot 容器中可通过 setAllowCircularReferences(true) 观察
- 字段注入的问题在测试时无处下手：没有 setter、没有构造器参数，只能靠反射，写一次 stub 测试就有体感
