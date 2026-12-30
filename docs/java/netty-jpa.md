---
title: Netty 网络编程与 JPA/Hibernate 持久化进阶
updated: '2026-12-30'
description: Netty Reactor 模型、EventLoop、ByteBuf 池化与引用计数、Pipeline 编解码与粘包处理；JPA/Hibernate 持久化上下文、一级缓存、脏检查、懒加载与 N+1、锁与批量操作进阶。
---

基础集合与 BIO/NIO 概念见 [Java 核心笔记](/java/core#io-nio)，MySQL 索引与 MVCC 见 [Spring 与数据库笔记](/java/spring-data#mysql-mvcc)。本文聚焦两个高频进阶方向：基于事件循环的高性能网络框架 Netty，以及 ORM 规范实现 JPA/Hibernate 的状态管理与性能调优。

## Netty 核心架构与 EventLoop 模型 {#netty-architecture}

### 为什么 Netty 比原生 NIO 与 Tomcat BIO 更适合高并发网络服务

原生 Java NIO 直接编程存在四类工程难题：`Selector` 空轮询导致的 CPU 100% Bug（Linux epoll 早期实现缺陷）、`ByteBuffer` 读写模式切换（`flip()` / `clear()`）繁琐且易错、半包/粘包必须自行维护缓冲队列、断连与异常时通道清理繁琐。Netty 在 NIO 之上封装了事件驱动框架，并提供 native epoll（Linux）/ kqueue（macOS）传输实现，减少 JNI 上下文切换并支持 `TCP_QUICKACK`、`TCP_CORK` 等原生参数。

典型 Netty 服务端采用**主从 Reactor 多线程模型**：

```text
                 +-------------------------------+
 TCP 连接请求 -->| bossGroup (NioEventLoopGroup) |  只负责 accept() 连接
                 +---------------+---------------+
                                 | register
                                 v
       +---------------------------------------------------+
       | workerGroup (NioEventLoopGroup, 默认 2*CPU 核数)   |
       |   EventLoop-1 --> Channel A, Channel C, Channel E |  一个 EventLoop 绑定固定线程，
       |   EventLoop-2 --> Channel B, Channel D             |  串行执行该 Channel 的所有事件与任务
       +---------------------------------------------------+
                                 |
                                 v
                 ChannelPipeline: Handler1 -> Handler2 -> ...
```

核心组件职责对照：

| 组件 | 作用 | 关键细节 |
| --- | --- | --- |
| `EventLoopGroup` | 一组 `EventLoop` 的集合（本质是多线程事件循环池） | 继承 `ScheduledExecutorService` 与 `EventExecutorGroup` |
| `EventLoop` | 单线程执行器，内部维护一个 `Selector` 和 `taskQueue` / `scheduledTaskQueue` | **一个 `Channel` 生命周期内只注册到一个 `EventLoop`**，因此同连接业务无需加锁 |
| `Channel` | 网络连接抽象（`NioSocketChannel`、`NioServerSocketChannel`） | 每个 `Channel` 持有唯一的 `ChannelPipeline` 和 `ChannelConfig` |
| `ChannelPipeline` | 双向链表式拦截器链，节点为 `ChannelHandlerContext` | Inbound 事件从头向尾传播，Outbound 事件（write/flush/connect）从尾向头传播 |
| `ChannelFuture` | 异步操作结果句柄 | Netty I/O 默认异步，立即返回；通过 `addListener` 或 `sync()` 获取完成通知 |

### EventLoop 内部循环与任务调度源码逻辑

`SingleThreadEventExecutor` 保证所有任务都在同一个线程中执行；`NioEventLoop.run()` 的核心循环只做三件事：

1. `selectStrategy.calculateStrategy(...)`：如果 `taskQueue` 非空则执行非阻塞 `selectNow()`，否则执行阻塞 `select(timeout)` 并处理定时唤醒防「饿死 I/O」。
2. `processSelectedKeys()`：遍历就绪 `SelectionKey`，调用 `unsafe.read()` / `unsafe.finishConnect()` 触发 Pipeline Inbound 事件。
3. `runAllTasks(ioRatio)`：按 I/O 与任务时间比例（默认 `ioRatio = 50`，即 I/O 与任务各执行最多同等时长预算）执行普通任务队列与到期的定时任务。

```java
public final class NettyServerBootstrap {
    public static void main(String[] args) throws Exception {
        EventLoopGroup bossGroup = new NioEventLoopGroup(1);
        EventLoopGroup workerGroup = new NioEventLoopGroup();
        try {
            ServerBootstrap b = new ServerBootstrap();
            b.group(bossGroup, workerGroup)
             .channel(NioServerSocketChannel.class) // Linux 可换 EpollServerSocketChannel
             .option(ChannelOption.SO_BACKLOG, 1024)       // 全连接队列长度（配合系统 somaxconn）
             .option(ChannelOption.SO_REUSEADDR, true)
             .childOption(ChannelOption.TCP_NODELAY, true) // 关闭 Nagle 算法，降低小包延迟
             .childOption(ChannelOption.SO_KEEPALIVE, true)
             .childHandler(new ChannelInitializer<SocketChannel>() {
                 @Override
                 protected void initChannel(SocketChannel ch) {
                     ch.pipeline().addLast(new IdleStateHandler(60, 30, 0));
                     ch.pipeline().addLast(new LengthFieldBasedFrameDecoder(1024 * 1024, 0, 4, 0, 4));
                     ch.pipeline().addLast(new LengthFieldPrepender(4));
                     ch.pipeline().addLast(new StringDecoder(StandardCharsets.UTF_8));
                     ch.pipeline().addLast(new StringEncoder(StandardCharsets.UTF_8));
                     ch.pipeline().addLast(new BusinessHandler());
                 }
             });
            ChannelFuture f = b.bind(9000).sync();
            f.channel().closeFuture().sync();
        } finally {
            bossGroup.shutdownGracefully();
            workerGroup.shutdownGracefully();
        }
    }
}
```

> 注意：`bossGroup` 只处理 `OP_ACCEPT`，一个线程通常足够；把耗时业务（DB 查询、RPC）直接写在 `ChannelInboundHandler` 的 `channelRead` 里会阻塞整个 `EventLoop` 上的所有连接，必须投递到独立的业务线程池或 `DefaultEventExecutorGroup`。

## Netty ByteBuf、Pipeline 与编解码器 {#netty-pipeline}

### ByteBuf 双指针结构与零拷贝优势

`ByteBuf` 摒弃了 JDK `ByteBuffer` 的读写共用 `position` 设计，拆分为 `readerIndex` 与 `writerIndex`：

```text
+------+---------------------+-------------------+------------------+
| 废弃 |      可读区域        |      可写区域      |    容量边界外     |
+------+---------------------+-------------------+------------------+
0   readerIndex         writerIndex         capacity
```

- 读数据：`readBytes()`、`readInt()` 自动后移 `readerIndex`；`getBytes()` 只读不移动索引。
- 写数据：`writeBytes()`、`writeInt()` 自动后移 `writerIndex`；空间不足时自动扩容（最大不超过 `maxCapacity`）。
- `markReaderIndex()` / `resetReaderIndex()`：支持回退重读，解决半包解码时把不完整字节消费掉的问题。
- 分类：堆内存（`HeapByteBuf`，便于纯 Java 数组交互但网络写出需拷贝到 Direct 缓冲） vs 直接内存（`DirectByteBuf`，零拷贝 I/O 快）；池化（`PooledByteBuf`） vs 非池化。通过 `ByteBufAllocator.DEFAULT` 分配，Linux 64 位 JDK 默认开启池化直接内存。

### Pipeline 事件传播与编解码器源码要点

`ChannelHandler` 通过 `@Sharable` 标记是否可被多个 Pipeline 共享。未标记 `@Sharable` 的 `ChannelInboundHandlerAdapter`（如自带状态计数器或 `ByteToMessageDecoder` 子类）若被多个 `Channel` 共用会抛出异常，因为 `ByteToMessageDecoder` 内部持有当前累积的 `cumulation` 缓冲区。

解码器核心机制对比：

| 解码器 | 适用场景 | 关键机制 |
| --- | --- | --- |
| `ByteToMessageDecoder` | 自定义协议拆包基类 | 继承它实现 `decode(ctx, in, out)`；半包时 `out` 为空则框架自动回滚 `readerIndex` 并保留剩余字节到下次 `channelRead` |
| `MessageToMessageDecoder<I>` | 已解码对象之间的二次转换（如 String -> DTO） | 无需关心半包，直接转换 List |
| `DelimiterBasedFrameDecoder` | 特定分隔符协议（如换行符 `\r\n`） | 内部搜索分隔符位置，找不到且超长则抛 `TooLongFrameException` |
| `LengthFieldBasedFrameDecoder` | 长度字段前缀协议（生产最常用） | 参数：`maxFrameLength, lengthFieldOffset, lengthFieldLength, lengthAdjustment, initialBytesToStrip` |
| `ByteToMessageCodec` / `MessageToMessageCodec` | 同时需要 encode 和 decode | 成对编写，注意 Outbound 与 Inbound 顺序 |

自定义私有协议编解码器示例（魔数 + 版本 + 序列化类型 + 长度 + JSON/Protobuf 载荷）：

```java
public final class ProtocolCodec {
    private static final int MAGIC = 0xCAFEBABE;

    public static class FrameDecoder extends LengthFieldBasedFrameDecoder {
        public FrameDecoder() {
            // 最大包 8MB，长度字段偏移 8（4 魔数 + 1 版本 + 1 类型 + 2 预留），长度占 4 字节
            super(8 * 1024 * 1024, 8, 4, 0, 12);
        }

        @Override
        protected Object decode(ChannelHandlerContext ctx, ByteBuf in) throws Exception {
            ByteBuf frame = (ByteBuf) super.decode(ctx, in);
            if (frame == null) return null;
            if (frame.readInt() != MAGIC) {
                ctx.close(); // 非法魔数直接关闭连接，防止脏数据占用资源
                return null;
            }
            byte version = frame.readByte();
            byte serializerType = frame.readByte();
            frame.skipBytes(2);
            byte[] payload = new byte[frame.readableBytes()];
            frame.readBytes(payload);
            frame.release(); // 堆外/池化帧解码后手动释放引用
            return new ProtocolMessage(version, serializerType, payload);
        }
    }

    public static class FrameEncoder extends MessageToByteEncoder<ProtocolMessage> {
        @Override
        protected void encode(ChannelHandlerContext ctx, ProtocolMessage msg, ByteBuf out) {
            out.writeInt(MAGIC)
               .writeByte(msg.version())
               .writeByte(msg.serializerType())
               .writeShort(0)
               .writeInt(msg.payload().length)
               .writeBytes(msg.payload());
        }
    }

    public record ProtocolMessage(byte version, byte serializerType, byte[] payload) {}
}
```

## Netty 粘包拆包、空闲检测与优雅关闭 {#netty-production}

### 粘包与半包产生的底层原因

TCP 是字节流协议，无消息边界：
- **粘包**：发送端两次 `write` 的小包被 Nagle 算法合并成一个 TCP 段发出，或接收端一次 `read` 读到了多个应用层报文。
- **半包（拆包）**：单个应用层报文超过 MSS（常见 1460 字节）被 IP/TCP 层分片，或发送缓冲区不足分多次写，接收端一次只读到一部分。
- Netty 的 `ByteToMessageDecoder` 与 `LengthFieldBasedFrameDecoder` 在应用层维护累积缓冲（cumulation），只有凑够完整帧长度才向下投递。

### 心跳、空闲检测与重连设计

仅靠 TCP `SO_KEEPALIVE` 默认 2 小时才探测，无法发现中间 NAT 会话过期或对端假死，应用层心跳必不可少。`IdleStateHandler` 三个参数分别为 `readerIdleTimeSeconds`、`writerIdleTimeSeconds`、`allIdleTimeSeconds`：

```java
@ChannelHandler.Sharable
public class HeartbeatHandler extends ChannelInboundHandlerAdapter {
    private static final ByteBuf HEARTBEAT = Unpooled.wrappedBuffer("PING".getBytes(StandardCharsets.UTF_8));

    @Override
    public void userEventTriggered(ChannelHandlerContext ctx, Object evt) throws Exception {
        if (evt instanceof IdleStateEvent e) {
            if (e.state() == IdleState.READER_IDLE) {
                // 读空闲：一段时间内服务端没收到客户端任何字节（含业务包），判定连接假死
                System.out.println("长时间未收到客户端数据，关闭连接: " + ctx.channel().remoteAddress());
                ctx.close();
            } else if (e.state() == IdleState.WRITER_IDLE) {
                // 写空闲：服务端长时间未发送数据，主动发送心跳保活 NAT 映射
                ctx.writeAndFlush(HEARTBEAT.retainedDuplicate()).addListener(ChannelFutureListener.CLOSE_ON_FAILURE);
            }
        } else {
            super.userEventTriggered(ctx, evt);
        }
    }

    @Override
    public void channelRead(ChannelHandlerContext ctx, Object msg) {
        if (msg instanceof ByteBuf buf) {
            // 业务侧主动忽略 PING 帧，注意只读不释放调用方责任需明确：SimpleChannelInboundHandler 会自动释放
        }
        ctx.fireChannelRead(msg);
    }
}
```

优雅停机（Graceful Shutdown）要点：
1. `channel.close()` 只是关闭单条连接并触发异步关闭 future。
2. 停止接入新连接：`serverChannel.close()`。
3. 拒绝或拒绝新任务并刷出残留写缓冲：`workerGroup.shutdownGracefully(quietPeriod, timeout, TimeUnit.SECONDS)`，默认 quietPeriod 为 2 秒（静默期内无新任务提交才彻底退出线程）。
4. 配合 Spring 容器销毁：在 `@PreDestroy` 或 SmartLifecycle `stop()` 中执行 `future.syncUninterruptibly()`。

## Netty 内存管理：池化 ByteBuf 与引用计数 {#netty-memory}

### 池化内存与jemalloc 分配策略

高并发网络编程频繁创建/销毁缓冲区会加剧 GC 与系统调用。Netty 引入 `PooledByteBufAllocator`（参考 jemalloc 思想）：
- 预分配大块 **Arena**（默认 16MB），线程绑定固定 Arena 减少多线程锁竞争。
- 内存按大小分级管理：Tiny（<512B，按 16B 递增，Subpage 管理）、Small（512B~4KB）、Normal（4KB~16MB 按 Chunk 分配）、Huge（>Chunk 大小，直接非池化分配，JDK 默认 PoolThreadCache 不缓存 Huge）。
- **ThreadLocal Cache（PoolThreadCache）**：线程释放小内存块时不直接回 Arena，而是缓存在线程本地，下次同线程分配直接复用。若线程销毁未清理缓存会造成内存滞留，Netty 通过 `FastThreadLocal` 与 `DefaultThreadFactory` 在 `EventLoop` 退出时兜底清理。

### 引用计数泄漏定位与常见误区

`ByteBuf` 实现 `ReferenceCounted`，`retain()` 加引用、`release()` 减引用，计数归 0 时回收底层内存。JVM 无法感知堆外内存是否还被 ByteBuf 引用，只靠 GC 回收 DirectByteBuf  cleaner 滞后，忘记 `release()` 会快速耗尽 `-XX:MaxDirectMemorySize`。

泄露排查参数与责任链：
- `-Dio.netty.leakDetection.level=advanced`（可选 `disabled` / `simple`（默认，1% 采样） / `advanced`（采样 + 记录访问轨迹） / `paranoid`（每次都检测，仅压测用））。日志出现 `LEAK: ByteBuf.release() was not called before it's garbage-collected` 时，`advanced` 级别会给出最后一次 `retain`/`touch` 的调用栈。
- **谁负责释放**：`ChannelPipeline` 中如果 Handler 继承 `ChannelInboundHandlerAdapter` 并消费了消息（不调 `fireChannelRead` 传递下去），必须自己 `release`；如果调用了 `ctx.fireChannelRead(msg)`，由下一个 Handler 负责。继承 `SimpleChannelInboundHandler<T>` 时，框架在 `channelRead0` 执行完后**自动释放 `msg`**（若需异步队列留存则必须先 `retain()` 或复制副本）。
- 写操作 `ctx.write(msg)` 成功后由 Netty 释放；若 `write` 失败或队列已满被拒绝，仍需检查并释放未消费的缓冲区。

## JPA 与 Hibernate 架构、实体生命周期 {#jpa-lifecycle}

### JPA、Hibernate 与 Spring Data JPA 的关系

- **JPA（Jakarta Persistence API）**：规范与注解标准（`@Entity`、`@Id`、`@OneToMany` 等），本身不能运行。
- **Hibernate ORM**：JPA 的主流实现（Boot 3 对应 Hibernate 6.x，Boot 4 对应 Hibernate 7.x）。内部核心是 `SessionFactory`（对应 `EntityManagerFactory`，重量级、线程安全、应用级单例）与 `Session`（对应 `EntityManager`，轻量级、非线程安全、绑定一次持久化上下文）。
- **Spring Data JPA**：在 `EntityManager` 之上再封装 `JpaRepository` 接口，提供方法名派生查询、`JpaSpecificationExecutor` 动态条件、审计与分页。Spring Boot 中 `EntityManager` 通过 `SharedEntityManagerCreator` 创建线程安全的代理，按当前事务绑定真实的底层 `EntityManager`（事务同步 `TransactionSynchronizationManager`）。

### 实体四种状态与生命周期流转

| 状态（State） | 特征 | 内存与数据库关系 |
| --- | --- | --- |
| 瞬时态（Transient） | 刚 `new` 出来，无 `@Id` 或 `@Id` 未持久化，不在 `Persistence Context` 中 | 修改不触发 SQL；JVM 回收即消失 |
| 托管态/持久态（Managed / Persistent） | 通过 `persist()`、`find()` 或 JPQL 查询加载，且当前 `EntityManager` 未关闭 | 位于一级缓存，Hibernate 追踪其快照（Snapshot），事务提交/flush 时自动脏检查更新 |
| 游离态（Detached） | 曾经有过持久化标识，`EntityManager` 关闭、`clear()`、`detach()` 或事务结束后脱离上下文 | 对象还在内存中但修改不会被自动同步；重新 `merge()` 可回到托管态 |
| 移除态（Removed） | 调用了 `remove()`，尚未 flush | 仍在缓存或待删队列中，flush 时执行 DELETE，之后变回瞬时态 |

```text
 new User() --persist()--> Managed --commit/flush--> [DB UPDATE/INSERT]
    ^                        |  ^
    |                        |  +---- find()/refresh() ---- [DB SELECT]
    |                  clear()/close()/事务外
    |                        v
  remove()               Detached --merge()--> Managed (返回新托管实例!)
    |                        ^
    +--- flush 后 Removed ----+
```

**关键坑点**：`entityManager.merge(detached)` 的返回值才是新的托管对象，传入的 `detached` 原对象仍是游离态！很多代码写 `merge(user); user.setName(...)` 导致后续修改丢失。`persist()` 用于新对象，若对游离对象调用 `persist` 会抛 `EntityExistsException` 或 `PersistentObjectException`。

## 一级缓存、脏检查与持久化上下文 {#jpa-persistence-context}

### 一级缓存（Persistence Context / First-Level Cache）

一级缓存是 `EntityManager` 内部的 `Map<EntityKey, Object>`（Hibernate 中为 `StatefulPersistenceContext.entitiesByKey`），**默认强制开启且不可关闭**，生命周期与当前持久化上下文一致（Spring 环境下默认与事务边界一致）。

- 作用范围：`find()` / `getReference()` 查询同一 `@Id` 实体时，第一次查库后放入缓存，第二次直接返回**同一个 Java 引用**（`obj1 == obj2` 为 `true`）。JPQL 查询不走一级缓存直接跳过查库——JPQL 每次都会执行 SQL，再把返回结果按主键与一级缓存合并。
- 脏检查（Dirty Checking）：加载托管实体时，Hibernate 同时保存一份加载时刻的属性快照（`Loaded State`）。`flush` 时对比当前实体属性与快照是否一致，不同则生成 `UPDATE`。
- **Flush 触发时机**（不只是 commit）：
  1. 事务提交前自动 `flush`；
  2. 执行 JPQL / Criteria 查询前，若查询涉及已脏改的表，Hibernate 为保证查询结果一致会先自动 `flush`（FlushModeType.AUTO）；
  3. 显式调用 `flush()`。
- **一级缓存误区**：一级缓存只在同一事务/同一 `EntityManager` 内有效。Spring MVC 若开启 OpenEntityManagerInView（默认 `spring.jpa.open-in-view=true`），整个请求共用一个 `EntityManager`，跨 Controller 和 Service 的非事务查询也会命中一级缓存并延长连接持有时间，高并发场景建议关闭（设为 `false`），代价是游离态懒加载问题会更早暴露。

### 脏检查带来的批量更新放大问题

```java
@Transactional
public void updateScores(List<Long> ids) {
    List<Student> list = studentRepository.findAllById(ids); // 1000 条记录进入一级缓存
    for (Student s : list) {
        s.setScore(s.getScore() + 1); // 仅修改托管字段，不手动调 save()
    }
} // 事务提交 flush：Hibernate 生成 1000 条单条 UPDATE 语句！
```

解决大批量更新的两个手段：
1. JDBC 批量参数：配置 `spring.jpa.properties.hibernate.jdbc.batch_size=50` 和 `hibernate.order_inserts=true` / `order_updates=true`，底层用 `PreparedStatement.addBatch()` 合并发送（MySQL 驱动 URL 仍需加 `rewriteBatchedStatements=true` 才真正合并成多值 INSERT 或批量包）。注意：**实体类必须有 `@GeneratedValue(strategy = GenerationType.IDENTITY)` 时 Hibernate 会禁用 insert 批量**，因为必须逐条拿回自增主键。
2. JPQL 批量 DML：`@Modifying @Query("UPDATE Student s SET s.score = s.score + 1 WHERE s.id IN :ids")`，直接一条 SQL 下推数据库。**副作用是绕过一级缓存与脏检查**，同上下文已加载的旧实体仍是旧值，需加 `clearAutomatically = true` 清空一级缓存。

## JPA 懒加载、N+1 问题与解决方案 {#jpa-n-plus-one}

### 懒加载实现原理与 LazyInitializationException

Hibernate 通过字节码增强（ByteBuddy）为实体生成子类代理（Proxy）实现懒加载：
- `@ManyToOne(fetch = FetchType.LAZY)`：字段持有的是关联实体的**代理对象**（`org.hibernate.proxy.Proxy`），只有调用其非 `id` 字段的 getter 时才触发 SQL 初始化（访问 `getId()` 不触发初始化，因为外键列已在代理中持有）。
- 集合字段（`@OneToMany` / `@ManyToMany`）：字段类型为 `PersistentBag` / `PersistentSet` 包装类，首次遍历 `for (OrderItem item : order.getItems())` 或 `size()` 时触发查询。
- `LazyInitializationException: Could not initialize proxy - no Session`：当实体变成 Detached（事务结束或 `open-in-view=false` 时 Web 层直接序列化实体），代理绑定的 `Session` 已关闭，访问懒加载属性即报错。

**工程准则**：接口返回 DTO（Record）而非直接返回 `@Entity`，在 Service 事务内完成关联数据装配，配合 `@Transactional(readOnly = true)` 控制只读事务资源。Jackson 插件 `jackson-module-hibernate6/7` 虽可序列化时忽略未初始化代理，但容易掩盖性能问题。

### N+1 查询的本质与四种解决方案对比

假设查询 100 个 `Order`，再遍历访问每个 `order.getCustomer().getName()`：执行 1 次查 `Order` + 100 次按 id 查 `Customer` = 101 次 SQL，即 N+1。

| 方案 | 做法 | 优点 | 缺点与适用边界 |
| --- | --- | --- | --- |
| `JOIN FETCH` | JPQL：`SELECT o FROM Order o JOIN FETCH o.customer` | 一次 SQL 查出所有关联列，减少网络往返 | 对集合 `JOIN FETCH` 会产生笛卡尔积导致主表数据重复，需加 `DISTINCT`（Hibernate 6 自动去重内存结果但 SQL 仍重复）；一个实体**只能 fetch join 一个 List 集合**（MultipleBagFetchException），多集合需用 Set 或分批查询 |
| `@EntityGraph` | `@EntityGraph(attributePaths = {"customer", "items"})` 声明在 Repository 方法上 | 声明式，无需手写 JPQL，支持命名图动态切换 | 本质编译为 LEFT JOIN，同样有多 Bag 限制与分页问题 |
| 批量大小 `@BatchSize` | 实体或集合上加 `@BatchSize(size = 50)` | 将 N 次单条查询合并为 `WHERE id IN (?, ?, ..., ?)`，N 次变 `N/50` 次 | 不是彻底消除而是降低次数，仍需配合事务内触发；全局默认 `hibernate.default_batch_fetch_size=50` 强烈推荐开启 |
| DTO 投影查询 | JPQL `SELECT new com.x.OrderDto(o.id, c.name) FROM Order o JOIN o.customer c` | 直接构造不可变 DTO，零代理开销，只查需要的列 | 不适合复杂聚合返回图形化对象图，最适合只读列表页 |

```java
public interface OrderRepository extends JpaRepository<Order, Long> {
    // 方式一：EntityGraph 指定关联抓取
    @EntityGraph(attributePaths = {"customer", "items.product"})
    @Query("SELECT DISTINCT o FROM Order o WHERE o.status = :status")
    List<Order> findWithGraphByStatus(@Param("status") String status);

    // 方式二：DTO 投影彻底规避 N+1 与实体管理开销
    @Query("SELECT new com.example.dto.OrderSummary(o.id, c.name, o.totalAmount) " +
           "FROM Order o JOIN o.customer c WHERE o.createTime >= :since")
    List<OrderSummary> findSummariesSince(@Param("since") LocalDateTime since);
}
```

> 多集合分页陷阱：`@OneToMany List` 使用 `join fetch` 后，`Pageable` 分页无法在 SQL 层用 `LIMIT`（否则会把一个订单的多个子项切断），Hibernate 会退化为**内存分页并打印警告 `HHH90003004: firstResult/maxResults specified with collection fetch; applying in memory`**。正确做法：先分页查出主表 ID（`Page<Order>` 不带集合 fetch），再按这批 ID 查关联集合，在内存组装。

## JPA 关联映射、继承策略与二级缓存 {#jpa-mapping}

### 关联方向与外键归属（owner 端）

JPA 关联维护的核心规则：**外键只归 `mappedBy` 指向的对方（非 owning side）管理**。

| 关联 | 配置要点 | 常见踩坑 |
| --- | --- | --- |
| `@ManyToOne` / `@OneToOne`（单向） | 外键在 Many 端（一方）的表上，`@JoinColumn(name = "customer_id")` 写在持有外键的一侧 | `@OneToOne` 不加 `mappedBy` 会额外创建中间关联表或双向冗余外键 |
| `@OneToMany`（双向） | 多端 `@ManyToOne` 为 owner，一端 `@OneToMany(mappedBy = "order")` | 只调用 `order.getItems().add(item)` 而忘记 `item.setOrder(order)`，插入子表时 `order_id` 为 NULL |
| `@ManyToMany` | `@JoinTable(name = "student_course", joinColumns = ..., inverseJoinColumns = ...)` | 生产环境慎用直接多对多（无法给中间表加额外列如分数、创建时间），推荐拆成两个一对多（`StudentCourse` 中间实体） |
| 级联与孤儿删除 | `cascade = CascadeType.ALL` 或精确声明 `PERSIST, MERGE`；`orphanRemoval = true` 表示从父集合移除子项即 DELETE | 对 `@ManyToOne` 滥用 `CascadeType.REMOVE` 会误删父记录；删除父对象后子对象代理残留需同步清集合 |

推荐使用工具方法维护双向引用一致性：

```java
public void addItem(OrderItem item) {
    items.add(item);
    item.setOrder(this); // 两侧同时维护，owner 端 order 字段才会写入外键
}
```

### 继承映射策略（InheritanceType）

| 策略 | 表结构 | 优点 | 缺点 |
| --- | --- | --- | --- |
| `SINGLE_TABLE`（默认） | 所有子类一张表，多一列 `DTYPE` 鉴别器 | 查询无需 JOIN，插入单表快 | 子类非空字段在 DB 层不能加 `NOT NULL` 约束；字段膨胀稀疏 |
| `JOINED` | 父类表 + 每个子类一张子表（主键即外键） | 符合范式、字段可空约束完整 | 查询需多表 JOIN，多态查询需 UNION/LEFT JOIN，插入写两表 |
| `TABLE_PER_CLASS` | 无父表，每个具体子类各自完整一张表 | 单类查询直接查本表 | 多态查询生成 SQL `UNION ALL`，`GenerationType.IDENTITY` 不可用（主键冲突风险） |

### 二级缓存与查询缓存（谨慎启用）

- 二级缓存（L2 Cache，由 SessionFactory 级别共享，如 Ehcache、Caffeine、Infinispan）：跨事务缓存实体，需开启 `hibernate.cache.use_second_level_cache=true`、配置 `hibernate.cache.region.factory_class` 并在实体标 `@Cache(usage = CacheConcurrencyStrategy.READ_WRITE)`。
- 注意：L2 缓存的是**实体 ID 和字段散列值（非完整对象引用）**，每次命中需要按快照重建对象；关联集合和 `@OneToMany` 默认不缓存，查询列表（JPQL）默认也不走 L2 除非开启 `hibernate.cache.use_query_cache` 且显式 `setHint("org.hibernate.cacheable", true)`。高频写实体开 L2 反而降低性能并增加一致性复杂度，绝大多数场景优先靠数据库缓冲池与 Redis 业务缓存。

## JPA 事务、锁机制与 Hibernate 踩坑清单 {#jpa-locking-pitfalls}

### 乐观锁与悲观锁

- **乐观锁**：实体加 `@Version private Long version;`（建议用 Long 而非 int 防溢出）。更新 SQL 自动变为 `UPDATE t SET ..., version = version + 1 WHERE id = ? AND version = ?`，影响行数为 0 时抛出 `OptimisticLockException`（Spring 包装为 `OptimisticLockingFailureException`）。适合冲突较少的业务（商品资料修改）。手工重试需注意：`@Transactional` 方法抛异常后当前事务已标记 rollback-only，重试必须在新事务中重新加载实体。
- **悲观锁**：Repository 查询方法加 `@Lock(LockModeType.PESSIMISTIC_WRITE)`（底层 `SELECT ... FOR UPDATE`）或 `PESSIMISTIC_READ`（`FOR SHARE`）。必须运行在事务内，超时参数 `jakarta.persistence.lock.timeout`（毫秒，MySQL InnoDB 支持）。
- 锁模式补充：`PESSIMISTIC_WRITE` 加 `LockOptions.skipLocked()`（`@QueryHints(@QueryHint(name = "jakarta.persistence.lock.timeout", value = "-2"))` 或 `LockModeType` 配合 Hibernate `LockOptions`）可用于多消费者抢占任务队列场景（跳过已被其他事务锁住的行，类似 `FOR UPDATE SKIP LOCKED`）。

### 高频踩坑速查表

| 现象 | 根因 | 解决方案 |
| --- | --- | --- |
| `StackOverflowError` 在 `toString()` / `equals()` / `hashCode()` | Lombok `@Data` 默认生成包含双向关联集合的 `equals/hashCode/toString`，双向遍历死循环或触发懒加载 SQL | 实体上只用 `@Getter @Setter`，`@EqualsAndHashCode(onlyExplicitlyIncluded = true)` 指定业务唯一键或仅用 `id`（注意未持久化前 id 为 null 问题），`@ToString.Exclude` 排除集合 |
| `insert` 前执行了一条意外的 `select` | 使用 `@GeneratedValue(strategy = GenerationType.TABLE)` 或用 `merge()` 时 `id` 手动赋了值 | 自增主键用 `IDENTITY`；新对象 `id` 保持 null，配合 `Persistable` 或 `@Version` 让 Spring Data 判断是 `isNew` 从而走 `persist` 而非 `merge` |
| 更新了实体但 DB 没变 | ① 方法没加 `@Transactional`（自动 flush 依赖事务提交）；② 对象是 `new` 出来或 `find` 后已 `clear()` 的游离态；③ 字段名写错或改的是游离对象副本 | 确保 Service 写方法事务覆盖加载与修改，确认操作的是 `findById` 返回的托管引用 |
| `save()` 内部报 `StaleObjectStateException` 或多余 update | Spring Data `save()` 对非新对象先 `select` 再 `merge`，游离对象即使没改字段也可能触发更新 | 直接在已有托管实体上 setter，或业务层显式区分新增（`persist`）与修改 |
| OSIV（OpenEntityManagerInView）导致 DB 连接耗尽 | 默认 `spring.jpa.open-in-view=true` 在 Controller 视图渲染阶段才释放连接，慢 JSON 序列化拖垮连接池 | 配置 `spring.jpa.open-in-view: false`，DTO 在 Service 内组装完再返回 |
| 枚举映射报错或存成序号改枚举顺序后数据错乱 | `@Enumerated(EnumType.ORDINAL)` 把序号存库，一旦调整枚举声明顺序老数据含义全错 | 强制使用 `@Enumerated(EnumType.STRING)` 或实现 `AttributeConverter` 映射业务码 |
