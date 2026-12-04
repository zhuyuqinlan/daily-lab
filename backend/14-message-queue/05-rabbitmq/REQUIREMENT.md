# RabbitMQ

## 学习目标
- 说明 direct、fanout、topic、headers 四种交换机的路由规则差异
- 编写生产者与消费者，完成声明式资源定义（Exchange/Queue/Binding）
- 配置消费者手动确认（basicAck/basicNack/basicReject）并观察重投与死信行为
- 使用 Routing Key 与通配符实现按主题路由
- 通过管理界面（15672 端口）观察队列积压、连接与消费者状态
