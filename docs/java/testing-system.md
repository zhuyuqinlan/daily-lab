---
title: Java 单元测试与集成测试体系
updated: '2026-12-30'
description: 测试金字塔与测试替身分类；JUnit 5 与 JUnit 6（Java 17 基线、版本号统一、参数化测试、扩展模型）实战；Mockito 5 严格桩与内联 Mock 原理；Spring Boot 测试切片、MockMvc/WebTestClient/RestTestClient 对比；Testcontainers 真实中间件集成测试与契约测试。
---

Spring MVC 与 IoC 基础见 [Spring 与数据笔记](/java/spring-data#spring)。测试体系的目标是用**最短的反馈时间换取最高的缺陷检出率**：大量纯内存单元测试兜底业务分支，少量切片测试覆盖 Web 层契约，适量真实中间件集成测试验证 SQL、事务与消息链路。

## 测试金字塔与测试替身分类 {#test-pyramid}

### 测试金字塔与反模式

```text
          /  \      少量 UI / 端到端测试（Playwright）：慢、脆、跨系统联调，只跑核心业务主链路
         / UI  \
        /--------\
       / API/契约 \   适量接口集成测试（MockMvc / RestTestClient + Testcontainers）：验证路由、序列化、DB、缓存、MQ
      /------------\
     / 单元测试 Unit \ 大量纯 JUnit + Mockito 测试：毫秒级执行，覆盖所有 if/else 分支、边界值、异常分支
    /----------------\
```

反模式「冰淇淋甜筒（Ice-Cream Cone）」：全靠手工点页面和端到端自动化测试，跑一轮 40 分钟且经常因网络抖动失败，没人敢改代码。健康标准是：**单元测试覆盖业务分支逻辑（不追求盲目 100% 行覆盖率），重点覆盖资金、库存、状态机等核心域的逻辑分支覆盖率**。

### 测试替身五种类型（Gerard Meszaros 分类）

| 类型 | 中文 | 作用 | 典型代码 / 工具 |
| --- | --- | --- | --- |
| Dummy | 哑对象 | 只为填满方法签名参数，测试期间永远不会被使用 | 传 `null` 或空对象实例 |
| Stub | 桩 | **只负责按预设返回固定结果**（间接输入），不校验被调用了几次 | `given(repo.findById(1L)).willReturn(order)`；或手写返回固定 Map 的假实现类 |
| Spy | 间谍 | 包装**真实对象**，在保留真实行为的同时记录被调用的参数和次数 | `Mockito.spy(new OrderCalculator())` 或 Spring `@MockitoSpyBean` |
| Mock | 模拟对象 | 预设行为 **+ 断言交互行为**（期望某方法以特定参数被调用 N 次，或从不被调用） | `verify(repo, times(1)).save(any())` |
| Fake | 假对象 | 有可工作的简化业务实现，但不适合生产（如内存版 HashMap 实现的 `OrderRepository`） | 手写 `InMemoryOrderRepository implements OrderRepository` 跑领域测试 |

选型建议：**能用 Stub/Fake 就不滥用 Mock 行为校验**。过度使用 `verify(mock, times(2)).a(x)` 和 `verify(mock).b(x)` 会测试代码把实现细节锁死——重构时逻辑完全正确只是换了调用顺序，测试却全部红掉（脆弱测试）。优先断言最终输出结果（State-based Testing），只对「发短信/扣款/发 MQ」这类**有副作用且不可返回结果**的交互用 `verify`。

## JUnit 5 与 JUnit 6 核心实战 {#junit5-junit6}

### JUnit 6 变化与平台架构

JUnit Platform 架构三层：Platform（引擎调度、发现与执行计划） + TestEngine 实现（`junit-jupiter-engine` 执行 JUnit 5/6 测试，`junit-vintage-engine` 执行老的 JUnit 4 测试） + Jupiter API（`@Test`、`@ParameterizedTest` 等注解与断言）。

**JUnit 6.0（GA 于 2025-09-30）关键变化**：
- 最低运行基线提升到 **Java 17**（Kotlin 最低 2.2）。
- **统一版本号**：过去 Platform 版本号是 `1.x`、Jupiter 是 `5.x`、Vintage 是 `5.x`，容易搞混；JUnit 6 起 Platform、Jupiter、Vintage 所有构件统一使用 **`6.0.0` / `6.0.x`** 同一个版本号。
- JUnit 5.14 起 `@MockBean` 之外的 JUnit 自身弃用清理：JUnit 6 中部分在 JUnit 5 标记废弃的 API 被移除（如 JUnit 4 `RunListener` 桥接等老入口清理），Spring Framework 7 / Boot 4 默认采用 JUnit 6（兼容 JUnit 5 常用的 Jupiter API，业务测试写法高度一致）。Spring Boot 4 同时废弃了 TestContext Framework 中对 JUnit 4 Vintage 的支持方向。

### 生命周期、断言、异常与参数化测试

JUnit 5/6 Jupiter 默认每个 `@Test` 方法创建一个新的测试类实例（`PER_METHOD` 生命周期），避免实例字段污染导致用例顺序依赖（若加 `@TestInstance(Lifecycle.PER_CLASS)` 可共享同一个实例，允许非静态 `@BeforeAll` 和非静态字段保存状态，但仍需自行注意并发安全）。

断言技巧与易错点：
- `assertEquals(expected, actual, "提示信息")`：参数顺序别写反，否则报错信息里期望值和实际值颠倒。更推荐 AssertJ（`assertThat(actual).isEqualTo(expected)`），链式语义清晰、失败报错自带差异对比。
- `assertThrows` **必须接收 `Executable` Lambda**，直接写方法调用返回值不会抛异常断言失败：

```java
class OrderCalculatorTest {
    private final OrderCalculator calculator = new OrderCalculator();

    @Test
    void shouldCalculateDiscountForVip() {
        BigDecimal result = calculator.finalPrice(new BigDecimal("200"), true);
        assertEquals(new BigDecimal("160"), result);
        assertThat(result).isEqualByComparingTo("160"); // BigDecimal 推荐用 isEqualByComparingTo 忽略 scale（160 vs 160.00）
    }

    @Test
    void shouldThrowWhenAmountNegative() {
        // 正确：传入 lambda 执行代码块，并捕获具体异常类型断言消息
        IllegalArgumentException ex = assertThrows(IllegalArgumentException.class,
                () -> calculator.finalPrice(new BigDecimal("-1"), false));
        assertThat(ex.getMessage()).contains("金额不能为负");

        // 错误示范：assertThrows(IllegalArgumentException.class, calculator.doSomething()); 编译错或行为不符
    }

    @ParameterizedTest(name = "金额 {0}，VIP={1} -> 期望 {2}")
    @CsvSource({
        "100, false, 100",
        "100, true, 80",
        "0, true, 0"
    })
    void shouldApplyTieredDiscount(String input, boolean vip, String expected) {
        BigDecimal actual = calculator.finalPrice(new BigDecimal(input), vip);
        assertThat(actual).isEqualByComparingTo(expected);
    }

    @ParameterizedTest
    @MethodSource("discountCases")
    void withMethodSource(BigDecimal input, BigDecimal expected) {
        assertThat(calculator.finalPrice(input, true)).isEqualByComparingTo(expected);
    }

    static Stream<Arguments> discountCases() {
        return Stream.of(
            Arguments.of(new BigDecimal("1000"), new BigDecimal("750")), // VIP 满 500 额外折上折分支
            Arguments.of(new BigDecimal("10.5"), new BigDecimal("8.4"))
        );
    }

    // 超时断言：assertTimeoutPreemptively 会在独立线程执行以防卡死主线程（注意不能用来测 ThreadLocal 传递）
    @Test
    void shouldFinishWithinOneSecond() {
        assertTimeoutPreemptively(Duration.ofSeconds(1), () -> calculator.batchCalc(10_000));
    }

    static class OrderCalculator {
        BigDecimal finalPrice(BigDecimal amount, boolean vip) {
            if (amount.signum() < 0) throw new IllegalArgumentException("金额不能为负");
            BigDecimal result = vip ? amount.multiply(new BigDecimal("0.8")) : amount;
            if (vip && amount.compareTo(new BigDecimal("500")) >= 0) {
                result = result.multiply(new BigDecimal("0.9375")); // 折上折，满减等价示例
            }
            return result.setScale(2, java.math.RoundingMode.HALF_UP);
        }
        void batchCalc(int n) { IntStream.range(0, n).forEach(i -> Math.sqrt(i)); }
    }
}
```

### 自定义扩展模型（Extension）替代规则

JUnit 4 用 `Rule` / `RunListener`，JUnit 5/6 统一为 `@ExtendWith` + `Extension` 接口（声明式注入）或编程式 `ExtensionContext.Store` 做测试资源回收：
- `BeforeEachCallback` / `AfterEachCallback`：每个用例前后执行（如动态清理测试数据、`beforeEach` 前插桩）。
- `ParameterResolver`：**允许自定义参数注入到 `@Test` 方法签名中**（如 `@Test void test(DbClient db)`，方法参数里直接接收容器 Bean 或随机生成的测试对象）。
- `TestExecutionExceptionHandler`：拦截测试方法抛出的异常做自动重试（自定义 RetryExtension，注意集成测试慎用盲目重试掩盖真实并发 Bug）。
- Spring 测试类上的 `@ExtendWith(SpringExtension.class)`（`@SpringBootTest` 等组合注解已自带）即通过 `ParameterResolver` 实现了把 Spring 容器里的 Bean 直接作为测试方法参数注入。

## Mockito 5 核心原理与进阶用法 {#mockito}

### Mock 的本质：动态字节码子类/代理 + 拦截分发

Mockito 5 默认使用 **inline mock maker（内联 Mock Maker）**，基于 **Byte Buddy** 字节码库在运行时修改目标类的字节码，通过 Java Agent（`Instrumentation`）挂载到 JVM 实现：
- 因为直接改类字节码，Mockito 5 能 Mock `final` 类、`final` 方法、`static` 静态方法（`Mockito.mockStatic`）以及构造器（`Mockito.mockConstruction`）。而早期 Mockito 2/3 默认的子类 Mock Maker（subclass）无法处理 `final`。
- JDK 21 及以后（尤其 JDK 21+ 到 JDK 25）调用动态 attach 时会打印 `WARNING: A Java agent has been loaded dynamically` 和 `Mockito is currently self-attaching...` 警告。规避方式是在 Surefire 的 `argLine` 显式传 `-javaagent:<path-to-mockito-core.jar>`（见 [JUC 与 JVM 笔记](/java/juc-jvm-internals#asm-agent)），否则未来 JDK 版本将禁止动态 self-attach。

### 三种 API 写法、Strictness 严格桩与 ArgumentCaptor

Mockito 2+ 默认采用 **Strict Stubs（严格桩，MockitoJUnitRunner.Strict / MockitoExtension 默认行为）**：
- **UnnecessaryStubbingException**：在 `@BeforeEach` 里桩了 5 个方法，某个测试方法只用到了其中 2 个，跑完这个测试会报「存在未使用的桩定义」。解决：要么把桩放到各自用到的测试方法里，要么对共享但个别用例不用的桩标 `lenient().when(...)`（谨慎用，少用）。
- **PotentiallyStubbedIssue / Argument mismatch**：调用已桩方法时传的参数与 `when` 里匹配的不一致（比如桩了 `findById(1L)` 实际传了 `2L`），严格模式下会直接报错或返回默认值后报错，比静默返回 `null` 更易排查。

写法规范与核心陷阱：
1. **能 BDDMockito 就别混用 when-then**：`given(x).willReturn(y)` 与 `then(x).should()` 语义清晰，且对 void 方法统一用 `willThrow(...).given(mock).voidMethod(...)`，避免 `when(mock.voidMethod())` 直接报错。
2. **Spy 对象必须优先用 `doReturn().when(spy)` 语法**：因为 `when(spy.getRealData()).thenReturn(...)` 会先真实执行一次 `spy.getRealData()` 方法！如果真实方法里发起了远程 RPC 或抛异常，桩还没设上就炸了。`doReturn(...).when(spy).getRealData()` 不会触发真实方法调用。
3. **Matchers 参数匹配器必须全用或全不用**：`when(mock.get("abc", eq(1))).thenReturn(...)` 中混写裸字符串 `"abc"` 和 `eq(1)` 会抛 `InvalidUseOfMatchersException`。固定值也用 `eq("abc")` 包起来。
4. **Mockito 默认 Mock 方法的返回值规则（RETURNS_DEFAULTS）**：未被桩的方法返回 `null`（对象）、`0`（数字）、`false`（boolean）、**空集合（JDK Mockito 对 `List`/`Set`/`Map` 默认返回空集合而非 null，减少 NPE）**！所以漏写桩时测试收到空集合往往静默走错分支。

```java
@ExtendWith(MockitoExtension.class)
class PaymentServiceTest {
    @Mock
    PaymentGatewayClient gatewayClient; // 外部支付网关客户端

    @Mock
    OrderRepository orderRepository;

    @InjectMocks
    PaymentService paymentService; // Mockito 自动构造器注入上面的 mock

    @Test
    void shouldMarkOrderPaidOnGatewaySuccess() {
        Order order = new Order("O1001", new BigDecimal("200.00"), OrderStatus.WAIT_PAY);
        given(orderRepository.findByOrderNo("O1001")).willReturn(Optional.of(order));

        // 1. 准备桩：返回网关成功响应
        given(gatewayClient.charge(eq("O1001"), any(BigDecimal.class)))
                .willReturn(new GatewayResponse("TX-999", true));

        // 2. 执行被测业务方法
        paymentService.pay("O1001");

        // 3. 用 ArgumentCaptor 捕获传给仓库保存方法的实体参数，验证内部字段被正确修改
        ArgumentCaptor<Order> orderCaptor = ArgumentCaptor.forClass(Order.class);
        verify(orderRepository, times(1)).save(orderCaptor.capture());
        assertThat(orderCaptor.getValue().getStatus()).isEqualTo(OrderStatus.PAID);

        // 4. 验证从未调用退款接口（对负向交互的校验）
        verify(gatewayClient, never()).refund(anyString(), any());
    }

    @Test
    void shouldNotCallGatewayWhenOrderAlreadyPaid() {
        // 状态幂等分支：已支付订单直接返回，绝不重复扣款
        Order paid = new Order("O1002", new BigDecimal("50"), OrderStatus.PAID);
        given(orderRepository.findByOrderNo("O1002")).willReturn(Optional.of(paid));

        assertThrows(IllegalStateException.class, () -> paymentService.pay("O1002"));
        verifyNoInteractions(gatewayClient); // 断言与 gatewayClient 零交互
    }

    // 测试静态方法（例如 System.currentTimeMillis 不便于测试过期时间判断时）——必须用 try-with-resources 限定作用域！
    @Test
    void staticMockScoped() {
        try (MockedStatic<LocalDateTime> mocked = Mockito.mockStatic(LocalDateTime.class)) {
            LocalDateTime fixed = LocalDateTime.of(2026, 12, 30, 10, 0);
            mocked.when(LocalDateTime::now).thenReturn(fixed);
            assertThat(LocalDateTime.now()).isEqualTo(fixed);
        } // 关闭后自动恢复原静态方法行为，避免污染同 JVM 其他测试！
    }

    enum OrderStatus { WAIT_PAY, PAID }
    record GatewayResponse(String txId, boolean success) {}
    static class Order {
        private final String orderNo; private final BigDecimal amount; private OrderStatus status;
        Order(String o, BigDecimal a, OrderStatus s) { orderNo = o; amount = a; status = s; }
        OrderStatus getStatus() { return status; }
    }
    interface PaymentGatewayClient {
        GatewayResponse charge(String orderNo, BigDecimal amount);
        void refund(String orderNo, BigDecimal amount);
    }
    interface OrderRepository {
        Optional<Order> findByOrderNo(String orderNo);
        Order save(Order order);
    }
    static class PaymentService {
        private final PaymentGatewayClient client; private final OrderRepository repo;
        PaymentService(PaymentGatewayClient c, OrderRepository r) { client = c; repo = r; }
        void pay(String orderNo) {
            Order o = repo.findByOrderNo(orderNo).orElseThrow();
            if (o.getStatus() == OrderStatus.PAID) throw new IllegalStateException("重复支付");
            GatewayResponse r = client.charge(orderNo, o.amount);
            if (r.success()) { o.status = OrderStatus.PAID; repo.save(o); }
        }
    }
}
```

### `@MockitoBean` 与 `@MockitoSpyBean`（Spring 容器级 Mock）

Spring Framework 6.2 引入 `@MockitoBean`（替代 Spring Boot 的 `@MockBean`，Boot 4 中 `@MockBean` 已移除）：
- 在 `@SpringBootTest` 或 `@WebMvcTest` 测试类字段上标 `@MockitoBean`：Spring 测试上下文会把容器中该类型 Bean 的定义替换为 Mockito Mock 实例。
- **上下文缓存陷阱**：Spring 的 `TestContext` 按「配置 key（含 `@MockitoBean` 字段签名组合）」缓存 `ApplicationContext`。如果 A 测试类 Mock 了 3 个 Bean、B 测试类 Mock 了另外 2 个 Bean 且组合不同，就会创建两套 Spring 上下文。大型项目几十个测试类各自乱标 `@MockitoBean` 会启动几十次 Spring 上下文，集成测试从 10 秒拖到 10 分钟。优化办法：把公共的 Mock 集中放到一个共享的抽象基类或固定 `@TestConfiguration` 组合中，复用同一个上下文缓存键。

## Spring Boot 测试切片与 Web 测试客户端对比 {#spring-test-slices}

### 常用测试切片（Test Slices）原理

`@SpringBootTest` 加载完整 `ApplicationContext`（所有 Bean、定时任务、消息监听器、数据库连接池全启动）。测试切片（Test Slice）通过 `@TypeExcludeFilters` 限制组件扫描 + 定向导入有限的自动配置类，实现**只加载特定层级的 Bean**。

| 切片注解 | 加载内容 | 不加载的内容 | 典型用途 |
| --- | --- | --- | --- |
| `@WebMvcTest(controllers = XxxController.class)` | 指定 Controller、Spring MVC 基础设施（`HandlerMapping`、参数校验器、`HttpMessageConverter` JSON 序列化器、全局 `@ControllerAdvice`） | Service、Repository、JPA `EntityManager`、数据源 | 测请求参数映射、Bean Validation（`@NotBlank` 400）、状态码、JSON 字段、异常全局处理 |
| `@DataJpaTest` | JPA 自动配置、Hibernate `EntityManager`、Spring Data JPA Repository、`DataSource`（默认替换为嵌入式内存库如 H2！） | Service、Controller、普通 `@Component` | 测 JPQL、原生 SQL、关联映射、N+1、审计字段 |
| `@JdbcTest` | JDBC `JdbcTemplate` + DataSource 自动配置 | JPA / Hibernate | 测 MyBatis 以外纯 JDBC 查询 |
| `@RestClientTest` | 指定 `RestClient` / `RestTemplate` 与 JSON 转换器 | 业务 Bean | 测外部 HTTP 接口客户端请求构造与响应反序列化 |
| `@SpringBootTest` | **全部 Bean 与自动配置** | 默认不开真实 HTTP 端口（`webEnvironment` 默认 `MOCK`，Boot 4 中还需显式加 `@AutoConfigureMockMvc` 才注入 `MockMvc`） | 测跨层业务事务编排、缓存、异步任务集成 |

`@DataJpaTest` 的两个大坑：
1. **默认替换成 H2 内存库**：若 SQL 用了 MySQL 特有的函数（`JSON_EXTRACT`、`ON DUPLICATE KEY UPDATE`、`FOR UPDATE SKIP LOCKED`）或字段类型，在 H2 跑通上线 MySQL 报错。应加 `@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)` 搭配 Testcontainers MySQL，测的就是生产同款数据库（详见下一节）。
2. **`@DataJpaTest` 默认给每个测试方法加 `@Transactional` 并在测完自动回滚**。导致 `LazyInitializationException` 在测试里测不出来（因为测试方法本身就在事务里，Session 一直没关！），同时无法测试真实的跨事务传播行为（`REQUIRES_NEW`）与事务提交后消息发送逻辑。要测真实事务行为，可覆盖 `@Transactional(propagation = Propagation.NOT_SUPPORTED)` 并手动清理数据。

### MockMvc vs WebTestClient vs RestTestClient vs TestRestTemplate

| 维度 | `MockMvc` / `MockMvcTester` | `WebTestClient` | `RestTestClient`（Spring Framework 7 新增） | `TestRestTemplate` |
| --- | --- | --- | --- | --- |
| 底层机制 | 直接调用 Servlet `DispatcherServlet`（通过 MockHttpServletRequest/Response），**不经过真实 Tomcat 网络端口、Socket 和 HTTP 编解码** | 基于 Reactor Netty，既可绑定 WebFlux `ApplicationContext` 走 mock，也可连真实 HTTP 服务器 | 支持 **mock 模式（底层走 MockMvc）** 也支持 **live server 模式（底层走 RestClient 发真实 HTTP）** | 真实 JDK HTTP 请求打向 `@LocalServerPort` 端口 |
| 适用框架 | Spring MVC（Servlet） | Spring WebFlux 首选，也可测 MVC（通过 `@AutoConfigureWebTestClient`） | Spring MVC 与 WebFlux 通用（Boot 4 主推方向之一） | 传统 MVC 集成测试，Boot 4 文档仍可用 |
| 断言风格 | `MockMvc` 原生 `andExpect(status().isOk())`；`MockMvcTester` 提供 AssertJ 风格 `assertThat(mvc.get()...).hasStatusOk()` | `expectStatus().isOk().expectBody(UserDto.class)` 响应式断言 | 与 `WebTestClient` 类似的流式断言 `exchange().expectStatus()...` | 直接返回 `ResponseEntity<T>`，用 JUnit/AssertJ 断言 |
| 是否能测真实网络层 | 否（如测不到 Tomcat 连接器参数、最大请求头限制、真实压缩过滤器外层行为） | 配 `RANDOM_PORT` 时能 | 配 `RANDOM_PORT` + `@AutoConfigureRestTestClient` 时能 | 能 |
| 执行速度 | 极快（毫秒级，无端口监听与网络栈开销） | mock 模式快；真实端口模式慢 | mock 模式快；真实端口模式稍慢 | 较慢（每个用例走真实 TCP 请求） |

注意：MVC 项目里千万不要为了「模拟 HTTP」盲目用 `@SpringBootTest(webEnvironment = RANDOM_PORT)` 跑所有 Controller 测试——端口启动和真实 TCP 序列化成本较高。正确分工：90% 的 Controller 参数与异常用例用 `@WebMvcTest` + `MockMvcTester`；少量验证真实 HTTP 序列化、自定义 Servlet Filter、拦截器跨域头的用例用 `@SpringBootTest(RANDOM_PORT)` + `RestTestClient` / `TestRestTemplate` 跑通。

```java
// Spring Boot 4 推荐写法：@WebMvcTest + MockMvcTester + @MockitoBean
@WebMvcTest(ProductController.class)
class ProductControllerTest {

    @Autowired
    MockMvcTester mvc; // 无需手写 ResultMatcher 链

    @MockitoBean
    ProductQueryService queryService;

    @Test
    void shouldReturn400WhenPageSizeTooLarge() {
        // 测试 @RequestParam @Max(100) 校验失败触发 MethodArgumentTypeMismatchException / HandlerMethodValidationException
        assertThat(mvc.get().uri("/api/products?page=1&size=500"))
                .hasStatus(HttpStatus.BAD_REQUEST);
    }

    @Test
    void shouldSerializeProductJsonFields() throws Exception {
        given(queryService.find(1L)).willReturn(new ProductDto(1L, "机械键盘", new BigDecimal("399.00")));

        assertThat(mvc.get().uri("/api/products/1"))
                .hasStatusOk()
                .bodyJson()
                .extractingPath("$.name").isEqualTo("机械键盘");
    }
}
```

> 校验异常返回 400 还是 500 要注意 Spring Framework 6.1+ / 7 的行为变化：方法参数上的直接约束（`@RequestParam @Max`）在 Spring MVC 中默认抛 `HandlerMethodValidationException`，默认解析结果可能映射为 `400`（若实现 `ErrorResponse`）或通过 `@ControllerAdvice` 自定义处理；若旧项目写了 `@Validated` 在类上走 AOP 方法校验抛 `ConstraintViolationException`，未配全局处理会返回 `500`！测试能第一时间发现这种「参数错误却返回 500」的线上事故。

## Testcontainers 真实环境集成测试 {#testcontainers}

### 为什么 Testcontainers 比 H2 内存库与共享测试环境更可靠

Testcontainers 是 Java 库（`org.testcontainers:junit-jupiter`、`org.testcontainers:mysql`、`org.testcontainers:postgresql`、`org.testcontainers:kafka` 等），测试运行时通过 Docker Engine API 自动拉起一次性隔离的真实中间件容器，测试结束后自动销毁容器与网络（底层依赖 Ryuk 容器做兜底垃圾回收，即使测试 JVM 被强杀也能清理孤儿容器）。

H2 替代 MySQL 的常见翻车点：
- H2 的 MySQL 兼容模式（`MODE=MySQL`）只是语法近似，排序规则（utf8mb4_unicode_ci vs general_ci）、唯一索引 NULL 值处理、外键检查时机、`TINYINT(1)` 映射 boolean、JSON 列操作、窗口函数、死锁与事务隔离行为都与 InnoDB 存在实质差异。
- 共享远程测试 MySQL/Redis/Kafka：测试并发执行互相污染数据，别人一清库你的断言全挂；Testcontainers 每个测试套件独占隔离容器或动态 schema，可重复、可并行。

核心依赖（Spring Boot 3.1+ / Boot 4 提供开箱即用集成）：

```xml
<properties>
    <testcontainers.version>1.20.4</testcontainers.version>
</properties>
<dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-testcontainers</artifactId>
    <scope>test</scope>
</dependency>
<dependency>
    <groupId>org.testcontainers</groupId>
    <artifactId>junit-jupiter</artifactId>
    <version>${testcontainers.version}</version>
    <scope>test</scope>
</dependency>
<dependency>
    <groupId>org.testcontainers</groupId>
    <artifactId>mysql</artifactId>
    <version>${testcontainers.version}</version>
    <scope>test</scope>
</dependency>
<dependency>
    <groupId>org.testcontainers</groupId>
    <artifactId>kafka</artifactId>
    <version>${testcontainers.version}</version>
    <scope>test</scope>
</dependency>
```

### `@ServiceConnection` 自动连接配置

Spring Boot 3.1 起引入 `@ServiceConnection`：容器启动后，Boot 自动识别容器类型（MySQLContainer → 配置 `spring.datasource.url/username/password`；KafkaContainer → 配置 `spring.kafka.bootstrap-servers`；GenericContainer 也可自定义），**不再需要手写 `@DynamicPropertySource` 设置端口 URL**。

```java
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@AutoConfigureRestTestClient // Spring Boot 4：显式开启 RestTestClient
@Testcontainers // 启用 Testcontainers JUnit5/6 生命周期扩展
class OrderIntegrationTest {

    // 若静态容器由 @Container 声明，则容器在同一个测试类所有测试方法间共享，速度最快
    @Container
    @ServiceConnection // Boot 自动把 MySQL 的 URL/账号密码注入 DataSource，无需 @DynamicPropertySource
    static MySQLContainer<?> mysql = new MySQLContainer<>(DockerImageName.parse("mysql:8.4"))
            .withDatabaseName("order_test")
            .withUsername("test")
            .withPassword("test");

    @Autowired
    RestTestClient client;

    @Autowired
    OrderRepository orderRepository;

    @Test
    void shouldPersistOrderWithRealMySql() {
        // 验证真实 InnoDB 写入与查询，包含唯一约束冲突测试
        client.post().uri("/api/orders")
              .contentType(MediaType.APPLICATION_JSON)
              .body(new CreateOrderReq("SKU-1", 2))
              .exchange()
              .expectStatus().isCreated()
              .expectBody().jsonPath("$.orderNo").exists();

        assertThat(orderRepository.count()).isEqualTo(1);
    }
}
```

### Testcontainers 性能调优与数据隔离

- 容器冷启动很慢（MySQL 容器首次拉起约 10~20 秒）。若 20 个集成测试类每个类各自声明 `static @Container`，会串行拉起 20 个 MySQL 容器！解法：**单例容器模式（Singleton Containers）**——写一个公共 `AbstractIntegrationTest` 基类，用 `static {}` 静态块启动一个公共容器（不要加 `@Container` 注解让它每类重启），所有测试类继承它，Spring 上下文缓存键相同从而只启动一次容器和一个 Spring 上下文。
- **测试数据隔离**：容器复用但数据不能互相污染。每个 `@Test` 前用 `JdbcTemplate` 执行 `TRUNCATE` 清理业务表（或按主键序列范围隔离 / 用例结尾事务回滚——跨真实 HTTP 调用的事务回滚无效，因为服务端跑在另一个线程事务里！所以真实 HTTP 测试必须在测试方法里手动清理库表）。
- Ryuk 说明：如果公司内网 CI 禁用了 Docker 特权 socket 挂载或网络受限，可能遇到 `Could not start Ryuk container`，可通过环境变量 `TESTCONTAINERS_RYUK_DISABLED=true` 临时关闭（但需自行保证清理容器）。
- 依赖 Flyway/Liquibase 初始化 schema 时，`@ServiceConnection` 启动容器早于 Flyway Bean 初始化，天然支持迁移脚本自动在真实 MySQL 上执行，顺便验证了 Flyway 迁移脚本本身在空库上的正确性。

## 测试覆盖率、契约测试与测试质量准则 {#test-quality}

### JaCoCo 覆盖率与变异测试

- JaCoCo 通过 Java Agent 在字节码加载时插桩统计行覆盖（Line）、分支覆盖（Branch）和圈复杂度。区分两个误区：
  - 行覆盖率 100% ≠ 分支覆盖 100%（一个 `if (a && b)` 有 4 种真假组合，一行代码就能全跑一遍，但分支组合漏测严重）。
  - 覆盖率只代表「执行过」，不代表「断言正确」。没有任何断言的测试也能贡献覆盖率。
- **PIT (Pitest) 变异测试（Mutation Testing）**：自动把字节码里的 `>` 改成 `<=`、`+` 改成 `-`、删掉 `void` 方法调用生成变异体（Mutant），然后跑测试看测试能否「杀死」这些变异体。如果测试只跑代码不断言结果，变异体就能存活，立刻暴露「假测试」。适合对订单计价、风控规则等核心域模块在 CI 定期抽检。

### 微服务消费者驱动契约测试（Spring Cloud Contract / Pact）

微服务间接口联调痛点：Provider 改了响应字段名，Consumer 到生产调用才反序列化报错。契约测试思路：
- **Spring Cloud Contract**：Consumer 用 Groovy/YAML 编写契约 DSL（描述请求方法和响应 JSON），框架自动生成 Provider 端测试（Provider CI 一跑就知道改动是否破坏契约）并生成 Stub jar 给 Consumer 本地 Mock 服务器使用。
- **Pact**：跨语言支持更好（Java Consumer 写 Pact 测试生成 JSON pact 文件，推送到 Pact Broker，Provider 侧 `@Provider` 验证该 pact）。
- 比契约测试更轻量的替代方案：共享 OpenAPI 规范 + CI 中做 OpenAPI Breaking Change 检查（如 `openapi-diff`）+ Consumer 集成测试用 WireMock / MockServer 模拟下游 HTTP 响应（WireMock 支持 `wiremock-testcontainers` 拉起真实 HTTP 服务验证重试、超时与熔断逻辑，比 Mock Java 类更接近真实网络行为）。
