# JMS

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

JMS（Java Message Service）是 Java 平台的消息中间件标准 API，定义了 `ConnectionFactory`、`Session`、`Message`、`MessageConsumer` 等统一接口，屏蔽底层 broker 差异。掌握 JMS 等于掌握了 Java 生态与消息中间件交互的"通用语言"，ActiveMQ、Artemis 均为其标准实现。

本任务在 01-mq-basic 基础上深入 JMS 的五种消息类型、事务会话与消息选择器，为后续 Kafka/RabbitMQ 学习建立可对比的参照系。

## 目标

完成本任务后，你将能够：
- 使用 JMS 的 TextMessage、MapMessage、ObjectMessage、BytesMessage 四种消息类型完成收发
- 配置事务会话与非事务会话，并演示事务提交与回滚对消息的影响
- 使用消息选择器（Selector）实现消费者按条件过滤消息
- 设置消息优先级、过期时间（TTL）并观察 broker 端行为
- 解释 JMS 确认模式 AUTO_ACKNOWLEDGE、CLIENT_ACKNOWLEDGE、DUPS_OK_ACKNOWLEDGE 的区别

## 功能需求

1. **JmsSender 类**
   - `void sendText(String dest, String body)`：发送 TextMessage
   - `void sendMap(String dest, Map<String, Object> data)`：发送 MapMessage
   - `void sendWithTtl(String dest, String body, long ttlMillis, int priority)`：携带 TTL 与优先级（0-9）
   - `void sendTagged(String dest, String body, String tag)`：额外设置字符串属性 `tag`，供选择器过滤
2. **JmsReceiver 类**
   - `String receiveText(String dest, String selector, long timeoutMillis)`：支持选择器与超时
   - `void receiveAndNack(String dest)`：使用 CLIENT_ACKNOWLEDGE 收到后不确认，验证消息重投
3. **TransactionalSession 类**
   - `void sendInTransaction(String dest, List<String> bodies, boolean rollback)`：事务会话内批量发送，rollback=true 时执行 `session.rollback()`
4. **MessagePropertyDemo 可运行类**
   - 依次演示四种消息类型、选择器、TTL 过期、事务回滚四个场景，每个场景打印明确的结果标记

## 输入

- 消息体：`String`，UTF-8，长度 1 到 10000
- 选择器语法：`String selector`，如 `tag = 'order'`，符合 JMS 消息选择器语法，空串表示不过滤
- TTL：`long ttlMillis`，范围 0 到 3600000，0 表示永不过期
- 优先级：`int`，范围 0 到 9，默认 4

## 输出

- receiveText：命中返回消息体，超时返回 `null`；选择器无匹配同样返回 `null`
- 事务回滚后：broker 队列中不应存在任何未提交消息，用 queue stat 验证消息数为 0
- 未确认消息：消费者关闭后消息重新回到队列，可被再次消费
- TTL 过期消息：到达 TTL 后从队列移除，`queue stat` 中消息数减少，不投递给消费者

## 约束

1. Java 17+，JMS 2.0 API（`jakarta.jms`），broker 使用 Apache Artemis 2.x
2. 连接参数集中在一个 `JmsConfig` 常量类中（broker URL、用户名、密码）
3. 禁止使用 Spring JMS；ObjectMessage 仅作类型演示，注释中须说明生产环境慎用的原因（反序列化风险）
4. 每个场景的 demo 方法必须自建自毁资源，不得共享 Connection

## 性能要求

无特殊性能要求，重点在于理解 JMS 各 API 语义；事务批量发送 100 条消息在 1 秒内完成即可。

## 异常情况

1. 选择器语法非法时，broker 端抛出 `JMSException`，需捕获并打印原始选择器文本方便排查
2. 事务会话中调用 rollback 后继续 send，须重新在事务边界内操作，否则打印警告并中止
3. MapMessage 中放入不支持的类型（如自定义对象）时抛出 `MessageFormatException`，需在测试中验证
4. 消费者设置 CLIENT_ACKNOWLEDGE 后异常退出（未 ack），验证消息重投递（redelivered 标记为 true）

## 验收标准

1. 四种消息类型均可正确发送并接收，字段值与发送端一致
2. 选择器 `tag = 'order'` 只收到带该标签的消息，其余消息留在队列
3. TTL=2000 的消息 2 秒后不再可被消费
4. 事务回滚场景下 queue stat 显示 0 条消息，提交场景显示全部消息
5. 未确认消息在消费者关闭后被重投，第二次消费时 `JMSRedelivered` 属性为 true
6. `mvn test` 全部通过

## 测试要求

1. 正常场景：四种消息类型往返、事务提交、选择器命中
2. 边界场景：TTL=0（永不过期）、优先级 0 与 9、空选择器
3. 异常场景：非法选择器、事务回滚、消息类型不匹配
4. 重投场景：CLIENT_ACKNOWLEDGE 下不确认导致的重复消费
5. 使用 Testcontainers 或嵌入式 Artemis 均可，写明所选方案

## 交付要求

```
14-message-queue/02-jms/
├── pom.xml
├── README.md                     # 包含三种确认模式的行为对比表
├── src/main/java/mq/jms/
│   ├── JmsConfig.java
│   ├── JmsSender.java
│   ├── JmsReceiver.java
│   ├── TransactionalSession.java
│   └── MessagePropertyDemo.java
└── src/test/java/mq/jms/
    ├── MessageTypeTest.java
    ├── SelectorTest.java
    └── TransactionAckTest.java
```

## 提示

- 事务会话的提交/回滚只影响"本会话发送和确认的消息"，不影响其他会话
- 选择器在 broker 端评估，不匹配的消息不会传给消费者，网络流量是观察点之一
- CLIENT_ACKNOWLEDGE 的 ack 是"确认本次 receive 之前的所有消息"，注意与单条确认的差异
- TTL 过期后消息的去向取决于 broker 配置（丢弃或进死信队列），查一下 Artemis 的 expiry-address
- 优先级只是"建议值"，JMS 规范并不保证严格按优先级投递
