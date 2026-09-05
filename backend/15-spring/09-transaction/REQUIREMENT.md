# 事务管理

## 难度: ★★★☆☆ | 预计时间: 4-6小时


## 背景

Spring 事务管理是 AOP 最重要的应用：@Transactional 通过代理在方法前后开启/提交/回滚连接。事务传播行为（REQUIRED、REQUIRES_NEW 等）决定多个事务方法嵌套时的边界划分，回滚规则决定哪些异常触发回滚——这两个机制理解不到位是线上数据不一致的常见根源。

本任务用 Spring Framework 6 + JdbcTemplate + H2 实现声明式与编程式事务，逐项验证传播行为与回滚规则，并复现自调用失效、默认不回滚受检异常等经典陷阱。

## 目标

完成本任务后，你将能够：
- 用 @EnableTransactionManagement + DataSourceTransactionManager 启用声明式事务
- 验证 REQUIRED、REQUIRES_NEW、NESTED、SUPPORTS 四种传播行为的边界划分
- 配置 rollbackFor 并验证"受检异常默认不回滚"的规则
- 使用 TransactionTemplate 编程式事务并说明其适用场景
- 复现 @Transactional 自调用失效并给出修复
- 使用 TransactionSynchronizationManager 在事务提交前后注册回调

## 功能需求

1. **TxConfig 配置类**
   - 复用 08 任务的 DataSource 与 JdbcTemplate；`@Bean PlatformTransactionManager transactionManager(DataSource)`（DataSourceTransactionManager）；`@EnableTransactionManagement`
2. **AccountService 类（账户转账，核心业务）**
   - 表 `t_account(id 自增, name unique, balance bigint)`，余额范围 0 到 1000000000
   - `@Transactional void transfer(long fromId, long toId, long amountCents)`：扣款-加款两步操作，余额不足抛 `InsufficientBalanceException`（RuntimeException）
   - `@Transactional void transferWithChecked(long fromId, long toId, long amountCents) throws Exception`：方法末尾抛受检异常，验证默认不回滚
3. **PropagationService 类（传播行为实验）**
   - `@Transactional(propagation = REQUIRES_NEW) void saveLog(String content)`：独立事务写 t_log
   - `@Transactional void outerRequired()`：内部调用 saveLog 后抛 RuntimeException，验证外层回滚是否连带内层
   - `@Transactional void outerRequiresNew()`：标 REQUIRES_NEW，内部调用 saveLog 后抛异常，验证内层已独立提交
   - `@Transactional void outerNested()`：标 NESTED，内层 savePoint 演示（H2 支持 SAVEPOINT）
4. **TransactionTemplateService 类**
   - 用 TransactionTemplate 实现 `void doInTx(Runnable action)` 包装，执行无注解类的批量写入
5. **SelfInvocationService 类（失效复现）**
   - `void outer()`（无注解）内部 `this.innerTransfer(...)`（有 @Transactional），复现失效；提供通过 `ObjectProvider<SelfInvocationService>` 取自身代理的修复版
6. **TxListenerService 类**
   - `@Transactional void writeWithSync()`：用 TransactionSynchronizationManager.registerSynchronization 注册 afterCommit 回调，打印提交后日志
7. **TransactionDemo 可运行类**
   - 依次执行：正常转账、余额不足回滚、受检异常不回滚、REQUIRES_NEW 独立提交、自调用失效与修复
8. **验证手段**
   - 每个场景结束后用 jdbcTemplate 查询 t_account/t_log 当前数据，打印 `balance(from)=xx balance(to)=yy logCount=n` 作为断言依据
9. **传播行为补全（PropagationService 扩展）**
   - 补全 MANDATORY（必须有事务否则抛异常）/NEVER（必须无事务）/NOT_SUPPORTED（挂起当前以非事务运行）三种，七种传播行为全部验证
2. **失效场景扩展（TxPitfalls.java）**
   - 非 public 方法失效（代理只拦截 public）
   - 异常被 try-catch 吞掉后不回滚（与约束中的吞异常禁令对照：需要吞的场景要显式处理）
   - 事务方法内另起线程执行 DB 操作（事务上下文基于 ThreadLocal 不跨线程——复用 09-13）
   - @Async 同病：自调用与代理失效的同类问题（概念对照）

## 输入

- 账户初始化：A 余额 1000、B 余额 500（分）
- 转账金额：`long amountCents`，范围 1 到 1000000000，超过余额触发异常
- 日志内容：`String`，长度 1 到 200
- t_log 表：id 自增、content varchar(200)、created_at timestamp

## 输出

- 正常转账：A=900、B=600，无异常
- 余额不足回滚：A=1000、B=500（原值），抛 InsufficientBalanceException
- 受检异常：两步写入已生效（不回滚），README 记录该默认行为及 rollbackFor 修正方案
- REQUIRES_NEW 实验：外层回滚后 t_log 仍有记录（内层独立提交）
- 外层 REQUIRES_NEW + 内层 REQUIRED：外层回滚则内层记录也消失（同一事务）
- 自调用失效：无事务时若两步间抛异常则第一步已生效（部分提交），修复后完全回滚
- afterCommit 回调日志在提交后才打印

## 约束

1. Java 17+，Spring Framework 6.x（spring-tx + spring-jdbc + H2 2.x），AnnotationConfigApplicationContext 启动，禁止 Boot 与 JPA
2. 声明式事务（@Transactional）与编程式（TransactionTemplate）都必须出现
3. H2 内存库每测试独立（或每场景重建表），保证实验互不污染
4. 传播行为只实现 REQUIRED、REQUIRES_NEW、NESTED、SUPPORTS 四种实验，其余在 README 中文字说明差异
5. 禁止在 @Transactional 方法内捕获所有异常后吞掉（会掩盖回滚原因），需要 swallow 的场景用注释说明

## 性能要求

无特殊性能要求，重点在于理解事务语义；批量 1000 行写入包裹在单事务内的耗时不超 2 秒，且明显快于逐条自动提交（对比数据写入 README）。

## 异常情况

1. 余额不足：抛 InsufficientBalanceException，事务回滚，两账户余额不变
2. 受检异常默认不回滚：验证数据已提交，并用 `@Transactional(rollbackFor = Exception.class)` 对照验证可回滚
3. 自调用失效：复现部分提交，修复方案（自代理注入）后验证完全回滚
4. NESTED 在不支持保存点的场景：H2 支持保存点；若换不支持的数据源，会抛出异常，README 说明限制
5. 转账金额为负或 0：抛 IllegalArgumentException，事务边界内校验（不入库任何脏数据）

## 验收标准

1. 正常转账后余额正确；不足回滚后余额与初始一致
2. REQUIRED 传播下外层回滚连带内层数据消失，REQUIRES_NEW 下内层数据保留，两实验数据可证
3. NESTED 内层回滚不影响外层已提交部分（savepoint 行为验证）
4. 受检异常默认提交、rollbackFor 修正后回滚，两对照实验均有数据
5. 自调用失效复现且修复方案生效
6. afterCommit 回调触发时机正确（提交后打印）
7. `mvn test` 全部通过
8. 七种传播行为全部验证，非 public/吞异常/多线程三类失效复现成功

## 测试要求

1. 正常场景：转账成功、单条写入、TransactionTemplate 回调返回值
2. 边界场景：金额=余额（转账后余额 0 合法）、amount=1、并发转账（两线程同时对 A 扣款，验证丢失更新风险并记录——隔离级别实验）
3. 异常场景：RuntimeException 回滚、受检异常不回滚、rollbackFor 修正、自调用失效
4. 传播行为场景：REQUIRED/REQUIRES_NEW/NESTED/SUPPORTS 各一组对照
5. 回调场景：afterCommit/afterCompletion 时机
6. 所有断言基于查库数据，禁止只断言"抛了异常"

## 交付要求

```
15-spring/09-transaction/
├── pom.xml
├── README.md                     # 传播行为对照表 + 回滚规则实测 + 自调用失效说明
├── src/main/java/spring/tx/
│   ├── TxConfig.java
│   ├── model/Account.java
│   ├── service/AccountService.java
│   ├── service/PropagationService.java
│   ├── service/TransactionTemplateService.java
│   ├── service/SelfInvocationService.java
│   ├── service/TxListenerService.java
│   ├── exception/InsufficientBalanceException.java
│   └── TransactionDemo.java
├── src/main/resources/schema-tx.sql
└── src/test/java/spring/tx/
    ├── TransferRollbackTest.java
    ├── PropagationTest.java
    └── RollbackRuleTest.java
```

## 提示

- @Transactional 生效的前提是对象经代理调用，自调用时 this 是原始对象——与 AOP 失效同源
- REQUIRES_NEW 会挂起当前事务另开连接，两层都操作同一行时可能死锁，实验中留意 H2 的锁等待报错
- 受检异常默认不回滚是 EJB 时代延续的设计约定，rollbackFor 是修正手段而不是异常处理的替代
- TransactionSynchronization 的 afterCommit 中写数据库要谨慎：连接已归还，需要自己开新事务
- 判断事务边界最直观的证据是"部分提交"：外层抛异常后查库，看哪些数据活了下来
