# 事件机制

## 学习目标
- 定义自定义 ApplicationEvent 并用 ApplicationEventPublisher 发布
- 使用 @EventListener 接收事件，支持按事件类型与返回值转发两种方式
- 用 @Order 控制多个同步监听器的执行顺序
- 用 @Async 将监听器转为异步执行（含自定义 Executor 与异常处理）
- 使用 @TransactionalEventListener 区分 BEFORE_COMMIT/AFTER_COMMIT/AFTER_ROLLBACK 三种事务阶段
- 用 @TransactionalEventListener(phase=...) 与条件监听（condition 属性）构建"订单事件流水线"
