# NIO Selector

## 难度: ★★★★☆ | 预计时间: 4-6小时

## 背景

Selector 让单个线程管理成百上千连接，是 NIO 的灵魂，也是 Netty Reactor 模型、Redis 单线程服务、nginx 事件驱动背后的同一思想。理解 select 轮询、就绪事件类型、注册与取消，是从 BIO 思维切换到事件驱动思维的分水岭。

本任务手写一个基于 Selector 的多路复用 Echo 服务器，并压测验证单线程并发能力。

## 目标

完成本任务后，你将能够：
- 解释 Selector/SelectableChannel/SelectionKey 三者关系
- 区分 OP_ACCEPT/OP_READ/OP_WRITE 事件的含义与注册时机
- 处理半包/粘包与连接关闭事件
- 对比单线程 NIO 与 BIO 的并发资源消耗

## 功能需求

1. **NIO Echo 服务器（NioEchoServer.java）**
   - 单线程 Selector：监听 9100，注册 OP_ACCEPT
   - 新连接注册 OP_READ；读到数据写回客户端（OP_WRITE 可按需注册或直接写）
   - 正确处理 read 返回 -1（对端关闭）：取消 key、关闭通道
2. **压测客户端（EchoLoadTest.java）**
   - 可配置并发连接数（100/500/1000）与每连接消息数
   - 统计成功率与总耗时
3. **对比实验（io-notes.md）**
   - 与 09-socket-programming 的 BIO 聊天室对比：同样 1000 连接时线程数（jstack/系统观察）与内存占用差异

## 输入

- 客户端发送的任意 UTF-8 文本消息（≤1KB）
- 服务器命令行参数：端口

## 输出

- 服务端事件日志（连接建立/断开，可选详细级别）
- 压测统计报告

## 约束

1. 使用 Java 8 或更高版本，仅用 java.nio
2. 服务端主循环单线程，不使用线程池（说明事件驱动模型的含义）
3. 消息以 \n 定界；服务端需缓冲半包

## 性能要求

- 1000 并发连接、每连接 100 条消息，成功率 ≥99.9%，总耗时 ≤60 秒

## 异常情况

- 客户端暴力断开（kill -9）触发 OP_READ 且 read 返回 -1 或 IOException，必须清理而非崩溃
- select 空轮询问题：记录现象（如出现），说明 Netty 的应对思路（笔记即可）
- 消息超过缓冲容量时断开该连接并记录

## 验收标准

1. 500 连接压测通过且服务端线程数始终为 1（主线程）
2. 半包与粘包消息均正确回显
3. 全部断开事件被正确清理（无 key 泄漏，重复压测稳定）
4. 对比笔记数据完整（线程数/内存）
5. 编译运行无错误

## 测试要求

1. 单连接慢速发送、多连接交叉发送
2. 半包：客户端把一条消息拆两次发送
3. 1000 连接的极限压测与错误率统计

## 交付要求

1. `NioEchoServer.java`、`EchoLoadTest.java`
2. `io-notes.md` 对比实验记录
3. 附编译运行与压测命令

## 提示

- select() 返回后必须用 keyIterator 遍历并 remove，否则重复处理
- OP_WRITE 几乎总是就绪，直接 write 并检查返回值即可，勿默认注册
- 读事件里 read==0 与 read==-1 语义不同，前者是暂无数据
- 附件（attachment）可挂每连接的缓冲区，避免 Map<SocketChannel,Buffer>
