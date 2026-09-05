# Kafka 基础

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

Kafka 是目前最主流的分布式日志型消息系统，以高吞吐、可水平扩展、消息持久化著称，广泛用于日志采集、流式计算与事件驱动架构。它与传统 MQ 最大的差异在于：消息按 Topic 分区存储、由消费者组（Consumer Group）协调消费、消费位移（offset）由消费者自行提交管理。

本任务搭建单机 Kafka 3.x 环境，完成生产者与消费者的基本开发，理解分区、消费者组与位移提交三大核心机制。

## 目标

完成本任务后，你将能够：
- 在本机启动单节点 Kafka 3.x（KRaft 模式或 ZooKeeper 模式，写明选择）并创建/查看 Topic
- 使用 kafka-console-producer/consumer 与命令行工具验证消息收发
- 编写 Java 生产者，理解 acks、retries 等关键参数的含义
- 编写 Java 消费者，加入消费者组并正确提交位移
- 解释分区数与消费者实例数的关系（一个分区同一时刻只被组内一个消费者消费）
- 观察消费者重平衡（rebalance）过程并说出触发条件

## 功能需求

1. **KafkaEnvironment（Shell 脚本或文档化步骤）**
   - 启动 broker：Kafka 3.x，KRaft 模式，`controller.quorum.voters` 单节点配置
   - 创建 Topic `order-events`：3 分区、2 副本，创建命令写入 README
2. **OrderEventProducer 类**
   - `void send(String key, String value)`：key 非空时按 key 哈希选分区，key 为 null 时轮询/粘性分区
   - `void sendAsync(String key, String value)`：异步发送，回调打印 `partition` 与 `offset`
   - 生产者配置：`acks=all`、`retries=3`、`enable.idempotence=true`
3. **OrderEventConsumer 类**
   - 构造时传入 `groupId`，`subscribe(List<String> topics)` 订阅
   - `void pollForever()`：循环 poll，打印 `topic-partition-offset` 与消息值
   - 提供 `enable.auto.commit=false` 与手动 `commitSync()` 两种位移提交模式（构造参数切换）
4. **MultiConsumerDemo 可运行类**
   - 同一 `groupId` 启动 2 个消费者实例消费 3 分区 Topic，打印各实例分配到的分区
5. **验证命令**
   - `kafka-topics.sh --describe --topic order-events`、`kafka-consumer-groups.sh --describe --group demo-group` 需在 README 中给出并说明输出含义

## 输入

- 消息 key：`String`，可为 null，非 null 时长度 1 到 128
- 消息 value：`String`，UTF-8，长度 1 到 100000，JSON 格式示例 `{"orderId":"O1001","amount":99.5}`
- 消费者组：`String groupId`，仅字母数字与中划线
- poll 超时：`Duration`，默认 1 秒

## 输出

- send 同步：返回 `RecordMetadata`（含 partition、offset），打印 `sent to order-events-2 offset=15`
- poll：每条消息打印 `[poll] group=demo-group tp=order-events-0 offset=7 value={...}`
- 重平衡发生时打印 `ConsumerRebalanceListener` 的 `onPartitionsRevoked` 与 `onPartitionsAssigned` 回调日志
- 停止其中一个消费者后，其原本负责的分区被重新分配给存活实例

## 约束

1. Java 17+，Kafka 3.x（clients 与 broker 版本一致），Maven 构建
2. 序列化使用 StringSerializer/StringDeserializer，禁止使用默认的 Java 序列化
3. 禁止直接操作 ZooKeeper（若选 KRaft 模式则无 ZooKeeper）；所有 Kafka 操作通过命令行脚本或 Java API
4. README 必须包含完整的启动、建 Topic、验证命令清单

## 性能要求

单生产者以 `linger.ms=10`、`batch.size=16384` 配置连续发送 10000 条 1KB 消息，总耗时不超过 30 秒；消费者端到端延迟（发送到 poll 到达）不超过 2 秒。重点在于理解概念，不追求极限吞吐。

## 异常情况

1. broker 未启动时 send：异步回调收到 `TimeoutException` 或 `RetriableException`，需打印并计入失败数，程序不崩溃
2. 消息 value 超过 `max.request.size`（默认 1MB）时抛出 `RecordTooLargeException`，测试中验证
3. 反序列化失败：消费者配置 `default.deserialization.exception.handler` 行为需说明（默认跳过还是终止）
4. 位移越界（auto.offset.reset 场景）：新建组消费历史 Topic 时验证 `earliest`/`latest` 两种策略的差异

## 验收标准

1. Topic `order-events` 创建成功，describe 输出 3 分区 2 副本
2. 相同 key 的消息始终落在同一分区（发送 10 条相同 key，分区号一致）
3. 单消费者加入组后分配到全部 3 个分区；2 个消费者时各分配到至少 1 个分区
4. 手动提交模式下，消费者处理完成后重启，不重复消费已提交区间的消息
5. `kafka-consumer-groups.sh --describe` 能看到当前 offset 与 LAG，且 LAG 随消费推进减小
6. 一消费者退出触发重平衡，存活日志中出现 revoked/assigned 回调输出

## 测试要求

1. 正常场景：单分区/多分区收发、按 key 路由、消费者组负载均衡
2. 边界场景：key 为 null、value 为 1KB 与 100KB、新建组首次消费
3. 异常场景：broker 宕机时发送、超大消息、错误 groupId 格式
4. 并发场景：两个消费者同时加入组的重平衡过程
5. 使用 Testcontainers Kafka 或本地 broker 二选一，写明并在 CI 中可运行

## 交付要求

```
14-message-queue/03-kafka-basic/
├── pom.xml
├── README.md                     # KRaft 启动步骤、建 Topic 命令、验证命令清单
├── scripts/
│   ├── start-kafka.sh
│   └── create-topics.sh
├── src/main/java/kafka/basic/
│   ├── OrderEventProducer.java
│   ├── OrderEventConsumer.java
│   └── MultiConsumerDemo.java
└── src/test/java/kafka/basic/
    ├── ProducerRoutingTest.java
    └── ConsumerGroupTest.java
```

## 提示

- KRaft 模式无需 ZooKeeper，3.x 中用 `kafka-storage.sh format` 初始化存储目录即可
- key 的分区由 `murmur2(key) % 分区数` 决定，这保证同 key 有序
- 手动提交位移时，思考"先处理后提交"与"先提交后处理"分别会导致什么故障
- `auto.offset.reset` 只在"该组该分区没有任何已提交位移"或"位移过期"时生效
- 用 `--describe` 观察 LAG 是排查消费积压的第一手段
