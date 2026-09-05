# NIO Channel

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

Channel 是 NIO 中双向可读写的连接抽象，配合 Buffer 完成零拷贝式的数据搬运。FileChannel 的 transferTo、内存映射（MappedByteBuffer）是大文件高性能处理的核心手段，SocketChannel 则是网络 NIO 的底座。

本任务用 Channel 完成文件高性能读写与拷贝，并与传统流对比。

## 目标

完成本任务后，你将能够：
- 用 FileChannel 完成顺序读写与随机访问（position 控制）
- 使用 transferTo/transferFrom 与 MappedByteBuffer 加速大文件操作
- 解释零拷贝相对传统"内核→用户态→内核"路径的收益
- 初步使用 SocketChannel 完成阻塞式网络读写

## 功能需求

1. **高性能拷贝器（FastCopy.java）**
   - 三种实现：流式缓冲拷贝、FileChannel.transferTo、MappedByteBuffer 映射拷贝
   - 对 500MB 文件各测耗时与 CPU 时间，输出对比表
2. **随机访问编辑（RandomAccessEditor.java）**
   - 用 FileChannel.position 直接改写文件中部固定长度记录（如第 N 条 100 字节记录）
   - 验证只影响目标记录，其余字节不变
3. **SocketChannel 回显（BlockEchoChannel.java）**
   - 服务端用 ServerSocketChannel.accept（阻塞模式）+ SocketChannel 读写实现回显
   - 客户端 SocketChannel 连接发送文本并接收回显，验证一致

## 输入

- 拷贝源文件（程序生成 500MB 随机数据）
- 记录编号与 100 字节新内容

## 输出

- 三种拷贝耗时对比表
- 编辑前后文件校验（仅目标记录变化）
- 回显往返内容一致

## 约束

1. 使用 Java 8 或更高版本，仅用 java.nio.channels/java.nio
2. MappedByteBuffer 注意 2GB 单次映射上限（本任务文件需分块映射或说明限制）
3. SocketChannel 实验先用阻塞模式，Selector 留给下一任务

## 性能要求

- transferTo 拷贝 500MB ≤2 秒（SSD 环境），且应快于流式基线

## 异常情况

- 源文件不存在抛 NoSuchFileException
- 映射文件被外部截断后访问抛，实验中说明（可仅文档化）
- SocketChannel 对端关闭时 read 返回 -1 的处理

## 验收标准

1. 三种拷贝结果与源文件 cmp 一致，耗时对比数据完整
2. 随机编辑只改目标记录（前后 md5 对比佐证）
3. 零拷贝原理解释正确（写进笔记/注释）
4. 回显服务支持多客户端顺序连接
5. 编译运行无错误

## 测试要求

1. 空文件、小文件（<1KB）、500MB 大文件的拷贝
2. 记录 0、最后一条记录、越界记录的编辑
3. 回显服务在客户端异常断开后的存活

## 交付要求

1. `FastCopy.java`、`RandomAccessEditor.java`、`BlockEchoChannel.java`
2. 附编译运行命令
3. 基准数据与零拷贝笔记

## 提示

- transferTo 直接在内核态完成页缓存到目标（或 socket）的搬运，绕开用户态
- map 的 mode 只有 READ_ONLY/READ_WRITE/PRIVATE，PRIVATE 写时复制
- 随机编辑先用 position 定位再 write，注意覆盖而非插入
- 阻塞模式的 SocketChannel 与 BIO 行为接近，差异在可切换非阻塞模式
