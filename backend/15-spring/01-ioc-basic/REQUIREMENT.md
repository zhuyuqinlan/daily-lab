# IoC 基础

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

控制反转（IoC）是 Spring 的基石：对象的创建与依赖装配交给容器管理，开发者只负责声明。理解 IoC 需要理解 BeanDefinition、BeanFactory 与 ApplicationContext 三层概念，以及注解配置（@ComponentScan、@Configuration）如何被容器解析。这是整个 Spring 路线的第一个任务，后续依赖注入、AOP、事务全部建立在此之上。

本任务使用 Spring Framework 6 + AnnotationConfigApplicationContext 纯注解方式（非 Boot），从零搭建容器并完成 Bean 的注册、获取与作用域管理。

## 目标

完成本任务后，你将能够：
- 不借助 Boot，用 @Configuration + AnnotationConfigApplicationContext 启动 Spring 容器
- 使用 @Component/@ComponentScan 与 @Bean 两种方式注册 Bean，并说明各自适用场景
- 按类型（getBean(Class)）与按名称（getBean(String, Class)）获取 Bean，解释 Bean 名称的默认生成规则
- 区分 singleton 与 prototype 作用域，并用实验证明 prototype 每次返回新实例
- 使用 @Scope、@Lazy 控制作用域与初始化时机
- 说明 BeanFactory 与 ApplicationContext 的区别（懒加载 vs 预实例化）

## 功能需求

1. **AppConfig 配置类**
   - @Configuration + @ComponentScan("spring.ioc")，作为容器唯一入口
2. **被扫描的 Bean**
   - `UserRepository`（@Component，含 `String findUser(long id)` 返回 `"user-" + id`）
   - `UserService`（@Component，本任务不注入依赖，仅验证注册）
   - `SystemClock`（@Component + @Lazy，构造器打印 `SystemClock created`）
3. **@Bean 方式注册**
   - 在 AppConfig 中定义 `PasswordEncoder bcryptPasswordEncoder()` 返回 BCryptPasswordEncoder，并指定名称 `"bcrypt"`
   - 定义 `@Bean @Scope("prototype") TaskRunner taskRunner()`，每次获取返回新实例
4. **IocDemo 可运行类**
   - 启动容器，依次验证：getBean 按类型/名称获取、singleton 与 prototype 行为、@Lazy 延迟创建时机、容器内 Bean 总数（`context.getBeanDefinitionNames()`）
5. **作用域验证**
   - 两次 getBean(TaskRunner.class) 为不同实例、两次 getBean(PasswordEncoder.class)（别名 bcrypt）为同一实例，结果打印到控制台

## 输入

- 包扫描路径：`String`，固定 `spring.ioc`
- Bean 名称：`String`，类名首字母小写（如 `userRepository`）或 @Bean 方法名/自定义名
- getBean 的 Class 与 String 参数均为上述已注册 Bean

## 输出

- 控制台按序打印：容器启动 -> `SystemClock created`（首次使用时）-> 各 Bean 的 `toString()` 或 hashCode -> 作用域验证结论行
- prototype 验证行：`taskRunner#1 hash=xxx taskRunner#2 hash=xxx same=false`
- singleton 验证行：`bcrypt#1 hash=xxx bcrypt#2 hash=xxx same=true`
- Bean 定义清单：打印全部 beanDefinitionName 及对应 class

## 约束

1. Java 17+，Spring Framework 6.x（spring-context 依赖），Maven 构建
2. 必须使用 AnnotationConfigApplicationContext 启动，禁止使用 XML 或 Spring Boot
3. JDK 版本与 Spring 6 要求一致（jakarta 命名空间）
4. 禁止在构造器中调用容器 API（ApplicationContextAware 除外，本任务不要求实现）

## 性能要求

无特殊性能要求，重点在于理解容器启动流程；容器启动并完成预实例化应在 3 秒内完成。

## 异常情况

1. getBean 传入未注册的类型：抛出 `NoSuchBeanDefinitionException`，需在 demo 中捕获并打印提示
2. 按名称获取但名称错误：同样抛 NoSuchBeanDefinitionException，验证异常信息中包含候选名称
3. 同一类型注册多个 Bean 且按类型获取：抛出 `NoUniqueBeanDefinitionException`，需演示并用 @Primary 或名称消歧解决
4. @ComponentScan 扫描不存在的包：容器启动报错或空注册，需验证并说明行为

## 验收标准

1. 容器以纯注解方式启动，无 XML 文件
2. userRepository、userService、bcrypt、taskRunner 四个 Bean 均可获取成功
3. prototype 两次获取为不同实例，singleton 两次获取为同一实例，控制台输出验证结论
4. @Lazy 的 SystemClock 在容器启动阶段不打印 created，首次 getBean 时才打印
5. 演示了 NoSuchBeanDefinitionException 与 NoUniqueBeanDefinitionException 的触发与处理
6. `mvn test` 全部通过

## 测试要求

1. 正常场景：四种 Bean 的类型/名称获取
2. 边界场景：prototype 在单例 Bean 中被注入时的行为（每次调用方法获取新实例）
3. 异常场景：未注册类型获取、名称错误、多候选类型歧义
4. 生命周期时序场景：@Lazy 与非 @Lazy Bean 的创建时机差异（用日志顺序断言）
5. 测试直接使用 AnnotationConfigApplicationContext，不依赖 Boot 测试框架

## 交付要求

```
15-spring/01-ioc-basic/
├── pom.xml
├── README.md                     # IoC 概念笔记：BeanFactory vs ApplicationContext、作用域
├── src/main/java/spring/ioc/
│   ├── AppConfig.java
│   ├── UserRepository.java
│   ├── UserService.java
│   ├── SystemClock.java
│   ├── TaskRunner.java
│   ├── PasswordEncoder.java
│   ├── BcryptPasswordEncoder.java
│   └── IocDemo.java
└── src/test/java/spring/ioc/
    ├── BeanScopeTest.java
    └── BeanLookupTest.java
```

## 提示

- @Configuration 类本身也是 Bean，且会被 CGLIB 代理以保证 @Bean 方法调用的单例语义
- @Component 的默认 Bean 名是类名首字母小写；类名前两个字母都大写时规则不同（如 BCryptPasswordEncoder 的默认名），可打印验证
- prototype Bean 注入 singleton Bean 时只在注入时创建一次，运行时多例需要 ObjectProvider 或 lookup 方法
- getBeanDefinitionNames() 配合 toString 输出是观察容器内容最直接的手段
- @Lazy 也可以放在 @ComponentScan 或依赖注入点，作用是推迟该点的初始化
