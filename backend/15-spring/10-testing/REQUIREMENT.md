# 测试

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

Spring Test 是前三周所学的收口：spring-test 提供了在 JUnit 5 中启动容器的 @SpringJUnitConfig、模拟 Web 层的 Mock 环境（本任务聚焦非 Web）、以及将 ApplicationContext 作为测试夹具的缓存机制。测试也是验证构造器注入价值、切片隔离、事务回滚测试的最佳实践场。

本任务把 08/09 任务的数据层与事务层纳入测试体系，覆盖单元测试、集成测试、事务回滚测试与测试数据隔离。

## 目标

完成本任务后，你将能够：
- 用 @SpringJUnitConfig 在 JUnit 5 中启动 AnnotationConfigApplicationContext
- 编写纯单元测试（不启动容器、手写 stub 注入）并说明与集成测试的取舍
- 使用 @Sql 注解准备与清理测试数据
- 使用 @Transactional + @Rollback 实现测试后自动回滚，保证测试无副作用
- 使用 @DirtiesContext 控制容器缓存的失效场景
- 用 ReflectionTestUtils 与自定义 stub 完成难以构造的依赖注入

## 功能需求

1. **纯单元测试（无容器）**
   - 为 02 任务的 `PaymentService` 编写测试：手写 stub PaymentChannel（记录调用参数的 Fake 对象），断言 pay 调用了正确渠道与金额
   - 为 09 任务 `AccountService` 的金额校验逻辑编写纯单测（不连库）
2. **集成测试基础（@SpringJUnitConfig）**
   - `@SpringJUnitConfig(IntegrationTestConfig.class)` 启动含 H2 的容器
   - `IntegrationTestConfig`：独立的内存库名 `jdbc:h2:mem:testdb-<随机>`，避免与 main 配置冲突
3. **数据层集成测试 UserDaoIntegrationTest**
   - @Sql(scripts = "classpath:sql/seed-users.sql") 预置 5 个用户
   - 测试 findById、findByAgeBetween 与 seed 数据对账
   - @Sql(scripts = ..., executionPhase = AFTER_TEST_METHOD) 每方法清理
4. **事务回滚测试 TransferRollbackIntegrationTest**
   - 测试类标注 @Transactional（spring-test 提供），方法结束自动回滚
   - 测试余额不足转账的回滚：测试内查库确认余额未变
   - @Rollback(false) 的对照方法（用 @DirtiesContext 或显式清理保证不影响其他测试）
5. **容器缓存测试**
   - 两个测试类共用同一配置类：用 static 标记或日志证明 ApplicationContext 复用（记录容器 hash）
   - 修改配置后（嵌套 @SpringJUnitConfig 配置不同）观察容器重建，验证 @DirtiesContext(methodMode) 的作用
6. **工具类测试**
   - ReflectionTestUtils 设置字段与调用私有方法各一例（说明为何生产代码应避免依赖这种测试）
   - `@TestInstance(TestInstance.Lifecycle.PER_CLASS)` 的非静态 @BeforeEach 用法演示

## 输入

- seed-users.sql：5 个用户（age 18-60 覆盖边界），id 1-5
- 账户初始数据：A 1000、B 500
- stub 渠道：`RecordingChannel implements PaymentChannel`，记录 `List<String> invocations`
- 断言框架：JUnit 5 + AssertJ

## 输出

- 单元测试：RecordingChannel 收到 `pay channel amount` 调用记录，金额非法时未记录
- 集成测试：findById(3) 返回 username 与 seed 一致；findByAgeBetween(25, 35) 返回 seed 中满足条件的集合
- 回滚测试：方法内抛 InsufficientBalanceException 后余额仍为初始值；方法正常结束后（回滚生效）t_account 行数不变
- 容器缓存：两个测试类的容器 hash 相同（复用），配置不同的类 hash 不同（重建）
- 清理验证：AFTER_TEST_METHOD 的 @Sql 执行后 t_user 行数恢复为 0

## 约束

1. Java 17+，JUnit 5.9+、AssertJ 3.x、Spring Framework 6.x（spring-test + spring-jdbc + H2），Maven Surefire 兼容配置
2. 单元测试禁止启动 Spring 容器（不含 @SpringJUnitConfig），集成测试禁止手写 stub 替代真实 Bean
3. 测试类与 main 代码同包结构，src/test/resources 下存放 sql 与测试专用配置
4. 所有集成测试必须自清理（回滚或 @Sql 清理），禁止依赖执行顺序
5. 禁止 Thread.sleep 做异步等待，需要时用 Awaitility 或 CountDownLatch

## 性能要求

全部集成测试（含容器启动）总时长不超过 30 秒；容器复用验证中同类配置的容器启动次数必须为 1（通过启动日志计数）。纯单元测试单个不超过 100ms。

## 异常情况

1. @Sql 文件路径错误：测试失败并提示文件未找到，需验证错误信息可读
2. 测试内抛异常但容器有 @Transactional：默认回滚（测试框架行为），与业务"受检异常不回滚"的规则区分说明
3. @Rollback(false) 测试残留数据：必须配 @DirtiesContext 或 @Sql 清理，验证后续测试不受污染
4. 测试并发执行的数据冲突：默认顺序执行，README 说明并行执行需额外隔离策略（独立库名）
5. 反射工具修改 final 字段：验证行为并记录（JDK 17 模块限制下可能失败）

## 验收标准

1. 纯单元测试不启动容器且通过（可用日志证明无 ApplicationContext 创建）
2. @SpringJUnitConfig 集成测试的容器跨测试类复用（hash 一致）
3. @Sql 的 BEFORE/AFTER 两种 executionPhase 均验证生效
4. @Transactional 测试方法结束后数据自动回滚，t_account 行数不变
5. @DirtiesContext 导致容器重建（hash 变化）被验证
6. ReflectionTestUtils 两种用法可运行
7. `mvn test` 全部通过

## 测试要求

1. 正常场景：四类测试各自的通过路径
2. 边界场景：seed 数据的年龄边界、空结果集断言
3. 异常场景：回滚断言、@Sql 路径错误、异常消息断言（AssertJ 的 hasMessage）
4. 隔离场景：回滚测试与 @Rollback(false) 测试共存时不互相污染
5. 缓存场景：容器复用与重建两组对照
6. 每个测试独立可重复运行（连续跑两遍结果一致）

## 交付要求

```
15-spring/10-testing/
├── pom.xml
├── README.md                     # 单测 vs 集成测试取舍 + 容器缓存机制笔记
├── src/test/java/spring/testing/
│   ├── unit/
│   │   ├── PaymentServiceUnitTest.java
│   │   └── AccountValidationUnitTest.java
│   ├── integration/
│   │   ├── IntegrationTestConfig.java
│   │   ├── UserDaoIntegrationTest.java
│   │   ├── TransferRollbackIntegrationTest.java
│   │   └── ContainerCacheTest.java
│   └── tools/
│       └── ReflectionToolsTest.java
├── src/test/resources/
│   ├── sql/seed-users.sql
│   ├── sql/clear-users.sql
│   └── logback-test.xml          # 容器启动日志便于验证复用
└── (复用 02/08/09 任务的 main 代码，pom 中以依赖或同工程源码形式引用，写明方式)
```

## 提示

- 测试金字塔：单测多、集成少；构造器注入的 Bean 天生可单测，字段注入的只能集成测——这里能直观体会到差异
- @Transactional 测试回滚是 spring-test 的特殊行为（测试方法级事务），与生产事务传播语义要分开理解
- 容器缓存以配置类组合为 key，配置不同就重建——这就是为什么集成测试要尽量收敛配置
- @Sql 适合表格型种子数据，复杂对象图建议用测试夹具类（TestDataFactory）编程构造
- ReflectionTestUtils 是"没有别的办法时"的逃生舱，出现频率高通常说明可测试性设计有问题
