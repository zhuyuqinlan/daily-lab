# 顺序性

## 难度: ★★★★☆ | 预计时间: 4-6小时

## 背景

当同一业务实体的多条消息（如同一订单的创建、支付、发货）被并发生产和消费时，乱序会破坏业务状态机。全局有序代价极高，工程实践几乎都采用"局部有序"：Kafka 按 key 路由到同一分区，RocketMQ 用 MessageQueueSelector，RabbitMQ 单队列单消费者。同时，消费端多线程、重试重投都可能再次打破顺序，这些坑必须在实验中亲手踩一遍。

本任务以 Kafka 3.x 与 RocketMQ 为载体，实现局部有序的生产与消费，并用失败注入验证"重试破坏顺序"等典型问题。

## 目标

完成本任务后，你将能够：
- 说明全局有序与局部有序的代价差异，以及为什么生产环境选择局部有序
- 使用 Kafka 相同 key 路由保证同实体消息进入同一分区，并在消费端按分区内顺序处理
- 使用 RocketMQ 的 MessageQueueSelector 实现顺序消息，并用 MessageListenerOrderly 顺序消费
- 复现消费端多线程导致的乱序问题并给出修复方案
- 复现"消费失败重试导致顺序破坏"的问题，说明 max.in.flight 与幂等的关系
- 解释生产端重试、分区扩容、消费者重平衡三类事件对顺序性的影响

## 功能需求

1. **OrderEventStreamProducer（Kafka）类**
   - `void sendOrderEvent(String orderId, String action, int seq)`：以 orderId 为 key 发送事件，value 为 JSON `{"orderId":"O1","action":"PAY","seq":3}`
   - `void sendUnkeyed(String orderId, String action, int seq)`：key 为 null 的对照方法
2. **PartitionOrderedConsumer（Kafka）类**
   - 单线程 poll 消费，按到达顺序处理，打印 `partition-offset-seq`
   - 提供 `ConcurrentOrderedConsumer` 对照类：poll 后将消息放入线程池乱序处理，用于复现乱序
3. **OrderlyProducer（RocketMQ）类**
   - `void sendOrderly(String orderId, String action, int seq)`：使用 `MessageQueueSelector` 按 `orderId.hashCode() % queues.size()` 选择队列
4. **OrderlyConsumer（RocketMQ）类**
   - 使用 `MessageListenerOrderly` 顺序消费同一 orderId 的事件，打印到达顺序
   - 顺带演示 `SUSPEND_CURRENT_QUEUE_A_MOMENT`（消费失败本地重试而非跳到下一条）
5. **OrderingExperiment 可运行类（失败注入实验）**
   - 实验 A：Kafka 无 key 发送 100 条（10 个订单 x 10 个事件），消费端统计乱序订单数
   - 实验 B：Kafka 有 key + 消费端线程池，同样统计乱序订单数
   - 实验 C：Kafka 有 key + max.in.flight=5 且幂等关闭，人为制造重试（将某一批次 ack 延迟/失败一次）观察分区内乱序；再开启幂等验证 broker 拒绝乱序批次
   - 实验 D：RocketMQ 顺序消费中模拟某条消息处理失败，验证同队列后续消息被阻塞等待（SUSPEND）而非跳过
   - 输出格式：`EXPERIMENT[X] config=... outOfOrderOrders=N/10`

## 输入

- 订单号：`String orderId`，格式 `O` + 1 到 6 位数字，共 10 个测试订单
- 事件动作：`String action`，枚举值 CREATE / PAY / SHIP / DONE
- 序号：`int seq`，0 到 9，同一订单内严格递增
- Topic：Kafka `order-stream`（3 分区 1 副本）、RocketMQ `order-orderly-topic`（8 写 8 读队列）

## 输出

- 生产端：sendSync 返回 SendResult/RecordMetadata，打印 partition/queueId
- 消费端：每条消息打印 `[consume] orderId=O1 seq=3 offset=17`
- 乱序判定：同一订单内 seq 非递增则计入乱序，最终打印各订单的乱序标志
- 实验 D：失败消息重试期间打印 `suspended queue=x retry=y`，重试成功后恢复顺序

## 约束

1. Java 17+，Kafka 3.x 与 RocketMQ 5.x（或 4.9+，写明），Maven 构建
2. Kafka 消费端手动提交位移；禁止使用框架封装（Spring Kafka / Spring RocketMQ）
3. 四个实验必须真实运行并输出乱序统计，禁止仅引用文档结论
4. 消费端处理逻辑需包含"状态机校验"：收到 seq 与期望值不符即记为乱序

## 性能要求

有 key 生产 1000 条消息耗时不被分区路由显著拖慢（与无 key 对照差距在 3 倍以内）；RocketMQ 顺序消费 8 队列下单组吞吐不低于 200 条/秒。重点在于理解有序性与并发度的权衡。

## 异常情况

1. 消费失败（实验 D）：顺序消费者本地重试，默认间隔 1 秒，最多重试 Integer.MAX_VALUE 次，需说明无限阻塞的运维风险与死信兜底方案
2. 生产端重试导致重复：开启幂等后同 key 重复事件在 broker 端去重，消费端仍需按 seq 去重兜底
3. 分区数扩容：同 key 消息可能被路由到新分区，需在文档说明扩容对"跨分区有序"承诺的破坏
4. 消费者重平衡：被回收分区的已 poll 未提交消息会重投，实验 B 中需体现为重复处理
5. RocketMQ MessageListenerOrderly 中抛出异常：等价于 SUSPEND 重试，不得抛出后继续消费下一条

## 验收标准

1. 实验 A 乱序订单数显著大于 0（无 key 无法保证局部有序）
2. 实验 B 乱序订单数同样大于 0（消费端多线程破坏顺序），并给出单线程修复后的对比结果（乱序 0）
3. 实验 C 中幂等关闭时可复现乱序，幂等开启时 broker 拒绝乱序批次（日志含 OutOfOrderSequenceException 或等价证据）
4. 实验 D 中 RocketMQ 顺序消费在失败重试期间不消费同队列后续消息，恢复后顺序完整
5. 全部实验输出 outOfOrderOrders 统计行且与结论自洽
6. README 含四个实验的复现命令
7. `mvn test` 全部通过

## 测试要求

1. 正常场景：同 key 路由正确、分区内顺序消费、RocketMQ selector 命中预期队列
2. 边界场景：单订单全部事件、seq 从 0 开始、订单号为边界长度
3. 异常场景：消费失败 SUSPEND、生产重试、重平衡期间的消息重投
4. 并发场景：消费端线程池乱序复现、8 队列并发顺序消费
5. 断言以"订单内 seq 严格递增"为准，而非仅验证消息条数

## 交付要求

```
14-message-queue/09-ordering/
├── pom.xml
├── README.md                     # 局部有序方案对比表 + 实验复现步骤
├── scripts/
│   └── run-ordering-experiments.sh
├── src/main/java/mq/ordering/
│   ├── OrderEventStreamProducer.java
│   ├── PartitionOrderedConsumer.java
│   ├── ConcurrentOrderedConsumer.java
│   ├── OrderlyProducer.java
│   ├── OrderlyConsumer.java
│   └── OrderingExperiment.java
└── src/test/java/mq/ordering/
    ├── KafkaPartitionRoutingTest.java
    └── RocketMqOrderlyTest.java
```

## 提示

- 顺序性的完整链条是：路由到同一分区 + 分区内单线程处理 + 不跨分区重试，缺一环则破坏
- max.in.flight>1 时重试批次可能先于前一批到达；幂等生产者靠序列号让 broker 识别并拒绝乱序
- Kafka 消费端没有"顺序 API"，有序靠"一个分区一个消费者线程"这一事实保证
- RocketMQ 的 MessageListenerOrderly 是队列级锁 + 本地重试，失败时先阻塞本队列，而不是像并发监听那样进重试队列
- 分区数扩容后 `hash(key) % N` 的映射会变，同 key 新旧事件可能分居两分区，这是设计期就要想清楚的问题
