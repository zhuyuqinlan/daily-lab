# MQ 基础

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

消息队列（MQ）是分布式系统中应用间异步通信的核心中间件，通过"生产者 - broker - 消费者"模型实现解耦、异步与削峰填谷。生产者、消费者、队列、消息确认是所有 MQ 产品的公共概念。
本任务是消息队列阶段（阶段十四）的起点，不绑定具体产品，通过 JMS 标准接口（Artemis 实现）完成第一次消息收发，为后续 Kafka/RabbitMQ 学习建立概念基础。

## 目标

完成本任务后，你将能够：
- 解释点对点（Queue）与发布订阅（Topic）两种消息模型的区别与适用场景
- 编写 Java 客户端完成消息发送与同步/异步两种接收
- 说明消息确认（ACK）机制与消息持久化的基本原理
- 在本机安装并启动一个 MQ broker，并用命令观察队列状态

## 功能需求

1. **MessageProducer 类**：`void sendQueueMessage(String queueName, String body)` 与 `void sendTopicMessage(String topicName, String body)`；消息携带 `sendTime`（ISO-8601）与 `messageId`（UUID）属性，以持久化模式发送
2. **MessageConsumer 类**：`String receiveQueueMessage(String queueName, long timeoutMillis)` 同步接收；`void listenTopic(String topicName, MessageListener listener)` 异步监听
3. **MessageListener 接口**：`void onMessage(String body, Map<String, Object> properties)`
4. **QueueDemo / TopicDemo**：QueueDemo 发送 5 条后逐条消费打印；TopicDemo 启动 2 个订阅者广播 1 条消息，两者均应收到
5. **broker 环境**：Apache Artemis 2.x（或 ActiveMQ Classic 5.x，写明选择），本地实例 `demo-broker`，持久化目录 `data/`
6. **打印格式**：`[consume] queue=xxx messageId=xxx body=xxx`

## 输入

- 消息体 `String body`：UTF-8，长度 1-10000
- 队列/主题名 `String`：仅字母数字点中划线，1-128 字符
- 同步接收超时 `long timeoutMillis`：0-60000，0 表示立即返回

## 输出

- 同步接收：命中返回消息体字符串，超时返回 `null`
- 异步监听：每条消息触发一次 `onMessage`，属性表含 `sendTime`/`messageId`
- 发送成功以无异常为标志，`messageId` 全局唯一

## 约束

1. Java 17+，Maven 构建；使用 JMS 2.0 API（`jakarta.jms.*`）
2. broker 用 Artemis 2.x 或 ActiveMQ Classic 5.x，README 写明所选版本
3. 禁止 Spring 封装（如 JmsTemplate），必须手写 ConnectionFactory/Connection/Session 创建过程
4. 消息必须设置为 `DeliveryMode.PERSISTENT`

## 性能要求

能以每秒 10 条的速度连续收发 100 条消息不丢失即可，重点在于理解消息模型与确认机制。

## 异常情况

1. broker 未启动时创建连接：捕获 `JMSException` 打印友好错误信息，程序不崩溃
2. 队列名/主题名非法或超长：抛 `IllegalArgumentException`
3. 同步接收超时返回 `null`，不得抛异常
4. Session/Connection 必须在 `finally` 中关闭，避免资源泄漏

## 验收标准

1. broker 处于运行状态（`artemis list` 或等价命令可见）
2. QueueDemo 5 条消息全部被消费，messageId 两两不同
3. TopicDemo 2 个订阅者各收到同一条消息
4. 消费者离线时发送的消息，重启消费者后仍能消费（持久化生效）
5. broker 停止状态下运行 demo，打印错误后正常退出，`mvn compile` 无错误

## 测试要求

1. 正常：单条/多条顺序收发；边界：超时时间为 0、空队列同步接收
2. 异常：broker 未启动、非法队列名
3. 一致性：先发后收与边发边收两种时序下消息总数一致
4. 用 `./artemis queue stat --queueName demo.queue` 观察积压，验证命令写入 README

## 交付要求

1. `pom.xml` - JMS 依赖与构建配置
2. `README.md` - broker 安装、启动命令与运行说明
3. `src/main/java/mq/basic/MessageProducer.java` - 生产者
4. `src/main/java/mq/basic/MessageConsumer.java` - 消费者
5. `src/main/java/mq/basic/MessageListener.java` - 监听接口
6. `src/main/java/mq/basic/QueueDemo.java` 与 `TopicDemo.java` - 两个可运行演示
7. `src/test/java/mq/basic/QueueDemoTest.java`、`TopicDemoTest.java` - 单元测试

## 提示

- Queue 与 Topic 的本质区别在路由时机：Queue 存消息等消费者，Topic 只转发给在线订阅者
- `receive(timeout)` 与 `setMessageListener` 是两条消费路径，不要混用在同一消费者上
- 持久化消息在 broker 重启后仍在，可主动重启 broker 验证
- 注意依赖的 JMS API 版本：2.0 与 1.1 在是否显式 createConnection 上差异较大
