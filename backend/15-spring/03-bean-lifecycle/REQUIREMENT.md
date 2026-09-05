# Bean 生命周期

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

Spring Bean 从定义到销毁经历实例化、属性填充、初始化回调、使用、销毁回调的完整链路，中间穿插 BeanPostProcessor、BeanFactoryPostProcessor、Aware 接口等扩展点。理解生命周期才能回答"初始化逻辑放哪""BeanPostProcessor 如何实现 AOP 代理"等关键问题——AOP 与事务的底层正是 BeanPostProcessor。

本任务用纯注解容器完整观测一个 Bean 的生命周期时序，并实现自定义的容器级与 Bean 级扩展点。

## 目标

完成本任务后，你将能够：
- 按顺序说出 Bean 生命周期的关键阶段与回调时机
- 对比三种初始化方式：@PostConstruct、InitializingBean、@Bean(initMethod)
- 对比两种销毁方式：@PreDestroy、DisposableBean，并验证容器 close 时才触发
- 实现 BeanPostProcessor 在初始化前后修改或代理 Bean
- 实现 BeanFactoryPostProcessor 在容器级修改 BeanDefinition
- 使用 @DependsOn 控制创建顺序，并用 Aware 接口获取容器基础设施

## 功能需求

1. **LifecycleBean 类**
   - 实现 InitializingBean 与 DisposableBean，标注 @PostConstruct 与 @PreDestroy 方法
   - 每个回调向 `LifecycleTracker`（singleton，收集阶段名）追加记录，顺序应含 `construct -> populate -> @PostConstruct -> afterPropertiesSet -> initMethod -> ... -> @PreDestroy -> destroy`
2. **AppConfig 配置**
   - `@Bean(initMethod = "customInit", destroyMethod = "customDestroy") LifecycleBean lifecycleBean()`
   - `@Bean @DependsOn("lifecycleBean") DependentBean dependentBean()`
3. **TrackingBeanPostProcessor 类**
   - 实现 BeanPostProcessor，在 `postProcessBeforeInitialization` 与 `postProcessAfterInitialization` 中向 Tracker 追加记录并原样返回 Bean
4. **DefinitionModifyingBFPP 类**
   - 实现 BeanFactoryPostProcessor，将 `taskRunner` 的 BeanDefinition 强制改为 lazy-init，并打印修改日志
5. **AwareDemo 类**
   - 实现 BeanNameAware、ApplicationContextAware，记录获得的 Bean 名与容器引用
6. **LifecycleDemo 可运行类**
   - 启动容器，打印 Tracker 中 lifecycleBean 的完整阶段序列；关闭容器后打印销毁阶段序列；验证 DependentBean 晚于 lifecycleBean 创建

## 输入

- 无外部输入参数；LifecycleBean 构造时接收 `String name`（值 `lifecycle-1`）
- Tracker 使用线程安全的 CopyOnWriteArrayList<String> 记录阶段名

## 输出

- 生命周期序列（初始化）：`constructor -> populate(可观测点: postProcessBeforeInitialization) -> @PostConstruct -> afterPropertiesSet -> customInit -> postProcessAfterInitialization -> ready`
- 销毁序列：`@PreDestroy -> destroy() -> customDestroy`（顺序按声明逆序，以实测为准并在 README 记录）
- BFPP 日志：`[BFPP] set lazy-init=true for taskRunner`
- Aware 日志：`[Aware] beanName=lifecycleBean, context=AnnotationConfigApplicationContext`
- close 后再次 getBean 抛 IllegalStateException

## 约束

1. Java 17+，Spring Framework 6.x，AnnotationConfigApplicationContext 启动，禁止 XML 与 Boot
2. BeanPostProcessor 自身必须注册为静态 @Bean（避免过早初始化问题），并在注释说明原因
3. 阶段记录必须真实来自回调执行，不允许手工编排输出
4. 容器关闭使用 `context.registerShutdownHook()` 与显式 `context.close()` 各演示一次

## 性能要求

无特殊性能要求，重点在于理解回调时序；完整 demo 运行（含启动与关闭）在 5 秒内完成。

## 异常情况

1. initMethod 方法名拼写错误：容器启动抛出 BeanCreationException（找不到方法），需验证
2. @PostConstruct 方法抛异常：Bean 创建失败，容器启动中断，需演示并说明"初始化失败即快速失败"
3. BeanPostProcessor 返回 null：后续阶段抛出异常，需在测试中验证不允许返回 null
4. prototype Bean 的销毁回调：容器不管理其销毁，@PreDestroy 不会被调用，需实验验证并记录
5. @DependsOn 引用不存在的 Bean：启动抛 NoSuchBeanDefinitionException

## 验收标准

1. LifecycleBean 的初始化阶段序列完整且顺序正确（9 个观测点全部记录）
2. 容器 close 后销毁序列按实测顺序记录，且两种销毁回调（接口与自定义方法）均触发
3. BFPP 成功将 taskRunner 改为 lazy-init（启动时该 Bean 不被预实例化）
4. AwareDemo 拿到的 beanName 与 context 均非 null
5. DependentBean 的构造日志晚于 lifecycleBean 的 customInit 日志
6. prototype Bean 不触发销毁回调的实验有明确结论
7. `mvn test` 全部通过

## 测试要求

1. 正常场景：完整初始化序列断言、销毁序列断言
2. 边界场景：同一 Bean 同时存在三种初始化回调、两种销毁回调
3. 异常场景：initMethod 缺失、@PostConstruct 抛异常、BPP 返回 null
4. 作用域场景：singleton 与 prototype 的销毁差异
5. 容器场景：registerShutdownHook 在 JVM 退出时触发（可用子进程或文档说明）
6. 每个断言基于 LifecycleTracker 的记录列表，而非控制台肉眼观察

## 交付要求

```
15-spring/03-bean-lifecycle/
├── pom.xml
├── README.md                     # 生命周期时序图（文字版）+ 实测回调顺序记录
├── src/main/java/spring/lifecycle/
│   ├── AppConfig.java
│   ├── LifecycleBean.java
│   ├── DependentBean.java
│   ├── LifecycleTracker.java
│   ├── TrackingBeanPostProcessor.java
│   ├── DefinitionModifyingBFPP.java
│   ├── AwareDemo.java
│   └── LifecycleDemo.java
└── src/test/java/spring/lifecycle/
    ├── InitSequenceTest.java
    ├── DestroySequenceTest.java
    └── ExtPointTest.java
```

## 提示

- 记忆顺序的关键句：先 BPP-before，再 @PostConstruct，再接口，再 initMethod，最后 BPP-after——BPP-after 之后拿到的才是"最终 Bean"（AOP 代理在这里产生）
- BeanPostProcessor 要注册为 static @Bean，否则它自己会被后续 BPP 处理导致时序混乱
- @PostConstruct 属于 JSR-250，由 CommonAnnotationBeanPostProcessor 处理，与 InitializingBean 的执行者是不同的 BPP
- prototype 只负责创建不负责销毁，容器 close 与它无关——这也是 prototype 需要自定义清理机制的原因
- BeanFactoryPostProcessor 作用于 BeanDefinition（还没实例化），BeanPostProcessor 作用于 Bean 实例，两者层次不同
