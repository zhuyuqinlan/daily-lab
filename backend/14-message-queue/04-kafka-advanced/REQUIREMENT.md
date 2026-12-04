# Kafka 进阶

## 学习目标
- 说明 ISR、min.insync.replicas、acks 三者共同构成的消息可靠性模型
- 使用幂等生产者（enable.idempotence）与 Kafka 事务实现跨分区原子写入
- 演示并解释消费者位移提交时机不当导致的丢失或重复消费
- 使用 AdminClient 程序化管理 Topic 与消费者组
- 通过 kill -9 与网络隔离等手段进行失败注入并记录观察结果
- 解释 `retries`、`max.in.flight.requests.per.connection` 与顺序性的关系
