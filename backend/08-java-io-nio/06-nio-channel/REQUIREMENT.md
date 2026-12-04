# NIO Channel

## 学习目标
- 用 FileChannel 完成顺序读写与随机访问（position 控制）
- 使用 transferTo/transferFrom 与 MappedByteBuffer 加速大文件操作
- 解释零拷贝相对传统"内核→用户态→内核"路径的收益
- 初步使用 SocketChannel 完成阻塞式网络读写
