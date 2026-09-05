# NIO Buffer

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

NIO Buffer 是 Java 高性能 IO 的数据容器：position/limit/capacity 三指针模型、flip/clear/rewind 状态机、直接内存（DirectByteBuffer）。Netty 的 ByteBuf、Kafka 的网络层都构建在这套模型（或其改良）之上。

本任务吃透 Buffer 状态机并实现基于 Buffer 的编解码工具。

## 目标

完成本任务后，你将能够：
- 画出 Buffer 三指针随 flip/clear/rewind/compact 的变化
- 区分堆缓冲与直接缓冲的适用场景
- 用 ByteBuffer 实现定长消息的编解码
- 理解字节序（大端/小端）对跨系统数据交换的影响

## 功能需求

1. **状态机实验（BufferStateDemo.java）**
   - 对 10 元素 Buffer 依次执行 put×5、flip、get×3、compact、clear，每步打印 position/limit/capacity
   - rewind 与 replay 读两遍的演示
2. **消息编解码器（MessageCodec.java）**
   - 消息格式：4 字节长度 + 4 字节类型 + payload（UTF-8）
   - `ByteBuffer encode(Message m)`、`Message decode(ByteBuffer buf)`，支持半包/粘包下的累积解码 `List<Message> tryDecode(ByteBuffer accumulated)`
3. **直接内存对比（DirectBufferBenchmark.java）**
   - 同样 100MB 数据，堆 Buffer 与 direct Buffer 经通道拷贝各测耗时与内存占用（用 -XX:+PrintGC 或运行时内存快照观察说明）
4. **字节序实验**
   - 同一 int 按 BIG_ENDIAN/LITTLE_ENDIAN 写入并打印 hex 差异

## 输入

- 消息 payload 为任意 UTF-8 文本（0~1KB）；消息数 ≤10 万

## 输出

- 每步指针状态表
- 编解码往返一致性与半包场景解码结果

## 约束

1. 使用 Java 8 或更高版本，仅用 java.nio
2. decode 必须处理"payload 未到齐"的半包状态，返回已完整解析的消息列表
3. 直接内存对比需说明 direct Buffer 分配/释放成本更高的事实

## 性能要求

- 10 万条消息编解码低于 1 秒
- 100MB 拷贝 direct 版不应慢于堆版（记录数据）

## 异常情况

- BufferOverflowException/UnderflowException 在越界 put/get 时触发，实验中演示并解释
- 长度字段非法（负数或超过 1MB）时 codec 抛 `IllegalArgumentException` 防内存攻击

## 验收标准

1. 指针状态表与理论推导一致
2. 粘包（两条消息连续写入）与半包（payload 截断）均正确处理
3. 字节序实验 hex 差异清晰
4. 性能达标；编译运行无错误

## 测试要求

1. 空 payload、恰好满 payload、中文多字节 payload
2. 三条消息拆两次到达的累积解码
3. 非法长度字段的防御测试

## 交付要求

1. `BufferStateDemo.java`、`MessageCodec.java`、`DirectBufferBenchmark.java`
2. 附编译运行命令
3. 指针状态表与基准数据记录

## 提示

- flip 的本质：limit=position，position=0，为"写转读"做准备
- compact 保留未读数据并切回写模式，是累积解码的关键
- allocateDirect 适合长生命周期大缓冲，频繁小分配反而更慢
- length+type+payload 的 TLV 思路是所有二进制协议的雏形
