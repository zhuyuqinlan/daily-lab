# Kafka 进阶

## 难度: ★★★★☆ | 预计时间: 4-6小时

## 背景

在掌握 Kafka 基本收发后，生产环境还需面对三类问题：如何保证消息不丢（可靠性配置）、如何保证分区内有界数据有序（顺序保障）、如何让消费者精确一次（exactly-once）处理。这涉及 ISR 副本机制、幂等生产者、事务、位移管理器（如手动 commit 与消费-提交时序）等深层机制。

本任务在 03-kafka-basic 基础上深入这些机制，并通过失败注入实验验证每种保证的真实边界，这是理解 Kafka 生产级用法的必经之路。

## 目标

完成本任务后，你将能够：
- 说明 ISR、min.insync.replicas、acks 三者共同构成的消息可靠性模型
- 使用幂等生产者（enable.idempotence）与 Kafka 事务实现跨分区原子写入
- 演示并解释消费者位移提交时机不当导致的丢失或重复消费
- 使用 AdminClient 程序化管理 Topic 与消费者组
- 通过 kill -9 与网络隔离等手段进行失败注入并记录观察结果
- 解释 `retries`、`max.in.flight.requests.per.connection` 与顺序性的关系

## 功能需求

1. **ReliableProducer 类**
   - 配置 `acks=all`、`retries=Integer.MAX_VALUE`、`enable.idempotence=true`、`max.in.flight.requests.per.connection=5`
   - `void sendTransactionally(Map<Integer, List<String>> partitionMessages)`：开启事务，向多个分区批量写入后提交；`abort` 参数为 true 时调用 `abortTransaction()`
   - 提供方法切换到"危险配置"（acks=1、幂等关闭）用于对比实验
2. **ExactlyOnceConsumer 类**
   - 使用 `isolation.level=read_committed` 消费事务消息
   - `void consumeWithManualCommit()`：poll 后处理业务再 `commitSync`，并提供"先 commit 后处理"的错误模式做对比
3. **KafkaAdminService 类**
   - `void createTopic(String name, int partitions, short replicas)`：已存在时抛出自定义 `TopicExistsException`
   - `Map<String, Long> lagOf(String groupId)`：返回各分区的 LAG
   - `void describeIsr(String topic)`：打印各分区 ISR 列表
4. **FailureInjectionDemo 可运行类（失败注入实验）**
   - 实验 A：发送过程中 kill broker（单副本），观察 acks=all 与 acks=1 的丢失差异
   - 实验 B：消费后未提交位移时杀掉消费者，重启后观察重复消费
   - 实验 C：事务 abort 后，read_committed 与 read_uncommitted 消费者的可见性差异
   - 每个实验输出结构化结论日志 `EXPERIMENT[A|B|C] result=...`

## 输入

- 实验消息：`String value`，UTF-8，长度 1 到 100000
- Topic：复用 03 任务的 `order-events`（3 分区 2 副本），另建 `tx-demo`（3 分区 1 副本）用于事务实验
- 事务超时：`transaction.timeout.ms`，默认 60000
- AdminClient 操作超时：30 秒

## 输出

- ReliableProducer：事务提交成功打印 `tx committed, count=N`；abort 打印 `tx aborted, count=N`
- lagOf：返回 `{"order-events-0": 12, "order-events-1": 0, "order-events-2": 3}` 形式的 Map
- 实验 A 输出：两种配置下各发送 1000 条后的实际落盘条数（用 read_uncommitted 消费者统计）
- 实验 B 输出：重启后第一条消息的 offset 与上次处理到的 offset 的差值（重复条数）
- 实验 C 输出：read_committed 消费者收到的条数（应为 0）与 read_uncommitted 收到的条数（应为 N）

## 约束

1. Java 17+，Kafka 3.x，Maven 构建
2. 必须实现失败注入实验并给出可复现步骤（脚本或文档），不允许只写结论不写过程
3. 事务要求 broker 配置 `transaction.state.log.replication.factor=1`（单机环境）
4. 禁止使用 Spring Kafka；直接使用 kafka-clients 原生 API

## 性能要求

幂等生产者单线程发送 10000 条 1KB 消息耗时不超过 30 秒；事务批量写入 1000 条/事务，10 个事务总耗时不超过 60 秒。重点在机制验证而非极限性能。

## 异常情况

1. 事务中某分区 leader 不可用：send 回调收到 `NotLeaderOrFollowerException`，事务最终 abort，需验证消费者不可见这批数据
2. `commitSync` 失败（重平衡中被回收分区）：抛出 `CommitFailedException`，需演示捕获后重新 poll 的正确处理
3. `transactional.id` 相同的两个生产者实例同时初始化：后者触发前者的 fencing（隔离），验证旧实例 send 抛出 `ProducerFencedException`
4. AdminClient 建 Topic 时 broker 不可达：抛出 `TimeoutException`，打印重试提示

## 验收标准

1. 实验 A 结论明确：acks=all + min.insync.replicas=1 下 kill broker 后丢失 0 条（或给出明确丢失数与原因）；acks=1 下可复现丢失
2. 实验 B 复现重复消费：重启后重复条数等于未提交区间的消息数
3. 实验 C 中 read_committed 消费者对 abort 事务消息完全不可见
4. lagOf 返回值与 `kafka-consumer-groups.sh --describe` 的 LAG 列一致
5. ProducerFencedException 场景复现成功且日志完整
6. 所有失败注入步骤可由 README 中的命令逐步复现
7. `mvn test` 全部通过

## 测试要求

1. 正常场景：事务提交后 read_committed 消费、幂等重试不产生重复
2. 异常场景：abort 事务、kill broker、CommitFailedException
3. 一致性场景：危险配置与可靠配置的消息丢失对比统计
4. 并发场景：两个相同 transactional.id 的生产者隔离
5. 测试中 broker 可用 Testcontainers，实验类允许要求手动执行并记录输出

## 交付要求

```
14-message-queue/04-kafka-advanced/
├── pom.xml
├── README.md                     # 三个失败注入实验的完整复现步骤与观察结果表
├── scripts/
│   ├── kill-broker.sh
│   └── run-experiments.sh
├── src/main/java/kafka/advanced/
│   ├── ReliableProducer.java
│   ├── ExactlyOnceConsumer.java
│   ├── KafkaAdminService.java
│   └── FailureInjectionDemo.java
└── src/test/java/kafka/advanced/
    ├── TransactionTest.java
    ├── IdempotenceTest.java
    └── AdminServiceTest.java
```

## 提示

- "acks=all"只有配合 min.insync.replicas>=2 且副本数>1 才真正提高可靠性，单副本下它退化为 acks=1
- 幂等生产者保证单分区会话内不重不丢，跨分区原子性必须用事务
- max.in.flight>1 且幂等关闭时，重试可能乱序；幂等开启时 broker 会拒绝乱序批次
- 消费语义由"消费-处理-提交"的顺序决定：先处理则可能重复，先提交则可能丢失，事务可将消费位移提交纳入同一事务
- 实验 A 建议先用 `--describe` 确认 ISR 状态，再 kill 进程
