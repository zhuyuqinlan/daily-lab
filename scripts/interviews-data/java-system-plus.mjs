// Java 进阶生态与微服务云原生补充题库（ESM）
// 每题包含「参考答案」「原理剖析」与可运行/可参考代码块，关联真实 roadmap 知识点与显式英文锚点笔记。

export const sets = [
  {
    slug: 'java-ecosystem-plus',
    title: 'Java 进阶生态：Netty、JPA、测试与 Java 25 / Boot 4',
    category: 'java',
    description: '聚焦 Netty 网络编程与 ByteBuf 内存管理、JPA/Hibernate 持久化上下文与 N+1、JUnit 6 / Mockito / Testcontainers 测试体系、Java 25 LTS 与 Spring Boot 4 新特性的高频进阶题。',
    questions: [
      {
        id: 'jec-netty-eventloop',
        question: 'Netty 的主从 Reactor 模型是怎么工作的？为什么一个 Channel 只绑定一个 EventLoop，耗时业务直接写在 channelRead 里有什么后果？',
        tags: ['Netty', 'EventLoop', 'Reactor', '并发模型'],
        difficulty: '高频',
        answer: `### 参考答案
- **主从 Reactor 分工**：Netty 服务端通过两个 \`EventLoopGroup\` 协作。\`bossGroup\`（通常 1 个线程即可）只处理 \`OP_ACCEPT\` 接受新的 TCP 连接；连接 accept 成功后，把对应的 \`SocketChannel\` 注册（register）到 \`workerGroup\` 中选出的某一个 \`EventLoop\` 上，后续该连接的所有读写（\`OP_READ\` / \`OP_WRITE\`）事件和定时任务都由这一个 EventLoop 负责。
- **一个 Channel 只绑定一个 EventLoop 的原因**：保证该 Channel 上的所有 I/O 事件、Pipeline 回调、用户通过 \`ctx.executor().execute()\` 提交的任务都在**同一个固定线程**里严格串行执行。这样业务 Handler 内部针对单连接状态（如累积半包缓冲区、编解码上下文、会话计数器）操作时**不需要加任何同步锁**，避免多线程并发读写同一个连接状态导致数据错乱。
- **耗时业务直接写在 \`channelRead\` 里的后果**：一个 worker EventLoop 通常绑定数千个 Channel。如果在 \`channelRead\` 里同步查 MySQL（耗时 100ms）或远程 RPC 阻塞 500ms，当前 EventLoop 线程会被卡死 100~500ms，期间绑在它上面的**所有连接都停止收包、心跳超时断开、延迟飙升**，整个服务吞吐量雪崩。
- **正确做法**：纯 CPU 极轻操作留在 EventLoop 直接处理；耗时 DB/RPC 操作投递到独立的业务线程池（\`DefaultEventExecutorGroup\` 作为业务 Handler 绑定的执行器，或自建 \`ThreadPoolExecutor\`），异步完成后通过 \`ctx.executor().execute(() -> ctx.writeAndFlush(resp))\` 切回该 Channel 的 EventLoop 线程发送响应，严禁在业务线程池线程中直接并发操作非线程安全的共享状态。

### 原理剖析
NioEventLoop 继承自 SingleThreadEventExecutor，本质是一个维护死循环的单线程任务执行器，内部包含一个 Java Selector 和两个队列（普通 taskQueue 与延迟 scheduledTaskQueue）。它的 run 循环每次迭代依次做三件事：select 选择就绪的 I/O 事件并分发处理（processSelectedKeys）、执行非 I/O 普通任务、执行到期定时任务，并按 ioRatio（默认 50%）平衡 I/O 与任务执行时间。因此 Pipeline 中触发的任何同步阻塞代码都会直接占用这一个线程的事件预算。将业务卸载到独立线程池时还要注意顺序性：如果多个请求并发提交到多线程池，回包顺序可能与请求顺序不一致，若协议要求严格有序，需要按 key（如用户 ID 或 Channel ID）做哈希分发到固定业务队列串行执行。

### 代码示例
\`\`\`java
// 通过 DefaultEventExecutorGroup 把耗时 Handler 从 Netty I/O 线程剥离
private static final EventExecutorGroup BIZ_GROUP = new DefaultEventExecutorGroup(32);

// 在 ChannelInitializer.initChannel 中：编解码 Handler 仍跑在 I/O EventLoop，业务 Handler 指定 BIZ_GROUP
ch.pipeline().addLast("frameDecoder", new LengthFieldBasedFrameDecoder(65536, 0, 4));
// 参数传入 group：该 Handler 的 channelRead/write 回调全部由 BIZ_GROUP 线程执行，不阻塞 I/O 线程
ch.pipeline().addLast(BIZ_GROUP, "bizHandler", new SimpleChannelInboundHandler<String>() {
    @Override
    protected void channelRead0(ChannelHandlerContext ctx, String msg) {
        String result = queryDatabaseAndCompute(msg); // 模拟耗时 50ms 的同步 JDBC 查询，不影响其他连接
        // ctx.writeAndFlush 内部有线程判断：非 EventLoop 线程调用会自动封装任务投递回该 Channel 的 EventLoop 执行！
        ctx.writeAndFlush(result + "\\n");
    }
});
\`\`\``,
        relatedPointIds: ['java-io-nio', 'concurrent-threadpool'],
        relatedDocs: [{ text: 'Netty 架构与 EventLoop 模型', link: '/java/netty-jpa#netty-architecture' }]
      },
      {
        id: 'jec-netty-bytebuf-leak',
        question: 'Netty 的 ByteBuf 为什么要搞双指针和引用计数？出现 Direct memory OOM 或 LEAK 日志怎么排查和释放？半包粘包又是怎么解决的？',
        tags: ['Netty', 'ByteBuf', '引用计数', '粘包半包', '内存泄漏'],
        difficulty: '进阶',
        answer: `### 参考答案
- **双指针设计**：JDK 原生 \`ByteBuffer\` 读写共用一个 \`position\`，切换读必须手动 \`flip()\`、清空重写 \`clear()\`，容易忘记 flip 导致读出 0 字节或覆盖未读数据。Netty \`ByteBuf\` 拆为 \`readerIndex\`（读游标）和 \`writerIndex\`（写游标），天然分离读写边界，并支持 \`mark/reset\` 回退、自动扩容、派生切片（slice/duplicate，共享底层内存但独立索引）。
- **引用计数原因**：Netty 大量使用池化堆外直接内存（\`PooledByteBufAllocator\` + DirectByteBuf）减少 JNI 网络拷贝和 GC。直接内存不受年轻代 GC 及时回收控制（Full GC 才触发 Cleaner 释放），所以用 \`ReferenceCounted\` 引用计数手动管理生命周期：计数归 0 立即归还池化内存块供下次复用。
- **泄漏排查与释放规则**：启动加 \`-Dio.netty.leakDetection.level=advanced\`（生产压测排查用，默认 simple 只 1% 采样无调用栈；paranoid 100% 检测仅压测开）。日志搜 \`LEAK: ByteBuf.release() was not called\` 找到最后访问点栈帧。释放规则：**谁消费谁释放**——继承 \`SimpleChannelInboundHandler<T>\` 框架自动释放；继承 \`ChannelInboundHandlerAdapter\` 若不向下游传递（不调用 \`ctx.fireChannelRead(msg)\`），必须在 finally 中释放；要交给异步队列异步处理必须先 \`msg.retain()\` 或复制成 byte[]。
- **半包粘包根因与解决**：TCP 是面向字节流的协议，没有消息边界，受 MSS 分片、Nagle 算法合并和发送缓冲限制产生粘包/半包。Netty 应用层用 \`ByteToMessageDecoder\` 维护累积缓冲（cumulation）：每次读数据追加到累积区，不够一帧长度就不消费（框架自动回滚 readerIndex），凑够一帧才解析投递。生产常用 \`LengthFieldBasedFrameDecoder\` 在头部携带 4 字节包长字段拆帧，配合最大包长限制防恶意超大包 OOM。

### 原理剖析
Netty 池化分配器借鉴 jemalloc 思想，预分配 16MB 左右的 Arena（线程绑定固定 Arena 减少锁竞争），并按 Tiny（<512B）、Small（512B~4KB）、Normal（4KB~ChunkSize）分级切分内存页，配合线程本地缓存 PoolThreadCache 加速小块分配与回收。ByteBuf 泄漏的本质就是某处 retain/write 后引用计数没有归零，内存块永远标为「已占用」，最终 \`MaxDirectMemorySize\` 被耗尽抛出 \`OutOfMemoryError: Direct buffer memory\`。半包处理之所以不能每次把不完整数据丢掉，是因为 TCP 重传保证字节不丢但应用层单次 read 无边界；ByteToMessageDecoder 在 decode 返回未产出消息时，会用 readerIndex 记录未消费字节位置并 compact/扩容保留这些残留字节，等待下一次 Socket 读事件拼包。

### 代码示例
\`\`\`java
// 1. 继承 SimpleChannelInboundHandler 自动释放 msg，切勿直接传递原 buf 引用
public class SafeMessageHandler extends SimpleChannelInboundHandler<ByteBuf> {
    @Override
    protected void channelRead0(ChannelHandlerContext ctx, ByteBuf msg) {
        byte[] bytes = new byte[msg.readableBytes()];
        msg.readBytes(bytes); // 拷贝出纯 Java 字节数组交给异步业务线程，ByteBuf 出方法即自动释放
        BizExecutor.execute(() -> handleAsync(ctx, bytes));
    }
}

// 2. 长度字段拆帧器配置：最大帧 1MB，偏移 0 处存 4 字节长度，偏移修正 0，跳过前 4 字节长度头直接交给后续 Handler
LengthFieldBasedFrameDecoder frameDecoder =
        new LengthFieldBasedFrameDecoder(1024 * 1024, 0, 4, 0, 4);

// 3. 手动 retain/release 配对示例（自定义持有引用）
ByteBuf buf = ctx.alloc().buffer();
try {
    buf.writeInt(100);
    buf.retain(); // 引用计数从 1 变 2（声明跨作用域继续持有）
    asyncQueue.offer(buf); // 异步消费方处理完后负责 buf.release()（计数 2 -> 1）
} finally {
    buf.release(); // 当前方法释放自己的引用（计数 2 -> 1，未归零所以内存不回收，安全！）
}
\`\`\``,
        relatedPointIds: ['java-io-nio', 'jvm-memory-gc'],
        relatedDocs: [
          { text: 'ByteBuf 与 Pipeline 编解码', link: '/java/netty-jpa#netty-pipeline' },
          { text: 'Netty 池化内存与引用计数', link: '/java/netty-jpa#netty-memory' }
        ]
      },
      {
        id: 'jec-jpa-lifecycle-pc',
        question: 'JPA/Hibernate 实体的四种状态是什么？一级缓存和脏检查在什么时机触发？为什么调了 merge 却不生效、改了字段却没执行 UPDATE？',
        tags: ['JPA', 'Hibernate', '一级缓存', '脏检查', 'merge'],
        difficulty: '高频',
        answer: `### 参考答案
- **四种状态**：
  - 瞬时态（Transient）：\`new\` 出来且无持久化标识、未关联 EntityManager，不入缓存不落库。
  - 托管态（Managed/Persistent）：通过 \`persist\`、\`find\` 或查询加载进当前 \`EntityManager\`（一级缓存）管理的对象，Hibernate 保存其属性快照。
  - 游离态（Detached）：曾有 ID 但当前 EntityManager 已关闭、被 \`clear()\` 或事务结束脱离上下文的实体，修改它不会自动同步数据库。
  - 移除态（Removed）：调用了 \`remove()\` 但尚未 flush 的实体，flush 时执行 DELETE。
- **一级缓存**：EntityManager 内维护的 \`Map<EntityKey, 实体引用>\`，默认不可关闭，生命周期等于持久化上下文（Spring 默认等于事务）。同一事务内两次 \`find(id)\` 返回同一个 Java 实例（\`==\` 成立），第二次不查库；但 **JPQL/HQL 查询每次都会执行 SQL**，只是结果实体会与一级缓存中的同 ID 实例合并去重。
- **脏检查与 Flush 时机**：加载托管实体时保存一份属性快照（Loaded State）。在 **事务 commit 前、执行涉及相关表的 JPQL 查询前（FlushMode.AUTO，为保证查询读到最新值）、或手动调 flush()** 时，Hibernate 遍历一级缓存把当前实体属性与快照对比，不一致才生成 UPDATE SQL 执行。
- **改了没生效 / merge 不生效的原因**：
  1. 没有开启事务（非事务上下文没有自动 flush/commit），或对象是游离态（事务外查出来再 set）。
  2. \`merge(detached)\` **返回的新托管对象**才是被追踪的实例，原参数对象仍是游离态！若写 \`em.merge(user); user.setName("x")\`，后面的修改不会落库，必须写 \`user = em.merge(user); user.setName("x")\` 或先 find 拿托管对象再改。

### 原理剖析
Hibernate 的脏检查（Dirty Checking）之所以能做到只改字段不写 save 就自动 UPDATE，是因为持久化上下文内部（StatefulPersistenceContext）不仅缓存了实体实例，还缓存了加载时的属性数组快照、以及实体关联的加载器与拦截器。Flush 动作触发 ActionQueue 排序（顺序通常为：OrphanRemoval → INSERT（按外键依赖拓扑排序）→ 集合更新/删除 → UPDATE → 集合更新 → DELETE），对实体按主键分批通过 Action 队列执行。对于 IDENTITY 自增主键策略，Hibernate 必须在 persist 时立即执行 INSERT 拿到自增 ID 才能作为一级缓存的 key，因此 persist 不一定等到事务提交才发 SQL（但事务未提交别人仍不可见），而且 IDENTITY 策略会禁用 Hibernate 的 insert 批处理优化。

### 代码示例
\`\`\`java
@Service
public class OrderUpdateService {
    private final EntityManager em;
    public OrderUpdateService(EntityManager em) { this.em = em; }

    @Transactional // 必须加在 Service 方法上保证加载、修改、提交在同一持久化上下文
    public void updateAddress(Long orderId, String newAddr) {
        Order o1 = em.find(Order.class, orderId); // 发 SQL 1 查询，放入一级缓存，记录快照
        Order o2 = em.find(Order.class, orderId); // 命中一级缓存，不发 SQL！o1 == o2 为 true
        o1.setAddress(newAddr);                   // 只改托管对象属性，无需调 save/update

        // 触发 JPQL 查询时，若 Hibernate 检测到 Order 表有脏数据会先自动 flush 保证查询一致性：
        em.createQuery("SELECT COUNT(o) FROM Order o WHERE o.address = :a", Long.class)
          .setParameter("a", newAddr).getSingleResult();
    } // 事务提交时 commit 触发 flush：对比快照发现 address 变了 -> 执行 UPDATE orders SET address=? WHERE id=?

    public void wrongMergeExample(Long id) {
        Order detached = new Order(id); // 手工 new 出来的游离对象
        detached.setTitle("new title");
        // 错法：em.merge(detached); detached.setPrice(BigDecimal.TEN);
        // 正法：接收 merge 返回值后再修改！
        Order managed = em.merge(detached);
        managed.setPrice(new BigDecimal("99.00"));
    }
}
\`\`\``,
        relatedPointIds: ['spring-transaction', 'mybatis-mybatisplus'],
        relatedDocs: [
          { text: 'JPA 实体生命周期', link: '/java/netty-jpa#jpa-lifecycle' },
          { text: '一级缓存与脏检查机制', link: '/java/netty-jpa#jpa-persistence-context' }
        ]
      },
      {
        id: 'jec-jpa-n-plus-one',
        question: 'JPA 的懒加载和 N+1 问题是怎么产生的？JOIN FETCH、@EntityGraph、@BatchSize、DTO 投影怎么选？为什么实体列表直接返回给 Controller 会报错或拖垮性能？',
        tags: ['JPA', 'N+1', '懒加载', 'EntityGraph', 'DTO'],
        difficulty: '高频',
        answer: `### 参考答案
- **N+1 产生原因**：JPQL \`from Order o\` 只查出了 1 张表（主表）的 N 行记录；实体中 \`@ManyToOne(fetch = LAZY)\` 关联的 Customer 是代理对象、\`@OneToMany\` 是包装集合（PersistentBag），代码随后遍历订单访问 \`o.getCustomer().getName()\` 或遍历订单子项时，Hibernate 为每条主表记录单独发起一次关联查询 SQL，执行 1 次主查询 + N 次子查询 = N+1 次数据库往返。甚至 Jackson 在 Controller 返回实体后序列化 JSON 字段时隐式触发 getter，也会连环触发懒加载 SQL。
- **LazyInitializationException**：\`open-in-view=false\` 或事务已提交结束时，实体变成游离态（Detached），代理对象绑定的 Session 已关闭，在 Controller 视图序列化阶段访问懒加载属性直接抛异常。
- **四种解决方案选型**：
  - \`JOIN FETCH\`：一次 SQL 用左连接把关联列查出，适合关联对象（ManyToOne/OneToOne）或单个集合。对**多个 \`List\` 集合并列 fetch join 会抛 \`MultipleBagFetchException\`**（Bag 语义无法判断笛卡尔积中的重复归属）；集合 fetch join 加 \`Pageable\` 分页会退化为**内存分页**（SQL 不用 limit 导致全量拉取数据，日志警告 HHH90003004）。集合 fetch join 还需 \`distinct\` 去重主表行。
  - \`@EntityGraph(attributePaths = {...})\`：声明式写法，本质同样编译为带 fetch join 的 SQL，优缺点与 JOIN FETCH 相同。
  - \`@BatchSize(size = 50)\`（或全局 \`hibernate.default_batch_fetch_size=50\`）：不消除 N+1 次数，但把 N 次单查合并成每次 \`WHERE id IN (?,...,?)\` 批量查，N 次降到 \`ceil(N/50)\` 次，适合跨事务外动态访问关联，但不能解决多次网络解析开销。
  - **DTO 投影查询（只读接口首选）**：JPQL \`SELECT new com.x.OrderSummary(o.id, c.name) FROM Order o JOIN o.customer c\` 直接构造不可变 DTO，只查需要的列，完全不生成代理实体、不进一级缓存做脏检查，性能最好且彻底根治 N+1。
- **规范做法**：Controller 绝不直接返回 \`@Entity\`，关闭 OSIV（\`spring.jpa.open-in-view: false\`），在 Service 事务内查询并用 DTO 组装好结果返回。

### 原理剖析
Hibernate 实现懒加载依赖运行时字节码增强生成代理类（Proxy）：对于 \`@ManyToOne\` 单对象，属性字段里存的是目标实体的代理子类实例，外键值（如 customer_id）已在代理中，所以调 \`getId()\` 不会发 SQL，只有调非 ID 属性 getter 才会回调拦截器去 Session 查库初始化代理；对 \`@OneToMany\` 集合，字段里装的是 Hibernate 自定义的 \`PersistentBag\` 包装对象，首次迭代或调 size() 时触发初始化 SQL。而 \`open-in-view=true\`（Spring Boot 默认）把 EntityManager 的关闭时机推迟到了整个 HTTP 请求结束，导致 Session 贯穿 Controller 渲染，虽然掩盖了 LazyInitializationException，但让数据库连接在整个慢网络响应期间被一直占用，且掩盖了 N+1  SQL 在 Web 层肆意执行的风险。

### 代码示例
\`\`\`java
// DTO 定义（Java 17+ record，不可变，Jackson 直接序列化）
public record OrderSummary(Long orderId, String customerName, BigDecimal totalAmount) {}

public interface OrderRepository extends JpaRepository<Order, Long> {
    // 1. 列表查询走 DTO 投影 + 显式 JOIN，一条 SQL 精确查出所需列，无 N+1、无代理
    @Query("""
        SELECT new com.example.dto.OrderSummary(o.id, c.name, o.totalAmount)
        FROM Order o JOIN o.customer c
        WHERE o.createTime >= :since
        ORDER BY o.createTime DESC
        """)
    List<OrderSummary> findSummaries(@Param("since") LocalDateTime since, Pageable pageable);

    // 2. 确实需要返回托管实体做后续修改时，用 EntityGraph 一次性抓关联对象
    @EntityGraph(attributePaths = {"customer"})
    @Query("SELECT o FROM Order o WHERE o.status = :status")
    List<Order> findWithCustomerByStatus(@Param("status") String status);
}
\`\`\`
\`\`\`yaml
# 推荐全局配置：关闭 OSIV 防连接长占，开启默认 50 批量抓取减少意外 N+1
spring:
  jpa:
    open-in-view: false
    properties:
      hibernate:
        default_batch_fetch_size: 50
\`\`\``,
        relatedPointIds: ['mybatis-mybatisplus', 'sql-explain-optimize', 'springmvc-rest'],
        relatedDocs: [{ text: 'JPA 懒加载与 N+1 解决方案', link: '/java/netty-jpa#jpa-n-plus-one' }]
      },
      {
        id: 'jec-varhandle-longadder',
        question: 'LongAdder 在高并发计数时为什么比 AtomicLong 快得多？它能不能用来做商品库存扣减？VarHandle 相比 Unsafe 有什么进步？',
        tags: ['JUC', 'LongAdder', 'AtomicLong', 'VarHandle', 'CAS'],
        difficulty: '进阶',
        answer: `### 参考答案
- **AtomicLong 慢的原因**：AtomicLong 所有线程 CAS 竞争同一个内存变量 \`value\`。多核并发修改同一缓存行会触发 MESI 缓存一致性协议，使其他核心上的缓存行失效，导致大量 CAS 失败自旋重试和跨核缓存行同步风暴，并发线程越多冲突越严重。
- **LongAdder 快的原理（空间换时间 + 热点分散）**：LongAdder 继承 \`Striped64\`，内部维护一个 \`base\` 基准值和一个惰性初始化的 \`Cell[]\` 数组。无竞争时直接 CAS 更新 base；一旦 base 的 CAS 失败（检测到竞争），线程就通过哈希探测定位到 \`cells\` 中不同的独立 Cell 槽位去累加，每个 Cell 对象用 \`@Contended\` 注解做了缓存行填充避免伪共享（多个槽位挤在同一缓存行上互相失效）。多个 CPU 核并行累加不同 Cell，把「单点冲突」拆成「多点并行」，吞吐随核数近似线性扩展。\`sum()\` 时遍历累加 base 和所有非空 Cell。
- **不能用于扣减库存的原因**：LongAdder 的 \`sum()\` 不是原子操作（遍历过程中其他线程还在往某个 Cell 加值，没有全局锁），只能保证最终近似值，属于**弱一致性统计**，无法保证「读-判断库存>0-扣减」的强原子性，用它扣库存必然超卖。扣库存必须用 AtomicLong 的 CAS 循环（且失败要判断剩余库存），或者用数据库条件 UPDATE \`stock = stock - 1 WHERE stock >= n\`。LongAdder 适合请求量统计、QPS 计数、在线人数埋点（Sentinel 滑动窗口桶内的计数器就是 LongAdder）。
- **VarHandle 的进步**：JDK 9 引入 \`java.lang.invoke.VarHandle\`，作为标准化替代 \`sun.misc.Unsafe\` 访问字段/数组元素的官方机制。Unsafe 是非标准内部 API，必须反射暴力绕过模块封装访问；VarHandle 通过 \`MethodHandles.Lookup.findVarHandle\` 在编译/初始化时绑定字段类型与名称（符合强类型与 JPMS 模块权限检查），支持四档内存序操作：普通 Plain、Opaque、Release/Acquire（释放-获取语义）、Volatile（完整 volatile 屏障与 compareAndSet），让开发者可以按需选择比 volatile 更轻量的同步语义。

### 原理剖析
LongAdder 底层的 Striped64 采用类似 ConcurrentHashMap 分桶的思想，cell 表长度初始为 2，冲突时按需扩容到 4、8、16（上限与 CPU 核数相关）并通过线程的 probe 哈希值映射到对应桶，避免线程总抢固定槽位。它的一个隐藏细节是：如果多个线程哈希到同一个 Cell 发生冲突（CAS 失败），会触发 rehash（advanceProbe）换下一个哈希位置再试，直到写入成功；sum() 只是把所有槽当前时刻的值加起来，因此读到的可能是「旧 Cell0 + 新 Cell1」的非同一时间点组合，而 reset() 方法是非原子的也不适合并发重置。VarHandle 的 Release/Acquire 配对非常实用：线程 A 先写普通数据，然后 \`setRelease\` 更新标记位；线程 B 若 \`getAcquire\` 读到新标记值，则 A 在标记写入之前的所有普通写对 B 保证可见，且不需要像 volatile 那样在每次普通写都插入昂贵屏障。

### 代码示例
\`\`\`java
// 1. LongAdder 计数器（统计请求量正确，做库存扣减错误）
private final LongAdder requestCounter = new LongAdder();
public void onRequest() { requestCounter.increment(); }
public long currentQpsSnapshot() { return requestCounter.sum(); } // 非原子快照，仅用于监控指标

// 2. AtomicLong 实现防超卖库存扣减（单 JVM 内强原子，多实例部署需换 Redis Lua 或数据库 UPDATE）
private final AtomicLong stock = new AtomicLong(100);
public boolean tryBuy(int n) {
    while (true) {
        long current = stock.get();
        if (current < n) return false; // 库存不足明确拒绝
        if (stock.compareAndSet(current, current - n)) return true; // CAS 成功才真扣减
    }
}

// 3. VarHandle 标准 CAS 与 Release/Acquire 内存序操作
public class ConfigStateHolder {
    private volatile int version;
    private static final VarHandle VH;
    static {
        try {
            VH = MethodHandles.lookup().findVarHandle(ConfigStateHolder.class, "version", int.class);
        } catch (ReflectiveOperationException e) { throw new ExceptionInInitializerError(e); }
    }
    public boolean updateVersion(int oldV, int newV) {
        return VH.compareAndSet(this, oldV, newV); // volatile 语义 CAS
    }
}
\`\`\``,
        relatedPointIds: ['concurrent-jmm-volatile', 'concurrent-synchronized-aqs'],
        relatedDocs: [{ text: '原子类、CAS、VarHandle 与 LongAdder 深化', link: '/java/juc-jvm-internals#atomic-classes' }]
      },
      {
        id: 'jec-bytecode-proxy-invokedynamic',
        question: 'JVM 的 5 种方法调用指令有什么区别？为什么 Lambda 底层用 invokedynamic 而不是 JDK 动态代理？ASM 热替换运行中的类有什么限制？',
        tags: ['JVM', '字节码', 'invokedynamic', 'JDK动态代理', 'ASM'],
        difficulty: '进阶',
        answer: `### 参考答案
- **5 种方法调用指令**：
  - \`invokestatic\`：调用静态方法，编译期确定方法符号引用，无多态分派。
  - \`invokespecial\`：调用构造器 \`<init>\`、\`private\` 私有方法、显式 \`super.xxx()\` 父类方法，特殊分派不随子类重写变化（所以子类构造器先调 super() 时调的是父类确定方法）。
  - \`invokevirtual\`：调用普通实例非私有非 final 方法，运行时根据接收者对象真实类查 **vtable（虚方法表）** 动态分派（多态的核心）。
  - \`invokeinterface\`：调用接口引用指向的方法，运行时查 **itable（接口方法表）** 确定具体实现类方法（比 invokevirtual 多一层接口索引解析）。
  - \`invokedynamic\`：调用动态计算出的目标方法。首次执行时 JVM 调用 class 文件 \`BootstrapMethods\` 属性指定的**引导方法（Bootstrap Method）**，由引导方法返回一个 \`CallSite\`（内含 \`MethodHandle\` 调用链），之后该调用点直接链接到目标 MethodHandle，JVM 后续还可激进内联优化。
- **Lambda 为什么用 invokedynamic 而不是 JDK Proxy**：
  1. JDK Proxy 只能代理接口，生成代理类还要在内存走 ProxyClassFactory 缓存与反射 \`method.invoke\` 调用，有反射分发开销且生成多余代理类对象。
  2. Lambda 用 \`invokedynamic\` 在首次执行时由 \`LambdaMetafactory\` 动态生成实现函数式接口的轻量类，方法体直接指向 javac 编译宿主类时生成的私有静态/实例方法（\`lambda$main$0\`），**磁盘上不产生额外的 class 文件**，调用通过 MethodHandle 直达，JVM 可直接内联把 Lambda 当普通函数调用优化。
- **ASM / Agent 热替换限制**：通过 Java Instrumentation 的 \`retransformClasses\` 动态重定义已加载类时，**不允许修改类的 schema（结构）**——不能新增/删除/重命名字段或方法、不能改方法签名与返回值、不能改继承关系或类修饰符，**只能修改已有方法的字节码方法体（Code 属性）**。但如果在 \`premain\` 阶段（类首次加载前）通过 ClassFileTransformer 做首次字节码增强，因为是定义新类，是可以添加字段和方法的（SkyWalking 探针跨线程上下文挂载就是利用这一点）。Mockito 5 默认 inline mock maker 也是用 ByteBuddy + Agent 改写字节码从而支持 mock final 类和方法。

### 原理剖析
invokevirtual 的多态分派在 HotSpot 中被大幅优化：JVM 会缓存调用点的类型 profile，若发现某个调用点长期只指向一种实际类型（单态 inline cache），JIT 编译器（C2）会直接把 invokevirtual 优化成**直接调用（内联）**而不再每次查虚表，仅插入一个轻量类型守卫（Guard），一旦遇到其他类型对象再反优化退回解释执行。这就是「面向接口编程在 Java 中几乎没有性能惩罚」的根本原因。至于 String 拼接，JDK 9+ 也改用了 \`invokedynamic\`（StringConcatFactory），编译器把拼接结构（常量占位）写入 BootstrapMethods，运行期生成优化的拼接策略，避免每次拼接都创建中间 StringBuilder 和 char[] 拷贝。

### 代码示例
\`\`\`bash
# 用 javap 反汇编观察字节码调用指令（-c 显示指令，-v 显示常量池与 BootstrapMethods）
javac -g Demo.java
javap -p -c -v Demo
\`\`\`
\`\`\`java
// Java 源码与对应执行时的调用指令对应关系：
public class CallDemo {
    public static void staticUtil() {}
    private void secret() {}
    public String work(String s) { return s.trim(); }
    public void test(java.util.List<String> list, CallDemo obj) {
        staticUtil();        // 编译为 invokestatic
        secret();            // 编译为 invokespecial（private 不可重写）
        obj.work(" hi ");    // 编译为 invokevirtual
        list.size();         // 编译为 invokeinterface（List 是接口）
        Runnable r = () -> System.out.println("lambda"); // 编译为 invokedynamic -> LambdaMetafactory
    }
}
\`\`\``,
        relatedPointIds: ['jvm-classload', 'spring-ioc-aop', 'java-exception-generics'],
        relatedDocs: [
          { text: '方法调用指令与 invokedynamic', link: '/java/juc-jvm-internals#method-invocation' },
          { text: 'JDK 动态代理、CGLIB 与 ByteBuddy 对比', link: '/java/juc-jvm-internals#dynamic-proxy' }
        ]
      },
      {
        id: 'jec-junit6-mockito',
        question: 'JUnit 6 相比 JUnit 5 有哪些核心变化？Mockito 中 Mock 和 Spy 有什么区别？为什么写 Spy 时推荐 doReturn().when()，严格桩报 UnnecessaryStubbingException 怎么解决？',
        tags: ['JUnit 6', 'JUnit 5', 'Mockito', '测试', 'MockitoBean'],
        difficulty: '高频',
        answer: `### 参考答案
- **JUnit 6 核心变化（2025-09 GA）**：最低运行基线从 Java 8 提升到 **Java 17**（Kotlin 2.2+）；Platform、Jupiter、Vintage 三个模块的版本号**统一为 6.0.x**（以前 Platform 是 1.x、Jupiter 是 5.x）；清理了 JUnit 5 中废弃的旧 API，原生集成 JSpecify 空安全注解，Spring Boot 4 默认采用 JUnit 6。常用 Jupiter 注解（\`@Test\`、\`@ParameterizedTest\`、\`@Nested\`、\`@TempDir\`、\`assertTimeoutPreemptively\`）保持兼容延续。
- **Mock 与 Spy 区别**：
  - \`@Mock\`：完全人造的假对象，默认方法**不执行任何真实逻辑**，未桩方法返回默认值（null / 0 / false / 空集合），适合隔离外部依赖（RPC 客户端、支付网关）。
  - \`@Spy\`（\`Mockito.spy(realObj)\`）：包装真实对象，默认**执行真实业务逻辑**，只在被显式桩的方法上返回桩值，同时记录调用参数次数供 verify 验证，适合包装部分方法不好造的复杂对象或遗留代码。生产业务代码优先直接 new 真对象 + Mock 外部接口，少滥用 Spy。
- **Spy 必须用 doReturn 的原因**：写 \`when(spy.getConfig()).thenReturn(x)\` 时，Java 语法会**先执行括号里的 \`spy.getConfig()\`** 再把返回值传给 \`when()\`——由于 Spy 默认调真实方法，若真实方法抛异常或触发远程调用，桩还没设上就失败了。而 \`doReturn(x).when(spy).getConfig()\` 不先执行真实方法，安全打桩。
- **UnnecessaryStubbingException（严格桩 Strict Stubs）**：MockitoJUnit / @ExtendWith(MockitoExtension.class) 默认严格模式，发现某个桩（\`when(...)\`）在当前测试类/方法中从未被调用到就报错，用来防止「复制粘贴测试遗留的无用桩」掩盖代码走错了分支。解法：把桩下沉到具体使用的测试方法里，或拆多个测试类分场景准备桩，尽量避免用 \`lenient()\` 掩盖问题。
- **Spring Boot 4 容器 Mock 变化**：Boot 的 \`@MockBean\` / \`@SpyBean\` 已移除，统一用 Spring 原生 \`@MockitoBean\` / \`@MockitoSpyBean\`。注意 Spring 按 Mock 字段组合缓存测试上下文，测试类随意声明不同组合的 \`@MockitoBean\` 会导致反复启动大量 Spring 上下文拖慢测试。

### 原理剖析
Mockito 5 默认使用 inline mock maker，底层通过 Byte Buddy 配合 Java Instrumentation Agent 在运行时修改目标类的字节码，将方法入口改写为分发给 Mockito 的 MockHandler（按注册顺序匹配 Stubbing 并返回桩值，未命中则走默认 Answers.RETURNS_DEFAULTS）。因为修改的是类本身的字节码而非生成子类（早期 subclass mockmaker），所以 Mockito 5 能够 Mock \`final\` 类、\`final\` 方法和静态方法。JDK 21+ 对运行时动态 self-attach Agent 打印警告（未来 JDK 版本计划禁用动态 self-attach），生产 CI 可在 Maven Surefire 的 argLine 中通过 \`-javaagent:\` 在启动时显式挂载 mockito-core jar 消除警告。另外 \`Mockito.mockStatic\` 返回的 MockedStatic 句柄必须放在 try-with-resources 中用完即关，否则该 JVM 中后续其他测试类的同名静态方法都会被劫持。

### 代码示例
\`\`\`java
@ExtendWith(MockitoExtension.class)
class PriceServiceTest {
    @Mock PriceApiClient apiClient;
    @InjectMocks PriceService priceService;

    @Test
    void shouldUseFallbackWhenRemoteTimeout() {
        // 严格桩：当前测试只用到了 getBasePrice，就不要在 @BeforeEach 多写无用的 getStock 桩
        given(apiClient.getBasePrice("SKU1")).willThrow(new RuntimeException("timeout"));
        assertThat(priceService.queryFinalPrice("SKU1")).isEqualByComparingTo("100.00");
        verify(apiClient).getBasePrice("SKU1");
    }

    @Test
    void testSpyWithDoReturn() {
        List<String> realList = new ArrayList<>(List.of("a", "b"));
        List<String> spyList = Mockito.spy(realList);
        // 错误：when(spyList.get(99)).thenReturn("x"); -> 真实执行 get(99) 抛 IndexOutOfBoundsException！
        doReturn("mocked-value").when(spyList).get(99); // 正确：不执行真实 get(99)
        assertEquals("mocked-value", spyList.get(99));
        assertEquals("a", spyList.get(0)); // 未桩的调用走真实方法返回 "a"
    }
}
\`\`\``,
        relatedPointIds: ['java-syntax-oop', 'springboot-autoconfig'],
        relatedDocs: [
          { text: 'JUnit 5 与 JUnit 6 实战', link: '/java/testing-system#junit5-junit6' },
          { text: 'Mockito 5 原理与严格桩', link: '/java/testing-system#mockito' }
        ]
      },
      {
        id: 'jec-test-slices-containers',
        question: '@WebMvcTest、@DataJpaTest、@SpringBootTest 有什么区别？MockMvc 和 WebTestClient/RestTestClient 本质差异是什么？为什么集成测试推荐 Testcontainers 而不是 H2？',
        tags: ['Spring Boot Test', 'MockMvc', 'WebTestClient', 'Testcontainers', '测试切片'],
        difficulty: '高频',
        answer: `### 参考答案
- **测试切片加载范围**：
  - \`@WebMvcTest(XxxController.class)\`：只加载指定 Controller、Spring MVC 核心组件（HandlerMapping、参数校验器、Jackson JSON 转换器）和 \`@ControllerAdvice\` 全局异常处理，**不加载** @Service、@Repository、EntityManager 和数据源。Service 依赖用 \`@MockitoBean\` 打桩。适合测参数绑定、Bean Validation 返回 400、JSON 字段与状态码。
  - \`@DataJpaTest\`：只加载 JPA/Hibernate、DataSource 和 Spring Data Repository，默认把数据源替换成 H2 嵌入式库（配 \`@AutoConfigureTestDatabase(replace = NONE)\` 可关掉替换），且**默认给每个测试方法包上事务并在测后自动回滚**。适合测 JPQL、SQL 和映射，但测不出懒加载 Session 关闭问题与跨事务提交行为。
  - \`@SpringBootTest\`：加载完整生产 ApplicationContext（所有 Bean、定时任务、消息监听、AOP 全生效），用于跨层业务集成测试。注意 **Spring Boot 4 中 @SpringBootTest 默认不再自动注入 MockMvc 或 TestRestTemplate**，需要显式加 \`@AutoConfigureMockMvc\` 或 \`@AutoConfigureRestTestClient\`。
- **MockMvc vs WebTestClient / RestTestClient**：
  - \`MockMvc\`（以及 AssertJ 风格的 \`MockMvcTester\`）在内存中直接构造 \`MockHttpServletRequest\` 调用 \`DispatcherServlet\`，**不启动真实 Tomcat 端口、不走真实 Socket 网络**，速度极快，用于 Spring MVC 层逻辑测试。
  - \`WebTestClient\` 源自 WebFlux Reactor，既能绑定 WebFlux 上下文做 mock 测试，也能连真实 HTTP 服务器（流式 \`expectStatus().expectBody()\` 断言）；\`RestTestClient\` 是 Spring Framework 7 新推出的客户端，API 风格与 WebTestClient 一致但底层既能桥接 MockMvc 跑 mock 模式也能用 RestClient 跑真实 HTTP 模式；\`TestRestTemplate\` 则始终走真实 HTTP 请求。
- **为什么用 Testcontainers 而不是 H2**：H2 的 MySQL 兼容模式只是表面语法兼容，字符集排序规则、唯一索引 NULL 处理、JSON 函数（JSON_EXTRACT）、MySQL 方言 SQL（ON DUPLICATE KEY UPDATE、INSERT IGNORE、\`FOR UPDATE SKIP LOCKED\`）、行锁与死锁检测行为都和 InnoDB 不同，经常出现「H2 测试绿，MySQL 上线炸」。Testcontainers 在测试时通过 Docker 自动拉起真实的 MySQL 8 / Redis / Kafka 隔离容器，测试结束自动销毁，可复现且干净隔离。

### 原理剖析
Spring Boot 测试切片通过 \`@TypeExcludeFilters\` 过滤类路径扫描结果，并限制只导入特定的 AutoConfiguration 类（例如 @WebMvcTest 只导入 WebMvcAutoConfiguration、JacksonAutoConfiguration、HttpMessageConvertersAutoConfiguration 等），因此启动上下文比全量 @SpringBootTest 快数倍。Spring TestContext 框架默认会复用缓存的 ApplicationContext，但 \`@MockitoBean\` 的字段组合不同会生成不同的上下文缓存 key（MergedContextConfiguration），如果 30 个测试类各写各的 MockBean 组合，Spring 会启动 30 次 Spring 容器和连接池，这是大型项目集成测试慢的头号原因。Testcontainers 配合 Spring Boot 的 \`@ServiceConnection\`（spring-boot-testcontainers 模块）可以自动把容器的连接 URL 和账号密码注入 DataSource/Kafka，省去手写 \`@DynamicPropertySource\` 的样板代码；想避免每个测试类各启一个 MySQL 容器拖慢 CI，应把 static 容器抽取到公共抽象基类的 static 块里共享单例。

### 代码示例
\`\`\`java
// 1. Controller 切片测试（Boot 4：MockMvcTester + @MockitoBean）
@WebMvcTest(UserController.class)
class UserControllerTest {
    @Autowired MockMvcTester mvc;
    @MockitoBean UserService userService;

    @Test
    void invalidParamShouldReturn400() {
        assertThat(mvc.get().uri("/api/users").param("age", "-5")).hasStatus(HttpStatus.BAD_REQUEST);
        // 校验失败在 Controller 入参阶段被拦截，业务 Service 根本不应该被调用：
        verifyNoInteractions(userService);
    }
}

// 2. Testcontainers 真实 MySQL 集成测试（@ServiceConnection 自动配置数据源）
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@AutoConfigureRestTestClient
@Testcontainers
class OrderRepositoryRealDbIT {
    @Container
    @ServiceConnection // 自动注入 MySQL URL/用户名/密码，无需 @DynamicPropertySource
    static MySQLContainer<?> mysql = new MySQLContainer<>(DockerImageName.parse("mysql:8.4"));

    @Autowired RestTestClient client;

    @Test
    void shouldExecuteMySqlSpecificUpsert() {
        client.post().uri("/api/orders/upsert")
              .body(Map.of("id", 1, "name", "首次"))
              .exchange().expectStatus().isOk();
        client.post().uri("/api/orders/upsert")
              .body(Map.of("id", 1, "name", "ON DUPLICATE KEY UPDATE 更新"))
              .exchange().expectStatus().isOk();
    }
}
\`\`\``,
        relatedPointIds: ['springmvc-rest', 'springboot-autoconfig', 'mysql-transaction-lock'],
        relatedDocs: [
          { text: 'Spring Boot 测试切片与客户端对比', link: '/java/testing-system#spring-test-slices' },
          { text: 'Testcontainers 真实环境集成测试', link: '/java/testing-system#testcontainers' }
        ]
      },
      {
        id: 'jec-java25-scoped-values',
        question: 'Java 25 正式版特性中 Scoped Values 和虚拟线程搭配有什么优势？相比 ThreadLocal 解决了什么问题？Structured Concurrency（JEP 505）在 Java 25 里是正式特性吗？',
        tags: ['Java 25', 'Scoped Values', 'ThreadLocal', 'Structured Concurrency', '虚拟线程'],
        difficulty: '高频',
        answer: `### 参考答案
- **Java 25 正式特性 vs 预览特性区分（面试极易说错）**：Java 25（2025-09 GA，LTS）中 \`Scoped Values（JEP 506）\`、\`紧凑源文件与实例 Main（JEP 512）\`、\`模块导入声明（JEP 511）\`、\`灵活构造器主体（JEP 513）\`、\`紧凑对象头（JEP 519，可选开启）\`、\`分代 Shenandoah（JEP 521，可选开启）\`、\`AOT 缓存简化与方法画像（JEP 514/515）\`、\`KDF API（JEP 510）\`、JFR 增强均为**正式特性（Final）**。而 **Structured Concurrency（JEP 505）在 Java 25 是第五次预览（Preview）**！Stable Values（JEP 502）、原始类型模式匹配（JEP 507）也是预览，需要加 \`--enable-preview\` 才能编译运行，正式生产核心代码不应依赖预览 API。
- **Scoped Values 相比 ThreadLocal 的优势**：
  1. **不可变安全**：ScopedValue 绑定后在其作用域内不可修改，下游方法只能读不能改（不像 ThreadLocal 任何拿到引用的代码都能 set 篡改上游上下文）；支持内层重绑定遮蔽新值，内层退出后**自动恢复外层旧值**。
  2. **零泄漏风险（无需 remove）**：绑定严格限定在 \`ScopedValue.where(K, V).run(() -> ...) / .call(...)\` 的词法执行区间内，执行结束自动解绑恢复。没有 \`remove()\` 方法也永远不会忘记 remove，彻底消除线程池 ThreadLocalMap 弱引用 key + 强引用 value 导致的内存泄漏与脏数据串用问题。
  3. **海量虚拟线程友好**：ThreadLocal 在每个线程内部维护独立哈希表 Entry 数组，一百万虚拟线程各开一份 Map 开销巨大；ScopedValue 在作用域内通过不可变结构共享绑定状态，空间开销极小，且 \`StructuredTaskScope\` fork 出的子虚拟线程会**自动继承父作用域的 ScopedValue 快照**（普通 \`new Thread\` 或普通线程池任务不会继承）。
- **Structured Concurrency JEP 505 新 API 变化**：Java 21 预览版的 \`ShutdownOnFailure\`、\`ShutdownOnSuccess\` 子类在 Java 25 第五次预览中已移除，改用 \`StructuredTaskScope.open(Joiner, configuration)\` 工厂方法创建，子任务句柄类型为 \`Subtask<T>\`，支持 \`Joiner.awaitAllSuccessfulOrThrow()\`（一个失败全部取消）和 \`Joiner.anySuccessfulResultOrThrow()\`（对冲请求取最快成功者）。注意代码在 JDK 26 里 API 又可能变，且预览类带 minor=65535 的 class 版本号跨 JDK 版本无法通用。

### 原理剖析
ScopedValue 的底层实现依托于 JVM 对虚拟线程栈帧的特殊支持：传统 ThreadLocal 数据存在 Java 堆的 ThreadLocalMap 对象里，而 ScopedValue 的绑定链（Binding Chain）直接绑定在当前执行线程的调用栈上下文上（对虚拟线程则是堆上的栈帧块），采用链式不可变节点结构，每次 \`where(...).run\` 把新绑定节点压入链头（遮蔽旧值），退出时 pop 栈顶即恢复旧链头，读取时沿链查找，时间复杂度为 O(深度)，且天然免疫跨方法修改。因为普通线程池复用工作线程时作用域会串线程上下文，所以 ScopedValue 的设计哲学是配合**有明确生命周期的虚拟线程/结构化并发**使用，而不是为无限制复用的长生命周期平台线程池做无限期上下文存储。项目若把 ThreadLocal 换成 ScopedValue，必须确认中间件（如 SkyWalking 旧探针、自定义拦截器）是否已适配，或者通过 ScopedValue.get() 桥接读取。

### 代码示例
\`\`\`java
public class UserContextHolder {
    // Java 25 正式 API，无需 --enable-preview
    public static final ScopedValue<String> CURRENT_USER = ScopedValue.newInstance();

    public static void handle(String userId) {
        ScopedValue.where(CURRENT_USER, userId).run(() -> {
            bizStep1(); // 任意层级调用均可读取 CURRENT_USER.get()
            ScopedValue.where(CURRENT_USER, "system-audit").run(() -> {
                // 内层临时遮蔽为 system-audit
                System.out.println("inner: " + CURRENT_USER.get());
            });
            // 内层结束自动恢复 userId，且方法执行完整个绑定自动解除！
            System.out.println("outer restored: " + CURRENT_USER.get());
        });
        System.out.println("outside bound: " + CURRENT_USER.isBound()); // false，无泄漏
    }
    static void bizStep1() { System.out.println("step1 user=" + CURRENT_USER.orElse("guest")); }
}
\`\`\``,
        relatedPointIds: ['concurrent-virtual-thread', 'concurrent-threadpool'],
        relatedDocs: [
          { text: 'Java 25 全部 JEP 正式/预览状态表', link: '/java/java25-springboot4#java-25-jeps' },
          { text: 'Scoped Values 实战代码', link: '/java/java25-springboot4#java-25-language' }
        ]
      },
      {
        id: 'jec-java25-runtime-jep491',
        question: 'Java 24/25 如何消除虚拟线程在 synchronized 块中 Pinning（钉住载体线程）的问题？紧凑对象头（JEP 519）和 AOT 缓存（JEP 514/515）分别带来什么收益？',
        tags: ['Java 25', '虚拟线程', 'JEP 491', 'JEP 519', 'AOT Cache', 'JVM'],
        difficulty: '进阶',
        answer: `### 参考答案
- **虚拟线程 Pinning 与 JEP 491**：
  - JDK 21 引入虚拟线程时，虚拟线程执行到 \`synchronized\` 代码块/方法内部时无法从载体平台线程（Carrier Thread）卸载（unmount）。如果代码在 \`synchronized (lock) { jdbcTemplate.query(...); }\` 中阻塞等待数据库返回，包裹它的载体线程也被迫一起阻塞，载体线程池（默认大小 = CPU 核数）被占满后，其他百万虚拟线程全部排队无法运行，吞吐量退化回平台线程池。
  - JDK 24 的 **JEP 491（Synchronize Virtual Threads without Pinning，正式特性）** 改造了 HotSpot 对象监视器（ObjectMonitor）与虚拟线程栈帧冻结/恢复机制：虚拟线程进入 synchronized 块后即使发生阻塞，JVM 也能把它的栈帧安全卸载到堆内存中并释放载体线程去执行其他虚拟线程（只在少数 native/JNI 临界区仍可能 pin）。所以 JDK 24/25 里 \`synchronized\` 与 \`ReentrantLock\` 在虚拟线程下的 pin 风险已基本拉平（但 synchronized 本身的互斥串行语义还在，仍要避免在锁内放慢 I/O）。
- **紧凑对象头 Compact Object Headers（JEP 519，JDK 25 正式可选特性）**：
  - 64 位 HotSpot 默认对象头 12 字节（8 字节 Mark Word + 4 字节压缩类指针 Klass Word），紧凑头通过 Project Lilliput 技术压缩到 **8 字节**。
  - 启用方式：\`-XX:+UseCompactObjectHeaders\`（JDK 25 已是产品选项直接加即可，不需要 UnlockExperimentalVMOptions；**JDK 25 默认关闭，计划 JDK 27 起默认开启**）。
  - 收益：小对象减少内存对齐填充，例如含两个 int 字段的 record 传统大小为 12+8=20B 对齐到 24B，开启后 8+8=16B，单对象省 33% 内存！SPECjbb2015 实测堆占用下降约 22%、CPU 开销下降约 8%，同时提升 CPU 缓存密度。
- **AOT 缓存（JEP 483 前置 + JEP 514/515 增强）**：
  - 原理：在「训练运行」时记录 JVM 已加载并链接（linking）完成的类文件与类元数据缓存到磁盘 \`.aot\` 文件（JEP 483），JDK 25 JEP 514 支持**单条命令 \`-XX:AOTCacheOutput=app.aot -jar app.jar\`** 跑完应用即自动生成缓存；JEP 515 进一步把训练时的**方法调用画像（热点分支/调用频率）**也写进缓存，让生产启动时热点代码更早被 JIT 编译。
  - 效果：减少冷启动类加载验证与链接开销（实测小型应用启动耗时可降低 30%~45%），且**无需像 GraalVM Native Image 那样做封闭世界静态分析**，业务代码和反射兼容性好。限制：要求生产与训练使用相同 JDK 版本、操作系统、CPU 架构和一致的 jar classpath。

### 原理剖析
JEP 491 的关键难点在于传统 synchronized 锁由重量级 ObjectMonitor 实现，监视器记录的 owner 指向原生线程（Thread*）指针；要实现虚拟线程 unmount 又不释放监视器锁本身（其他线程仍需阻塞在锁外），HotSpot 将监视器的 owner 绑定改为指向虚拟线程的 Java 对象引用，并在虚拟线程挂起时把栈帧数据拷贝到堆中冻结（freeze），唤醒时再挂载到任意空闲载体线程上恢复（thaw）继续执行。GC 在遍历这类冻结栈帧时也必须能安全识别其中的对象引用，因此 GC（G1/ZGC）同步支持了虚拟线程栈的引用扫描。紧凑对象头能压到 8 字节的前提是开启了压缩指针（compressed oops，默认堆小于 32GB 开启），它把类指针编码进压缩 Mark Word 的空闲位段，并通过偏移量表映射查找 klass。

### 代码示例
\`\`\`yaml
# Java 25 运行时性能启动参数配置（可放入 K8s Deployment 的 JAVA_TOOL_OPTIONS）
JAVA_TOOL_OPTIONS: >-
  -XX:+UseCompactObjectHeaders
  -XX:+UseZGC
  -XX:MaxRAMPercentage=65.0
  -XX:AOTCache=app.aot
\`\`\`
\`\`\`bash
# 1. 开启紧凑对象头启动 Spring Boot 应用（Java 25，无需 UnlockExperimentalVMOptions）
java -XX:+UseCompactObjectHeaders -jar app.jar

# 2. JDK 25 单命令 AOT 训练并生成缓存（训练运行正常退出后生成 app.aot，可正常跑业务流量或特定预热入口）
java -XX:AOTCacheOutput=app.aot -jar app.jar

# 3. 生产使用 AOT 缓存加速冷启动（要求 classpath 为 jar 包且与训练时一致，不支持散装目录）
java -XX:AOTCache=app.aot -jar app.jar

# 4. 查看当前 JVM 参数是否生效
java -XX:+UseCompactObjectHeaders -XX:+PrintFlagsFinal -version | grep CompactObjectHeaders
\`\`\``,
        relatedPointIds: ['jvm-memory-gc', 'concurrent-virtual-thread', 'jvm-tuning-troubleshoot'],
        relatedDocs: [
          { text: 'Java 25 运行时性能与 GC 特性', link: '/java/java25-springboot4#java-25-runtime' },
          { text: 'Java 21 到 24 演进与 JEP 491', link: '/java/java25-springboot4#java-21-to-24' }
        ]
      },
      {
        id: 'jec-springboot4-breaking',
        question: 'Spring Boot 4 有哪些核心新特性和破坏性变更？Jackson 3 改了什么？@Retryable 和 @Transactional 一起用时通知顺序是怎样的？',
        tags: ['Spring Boot 4', 'Framework 7', 'Jackson 3', 'Retryable', 'API Versioning'],
        difficulty: '高频',
        answer: `### 参考答案
- **基线与生态**：Spring Boot 4.0 于 2025-11-20 GA，基于 Spring Framework 7、**Jakarta EE 11（Servlet 6.1）**、Hibernate 7、**Jackson 3**、JUnit 6。最低 Java 版本仍是 **17**，但一等支持并官方推荐 **Java 25 LTS**。
- **破坏性变更清单（高频考点）**：
  1. **模块化 Starter**：拆散巨大的 spring-boot-autoconfigure。旧名改新名：\`spring-boot-starter-web\` → \`spring-boot-starter-webmvc\`，\`spring-boot-starter-aop\` → \`spring-boot-starter-aspectj\`；只引 \`flyway-core\` **不再自动执行数据库迁移**，必须引 \`spring-boot-starter-flyway\`。过渡期可用 \`spring-boot-starter-classic\` 和 \`spring-boot-starter-test-classic\` 桥接跑通。
  2. **Web 容器**：因 Undertow 不支持 Servlet 6.1，**Undertow 支持被彻底移除**，必须用 Tomcat 11 或 Jetty 12.1；\`javax.*\` 注解彻底废弃（必须 jakarta.*）。
  3. **测试**：\`@MockBean\`/\`@SpyBean\` 移除，换 \`@MockitoBean\`/\`@MockitoSpyBean\`；\`@SpringBootTest\` 默认不注入 MockMvc，要加 \`@AutoConfigureMockMvc\`；测试切片注解包名迁移到 \`org.springframework.boot.webmvc.test.autoconfigure\` 等子包。
  4. \`RestTemplate\` 文档已弃用（7.1 计划加 @Deprecated），推荐 \`RestClient\`；旧 \`spring-retry\` 不再由 Boot 管理版本号。
- **Jackson 3 变化**：核心包名与 groupId 从 \`com.fasterxml.jackson\` 改为 **\`tools.jackson\`**（唯独 **注解模块 jackson-annotations 仍保留在 \`com.fasterxml.jackson.annotation\`** 包下，@JsonProperty 等不用改 import）。默认 \`JsonMapper\` Bean 替代旧配置方式；异常改为非受检 **\`JacksonException extends RuntimeException\`**（readValue 不再强制 try-catch）；java.time 支持内建。过渡期可开 \`spring.jackson.use-jackson2-defaults=true\`。
- **Framework 7 内置新特性**：原生 API 版本控制（\`@GetMapping(path = "/x", version = "1.0")\` 与基线版本 \`"1.0+"\`，配 \`spring.mvc.apiversion.use.header\`）、HTTP 服务客户端 \`@ImportHttpServices\` 分组注册 \`@HttpExchange\` 接口、JSpecify \`@NullMarked\`/\`@Nullable\` 空安全注解（org.springframework.lang 旧注解废弃），以及内置 \`@Retryable\` 和 \`@ConcurrencyLimit\`（配 \`@EnableResilientMethods\` 开启，\`maxRetries\` 默认 3 表示 1 次初始 + 3 次重试共 4 次调用）。
- **@Retryable 与 @Transactional 组合顺序**：**固定为 Retry（外层） → Transaction（内层） → 目标方法**（与 @EnableResilientMethods 的 order 属性无关，框架强制保证）。每次重试都是全新事务（前次失败已回滚）。必须收窄 \`includes = TransientDataAccessException.class\` 并**排除 \`TransactionSystemException\`**——因为数据库可能已提交成功但 commit 响应网络丢失，盲目重试会造成资金重复扣减。

### 原理剖析
Boot 4 把自动配置拆分成独立 spring-boot-<tech> 模块的核心动机是解决「类路径污染触发隐式自动配置」：在 Boot 3 中，测试或中间件依赖传递带进来 flyway-core，应用启动就会自动跑迁移导致生产事故。Boot 4 将 AutoConfiguration 类移到专属技术模块中，只有显式引入对应 starter 模块才会加载对应 AutoConfiguration，行为更可预测，包体积与启动内存占用更小。内置 @Retryable 是基于 Spring AOP 代理实现的（RetryAnnotationBeanPostProcessor 拦截方法调用），因此同样遵循 Spring AOP 代理限制：同 bean 内 this 自调用、private/final 方法调用不会触发重试代理。另外若返回值是 Mono/Flux，重试拦截器会装饰响应式管道而非阻塞重试。

### 代码示例
\`\`\`java
// Spring Boot 4 配置与 API Versioning + 内置 @Retryable 示例
@Configuration
@EnableResilientMethods // 开启 @Retryable / @ConcurrencyLimit 支持
public class AppConfig {}

@Configuration
class WebVersionConfig implements WebMvcConfigurer {
    @Override
    public void configureApiVersioning(ApiVersionConfigurer configurer) {
        configurer.useRequestHeader("API-Version"); // 通过 API-Version 请求头识别版本
    }
}

@RestController
@RequestMapping("/api/orders")
public class OrderVController {
    @GetMapping(path = "/{id}", version = "1.0+") // 1.0 及未来未显式改版的更高版本都走此基线实现
    public OrderV1 getV1(@PathVariable Long id) { return new OrderV1(id, "OK"); }
}

@Service
public class InventorySyncService {
    // 仅重试瞬时网络/数据访问异常；数据库死锁回滚后开新事务重试安全
    @Transactional
    @Retryable(includes = TransientDataAccessException.class, excludes = TransactionSystemException.class,
               maxRetries = 3, delay = 100, jitter = 50, multiplier = 2)
    public void syncStock(String sku) {
        // 执行数据库库存同步
    }
}
\`\`\`
\`\`\`xml
<!-- Spring Boot 4 新版 Starter 命名 -->
<dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-webmvc</artifactId>
</dependency>
<dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-webmvc-test</artifactId>
    <scope>test</scope>
</dependency>
\`\`\``,
        relatedPointIds: ['springboot-autoconfig', 'springmvc-rest', 'spring-transaction'],
        relatedDocs: [
          { text: 'Boot 4 基线与模块化 Starter', link: '/java/java25-springboot4#boot4-baseline' },
          { text: 'Jackson 3、JSpecify 与 API Versioning', link: '/java/java25-springboot4#boot4-json-null-version' },
          { text: '内置 @Retryable 与事务组合顺序', link: '/java/java25-springboot4#boot4-resilience-http' }
        ]
      }
    ]
  },
  {
    slug: 'microservice-cloud-plus',
    title: '微服务与云原生：SCA、Seata、Nacos、Sentinel 与可观测性',
    category: 'java',
    description: '覆盖 Spring Cloud Alibaba 版本对应、Nacos 2.x 长连接与一致性、Sentinel 滑窗与流控、Seata AT/TCC 原理、OpenTelemetry/Prometheus 可观测性及 Docker/Kubernetes 生产部署。',
    questions: [
      {
        id: 'msc-sca-version-matrix',
        question: 'Spring Cloud、Spring Cloud Alibaba 和 Spring Boot 的版本对应关系是什么？为什么不能随便跨版本混引 starter？如何正确用 BOM 管理依赖？',
        tags: ['Spring Cloud Alibaba', '版本管理', 'BOM', 'Maven'],
        difficulty: '基础',
        answer: `### 参考答案
- **版本对应矩阵（必须对齐官方兼容表）**：
  - Spring Boot 2.2~2.3 ↔ Spring Cloud Hoxton ↔ SCA 2.2.x（JDK 8 老项目）；
  - Spring Boot 2.6.x ↔ Spring Cloud 2021.0.x ↔ SCA 2021.0.x；
  - Spring Boot 3.0.x ↔ Spring Cloud 2022.0.x ↔ SCA 2022.0.0.0（JDK 17 与 jakarta.* 起点）；
  - **Spring Boot 3.2.x ↔ Spring Cloud 2023.0.x ↔ SCA 2023.0.x**（如 2023.0.1.0 对应 Cloud 2023.0.1 与 Boot 3.2.4，SCA 2023.0.3.2 属于该分支常见稳定组合）；
  - **Spring Boot 3.5.x ↔ Spring Cloud 2025.0.x ↔ SCA 2025.0.x**（如 SCA 2025.0.0.0 对应 Boot 3.5.0）；
  - Spring Cloud 2025.1.x 对应 Spring Boot 4.0/4.1，Boot 4 项目若用 SCA 必须核实 SCA 是否有专门适配 Boot 4 的版本，不能直接拿适配 Boot 3.5 的 2025.0.x 硬配。
- **为什么不能混引**：SCA 版本内部不仅依赖 Spring Cloud 的接口（如 Feign、LoadBalancer、EnvironmentChangeEvent），还通过 \`spring-cloud-alibaba-dependencies\` BOM **锁定特定版本的 nacos-client、sentinel-core、seata、rocketmq-client**。跨 Boot/Cloud 版本强插 SCA starter 会导致启动时报 \`NoSuchMethodError\`（如 Spring Boot 4 拆分了 auto-configure 模块、Spring Framework 7 删除了废弃 API）、自动配置类包名找不到（Bean 无法加载）或 Nacos gRPC 序列化协议类冲突。
- **BOM 正确做法**：在项目根 pom 的 \`<dependencyManagement>\` 中按 Spring Boot（或直接用 spring-boot-starter-parent）→ Spring Cloud BOM → SCA BOM 顺序以 \`pom\` + \`import\` scope 导入；子模块依赖不写 version，由 BOM 统一仲裁，严禁在子模块手动指定 \`nacos-client\` 等与 BOM 不一致的版本。

### 原理剖析
Maven 依赖仲裁遵循「最短路径优先、同深度先声明优先」以及 dependencyManagement 强制锁定规则。Spring Cloud / SCA 大量采用多模块 Starter 嵌套传递依赖（如 spring-cloud-starter-alibaba-nacos-discovery 传递 nacos-client 和 spring-cloud-commons），如果业务自己额外写了 \`<version>2.2.0</version>\` 的 nacos-client，直接声明依赖深度比传递依赖浅，Maven 会把高版本覆盖成你手写的旧版本，而 SCA 封装层调用的却是新版 Client 的方法签名，一运行到注册实例代码就 NoSuchMethodError。同时 Spring Cloud 的 @EnableFeignClients、@RefreshScope 依赖 Spring Boot 的配置属性绑定器（Binder）API，Boot 大版本升级（如 Boot 3 到 Boot 4 拆分了 config-data 与属性前缀）常伴随 Binder 内部类包名变更，所以必须整套对齐官方测试发布的版本矩阵。

### 代码示例
\`\`\`xml
<!-- 父 pom 统一管理三剑客 BOM，子模块只写 artifactId 不写 version -->
<properties>
    <spring-boot.version>3.5.0</spring-boot.version>
    <spring-cloud.version>2025.0.0</spring-cloud.version>
    <sca.version>2025.0.0.0</sca.version>
</properties>

<dependencyManagement>
    <dependencies>
        <dependency>
            <groupId>org.springframework.boot</groupId>
            <artifactId>spring-boot-dependencies</artifactId>
            <version>\${spring-boot.version}</version>
            <type>pom</type><scope>import</scope>
        </dependency>
        <dependency>
            <groupId>org.springframework.cloud</groupId>
            <artifactId>spring-cloud-dependencies</artifactId>
            <version>\${spring-cloud.version}</version>
            <type>pom</type><scope>import</scope>
        </dependency>
        <dependency>
            <groupId>com.alibaba.cloud</groupId>
            <artifactId>spring-cloud-alibaba-dependencies</artifactId>
            <version>\${sca.version}</version>
            <type>pom</type><scope>import</scope>
        </dependency>
    </dependencies>
</dependencyManagement>
\`\`\`
\`\`\`yaml
# Spring Cloud Alibaba Nacos 连接基础配置（版本由上方 BOM 锁定，这里不要写版本号）
spring:
  application:
    name: order-service
  cloud:
    nacos:
      server-addr: 127.0.0.1:8848
\`\`\`
\`\`\`bash
# 排查依赖冲突神器：打印依赖树并筛选 nacos-client 看被仲裁成了哪个版本
mvn dependency:tree -Dincludes=com.alibaba.nacos:nacos-client
\`\`\``,
        relatedPointIds: ['springboot-autoconfig', 'microservice-core'],
        relatedDocs: [{ text: 'Spring Cloud 与 SCA 版本对应矩阵', link: '/java/microservice-governance#spring-cloud-versions' }]
      },
      {
        id: 'msc-nacos-grpc-dist',
        question: 'Nacos 2.x 相比 1.x 为什么改用 gRPC 长连接？临时实例和持久实例分别走什么一致性协议（Distro 与 Raft）？生产部署 Nacos 2.x 只开放 8848 端口为什么会出问题？',
        tags: ['Nacos 2.x', 'gRPC', 'Distro', 'Raft', 'CAP'],
        difficulty: '高频',
        answer: `### 参考答案
- **1.x 的问题与 2.x gRPC 改造**：
  - Nacos 1.x 客户端做服务发现靠 **HTTP 短轮询**（默认每 10 秒向服务端发一次 HTTP 请求比对实例列表 MD5，变了再拉全量），并且每 5 秒发 HTTP 心跳保活临时实例。服务实例有 10 万个时，服务端每秒要承接海量短 HTTP 轮询请求（新起 TCP、创建 HTTP 上下文），CPU 开销极大、服务实例变更推送给客户端有最长 10 秒延迟；心跳也依赖定时任务，宕机摘除有几十秒滞后。
  - Nacos 2.x 改用 **gRPC 持久双向流长连接**（底层基于 Netty 与 HTTP/2）：服务端实例变更时通过长连接**主动反向推送（Push）**变更通知给客户端，毫秒级生效；客户端网络连接状态由长连接实时维护，客户端进程崩溃或断网时服务端立刻感知连接断开并摘除其临时实例，无需等心跳超时。gRPC 复用单条 TCP 流上的多路流（Stream）传输不同 RPC 请求，大幅减少连接数与序列化开销。
- **8848 与 9848 端口坑（部署必踩）**：Nacos 2.x 规定客户端 gRPC 端口 = 主 HTTP 端口（8848）**+ 1000 = 9848**，服务端集群节点间 gRPC 通信端口 = 8848 **+ 1001 = 9849**。很多运维在 Docker 或云安全组只映射/放开了 8848，客户端 HTTP 登录、配置查询（有时走兼容接口）看似正常，但注册服务和 gRPC 连接报 \`Server check fail, please check server x.x.x.x, port 9848 is available\`。必须同时映射/放行 8848、9848（集群环境还要 9849）。
- **临时实例 vs 持久实例与一致性协议（Nacos AP/CP 融合架构）**：
  - **临时实例（\`ephemeral=true\`，默认）→ AP 模型 → Distro 协议（阿里自研）**：节点对等（Peer-to-Peer），任何节点都可接写请求先写本机内存，然后异步同步给其他节点，节点间定期比对数据哈希校验和并自动拉取差异修复，最终一致性。即使部分 Nacos 节点故障，剩余节点依然能写入保证可用性，适合微服务实例上下线频繁的场景。临时实例绑定客户端连接活性，连接断开即摘除。
  - **持久实例（\`ephemeral=false\`）与核心元数据 → CP 模型 → JRaft（Raft 共识算法）**：通过 Leader 选举和日志多数派（N/2+1）提交复制保证强一致性，集群过半节点宕机则停止写服务以保证数据绝不丢失。持久实例不随客户端长连接断开而摘除，由服务端主动发 TCP/HTTP 健康检查探活。

### 原理剖析
Distro 协议本质上是为了解决「海量临时实例频繁注册注销时 Raft 强一致共识写放大、吞吐低」的问题。在 AP 模型下，Nacos 对每个实例数据 key 做哈希路由确定一个「负责节点（Responsible Node）」，所有该 key 的状态同步最终收敛到负责节点，其他节点收到写请求会本机先落并异步转发给负责节点；节点之间用健康检查/校验和机制保证分区恢复后能自愈合并数据。而 Raft（JRaft）要求 Leader 收到写日志后必须复制给过半 Follower 并收到 ack 才能 commit 应用到状态机，脑裂分区下少数派节点直接拒绝服务（宁可不可用也不给脏数据），非常适合配置元数据、持久化实例状态这种写频率低但一致性要求极高的数据。客户端 SDK 内部也有故障转移（failover）缓存机制：定期把服务列表快照写到本地磁盘 failover 目录，Nacos 集群全部不可达时客户端读本地快照兜底，保障业务不中断。

### 代码示例
\`\`\`yaml
# Spring Cloud Alibaba Nacos 客户端配置示例
spring:
  cloud:
    nacos:
      server-addr: 127.0.0.1:8848 # 默认会去连 8848+1000=9848 的 gRPC 端口！
      namespace: public           # 命名空间隔离环境（dev/test/prod），注意填命名空间 ID 不是名称
      discovery:
        group: DEFAULT_GROUP
        ephemeral: true           # true=临时实例走 Distro(AP)；false=持久实例走 Raft(CP)
        heart-beat-interval: 5000 # 临时实例心跳间隔（2.x 长连接下的应用层心跳补充）
      config:
        import-check:
          enabled: true
\`\`\`
\`\`\`yaml
# docker-compose 运行 Nacos 2.x standalone 必须同时暴露 8848 和 9848！
services:
  nacos:
    image: nacos/nacos-server:v2.3.2
    environment:
      - MODE=standalone
      - NACOS_AUTH_ENABLE=true
    ports:
      - "8848:8848"
      - "9848:9848" # 客户端 gRPC 端口，漏配必然连接失败
\`\`\``,
        relatedPointIds: ['microservice-core', 'distributed-transaction-intro'],
        relatedDocs: [{ text: 'Nacos 2.x gRPC 与一致性协议', link: '/java/microservice-governance#nacos-internals' }]
      },
      {
        id: 'msc-nacos-config-refresh',
        question: 'Nacos 配置中心动态刷新原理是什么？为什么 @ConfigurationProperties 不加 @RefreshScope 也能自动更新，而普通 @Value 字段不加就不生效？',
        tags: ['Nacos Config', '动态刷新', '@RefreshScope', 'ConfigurationProperties'],
        difficulty: '进阶',
        answer: `### 参考答案
- **配置下发机制演进**：
  - 1.x 用 **HTTP 长轮询（Long Polling）**：客户端把监听的 dataId/group 和本地配置 MD5 发给服务端 \`/v1/cs/configs/listener\`，服务端不立即返回，而是挂起请求并开启 **29.5 秒** 定时检查（每 10ms 对比一次 MD5），一旦发现配置变更立即唤醒返回变更的 dataId 列表，客户端收到后再发 GET 请求拉取最新完整内容；若 29.5 秒无变化返回空响应，客户端立即发起下一轮轮询。长轮询兼顾了实时性（秒级内）和避免频繁空请求压垮服务端。
  - 2.x 走 **gRPC 长连接推送**：配置变更后服务端通过长连接主动推 \`ConfigChangeNotifyRequest\` 通知客户端「这个配置变了」，客户端再拉取详情并对比 MD5，实时性更快、服务端挂起 HTTP 连接开销更小。
- **Spring Cloud 属性刷新四步链**：Nacos 监听器收到新内容 → 重建并替换 Spring \`Environment\` 中的 \`NacosPropertySource\` → 发布 Spring 事件 \`EnvironmentChangeEvent\` → \`ConfigurationPropertiesRebinder\`（ConfigurationProperties 重绑定器）和 \`RefreshScope\` 分别处理监听。
- **为什么 @ConfigurationProperties 不用加 @RefreshScope，而 @Value 必须加**：
  - \`@ConfigurationProperties\` 标注的普通 Bean 虽然本身默认单例，但 Spring Cloud 的 \`ConfigurationPropertiesRebinder\` 监听 \`EnvironmentChangeEvent\`，会取出所有该类 Bean 用新 Environment 的 Binder **重新执行属性绑定（Setter 注入新值）**，所以不用加 @RefreshScope 也能自动更新。
  - \`@Value("\${app.rate-limit}")\` 普通单例 Bean 的字段值是在 Bean 初始化阶段由 \`AutowiredAnnotationBeanPostProcessor\` 解析占位符**一次性注入死值**的，Environment 变了没人再去给这个字段赋新值。加上 \`@RefreshScope\` 后，Spring 为该 Bean 生成一个**代理对象（Scoped Proxy）**：配置刷新事件触发时把代理背后缓存的旧目标实例标记销毁（下次访问时销毁重建），下次外部调用该 Bean 的方法时，RefreshScope 重新从 Spring 容器实例化目标对象，此时 \`@Value\` 就会从最新 Environment 解析出新值！

### 原理剖析
RefreshScope 继承自 GenericScope，是一个自定义的 Bean 作用域（scope = "refresh"）。它的 get() 方法内部逻辑是：先从当前 BeanFactory 维护的 scopedObjects 缓存 Map（ConcurrentHashMap）里按 beanName 找目标实例，找不到就调用工厂回调（创建真实 Bean 对象并执行依赖注入）放进缓存 Map 返回，之后所有对该代理 Bean 的调用都被反射转发给缓存 Map 里的那个实例。当配置变更触发 \`RefreshScope.refreshAll()\` 时，它会清空缓存 Map（以及底层 Scope 的缓存引用），旧实例虽然被标记了 disposal 回调，但如果当前还有外部线程正拿着旧实例引用执行长任务，旧实例会执行到任务结束由 GC 回收，而后续新的外部调用从代理进入会拿到全新创建的实例（新 @Value 值）。所以 RefreshScope Bean 中不要把刷新前的值用 \`private final List<...> cachedList = new ArrayList<>(...)\` 永久缓存，也不要在构造器里把其他 Bean 的值提取出来固化成静态 Map，否则重建也拿不到新值。新版 Spring Cloud 推荐用 \`spring.config.import: optional:nacos:xxx.yml\` 代替旧的 bootstrap.yml（bootstrap 默认已不启用）。

### 代码示例
\`\`\`java
// 方式一：推荐！@ConfigurationProperties 不需要 @RefreshScope，rebinder 自动重绑定，天然线程安全
@ConfigurationProperties(prefix = "biz.rate")
@Data
public class RateLimitProps {
    private int qps = 100; // Nacos 修改 biz.rate.qps 后自动绑定新值
    private List<String> whiteIps = new ArrayList<>();
}

// 方式二：@Value 注入动态值必须配合 @RefreshScope，在 Bean 代理上拦截方法调用触发重建
@RestController
@RefreshScope
@RequestMapping("/config-demo")
public class DynamicConfigController {
    @Value("\${biz.rate.qps:100}") // 注意：值写在注解占位符中可配置默认值
    private int qps;

    @GetMapping("/qps")
    public int getQps() {
        // 调用此方法经过 RefreshScope 代理：若刚发生配置刷新，会先从容器中重建本 Bean 再执行方法体
        return qps;
    }
}
\`\`\``,
        relatedPointIds: ['springboot-autoconfig', 'spring-bean-lifecycle', 'spring-ioc-aop'],
        relatedDocs: [{ text: 'Nacos 配置中心与动态刷新源码链路', link: '/java/microservice-governance#nacos-internals' }]
      },
      {
        id: 'msc-sentinel-flow-window',
        question: 'Sentinel 的实时指标统计（滑动窗口）底层是怎么实现的？四种流控效果（直接拒绝、Warm Up、匀速排队）分别适用于什么业务场景？',
        tags: ['Sentinel', '限流', '滑动窗口', 'Warm Up', '漏桶'],
        difficulty: '高频',
        answer: `### 参考答案
- **滑动窗口底层实现（LeapArray + MetricBucket + LongAdder）**：Sentinel 把一段时间区间（如统计周期 intervalInMs = 1000ms，样本窗口数 sampleCount 可设为如 20 个，每个时间桶长度 windowLength = 50ms）组织成一个**固定长度的环形数组 \`LeapArray\`**，数组元素是 \`MetricBucket\`（包含 pass、block、success、exception、rt、occupied 等计数器，每个计数器内部用 **LongAdder** 做无锁多核并行累加避免 CPU 缓存伪共享冲突）。
  - 写指标时：计算当前时间戳落在哪个桶下标 \`idx = (time / windowLength) % bucketCount\`，检查该桶的起始时间 \`windowStart\`：若已过期（新一圈的时间周期），通过 **CAS** 原子地把该桶重置为当前新窗口再计数；若时间还没轮到，正常累加。
  - 读指标时（如 FlowSlot 判断 QPS 是否超限）：遍历环形数组里所有桶，**过滤掉已过期的桶**累加有效桶的 pass 数。这样完全不需要后台定时器线程清理，也没有锁竞争，时间复杂度 O(sampleCount)。相比固定窗口在边界处允许 2 倍流量突刺，滑动窗口拆成多个小桶有效平滑了「上一秒末尾打满 + 下一秒开头打满」的边界突刺问题。
- **四种流控效果（controlBehavior）**：
  1. **直接拒绝（DEFAULT）**：QPS 超过阈值 count 立即抛 FlowException 拒绝多余请求。适合保护能力刚性的下游接口（如支付核心接口，绝不能超配）。
  2. **Warm Up 冷启动/预热（WARM_UP）**：在 \`warmUpPeriodSec\`（如 10 秒）内，系统允许通过的流量阈值**从 \`count / coldFactor\`（默认 coldFactor=3，即初始只放 1/3 流量）逐步爬升到满阈值 \`count\`**。适用：应用刚重启/扩容上线，本地缓存是冷的、JIT 未充分编译、DB 连接池未建立，若瞬间涌入全部流量打穿缓存打到 DB 会雪崩（秒杀开场、定时任务准点触发也常用）。
  3. **匀速排队（RATE_LIMITER，即漏桶算法）**：不立刻拒绝超出 QPS 的请求，而是强制相邻请求按固定时间间隔（\`1000 / count\` 毫秒）排队放行，把突发尖峰流量**拉平成平滑匀速流量**。适用：消息推送、第三方 API 调用限速（对方严格限 50 QPS，突发 200 个请求需排队匀速发出）。**必须设置 \`maxQueueingTimeMs\`（最大排队等待毫秒数）**，超时请求直接丢弃，否则瞬时几千请求排队几分钟会占满全部 Tomcat 工作线程导致服务整体不可用！
  4. **Warm Up + 匀速排队（WARM_UP_RATE_LIMITER）**：结合前两者，预热期速率逐步爬升且通过后还要按间隔匀速放行，适合对下游速率极其敏感的冷启动场景。

### 原理剖析
Sentinel 整体处理流程是一条基于 ProcessorSlot 的责任链（SlotChain）：\`NodeSelectorSlot\`（按调用来源构建树节点）→ \`ClusterBuilderSlot\`（构建资源全局聚合节点 ClusterNode）→ \`StatisticSlot\`（统计 QPS/RT/异常指标到滑动窗口）→ \`AuthoritySlot\`（黑白名单）→ \`SystemSlot\`（系统级保护）→ \`FlowSlot\`（流控判断）→ \`DegradeSlot\`（熔断判断）。FlowSlot 中真正做流控计算的是 \`DefaultController\` / \`RateLimiterController\` / \`WarmUpController\` 等 TrafficShapingController 策略类。匀速排队算法内部计算的是「当前请求的预计通过时间（nextPassTime）」：假设每秒阈值 10（每 100ms 放一个），当前时间 t=1000ms，最近一次通过时间 latestPassedTime=950ms，则期望通过时间 max(t, latest + 1000ms / 10) = 1050ms，通过 CAS 抢占更新 latestPassedTime = 1050ms，当前线程只需计算 \`sleepTime = 1050 - now\` 并 \`LockSupport.parkNanos\` 休眠这段时间再返回放行。

### 代码示例
\`\`\`java
public class SentinelFlowDemo {
    static { initFlowRules(); }

    private static void initFlowRules() {
        List<FlowRule> rules = new ArrayList<>();
        FlowRule warmUpRule = new FlowRule();
        warmUpRule.setResource("seckill-query");
        warmUpRule.setGrade(RuleConstant.FLOW_GRADE_QPS);
        warmUpRule.setCount(1000);                        // 稳定状态允许 1000 QPS
        warmUpRule.setControlBehavior(RuleConstant.CONTROL_BEHAVIOR_WARM_UP);
        warmUpRule.setWarmUpPeriodSec(15);                 // 15 秒内从 ~333 QPS 逐步升到 1000 QPS

        FlowRule rateLimiterRule = new FlowRule();
        rateLimiterRule.setResource("call-thirdparty-sms");
        rateLimiterRule.setGrade(RuleConstant.FLOW_GRADE_QPS);
        rateLimiterRule.setCount(50);                     // 限制匀速 50 QPS（每 20ms 一个）
        rateLimiterRule.setControlBehavior(RuleConstant.CONTROL_BEHAVIOR_RATE_LIMITER);
        rateLimiterRule.setMaxQueueingTimeMs(300);        // 排队超过 300ms 直接拒绝，防线程池堆积雪崩
        rules.add(warmUpRule);
        rules.add(rateLimiterRule);
        FlowRuleManager.loadRules(rules);
    }

    public void querySeckillItem() {
        try (Entry entry = SphU.entry("seckill-query")) {
            // 正常业务逻辑
        } catch (BlockException e) {
            // 被限流拒绝，做降级处理（返回缓存兜底页或友好提示）
            System.out.println("触发限流保护");
        }
    }
}
\`\`\``,
        relatedPointIds: ['perf-rate-limit-circuit', 'perf-high-concurrency'],
        relatedDocs: [{ text: 'Sentinel 滑动窗口与流控规则', link: '/java/microservice-governance#sentinel-rules' }]
      },
      {
        id: 'msc-sentinel-degrade',
        question: 'Sentinel 的三种熔断降级策略是什么？熔断器半开（Half-Open）是怎么恢复的？@SentinelResource 的 blockHandler 和 fallback 有什么区别？生产上 Sentinel 规则放在 Dashboard 手工配有什么隐患？',
        tags: ['Sentinel', '熔断降级', 'blockHandler', 'fallback', '规则持久化'],
        difficulty: '进阶',
        answer: `### 参考答案
- **三种熔断策略（DegradeRule）与半开恢复**：
  1. **慢调用比例（DEGRADE_GRADE_RT）**：统计时间窗口（\`statIntervalMs\`）内，响应时间超过设定阈值（\`count\` 在此策略下代表慢调用毫秒数）的请求比例超过 \`slowRatioThreshold\`，且窗口内总请求数 ≥ \`minRequestAmount\`（最小请求数，防止只有两三个请求就误判熔断），触发熔断。
  2. **异常比例（DEGRADE_GRADE_EXCEPTION_RATIO）**：统计窗口内业务抛异常的比例超过阈值（0~1），且请求数 ≥ minRequestAmount 触发熔断。
  3. **异常数（DEGRADE_GRADE_EXCEPTION_COUNT）**：统计窗口内抛异常的总次数超过 count 触发熔断。
  - **熔断与恢复流程**：触发熔断后熔断器进入 \`Open\` 状态，持续 \`timeWindow\` 秒，期间所有请求直接抛 DegradeException 快速失败（不再真正请求下游，给下游恢复时间）。\`timeWindow\` 到期后进入 **\`Half-Open\`（半开）状态：放行 1 笔试探请求**——如果该请求成功未触发熔断条件，熔断器闭合（\`Closed\`）恢复全部流量；如果这笔试探请求又失败/超时，立刻重新进入 Open 状态继续熔断 timeWindow 秒。
- **blockHandler vs fallback（高频混淆点）**：
  - \`blockHandler\`：专门处理 **BlockException 家族异常**（被 Sentinel 限流 FlowException、熔断 DegradeException、热点参数限流 ParamFlowException 拦截时抛出）。方法签名要求与原方法参数列表完全一致（返回值也要一致），**可在参数末尾额外追加一个 \`BlockException\` 参数**。
  - \`fallback\`：处理**业务代码执行过程中自己抛出的异常（Throwable，例如远程调用超时 SocketTimeoutException、空指针 NPE）**。BlockException 默认优先走 blockHandler（若没配 blockHandler 且 BlockException 也是 Throwable，可能落入 fallback，但语义上严格区分推荐两者都配）。fallback 方法签名同样与原方法一致（可选末尾加 Throwable 参数）；若指定 \`fallbackClass\` 外部类，其中的兜底方法必须声明为 **\`public static\`**。
  - 两个注解都没写或都没接住：异常直接抛给上层，业务未熔断降级。
- **Dashboard 手工配规则的坑**：在 Sentinel Dashboard 网页上直接新增/修改的流控规则，只通过 HTTP 推送到客户端**内存中（MemoryDataSource）**，客户端服务一重启规则全部丢失，且多台客户端重启后规则不一致。生产必须做**规则持久化（数据源模式）**：将规则写成 JSON 存入 **Nacos 配置中心**，通过 \`spring.cloud.sentinel.datasource.*\` 拉取并监听 Nacos 变更自动更新到 FlowRuleManager/DegradeRuleManager；并且约定规则修改统一在 Nacos 控制台改（或改造 Dashboard 为推送修改回 Nacos，保证单一数据源）。

### 原理剖析
Sentinel 的熔断器实现接口为 CircuitBreaker，默认实现是 ExceptionCircuitBreaker（处理异常比例/异常数）和 ResponseTimeCircuitBreaker（处理慢调用比例）。内部使用状态机枚举 State { CLOSED, OPEN, HALF_OPEN } 并用 AtomicReference 保证状态迁移 CAS 安全：OPEN 状态下每次请求进来先检查当前时间是否已过 \`nextRetryTimestamp\`（熔断结束时间戳），若到达则 CAS 竞争把状态从 OPEN 切到 HALF_OPEN（只有一个线程竞争成功拿到试探资格），竞争失败的其余并发请求仍然被拒绝快速失败——这样保证半开恢复时只放极少量请求探路，不会瞬间涌入大批流量把刚恢复的下游再次打垮（区别于 Hystrix 的按并发许可控制，Sentinel 默认半开只允许一笔）。Sentinel 滑动窗口统计异常数依赖 try-with-resources 的 \`Entry.exit()\` 时自动记录异常或捕获异常调用 \`Tracer.traceEntry(e, entry)\`：使用注解 @SentinelResource 时 AOP 切面自动捕获业务异常并调用 \`Tracer.traceEntry\` 记录到 Sentinel 统计节点，但如果业务方法自己 catch 掉异常吞掉不打出来，Sentinel 就不知道发生了异常，异常比例熔断就不会触发！

### 代码示例
\`\`\`java
@Service
public class ProductQueryService {

    // blockHandler 处理限流熔断，fallback 处理真实业务异常；两者签名都与原方法一致
    @SentinelResource(
        value = "getProductDetail",
        blockHandler = "queryBlocked",
        fallback = "queryFallback"
    )
    public String getDetail(Long productId) {
        if (productId == null || productId <= 0) {
            throw new IllegalArgumentException("非法商品ID"); // 业务异常 -> 走 fallback（若定义了 fallback）
        }
        return httpClientGet("http://product-service/detail/" + productId);
    }

    // 处理被限流/熔断拦截：带 BlockException 参数获取具体拒绝原因
    public String queryBlocked(Long productId, BlockException ex) {
        System.out.println("触发 Sentinel 流控/熔断保护: " + ex.getClass().getSimpleName());
        return "{\\"from\\":\\"local-cache-block\\",\\"stock\\":999}"; // 返回本地兜底缓存结果
    }

    // 处理下游超时、网络异常等业务失败：带 Throwable 参数
    public String queryFallback(Long productId, Throwable t) {
        System.out.println("下游服务异常降级: " + t.getMessage());
        return "{\\"from\\":\\"degrade-fallback\\"}";
    }
}
\`\`\``,
        relatedPointIds: ['perf-rate-limit-circuit', 'perf-high-concurrency'],
        relatedDocs: [{ text: 'Sentinel 熔断降级与持久化', link: '/java/microservice-governance#sentinel-rules' }]
      },
      {
        id: 'msc-openfeign-pitfalls',
        question: 'OpenFeign 底层调用流程是什么？为什么生产环境不能用 Feign 默认的 HTTP 客户端？超时配置、多层重试和异步 Header 透传有哪些经典大坑？',
        tags: ['OpenFeign', 'RestClient', '负载均衡', '超时', '重试雪崩'],
        difficulty: '高频',
        answer: `### 参考答案
- **OpenFeign 执行链路**：\`@EnableFeignClients\` 扫描接口注册 \`FeignClientFactoryBean\` → 为接口生成 JDK 动态代理对象（ReflectiveFeign.FeignInvocationHandler）→ \`SpringMvcContract\` 解析 \`@GetMapping\` 等注解生成请求模板 \`RequestTemplate\` → 执行所有自定义 \`RequestInterceptor\`（如透传 Token、TraceId）→ Spring Cloud LoadBalancer 拦截器从注册中心拉取目标服务实例列表并负载均衡选出一个 IP:Port 替换服务名 → 底层 HTTP 客户端真正发出请求 → Decoder 把响应 JSON 反序列化为方法返回类型。
- **默认 HTTP 客户端的坑**：Feign 默认的 \`Client.Default\` 底层用的是 JDK 原生 \`HttpURLConnection\`——**不支持长连接池复用**，每次调用都要新建 TCP 三次握手，高并发下会产生海量 TIME_WAIT 状态套接字耗尽本地端口，性能极低。生产必须引入 \`io.github.openfeign:feign-hc5\`（Apache HttpClient 5）开启连接池，配置 \`spring.cloud.openfeign.httpclient.hc5.enabled=true\` 并设置合理的最大连接数与每路由最大连接数。
- **三大经典坑与解决**：
  1. **超时设置不生效/不合理**：connectTimeout（建连超时，含网络寻址，设 500ms~1s）与 readTimeout（等待对方响应超时，按业务 P99 设如 2~3s）别混；直接在 \`application.yml\` 的 \`spring.cloud.openfeign.client.config.<clientName>.connectTimeout/readTimeout\` 配置最可靠。随意在 \`@Configuration\` 全局类里写 \`@Bean Request.Options\` 会覆盖所有 Feign Client 的超时参数，且要明白 Feign 子上下文配置类不能加 \`@Configuration\` 放主包下被 ComponentScan 全局扫到（否则局部超时配置变全局）。
  2. **多层重试雪崩放大（致命）**：若 Feign 自身 Retryer 默认重试（Feign 默认 Retryer.NEVER_RETRY 不重试，但若人为开了）、Sentinel/Resilience4j 又重试 3 次、上游网关再重试 2 次，下游一次故障会被放大成几十倍的请求量瞬间压垮。**原则：重试只在调用链最外层做一次；内部微服务间禁止默认开启自动重试，确需重试必须确认接口幂等 + 限制最大次数 + 指数退避抖动。**
  3. **Header 透传在异步线程丢失**：同步请求里在 Feign 的 RequestInterceptor 中通过 \`RequestContextHolder.getRequestAttributes()\` 获取当前 HTTP 请求头（RequestAttributes 存在 ThreadLocal 里），一旦 Feign 调用发生在 \`@Async\`、CompletableFuture 或自定义线程池中，ThreadLocal 为空，用户 Token / traceId 透传全部丢失 → 下游鉴权 401！解法：在提交异步任务**之前（主线程中）**先把 Header 提取保存到一个普通 Map/上下文对象里，异步执行时从该上下文取值塞进 Feign 请求头（或使用 TransmittableThreadLocal 跨线程池包装传递）。

### 原理剖析
Feign 动态代理内部对每个接口方法都有缓存的 SynchronousMethodHandler 实例（避免每次调用都重新解析注解元数据）。每次调用时它会执行一个循环（retry loop），根据配置的 Retryer 决定是否继续重试；而 Spring Cloud OpenFeign 默认集成了 Spring Retry（若 classpath 存在 spring-retry）或 LoadBalancedRetry 机制，若负载均衡配置 \`spring.cloud.loadbalancer.retry.enabled=true\`（旧版本默认开启过）就可能出现请求失败后换一台实例重试。这种「换机重试」对于非幂等的 POST 请求尤其危险（第一次请求其实已经在服务端扣了库存只是响应超时了，换台机器再 POST 一次又扣一次！）。所以非幂等请求一定要开启自定义幂等键（如业务订单号作唯一流水号）传给下游做幂等拦截。此外 RestClient / \`@HttpExchange\` 在 Spring Framework 6/7 中提供了更现代的官方替代方案，底层可复用 JDK HttpClient 连接池且原生支持 RestClient 拦截器统一注入上下文。

### 代码示例
\`\`\`yaml
# OpenFeign 生产基础配置（连接池 + 合理超时 + 不盲目重试）
spring:
  cloud:
    openfeign:
      httpclient:
        hc5:
          enabled: true
          max-connections: 200
          max-connections-per-route: 50
      client:
        config:
          default:
            connectTimeout: 1000
            readTimeout: 3000
            loggerLevel: basic
          paymentClient: # 针对特定 Feign 接口单独超时
            connectTimeout: 500
            readTimeout: 1500
\`\`\`
\`\`\`java
// 自定义 RequestInterceptor 安全透传上下文（支持异步线程从自定义上下文快照取值）
@Component
public class FeignAuthInterceptor implements RequestInterceptor {
    // 业务异步线程可通过 TTL / TaskDecorator 提前把 headerMap 写入该 ThreadLocal，Interceptor 优先从这里读
    private static final ThreadLocal<Map<String, String>> HEADER_SNAPSHOT = new ThreadLocal<>();

    @Override
    public void apply(RequestTemplate template) {
        Map<String, String> headers = HEADER_SNAPSHOT.get();
        if (headers == null) {
            ServletRequestAttributes attrs = (ServletRequestAttributes) RequestContextHolder.getRequestAttributes();
            if (attrs != null) {
                String token = attrs.getRequest().getHeader("Authorization");
                if (token != null) template.header("Authorization", token);
            }
        } else {
            headers.forEach(template::header);
        }
    }

    public static void setSnapshot(Map<String, String> headers) { HEADER_SNAPSHOT.set(headers); }
    public static void clearSnapshot() { HEADER_SNAPSHOT.remove(); }
}
\`\`\``,
        relatedPointIds: ['microservice-core', 'perf-rate-limit-circuit', 'mq-reliability-idempotent'],
        relatedDocs: [{ text: 'OpenFeign 执行链路与生产踩坑', link: '/java/microservice-governance#service-invocation' }]
      },
      {
        id: 'msc-seata-at-internals',
        question: 'Seata AT 模式的一阶段和二阶段是怎么实现的？undo_log 记录什么？它是怎么通过全局锁和前后镜像解决脏写问题的？AT 有哪些局限性？',
        tags: ['Seata', 'AT模式', 'undo_log', '分布式事务', '全局锁'],
        difficulty: '高频',
        answer: `### 参考答案
- **三大角色**：TC（Transaction Coordinator，独立部署的 Seata Server 集群，负责全局事务协调与状态存储）；TM（Transaction Manager，在业务发起方通过 \`@GlobalTransactional\` 注解拦截向 TC 申请开启全局事务获得全局唯一 XID）；RM（Resource Manager，在各分支业务库中通过 \`DataSourceProxy\` 代理 JDBC 数据源，管理分支注册、执行与回滚补偿）。
- **AT 一阶段（本地事务直接提交）**：RM 代理业务 SQL 执行时：
  1. 解析 SQL（INSERT/UPDATE/DELETE）并定位主键，执行前查出**前镜像（beforeImage，原始数据快照）**；
  2. 执行真正的业务 SQL，查出**后镜像（afterImage，修改后的新数据快照）**；
  3. 在**同一个本地事务中**把业务数据修改 + 一条包含前后镜像的 \`undo_log\` 记录一起写入数据库并 **commit 提交**（立即释放数据库行锁和连接），同时向 TC 注册分支并汇报状态。
- **二阶段提交与回滚**：
  - 若所有分支成功：TM 通知 TC 全局提交，TC 通知各 RM **异步批量删除各自的 undo_log 记录**即可（非常轻量、毫秒级，所以叫异步提交）。
  - 若某分支失败：TM 通知 TC 全局回滚，TC 向各分支 RM 下发回滚指令。RM 读取 undo_log：
    1. 先查询数据库当前行最新数据，与 \`undo_log\` 中保存的**后镜像 afterImage 做对比**（脏写校验）。
    2. 若当前值 == afterImage（说明没人动过），用 \`beforeImage\` 生成反向补偿 SQL（如恢复原来的 stock）执行并提交本地事务、删除 undo_log。
    3. 若当前值 != afterImage（说明该行已被别的事务改动，发生**脏写**），Seata 不会盲目覆盖，而是记录严重告警日志并标记全局回滚失败，触发人工介入处理（所以生产要提前避免脏写而不是只靠兜底报错）。
- **脏写预防靠全局锁（Global Lock）**：各分支一阶段提交前，会先向 TC 申请该行记录主键维度的**全局锁（TC 端 lock_table 表维护的互斥锁记录）**。如果另一个全局事务已经锁住了这条记录，当前分支提交时抢不到全局锁就会重试等待直至超时回滚本地事务，从提交入口避免了两个全局事务并发改同一行数据。普通非全局本地事务默认不加全局锁，所以业务上尽量不要让全局事务和普通本地事务混写同一批核心表（或者普通本地事务写操作也加 \`@GlobalLock\` 声明参与全局锁检查）。
- **AT 四大局限**：① 只支持关系型数据库（MySQL/Oracle/PG 等）且依赖 SQL 解析生成镜像，**不能回滚 Redis、ES、MQ、外部 HTTP 调用**；② 表必须主键齐全，复杂 SQL/多表 UPDATE/DDL（DDL 隐式提交无法回滚）不支持；③ 默认是最终一致性（一阶段就提交，普通读能读到中间态，相当于读未提交，全局锁主要保证写隔离防脏写）；④ 长事务下全局锁占用冲突大，不能把人工审批等几分钟的操作包在全局事务里（默认全局超时 60s）。

### 原理剖析
Seata AT 之所以性能远超传统 XA 两阶段提交，核心在于「把锁粒度从跨网络的两阶段压缩到了单次本地数据库事务内」。XA 在第一阶段 Prepare 成功后，InnoDB 的行锁和 undo/redo 日志事务句柄必须一直保持打开直到所有分支 Prepare 完成才 Commit，任何一次跨公网/跨机房的 RPC 抖动（比如 500ms）都会导致所有数据库连接和热点行被锁死 500ms，连接池瞬间打满雪崩。AT 在一阶段本地事务几毫秒就 commit 了，用应用层的补偿（undo_log 反向 SQL）替代数据库层的锁等待，属于 BASE 理论（Basically Available, Soft state, Eventually consistent）的典型实践。undo_log 表上的唯一索引 \`UNIQUE KEY (xid, branch_id)\` 不仅防止了同一分支重复插入回滚日志，还在分支重试场景下提供了天然的幂等防线。

### 代码示例
\`\`\`sql
-- 每个参与 AT 事务的业务数据库都必须执行建表语句（注意 Seata 2.x 推荐 utf8mb4 与 DATETIME(6)）
CREATE TABLE IF NOT EXISTS \`undo_log\` (
  \`branch_id\`     BIGINT       NOT NULL COMMENT '分支事务ID',
  \`xid\`           VARCHAR(128) NOT NULL COMMENT '全局事务ID',
  \`context\`       VARCHAR(128) NOT NULL COMMENT 'undo_log上下文',
  \`rollback_info\` LONGBLOB     NOT NULL COMMENT '前后镜像数据',
  \`log_status\`    INT          NOT NULL COMMENT '0:正常 1:全局事务已完成，防重插入标记',
  \`log_created\`   DATETIME(6)  NOT NULL,
  \`log_modified\`  DATETIME(6)  NOT NULL,
  UNIQUE KEY \`ux_undo_log\` (\`xid\`, \`branch_id\`)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

-- 业务代码中只有入口方法加一个注解（业务代码本身不需要手写补偿 SQL）：
\`\`\`
\`\`\`java
@GlobalTransactional(name = "createOrderTx", rollbackFor = Exception.class, timeoutMills = 60000)
public void createOrder(CreateOrderCmd cmd) {
    orderMapper.insert(buildOrder(cmd));               // RM 分支1：写订单表 + 写 undo_log 后本地提交
    stockRpcClient.deduct(cmd.getSku(), cmd.getNum());  // RM 分支2：通过 Header TX_XID 把 XID 传给库存服务代理数据源执行
    // 若此处抛异常或库存服务扣减失败返回异常 -> TM 捕获通知 TC 全局回滚 -> 订单表按 undo_log 前镜像删除插入行，库存表恢复扣减数量
}
\`\`\``,
        relatedPointIds: ['distributed-transaction-intro', 'spring-transaction', 'mysql-transaction-lock'],
        relatedDocs: [{ text: 'Seata AT/TCC/Saga 源码级原理', link: '/java/microservice-governance#seata' }]
      },
      {
        id: 'msc-seata-tcc-saga',
        question: 'Seata TCC 模式的空回滚、幂等、悬挂三大问题是怎么产生的，怎么解决？AT、TCC、Saga、XA 四种分布式事务模式该怎么选型？',
        tags: ['Seata TCC', '空回滚', '幂等', '防悬挂', 'Saga'],
        difficulty: '进阶',
        answer: `### 参考答案
- **TCC 三阶段含义**：把每个业务操作拆成三个方法——\`Try\`（尝试预留资源，如冻结账户金额 freeze_balance、锁定库存预占名额，不做最终扣减）、\`Confirm\`（确认真正扣减预留的资源，必须幂等）、\`Cancel\`（释放 Try 预留的资源回滚预占，必须幂等）。Try 成功后若全部成功走 Confirm，任一失败走 Cancel。
- **三大经典问题成因与解法（面试必背）**：
  1. **空回滚（Try 没执行，Cancel 执行了）**：原因：Try 请求发出后网络超时/未到达参与者机器，事务管理器误判失败或超时，向参与者发起了全局回滚 Cancel。若 Cancel 逻辑简单粗暴执行「可用余额 + 金额」，没冻结过的钱凭空多出来了。**解法**：引入本地事务状态记录表（如 \`tcc_tx_log\`），记录 \`branch_id\`（分支事务唯一 ID）和状态。Cancel 执行前先查该 \`branch_id\`：如果不存在 Try 记录，**插入一条状态为 \`CANCELLED\`（或已回滚标记）的空记录并直接返回成功**，绝不执行退钱逻辑！
  2. **幂等问题（Confirm 或 Cancel 被执行多次）**：原因：TC 通知 Confirm/Cancel 时网络超时收不到响应，TC 的重试定时任务会不断重复发送 Confirm/Cancel 请求。**解法**：Confirm/Cancel 执行前先查状态表，若该 \`branch_id\` 已经是 \`CONFIRMED\` 或 \`CANCELLED\` 状态，直接返回成功不再执行资金变更；更新状态时用带条件的 UPDATE（乐观锁）：\`UPDATE tcc_tx_log SET status='CONFIRMED' WHERE branch_id=? AND status='TRYING'\`，影响行数为 0 说明已被并发处理。
  3. **悬挂问题（Cancel 先执行完了，迟到的 Try 后到达并执行成功）**：原因：Try 请求在网络中严重阻塞延迟，结果排在其后的 Cancel（因超时触发）先到了服务器执行（插入空回滚记录）并返回成功，紧接着迟到的 Try 请求才到达！如果 Try 正常执行冻结了用户资金，而事务早已结束回滚，**这笔被冻结的资源永远没人释放，形成死单悬挂**。**解法**：Try 执行前先查 \`tcc_tx_log\`：若查到该 \`branch_id\` 已经存在（说明已经收到过 Cancel 回滚了），**拒绝执行 Try 直接抛异常返回**！通过数据库行锁或主键唯一约束保证 Try 和 Cancel 对同一 branch_id 的操作互斥串行。
- **四种模式选型对比**：
  - **AT**：几乎零代码侵入（一个注解 + undo_log 表），适合关系型数据库跨服务的普通 CRUD 场景（下单、改状态），性能较好；不适合非关系型资源和长流程。
  - **TCC**：代码侵入大（开发 3 倍接口逻辑），但业务隔离性最好（冻结资源期间外部无法动用冻结额度）、不依赖数据库 undo_log 镜像、**能回滚/补偿非关系型资源**（Redis、缓存、三方接口、渠道额度），适合金融账户资金、高价值库存预占等强业务一致性场景。
  - **Saga**：面向长周期流程（几分钟到几天，如旅游订机票+酒店+租车或含人工审批流程），按状态机顺序执行正事务 T1→T2→T3，失败则执行逆向补偿 C2→C1。无隔离性，补偿不一定能物理撤销（已发出的短信不能收回，只能补发一条道歉/更正短信），适合长链路业务编排。
  - **XA**：数据库原生强一致两阶段提交， Prepare 阶段全局持有行锁时间长、吞吐极低，仅适合短平快的单体跨 Schema 小事务，互联网高并发交易不推荐。

### 原理剖析
TCC 的三大问题本质上都源于「分布式网络异步消息的不确定性」：网络只能保证「最终尽力送达」，无法保证请求按发送顺序到达、也不允许发送方知道超时的接收方到底执行了没有（两将军问题），所以 TC 遇到超时只能保守地触发回滚并无限重试。因此业务侧必须用「持久化状态机（tcc_tx_log 状态字段 TRYING → CONFIRMED/CANCELLED）」来对抗网络乱序和重复投递——把外部非确定性的消息流转成单机数据库内部确定性的状态机跃迁。Seata 框架本身也提供了 \`tcc_fence_log\` 事务围栏表与 \`@TwoPhaseBusinessAction\` 拦截器自动帮业务处理空回滚、幂等和防悬挂（开启 useTCCFence = true），免去手写三张表逻辑，但理解底层原理能帮你排查 Seata 回滚日志中的 Fence 拦截报错。另外注意 TCC 的 Cancel 方法本身要求尽量简单，不要在 Cancel 里再去调不稳定的远程接口，否则「Cancel 失败」会成为新的死循环重试点。

### 代码示例
\`\`\`java
// 手写业务侧防悬挂 + 空回滚 + 幂等核心逻辑示意（一个本地事务内完成状态检查与资源变更）
@Transactional
public void cancel(String xid, long branchId) {
    // 1. 用悲观锁或 insert 原子查询状态表，保证并发 Cancel/Try 串行化
    TccTxLog log = txLogMapper.selectByBranchIdForUpdate(branchId);
    if (log == null) {
        // 2. 空回滚：Try 根本没来过，插入 CANCELLED 占位记录防后续迟到 Try 执行，直接返回成功！
        txLogMapper.insert(new TccTxLog(xid, branchId, "CANCELLED"));
        return;
    }
    if ("CANCELLED".equals(log.getStatus())) return; // 3. 已回滚过 -> 幂等直接返回
    if ("CONFIRMED".equals(log.getStatus())) return; // 已确认的不能回滚（防御性日志告警）

    // 4. 正常释放 Try 阶段冻结的资金
    accountMapper.unfreezeBalance(log.getAccountId(), log.getAmount());
    txLogMapper.updateStatus(branchId, "CANCELLED");
}

@Transactional
public void tryFreeze(String xid, long branchId, long accountId, BigDecimal amount) {
    // 先插状态或查状态：若已存在 CANCELLED 记录（说明 Cancel 先到了）直接抛异常拒绝悬挂！
    try {
        txLogMapper.insert(new TccTxLog(xid, branchId, "TRYING", accountId, amount));
    } catch (DuplicateKeyException e) {
        // 主键冲突说明要么已 Try 过（幂等返回），要么已 Cancel（抛出异常终止）
        TccTxLog exist = txLogMapper.selectByBranchId(branchId);
        if (!"TRYING".equals(exist.getStatus())) {
            throw new IllegalStateException("事务已回滚关闭，拒绝执行悬挂的 Try");
        }
        return; // 已 TRYING 过幂等返回
    }
    // 执行真正的冻结 SQL：UPDATE account SET freeze = freeze + ?, balance = balance - ? WHERE id = ? AND balance >= ?
    accountMapper.freezeBalance(accountId, amount);
}
\`\`\``,
        relatedPointIds: ['distributed-transaction-intro', 'mq-reliability-idempotent'],
        relatedDocs: [{ text: 'Seata AT/TCC/Saga 选型与原理', link: '/java/microservice-governance#seata' }]
      },
      {
        id: 'msc-otel-micrometer-tracing',
        question: 'OpenTelemetry 和 Micrometer Tracing 是什么关系？W3C traceparent 请求头里有什么？为什么线上日志里经常跨线程就丢失 traceId，怎么解决？生产采样率怎么设？',
        tags: ['OpenTelemetry', 'Micrometer Tracing', '链路追踪', 'traceparent', '采样率'],
        difficulty: '进阶',
        answer: `### 参考答案
- **两者关系**：**Micrometer Tracing 是 Spring 官方定义的链路追踪抽象门面**（类似 SLF4J 之于日志），提供统一的 Tracer、Span、CurrentTraceContext 接口，替代了已停止维护的 Spring Cloud Sleuth；**OpenTelemetry（OTel）是 CNCF 主导的开放可观测性标准与具体实现 SDK**（定义 Trace/Metrics/Logs 数据模型与 OTLP 上报协议）。生产组合方式是：业务代码和 Spring 自动埋点用 Micrometer Observation/Tracing API，底层桥接 \`micrometer-tracing-bridge-otel\` 把 Span 转交给 OpenTelemetry SDK 通过 OTLP（端口 4318 HTTP 或 4317 gRPC）上报到 Jaeger/Tempo/OTel Collector。Boot 4 直接引 \`spring-boot-starter-opentelemetry\` 一个依赖就全带齐了。
- **W3C traceparent 结构**：格式为 \`00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01\` 四段：
  - \`00\`：规范版本号；
  - **32 位十六进制 trace-id**：整条请求链路的全局唯一 ID（跨微服务保持不变）；
  - **16 位十六进制 parent-id（当前 span-id）**：当前 Span 的唯一 ID（下一跳服务收到后把它作为自己的 parentSpanId，形成树状父子关系）；
  - **2 位 trace-flags 标志位**：\`01\` 表示 sampled（已采样，需要把链路记录上报给后端），\`00\` 表示不采样。
- **跨线程丢失 traceId 原因与解决**：Micrometer Tracing / OTel 默认的 CurrentTraceContext 底层是用 \`ThreadLocal\` 保存当前 Span 作用域的。业务代码里用 \`CompletableFuture.supplyAsync\`、手动开 \`new Thread\`、自定义 ExecutorService 线程池跑异步任务时，子线程与父线程 ThreadLocal 隔离，子线程 Span 上下文为空，日志里 traceId 就是空白且链路断成两棵孤立的 Trace 树。**解决办法**：用 Micrometer Context Propagation 的 \`ContextSnapshot\` 在提交任务前捕获上下文，再用 \`snapshot.wrap(runnable)\` 或 \`ContextExecutorService.wrap(executor, ...)\` 包装任务和线程池（或在自定义线程池重写 execute/ThreadFactory 时复制上下文）；跨 Kafka/MQ 异步消息传递则需要消息头携带 traceparent 并在消费端手动提取续接 Span。Spring 默认的 \`@Async\` TaskExecutor 在 Spring Boot 配置开启上下文传播后能自动包装上下文。
- **采样策略怎么设**：不要把生产全量流量 \`sampling.probability=1.0\` 打到存储（大促一秒几十万 Span 会把存储 IO 打爆且存储费用天价）。默认线上设 \`0.1\`（10%）或 \`0.01\`（1%）**头部采样（Head-based Sampling）**；更高级的排障导向方案是 **尾部采样（Tail-based Sampling）**——在 OTel Collector 端配 \`tail_sampling\` 策略：等业务链路的所有 Span 都到齐后判断，**所有包含异常错误（status=ERROR）或耗时超过阈值（如 >1s 慢请求）的链路 100% 保留，正常链路只采样 1%**，既不漏掉故障现场又节省 99% 的存储空间。

### 原理剖析
OpenTelemetry 的链路追踪分三层：Instrumentation（埋点层：对 Servlet、RestClient、JDBC、Redis 等通过拦截器/切面自动创建子 Span，并在发起 HTTP 调用前把当前 SpanContext 注入到 HTTP Headers 的 traceparent/tracestate 中）→ Context Propagation（上下文传播层：通过 TextMapPropagator 负责跨进程序列化/反序列化 traceparent，进程内跨线程通过 CurrentTraceContext 管理）→ SDK 处理与导出层（SpanProcessor 管道，通常配置 BatchSpanProcessor 批量缓冲 Span 结束后异步发往 OTLP Exporter，这样应用线程不会在业务方法结束时同步等待网络上报到 Jaeger，把追踪对业务耗时的影响压到微秒级）。日志里能打印 traceId 是因为框架在创建 Span Scope（进入作用域）时同步往 SLF4J 的 MDC（底层也是 ThreadLocal Map）写入了 \`traceId\` 和 \`spanId\` 键值，关闭 Scope 时清除，因此任何与 Trace 上下文脱离的线程 MDC 里自然为空。

### 代码示例
\`\`\`java
@Service
public class OrderRiskService {
    private final Tracer tracer;

    public OrderRiskService(Tracer tracer) { this.tracer = tracer; }

    public void checkAndProcess(String orderNo) throws Exception {
        // 1. 手动开启业务自定义 Span 并建立 Scope（注意 try-with-resources 关闭 ws 只是恢复上下文，span.end() 才是真正结束计时上报！）
        Span span = tracer.nextSpan().name("order-risk-check").tag("order.no", orderNo).start();
        try (Tracer.SpanInScope ws = tracer.withSpan(span)) {
            // 2. 捕获当前线程的完整上下文快照（包含 traceId 与 MDC），跨线程安全传递
            ExecutorService executor = Executors.newVirtualThreadPerTaskExecutor();
            ContextSnapshot snapshot = ContextSnapshot.captureAll();
            Future<Boolean> f = executor.submit(snapshot.wrap(() -> callRemoteRiskEngine(orderNo)));
            span.tag("risk.result", String.valueOf(f.get(1, TimeUnit.SECONDS)));
        } catch (Exception e) {
            span.error(e); // 把异常信息记到 Span 中，Jaeger 上会高亮标红该节点
            throw e;
        } finally {
            span.end(); // 必须调用，否则该 Span 一直不结束不会导出到后端！
        }
    }

    private boolean callRemoteRiskEngine(String orderNo) { return true; }
}
\`\`\`
\`\`\`yaml
# Spring Boot 3.2/3.5 配置示例（Boot 4 用 management.opentelemetry.tracing.export.otlp.endpoint）
management:
  tracing:
    sampling:
      probability: 0.1 # 默认采样 10%，排障可动态配置调高
    propagation:
      type: w3c        # 标准 W3C traceparent 头格式
  otlp:
    tracing:
      endpoint: http://localhost:4318/v1/traces
logging:
  pattern:
    level: "%5p [app,%X{traceId:-},%X{spanId:-}]"
\`\`\``,
        relatedPointIds: ['microservice-core', 'concurrent-threadpool'],
        relatedDocs: [{ text: '分布式链路追踪与 OTel 实战', link: '/java/microservice-governance#observability-tracing' }]
      },
      {
        id: 'msc-prometheus-promql-cardinality',
        question: '为什么 Prometheus 的 Counter 不能直接取值画图，必须配 rate()？P95/P99 延迟和 5xx 错误率的 PromQL 怎么写？什么是「高基数标签爆炸」，为什么不能把 userId 打进 Micrometer 标签里？',
        tags: ['Prometheus', 'PromQL', 'Micrometer', 'Grafana', '高基数'],
        difficulty: '高频',
        answer: `### 参考答案
- **Counter 为什么要用 rate()**：Counter（计数器）是**单调递增累计值**，从进程启动一直累加，只有进程重启清零。直接画原始值，一条平缓上涨的斜线既看不出当前流量突增也看不出突降，且重启时数值断崖归零看起来像暴跌。必须用 \`rate(metric[5m])\`（计算 5 分钟窗口内每秒平均增长速率，并自动处理 Counter 归零重置修正）或 \`increase(metric[5m])\`（窗口内总增量 = rate×窗口秒数）转换成 QPS/每秒速率，重启归零也不会造成负值毛刺。窗口长度至少是抓取间隔（scrape_interval，如 15s）的 4 倍以上。
- **PromQL 核心公式**：
  - 接口 QPS：\`sum(rate(http_server_requests_seconds_count[5m])) by (uri)\`。
  - 平均延迟：\`sum(rate(http_server_requests_seconds_sum[5m])) by (uri) / sum(rate(http_server_requests_seconds_count[5m])) by (uri)\`。
  - **P95 / P99 延迟（直方图分位数）**：前提是 Timer 开启了 \`publishPercentileHistogram(true)\` 或配置了 SLO 桶生成 \`_bucket\` 序列。公式：\`histogram_quantile(0.95, sum(rate(http_server_requests_seconds_bucket[5m])) by (le, uri))\`。注意 **\`by (le, uri)\` 必须保留桶边界标签 le**（le 表示 less than or equal，分桶上界），否则 histogram_quantile 拿不到直方图分布；且聚合标签必须包含 \`le\`，所有参与实例桶边界必须一致，计算的是**各实例分位数聚合后的全局近似 P95**，不是平均值的 P95。
  - **5xx 错误率**：\`sum(rate(http_server_requests_seconds_count{status=~"5.."}[5m])) by (application) / sum(rate(http_server_requests_seconds_count[5m])) by (application) * 100\`。注意分子分母 \`by\` 聚合后的标签维度必须一致才能对齐相除。
- **高基数标签爆炸（Cardinality Explosion）**：Prometheus 时序数据库（TSDB）中，指标名 + **每一个不同取值的标签组合** 就对应一条独立的时间序列（存储在内存 map 和磁盘 block 中）。如果你给 Counter 写了 \`.tag("userId", String.valueOf(userId))\` 或 \`.tag("orderNo", orderNo)\` 甚至把未匹配路由的原始请求 URL（\`/api/order/93847291\`）写进 uri 标签，每个用户/订单号都会产生一条新的时间序列——100 万用户 × 5 个接口就是 **500 万条活跃时间序列**，会导致 Prometheus 内存暴涨 OOM、WAL 写入磁盘撑爆、查询超时全线告警失效。
  - **正确做法**：标签只放**有限可枚举的低基数值**（如 uri 用 Spring 路由模板 \`/api/orders/{id}\` 而非真实参数；channel 只放 wechat/alipay 等有限枚举；status 放 HTTP 状态码）。userId/orderNo 放到**日志文本**或链路追踪 Span 属性里（支持按 ID 搜索定位），业务金额分布分析放数仓 ClickHouse，不进 Prometheus Tag。
- **Micrometer Gauge 弱引用坑**：\`Gauge.builder("queue.size", queueObj, Queue::size)\` 默认对被观测对象 queueObj 持有的是**弱引用（WeakReference）**！如果把一个局部变量或方法里 new 出来的对象传给 Gauge，下一波 GC 后对象被回收，Gauge 就永远报 NaN 或不再更新。必须保证被观测对象由 Spring 单例 Bean 属性等长期强引用持有。

### 原理剖析
Prometheus 的 Pull 拉取模型按固定周期抓取目标端点（如 Actuator /actuator/prometheus），拉取的数据其实是瞬时的单调累加 Counter 值。PromQL 的 \`rate()\` 底层函数计算的是窗口首尾样本差值除以首尾时间戳差，并做**边界外推**（假设窗口起点前和终点后也有等速增长）消除样本不对齐误差；当检测到样本值比前一个样本变小时，Prometheus 认为发生了 Counter Reset（进程重启），自动把前一个样本值视为重置后的起点补偿回增量里，因此 rate() 结果永远非负。但是 rate() 处理不了「一台实例彻底下线从此不再产生样本」导致的短期序列残留问题，而 histogram_quantile 是基于线性插值在相邻两个桶之间按累计比例估算分位数值（所以桶划分越贴合业务延迟区间，P99 估算越准），这也是为什么如果桶设得特别粗（比如只有 0.1s、1s、10s 三档），算出来的 P95 会严重失真。

### 代码示例
\`\`\`promql
# Grafana 告警常用 PromQL 模板（粘贴到 Grafana Explore 直接可验证）

# 1. 最近 5 分钟各接口 5xx 错误率大于 2% 的接口（配告警：for: 2m）
(
  sum(rate(http_server_requests_seconds_count{status=~"5.."}[5m])) by (application, uri)
  /
  sum(rate(http_server_requests_seconds_count[5m])) by (application, uri)
) > 0.02

# 2. 服务各实例 P95 延迟（要求 Micrometer 配置 SLO 桶或开启 Histogram）
histogram_quantile(0.95,
  sum(rate(http_server_requests_seconds_bucket{application="order-service"}[5m])) by (le, instance)
)

# 3. 数据库连接池等待线程数（HikariCP 饱和度告警：pending 持续大于 0 说明连接不够用或慢 SQL 拖住）
hikari_connections_pending

# 4. 实例宕机探测（Prometheus 抓取失败时 up 指标变为 0）
up{job="spring-boot-apps"} == 0
\`\`\`
\`\`\`java
// Micrometer Timer 正确的 SLO 桶配置（生成标准 _bucket 供 histogram_quantile 计算）
MeterRegistry registry = ...; // 注入
Timer timer = Timer.builder("biz.order.create.latency")
        .tag("channel", "app") // 有限枚举标签，安全！绝不 tag("orderId", ...)
        .serviceLevelObjectives(Duration.ofMillis(50), Duration.ofMillis(100),
                Duration.ofMillis(200), Duration.ofMillis(500), Duration.ofSeconds(1))
        .publishPercentileHistogram(true)
        .register(registry);
\`\`\``,
        relatedPointIds: ['jvm-tuning-troubleshoot', 'perf-high-concurrency'],
        relatedDocs: [
          { text: 'Micrometer 指标模型与高基数禁忌', link: '/java/observability-devops#micrometer-metrics' },
          { text: 'PromQL 核心公式实战', link: '/java/observability-devops#prometheus-promql' }
        ]
      },
      {
        id: 'msc-arthas-k8s-graceful',
        question: '线上接口变慢或 CPU 飙高怎么用 Arthas 快速定位？Kubernetes 的 livenessProbe 和 readinessProbe 配错有什么灾难后果？Java 服务在 K8s 中如何实现完整优雅停机？',
        tags: ['Arthas', 'Kubernetes', '优雅停机', '探针', 'OOMKilled'],
        difficulty: '进阶',
        answer: `### 参考答案
- **Arthas 在线定位（无需重启进程）**：执行 \`java -jar arthas-boot.jar\` attach 目标 Java PID 后：
  - **CPU 飙高**：执行 \`dashboard -n 5\` 看线程/GC 概览，执行 \`thread -n 3\` 直接列出 CPU 占用最高的 3 个线程及完整堆栈（看是在死循环正则回溯、序列化死循环还是业务大循环计算）。查死锁用 \`thread -b\`。若 \`thread -n\` 显示耗 CPU 最多的是 GC 线程，则转查堆内存（\`dashboard\` 看 GC 频率与老年代占用基线）。
  - **接口变慢定位慢在哪一步**：\`trace com.x.OrderService create '#cost > 200' -n 5\` 只追踪耗时超过 200ms 的调用，打印方法内部每一层子方法耗时占比（%），一眼定位是卡在 MyBatis SQL 查询还是 Feign 远程 HTTP 调用（配合 JDBC URL 看 SQL 耗时）。注意生产 trace 一定要加耗时过滤条件和 \`-n 次数\` 限制，否则全量方法追踪本身就有性能开销。
  - **看入参与返回值**：\`watch com.x.OrderService create '{params[0], returnObj, throwExp}' '#cost>100' -x 3 -n 5\`（\`-x\` 控制对象展开深度）。代码怀疑没发最新包用 \`jad --source-only com.x.OrderService\` 反编译线上实际运行的类字节码确认；怀疑 jar 包冲突类加载错版本用 \`sc -d 全类名\` 看类是从哪个 jar 路径加载的。
  - **OOM 排查**：传统方式 \`jcmd <pid> GC.heap_dump dump.hprof\` 导堆文件用 MAT 看 Dominator Tree（保留堆 Retained Heap 最大的对象，Path to GC Roots 找强引用链），或者访问 Actuator heapdump（注意生成会 Full GC 卡顿）。
- **K8s liveness vs readiness 配错的灾难**：
  - \`livenessProbe\`（存活探针）失败会导致 K8s **杀掉容器并重启**；\`readinessProbe\`（就绪探针）失败只是把该 Pod 从 Service Endpoints 流量列表中**摘除，不重启**。
  - **最大灾难**：在 livenessProbe 里检查下游 MySQL/Redis/第三方接口（比如配成 Spring Boot 默认的 \`/actuator/health\` 聚合健康检查——默认 \`/actuator/health\` 包含 db、redis、mq 等所有 HealthIndicator！）。一旦下游数据库短暂抖动超时，所有业务 Pod 的 liveness 同时失败 → **K8s 把所有业务实例全部重启** → 大量实例同时冷启动疯狂建数据库连接 → **把本来快恢复的 MySQL 彻底压垮（重启风暴雪崩）**！
  - **正确配置**：liveness 只指向轻量的 \`/actuator/health/liveness\`（只反映 Spring 内部存活状态，不查外部依赖），且配 \`startupProbe\` 防慢启动 Java 应用被 liveness 误杀；readiness 指向 \`/actuator/health/readiness\`（应用就绪可接流量），同时注意也不要放太激进的外部依赖重检查，否则同一外部依赖故障会把所有实例 Endpoints 清零导致整个服务无人接流量。
- **JVM 内存超过 Pod limits 与优雅停机全链路**：
  - **OOMKilled（Exit 137）**：JVM 总内存 = 堆（-Xmx）+ Metaspace + Netty 直接内存 + 线程栈 + CodeCache。若只设 \`-Xmx2g\` 而 Pod memory limit 也是 \`2Gi\`，堆外加起来超 2Gi 会被 Linux cgroup **直接物理杀掉（OOMKilled，没有 Java OOM 堆栈！）**。正确做法：堆用 \`-XX:MaxRAMPercentage=65.0\` 按 limits 百分比分配，限制 \`-XX:MaxDirectMemorySize\`，配 \`-XX:+ExitOnOutOfMemoryError\`，且 memory 的 \`requests\` 设为等于 \`limits\`（Guaranteed QoS 防止被节点内存压力优先驱逐）。CPU limit 过小还会触发 **CPU Throttling（CFS 限流）**——平均 CPU 看着只有 30%，但每 100ms 配额内提前用完就被冻结 90ms，接口 P99 周期性抖动飙升。
  - **优雅停机完整四步**：
    1. K8s 删除 Pod 时先发 \`preStop\` 钩子并启动 \`terminationGracePeriodSeconds\` 倒计时：配置 \`preStop\` 执行 \`sleep 10\`（或调用接口把 Nacos 实例权重调 0 并注销）。**为什么要 sleep 这 10 秒？** 因为从 K8s Endpoints 移除、Nacos 注销到上游客户端本地负载均衡缓存列表（默认缓存 30s）刷新存在 1~15s 延迟，直接停服务上游还会继续把请求打到旧 IP 报 Connection refused！
    2. preStop 结束后 K8s 向容器内 **PID 1 的 Java 进程发送 SIGTERM**（Dockerfile 必须用 \`ENTRYPOINT ["java", ...]\` exec 数组格式启动 Java 作为 PID 1，不能用 \`sh -c "java -jar ..."\` 否则 Java 拿不到 SIGTERM 最后只能等超时 SIGKILL 强杀！）。
    3. Spring Boot 收到 SIGTERM：配置 \`server.shutdown: graceful\` 和 \`spring.lifecycle.timeout-per-shutdown-phase: 30s\`（必须小于 terminationGracePeriodSeconds 剩余预算），Tomcat 拒绝新请求但继续跑完已接入的在途请求，然后关闭 Kafka Consumer（触发 Rebalance 把分区平滑交接给其他实例）、关闭线程池与 HikariCP。
    4. 若总时长超过 \`terminationGracePeriodSeconds\`（建议设 60s），K8s 发 **SIGKILL 强制杀死**。

### 原理剖析
Arthas 的底层原理是通过 JDK Attach API 将 Arthas Agent jar 动态注入到目标运行中的 JVM，利用 Instrumentation 的 \`retransformClasses\` 字节码重转换能力，在目标方法入口/返回/异常出口插入字节码探针回调 Arthas 的 Spy 类。由于 JVM 规范禁止 retransform 修改类结构（不能加字段），Arthas 给类增强时用静态字段或弱引用映射表保存拦截器回调对象。trace 命令的实现是在目标类调用的每个内部方法出入口也插入计时点，用 ThreadLocal 维护方法调用栈深度来计算每一层的独占耗时和总耗时占比，因此嵌套层数特别深的代码用 trace 会放大开销，生产一定要加 \`#cost > xxx\` 条件——但注意：**\`#cost\` 条件是在方法完整执行完退出后判断的，trace 的耗时过滤只能在输出阶段过滤已经统计过的慢调用，方法统计本身的字节码插桩开销在匹配 trace 路径时已经发生**，所以生产高并发接口 trace 限定时长并限时退出（默认 Arthas 命令执行完设定次数或手动 quit/stop 会卸载重置类字节码恢复原状）。

### 代码示例
\`\`\`bash
# Arthas 实用命令速查（生产加 -n 与耗时条件）
thread -n 3                        # 查看 CPU 占用前 3 的线程栈
thread -b                          # 自动查找死锁线程
trace com.example.OrderService create '#cost > 200' -n 5
watch com.example.OrderService create 'params[0]' 'params[0].amount > 10000' -x 2 -n 3
jad --source-only com.example.OrderService # 反编译验证线上跑的代码版本
\`\`\`
\`\`\`yaml
# Spring Boot 优雅停机 + K8s Deployment 探针与生命周期配置
server:
  shutdown: graceful
spring:
  lifecycle:
    timeout-per-shutdown-phase: 25s # 留出时间给在途请求与 MQ 消费者收尾
management:
  endpoint:
    health:
      probes:
        enabled: true
\`\`\`
\`\`\`yaml
# K8s Deployment 核心片段
spec:
  template:
    spec:
      terminationGracePeriodSeconds: 60 # 必须 > preStop 时间 + Spring 停机超时 + 缓冲余量
      containers:
        - name: app
          env:
            - name: JAVA_TOOL_OPTIONS
              value: "-XX:MaxRAMPercentage=65.0 -XX:+ExitOnOutOfMemoryError"
          lifecycle:
            preStop:
              exec:
                command: ["sh", "-c", "sleep 10"] # 预留服务发现与负载均衡缓存摘除窗口，防止残余请求打空
          startupProbe:
            httpGet: { path: /actuator/health/liveness, port: 8080 }
            failureThreshold: 30
            periodSeconds: 5
          livenessProbe:
            httpGet: { path: /actuator/health/liveness, port: 8080 } # 绝不查 db/redis！
            failureThreshold: 3
            periodSeconds: 15
          readinessProbe:
            httpGet: { path: /actuator/health/readiness, port: 8080 }
            failureThreshold: 3
            periodSeconds: 10
          resources:
            requests: { cpu: "500m", memory: "2Gi" }
            limits:   { cpu: "2", memory: "2Gi" }
\`\`\``,
        relatedPointIds: ['linux-docker-deploy', 'jvm-tuning-troubleshoot', 'microservice-core'],
        relatedDocs: [
          { text: 'Arthas 在线诊断进阶命令', link: '/java/observability-devops#arthas' },
          { text: 'Kubernetes 探针、资源与优雅停机', link: '/java/observability-devops#kubernetes-deploy' }
        ]
      }
    ]
  }
]
