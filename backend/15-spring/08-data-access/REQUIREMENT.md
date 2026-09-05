# 数据访问

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

JdbcTemplate 是 Spring 对 JDBC 的薄封装：消除样板代码（连接、语句、结果集关闭），同时保留原生 SQL 的完全控制力。它配合 DataSource 完成增删改查与结果映射，是理解 MyBatis/JPA 等高级抽象之前的必经一站，也是 09 事务管理任务的载体。

本任务用 Spring Framework 6 + JdbcTemplate + H2 内存数据库完成一个完整的用户数据访问层，覆盖 RowMapper、具名参数、主键回填与批量写入。

## 目标

完成本任务后，你将能够：
- 在纯注解容器中配置 DataSource（H2）与 JdbcTemplate Bean
- 用 JdbcTemplate 完成 CRUD 与简单分页查询
- 实现 RowMapper 将结果集映射为领域对象，并理解 extractValue 的索引/列名两种取法
- 使用 NamedParameterJdbcTemplate 完成具名参数查询，避免位置参数易错问题
- 使用 KeyHolder 回填自增主键
- 使用 batchUpdate 完成批量写入并验证性能优势

## 功能需求

1. **DataAccessConfig 配置类**
   - `@Bean DataSource dataSource()`：H2 内存库 `jdbc:h2:mem:userdb;DB_CLOSE_DELAY=-1`，用 EmbeddedDatabaseBuilder 亦可，写明选择
   - `@Bean JdbcTemplate jdbcTemplate(DataSource)`、`@Bean NamedParameterJdbcTemplate namedParameterJdbcTemplate(DataSource)`
   - `@Bean ResourceDatabasePopulator`/`DatabasePopulator` 执行 schema.sql 初始化
2. **User 实体**
   - 字段：`Long id`（自增主键）、`String username`（唯一，长度 1-32）、`Integer age`（0-150）、`String email`、`LocalDateTime createdAt`
3. **UserDao 接口**
   - `User insert(User user)`、`Optional<User> findById(long id)`、`List<User> findByAgeBetween(int min, int max)`、`int updateEmail(long id, String email)`、`int deleteById(long id)`
   - `long count()`、`List<User> findPage(int pageNo, int pageSize)`（LIMIT/OFFSET 分页）
4. **UserDaoImpl 实现类**
   - 内部静态类 `UserRowMapper implements RowMapper<User>`：按列名取值，createdAt 用 `rs.getObject("created_at", LocalDateTime.class)`
   - `insert` 使用 KeyHolder 回填自增 id
   - `findByAgeBetween` 使用 NamedParameterJdbcTemplate（参数 `:minAge`、`:maxAge`）
5. **UserBatchService 类**
   - `int[] batchInsert(List<User> users)`：jdbcTemplate.batchUpdate，单批 500
   - `void batchInsertWithNamedParams(List<User> users)`：NamedParameterJdbcTemplate 的 batchUpdate 对照实现
6. **schema.sql**
   - 建 `t_user` 表：id 自增主键、username varchar(32) not null unique、age int、email varchar(128)、created_at timestamp default current_timestamp
7. **DataAccessDemo 可运行类**
   - 执行插入 3 条、查询、分页、批量 1000 条并统计耗时

## 输入

- User 字段约束：username 1-32 字符且唯一；age 0-150；email 匹配 `^[^@\s]+@[^@\s]+\.[^@\s]+$`，长度 5-128
- 分页参数：pageNo 从 1 开始，pageSize 1-200
- 批量插入：List<User>，最多 10000 条
- id 查询：long，可为不存在的 id

## 输出

- insert：返回带回填 id 的 User（id > 0）
- findById：命中返回 Optional.of(user)，未命中返回 Optional.empty()
- findByAgeBetween：返回按 age 升序的列表
- findPage：pageNo=1 取前 pageSize 条，超出总数据量返回空列表
- batchInsert：返回影响行数数组，总影响数等于列表大小
- DataAccessDemo：打印 `batch 1000 rows took=xxms`（与逐条插入对比耗时一并输出）

## 约束

1. Java 17+，Spring Framework 6.x（spring-jdbc + spring-tx + H2 2.x），AnnotationConfigApplicationContext 启动，禁止 Boot 与 JPA/MyBatis
2. SQL 全部手写（不拼接用户输入之外的 SQL 片段），参数一律占位符，禁止字符串拼接 SQL 值
3. RowMapper 必须复用（静态类或独立类），禁止在每次查询中 new 匿名类之外重复代码
4. createdAt 使用 `rs.getObject(col, LocalDateTime.class)`，禁止手动 Timestamp 转换
5. 不引入连接池也可（H2 内存库），若引入 HikariCP 需写明版本与理由

## 性能要求

batchUpdate 插入 1000 条（单条 4 字段）总耗时不超过 2 秒，且必须比逐条 insert 快 3 倍以上（同一环境实测对比并记录数据）；单条查询 findById 在 10000 行数据量下不超过 10ms。

## 异常情况

1. username 重复插入：抛出 `DuplicateKeyException`（DataAccessException 子类），DAO 层捕获并转为业务异常 `UsernameExistsException`，需验证
2. findById 不存在：返回 empty，不抛异常
3. 分页参数非法（pageNo=0、pageSize>200）：抛 IllegalArgumentException
4. email 格式非法：DAO 层前置校验抛 IllegalArgumentException（数据库无 CHECK 约束场景）
5. 数据库连接失败（错误 URL 启动）：容器启动或首次查询抛 CannotGetJdbcConnectionException，demo 捕获并打印

## 验收标准

1. CRUD 全流程正确，KeyHolder 回填 id 与数据库自增值一致
2. findByAgeBetween 边界值（min 与 max 均含）正确
3. NamedParameterJdbcTemplate 与位置参数两种写法结果一致
4. findPage 分页正确，越界页返回空列表
5. 批量插入 1000 条成功且满足 3 倍加速比
6. DuplicateKeyException 转换为业务异常的行为被验证
7. `mvn test` 全部通过

## 测试要求

1. 正常场景：插入-查询-更新-删除闭环、年龄区间、分页三页
2. 边界场景：age=0 与 150、username 恰 32 字符、pageNo 超界、批量空列表（返回空数组）
3. 异常场景：重复 username、非法 email、非法分页参数、不存在的 id 删除（影响 0 行）
4. 数据映射场景：createdAt 时区与精度一致性、null email 的映射
5. 批量场景：1000 条插入对账（count() 等于插入数）、异常中断批次的行为记录
6. 每个测试方法独立数据集（@Sql 或代码清理），互不污染

## 交付要求

```
15-spring/08-data-access/
├── pom.xml
├── README.md                     # JdbcTemplate 核心方法笔记 + 批量性能对比数据
├── src/main/java/spring/dao/
│   ├── DataAccessConfig.java
│   ├── model/User.java
│   ├── dao/UserDao.java
│   ├── dao/UserDaoImpl.java
│   ├── service/UserBatchService.java
│   ├── exception/UsernameExistsException.java
│   └── DataAccessDemo.java
├── src/main/resources/schema.sql
└── src/test/java/spring/dao/
    ├── UserDaoCrudTest.java
    ├── UserPageTest.java
    └── UserBatchTest.java
```

## 提示

- query + RowMapper、queryForObject（单行）、queryForList（单列）是三组最常用方法，按返回形状选
- 具名参数不只是好读：参数复用（同一参数出现两次）时位置参数必须写两遍，具名参数不用
- batchUpdate 默认没有开启 JDBC 批处理重写，H2 下用 `rewriteBatchedStatements` 类参数意义不大，但 MySQL 下收益巨大，注意这是数据库层差异
- DataAccessException 体系是 Spring 统一异常翻译的成果，重复键在 MySQL/H2 下都被翻译成 DuplicateKeyException，业务代码因此可移植
- 分页 LIMIT/OFFSET 在数据量大时深翻页会变慢，可以顺带测 pageNo 很大时的耗时变化
