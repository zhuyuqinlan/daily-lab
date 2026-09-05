# 可靠性

## 难度: ★★★★☆ | 预计时间: 4-6小时

## 背景

"消息不丢"是消息队列在生产环境的第一要求，但可靠性不是 broker 的单一开关，而是生产端、broker、消费端三段共同保证的结果：生产端确认（confirm/ack）、broker 持久化（交换机、队列、消息三者持久化 + 刷盘策略）、消费端手动确认与幂等处理。任何一环缺失都会造成静默丢失。

本任务以 RabbitMQ 3.x 为主载体，系统性实现三段可靠性机制，并设计失败注入实验验证每一段保障的真实边界，同时讨论幂等消费这一必配手段。

## 目标

完成本任务后，你将能够：
- 配置 RabbitMQ 发布确认（Publisher Confirm）与 Returns 机制，保证消息到达 broker
- 说明交换机持久化、队列持久化、消息持久化三者缺一不可的原因并逐一验证
- 实现消费端手动确认，对比自动确认在消费者宕机时的消息丢失风险
- 设计并实现消费幂等（基于唯一 messageId + 存储/Redis 去重）
- 通过 kill broker、kill 消费者等失败注入实验，用数据量化每种配置组合下的丢失率

## 功能需求

1. **ConfirmPublisher 类**
   - `void enableConfirm()`：开启 channel.confirmSelect()，提供 `waitForConfirmsOrDie(long timeout)` 与异步 `addConfirmListener` 两种确认方式
   - `ConfirmResult send(String queue, String body)`：返回枚举 `ConfirmResult{PUBLISHED, RETURNED, NACKED, TIMEOUT}`
   - 消息 properties 携带唯一 `messageId`
2. **DurableTopology 类**
   - 声明 durable 交换机 `reliable-ex`、durable 队列 `reliable-queue`（含 DLX 参数），消息 deliveryMode=2
   - 提供 `declareTransientQueue()` 方法声明非持久化队列用于对照实验
3. **IdempotentConsumer 类**
   - 手动 ack，业务处理前先做幂等检查：`boolean markProcessed(String messageId)`（基于 MySQL 表 `t_processed_message` 或 Redis SETNX，二选一写明）
   - 重复消息直接 ack 并跳过，打印 `[skip] duplicated messageId=xxx`
4. **ReliabilityExperiment 可运行类（失败注入实验）**
   - 实验 A：确认机制开/关对比，发送 1000 条后 kill broker，重启后统计持久化队列剩余条数
   - 实验 B：消息 deliveryMode=1 与 2 对比，发送后 kill broker，重启统计丢失
   - 实验 C：消费中 kill 消费者（自动确认 vs 手动确认），统计重投与丢失
   - 实验 D：重复投递下幂等消费者保证业务只执行一次
   - 每个实验输出 `EXPERIMENT[A|B|C|D] config=... sent=N lost=M duplicated=K`
5. **消息积压治理（backlog-drill.md）**
   - 积压的发现：队列深度/消费延迟的监控指标
   - 治理路径：扩容消费者（受分区数约束，讨论为什么单纯加消费者无效）、提高批量、降级跳过、上游限流
   - 演练：注入慢消费者制造积压→执行治理→追平→复盘时间线

## 输入

- 消息体：`String`，UTF-8，长度 1 到 10000
- messageId：UUID 字符串，由生产端生成
- 确认超时：`long timeoutMillis`，默认 5000，范围 1000 到 60000
- 幂等存储：MySQL 8（表结构 `message_id varchar(64) primary key, created_at datetime`）或 Redis 7，二选一

## 输出

- ConfirmResult：broker 接收返回 PUBLISHED；无法路由且 mandatory 返回 RETURNED；confirm nack 返回 NACKED
- 实验统计行：如 `EXPERIMENT[B] config=deliveryMode=1 sent=1000 lost=1000 duplicated=0`（预期非持久化消息全丢）
- 幂等消费者：同一 messageId 第二次投递时打印 skip 日志且业务计数器不加
- broker 重启后 durable 队列与消息仍存在（rabbitmqctl list_queues 可验证）

## 约束

1. Java 17+，RabbitMQ 3.x（Docker 部署 rabbitmq:3-management）+ amqp-client 5.x
2. 禁止使用 Spring AMQP；Confirm 与 Return 必须用原生 API 实现
3. 四个失败注入实验必须给出可复现脚本（kill 进程、重启容器），实验结论附统计数据
4. 幂等存储的写入与业务处理在同一逻辑单元内完成，并注释说明"先落业务再标记"与"先标记再落业务"各自的失败窗口

## 性能要求

开启 Confirm 后单线程发送 5000 条 1KB 消息（批量 waitForConfirms，每批 100 条）耗时不超过 60 秒；关闭 Confirm 的对照发送不超过 10 秒。重点在于验证可靠性与吞吐的权衡。

## 异常情况

1. Confirm 超时：返回 TIMEOUT 并将消息记录到本地未确认日志文件 `unconfirmed.log`，供人工补偿
2. broker 重启瞬间发送：amqp-client 自动重连，但 channel 级 confirm 状态需重建，需验证重连后首个 Confirm 正常
3. 幂等存储不可用（Redis 连不上）：消费中止不 ack（或 nack requeue），宁可重复不可丢失，需在文档说明此取舍
4. 重复消息到达：跳过业务但必须 ack，否则队列积压
5. 实验 C 中自动确认消费者被 kill：未处理消息直接丢失，需量化丢失条数

## 验收标准

1. 四个实验全部运行并输出统计数据，结论与 RabbitMQ 语义一致
2. 实验 A：开启 Confirm 时消息无静默丢失（broker 收到数=发送数）；关闭 Confirm 且 kill broker 时可复现丢失
3. 实验 B：非持久化消息 broker 重启后丢失 100%，持久化消息丢失 0（或给出明确数值）
4. 实验 C：手动确认消费者被 kill 后消息重投（丢失 0），自动确认丢失约等于未处理条数
5. 实验 D：同一消息重复投递 10 次，业务执行次数为 1
6. unconfirmed.log 机制可运行（模拟 Confirm 超时时写入）
7. `mvn test` 全部通过
8. 积压演练闭环（制造→治理→追平）且扩容约束解释正确

## 测试要求

1. 正常场景：Confirm 异步回调全部收到 ack、幂等检查首次通过
2. 边界场景：Confirm 超时边界值、消息体 1KB 与 100KB 的 Confirm 耗时差异
3. 异常场景：broker kill、消费者 kill、幂等存储不可用
4. 一致性场景：发送-确认-持久化-消费全链路计数对账（sent=confirmed=persisted=consumed+lost）
5. 并发场景：10 线程并发发送且 Confirm 无串号（每个 channel 独立）

## 交付要求

```
14-message-queue/08-reliability/
├── pom.xml
├── docker-compose.yml
├── README.md                     # 三段可靠性机制说明 + 实验复现步骤
├── scripts/
│   ├── restart-broker.sh
│   └── kill-consumer.sh
├── src/main/java/rabbit/reliability/
│   ├── ConfirmPublisher.java
│   ├── DurableTopology.java
│   ├── IdempotentConsumer.java
│   └── ReliabilityExperiment.java
└── src/test/java/rabbit/reliability/
    ├── ConfirmTest.java
    ├── IdempotentTest.java
    └── PersistenceTest.java
```

## 提示

- Confirm 只保证"消息到了 broker"，不保证"已落盘"；落盘由持久化三件套共同决定
- 持久化消息也非绝对不丢：broker 崩溃瞬间未 fsync 的少量消息仍可能丢失，对照事务日志类系统理解这个窗口
- 幂等键的选择决定方案上限：messageId 全局唯一最简单，业务键（如订单号）更贴近真实场景
- 实验 C 的自动确认丢失是"结构性"的：ack 发生在处理之前，一旦理解这点，三种确认模式都不再神秘
- 生产补偿的最后一道防线是"本地消息表 + 对账"，Confirm 超时写入日志文件就是它的雏形
