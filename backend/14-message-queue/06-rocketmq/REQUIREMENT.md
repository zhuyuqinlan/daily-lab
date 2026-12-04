# RocketMQ

## 学习目标
- 启动 NameServer 与单 Master Broker，并使用 mqadmin 创建和查看 Topic
- 使用 Java 客户端完成同步、异步、单向（oneway）三种发送方式并说明适用场景
- 使用 DefaultMQPushConsumer 加入消费者组并处理消费重试
- 演示事务消息的两阶段提交流程（半消息 + 本地事务 + 回查）
- 通过 mqadmin 或消费组查询观察消费位点与重试队列
