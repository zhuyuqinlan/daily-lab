# Socket NIO

## 难度: ★★★★☆ | 预计时间: 4-6小时

## 背景

把 NIO 三件套（Buffer/Channel/Selector）组合到网络编程，就能实现生产级的连接多路复用服务。在 Selector 之上再引入"读写事件拆分"与"业务线程池"，就逼近了 Netty 的 Reactor 模型。

本任务在 07-nio-selector 的 Echo 基础上实现一个带协议解析与线程池分发的 NIO 服务，完成向 Netty 思维的过渡。

## 目标

完成本任务后，你将能够：
- 设计 IO 线程与业务线程分离的事件驱动模型
- 在非阻塞 Channel 上实现请求-响应协议的完整性（半包/粘包/背压）
- 处理写半包（write 不足时注册 OP_WRITE 续写）
- 解释 Reactor 单线程/多线程/主从模型的差异

## 功能需求

1. **NIO KV 服务（NioKVServer.java）**
   - 协议沿用 06-application-layer 的 KV 行协议（SET/GET/DEL/QUIT）
   - IO 线程：Selector 事件循环，读事件解析出完整命令后交给业务线程池执行，结果回写
   - 处理写半包：write 返回值小于待写字节数时缓存剩余并注册 OP_WRITE
2. **客户端（NioKVClient.java）**
   - 阻塞 Socket 即可，支持并发请求（多线程各自连接或单连接串行，写明选择）
3. **模型笔记（reactor-notes.md）**
   - 画出单 Reactor 单线程/单 Reactor 多线程/主从 Reactor 三种模型图
   - 标注本任务实现属于哪种，并说明 Netty 的默认选择

## 输入

- 客户端命令：SET key value / GET key / DEL key / QUIT
- 业务线程池大小可配置（默认 CPU 核数）

## 输出

- 命令响应与 06-application-layer 协议一致
- 服务端日志：事件类型、命令执行线程名（证明 IO 与业务分离）

## 约束

1. 使用 Java 8 或更高版本，仅用 java.nio 与 java.util.concurrent
2. KV 存储用 ConcurrentHashMap；命令执行必须无阻塞 IO（说明原因）
3. 事件循环线程不得执行业务逻辑（日志除外）

## 性能要求

- 100 并发客户端各 1000 条 SET+GET，成功率 100%，总耗时 ≤30 秒

## 异常情况

- 客户端半途断开：清理未完成任务与缓冲，任务结果写回时发现连接已关则丢弃
- 业务线程池队列满时拒绝并回写 BUSY（背压），不允许无界堆积
- 非法协议字节流导致解析失败时断开该连接

## 验收标准

1. 100 并发压测通过且日志证明 IO/业务线程分离
2. 写半包场景正确（可用低速网络模拟或大 value 验证）
3. 背压机制在限小线程池+大并发下触发且服务不崩溃
4. Reactor 模型笔记图完整、归类正确
5. 编译运行无错误

## 测试要求

1. 大 value（64KB）SET/GET 往返
2. 并发写同一 key 的最终一致性验证
3. 半包：命令字节分多次到达；粘包：两条命令一次到达

## 交付要求

1. `NioKVServer.java`、`NioKVClient.java`
2. `reactor-notes.md`
3. 附编译运行与压测命令

## 提示

- 命令解析需要的"半包缓冲"应挂在 SelectionKey.attachment 上
- OP_WRITE 注册后立刻写、写完取消，否则 select 空转
- 业务结果回写要切回 IO 线程（ wakeup 或队列+唤醒 select）
- 背压本质：让生产方感知消费方的处理能力上限
