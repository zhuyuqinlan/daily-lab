# Bean 生命周期

## 学习目标
- 按顺序说出 Bean 生命周期的关键阶段与回调时机
- 对比三种初始化方式：@PostConstruct、InitializingBean、@Bean(initMethod)
- 对比两种销毁方式：@PreDestroy、DisposableBean，并验证容器 close 时才触发
- 实现 BeanPostProcessor 在初始化前后修改或代理 Bean
- 实现 BeanFactoryPostProcessor 在容器级修改 BeanDefinition
- 使用 @DependsOn 控制创建顺序，并用 Aware 接口获取容器基础设施
