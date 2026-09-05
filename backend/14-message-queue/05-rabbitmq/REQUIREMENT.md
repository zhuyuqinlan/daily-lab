# RabbitMQ

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

RabbitMQ 是基于 AMQP 0-9-1 协议的传统消息代理，核心模型是"生产者 -> 交换机（Exchange）-> 绑定（Binding）-> 队列（Queue）-> 消费者"。与 Kafka 的日志模型不同，RabbitMQ 强调灵活的路由能力和消息生命周期管理（确认、退回、死信、TTL），是理解路由型消息系统的最佳样本。

本任务在 Docker 或本地安装 RabbitMQ 3.x，围绕四种交换机类型与消息确认机制完成实战。

## 目标

完成本任务后，你将能够：
- 说明 direct、fanout、topic、headers 四种交换机的路由规则差异
- 编写生产者与消费者，完成声明式资源定义（Exchange/Queue/Binding）
- 配置消费者手动确认（basicAck/basicNack/basicReject）并观察重投与死信行为
- 使用 Routing Key 与通配符实现按主题路由
- 通过管理界面（15672 端口）观察队列积压、连接与消费者状态

## 功能需求

1. **RabbitTopology（资源声明类）**
   - `declareDirectExchange(String name)`：声明 direct 交换机
   - `declareTopicExchange(String name)`、`declareFanoutExchange(String name)`、`declareHeadersExchange(String name)` 同理
   - `declareQueue(String name, String dlxExchange, String dlxRoutingKey)`：声明队列，可附带死信参数 `x-dead-letter-exchange` 与 `x-dead-letter-routing-key`
   - `bind(String queue, String exchange, String routingKey)`
   - 所有声明使用 durable=true
2. **RabbitPublisher 类**
   - `void publish(String exchange, String routingKey, String body)`：发送持久化消息（deliveryMode=2），properties 中携带 `messageId`
   - `void publishMandatory(String exchange, String routingKey, String body)`：开启 `mandatory=true`，未路由消息通过 ReturnCallback 回调
3. **RabbitConsumer 类**
   - `void consume(String queue, boolean autoAck, MessageHandler handler)`
   - `void nackRequeue(String queue, long deliveryTag)` 与 `void rejectToDlx(String queue, long deliveryTag)`：分别演示 requeue=true 的重投与 requeue=false 进入死信
4. **RoutingDemo 可运行类**
   - 对同一 direct 交换机绑定两个不同 routingKey 的队列，发送三条消息（两条 key=order、一条 key=pay），验证两个队列各自的接收条数
5. **DlxDemo 可运行类**
   - 业务队列带 DLX 参数，消费者 reject 一条消息后，从死信队列消费并打印原始 routingKey

## 输入

- 交换机名/队列名/routingKey：`String`，长度 1 到 128，仅字母数字点中划线
- 消息体：`String`，UTF-8，长度 1 到 10000
- headers 消息：`Map<String, Object>`，仅支持 String/Integer/Long/Boolean 值

## 输出

- publish 成功：无异常即成功；mandatory 未路由时触发 ReturnCallback，打印 `returned: routingKey=xxx body=xxx`
- 消费：打印 `[consume] queue=xxx routingKey=xxx body=xxx`
- rejectToDlx 后：死信队列可消费到该消息，headers 中含 `x-first-death-reason=rejected`
- nackRequeue 后：消息回到队头，同一次消费会话中再次收到该消息

## 约束

1. Java 17+，RabbitMQ 3.x（建议 Docker 部署 `rabbitmq:3-management`），客户端使用 com.rabbitmq:amqp-client 5.x
2. 禁止使用 Spring AMQP；直接使用 amqp-client 原生 API
3. 所有队列必须配置死信交换机（DLX）参数后声明，已有同名旧参数队列会导致声明报错，需在 README 说明 PRECONDITION_FAILED 处理
4. 管理插件必须启用，README 给出 15672 访问方式与默认账号

## 性能要求

单生产者连续发送 5000 条 1KB 消息到单个 durable 队列，耗时不超过 30 秒；单消费者处理速率不低于 500 条/秒。重点在于理解路由与确认机制。

## 异常情况

1. broker 不可达：`ConnectionFactory.newConnection` 抛出 `ConnectException`，demo 中捕获并提示启动命令
2. 发布到不存在的交换机：channel 抛出关闭异常（404），需演示 `addShutdownListener` 捕获
3. mandatory 消息无法路由：通过 ReturnCallback 回调而非异常，需在输出中体现
4. 消费者处理抛出异常：演示 basicNack(requeue=true) 重投导致的循环消费问题，并在注释中说明退避/重试上限的必要
5. 队列参数变更后重新声明：抛出 PRECONDITION_FAILED，文档说明删除重建队列的处理

## 验收标准

1. 四种交换机均已创建，管理界面可见且 durable 标记正确
2. RoutingDemo 中 key=order 队列收到 2 条、key=pay 队列收到 1 条
3. fanout 交换机绑定 2 个队列时，每条消息两个队列各得一份
4. DlxDemo 中 reject 的消息出现在死信队列，first-death-reason 为 rejected
5. autoAck=false 且未 ack 时断开连接，消息被重投（可通过第二次消费验证）
6. 管理界面截图或命令 `rabbitmqctl list_queues name messages` 输出与预期一致
7. `mvn test` 全部通过

## 测试要求

1. 正常场景：四种交换机路由正确、持久化消息 broker 重启后仍在
2. 边界场景：routingKey 无匹配（mandatory 回调）、空 headers、TTL 极小值
3. 异常场景：broker 宕机、消费者处理异常 nack 重投、声明参数冲突
4. 死信场景：reject 入死信、消息 TTL 过期入死信（队列级 x-message-ttl）
5. 并发场景：单队列 2 个消费者轮询分发（round-robin），总消费条数正确

## 交付要求

```
14-message-queue/05-rabbitmq/
├── pom.xml
├── README.md                     # Docker 启动命令、管理界面说明、验证命令
├── docker-compose.yml
├── src/main/java/rabbit/basic/
│   ├── RabbitTopology.java
│   ├── RabbitPublisher.java
│   ├── RabbitConsumer.java
│   ├── RoutingDemo.java
│   └── DlxDemo.java
└── src/test/java/rabbit/basic/
    ├── RoutingTest.java
    ├── AckDlxTest.java
    └── DurabilityTest.java
```

## 提示

- 路由发生在交换机与绑定的层面：direct 精确匹配、topic 按点分词通配（* 一词、# 多词）
- 消息确认在 channel 级别，deliveryTag 是 channel 内递增的长整数，手动模式忘记 ack 是最常见的积压原因
- requeue=true 的消息会回到队头，处理异常的消息会立即重投造成死循环，可与 DLX 配合做重试上限
- 队列一经声明参数不可变，改 DLX 参数必须删除队列重建（或换名字）
- mandatory + ReturnCallback 是发现"消息被静默丢弃"的关键手段
