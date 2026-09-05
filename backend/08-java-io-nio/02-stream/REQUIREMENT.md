# Stream 流

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

java.io.Stream 抽象把一切数据源（文件、网络、内存）统一为字节序列。理解 InputStream/OutputStream 的装饰器模式（节点流+处理流），才能看懂看似复杂的 IO 类库组合，也是理解对象序列化、压缩、网络传输的基础。

本任务用装饰器组合完成管道式数据处理，并实现自定义流。

## 目标

完成本任务后，你将能够：
- 理解装饰器模式在 IO 类库中的应用
- 组合 DataInputStream/BufferedInputStream 等处理流
- 实现 SequenceInputStream 多源合并
- 编写自定义 InputStream（如 Caesar 密码流）

## 功能需求

1. **管道组合实验（StreamPipelineDemo.java）**
   - 用 DataOutputStream 写入混合类型数据（int/long/UTF 字符串），DataInputStream 按相同顺序读回
   - ByteArrayOutputStream 在内存中模拟文件流完成同样读写
2. **多源合并（MergedLogReader.java）**
   - 用 SequenceInputStream 把三个日志文件按顺序合并读取，逐行输出
3. **自定义流（CaesarInputStream.java）**
   - 继承 FilterInputStream，read() 时对每个字节做凯撒位移解密（偏移量构造时指定）
   - 与对应的 CaesarOutputStream 加密写配合，实现"加密文件写入→读取解密"闭环
4. **Piped 流实验**
   - 用 PipedInputStream/PipedOutputStream 在两个线程间传递数据并同步

## 输入

- 混合数据与日志文件程序内生成
- Caesar 偏移量 1~25

## 输出

- 读回数据与写入数据一致
- 合并输出顺序与文件顺序一致；加密闭环内容还原

## 约束

1. 使用 Java 8 或更高版本，仅用 java.io
2. 自定义流必须正确实现可用性（available 可简化）与关闭语义
3. Piped 实验需处理线程中断

## 性能要求

- 无特殊性能要求，重点在于理解装饰器组合

## 异常情况

- DataInputStream 读到文件尾抛 EOFException，实验中捕获并作为"读完"信号处理
- Caesar 偏移量越界抛 `IllegalArgumentException`
- Piped 流未连接时读写抛 IOException，演示并解释

## 验收标准

1. 混合类型读写往返完全一致（含中文 UTF 内容）
2. 三文件合并顺序正确
3. 加密-解密闭环还原原文（含二进制字节 0x00~0xFF 全量测试）
4. Piped 跨线程传输数据无丢失
5. 编译运行无错误

## 测试要求

1. 空数据、超长字符串、全字节值 0~255 的加密闭环
2. 偏移量 0 与 26（等价于 0）的行为
3. 两个源、单个源的合并退化场景

## 交付要求

1. `StreamPipelineDemo.java`、`MergedLogReader.java`、`CaesarInputStream.java`、`CaesarOutputStream.java`
2. 附编译运行命令
3. 输出记录

## 提示

- FilterInputStream 是装饰器基类，包装被代理流并转发调用
- DataOutputStream.writeUTF 自带长度前缀，读取无需自己数长度
- 凯撒位移对字节运算记得 & 0xFF 处理符号位
- Piped 流内部有循环缓冲，读写分属两线程才不会死锁
