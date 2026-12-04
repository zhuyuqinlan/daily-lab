# Kafka 基础

## 学习目标
- 在本机启动单节点 Kafka 3.x（KRaft 模式或 ZooKeeper 模式，写明选择）并创建/查看 Topic
- 使用 kafka-console-producer/consumer 与命令行工具验证消息收发
- 编写 Java 生产者，理解 acks、retries 等关键参数的含义
- 编写 Java 消费者，加入消费者组并正确提交位移
- 解释分区数与消费者实例数的关系（一个分区同一时刻只被组内一个消费者消费）
- 观察消费者重平衡（rebalance）过程并说出触发条件
