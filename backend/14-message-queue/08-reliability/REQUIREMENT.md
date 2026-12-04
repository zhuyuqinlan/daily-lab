# 可靠性

## 学习目标
- 配置 RabbitMQ 发布确认（Publisher Confirm）与 Returns 机制，保证消息到达 broker
- 说明交换机持久化、队列持久化、消息持久化三者缺一不可的原因并逐一验证
- 实现消费端手动确认，对比自动确认在消费者宕机时的消息丢失风险
- 设计并实现消费幂等（基于唯一 messageId + 存储/Redis 去重）
- 通过 kill broker、kill 消费者等失败注入实验，用数据量化每种配置组合下的丢失率
