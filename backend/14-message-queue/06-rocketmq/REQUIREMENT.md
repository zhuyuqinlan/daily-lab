# RocketMQ

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

RocketMQ 是阿里开源的分布式消息中间件，采用 NameServer + Broker 的主从架构，原生支持顺序消息、延迟消息、事务消息与消息轨迹，在国内电商场景使用广泛。它融合了 Kafka 的高吞吐与 RabbitMQ 的功能丰富度，其中事务消息是其他 MQ 少有的原生能力。

本任务部署单机 RocketMQ 5.x（或 4.9+，写明），完成基本收发、消费者组与重试机制实践，并体验事务消息流程。

## 目标

完成本任务后，你将能够：
- 启动 NameServer 与单 Master Broker，并使用 mqadmin 创建和查看 Topic
- 使用 Java 客户端完成同步、异步、单向（oneway）三种发送方式并说明适用场景
- 使用 DefaultMQPushConsumer 加入消费者组并处理消费重试
- 演示事务消息的两阶段提交流程（半消息 + 本地事务 + 回查）
- 通过 mqadmin 或消费组查询观察消费位点与重试队列

## 功能需求

1. **RocketEnvironment（脚本或文档化步骤）**
   - 启动 NameServer（9876 端口）与 Broker（10911），`broker.conf` 中 `autoCreateTopicEnable=false`
   - 用 mqadmin 创建 Topic `order-topic`：4 个写队列、4 个读队列，命令写入 README
2. **OrderProducer 类**
   - `SendResult sendSync(String topic, String tag, String body)`：同步发送，打印 `msgId`、`queueId`、`offset`
   - `void sendAsync(String topic, String tag, String body, SendCallback callback)`：异步发送
   - `void sendOneway(String topic, String tag, String body)`：单向发送，不等待结果
   - `void sendHalf(String topic, String body, LocalTransactionExecuter executor)`：发送半消息并执行本地事务
3. **OrderConsumer 类**
   - 使用 DefaultMQPushConsumer，`ConsumeConcurrentlyStatus` 返回 RECONSUME_LATER 模拟消费失败
   - 实现 `MessageListenerConcurrently`，打印 `queueId`、`reconsumeTimes`
4. **TransactionDemo 可运行类**
   - 生产者注册 `TransactionMQProducer`，本地事务成功时返回 COMMIT_MESSAGE、失败返回 ROLLBACK_MESSAGE，实现 `checkLocalTransaction` 回查方法
5. **验证命令**
   - `mqadmin topicRoute -t order-topic`、`mqadmin consumerProgress -g demo-group` 输出含义写入 README

## 输入

- Topic 名：`String`，长度 1 到 127
- tag：`String`，如 `pay`、`cancel`，可为空
- 消息体：`String`，UTF-8，长度 1 到 100000
- 消费者组：`String`，如 `demo-group`
- 本地事务结果：布尔值（TransactionDemo 中由参数控制 COMMIT 或 ROLLBACK）

## 输出

- sendSync：返回 SendResult，含 `msgId`（32 位）与 `queueOffset`
- 消费失败消息：`reconsumeTimes` 递增打印，默认重试 16 次后进入死信 Topic `%DLQ%demo-group`
- 事务消息：COMMIT 后消费者可见；ROLLBACK 后消费者不可见且半消息被删除
- 消费进度：consumerProgress 输出各队列的 BrokerOffset、ConsumerOffset、Diff

## 约束

1. Java 17+，RocketMQ 5.x（客户端 rocketmq-client，或 4.9+ 需写明版本）
2. 禁止使用 Spring RocketMQ 封装；直接使用原生客户端 API
3. 消费失败重试与死信验证必须实际运行观察，不允许只引用文档结论
4. README 必须包含 NameServer/Broker 启动、建 Topic、验证的完整命令清单

## 性能要求

单生产者同步发送 2000 条 1KB 消息耗时不超过 30 秒（同步 RTT 为主）；异步发送 5000 条不超过 30 秒。重点在于理解架构与事务消息流程。

## 异常情况

1. NameServer 不可达：send 抛出 `RemotingConnectException` 或超时，demo 捕获并打印启动提示
2. Topic 不存在且 autoCreateTopicEnable=false：抛出 `MQClientException`（No route info of this topic），需验证并说明与自动建 Topic 的差异
3. 消费者处理抛出异常：等价于返回 RECONSUME_LATER，消息进入重试队列 `%RETRY%demo-group`，验证 reconsumeTimes 递增
4. 回查时本地事务状态未知：checkLocalTransaction 返回 UNKNOW，broker 按间隔继续回查（默认 60 秒一次，最多 15 次）
5. 消息体超长（默认 4MB）：抛出 `MQClientException`，测试中验证

## 验收标准

1. NameServer 与 Broker 启动成功，`mqadmin clusterList` 可见 broker 节点
2. Topic `order-topic` 创建成功，topicRoute 显示 4 读 4 写队列
3. 三种发送方式（同步/异步/oneway）均运行成功，异步回调打印 msgId
4. 消费失败的消息 reconsumeTimes 递增，最终（或观察前 3 次重试）进入 `%RETRY%demo-group`
5. 事务消息 COMMIT 后消费者收到，ROLLBACK 后收不到
6. 回查机制被触发：本地状态未落库时 broker 至少发起一次 checkLocalTransaction
7. `mvn test` 全部通过

## 测试要求

1. 正常场景：同步/异步发送与消费、tag 过滤（`tag1 || tag2` 表达式）
2. 边界场景：空 tag、消息体 1KB 与 100KB、全新消费者组首次消费
3. 异常场景：NameServer 不可达、Topic 不存在、消费端抛异常触发重试
4. 事务场景：COMMIT/ROLLBACK/UNKNOW 回查三种结果
5. 测试环境可用 Testcontainers（rocketmq 镜像）或本地部署，写明方案

## 交付要求

```
14-message-queue/06-rocketmq/
├── pom.xml
├── README.md                     # NameServer/Broker 启动、mqadmin 命令、验证清单
├── scripts/
│   ├── start-rocketmq.sh
│   └── create-topic.sh
├── src/main/java/rocketmq/basic/
│   ├── OrderProducer.java
│   ├── OrderConsumer.java
│   └── TransactionDemo.java
└── src/test/java/rocketmq/basic/
    ├── ProducerTest.java
    ├── RetryAndDlqTest.java
    └── TransactionTest.java
```

## 提示

- NameServer 是无状态的注册中心，Broker 每 30 秒向其上报心跳，理解这一点再看 clusterList 输出
- 半消息对消费者不可见，只有 COMMIT 后才进入真实队列；回查是应对"生产者宕机"的兜底
- PushConsumer 本质也是长轮询拉取，重试队列 `%RETRY%组名` 只在集群消费模式下生效
- 同一消费组的消费模式（集群/广播）决定了重试与位点存储行为
- 死信 Topic 名固定为 `%DLQ%消费者组名`，可用 mqadmin 直接查看
