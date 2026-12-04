# Netty

## 学习目标
- 理解 Netty 核心组件（EventLoop/Channel/Pipeline/ByteBuf）与手写 NIO 的映射
- 用 Netty 实现可靠的 Echo 与 KV 服务（解码器/心跳/业务线程池）
- 处理 ByteBuf 的内存管理（池化/引用计数/泄漏检测）
- 量化"手写 NIO vs Netty"的差异
