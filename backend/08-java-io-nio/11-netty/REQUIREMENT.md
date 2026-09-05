# Netty

## 难度: ★★★★☆ | 预计时间: 4-6小时

## 背景

Netty 是 NIO 的生产级封装：EventLoop 线程模型、Pipeline 责任链、ByteBuf 缓冲、开箱解码器——它解决了你手写 NIO 时踩过的全部坑（空轮询/粘包/线程模型/心跳）。本任务用 Netty 重写前序服务，在对照中理解"库替你做了什么"。

## 目标

完成本任务后，你将能够：
- 理解 Netty 核心组件（EventLoop/Channel/Pipeline/ByteBuf）与手写 NIO 的映射
- 用 Netty 实现可靠的 Echo 与 KV 服务（解码器/心跳/业务线程池）
- 处理 ByteBuf 的内存管理（池化/引用计数/泄漏检测）
- 量化"手写 NIO vs Netty"的差异

## 功能需求

1. **核心组件对照（netty-notes.md）**
   - EventLoopGroup（boss/worker）↔ 手写 Selector 循环；ChannelPipeline ↔ 事件处理链；ByteBuf ↔ ByteBuffer（读写指针分离/池化/引用计数——与 flip 时代的对比）
   - Reactor 线程模型三形态在 Netty 中的落点（复用 08-09/10）
2. **Echo 服务重写（NettyEchoServer.java）**
   - 与 07-nio-selector 的手写版对照：代码量/功能/稳定性——粘包用 LineBasedFrameDecoder/DelimiterBasedFrameDecoder/LengthFieldBasedFrameDecoder 解决（复用 08-05 实验场景）
3. **KV 服务重写（NettyKvServer.java）**
   - 对照 08-09 的手写版：IO 线程与业务线程分离（EventLoop + 业务线程池）、写半包处理、空闲检测 IdleStateHandler 心跳
4. **内存管理实验（netty-lab.md）**
   - 引用计数：忘记 release 的泄漏复现（-Dio.netty.leakDetection.level=paranoid 证据）
   - 池化与非池化的性能对比；小消息批量的成本
5. **量化对比**
   - 手写 NIO vs Netty：代码行数/功能完备性/正确性风险——结论写进 netty-notes.md

## 输入

- 08-05~10 的手写实现（作为对照与复用）
- Netty 4.1.x（版本固定）

## 输出

- Netty 双服务、对照实验、笔记

## 约束

1. 版本锁定 4.1.x；泄漏检测 paranoid 模式仅实验期开启（生产为 SIMPLE）
2. 业务逻辑必须移出 EventLoop（复用 08-09 的线程分离纪律）
3. 对照实验控制变量：同一协议、同一数据量

## 性能要求

- Netty 版 KV 服务：100 并发 1000 请求成功率 100%，P95 ≤20ms（本地）
- Echo 长连接 1000 并发稳定（对照 08-07 场景）

## 异常情况

- ByteBuf 引用计数错误的泄漏/重复释放两类事故复现
- 解码器选择错误导致的解析失败案例
- EventLoop 内执行阻塞任务的排查（复用 05-03 的阻塞检测）

## 验收标准

1. 组件映射笔记准确（手写概念→Netty 概念）
2. 双服务全功能（解码/心跳/线程分离）
3. 泄漏复现与检测证据齐全
4. 量化对比数据完整
5. 性能达标

## 测试要求

1. 粘包解码用例（复用 08-05 场景）
2. 泄漏检测截图
3. 压测对照数据

## 交付要求

1. `NettyEchoServer.java`、`NettyKvServer.java` + 客户端
2. `netty-notes.md`、`netty-lab.md`
3. 对照存档

## 提示

- Netty 的组件翻译表：EventLoop=你的 Selector 循环线程、Pipeline=你的消息处理 if-else 链、ByteBuf=升级版 ByteBuffer、解码器=你的半包处理——手写过一遍再学，全是旧相识
- 引用计数是 Netty 的内存纪律：retain/release 必须配对——泄漏检测开 paranoid 就能抓现行（呼应 05-06 三拍法）
- "Netty 为什么快"的答案不在 Netty 在 NIO：epoll + 线程模型 + 池化——手写版的每一点痛都是它的优化点
- 生产级长连接服务的四件套（解码/心跳/线程分离/优雅停机）在 Netty 里有现成组件——对照你手写时缺的哪几件
