# 延迟消息

## 难度: ★★★★☆ | 预计时间: 4-6小时

## 背景

延迟消息（定时消息）用于"X 分钟后执行"类场景：订单 30 分钟未支付自动取消、预约提醒、重试退避。不同 MQ 的支持能力差异很大：RocketMQ 5.x 支持任意精度定时（Timer Wheel），4.x 仅支持 18 个固定级别；RabbitMQ 原生不支持，需用 TTL + 死信或延迟插件；Kafka 原生不支持，需借助延迟 Topic 轮询或转投实现。

本任务实现并对比三种延迟方案，理解每种方案的精度、顺序与可靠性代价，这是选型必备能力。

## 目标

完成本任务后，你将能够：
- 使用 RocketMQ 5.x 任意定时消息（setDeliverTimeMs）与 4.x 固定级别消息两种方式发送延迟消息
- 使用 RabbitMQ TTL + DLX 实现延迟队列，并复现"队头阻塞"问题
- 使用 RabbitMQ 延迟插件（rabbitmq_delayed_message_exchange）实现任意延迟并说明其与 TTL+DLX 的差异
- 用 Kafka 实现基于"延迟分级 Topic + 定时转投"的简易延迟服务
- 说明延迟消息与消费重试退避的关系，并能设计订单超时取消的完整流程

## 功能需求

1. **RocketMqDelayProducer 类**
   - `SendResult sendWithLevel(String topic, String body, int delayLevel)`：4.x 固定级别（1s/5s/10s/30s/1m/...，写入 README 对照表）
   - `SendResult sendWithTimestamp(String topic, String body, long deliverTimeMs)`：5.x 任意定时，要求 deliverTimeMs 为未来时间且不超 broker 上限（默认 3 天）
   - 消息 properties 携带 `orderId` 与 `scene`（如 `order-cancel`）
2. **RabbitTtlDelayQueue 类（TTL + DLX 方案）**
   - 声明延迟队列 `delay-queue-{level}`（x-message-ttl 分别为 10s/30s/60s，x-dead-letter-exchange 指向业务交换机）
   - `void send(String scene, String body, TtlLevel level)`：按级别选择队列
   - 实现"队头阻塞"复现方法：同一队列先发一条 TTL=60s、再发一条 TTL=10s，验证两条消息几乎同时到期
3. **RabbitPluginDelayProducer 类（延迟插件方案）**
   - 声明 `x-delayed-message` 类型 direct 交换机 `plugin-delay-ex`
   - `void send(String routingKey, String body, long delayMillis)`：headers 中设置 `x-delay`，范围 1000 到 300000
4. **KafkaDelayService 类（分级 Topic 转投方案）**
   - 延迟 Topic：`delay-10s`、`delay-30s`、`delay-60s`（各 1 分区）
   - `void send(String scene, String body, DelayLevel level)`：消息 value 携带 `createTime` 与目标业务 Topic
   - 定时任务（ScheduledExecutorService）poll 延迟 Topic，对 `now - createTime >= 级别时长` 的消息转投 `biz-topic` 并提交位移
5. **OrderCancelDemo 可运行类**
   - 模拟订单：下单后发延迟消息（场景 `order-cancel`），消费者收到后检查订单状态字段（内存 Map，`PAID` 则跳过取消），打印最终订单状态
6. **对比报告（README 一节或独立 DelayReport.md）**
   - 三种方案在精度、最大延迟、顺序保证、可靠性、依赖（插件）五个维度的对比表

## 输入

- 消息体：`String`，UTF-8，长度 1 到 10000，JSON 格式 `{"orderId":"O1001","scene":"order-cancel"}`
- delayLevel：`int`，1 到 18（RocketMQ 4.x 级别）
- deliverTimeMs：`long`，当前时间 +1 秒 到 +3 天
- delayMillis：`long`，1000 到 300000（插件方案）
- DelayLevel：枚举 TEN_SECONDS / THIRTY_SECONDS / SIXTY_SECONDS（Kafka 方案）

## 输出

- RocketMQ 定时消息：消费端在 deliverTimeMs 之后收到，打印延迟误差 `actualDelay - expectedDelay`
- Rabbit TTL+DLX：到期后死信路由到业务队列，消费者收到并打印到达时间
- 队头阻塞实验输出：`[blocked] ttl60 message arrived, then ttl10 arrived after=xxms`（预期二者间隔接近 0）
- 插件方案：x-delay 被拒绝（延迟未到）时消息不入任何队列，到期后由插件投递
- OrderCancelDemo：未支付订单打印 `order O1001 cancelled`，已支付订单打印 `order O1001 paid, skip cancel`

## 约束

1. Java 17+，RocketMQ 5.x 与 RabbitMQ 3.x + 延迟插件（rabbitmq_delayed_message_exchange 3.x 版本匹配）、Kafka 3.x，Maven 构建
2. 禁止使用 Spring 封装与外部调度系统（如 XXL-JOB）；Kafka 方案的定时任务用 JDK ScheduledExecutorService
3. 三种方案的延迟时间统一使用 10s/30s/60s 三档，便于横向对比
4. 延迟精度验证必须打印"期望延迟"与"实际延迟"的差值，误差容忍 ±2 秒

## 性能要求

无特殊性能要求，重点在于理解各方案机制与代价；每种方案各发 30 条消息、三档延迟全部覆盖即可完成验证。

## 异常情况

1. deliverTimeMs 早于当前时间：RocketMQ 抛出异常或立即投递（依版本行为），需实测并写明
2. x-delay 超过插件上限（约 2^32-1 毫秒）：发送被拒绝或属性溢出，测试中验证报错
3. TTL+DLX 方案中死信交换机绑定错误：消息到期后消失（进入不存在的路由），需用 mandatory/ReturnCallback 或 alternate-exchange 兜底并演示
4. Kafka 转投失败（业务 Topic 不存在）：消息不提交位移留在延迟 Topic，下次轮询重试，需验证不丢
5. OrderCancelDemo 中订单状态检查失败（如存储不可用）： nack requeue 并计入失败次数，3 次后入死信

## 验收标准

1. RocketMQ 固定级别与任意定时两种方式均可按预期延迟收到消息，误差不超过 ±2 秒
2. 队头阻塞问题复现成功：TTL=60s 消息阻塞了 TTL=10s 消息，输出数据支持该结论
3. 延迟插件方案 30 秒延迟消息准确投递，且与 TTL+DLX 方案行为差异在报告中说明
4. Kafka 分级转投方案三档延迟全部命中，转投后消息进入 biz-topic 且位移正常提交
5. OrderCancelDemo 中已支付订单未被取消、未支付订单被取消
6. 对比报告包含五种维度对比且与实测行为一致
7. `mvn test` 全部通过

## 测试要求

1. 正常场景：三种方案各三档延迟的到达时间与误差
2. 边界场景：delayLevel=1 与 18、deliverTimeMs 恰好为当前时间、x-delay=1000
3. 异常场景：队头阻塞、死信路由失败、转投目标 Topic 不存在
4. 并发场景：延迟期间业务状态翻转（支付与取消消息竞争）
5. 每个测试断言"到达时间"与"业务结果"，而非仅验证消息可达

## 交付要求

```
14-message-queue/10-delay-message/
├── pom.xml
├── docker-compose.yml            # RabbitMQ 含延迟插件镜像
├── DelayReport.md                # 三方案五维度对比报告
├── src/main/java/mq/delay/
│   ├── RocketMqDelayProducer.java
│   ├── RabbitTtlDelayQueue.java
│   ├── RabbitPluginDelayProducer.java
│   ├── KafkaDelayService.java
│   └── OrderCancelDemo.java
└── src/test/java/mq/delay/
    ├── RocketMqDelayTest.java
    ├── RabbitTtlDlxTest.java
    └── KafkaDelayTest.java
```

## 提示

- TTL+DLX 的延迟精度取决于队列内消息顺序，TTL 只看队头——这就是队头阻塞的根源，按延迟级别分队列是标准解法
- 延迟插件在 broker 端暂存消息（不进队列），因此管理界面上"未到期"消息不可见，排查时容易误判丢失
- RocketMQ 5.x 定时消息由 broker 端 timer wheel 服务实现，注意 `timerMaxDelaySec` 上限配置
- Kafka 没有任何延迟原语，分级 Topic + 转投是最朴素的实现，转投服务本身的可靠性决定了延迟消息的可靠性
- 订单超时取消的正确姿势是"延迟消息 + 状态二次检查"，消息只是触发器，不是决策者
