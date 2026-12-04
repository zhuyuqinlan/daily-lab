# 依赖注入

## 学习目标
- 使用构造器、Setter、字段三种方式完成注入，并说明三者在可测试性与不可变性上的差异
- 处理多候选 Bean：@Primary、@Qualifier、按名称匹配三种消歧手段
- 注入同类型集合：List<PaymentChannel> 与 Map<String, PaymentChannel>，理解注入顺序（@Order）
- 使用 ObjectProvider 处理可选依赖与延迟解析
- 解释循环依赖的三种情况及 Spring 6 对构造器循环依赖的处理行为
- 用 @Value 注入配置属性并理解占位符解析流程
