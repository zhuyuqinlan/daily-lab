# IoC 基础

## 学习目标
- 不借助 Boot，用 @Configuration + AnnotationConfigApplicationContext 启动 Spring 容器
- 使用 @Component/@ComponentScan 与 @Bean 两种方式注册 Bean，并说明各自适用场景
- 按类型（getBean(Class)）与按名称（getBean(String, Class)）获取 Bean，解释 Bean 名称的默认生成规则
- 区分 singleton 与 prototype 作用域，并用实验证明 prototype 每次返回新实例
- 使用 @Scope、@Lazy 控制作用域与初始化时机
- 说明 BeanFactory 与 ApplicationContext 的区别（懒加载 vs 预实例化）
