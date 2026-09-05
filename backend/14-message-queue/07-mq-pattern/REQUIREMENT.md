# MQ 模式

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

消息队列的真正价值在于用消息构建系统间的协作模式：发布订阅、请求应答、工作队列、竞争消费者、消息过滤等。掌握这些模式后，才能在设计事件驱动架构时选对形态，而不是把 MQ 仅仅当作"异步管道"。

本任务以 RabbitMQ 3.x 为载体（其交换机模型最适合演示路由类模式），逐一实现五种典型模式并说明各自适用场景。

## 目标

完成本任务后，你将能够：
- 实现并区分简单队列、工作队列、发布订阅、路由、通配符路由五种模式
- 用 headers 交换机实现基于属性的订阅过滤
- 用临时队列（auto-delete、exclusive）实现请求应答（RPC over MQ）模式
- 说明竞争消费者模式下的负载分发与公平调度（prefetch）配置
- 为每种模式画出拓扑图并指出生产者与消费者的耦合点

## 功能需求

1. **SimpleQueuePattern 类**
   - 单队列单消费者，`run()` 发送 10 条消息并全部消费，打印消费顺序
2. **WorkQueuePattern 类**
   - 单队列 2 个消费者，消费者带 `basicQos(1)` 手动确认
   - 消息携带 `workMillis` 属性（100-1000），消费者 sleep 模拟耗时
   - 验证 prefetch=1 时消息按处理能力分发（快的消费者处理更多），并提供 prefetch=10 的对照组
3. **PubSubPattern 类**
   - fanout 交换机 + 2 个临时队列，每个队列一个消费者，验证每条消息两个消费者各得一份
4. **RoutingPattern 与 TopicsPattern 类**
   - direct：bindingKey 为 `error`/`info`，发送多种级别消息验证路由
   - topic：bindingKey 为 `order.*` 与 `order.created`，发送 `order.created`、`order.cancelled`、`pay.success` 验证匹配结果
5. **RpcPattern 类**
   - 客户端发送消息携带 `replyTo`（临时队列）与 `correlationId` 属性
   - 服务端处理后向 replyTo 回发结果，客户端按 correlationId 匹配等待，超时 5 秒抛出 `RpcTimeoutException`
6. **PatternReport.md**
   - 每种模式一节：拓扑描述、发送/接收条数对照表、适用场景与不适用场景

## 输入

- 消息体：`String`，UTF-8，长度 1 到 10000
- routingKey / bindingKey：`String`，支持 AMQP 通配符语法（`*` 单词、`#` 多词），长度 1 到 128
- workMillis：`int`，范围 100 到 1000
- prefetch：`int`，取值 1 或 10（对照组）
- RPC 请求：`String`，格式 `fib:{n}`，n 为 1 到 30 的整数

## 输出

- SimpleQueuePattern：10 条消息按发送顺序打印
- WorkQueuePattern：打印每个消费者的处理条数与平均耗时，prefetch=1 时两消费者条数比例接近其耗时比例
- PubSubPattern：每条消息两个消费者各收到一次，共 20 次消费记录
- RoutingPattern：error 队列只收 error 消息，info 队列只收 info
- TopicsPattern：`order.*` 队列收到 2 条（order.created/order.cancelled），`order.created` 队列收到 1 条
- RpcPattern：返回 `fib(n)` 计算结果字符串，如请求 `fib:10` 响应 `fib(10)=55`

## 约束

1. Java 17+，RabbitMQ 3.x + amqp-client 5.x，Maven 构建
2. 禁止使用 Spring AMQP；临时队列必须 exclusive=true、autoDelete=true
3. WorkQueuePattern 必须使用手动确认与 basicQos，禁止自动确认
4. 五种模式各自独立可运行（main 方法），互不共享 channel

## 性能要求

无特殊性能要求，重点在于理解模式语义；WorkQueue 对照实验总消息量 100 条、单条工作耗时 200-600ms 即可观察到分发差异。

## 异常情况

1. RPC 超时：correlationId 未在 5 秒内匹配到响应时抛出 `RpcTimeoutException`，且客户端不得永久阻塞
2. 通配符 bindingKey 非法（如连续两个点、* 与 # 混用错误）：声明绑定时抛出异常，需在测试中验证非法样例
3. 消费者中途断连：未 ack 消息重投给另一个消费者，验证消息不丢
4. 发送到无绑定队列的 fanout 交换机：消息直接丢弃，需演示并说明 mandatory 配合 ReturnCallback 的补救方式

## 验收标准

1. 五种模式全部按预期条数与路由结果运行
2. WorkQueue 实验中 prefetch=1 的分发结果与消息工作耗时长短相关（有数据佐证）
3. TopicsPattern 的三种 routingKey 匹配结果与 AMQP 通配符规则一致
4. RpcPattern 正常返回计算结果，不存在的 correlationId 或超时抛 RpcTimeoutException
5. PatternReport.md 中每种模式有发送/接收条数对照表，数据与实际运行一致
6. `mvn test` 全部通过

## 测试要求

1. 正常场景：五种模式各自的完整收发
2. 边界场景：空 routingKey、`#` 通配全部匹配、fib(1) 与 fib(30)
3. 异常场景：RPC 超时、非法 bindingKey、消费者异常退出后重投
4. 并发场景：2 消费者竞争消费、fanout 多订阅扇出
5. 每个测试断言消费条数与路由结果，而非仅验证"不抛异常"

## 交付要求

```
14-message-queue/07-mq-pattern/
├── pom.xml
├── docker-compose.yml
├── PatternReport.md              # 模式对照报告
├── src/main/java/rabbit/pattern/
│   ├── SimpleQueuePattern.java
│   ├── WorkQueuePattern.java
│   ├── PubSubPattern.java
│   ├── RoutingPattern.java
│   ├── TopicsPattern.java
│   └── RpcPattern.java
└── src/test/java/rabbit/pattern/
    ├── WorkQueueTest.java
    ├── TopicRoutingTest.java
    └── RpcPatternTest.java
```

## 提示

- 工作队列的"公平分发"关键在 prefetch，而不是消费者数量本身
- fanout 的扇出发生在交换机层，每个队列一份拷贝；两个队列各得一份不等于消息重复消费
- 请求应答模式的核心是用 correlationId 把异步响应关联回同步等待线程，Channel 上的消费回调需要线程间协调
- topic 通配符中 `#` 可以匹配零个或多个词，`order.#` 会匹配 `order` 本身吗？动手验证
- 临时队列的生命周期绑定连接，连接断开自动删除，正适合做 RPC 的 replyTo
