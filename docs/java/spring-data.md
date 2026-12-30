---
title: Spring Boot、MyBatis 与数据库缓存
updated: '2026-12-29'
description: Spring IoC/AOP、Bean 生命周期与循环依赖、Spring Boot 自动配置、事务传播与失效、Spring Security JWT、MyBatis、MySQL 索引 MVCC 锁与 Redis 缓存实战。
---

# Spring Boot、MyBatis 与数据库缓存

这是后端求职收益最高的一篇笔记。目标是不仅能写业务代码，更能解释清楚每一次请求背后的容器、事务、SQL 与缓存机制。

## Maven 依赖管理与生命周期 {#maven}

- **依赖冲突调解两原则**（Maven 默认最近优先）：路径近者优先（当前 pom 直接依赖优先于传递依赖）；路径相同时**先声明者优先**。排查冲突用 `mvn dependency:tree`（或用 IDEA Maven Helper 插件），统一在 `<dependencyManagement>` 或 `<properties>` 锁定版本。
- **scope 常用值**：`compile`（默认，编译/测试/运行都有效）、`provided`（编译/测试有效，由容器提供）、`runtime`（运行期有效，如 JDBC 驱动）、`test`（仅测试，如 JUnit）。
- **生命周期三阶段**：`clean`（清理 target）→ `default`（编译 `compile` → 测试 `test` → 打包 `package` → 安装到本地仓库 `install` → 部署 `deploy`）→ `site`（生成站点文档）。执行后面的阶段会自动执行前面的阶段。

## Spring 核心：IoC 与 AOP {#spring}

- **IoC（控制反转）**：对象的创建与依赖组装不再由业务代码 `new` 出来，而是交给 Spring 容器（`BeanFactory` 是底层顶层接口，提供延迟按需获取 Bean；`ApplicationContext` 是其子接口，启动时默认预实例化单例非懒加载 Bean，并支持事件发布、国际化、AOP 集成等增强功能）。DI（依赖注入）是实现 IoC 的手段，推荐**构造器注入**（保证依赖不可变 final、尽早暴露循环依赖问题、方便单元测试）。
- **AOP（面向切面编程）**：把与业务无关的横切逻辑（日志、事务、权限、监控）抽成切面（Aspect）统一织入，底层基于动态代理（接口用 JDK Proxy，无接口或强制 CGLIB 用 CGLIB 子类代理）。
- **AOP 通知类型**：`@Before`、`@AfterReturning`、`@AfterThrowing`、`@After`（最终通知）、`@Around`（环绕通知，可决定是否执行 `proceed()`，功能最强，注意 `@Around` 忘了调用 `proceed()` 会直接吞掉目标方法执行）。

## Bean 生命周期与循环依赖三级缓存 {#bean-cycle}

### Bean 生命周期简图

实例化（`new` 创建原始对象）→ **属性填充（populateBean，注入 @Autowired 依赖）** → 初始化前（执行 `BeanPostProcessor#postProcessBeforeInitialization`）→ 初始化（`@PostConstruct` → 实现 `InitializingBean.afterPropertiesSet` → XML/@Bean 指定的 `initMethod`）→ 初始化后（`postProcessAfterInitialization`，**Spring AOP 代理通常在这里包装生成代理对象**）→ Bean 就绪 → 容器关闭销毁（`@PreDestroy` / `DisposableBean` / `destroy-method`）。

::: warning 易错点
因为代理对象在 BeanPostProcessor **初始化后** 阶段才生成，所以**一个 Bean 内部通过 `this.xxx()` 自调用另一个加了 `@Transactional` 的方法时，事务不会生效**——因为 `this` 指向的是原始对象，根本没走代理！解决方式：注入自身代理（`@Lazy` 自注入或 `AopContext.currentProxy()` 需开启 `exposeProxy=true`）、拆分到另一个 Bean、或用 `TransactionTemplate` 编程式事务。
:::

### 三级缓存解决单例循环依赖（仅限 setter / 字段注入，构造器循环依赖无解会报错）

- 一级缓存 `singletonObjects`：存**已完全初始化好**的单例 Bean。
- 二级缓存 `earlySingletonObjects`：存**提前暴露**的半成品 Bean（已实例化但还没属性注入完，或者是提前生成的 AOP 代理对象）。
- 三级缓存 `singletonFactories`：存创建 Bean 的**工厂 Lambda（ObjectFactory）**，需要提前暴露时调用 `getEarlyBeanReference()` 生成早期引用（若配置了 AOP 则在这里提前生成代理对象），再放入二级缓存。

流程举例：A 依赖 B，B 依赖 A。
1. A 实例化完成，将 A 的 `ObjectFactory` 放入**三级缓存**（并在 `singletonsCurrentlyInCreation` 中标记创建中）。
2. A 填充属性发现依赖 B → 去创建 B。
3. B 实例化后填充属性发现依赖 A → 去容器找 A：发现 A 正在创建，于是去三级缓存拿到 A 的工厂生成早期 A（或 A 的代理），放入二级缓存并移除三级缓存，返回给 B。
4. B 拿到 A 完成注入和初始化，进入一级缓存。
5. A 接着拿到已就绪的 B 完成注入，进入一级缓存。

为什么需要三级缓存而不是直接用二级缓存？**为了在普通 Bean 和 AOP 代理 Bean 之间做延迟决策**：只有真正发生循环依赖需要提前暴露时，才通过工厂提前触发 `SmartInstantiationAwareBeanPostProcessor` 生成代理，保证最终放进容器的一级缓存代理对象与注入给 B 的是同一个实例。

## Spring MVC 与 RESTful API {#springmvc}

核心前端控制器模式：**DispatcherServlet** 统一接收请求：
1. 查询 `HandlerMapping`（如 `RequestMappingHandlerMapping` 维护 URL 到 `HandlerMethod` 的映射表）找到对应的 Controller 方法。
2. 获取 `HandlerAdapter` 适配执行：依次执行拦截器 `HandlerInterceptor#preHandle`（返回 false 则中断）→ 调用 Controller 方法。
3. 调用前后涉及参数解析器（`HandlerMethodArgumentResolver` 处理 `@RequestParam`、`@RequestBody` JSON 反序列化、`@PathVariable`）与返回值处理器（`HttpMessageConverter` 如 Jackson 将对象序列化为 JSON，配合 `@ResponseBody` / `@RestController`）。
4. 执行拦截器 `postHandle` 和 `afterCompletion`；若中途抛异常由 `HandlerExceptionResolver`（如全局 `@ControllerAdvice`）处理。

**RESTful 语义**：GET 查询（幂等安全，不应有副作用）、POST 创建（非幂等）、PUT 全量更新/替换（幂等）、PATCH 局部更新、DELETE 删除（幂等：重复删同一资源结果一致，第二次可返回 404 或 204）。合理使用 HTTP 状态码：200 成功、201 已创建、400 参数错误、401 未认证、403 已认证但无权限、404 不存在、409 冲突（如重复唯一约束）、500 服务端内部错误。

## Spring Boot 自动配置与 Starter 原理 {#springboot}

`@SpringBootApplication` 是三个注解的组合：
1. `@Configuration`：标记配置类。
2. `@ComponentScan`：扫描当前包及子包下的 `@Component` / `@Service` / `@Controller` 等组件（默认只扫启动类所在包，因此启动类放最外层根包）。
3. `@EnableAutoConfiguration`：自动配置核心，通过 `@Import(AutoConfigurationImportSelector.class)` 读取 `META-INF/spring/org.springframework.boot.autoconfigure.AutoConfiguration.imports` 文件（Spring Boot 2.7 以前读 `spring.factories`），加载所有候选自动配置类。

自动配置类上标注了大量条件注解实现「按需装配」：
- `@ConditionalOnClass(DataSource.class)`：类路径存在该类才生效。
- `@ConditionalOnMissingBean`：容器里还没有用户自定义的 Bean 才创建默认 Bean（**这就是为什么你自定义了 Bean 能覆盖 Spring Boot 默认配置的核心原因**）。
- `@ConditionalOnProperty`：配置项开关控制。

Starter 本质就是**场景依赖聚合包 + 自动配置类**，做一个自定义 Starter 只需两步：写一个带条件注解的 `@AutoConfiguration` 配置类 + 在 resources 下建立上述 `.imports` 文件注册类名，并把通用参数封装为 `@ConfigurationProperties` 属性类。

## 参数校验与统一异常处理 {#validation}

- 引入 `spring-boot-starter-validation`（Jakarta Validation 实现 Hibernate Validator）。
- Controller 方法或 `@RequestBody` 参数加 `@Validated` / `@Valid` 开启校验；常用约束：`@NotBlank`（字符串非空白）、`@NotNull`、`@Size(min, max)`、`@Min` / `@Max`、`@Pattern(regexp = ...)`、`@Email`。注意分组校验（`groups`）区分新增和更新场景（新增 ID 为空、更新 ID 必填）。
- 全局异常处理用 `@RestControllerAdvice` + `@ExceptionHandler`：
  - 捕获 `MethodArgumentNotValidException`（`@RequestBody` 校验失败）：遍历 `BindingResult.getFieldErrors()` 拼出清晰的「字段名: 错误原因」返回 HTTP 400 与统一响应结构。
  - 捕获自定义业务异常 `BizException`（如「库存不足」「坐标超出服务范围」）：返回业务错误码与 message。
  - 兜底捕获 `Exception`：记录完整堆栈日志并返回脱敏的「系统繁忙，请稍后重试」（**不要把 SQL 语句或内部堆栈直接返回给前端**）。

## 事务管理、传播级别与失效场景 {#transaction}

Spring 声明式事务基于 **AOP 代理 + PlatformTransactionManager**（底层 DataSourceTransactionManager 通过 `DataSourceUtils` 把同一个 Connection 绑定到当前线程的 `TransactionSynchronizationManager`（ThreadLocal）中，保证同一个事务内的多次 SQL 操作复用同一个数据库连接，提交或回滚时统一处理）。

### 传播行为（Propagation）

最常用 3 个，其余 4 个了解即可：
- `REQUIRED`（默认）：当前有事务就加入，没有就新建事务。
- `REQUIRES_NEW`：**挂起当前事务，新建一个独立事务**（如主方法记录业务流水失败回滚，但日志/通知流水希望单独提交不跟着回滚，就用 `REQUIRES_NEW`；注意两个不同数据库连接可能锁互相等待）。
- `NESTED`：嵌套事务，依赖 JDBC `Savepoint` 保存点，内层回滚只回滚到保存点，外层回滚内层也回滚（与 REQUIRES_NEW 的完全独立不同）。
- 其余：`SUPPORTS`（有则加入无则非事务跑）、`NOT_SUPPORTED`（挂起当前事务以非事务运行）、`MANDATORY`（必须在事务中运行，否则抛异常）、`NEVER`（不能在事务中，否则抛异常）。

### 事务隔离级别（结合 InnoDB）

由低到高：读未提交 `READ UNCOMMITTED`（脏读）→ **读已提交 `READ COMMITTED`（解决脏读，每次 select 生成新 ReadView，Oracle 默认）** → **可重复读 `REPEATABLE READ`（MySQL 默认，解决不可重复读；通过 MVCC + Next-Key Lock 在很大程度上避免幻读）** → 串行化 `SERIALIZABLE`（读写都加锁，性能差，极少用）。

### 事务失效七大经典场景（必背但更要理解代理原因）

1. **方法不是 `public`**：Spring 默认代理无法有效拦截非 public 方法。
2. **内部自调用（`this` 调用）**：没走代理对象（见前文 Bean 生命周期说明）。
3. **类上没有加 `@Service` / `@Component` 或被代理类未被 Spring 管理**：根本不在容器内。
4. **数据库引擎不支持事务**：MySQL 用 `MyISAM`（只有 InnoDB 支持事务）。
5. **方法内自己 try-catch 吃掉了异常又没重新抛出**：Spring 事务拦截器只有**抛出异常**才知道该回滚！如果 catch 了异常必须 `throw` 出去或手动调用 `TransactionAspectSupport.currentTransactionStatus().setRollbackOnly()`。
6. **抛出受检异常默认不回滚**：Spring 默认只对 `RuntimeException` 和 `Error` 回滚，若抛 `IOException` 需在 `@Transactional(rollbackFor = Exception.class)` 显式指定（实际开发一律建议写上 `rollbackFor = Exception.class`）。
7. **方法为 `final` 或 `static`**：CGLIB 无法重写 final 方法生成代理拦截。

## MyBatis 与 MyBatis-Plus {#mybatis}

### 核心机制与高频面试点

- **执行流程**：`SqlSessionFactoryBuilder` 解析 XML 构建 `SqlSessionFactory`（单例重量级）→ 开启 `SqlSession`（每次请求创建）→ 获取 Mapper 动态代理（JDK Proxy 拦截接口方法调用）→ 通过 `Executor`（Simple / Reuse / Batch）→ `StatementHandler` → `ParameterHandler` 设置参数、`ResultSetHandler` 映射结果集。
- **`#{}` 与 `${}` 的区别（必考）**：
  - `#{}` 是**预编译占位符 `?`**（PreparedStatement），自动对字符串加引号、防 SQL 注入，值走 `setString/setInt` 参数绑定。
  - `${}` 是**字符串原样拼接**（不预编译、不防注入，有 SQL 注入风险），只用于表名、列名、`ORDER BY` 排序字段、动态分区名等不能使用占位符的地方。用 `${}` 接收用户前端传字段时，**后端必须用白名单枚举映射字段名**。
- **一级缓存与二级缓存**：一级缓存默认开启（`SqlSession` 级别，同一个 SqlSession 相同查询第二次直接走缓存，增删改会清空一级缓存——**Spring 未开启事务时每次 Mapper 查询都会新开一个 SqlSession 因此一级缓存基本失效**；开启事务后同一事务共用一个 SqlSession 一级缓存才生效）。二级缓存是 Mapper namespace 级别跨 SqlSession 共享，因为容易在分表多 Mapper 更新时产生脏数据，生产一般不开启 MyBatis 二级缓存，改用 Redis。

MyBatis-Plus 在 MyBatis 之上只做增强（不改底层）：通过继承 `BaseMapper` 提供 CRUD、`QueryWrapper`/`LambdaQueryWrapper` 条件构造器（防硬编码字段名出错），配合分页插件（物理分页 SQL 拦截改写）、逻辑删除（`@TableLogic` 自动追加 `deleted=0` 条件）、自动填充（创建时间/更新时间）。复杂关联查询依然建议手写 XML SQL 保持可读性与可控性。

## Spring Security 与 JWT 认证授权 {#security}

### Spring Security 核心过滤器链

`Servlet Filter` 链中的 `DelegatingFilterProxy` → `FilterChainProxy` → 一串 `SecurityFilterChain` 内部过滤器（Spring Security 本身也是责任链模式）：
1. `SecurityContextHolderFilter`：从当前存储加载 SecurityContext（无状态 JWT 模式下每次由 JWT 过滤器放入上下文）。
2. `UsernamePasswordAuthenticationFilter`：拦截表单登录，封装 `UsernamePasswordAuthenticationToken` 交给 `AuthenticationManager` → `ProviderManager` → `DaoAuthenticationProvider` 调 `UserDetailsService.loadUserByUsername` 查用户并用 `PasswordEncoder`（推荐 BCrypt，自带盐、慢哈希抗彩虹表）比对密码。认证通过后把带有 `authorities` 的 `Authentication` 存入 `SecurityContextHolder`。
3. `AuthorizationFilter`（末尾）：根据 URL 或方法上的 `@PreAuthorize("hasRole('ADMIN')")` / `@PreAuthorize("hasAuthority('gis:layer:delete')")` 做权限判定，无权限抛 `AccessDeniedException` 返回 403；未登录抛 `AuthenticationException` 由 `ExceptionTranslationFilter` 捕获返回 401。

RBAC 权限模型：用户表 `sys_user` ↔ 用户角色表 ↔ 角色表 `sys_role` ↔ 角色权限表 ↔ 权限表 `sys_permission`（菜单/按钮/接口权限标识）。JWT 里可放 userId 和权限集合（或用 Redis 缓存用户权限加快鉴权），登录后后端鉴权只读 JWT/Redis 不必每次查库查多表。

### JWT 结构与优缺点

- 结构：`Header（算法与类型，base64url）.Payload（iss/sub/exp/自定义 claims，base64url）.Signature（用密钥对前两部分签名）`。
- **注意**：Payload 只是 Base64Url 编码，**不是加密**！不要在 JWT 里放密码、手机号等敏感明文信息；它只保证「**不可篡改**」（别人改了 payload 没有密钥重算签名就对不上）。
- **优点**：服务端无状态（不存 Session 便于水平扩容）、跨服务传递方便。
- **痛点：登出和提前失效**（签发后在 `exp` 过期前默认一直有效）。解决方案：Redis 维护 **JWT 黑名单（TTL 设为剩余过期时间）** 或维护用户 token 版本号（修改密码/登出时版本号 +1，JWT 校验比对版本号）；Access Token 设短有效期（如 30 分钟～2 小时）+ Refresh Token 刷新机制。密码存储绝不明文，JWT 签名密钥放环境变量不要硬编码进代码库。

## MySQL 索引与 B+ 树 {#mysql-index}

### 为什么用 B+ 树而不是二叉树 / B 树 / 哈希？

- 普通二叉树（含红黑树）高度高（百万级数据树高 20 左右，一次磁盘页读取一次 IO 太慢）；**B+ 树多路平衡树**一个数据页 16KB（InnoDB 默认页大小）可存上千个索引键，三层 B+ 树就能存两千万级记录，把树高稳定在 **3～4 层**（3～4 次 IO，配合根节点常驻内存 Buffer Pool 甚至只需 1～2 次磁盘 IO）。
- 相比 **B 树**（非叶子节点也存完整数据行记录，导致一页能存的关键字变少树变高）：B+ 树**非叶子节点只存索引键和页号指针**，所有数据都在叶子节点，且**叶子节点之间用双向链表连接**，极适合范围查询（`BETWEEN`、`>`、`ORDER BY`）只需定位起点后顺着链表扫。
- 相比 **哈希索引**：哈希 O(1) 极快但只支持等值查询，不支持范围查询、排序与最左前缀匹配（InnoDB 自适应哈希索引只作内部加速，不能当普通业务索引替代）。

### 聚簇索引、二级索引、回表与覆盖索引

InnoDB 表数据本身按主键组织（**聚簇索引**，叶子节点存整行数据）：
- 表有主键 → 主键做聚簇索引；无主键 → 第一个唯一非空索引；都没有 → 隐藏 6 字节 `row_id`。
- **二级索引（非聚簇索引/辅助索引）**：叶子节点存的是「索引列值 + **主键 ID**」。查二级索引拿到主键后再去聚簇索引查完整行数据的过程叫**回表**。
- **覆盖索引**：如果 `SELECT` 的列和查询条件都在同一个二级索引中就能拿到（例如建了联合索引 `(name, age)`，执行 `SELECT name, age FROM user WHERE name = 'Tom'`），**无需回表**，`EXPLAIN` 的 Extra 列会显示 `Using index`——这是最有效的查询提速手段之一。
- **联合索引与最左前缀原则**：索引 `(a, b, c)` 底层先按 `a` 排，`a` 相同再按 `b` 排，`b` 相同再按 `c` 排。查询条件能从最左列 `a` 连续匹配上索引就有序可走（`a=? AND b=?` 可用，`b=? AND c=?` 跳过了 `a` 无法走有序范围）；范围条件（如 `a > 5`）之后的列通常不能继续利用索引缩小有序范围（不过 InnoDB 有 **ICP 索引条件下推**，在存储引擎层就用索引列过滤减少回表次数，`Extra` 显示 `Using index condition`）。
- **索引下推（ICP）**：例如 `index(a,b)` 下执行 `SELECT * FROM t WHERE a LIKE '张%' AND b = 10`，若 `a` 是范围匹配，MySQL 5.6+ 的 ICP 会先在存储引擎内部用 `b = 10` 过滤一遍索引页，符合的记录才去聚簇索引回表。

## 事务 ACID、MVCC 与 InnoDB 锁 {#mysql-mvcc}

### ACID 靠什么保证？

- **A 原子性**：靠 **undo log（回滚日志）**，出错回滚时用 undo log 反向恢复旧数据（undo log 也用来实现 MVCC）。
- **C 一致性**：通过 A、I、D 加上业务约束（如唯一约束、外键）最终达成的一致性目标。
- **I 隔离性**：靠 **锁（写操作互斥）+ MVCC（读写并发无锁快照读）**。
- **D 持久性**：靠 **redo log（重做日志）**，修改数据先写 Buffer Pool 页并顺序写 redo log（`prepare` 状态）→ 刷 binlog → redo log `commit`，崩溃重启时用 redo log 重放已提交未刷盘的数据页（WAL 预写日志机制，把随机磁盘写变成顺序日志写，极大提速）。
- 补充区分：**redo log 是 InnoDB 引擎层物理日志**（记录数据页怎么改，循环写，用于崩溃恢复），**binlog 是 MySQL Server 层逻辑日志**（记录 SQL/行变更逻辑，追加写，用于主从复制和数据归档恢复）。两阶段提交（2PC）保证 redo log 与 binlog 一致性。

### MVCC（多版本并发控制）原理

核心三要素：**隐藏列 + undo log 版本链 + ReadView**。
- InnoDB 每行有隐藏列：`trx_id`（最近修改该行的事务 ID）、`roll_pointer`（指向上一版本的 undo log 链指针）以及 `row_id`。
- 快照读（普通不加锁 `SELECT`）时生成一个 **ReadView**：包含当前活跃（未提交）事务 ID 列表 `m_ids`、最小活跃 ID `min_trx_id`、下一个将分配的事务 ID `max_trx_id`、创建者事务 ID `creator_trx_id`。
- 可见性判断沿版本链找：若版本 `trx_id < min_trx_id`（在快照生成前已提交）→ 可见；若 `trx_id >= max_trx_id`（快照后才开启的事务）→ 不可见；若 `trx_id` 在 `m_ids` 中（快照生成时还没提交的并发事务）→ 不可见继续沿 `roll_pointer` 找旧版本。
- **RC 与 RR 的本质差异**：`READ COMMITTED` **每次快照读都重新生成 ReadView**（所以能读到别的事务后来提交的数据 → 不可重复读）；`REPEATABLE READ` **只在事务第一次快照读时生成一次 ReadView 并复用**（所以多次读结果一样）。
- **当前读（加锁读）不受快照限制，读最新版本并加锁**：如 `SELECT ... FOR UPDATE`、`SELECT ... LOCK IN SHARE MODE`、`INSERT`、`UPDATE`、`DELETE`。

### InnoDB 行锁、间隙锁与 Next-Key Lock

- 共享锁（S 锁 / 读锁）：多个事务可同时持有读锁，与写锁互斥。排他锁（X 锁 / 写锁）：一旦持有，其他事务不能加 S 锁也不能加 X 锁。
- InnoDB 锁加在**索引记录**上（不是直接锁物理行或表，**所以更新时如果没走索引，InnoDB 会锁全表扫描到的记录，等同于锁表**！这是线上大坑）。
- 在 `REPEATABLE READ` 隔离级别下，为了防幻读引入：
  - **Record Lock**：锁住单条索引记录。
  - **Gap Lock（间隙锁）**：锁住两条索引记录之间的开区间 `(a, b)`，防别的事务往间隙里插入数据造成幻读（间隙锁之间不冲突，只与插入操作冲突）。
  - **Next-Key Lock（临键锁）**：左开右闭区间 `(a, b]`（Gap Lock + Record Lock 组合），InnoDB 普通等值/范围加锁基本加的是临键锁。死锁排查可看 `SHOW ENGINE INNODB STATUS` 里的 LATEST DETECTED DEADLOCK。

## SQL 编写与 EXPLAIN 优化 {#sql-optimize}

执行 `EXPLAIN SELECT ...` 重点看四列：
1. `type`（访问类型，性能从好到差）：`system`（一行常量表）> `const`（主键/唯一索引等值查一次）> `eq_ref`（联表时驱动表一行对应被驱动表唯一索引一行）> `ref`（普通非唯一索引等值查多行）> `range`（索引范围扫描）> `index`（全索引扫描）> **`ALL`（全表扫描，生产必须警惕）**。
2. `key`：实际使用的索引（为 NULL 说明没走索引）。
3. `rows`：MySQL 估算扫描行数（越小越好）。
4. `Extra`：`Using index`（覆盖索引，好）；`Using where`（server 层过滤，正常）；`Using filesort`（无法利用索引有序性，在内存/磁盘额外排序，数据量大要优化）；`Using temporary`（用了临时表，常见于不合理的 GROUP BY/DISTINCT，需优化）。

**常见索引失效场景（必考清单）**：
- 对索引列做**函数计算/表达式运算**：`WHERE DATE(create_time) = '2026-01-01'` → 改为范围 `WHERE create_time >= '2026-01-01' AND create_time < '2026-01-02'`；`WHERE age + 1 = 18` → 改 `age = 17`。
- **隐式类型转换**：字符串字段 `phone` 不加引号 `WHERE phone = 13800000000`（MySQL 会把字段转数字导致函数作用于列上失效）。
- `LIKE '%abc'` **以通配符开头**（无法利用 B+ 树前缀有序），`LIKE 'abc%'` 可以走索引。
- 违反最左前缀原则，或范围查询后的列无法有效走索引范围。
- `!=` / `NOT IN` 通常不走普通索引（优化器评估全表扫更便宜时也会主动放弃索引——**不是写了索引条件就 100% 走索引，成本优化器会估算回表代价**）。
- 索引列选择性极差（如 `is_deleted` 只有 0/1，单独建索引价值不大）。

**深分页优化**：`LIMIT 1000000, 10` 需要先扫描并丢弃前 100 万行，越往后越慢。方案：① 游标分页（记录上一页最后一条主键，`WHERE id > last_id LIMIT 10` 走索引极速定位，适合「下一页/下拉加载更多」，不适合任意跳页）；② 延迟关联（`SELECT a.* FROM t a INNER JOIN (SELECT id FROM t LIMIT 1000000, 10) b ON a.id = b.id`，子查询走覆盖索引不回表，先把 10 个主键找出来再回表查 10 行整行数据）。

## 数据库表结构设计 {#db-design}

- **范式与反范式**：遵循 1NF（列原子不可分）、2NF（非主属性完全依赖主键）、3NF（消除传递依赖）避免冗余和更新异常；但在高并发查询场景，为了少一次 JOIN 可适当冗余少量稳定字段（反范式），前提是制定好同步更新策略。
- **字段类型避坑**：
  - 金额用 `DECIMAL`（如 `DECIMAL(12,2)`），**绝不用 FLOAT/DOUBLE**（二进制浮点精度丢失，0.1 + 0.2 ≠ 0.3）。
  - 时间用 `DATETIME(3)`（支持毫秒，且时区无关存储比 TIMESTAMP 范围大；TIMESTAMP 受时区转换且 2038 年溢出上限）。
  - 主键推荐**自增 BIGINT 或分布式有序 ID（雪花算法）**：避免无序 UUID 做聚簇主键导致 B+ 树页分裂与页内碎片、插入随机离散性能差（如果必须全局唯一字符串，存 UUID 到单独列加普通唯一索引或存二进制 16 字节 `BINARY(16)`）。
  - 状态字段用 `TINYINT` 并注释每个枚举值含义；`COUNT(*)` 统计全部行，`COUNT(列)` 跳过 NULL。

## Redis 数据结构与底层编码 {#redis}

Redis 为什么快？**基于内存操作（纳秒级） + 单线程事件循环处理命令（避免多线程锁竞争和上下文切换，Redis 6.0 引入多线程仅用于网络 IO 读写解析，执行命令本身仍是主线程串行保证原子性） + IO 多路复用（epoll）**。

| 类型 | 底层编码 / 结构 | 典型业务场景 |
| --- | --- | --- |
| String | SDS（简单动态字符串，O(1) 取长度、二进制安全、预分配减少扩容）、int | 缓存对象（JSON 字符串）、计数器（`INCR`）、验证码、分布式 Session、分布式锁 |
| Hash | listpack（小数据）/ hashtable（大数据） | 存结构化对象（可按字段部分更新，如商品详情缓存、用户属性） |
| List | quicklist（由多个 listpack 组成的双向链表） | 简单队列/消息通知（`LPUSH` + `BRPOP`）、最新 N 条记录（`LRANGE` 0 N-1） |
| Set | intset / hashtable | 共同好友（`SINTER` 交集）、标签去重、抽奖去重、用户关注关系 |
| ZSet（有序集合） | listpack / skiplist（跳表）+ dict | **排行榜**（按分数排，跳表保证 `O(log n)` 增删查）、延迟队列（score 存到期时间戳）、带权重的热搜榜 |
| Stream（5.0+） | radix tree 基数树 + listpack | 轻量消息队列（支持消费组、ACK 确认、持久化） |
| Bitmap / HyperLogLog / GEO | 位图 / 概率基数统计 / ZSet 地理位置编码 | 签到打卡（Bitmap 省内存）、UV 统计（HyperLogLog 固定 12KB 允许 0.81% 误差）、附近的人（GEO 底层用 GeoHash 编码经纬度） |

## Redis 持久化与高可用 {#redis-ha}

- **RDB（快照持久化）**：某个时刻把内存全量数据写二进制快照文件。`save` 阻塞主线程禁用；`bgsave` fork 子进程写盘（利用 Linux 写时复制 Copy-On-Write 保证数据一致性）。恢复快（直接加载文件），但宕机可能丢失最后一次快照之后的数据。
- **AOF（追加日志）**：记录每一条写命令。`appendonly yes` 开启；同步策略 `appendfsync everysec`（每秒刷盘一次，最多丢 1 秒数据，性能与安全最佳折中，生产推荐）。AOF 文件过大时触发 **AOF 重写**（fork 子进程根据当前内存数据生成最小集合新命令替换旧日志）。恢复较慢但数据更全。**同时开启 AOF+RDB 混合持久化时，AOF 文件前半段为 RDB 全量快照 + 后半段为增量命令**。
- **高可用**：
  - **主从复制（全量 + 增量复制）**：一主多从读写分离，首次同步 Master 发 RDB 全量 + 复制缓冲区积压命令，后续持续发增量命令流。
  - **哨兵（Sentinel）**：监控主从节点健康 → 主观下线/客观下线 → **自动故障转移（选出一个新主节点，让其余从节点和客户端切到新主）**。
  - **Redis Cluster（集群）**：去中心化分片，把全部键空间划分为 **16384 个哈希槽（hash slot）**，key 通过 `CRC16(key) % 16384` 定位槽，每个主节点负责一段槽，每个主节点配从节点自动故障转移。多键操作要求在同一槽可用 `{tag}` hash tag（如 `user:{1001}:info` 与 `user:{1001}:cart`）。

## 缓存三大问题与缓存一致性 {#redis-cache}

### 缓存穿透、击穿、雪崩（必考区分）

| 问题 | 定义 | 解决方案 |
| --- | --- | --- |
| **缓存穿透** | 查询**缓存和数据库都不存在**的数据，每次请求都打到 DB（恶意爬虫用不存在 ID 扫库） | ① **缓存空值**（`null` 也存进 Redis 设较短 TTL 如 30～60 秒，简单有效）；② **布隆过滤器**（在缓存层之前拦截不存在的 key，布隆特性：**判断不存在则一定不存在；判断存在则可能误判存在**，有误判率且删除麻烦） |
| **缓存击穿** | 某一个**热点 key 恰好过期失效**，瞬间大量并发请求同时 miss 并涌向 DB 重建缓存（像被针扎穿了一个点） | ① **互斥锁 / 分布式锁重建**（第一个抢到锁的请求去查 DB 写 Redis，其他请求自旋短暂等待后再读缓存）；② **逻辑过期**（不给热点 key 设物理 TTL，在 value 里存逻辑过期时间戳，发现逻辑过期后派异步线程去更新缓存，主线程先返回旧值——不保证绝对实时但绝不击穿） |
| **缓存雪崩** | **大量 key 在同一时刻集中过期**（如整批缓存设了相同 1 小时 TTL），或 **Redis 集群宕机**，海量流量直接压垮数据库 | ① **TTL 加随机抖动**（基础过期时间 + `random(0, 300)` 秒，打散过期点）；② 热点数据**永不过期 + 后台定时刷新**；③ Redis 高可用集群（哨兵/Cluster）防宕机；④ 服务侧熔断、降级、限流兜底保护数据库 |

### 数据库与缓存双写一致性

问题：先更新数据库还是先删缓存？
- **先删缓存再更新数据库**：线程 A 删缓存 → 线程 B 读缓存 miss 从 DB 读旧值 → 线程 B 把旧值回填进缓存 → A 才提交新数据到 DB。**脏缓存长期存在，大坑！**
- **先更新数据库再删缓存（Cache Aside 旁路缓存，业界最常用）**：配合过期时间，只有「读缓存 miss → 查 DB → 刚好另一个线程更新完 DB 并删了缓存 → 第一个线程把旧值写回缓存」极小概率窗口才脏，且脏数据 TTL 到期会自愈。
- 进一步保证强一致实践：
  - **延迟双删**：更新 DB → 删缓存 → 提交事务 → 延迟几百毫秒～1 秒（根据读耗时估算，可发延迟消息异步做，不要在请求主线程 `Thread.sleep` 阻塞）再删一次缓存，兜底并发读回填的旧值。
  - **Binlog 订阅（Canal / Debezium）**：通过伪装 MySQL Slave 订阅 binlog 变更异步删 Redis 缓存（真正解耦、重试可靠，适合对一致性要求高的大系统）。

## Redis 分布式锁与限流 {#redis-lock}

- **基础加锁**：`SET lock:order:123 randomUUID NX PX 30000`（`NX` 不存在才设置，`PX` 过期毫秒数——必须**原子执行**！旧版 `SETNX` 再 `EXPIRE` 两步非原子，中间宕机会导致死锁）。
- **为什么 value 要存唯一随机 UUID（或线程标识）**：防止「自己的锁过期了，A 业务阻塞超时刚醒，B 已经拿到了新锁，A 执行完 `DEL` 把 B 的锁给删了」的误删事故。解锁必须用 **Lua 脚本原子判断 value 匹配再 DEL**：
  ```lua
  if redis.call("get", KEYS[1]) == ARGV[1] then
      return redis.call("del", KEYS[1])
  else
      return 0
  end
  ```
- **锁续期（看门狗机制）**：业务执行时间不确定，30s 过期了业务还没跑完怎么办？Redisson 客户端默认锁 TTL 30 秒，后台每 10 秒（1/3 TTL）起一个定时任务检查锁是否还被该线程持有，是则重置回 30 秒（续期），业务结束后释放锁时取消定时任务。注意：主节点宕机，异步复制到从节点前锁还没同步，把从节点升主后两个客户端可能都以为自己持有锁——严格资金类场景需考虑 RedLock，多数业务靠数据库乐观锁/唯一索引兜底最终正确性，不要过度依赖分布式锁保证金融级强一致。
- **兜底正确性**：即使分布式锁失效，扣库存场景也可在 SQL 层面加 `UPDATE stock SET num = num - 1 WHERE sku_id = ? AND num >= 1`（利用 InnoDB 行锁原子保证不超卖，SQL 原子扣减本身就能防超卖，最简单可靠！）。

延伸进阶阅读：
- [JPA/Hibernate 一级缓存、脏检查与 N+1（对比 MyBatis）](/java/netty-jpa#jpa-n-plus-one)
- [Spring Boot 4 / Framework 7：模块化 Starter、Jackson 3 与原生 API 版本化](/java/java25-springboot4#boot4-baseline)
- [测试切片与 Testcontainers 数据库集成测试](/java/testing-system#testcontainers)

相关面试题见 [Spring、MySQL 与 Redis 八股](/interview/java/spring-mysql-redis)。
