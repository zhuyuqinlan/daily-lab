# 延迟消息

## 学习目标
- 使用 RocketMQ 5.x 任意定时消息（setDeliverTimeMs）与 4.x 固定级别消息两种方式发送延迟消息
- 使用 RabbitMQ TTL + DLX 实现延迟队列，并复现"队头阻塞"问题
- 使用 RabbitMQ 延迟插件（rabbitmq_delayed_message_exchange）实现任意延迟并说明其与 TTL+DLX 的差异
- 用 Kafka 实现基于"延迟分级 Topic + 定时转投"的简易延迟服务
- 说明延迟消息与消费重试退避的关系，并能设计订单超时取消的完整流程
