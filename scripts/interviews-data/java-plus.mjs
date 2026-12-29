// Java 进阶面试题库补充：Redis/MQ 深挖 + 并发/JVM 高频追问（ESM）
// 题目依据 JavaGuide、小林coding 及近一年面经中的高频追问点整理，全部独立撰写答案与示例。

export const sets = [
  {
    slug: 'redis-mq-advanced',
    title: 'Redis 与消息队列进阶八股',
    category: 'java',
    description: '聚焦 Redis 分布式锁续期与红锁争议、Cluster 槽位与脑裂、Bigkey 治理、延迟双删局限，以及 MQ 消息不丢、幂等、顺序、积压与 Kafka ISR/零拷贝等高阶追问。',
    questions: [
      {
        id: 'redis-mq-plus-01',
        question: 'Redis 为什么用跳表实现有序集合（ZSet）？渐进式 rehash 和 bigkey 治理怎么做？',
        tags: ['Redis', '跳表', '渐进式rehash', 'bigkey'],
        difficulty: '进阶',
        answer: `### 参考答案
- ZSet 底层在数据量小且元素短时用 listpack（旧版 ziplist），超过阈值转为 skiplist + dict 组合结构。
- 选跳表而不选红黑树：跳表基于随机层数的多级链表，范围查询（ZRANGE）找到起点后沿底层链表顺序遍历即可，无需像红黑树做复杂中序回溯；并发场景下局部修改加锁粒度更友好；实现简单、平均复杂度 O(log N)。
- Redis 字典（dict）扩容采用渐进式 rehash：同时保留 ht[0] 和 ht[1] 两张哈希表，分配 ht[1] 更大空间后，每次执行增删改查命令顺带迁移一个桶，并在后台定时任务中辅助迁移，迁移期间查询同时查两张表，rehashidx 记录进度，避免一次性搬迁百万键导致长时间阻塞。
- bigkey 治理：先用 \`redis-cli --bigkeys\` 或 \`MEMORY USAGE key\` 离线扫描定位；删除禁用阻塞主线程的 \`DEL\`，改用 \`UNLINK\`（异步释放内存）；大 Hash/List 拆分成分片 key，过期时间打散，禁止 O(N) 的 HGETALL/KEYS * 打满主线程。

### 原理剖析
Redis 主线程负责命令执行，任何 O(N) 大对象操作（如对百万级 Hash 执行 HGETALL、对大 String 频繁 append 后整体读取、执行 DEL 释放巨型对象）都会独占事件循环，引发所有客户端请求排队、延迟飙升甚至触发哨兵误判故障转移。渐进式 rehash 本质是「把一次性的 O(N) 成本摊销到后续每次操作上」，但若某 key 长期只读不写且不再触发迁移，后台 cron 会兜底完成搬迁。UNLINK 只是把键从键空间摘除并放入后台惰性释放队列，由 bio 线程真正 free 内存，主线程立刻返回。

### 代码示例
\`\`\`bash
# 扫描 bigkey（生产建议在从节点低峰期执行，加 -i 休眠间隔防压垮主节点）
redis-cli -h 127.0.0.1 -p 6379 --bigkeys -i 0.1
# 查看单个 key 占用内存（字节）与元素个数
MEMORY USAGE user:profile:1001
HLEN user:cart:1001
# 异步删除大 key，避免主线程阻塞
UNLINK big:hash:key

# 伪代码：大 Hash 拆分为按桶哈希分片，单分片控制在 5000 字段以内
\`\`\`
\`\`\`java
String shardKey = "cart:" + userId + ":" + (Math.floorMod(field.hashCode(), 32));
redisTemplate.opsForHash().put(shardKey, field, value);
\`\`\`

### 常见追问
面试官常接着问「渐进式 rehash 期间同一个 key 会存在两张表里吗？」——不会，每个 key 同一时刻只属于其中一张表，rehashidx 之前的桶已迁移完，查找时会同时查 ht[0] 和 ht[1]，未命中再查另一张表。`,
        relatedPointIds: ['redis-data-structures', 'redis-persistence-ha'],
        relatedDocs: [
          { text: '阅读：Redis 数据结构与底层编码', link: '/java/spring-data#redis' },
          { text: '阅读：Redis 持久化与高可用', link: '/java/spring-data#redis-ha' }
        ]
      },
      {
        id: 'redis-mq-plus-02',
        question: 'Redis 分布式锁如何实现防误删、可重入与看门狗续期？主从切换丢锁和 RedLock 争议怎么解释？',
        tags: ['分布式锁', 'Redisson', '看门狗', 'RedLock'],
        difficulty: '高频',
        answer: `### 参考答案
- 最简实现 \`SET lock_key uuid NX PX 30000\`：NX 保证互斥，PX 防死锁，value 存唯一标识（UUID + 线程 ID）防误删。
- 解锁必须原子完成「比对 value 是自己 + 删除 key」，用 Lua 脚本执行，不能用先 GET 再 DEL 两步非原子操作。
- 可重入与续期直接用 Redisson：内部用 Hash 结构存「线程标识 -> 重入次数」，同线程加锁次数 +1，解锁 -1 到 0 才 DEL。
- 看门狗（Watchdog）：若加锁未指定 leaseTime（默认 30s），Redisson 后台定时任务每 10s（lockWatchdogTimeout/3）检查锁是否还被当前实例持有，是则重置过期时间为 30s，业务执行完主动 unlock 后取消续期任务。
- 主从切换丢锁：锁写在 Master 尚未同步到 Replica 时 Master 宕机，新 Master 上没有该锁记录，另一客户端就能再次加锁成功；RedLock 向 N 个独立 Master 节点过半（N/2+1）加锁来降低概率，但因时钟漂移与 GC 停顿仍有争议（Martin Kleppmann 指出其假设时钟可靠，主张用 fencing token  fencing 令牌或强一致存储如 ZooKeeper/etcd 替代）。

### 原理剖析
Redis 分布式锁本质是「乐观时钟假设下的租约（Lease）」而非严格共识锁：客户端拿到锁只代表当前时间点 Redis 记录了租约，业务线程若发生长时间 Full GC / STW 停顿超过租期，锁会自动过期，其他客户端随后拿到锁，原客户端醒来后继续写共享资源就会产生并发冲突。所以**即使加了看门狗，也必须保证下游资源自身幂等或有乐观锁版本号（fencing token）兜底**。对资金、库存扣减等强一致场景，优先数据库行锁/唯一约束 + 乐观锁版本号，或基于 Raft 的 CP 系统（etcd）加锁。

### 代码示例
\`\`\`lua
-- 原子解锁 Lua 脚本（比对持有者标识）
if redis.call('get', KEYS[1]) == ARGV[1] then
    return redis.call('del', KEYS[1])
else
    return 0
end
\`\`\`
\`\`\`java
// Redisson 标准用法（不传 leaseTime 启用看门狗自动续期）
RLock lock = redissonClient.getLock("order:lock:" + orderId);
try {
    // 最多等待 3 秒抢锁，不指定 leaseTime 走看门狗默认 30s 续期
    if (lock.tryLock(3, TimeUnit.SECONDS)) {
        doBusinessWithDbOptimisticLock(orderId); // 业务内仍需 DB 版本号/状态机兜底
    } else {
        throw new BizException("操作太频繁，请稍后重试");
    }
} finally {
    // 仅当当前线程仍持有锁时才释放，避免异常时抛 IllegalMonitorStateException
    if (lock.isHeldByCurrentThread()) {
        lock.unlock();
    }
}
\`\`\`

### 常见追问
「看门狗会不会导致死锁？」——只有客户端进程崩溃或网络彻底断开时，续期任务停止，锁到期自动释放；若只是 GC 卡顿但连接未断，锁到期释放后其他线程进入，业务侧靠 DB 状态机（如 update ... where status='UNPAID'）防重。`,
        relatedPointIds: ['redis-distributed-lock', 'dist-lock-id-consistency'],
        relatedDocs: [
          { text: '阅读：Redis 分布式锁与限流', link: '/java/spring-data#redis-lock' },
          { text: '阅读：分布式理论：CAP 与 BASE', link: '/java/middleware#distributed-theory' }
        ]
      },
      {
        id: 'redis-mq-plus-03',
        question: 'Redis Cluster 为什么设计 16384 个槽位？Gossip 与故障转移流程是什么，存在脑裂吗？',
        tags: ['Redis Cluster', '16384', 'Gossip', '脑裂'],
        difficulty: '进阶',
        answer: `### 参考答案
- Redis Cluster 把全量 key 映射到固定 **16384（0～16383）个哈希槽**，按 \`CRC16(key) mod 16384\` 计算槽位；多主节点各自负责一部分槽区间，客户端重定向通过 MOVED（槽已永久迁移）和 ASK（槽正在迁移中）处理。
- 选 16384 而非 65536：集群节点心跳包需携带自己及已知节点的槽位 bitmap，16384 位只占 **2KB**（65536 需 8KB）；且 Redis 官方定位集群规模通常不超过 1000 个节点，16384 足够均匀分配且心跳开销小。
- 节点间通过 Gossip 协议交换节点存活与槽位归属信息：ping 时随机附带部分节点信息，收敛式传播避免全量广播风暴。
- 故障转移：从节点发现主节点超过 cluster-node-timeout 未响应（PFAIL，主观下线）→ 向集群广播并收集其他主节点投票 → 获得过半主节点同意转为 FAIL（客观下线）→ 从节点中发起选举（类似 Raft 任期 + 先到先得/数据更新优先）晋升为新主，接管槽位。
- 存在脑裂/数据丢失风险：Redis Cluster 默认异步复制，主从切换时未同步的写命令会丢失；若旧主网络隔离后仍短暂对外服务（分区两侧都有客户端写），多数派一侧完成故障转移后，少数派旧主恢复重连会降级为从节点，其分区期间的写入被新主数据覆盖丢失（默认 cluster-require-full-coverage yes 保证槽不全拒绝服务）。

### 原理剖析
16384 的选择是网络开销与迁移粒度的折中：Redis 节点间 PING/PONG 消息头里 slots 字段是固定 16384/8 = 2048 字节位图，每槽 1 bit；如果槽太少（如 1024），小集群只有 3 个主节点时槽分布调整粒度粗、负载不均明显；太大则心跳包膨胀。移动槽时集群采用「先在新节点建空槽映射、迁移键、客户端 ASK 临时跳转」的平滑搬迁流程，无需停机。

### 代码示例
\`\`\`bash
# 查看集群状态、节点槽位分布与是否有 fail 标记
redis-cli -c cluster nodes
redis-cli cluster info
# 查看某个 key 属于哪个槽，以及当前由哪个节点负责
redis-cli -c cluster keyslot "user:1001"
# 带 hash tag：花括号内字符串参与 CRC16，保证相关 key 落在同一槽（支持跨 key Lua 事务）
redis-cli -c set "{order:1001}:info" "ok"
redis-cli -c set "{order:1001}:stock" "10"
\`\`\`

### 常见追问
「哈希槽和一致性哈希有什么区别？」——一致性哈希节点增删时通过虚拟节点减少迁移并哈希环路由；Redis Cluster 用的是「固定哈希槽预分片 + 显式迁移槽」，槽到节点的映射由配置/Gossip 明确维护，数据迁移必须按槽显式执行，天然支持精确的槽位重分配与手动扩容。`,
        relatedPointIds: ['redis-persistence-ha', 'dist-sharding', 'dist-lock-id-consistency'],
        relatedDocs: [
          { text: '阅读：Redis 持久化与高可用', link: '/java/spring-data#redis-ha' }
        ]
      },
      {
        id: 'redis-mq-plus-04',
        question: '延迟双删为什么不可靠？缓存与数据库一致性有哪些更稳妥的落地方案？',
        tags: ['缓存一致性', '延迟双删', 'Canal', '多级缓存'],
        difficulty: '高频',
        answer: `### 参考答案
- 标准 Cache Aside 策略：读时先查缓存，未命中查库并回填；写时**先更新数据库，再删除缓存**（不直接更新缓存，避免多写并发覆盖写冲突，删比改幂等且惰性回填成本低）。
- 延迟双删（更新库 → 删缓存 → sleep 几百 ms → 再删一次缓存）试图覆盖「删缓存后、第二次删之前旧值被回填」的窗口，但它有两个硬伤：① sleep 时间无法精确大于所有读请求的查库+回填耗时，主从延迟时从库读到旧数据回填后依然脏；② 第二次删除失败无重试，进程宕机就永久丢第二次删。
- 更稳妥方案：
  1. 普通业务（容忍秒级最终一致）：Cache Aside + 缓存设置合理 TTL（如 5～30 分钟）兜底过期自愈，配合消息队列重试删除。
  2. 强时效性业务：监听数据库 binlog（Canal / Debezium）投递 MQ，按「数据版本号/更新时间戳」比对删除缓存（旧 binlog 不覆盖新缓存），消费失败进入死信与重试。
  3. 并发极高热点 Key：删除前给缓存设置短 TTL（如 2s）或使用逻辑过期（Value 内嵌逻辑过期时间 + 异步重建互斥锁，彻底消除过期瞬间的回源击穿）。
  4. 多级缓存架构：Caffeine 本地缓存（秒级 TTL 抗百万 QPS 热点）+ Redis 分布式缓存，本地缓存失效通过 Redis Pub/Sub 或 MQ 广播失效消息。

### 原理剖析
「先删缓存再更新库」的经典问题是有读请求在删缓存后、写库完成前查库，把旧值回填进缓存并长期留存。「先更新库再删缓存」只需极短窗口内先删完再回填旧值（要求读比写慢，概率极低）才脏，概率远小于前者。但其根本矛盾在于**缓存操作与数据库操作不在同一个本地事务里**，跨系统分布式写只能追求「概率极低 + 最终自愈」，不要幻想靠 sleep 双删达到绝对强一致。

### 代码示例
\`\`\`java
// 带数据版本号的缓存防旧值覆盖思路：Value 内嵌 DB 的 version/update_time
public ProductVO getProduct(long id) {
    String cacheKey = "product:" + id;
    ProductVO cached = redis.get(cacheKey, ProductVO.class);
    if (cached != null) return cached;

    ProductVO fromDb = productMapper.selectVOById(id);
    if (fromDb == null) {
        // 防缓存穿透：空值短 TTL
        redis.set(cacheKey, EMPTY_MARK, 60, TimeUnit.SECONDS);
        return null;
    }
    // 回填时利用 Lua 或先比较版本：只有缓存不存在或缓存版本 <= 当前 DB 版本才写入
    String lua = "local cur = redis.call('hget', KEYS[1], 'ver'); " +
        "if (not cur) or (tonumber(cur) <= tonumber(ARGV[1])) then " +
        "redis.call('set', KEYS[1], ARGV[2], 'EX', 600) end return 1";
    redis.executeScript(lua, Collections.singletonList(cacheKey), fromDb.getVersion(), json(fromDb));
    return fromDb;
}
\`\`\`

### 常见追问
「本地缓存 Caffeine 更新后其他实例怎么知道失效？」——单机本地缓存改后无法自动感知其他实例更新，一般用 Redis Pub/Sub 广播「key 失效」消息，各节点订阅后删除本地 Caffeine 对应 key（广播丢失时靠本地缓存极短 TTL 如 1～3s 兜底）。`,
        relatedPointIds: ['redis-cache-problems', 'redis-data-structures'],
        relatedDocs: [
          { text: '阅读：缓存三大问题与缓存一致性', link: '/java/spring-data#redis-cache' }
        ]
      },
      {
        id: 'redis-mq-plus-05',
        question: '如何保证 MQ 消息在生产、Broker 存储、消费三个阶段都不丢失？消息幂等怎么做？',
        tags: ['消息队列', '消息不丢失', '幂等消费', '手动ACK'],
        difficulty: '高频',
        answer: `### 参考答案
消息不丢失必须全链路三端配合，缺一不可：
1. **生产者端**：开启 Confirm 确认机制（RabbitMQ publisher confirm / Kafka acks=all），异步确认失败的消息落本地消息表或重试发送（本地消息表模式：业务数据和「待发送消息记录」写在同一个本地事务里，定时任务扫表重发直到 Broker 确认，天然兼顾业务与消息最终一致）。
2. **Broker 端**：队列与消息设置持久化（durable=true、deliveryMode=2；Kafka 设置 min.insync.replicas >= 2、unclean.leader.election.enable=false、replication.factor >= 3），并配置磁盘刷盘策略（RabbitMQ 消息进磁盘日志异步刷盘，Kafka 依赖 Page Cache + 副本同步机制保证不丢）。
3. **消费者端**：关闭自动 ACK，改为**业务处理完成且事务提交后再手动 ACK**（basicAck / Kafka 处理完同步提交 offset）；消费失败根据异常类型选择 reject/requeue 重回队列或进入死信队列 DLX，禁止「先 ACK 再处理业务」。

幂等消费（为什么至少一次投递必然导致重复）：
- MQ 的 ACK 是网络请求，Broker 发消息后等 ACK 超时重投，若消费者「业务已入库成功但回 ACK 前宕机」，消息必然重投——这叫 **At-Least-Once** 语义，MQ 本身无法同时保证业务事务与 Broker ACK 的原子性。
- 解法是让消费**幂等**：① 业务表建「消息 ID / 业务唯一单号」唯一索引（insert 冲突直接返回成功，最可靠）；② 业务状态机防重（如 update order set status='PAID' where order_id=? and status='UNPAID'，影响行数为 0 说明已处理）；③ Redis SET NX 短期去重（注意：Redis 去重 key 和业务写库不是同一事务，Redis 成功写库失败会漏消息，只能做前置拦截优化，最终仍靠 DB 唯一约束兜底）。

### 原理剖析
TCP 网络存在「不确定三态」：请求已到达对端但响应丢失时，发送方无法区分对端「没收到」还是「收到了但响应丢了」，因此重试必然可能重复。这就是分布式通信里「Exactly-Once（精确一次）」在业务层面只能转化为「At-Least-Once 投递 + 幂等消费 = 效果上 Exactly-Once」的原因。Kafka 的幂等生产者（enable.idempotence=true）只解决生产者到 Broker 分区的重复写（PID + Sequence Number 去重），管不到消费端到业务数据库这一段。

### 代码示例
\`\`\`java
// Spring AMQP 手动 ACK + 数据库唯一约束幂等消费示例
@RabbitListener(queues = "order.pay.queue", ackMode = "MANUAL")
public void onPayMessage(String message, Channel channel,
                         @Header(AmqpHeaders.DELIVERY_TAG) long tag) throws IOException {
    PayEvent event = JSON.parseObject(message, PayEvent.class);
    try {
        transactionTemplate.execute(status -> {
            // 依赖唯一索引 uk_biz_no(biz_type, biz_no) 或状态机防重
            int rows = orderMapper.markPaidIfUnpaid(event.getOrderId(), event.getPayFlowNo());
            if (rows == 0) {
                log.info("重复消息或状态已变更，直接确认跳过: {}", event.getPayFlowNo());
            }
            return null;
        });
        channel.basicAck(tag, false); // 事务提交成功后再 ACK
    } catch (Exception e) {
        // requeue=false 丢入 DLX 死信队列告警人工介入，避免毒丸消息死循环阻塞队列
        channel.basicNack(tag, false, false);
    }
}
\`\`\`

### 常见追问
「手动 ACK 后进程立即崩溃，消息会丢吗？」——basicAck 发送后即被 Broker 移除，后续业务已无操作所以没问题；真正要避免的是在 ACK **之前**进程退出时业务实际已经落库，这种靠重投 + 幂等解决。`,
        relatedPointIds: ['mq-rabbitmq-kafka', 'mq-reliability-idempotent'],
        relatedDocs: [
          { text: '阅读：消息队列核心模型', link: '/java/middleware#mq' },
          { text: '阅读：消息可靠性、幂等与顺序性', link: '/java/middleware#reliability' }
        ]
      },
      {
        id: 'redis-mq-plus-06',
        question: '消息顺序性怎么保证？同一订单「创建→支付→取消」为什么会被乱序消费，Kafka 与消费者端怎么处理？',
        tags: ['消息顺序', 'Kafka分区', '并发消费'],
        difficulty: '高频',
        answer: `### 参考答案
- 原则：**全局顺序代价极高，业务只追求「同一业务主键（如 orderId）内的局部顺序」**。
- 生产端乱序来源：生产者多线程并发发送、失败重试乱序（Kafka max.in.flight.requests.per.connection > 1 且未开幂等时，批次 1 失败批次 2 先写入就会颠倒；开启幂等或设置该参数 <= 5 时开启幂等保证单分区有序）。
- Broker 端约束：Kafka 只保证**单分区内严格 FIFO**，RabbitMQ 队列默认 FIFO 但多个消费者并发拉取后处理耗时不一会乱序。
- 工程落地方案：
  1. 按 key 路由到固定分区：Kafka 指定 \`partition key = orderId\`（相同 orderId 哈希到同一 Partition）；RabbitMQ 按订单哈希投递到固定队列。
  2. 消费端串行化同一 key：Kafka 单分区默认单线程消费即天然按序（前提：不手搓线程池并发处理拉到的消息！若为了提速用线程池，需按 orderId 哈希分发到固定 N 个顺序工作队列/线程池）。RabbitMQ 若并发消费者多，可在消费者内部按 orderId 取「条带锁（Striped Lock）」保证同一订单串行处理。
  3. 业务兜底：消费端在 DB 层做版本/时间戳校验（如 \`update order set ... where order_id=? and version < #{msgVersion}\`），旧版本消息后到直接忽略；或后到的状态不在合法前置状态时暂存稍后重试。

### 原理剖析
为什么「按 key 哈希到队列」在队列扩容时可能失效？RabbitMQ 队列数量固定不变则哈希映射稳定；若动态增减队列数，同一 orderId 会被映射到新队列，与历史队列的旧消息并行被不同消费者消费导致短暂乱序。所以业务上最稳妥的最后一道防线是**数据库状态机 + 版本号乐观锁**，它把顺序判断从「依赖传输时序」转变为「依赖业务状态机的合法迁移」，即便瞬时乱序也不会产生脏状态。

### 代码示例
\`\`\`java
// 1. Kafka 生产端：以 orderId 作为 key，保证哈希到同一分区
kafkaTemplate.send("order-event-topic", String.valueOf(order.getId()), jsonMessage);

// 2. 消费端：并发场景下用条带锁（Striped Lock）保证同订单串行
private final ReentrantLock[] locks = IntStream.range(0, 64)
        .mapToObj(i -> new ReentrantLock()).toArray(ReentrantLock[]::new);

public void consume(OrderEvent event) {
    ReentrantLock lock = locks[Math.floorMod(event.getOrderId(), locks.length)];
    lock.lock();
    try {
        // DB 乐观锁版本控制，迟到旧消息直接丢弃
        orderMapper.applyEventWithVersion(event.getOrderId(),
            event.getTargetStatus(), event.getSequenceNo());
    } finally {
        lock.unlock();
    }
}
\`\`\`

### 常见追问
「消费者 1 消费第 1 条消息处理慢，消费者 2 把第 2 条处理完了，条带锁能挡住吗？」——挡不住跨消费者的乱序，条带锁只保证同一 JVM 内同一 key 互斥；跨实例严格顺序要求单分区只被一个消费者消费且单线程处理，或依赖 DB 版本号/条件状态迁移在乱序落库时兜底。`,
        relatedPointIds: ['mq-reliability-idempotent', 'mq-rabbitmq-kafka'],
        relatedDocs: [
          { text: '阅读：消息可靠性、幂等与顺序性', link: '/java/middleware#reliability' }
        ]
      },
      {
        id: 'redis-mq-plus-07',
        question: 'RabbitMQ 延迟队列怎么实现？TTL+死信队列有什么队头阻塞坑？消息积压了怎么治理？',
        tags: ['RabbitMQ', '延迟队列', 'DLX', '消息积压'],
        difficulty: '高频',
        answer: `### 参考答案
- 方案一：**TTL + DLX 死信队列**。消息发到普通队列 A 并设置过期时间 \`x-message-ttl\`（或单条消息 expiration），队列 A 不挂消费者；过期后消息变成死信，按 \`x-dead-letter-exchange\` 路由到延迟交换机，再进入真正消费队列 B 被业务消费。
- 队头阻塞坑：若只用「队列级 TTL」且不同消息设置不同过期时长（队列 A 不统一 TTL，或逐条设不同 expiration），RabbitMQ 的惰性过期检查只看**队头消息**是否到期——队头 30 分钟未到期，排在后面 10 秒过期的消息会被堵在队列里出不来！
- 方案二：**官方延迟插件 rabbitmq-delayed-message-exchange**（推荐）。交换机类型声明为 \`x-delayed-message\`（基于 Erlang Mnesia 持久化定时器/延迟队列内部结构），发送时带 header \`x-delay\`（毫秒数），Broker 在指定延迟到达后才把消息投递给目标队列，不受队头阻塞影响，支持任意不同时长。注意单节点持久化与集群版本兼容性，延迟时间通常建议控制在分钟/小时级，超长延迟用业务表 + 定时轮询扫描更稳。
- 消息积压治理（线上突然消费不动）：
  1. 紧急扩容消费者实例数（注意 Kafka 分区数限制消费并行度上限，RabbitMQ 队列可直接加消费者），临时写「降级消费者」跳过非核心逻辑。
  2. 消费者批量拉取 + 批量入库（减少 DB 单次 commit 与网络往返）；优化慢 SQL 与外部 RPC 超时。
  3. 区分消息优先级：新消息与积压消息分流到不同队列（消费者优先消费新队列，空闲或固定比例消费积压队列，避免用户体验被历史积压拖死）。
  4. 预防：建立队列堆积量监控告警（RabbitMQ management API / Prometheus），压测评估日常吞吐冗余（日常消费速率应 ≥ 峰值生产速率 2 倍以上）。

### 原理剖析
RabbitMQ 队列本质是「接近 FIFO 的有序队列」，经典队列的消息索引在内存/磁盘按入队顺序排列，过期检查从队头开始。DLX 还有一个隐式坑：**死信循环**——消息从 A 过期死信到 B，如果 B 因消费者拒绝且 requeue=false 又配置回 A，会形成无限死信打转，可通过给拒绝的消息设置不同 routing-key 或不配置 B 的 DLX 避免。延迟插件内部将到期时间放入专门的延迟索引表，不依赖普通队列的队头扫描，因此能精确触发。

### 代码示例
\`\`\`java
// 使用 rabbitmq-delayed-message-exchange 插件发送延迟 30 分钟消息
Map<String, Object> args = new HashMap<>();
args.put("x-delayed-type", "direct"); // 声明内部按 direct 路由
// 声明自定义交换机时 type 设为 x-delayed-message（Spring AMQP CustomExchange）
CustomExchange delayExchange = new CustomExchange(
    "order.delay.exchange", "x-delayed-message", true, false, args);
Binding binding = BindingBuilder.bind(delayQueue)
    .to(delayExchange).with("order.timeout").noargs();

// 发送端设置延迟 header：30 分钟
MessagePostProcessor delayProcessor = message -> {
    message.getMessageProperties().setHeader("x-delay", 30 * 60 * 1000);
    return message;
};
rabbitTemplate.convertAndSend("order.delay.exchange", "order.timeout", payload, delayProcessor);
\`\`\`

### 常见追问
「为什么 RabbitMQ 默认推模式下消费者处理不过来也会积压到消费者内存？」——RabbitMQ 有基于 prefetch（QoS 预取数，如 50～250）的流控窗口，消费者未 ACK 未确认的消息数达到 prefetch 上限后 Broker 不再推送，消息保留在 Broker 队列中。`,
        relatedPointIds: ['mq-rabbitmq-kafka', 'mq-reliability-idempotent'],
        relatedDocs: [
          { text: '阅读：消息队列核心模型（RabbitMQ 与 Kafka）', link: '/java/middleware#mq' }
        ]
      },
      {
        id: 'redis-mq-plus-08',
        question: 'Kafka 为什么吞吐量那么高？ISR、acks、min.insync.replicas 组合到底保证什么？',
        tags: ['Kafka', '零拷贝', 'ISR', 'acks'],
        difficulty: '高频',
        answer: `### 参考答案
Kafka 高吞吐来自四个层面的设计：
1. **顺序磁盘 I/O 与 Page Cache**：分区日志是 append-only 顺序写，避免机械盘随机寻道，写速度接近内存；生产消费数据主要走操作系统 Page Cache 读写，不直接频繁读写磁盘块。
2. **零拷贝（Zero Copy / sendfile）**：消费者拉取消息时，Broker 通过 Linux \`sendfile\` 系统调用直接把数据从 Page Cache 传输到 Socket 缓冲区，省去「内核态→用户态→内核态」两次数据拷贝和上下文切换。
3. **批量与压缩**：生产者 linger.ms 攒批、batch.size 合并小消息，配合 Snappy/LZ4/Zstd 压缩减少网络传输与磁盘存储体积。
4. **分区并行**：Topic 拆多个 Partition 分散到不同 Broker 节点并行读写，消费端 Consumer Group 内多消费者并行拉取不同分区。
- ISR（In-Sync Replicas）同步副本集合：维护与 Leader 副本差距在阈值内（replica.lag.time.max.ms）的副本列表；follower 长时间落后会被踢出 ISR，追赶上再加回。
- 参数组合：
  - \`acks=0\`：发出去不管，吞吐最高可能丢消息；\`acks=1\`：Leader 写本地日志即返回（Leader 宕机且未同步从副本则丢）；\`acks=all\`（或 -1）：ISR 内所有副本都写入才确认成功。
  - \`min.insync.replicas\`：配合 acks=all 生效，要求**写入时 ISR 存活副本数至少达到该值**才允许写入，否则抛 NotEnoughReplicasException（宁可短时间不可用拒写也不丢数据）。
  - 典型高可靠配置：3 副本（replication.factor=3）+ acks=all + min.insync.replicas=2 + unclean.leader.election.enable=false（禁止落后副本竞选 Leader 造成数据截断丢失）。

### 原理剖析
Kafka 的可靠性本质是「同步副本数与可用性的取舍」：当 replication.factor=3 且 min.insync.replicas=2 时，挂掉 1 个 Broker 后 ISR 还剩 2 个仍能正常读写且 acks=all；挂掉 2 个 Broker 后 ISR 只剩 1 个 < 2，Broker 拒绝写入从而保护已确认的数据不丢（牺牲可用性换取持久性）。若业务允许极端场景下丢少量数据换极高写入可用率，可调 min.insync.replicas=1。

### 代码示例
\`\`\`properties
# producer 推荐配置（吞吐与可靠性平衡）
acks=all
enable.idempotence=true
retries=10
linger.ms=10
batch.size=65536
compression.type=lz4
delivery.timeout.ms=120000

# topic 与 broker 端关键配置
replication.factor=3
min.insync.replicas=2
unclean.leader.election.enable=false
# max.message.bytes 建议 1MB～10MB 内，过大单条消息会降低吞吐
\`\`\`

### 常见追问
「开启了 acks=all 为什么极端情况下还是可能丢消息？」——Page Cache 默认依赖操作系统异步刷盘（Kafka 不强制每条 fsync），但如果 Broker 所在物理机断电且 RAID 卡无电池保护，Page Cache 未刷盘数据会丢；同时挂掉所有副本时即使有副本后续恢复也可能回滚到旧 HW（高水位线）。`,
        relatedPointIds: ['mq-rabbitmq-kafka', 'mq-reliability-idempotent'],
        relatedDocs: [
          { text: '阅读：消息队列核心模型（RabbitMQ 与 Kafka）', link: '/java/middleware#mq' }
        ]
      },
      {
        id: 'redis-mq-plus-09',
        question: 'Kafka Rebalance（消费者重平衡）是什么？为什么会导致消费停顿甚至重复消费，如何优化？',
        tags: ['Kafka', 'Rebalance', '消费者组', '位移提交'],
        difficulty: '进阶',
        answer: `### 参考答案
- Rebalance 触发时机：消费者组成员变化（新实例加入、实例宕机/进程被 kill、处理耗时过长超过 max.poll.interval.ms 未 poll 被踢出、心跳超时 session.timeout.ms 未上报）、Topic 分区数增加、订阅 Topic 变化。重平衡期间组内部分或全部分区重新分配，**分配期间消费暂停（Stop-The-World）**。
- 为什么引发重复消费：消费者刚拉取一批消息正在处理，触发 Rebalance 后分区被分给新消费者，而旧消费者还没提交 offset；新消费者从上次提交的 offset 重新拉取这批消息处理 → 重复消费（若未做好幂等会出事故）。更糟的是若处理超过 max.poll.interval.ms，持续被踢出触发「Rebalance 风暴」，吞吐量雪崩。
- 优化手段：
  1. 合理设置超时参数：session.timeout.ms（默认 45s 较稳妥）、heartbeat.interval.ms（通常为 session.timeout 的 1/3）、max.poll.interval.ms（根据业务一批消息最大处理耗时设置，如 5 分钟）。
  2. 控制单批拉取量：减小 max.poll.records（默认 500，处理慢可降到 50～100），保证一次 poll 处理时长远小于 max.poll.interval.ms。
  3. 消费者优雅停机：关闭 Spring Boot 优雅停机开关打开（server.shutdown=graceful），关闭时主动调用 consumer.close() 触发 LeaveGroup（主动让渡分区立即触发再分配而不是等 session 超时），并提交已处理 offset。
  4. 减少重平衡状态转移开销：使用**增量协作式分配协议**（partition.assignment.strategy 设为 CooperativeStickyAssignor），只把需要迁移的分区收回重分，未受影响的分区继续正常消费，不用全组停摆。
  5. 位移提交策略：开启 enable.auto.commit=true 简单但可能在 poll 下一批前提交导致丢失/重投；关键业务建议手动同步/异步结合提交（处理完一批同步 commitSync 当前批次 offset，或异步 + 定期兜底），配合 DB 幂等。

### 原理剖析
Rebalance 的 Leader 协调者是 Broker 端的 Group Coordinator。Eager 重平衡（默认老协议）每次回收所有分区重新分配，造成全组停顿；Cooperative 协议把「撤销分区」拆成两次 Rebalance 完成，不涉及的 Consumer 在第一次重平衡时持有的分区继续消费。特别要注意：poll 线程里做慢 DB 操作或大事务时，后台心跳线程虽然还在发心跳（不会因为 session.timeout 超时），但如果 poll 间隔超过 max.poll.interval.ms，Coordinator 依然判定该消费者「卡住不干活」主动将其踢出，新手常误以为「我开了心跳线程就不会被踢」。

### 代码示例
\`\`\`properties
# consumer 配置示例（平衡消费吞吐与重平衡抖动）
group.id=order-sync-group
session.timeout.ms=45000
heartbeat.interval.ms=15000
max.poll.interval.ms=300000
max.poll.records=100
enable.auto.commit=false
partition.assignment.strategy=org.apache.kafka.clients.consumer.CooperativeStickyAssignor
\`\`\`
\`\`\`java
// 手动处理完并异步提交，处理失败不提交自动重试
ConsumerRecords<String, String> records = consumer.poll(Duration.ofMillis(500));
try {
    processInBatch(records); // 内部按主键幂等写入 DB
    consumer.commitAsync((offsets, exception) -> {
        if (exception != null) log.error("offset commit failed", exception);
    });
} catch (Exception e) {
    // 不提交 offset 或 seek 回当前失败记录 offset，保证下次重新拉取
}
\`\`\`

### 常见追问
「把 enable.auto.commit 设为 false 就绝对不会丢消息了吗？」——如果消费者在「DB 已提交、手动 commitAsync 之前」宕机，下次仍会从旧 offset 拉取重放；只有「先提交 offset 再写库」才会真丢，顺序必须是**先写库成功再提交 offset，且写库幂等**。`,
        relatedPointIds: ['mq-rabbitmq-kafka', 'mq-reliability-idempotent'],
        relatedDocs: [
          { text: '阅读：消息队列核心模型（RabbitMQ 与 Kafka）', link: '/java/middleware#mq' },
          { text: '阅读：消息可靠性、幂等与顺序性', link: '/java/middleware#reliability' }
        ]
      },
      {
        id: 'redis-mq-plus-10',
        question: '接口限流怎么做？Guava RateLimiter 和 Redis + Lua 分布式限流有什么区别？',
        tags: ['限流', '令牌桶', 'Lua脚本', 'Guava'],
        difficulty: '高频',
        answer: `### 参考答案
- 常见四种算法：固定窗口计数器（临界突刺问题：窗口末尾和下一窗口开头各打满阈值，瞬间流量达 2 倍上限）、滑动窗口日志/滑动窗口计数（平滑窗口边界，精度高但存储或计算开销大）、漏桶（请求进桶按固定速率流出，强制匀速保护下游，无法应对突发）、令牌桶（按固定速率发令牌，桶有容量上限允许积攒令牌突发消费，**接口限流最常用**，Guava RateLimiter 即平滑令牌桶）。
- Guava RateLimiter：单机内存版限流器（基于 JUnit 时间刻度微秒级缓存下一次可发令牌时间），**只限制单个 JVM 实例**，无法全局限流，无网络开销、精度极高，适合限制单个服务实例对下游第三方接口的调用速率。
- Redis + Lua 分布式限流：多实例共享 Redis 计数器，Lua 脚本把「读取当前桶余量 → 补充时间差产生的令牌 → 判断是否充足 → 扣减并写回」放在同一个原子操作中执行，避免高并发下先 GET 再 DECR 的超发竞态。常用于网关层按 IP/用户/接口维度全局限流。
- 选型组合：入口网关用 Redis 分布式限流（按用户/接口限总量防刷）+ 应用内部用本地 Guava/Sentinel 令牌桶（保护本机 CPU/下游连接池不被打满），限流被拦截时返回 HTTP 429 Too Many Requests 并提示 Retry-After。

### 原理剖析
分布式限流的根本难点是「时钟与网络往返延迟」：如果限流逻辑在应用内存算好再发 Redis 增减，并发下判断与修改分离会产生超发；而全部逻辑下沉到 Redis Lua 脚本里，由 Redis 单线程事件循环串行执行，天然消除了竞争条件（Redis 6+ 虽然引入多线程 I/O 读写 Socket，但命令与脚本执行依然是单线程串行模型）。注意 Lua 中不要用 math.random 等非确定性命令（Redis 脚本有 deterministic 要求，Redis 5+ 对可写脚本禁止非确定性随机副作用传播）。

### 代码示例
\`\`\`lua
-- KEYS[1]: 令牌桶 key; ARGV[1]: 桶容量; ARGV[2]: 每秒发令牌数; ARGV[3]: 当前时间戳(毫秒); ARGV[4]: 本次消耗令牌
local info = redis.call('HMGET', KEYS[1], 'tokens', 'ts')
local tokens = tonumber(info[1]) or tonumber(ARGV[1])
local lastTs = tonumber(info[2]) or tonumber(ARGV[3])
local delta = math.max(0, tonumber(ARGV[3]) - lastTs)
tokens = math.min(tonumber(ARGV[1]), tokens + (delta / 1000) * tonumber(ARGV[2]))
local allowed = 0
if tokens >= tonumber(ARGV[4]) then
    tokens = tokens - tonumber(ARGV[4])
    allowed = 1
end
redis.call('HMSET', KEYS[1], 'tokens', tokens, 'ts', ARGV[3])
redis.call('PEXPIRE', KEYS[1], 60000)
return allowed
\`\`\`
\`\`\`java
// 应用内本地限流：每秒 200 个令牌，突发最多攒 400 个
RateLimiter rateLimiter = RateLimiter.create(200.0, 2, TimeUnit.SECONDS);
if (!rateLimiter.tryAcquire(50, TimeUnit.MILLISECONDS)) {
    throw new BizException(429, "请求过于频繁，请稍后再试");
}
\`\`\`

### 常见追问
「用 Lua 脚本限流时时间用 Redis 服务器时间还是应用服务器时间？」——尽量用 Redis 内部 \`redis.call('TIME')\` 或让客户端传 Redis TIME，避免各应用服务器时钟不一致导致补充令牌速率算错（如果脚本用了 TIME 要注意 Redis 脚本复制语义，现代 Redis 已支持内部时钟复制）。`,
        relatedPointIds: ['redis-distributed-lock', 'perf-rate-limit-circuit'],
        relatedDocs: [
          { text: '阅读：Redis 分布式锁与限流', link: '/java/spring-data#redis-lock' },
          { text: '阅读：限流、熔断、降级与隔离', link: '/java/middleware#resilience' }
        ]
      }
    ]
  },
  {
    slug: 'java-concurrent-jvm-plus',
    title: 'Java 并发、JVM 与线上排障深挖',
    category: 'java',
    description: '补齐值传递与包装类缓存、ThreadLocal 内存泄漏、虚拟线程 Pinning 与 JEP 491、CompletableFuture、CopyOnWrite、对象内存布局与 ZGC、OOM 家族及线上 CPU 飙高排查链路。',
    questions: [
      {
        id: 'java-plus-01',
        question: 'Java 是值传递还是引用传递？为什么方法里 swap 不生效？Integer 缓存和 BigDecimal 有哪些经典坑？',
        tags: ['值传递', 'Integer缓存', 'BigDecimal', 'Java基础'],
        difficulty: '基础',
        answer: `### 参考答案
- Java **只有值传递（Pass by Value）**：基本类型传的是值的副本；对象类型传的是「引用地址值的副本」。方法内通过形参引用修改对象内部字段会影响外部对象，但让形参指向新对象（\`str = "new"\` 或 \`obj = new Object()\`）不会改变调用方的引用变量。
- Integer 缓存：\`Integer.valueOf\` 对 **-128～127** 之间的整数默认缓存（常量池位于堆中的 IntegerCache 数组），超出范围每次 new 新对象，所以 \`Integer a=200, b=200\` 用 \`==\` 比较为 false，包装类比较一律用 equals 或拆箱。
- BigDecimal 两个坑：
  1. \`new BigDecimal(0.1)\` 会把二进制浮点数不精确值原样放大（结果 0.1000000000000000055511151231257827...），必须用 \`BigDecimal.valueOf(0.1)\` 或 \`new BigDecimal("0.1")\` 字符串构造。
  2. \`equals\` 同时比较**数值和精度 scale**（\`new BigDecimal("1.0").equals(new BigDecimal("1.00"))\` 为 false），比较金额大小要用 \`compareTo(...) == 0\`；除法除不尽时必须指定 scale 和舍入模式（RoundingMode.HALF_UP），否则抛 ArithmeticException。

### 原理剖析
JVM 方法调用时会把实参压入操作数栈传给被调方法栈帧的局部变量表。对象引用本身也是值（一个地址值），两个引用变量各存一份拷贝，都指向堆里同一个对象；在方法内把形参指向另一堆地址，只改了当前栈帧局部变量表的槽位，调用方栈帧里的槽位值没变。IntegerCache 通过静态内部类在类加载时预创建 [-128, high]（high 默认 127，可通过 -XX:AutoBoxCacheMax 调整上限）数组，\`Integer i = 127\` 自动装箱走 \`valueOf\` 返回缓存引用。

### 代码示例
\`\`\`java
public class PassAndPrecisionDemo {
    public static void main(String[] args) {
        StringBuilder sb = new StringBuilder("A");
        append(sb); // 内部修改了同一对象内容 -> "A-B"
        replace(sb); // 形参指向新对象 -> 外部仍是 "A-B"
        System.out.println(sb.toString()); // A-B

        Integer i1 = 127, i2 = 127, i3 = 128, i4 = 128;
        System.out.println(i1 == i2); // true（缓存）
        System.out.println(i3 == i4); // false（超缓存 new 了新对象）

        System.out.println(new BigDecimal(0.1)); // 0.1000000000000000055511...
        BigDecimal m1 = BigDecimal.valueOf(0.1);
        BigDecimal m2 = new BigDecimal("1.0"), m3 = new BigDecimal("1.00");
        System.out.println(m2.equals(m3));        // false（scale 不同）
        System.out.println(m2.compareTo(m3) == 0); // true（按数值相等）
        System.out.println(BigDecimal.ONE.divide(new BigDecimal("3"), 4, RoundingMode.HALF_UP)); // 0.3333
    }
    static void append(StringBuilder s) { s.append("-B"); }
    static void replace(StringBuilder s) { s = new StringBuilder("C"); }
}
\`\`\`

### 常见追问
「String 不可变跟值传递有什么关系？」——String 不可变保证了共享引用时其他线程/方法不会偷偷改掉内容，即使引用传值把字符串当参数传来传去也安全。`,
        relatedPointIds: ['java-syntax-oop', 'java-exception-generics'],
        relatedDocs: [
          { text: '阅读：语法与面向对象', link: '/java/core#语法与面向对象' },
          { text: '阅读：异常泛型与反射', link: '/java/core#异常泛型与反射' }
        ]
      },
      {
        id: 'java-plus-02',
        question: 'ThreadLocal 为什么会内存泄漏？线程池复用场景下如何避免脏数据？TTL 是什么？',
        tags: ['ThreadLocal', '内存泄漏', '线程池', 'TTL'],
        difficulty: '高频',
        answer: `### 参考答案
- ThreadLocal 结构：每个 Thread 内部维护一个 ThreadLocalMap，key 是 ThreadLocal 实例的**弱引用（WeakReference）**，value 是我们 set 进去的强引用对象。
- 内存泄漏链路：当外部不再引用 ThreadLocal 实例（例如非 static 临时 new 的 ThreadLocal 用完失去引用），下一次 GC 弱引用 key 被回收变成 null，但**线程还活着（尤其在线程池里核心线程永不退出）**，此时 Entry 变成「key=null、value 仍被 Thread 强引用」的僵尸 Entry；只要线程不退出且当前代码不调用该 map 的方法，value 就永远不会被 GC 回收。
- 规避方案（两个必须同时做）：
  1. ThreadLocal 定义为 \`private static final\`，避免对象本身被 GC 掉（同时减少每个线程 map 里的 Entry 数量）。
  2. 在业务代码 \`try { ... } finally { threadLocal.remove(); }\` 中主动 remove，用完即清理 Entry，而不是依赖 JDK 的启发式清理（ThreadLocalMap 在 get/set 时顺带清理部分 key=null 的旧 Entry，属于被动兜底，不是 GC 机制能替你完成的）。
- 线程池脏数据：线程复用时上一个任务 set 的值残留在线程 map 中，下一个任务没 set 直接 get 会读到上一个用户的数据（越权/串号严重事故），finally remove 同时解决脏数据与内存泄漏。
- 父子线程传递：InheritableThreadLocal（ITL）只在线程**创建那一刻**拷贝父线程 map，线程池里核心线程早就创建好了，后续任务传值失效；TransmittableThreadLocal（阿里 TTL，开源组件）通过装饰 Runnable/Callable（TtlRunnable.get()）或 Java Agent 在任务提交时捕获上下文、执行前回放、执行后恢复，解决线程池场景上下文（如链路追踪 TraceId、登录用户）跨线程传递问题。

### 原理剖析
弱引用设计初衷很好：Thread 活着但外部不再使用 ThreadLocal 时希望 key 自动回收。但设计者把 value 设成了强引用，形成了「Thread（GC Root）→ ThreadLocalMap → Entry（强引用）→ value」这条不随 key 变弱而断掉的引用链。所以面试答「ThreadLocal 泄漏是因为用了弱引用」只对一半——弱引用恰恰是 JDK 为了帮清理做的缓解设计，真正根因是**长生命周期 Thread 持有 value 强引用 + 调用方没有及时 remove**。

### 代码示例
\`\`\`java
public class TraceContextHolder {
    private static final ThreadLocal<String> TRACE_ID = new ThreadLocal<>();

    public static void set(String traceId) { TRACE_ID.set(traceId); }
    public static String get() { return TRACE_ID.get(); }
    public static void clear() { TRACE_ID.remove(); }

    public static void main(String[] args) throws InterruptedException {
        ExecutorService pool = Executors.newFixedThreadPool(4);
        for (int i = 0; i < 10; i++) {
            final String id = "trace-" + i;
            pool.submit(() -> {
                try {
                    TraceContextHolder.set(id); // 使用上下文
                    System.out.println("处理请求 " + TraceContextHolder.get());
                } finally {
                    TraceContextHolder.clear(); // 必须 finally remove！
                }
            });
        }
        pool.shutdown();
    }
}
\`\`\`

### 常见追问
「Tomcat 容器里用户没写 finally remove 怎么排查 ThreadLocal 泄漏？」——在 Tomcat 热部署重启后旧 WebAppClassLoader 被 ThreadLocal value 强引用导致卸载不掉引发 Metaspace OOM，可 dump 堆后搜 ThreadLocalMap 里 value 的引用链定位类名。`,
        relatedPointIds: ['concurrent-threadpool', 'jvm-memory-gc'],
        relatedDocs: [
          { text: '阅读：线程池与并发工具', link: '/java/jvm-concurrency#pool' },
          { text: '阅读：JVM 参数与线上问题排查调优', link: '/java/jvm-concurrency#jvm-tuning' }
        ]
      },
      {
        id: 'java-plus-03',
        question: 'Java 21 虚拟线程（Virtual Threads）原理是什么？为什么不能池化？Pinning（钉住）问题在 JDK 24 有什么变化？',
        tags: ['虚拟线程', 'JDK21', 'Pinning', 'JEP491'],
        difficulty: '高频',
        answer: `### 参考答案
- 本质：虚拟线程是由 **JVM 而不是操作系统调度**的轻量级用户态线程（Project Loom 正式落地于 JDK 21 JEP 444），创建成本极低（可轻松跑数十万甚至百万个），底层通过 ForkJoinPool 调度挂载（mount）到少量平台载体线程（Carrier Thread，默认与 CPU 核数相关）上执行；遇到阻塞 IO（如 Socket read）时自动从载体线程卸载（unmount，内部用 Continuation 挂起栈帧），释放载体线程去跑别的虚拟线程。
- 适用场景：**高并发 IO 密集**任务（大量 HTTP 调用、数据库查询、消息 RPC），让同步阻塞写法拥有类似异步回调/NIO 的高吞吐；不适合 CPU 密集计算（计算时一直占着载体 CPU，切来切去没有吞吐收益）。
- 不要池化：池化的目的是节省昂贵资源，虚拟线程创建比池化回收还便宜，池化反而会限制并发数让任务排队；正确做法是「每个任务 new 一个虚拟线程」（\`Thread.ofVirtual().start(...)\` 或 \`Executors.newVirtualThreadPerTaskExecutor()\`）。限制并发资源（如数据库连接数）用 Semaphore 而不是限制虚拟线程总数。
- Pinning（钉住）问题：虚拟线程挂载在载体线程上执行时，若发生无法卸载的阻塞，就会死死占住底层载体线程（Carrier）不放，载体线程耗尽后其他虚拟线程排队饿死。
  - JDK 21～23：在 \`synchronized\` 块/方法内部执行阻塞 IO 会 pinning；native 方法 / FFI 调用内阻塞也会 pinning（规避方式是把 synchronized 换成 ReentrantLock，因为 Lock 支持 unmount）。
  - **JDK 24（JEP 491，已正式交付 Closed/Delivered）**：JVM 支持持有 monitor 的虚拟线程阻塞时卸载释放载体线程，消除了 synchronized 导致的 pinning（同时 JDK 24 移除了 \`-Djdk.tracePinnedThreads\` 参数）；但 native 代码/FFM 回调 Java 阻塞等极端场景仍可能 pinning，可用 JFR 的 \`jdk.VirtualThreadPinned\` 事件监控。

### 原理剖析
平台线程（Platform Thread）1:1 映射 OS 内核线程，创建需要约 1MB 栈空间且上下文切换陷入内核态，单机几千个就到瓶颈。虚拟线程栈帧存在 Java 堆内存中，mount 时压入载体线程执行，遇到 JDK 已适配的阻塞点（JDK 内部为 Socket/FileChannel 重写了阻塞实现走非阻塞 Poller）时通过 Continuation.yield 把执行现场挂起并返回到调度器 ForkJoinPool，切换开销只是用户态操作内存，不触发 OS 系统调用。JDK 21 里 synchronized 块绑定的是对象监视器 Monitor 与 OS 线程的底层关系，一旦阻塞无法保存栈帧离开线程，所以发生钉住；JEP 491 重写了 Monitor 实现让虚拟线程阻塞在锁上也能卸载栈帧。

### 代码示例
\`\`\`java
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Semaphore;

public class VirtualThreadDemo {
    public static void main(String[] args) {
        // 限制下游真实连接池并发为 100，用 Semaphore 限流而不是池化虚拟线程
        Semaphore downstreamLimit = new Semaphore(100);

        // try-with-resources 会等待内部所有虚拟线程执行完毕
        try (ExecutorService executor = Executors.newVirtualThreadPerTaskExecutor()) {
            for (int i = 0; i < 10_000; i++) {
                final int taskId = i;
                executor.submit(() -> {
                    try {
                        downstreamLimit.acquire();
                        try {
                            simulateBlockingHttpCall(taskId);
                        } finally {
                            downstreamLimit.release();
                        }
                    } catch (InterruptedException e) {
                        Thread.currentThread().interrupt();
                    }
                });
            }
        }
        System.out.println("All virtual tasks done");
    }

    static void simulateBlockingHttpCall(int id) {
        // 阻塞 HTTP 请求示例：在 JDK 内部走非阻塞 Poller，自动卸载虚拟线程
        try (var client = java.net.http.HttpClient.newHttpClient()) {
            // 业务可替换为实际接口调用
        }
    }
}
\`\`\`

### 常见追问
「线程池核心线程数公式 N*U*(1+W/C) 对虚拟线程还适用吗？」——对平台线程池适用，对虚拟线程不需要，因为阻塞时虚拟线程会主动释放载体 CPU 给同池其他虚拟线程。`,
        relatedPointIds: ['concurrent-virtual-thread', 'concurrent-threadpool'],
        relatedDocs: [
          { text: '阅读：Java 并发进阶：虚拟线程（JDK 21）', link: '/java/jvm-concurrency#modern-concurrency' },
          { text: '阅读：线程池与并发工具', link: '/java/jvm-concurrency#pool' }
        ]
      },
      {
        id: 'java-plus-04',
        question: 'CompletableFuture 如何编排异步任务？thenApply / thenCompose / thenCombine 区别与异常处理怎么做？',
        tags: ['CompletableFuture', '异步编排', '线程池', '异常处理'],
        difficulty: '高频',
        answer: `### 参考答案
- 三个核心编排 API 类比 Stream/Optional：
  - \`thenApply(fn)\`：同步映射转换结果，\`T -> U\`，返回 \`CompletableFuture<U>\`。
  - \`thenCompose(fn)\`：扁平化（flatMap）串联异步任务，前一个结果作为入参调用下一个返回 CompletableFuture 的方法（避免嵌套成 \`CompletableFuture<CompletableFuture<U>>\`），适合「查用户 ID → 根据用户 ID 异步查订单」。
  - \`thenCombine(other, fn)\`：合并两个**相互独立**并行任务的最终结果为 \`fn.apply(a, b)\`，适合「并行查用户信息 A 和订单信息 B，都好了之后拼成一个 VO」。
- 常用补充：\`thenAccept\`（消费无返回）、\`runAsync\`（纯执行无入参无返回）、\`allOf(fs)\`（等全部完成，返回 \`CompletableFuture<Void>\`，需要结果时用 \`CompletableFuture.allOf(t1, t2).thenApply(v -> List.of(t1.join(), t2.join()))\` 收集）；\`supplyAsync\` 带返回值异步供给。
- 异步线程池选择：不指定 Executor 默认用 \`ForkJoinPool.commonPool()\`（并行度受 CPU 核数限制，且与 Stream.parallel 共享池子，若塞满慢 IO 任务会拖垮全局 ForkJoin），IO 密集型异步任务**务必显式传入业务隔离的自定义 Executor**（或 JDK21+ 虚拟线程执行器）。\`thenXxxAsync\` 不带自定义 Executor 也用 commonPool。
- 异常处理：
  - \`exceptionally(fn)\`：异常时兜底返回默认值（类似 catch 返回 fallback），正常时不执行。
  - \`handle((res, ex) -> ...)\`：无论成功失败都执行，可拿到结果或异常做转换（类似 finally + map 组合）。
  - \`whenComplete((res, ex) -> ...)\`：类似 finally 做日志/回调，返回原结果或原异常（在里面抛新异常才会替换异常）。
  - 注意链式过程中前序阶段抛出的异常会自动跳到后续第一个能处理它的 exceptionally/handle，跳过后续正常的 thenApply。

### 原理剖析
CompletableFuture 内部维护一个 Completion 链表（Treiber Stack），当源 Future 状态完成（正常或异常）时，触发栈内后序节点的 tryFire 执行。每个后序节点用 AltResult 包装结果或异常（AltResult 的 ex 字段非空表示异常完成），这就是异常能像流水线一样往后传递、中间普通节点自动跳过而异常处理节点能消费的原因。get()/join() 在异常时会抛出 ExecutionException/CompletionException 包装真实业务异常，记得拆包 \`ex.getCause()\` 看根因。

### 代码示例
\`\`\`java
ExecutorService ioPool = Executors.newFixedThreadPool(32);

CompletableFuture<OrderVO> queryFuture = CompletableFuture
    // 1. 异步查基础信息
    .supplyAsync(() -> userClient.getUser(userId), ioPool)
    // 2. 根据用户信息扁平化串行异步查详情
    .thenCompose(user -> CompletableFuture.supplyAsync(
        () -> orderClient.getLatestOrder(user.getId()), ioPool))
    .exceptionally(ex -> {
        log.error("查询用户最新订单异常", ex);
        return null;
    });

// 3. 并行查询推荐商品，两个独立任务都完成后聚合
CompletableFuture<List<String>> recFuture = CompletableFuture.supplyAsync(
    () -> recClient.recommend(userId), ioPool);

CompletableFuture<OrderPageVO> combined = queryFuture
    .thenCombine(recFuture, (order, recList) -> new OrderPageVO(order, recList))
    .handle((vo, ex) -> {
        if (ex != null) return OrderPageVO.empty(); // 全局兜底防 NPE
        return vo;
    });

OrderPageVO result = combined.get(3, TimeUnit.SECONDS); // 整体超时兜底
ioPool.shutdown();
\`\`\`

### 常见追问
「allOf 等两个任务，其中一个快速失败了，另一个还在慢执行，allOf 会提前结束吗？」——不会，CompletableFuture.allOf 必须等全部完成才结束，且 join 时抛出第一个完成异常的任务的异常；如果要快速失败（任一失败立即取消其余），需自行封装竞争监听或用结构化并发 StructuredTaskScope（JDK 21 预览 / 后续版本）。`,
        relatedPointIds: ['concurrent-threadpool', 'concurrent-jmm-volatile'],
        relatedDocs: [
          { text: '阅读：线程池与并发工具', link: '/java/jvm-concurrency#pool' }
        ]
      },
      {
        id: 'java-plus-05',
        question: 'ConcurrentHashMap 为什么不能存 null value？size() 为什么可能不准？并发扩容怎么做的？',
        tags: ['ConcurrentHashMap', '并发容器', 'transfer', 'size'],
        difficulty: '进阶',
        answer: `### 参考答案
- **为什么不能存 null key 或 null value**（HashMap 可以存 null key/null value，CHM 都不行）：在多线程并发场景下，调用 \`map.get(key)\` 返回 null 具有**二义性**——无法区分「这个 key 本来不存在」和「这个 key 存在但 value 是 null」；单线程可以用 \`containsKey(key)\` 二次判断，但多线程并发下两次调用之间别的线程可能增删了该 key，containsKey 返回 true 时 get 又变 null 逻辑不再自洽。JDK 作者 Doug Lea 因此干脆禁止 null，强制表达「非空即存在」，用 \`putIfAbsent\` / \`computeIfAbsent\` 提供原子语义。
- **size() 为什么不是绝对精确**：CHM 不在全局加互斥锁统计元素数，而是用 \`baseCount\`（CAS 更新）+ 一组 \`CounterCell[]\` 分段计数（分散热点竞争）累加求和；并发增删过程中调用 size() 求和的瞬间其他桶正在插入或删除，所以得到的是「近似瞬时值」，需要精确计数且不在乎弱一致的场景用 \`LongAdder\` 计数；\`mappingCount()\` 也是同类估算，返回 long。
- **并发扩容机制（transfer）**：触发条件与 HashMap 一样是负载因子 0.75（超过 sizeCtl 阈值），但 CHM 支持**多线程协助扩容**：
  1. 第一个触发扩容的线程 CAS 修改 sizeCtl 为负数并标记扩容标识（rs 低位记录扩容戳），初始化新表 nextTable（2 倍大小）。
  2. 每个桶用 \`ForwardingNode\`（fwd 节点，hash 为 -1）占位标记「旧桶已迁移完成，新数据请去新表操作」，其他线程读到 ForwardingNode 会 CAS 认领下一个待迁移桶区间（transferIndex 递减）一起迁移，加快扩容。
  3. 链表/红黑树迁移通过高低位拆分（与 HashMap 类似：原 hash & oldCap == 0 留在原索引 i，否则移到 i + oldCap），并在迁移桶头挂 synchronized 锁；已迁移的桶转发新表的读请求。
  4. 扩容期间读写不全局停顿（读操作基本无锁，写操作碰到迁移中的桶会帮忙 transfer 或等待桶迁移完）。

### 原理剖析
JDK 8 CHM 用 Node 数组 + 链表 + 红黑树结构，并发控制核心在 \`Unsafe/UVarHandle\` CAS 与桶头节点 synchronized。第一个节点（桶头）加 synchronized 锁保证同一桶内并发写互斥，而空桶插入直接 CAS 把新 Node 写到 table[i]（并校验期望值为 null）。size 统计采用类似 LongAdder 的思想：低冲突时直接 CAS 改 baseCount，高冲突时把增量分摊到 CounterCell 数组的不同 cell 上减少缓存行伪共享与 CAS 失败自旋。

### 代码示例
\`\`\`java
Map<String, AtomicInteger> counterMap = new ConcurrentHashMap<>();

// 错误写法：先 get 判空再 put，并发下非原子，可能重复初始化或覆盖
// AtomicInteger v = counterMap.get("a");
// if (v == null) counterMap.put("a", new AtomicInteger(1));

// 正确写法 1：putIfAbsent 原子放入（利用 CHM 非 null 约束）
counterMap.putIfAbsent("a", new AtomicInteger(0));
counterMap.get("a").incrementAndGet();

// 正确写法 2：compute 原子复合更新（注意：compute 内部对同一桶加锁，
// 回调函数里千万不要再去 put 同一个 CHM 的相同/相邻桶 key，否则会死锁！）
counterMap.compute("a", (k, v) -> {
    if (v == null) return new AtomicInteger(1);
    v.incrementAndGet();
    return v;
});
\`\`\`

### 常见追问
「computeIfAbsent 里再调用 map.get 会死锁吗？」——compute 锁住桶头后，若回调函数里又对**同一个桶**执行写操作（或 remove 当前 key）会阻塞导致死锁或抛 IllegalStateException（JDK 8 某些版本有递归修改检测），所以回调函数必须保持简短纯计算、不反向操作 Map 本身。`,
        relatedPointIds: ['java-collection-map', 'java-hashmap', 'concurrent-synchronized-aqs'],
        relatedDocs: [
          { text: '阅读：ConcurrentHashMap 与 Set / 并发容器', link: '/java/core#concurrentmap' },
          { text: '阅读：HashMap 核心源码与扩容机制', link: '/java/core#hashmap' }
        ]
      },
      {
        id: 'java-plus-06',
        question: 'CopyOnWriteArrayList 底层原理是什么？适合什么场景，有哪些坑？与 Collections.synchronizedList 怎么选？',
        tags: ['CopyOnWriteArrayList', '并发容器', '读多写少', '弱一致性'],
        difficulty: '高频',
        answer: `### 参考答案
- 底层原理：内部维护一个 \`volatile Object[] array\` 数组（保证可见性）。所有**读操作（get/迭代）不加任何锁**，直接读当前 volatile 引用的数组；所有**写操作（add/set/remove）加互斥锁（ReentrantLock 或 synchronized）**，先把旧数组拷贝一份新数组（Arrays.copyOf 长度为 n+1 或 n-1），在新数组上修改后，用 volatile 写把引用 array 指向新数组，最后释放锁。
- 优点：读写彻底分离无锁竞争，读性能极高，迭代期间不会被写操作抛 ConcurrentModificationException。
- 缺点与坑：
  1. **内存占用与 GC 压力**：每次写都复制整个数组，写频繁且数组大时内存翻倍甚至引发 YGC/Full GC（业界称「写时复制爆炸」），迭代器多持有旧数组快照也会延缓回收。
  2. **弱一致性（快照迭代器）**：iterator() 创建时拿到的是那一刻的数组引用快照，后续别的线程 add 了新元素，**当前迭代器遍历不到新增数据**，只适合读历史快照场景。
  3. 迭代器不支持修改操作：调用 \`iterator.remove()\` / \`add()\` 直接抛 \`UnsupportedOperationException\`（要删元素必须用 List 自身的 remove(Object)，且 remove 会遍历数组 O(n)）。
- 适用场景与选型：**读多写极少、列表规模小、允许短暂读取到旧快照**的场景（如事件监听器列表 ListenerList、白名单配置、路由表、订阅者回调集合）。
- 对比 \`Collections.synchronizedList(new ArrayList<>())\`：synchronizedList 只是给普通 ArrayList 所有方法套上同一把互斥锁（读写互斥，遍历还需要外部手动 \`synchronized(list){...}\`），适合写也较多、要求强一致实时可见数据的场景；而 CopyOnWriteArrayList 读不加锁但写成本大、数据非实时。

### 原理剖析
CopyOnWriteArrayList 是典型的「用不可变快照（Snapshot）思想解决并发读」——每次写产生一个全新的不可变状态版本，读者持有的永远是某个时刻完整一致的数组副本，不存在读到「改了一半的数组」的问题，这避免了复杂的读写锁状态切换。JDK 11+ 把写锁从 ReentrantLock 改成了基于 \`synchronized (lock)\` 内置锁块，降低对象内存开销并依赖 HotSpot 锁优化。

### 代码示例
\`\`\`java
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.Iterator;

public class COWDemo {
    private static final CopyOnWriteArrayList<String> LISTENERS =
            new CopyOnWriteArrayList<>(java.util.List.of("listenerA", "listenerB"));

    public static void main(String[] args) {
        Iterator<String> it = LISTENERS.iterator(); // 拿到快照
        LISTENERS.add("listenerC"); // 写操作产生新数组，不影响已有迭代器

        while (it.hasNext()) {
            System.out.println("快照遍历: " + it.next()); // 只输出 A、B，不会抛 CME
        }
        System.out.println("最新实时列表: " + LISTENERS); // [listenerA, listenerB, listenerC]
    }
}
\`\`\`

### 常见追问
「CopyOnWriteArrayList 的 add 为什么能并发安全地多个线程同时加元素？」——虽然 array 是 volatile 引用，但「读旧引用→copyOf 扩容→写回新引用」是非原子的，所以写方法入口必须用锁互斥，保证两个线程不会各自基于旧数组 copy 然后后写的把先写的元素覆盖丢失。`,
        relatedPointIds: ['java-collection-map', 'concurrent-jmm-volatile', 'concurrent-synchronized-aqs'],
        relatedDocs: [
          { text: '阅读：ConcurrentHashMap 与 Set / 并发容器', link: '/java/core#concurrentmap' }
        ]
      },
      {
        id: 'java-plus-07',
        question: '线程池核心参数怎么估算？为什么 Tomcat 线程池执行顺序和标准 JDK 不一样？如何做动态线程池？',
        tags: ['线程池调优', '拒绝策略', '动态线程池', '队列'],
        difficulty: '高频',
        answer: `### 参考答案
- 理论估算（仅作初始基线，最终必须压测修正）：
  - CPU 密集型（加解密、大量计算）：\`核心线程数 ≈ CPU 核数 + 1\`（+1 是为了极少发生缺页/中断空闲时及时补上计算线程）。
  - IO 密集型（DB 查询、HTTP 调用，大部分时间在等响应）：\`N_threads ≈ N_cpu × U_cpu × (1 + W/C)\`，其中 U_cpu 是期望 CPU 利用率（如 0.8），W 是线程等待耗时，C 是计算耗时。例如 8 核机器，每次任务等接口 90ms、自身计算 10ms，则线程数 ≈ 8 × 0.8 × (1 + 90/10) = 64。
- 标准 JDK ThreadPoolExecutor 执行流程：提交任务 → 若当前线程数 < corePoolSize 直接建核心线程执行 → 否则尝试放入 workQueue 排队 → 队列满了且当前线程数 < maximumPoolSize 才新建非核心线程 → 超过 max 执行拒绝策略。
- **标准流程的大坑**：若 workQueue 用的是无界队列（如默认 \`Executors.newFixedThreadPool\` 用的无参 LinkedBlockingQueue 容量 Integer.MAX_VALUE），队列永远塞不满，maximumPoolSize 形同虚设，峰值任务全部排队导致响应延迟无限拉长甚至堆内存 OOM。
- **Tomcat / Dubbo 改造**：为了提高突发请求响应速度，Tomcat 自定义 TaskQueue 重写 \`offer()\`：当核心线程满且当前线程数 < maximumPoolSize 时，\`offer\` 先返回 false（假装队列满了），迫使线程池立刻创建非核心线程处理请求；当线程数已达 max 才真正入队，等空闲线程来取。同时自定义拒绝策略尝试在短暂超时内把任务重新塞回队列（兜底削峰，避免直接丢请求）。
- 动态线程池（Dynamic Thread Pool）：业务最怕参数写死后压测不准、上线后要重启改配置。落地方式：
  1. 将 corePoolSize、maximumPoolSize、queueCapacity、拒绝策略类型存到配置中心（Nacos / Apollo）。
  2. 监听配置变更事件，调用 \`executor.setCorePoolSize(...)\`、\`setMaximumPoolSize(...)\`（注意：JDK 线程池**不支持直接修改阻塞队列容量**，需自定义可动态调整容量的 ResizableCapacityLinkedBlockIngQueue，或包装队列容量 volatile 变量）。
  3. 暴露 Micrometer 指标（活跃线程数、队列积压大小、拒绝次数、任务执行 P99 耗时）接 Prometheus + Grafana 监控并设告警阈值（队列积压 > 阈值、拒绝次数 > 0 立即报警）。

### 原理剖析
ThreadPoolExecutor 工作队列用的 Condition（notEmpty）唤醒消费者 Worker 线程，Worker 在 \`getTask()\` 里循环从 workQueue 阻塞 take()。maximumPoolSize 只对「队列满后才创建的临时 Worker」有效，这也是为什么无界队列让线程数永远停在 corePoolSize。修改 corePoolSize 时，ThreadPoolExecutor 若新值小于旧值会中断部分空闲 Worker，若新值更大且队列已有积压任务会立即补招 Worker 加速消费。

### 代码示例
\`\`\`java
public class ResizableQueue<E> extends LinkedBlockingQueue<E> {
    private volatile int capacity;

    public ResizableQueue(int initialCapacity) {
        super(initialCapacity);
        this.capacity = initialCapacity;
    }

    @Override
    public boolean offer(E e) {
        // 自定义剩余容量判断，达到动态容量返回 false
        if (size() >= capacity) return false;
        return super.offer(e);
    }

    public void setCapacity(int newCapacity) { this.capacity = newCapacity; }

    // 关键：remainingCapacity 必须按动态 capacity 计算，否则线程池判断队列是否满会失真
    @Override
    public int remainingCapacity() {
        return Math.max(0, capacity - size());
    }
}

ThreadPoolExecutor executor = new ThreadPoolExecutor(
    8, 32, 60, TimeUnit.SECONDS,
    new ResizableQueue<>(200),
    r -> {
        // 自定义兜底拒绝策略：CallerRunsPolicy 让调用线程跑减缓生产速度，或重试 offer
        new ThreadPoolExecutor.CallerRunsPolicy().rejectedExecution(r, executorHolder);
    });
\`\`\`

### 常见追问
「\`setMaximumPoolSize\` 调整比 corePoolSize 小的数会报错吗？」——JDK 的 ThreadPoolExecutor 要求 corePoolSize <= maximumPoolSize，调整时如果先调大 max 再调 core 没问题，反过来缩小一定要先缩小 core 再缩小 max，否则抛 IllegalArgumentException。`,
        relatedPointIds: ['concurrent-threadpool', 'perf-high-concurrency'],
        relatedDocs: [
          { text: '阅读：线程池与并发工具', link: '/java/jvm-concurrency#pool' }
        ]
      },
      {
        id: 'java-plus-08',
        question: 'ReentrantReadWriteLock 读写锁与 StampedLock 有什么区别？锁降级为什么允许而锁升级不允许？',
        tags: ['读写锁', 'ReentrantReadWriteLock', 'StampedLock', '锁降级'],
        difficulty: '进阶',
        answer: `### 参考答案
- ReentrantReadWriteLock 基于 AQS 实现（用一个 int state 高 16 位存读锁计数、低 16 位存写锁计数），分为共享读锁 ReadLock 与独占写锁 WriteLock：
  - 读读共享（多个读线程可同时持有读锁，提高并发读吞吐），读写互斥、写写互斥。
  - 支持**锁降级**（持有写锁 → 再获取读锁 → 释放写锁），不允许直接「锁升级」（持有读锁 → 直接加写锁并释放读锁）。
- 锁升级为什么不允许：假设线程 A、B 同时持有读锁，A 请求升级为写锁并等待 B 释放读锁，B 同时也请求升级写锁等待 A 释放读锁——两个读者互相等待对方先放读锁，造成**死锁**。锁降级为什么安全：当前线程已经独占持有写锁（此时没有任何其他读者能进来），它先去获取读锁时因为自己已持有写锁不会被读锁阻塞，拿到读锁后再释放写锁，保证了在写锁释放的瞬间到读锁继续持有的过程中，数据不会被任何第三方写入篡改（仍然独占读或共享读）。
- 非公平读写锁的「写饥饿」与公平模式：非公平模式下如果读请求源源不断插队，写线程可能长时间抢不到锁（读写饥饿）；可构造公平读写锁 \`new ReentrantReadWriteLock(true)\`（公平模式下读线程如果队列里有写线程排队，新读线程也要排队，牺牲一点吞吐防写饥饿）。
- StampedLock（JDK 8）：为「读极多、写极少」优化的读写锁，不可重入（重入写锁会自己把自己锁死！）、不支持 Condition。
  - 提供**乐观读** \`tryOptimisticRead()\`：不真正加锁不修改同步状态，只返回一个 stamp（邮戳），读完共享数据后用 \`validate(stamp)\` 检查在读期间有没有写线程介入修改过；如果校验失败则升级为悲观读锁（acquireRead）重读。乐观读全程无锁无 CAS 写操作，并发读吞吐比 ReentrantReadWriteLock 更高，但乐观读期间不能保证字段一致性，必须用局部变量一次性拷贝全部字段后再 validate。

### 原理剖析
ReentrantReadWriteLock 内部 Sync 类通过自定义 AQS 的 tryAcquireShared 和 tryAcquire（独占）实现：state 高 16 位右移 16 位得到共享锁数量，低 16 位是独占锁重入次数，所以写锁和读锁可以放在同一个整数里计数而互不混淆；写锁尝试获取时只要发现 state 中读计数不为 0（别人拿着读锁）或写锁被别人持有就 CAS 失败入队。StampedLock 乐观读的原理则是靠 stamp 中包含的版本号（sequence）和状态位：写锁获取时版本号递增（奇数表示正在写），validate 只需检查「当前版本号没有变且当前没有写者持有」即可证明拷贝期间数据未被改动，本质上是乐观并发控制（OCC）。

### 代码示例
\`\`\`java
import java.util.concurrent.locks.StampedLock;

public class Point2D {
    private double x, y;
    private final StampedLock sl = new StampedLock();

    // 乐观读：不加锁读取，失败后回退悲观读锁
    public double distanceFromOriginOptimistic() {
        long stamp = sl.tryOptimisticRead();
        double currentX = x; // 必须拷贝到局部变量
        double currentY = y;
        if (!sl.validate(stamp)) {
            // 读期间发生了写入，回退使用悲观读锁重读
            long readStamp = sl.readLock();
            try {
                currentX = x;
                currentY = y;
            } finally {
                sl.unlockRead(readStamp);
            }
        }
        return Math.hypot(currentX, currentY);
    }

    public void move(double dx, double dy) {
        long stamp = sl.writeLock();
        try {
            x += dx;
            y += dy;
        } finally {
            sl.unlockWrite(stamp);
        }
    }
}
\`\`\`

### 常见追问
「StampedLock 支持跨线程解锁吗（比如在 A 线程加锁，B 线程解锁）？」——不支持，它的内部状态没记录持有线程 ID（与 ReentrantLock 不同），stamp 本身也不绑定线程，跨线程 unlock 会抛 IllegalMonitorStateException。`,
        relatedPointIds: ['concurrent-synchronized-aqs', 'concurrent-jmm-volatile'],
        relatedDocs: [
          { text: '阅读：CAS、synchronized 锁升级与 AQS', link: '/java/jvm-concurrency#lock' }
        ]
      },
      {
        id: 'java-plus-09',
        question: 'JVM 对象内存布局包含什么？压缩指针为什么有 32G 内存拐点？逃逸分析和 TLAB 有什么作用？',
        tags: ['对象布局', '压缩指针', 'TLAB', '逃逸分析'],
        difficulty: '进阶',
        answer: `### 参考答案
- HotSpot 对象在堆中的内存布局分三部分：
  1. **对象头（Header）**：Mark Word（8 字节，存哈希码、GC 年龄分代、锁状态标志、偏向锁线程 ID、偏向纪元、锁记录指针等）+ Klass Pointer（类型指针，指向方法区该类的元数据，开启压缩指针时 4 字节，未开启 8 字节）；如果是**数组对象**还会多一个 4 字节的数组长度（length）字段。
  2. **实例数据（Instance Data）**：类中定义的各种字段内容（含父类继承的字段），JVM 会按字段宽度与偏移规则紧凑排列（同类宽字段相邻放置，参考字段分配策略优先 8/4/2/1 字节对齐）。
  3. **对齐填充（Padding）**：HotSpot 要求对象总大小必须是 **8 字节的整数倍**，不足部分用对齐填充补齐（同时保证字段访问内存对齐高效）。
- 压缩指针（UseCompressedOops）：64 位 JVM 指针本来 8 字节，开启压缩指针后普通对象指针用 32 位（4 字节）表示。**为什么内存超过约 32GB 就失效**？JVM 利用「对象地址按 8 字节对齐（低 3 位永远为 0）」的特性，把真实地址右移 3 位后存进 32 位：\`2^32 × 8 = 2^35 = 32GB\`。超过 32GB 后 32 位偏移量覆盖不了堆范围，JVM 自动关闭压缩指针，所有普通引用从 4 字节膨胀为 8 字节，反而使堆占用变大、CPU 缓存命中率降低（这就是生产上常说「堆设 31G 比设 34G 更划算」的原因；若机器更大可用 -XX:ObjectAlignmentInBytes=16 配合压缩把范围扩到 64G，但会增大对象填充开销）。
- TLAB（Thread Local Allocation Buffer，线程本地分配缓冲）：Eden 区默认所有线程共享，多线程并发 new 对象需要 CAS 保证指针碰撞原子分配；TLAB 给每个线程在 Eden 里预分配一小块私有缓冲区（默认 64KB～可变大小），线程在自己的 TLAB 内用「指针碰撞 bump-the-pointer」无锁分配小对象，极大减少 CAS 冲突开销，耗尽后才申请新 TLAB 或回退到共享 Eden CAS 分配。
- 逃逸分析（Escape Analysis）与标量替换（Scalar Replacement）：JIT 编译器分析对象作用域——若对象只在方法内部创建、从不逃逸出方法外（不赋给成员变量、不传给外部、不被其他线程引用），JIT 可不真正在堆上分配对象，而是把对象的各个字段拆解为局部标量值直接放在栈帧/寄存器里参与运算（这叫标量替换，严格来说 HotSpot 主流做的是标量替换而非传统意义的整体「栈上分配对象」），方法返回后随栈帧销毁连 GC 都不涉及；还可顺便做**锁消除**（如局部 StringBuffer 或从未逃逸对象的 synchronized 被证明无竞争直接去掉加锁指令）。

### 原理剖析
一个空 Object() 在 64 位开启压缩指针下占 16 字节 = Mark Word(8) + Klass 压缩指针(4) + 对齐填充(4)。若里面加一个 int 字段（4 字节），恰好填满 padding 位置总大小依然是 16 字节——所以「空对象占 16 字节，加一个 int 字段还是 16 字节」是常见面试考点。TLAB 默认开启（-XX:+UseTLAB），可用 -XX:+PrintTLAB 或 JFR 查看命中率。

### 代码示例
\`\`\`java
public class EscapeAnalysisDemo {
    static class Point {
        int x;
        int y;
        Point(int x, int y) { this.x = x; this.y = y; }
    }

    // 返回 Point 对象 -> 对象逃逸到方法外部，必须在堆上分配
    public Point createEscaped(int a, int b) {
        return new Point(a, b);
    }

    // Point 不逃逸 -> JIT C2 编译热代码后可做标量替换，拆成 x/y 直接算，减少堆分配
    public long sumSquareNotEscape(int n) {
        long sum = 0;
        for (int i = 0; i < n; i++) {
            Point p = new Point(i, i + 1); // 生命周期仅在单次循环内，未传出
            sum += p.x * p.x + p.y * p.y;
        }
        return sum;
    }
}
\`\`\`

### 常见追问
「本地堆内存设到 64G 好还是把内存拆成多个 31G 的 JVM 实例好？」——小堆多实例 GC 停顿更短、堆内指针少（保持压缩指针）且部署隔离性好，但会消耗更多核数给 JIT 编译和 GC 线程，需配合负载均衡。`,
        relatedPointIds: ['jvm-memory-gc', 'concurrent-synchronized-aqs'],
        relatedDocs: [
          { text: '阅读：JVM 运行时数据区与垃圾回收', link: '/java/jvm-concurrency#jvm' }
        ]
      },
      {
        id: 'java-plus-10',
        question: '线上 OOM 有哪些类型（不都是堆满了）？生产环境如何配置 JVM 参数并用工具排查内存与 CPU 问题？',
        tags: ['OOM', 'JVM参数', 'Arthas', 'MAT'],
        difficulty: '高频',
        answer: `### 参考答案
常见 OOM 家族（先看异常 message 区分根因，不要一上来就盲目加 -Xmx）：
1. **java.lang.OutOfMemoryError: Java heap space**：堆内存耗尽。原因：大对象一次性加载进内存（如查询无分页导出 100 万条数据 List）、内存泄漏（静态 Map 只 put 不 remove、ThreadLocal 未清理、连接/流未关闭被引用住）、堆参数过小。排查：\`-XX:+HeapDumpOnOutOfMemoryError -XX:HeapDumpPath=/data/dumps/\` 自动转储 dump，用 MAT（Eclipse Memory Analyzer）看 **Dominator Tree（支配树）** 和 Leak Suspects 报告找占用最大的 Retained Heap 对象及其 GC Root 引用链。
2. **Metaspace（java.lang.OutOfMemoryError: Metaspace）**：元空间（方法区实现，存类元数据，使用本地内存而非堆）耗尽。常见诱因：-XX:MaxMetaspaceSize 设太小、热部署/频繁动态生成代理类（Groovy 脚本、CGLIB/JDK 动态代理、SpEL 表达式编译缓存未释放、ClassLoader 泄漏导致旧类元数据无法卸载）。排查：\`jstat -gcmetacapacity\`、\`jcmd PID GC.class_stats\` 或 dump 元空间类加载器看哪个 ClassLoader 加载了几十万类。
3. **GC overhead limit exceeded**：超过 98% 的时间用来 GC 却只回收了不到 2% 的堆空间——堆接近爆满频繁 Full GC 的垂死挣扎，根因同 heap space（要先查泄漏而不是关掉这个开关 \`-XX:-UseGCOverheadLimit\`）。
4. **Direct buffer memory**：堆外直接内存耗尽（Netty NIO、NIO ByteBuffer.allocateDirect 使用），默认上限与最大堆相近（-XX:MaxDirectMemorySize）。堆内 dump 看不到堆外块细节，用 \`jcmd PID VM.native_memory\`（需开启 NativeMemoryTracking）与 NMT diff 查看。
5. **unable to create new native thread**：操作系统允许的最大线程数或进程 ulimit -u / 内存不足以分配新线程栈（如代码里疯狂 new Thread().start() 不用线程池，或每线程默认 1MB 栈空间导致虚拟内存耗尽）。临时缓解降 -Xss（如 512k 需评估递归深度），根治排查线程创建源头。
6. **Requested array size exceeds VM limit**：试图分配长度接近 Integer.MAX_VALUE（约 21 亿）的超大数组（通常是 size 参数上游传错成负数/溢出）。

线上 CPU 100% 标准四步排查（必背流程 + 理解）：
1. \`top\` 找到 CPU 占用最高的 Java 进程 PID（假设 12345）。
2. \`top -Hp 12345\`（或 \`ps -mp 12345 -o THREAD,tid,time | sort -nrk2 | head\`）找到最耗 CPU 的具体**线程 TID**（假设 12400）。
3. 把十进制 TID 转成十六进制（JVM 线程栈打印的 nid 是 16 进制）：\`printf "%x\\n" 12400\` → 得 \`3070\`。
4. \`jstack 12345 | grep -A 30 "0x3070"\` 定位到该线程当前执行的 Java 业务类与方法栈帧（连续抓 3 次间隔 3 秒确认稳定卡在同一个方法而非瞬时计算）。如果是 GC 线程占满 CPU（jstack 线程名为 GC task thread），说明堆或元空间快满了触发频繁 GC，用 \`jstat -gcutil 12345 1000 10\` 每秒打印 GC 次数与各区占比确认。

### 原理剖析
Arthas（阿里开源在线诊断工具）把这些动作整合成无需重启应用的安全命令：\`dashboard\` 实时看面板；\`thread -n 3\` 一键找出 CPU 最高的前 3 个线程及调用栈（自动处理 TID 转 nid）；\`thread -b\` 一键找死锁线程；\`watch 类名 方法名 '{params, returnObj, throwExp}' -x 3\` 观测方法入参返回值（生产谨慎对高频接口全量 watch，加条件表达式如 '#cost > 1000' 只抓慢调用并配合 -n 限制次数）；\`trace 类名 方法名\` 追踪内部调用耗时分布；\`jad\` 反编译线上 class 确认部署的代码版本对不对。堆内存方面先用 \`jcmd PID GC.heap_info\` 和 \`jmap -histo:live PID | head -20\`（触发 Full GC 看存活大对象直方图）快速看 Top 对象类型，比直接拉几个 G 的 dump 更快定位内存泄漏嫌疑类。

### 代码示例
\`\`\`bash
# 生产 JVM 基础参数模板（JDK 17/21 G1 示例）
JAVA_OPTS="-Xms2g -Xmx2g \\
  -XX:+UseG1GC -XX:MaxGCPauseMillis=200 \\
  -XX:+HeapDumpOnOutOfMemoryError -XX:HeapDumpPath=/data/logs/dump.hprof \\
  -XX:+ExitOnOutOfMemoryError \\
  -Xlog:gc*:file=/data/logs/gc.log:time,uptime,level,tags:filecount=5,filesize=50m \\
  -XX:MetaspaceSize=256m -XX:MaxMetaspaceSize=512m"

# CPU 飙高四步定位（注意 pidstat/jstack 等命令需同 JDK 版本用户执行）
top -b -n 1 | head -20
top -Hp 12345 -b -n 1 | head -20
printf "%x\\n" 12400
jstack 12345 | grep -A 30 "0x3070"
jstat -gcutil 12345 1000 10

# Arthas 快速诊断命令
# thread -n 3
# thread -b
# dashboard -n 1
\`\`\`

### 常见追问
「加了 -XX:+ExitOnOutOfMemoryError 有什么好处？」——默认 OOM 后进程不一定死但内部状态可能已半瘫痪（线程池部分任务死掉），K8s/Docker 健康检查还以为 Pod 活着继续把流量打进来，加该参数让 JVM OOM 时直接退出，由 K8s/守护进程拉新实例秒级恢复，配合 HeapDumpOnOutOfMemoryError 保留现场（注意 exit 前先完成 dump）。`,
        relatedPointIds: ['jvm-memory-gc', 'jvm-tuning-troubleshoot', 'linux-git-basic'],
        relatedDocs: [
          { text: '阅读：JVM 参数与线上问题排查调优', link: '/java/jvm-concurrency#jvm-tuning' },
          { text: '阅读：Linux、Git 与容器部署基本功', link: '/cs-basics/os-network#linux-git' }
        ]
      }
    ]
  }
]
