// 分布式与系统设计场景题题库（ESM）
// 聚焦 Java 后端社招中「项目深挖 + 场景设计」高频方向，强调方案对比、适用边界与可落地代码。

export const sets = [
  {
    slug: 'distributed-scenario-design',
    title: '分布式、微服务与场景设计题',
    category: 'java',
    description: '覆盖 CAP/BASE 误区、分布式事务选型、分布式 ID 与时钟回拨、一致性哈希、四种限流算法对比、超时重试风暴、分库分表与跨分片分页、秒杀与短链设计、微服务核心组件与链路追踪透传。',
    questions: [
      {
        id: 'dist-scene-plus-01',
        question: 'CAP 定理的正确理解是什么？常见误区有哪些？BASE 理论在工程上如何落地？',
        tags: ['CAP', 'BASE', '分布式理论', '一致性'],
        difficulty: '高频',
        answer: `### 参考答案
- CAP 三要素精确含义：
  - C（Consistency，**线性一致性 / 强一致性**）：这里特指所有节点同一时刻看到的数据副本一致，对客户端表现为像单机系统（读一个写后的最新值立即能读到）；不是 ACID 里的一致性（约束完整性）。
  - A（Availability，可用性）：客户端每次向非故障节点发起的请求都能在合理时间内得到非错误的响应（注意：返回错误/超时不算可用，但返回旧值在 AP 下算可用）。
  - P（Partition Tolerance，分区容错性）：网络发生分区（部分节点之间网络中断/丢包，消息无法在分区间到达）时，系统仍能继续处理外部请求的能力。
- 核心纠偏：
  1. **CAP 不是在 C/A/P 里「三选二」永久放弃一个**——网络分区（P）在分布式系统中是必然发生且不可逃避的故障类型，所以在 P 发生时（必须选 P 容忍），你只能选择「保 C 牺牲 A（CP）」或「保 A 暂时牺牲 C（AP）」；**当网络正常无分区时，C 和 A 完全可以同时满足！**
  2. CP 系统的真实行为：分区发生时，为了保证数据强一致，少数派一侧（达不到法定多数派 quorum）的节点直接拒绝写请求（返回错误/超时，如 ZooKeeper/etcd 在失去 Leader 后少数派 Follower 拒绝写，读可能也只允许 Leader 读）——牺牲的是可用性 A。
  3. AP 系统的真实行为：分区发生时，所有节点继续对外服务，各自允许本地写入和读取本地副本，等网络恢复后再通过反熵（Anti-Entropy）合并冲突数据（如最后写入时间戳 LWW Last-Write-Wins 或 CRDT 无冲突复制数据类型）——容忍暂时的数据不一致，如 Eureka（AP，服务发现宁可拿到旧节点列表也不能因为注册中心挂了拒绝新服务启动）、Cassandra、DynamoDB。
- BASE 理论（Basically Available 基本可用、Soft state 软状态、Eventually consistent 最终一致性）是 AP 思想在业务层的延伸：
  - 基本可用：高峰时允许响应时间变长（如从 50ms 延长到 2s）或部分非核心功能降级（商品页评论区打不开但商品详情和下单主流程正常）。
  - 软状态：系统允许存在中间状态（如订单「支付确认中」），该状态不影响整体可用性，数据可在多副本间传播中。
  - 最终一致性：经过有限时间传播同步后所有副本数据最终达到一致，但**「有限时间」是多长**取决于系统负载与同步机制——业务上必须给出 SLA（例如「积分到账最长延迟 30 秒」），不能拿「最终一致」当无限期不一致的借口。

### 原理剖析
为什么网络分区下 CP 必然牺牲 A？根据形式化证明（Gilbert & Lynch），在异步网络模型里存在消息无限延迟的节点时，一个负责读请求的节点无法区分「对端节点挂了（Crash）」还是「只是网络分区把对端隔开了」。如果它继续响应读，对端恰好刚做了最新写入只是还没同步过来，它就返回了旧数据违反 C；如果它为了保 C 而拒绝响应（或阻塞等超时）就违反了 A。因此共识协议 Paxos / Raft / Zab 在分区时必须依赖多数派（Quorum，\`floor(N/2)+1\` 个节点）机制——多数派天然保证「两个多数派必有交集」，所以只允许含多数派的一方继续工作，从而用牺牲少数派可用性换取一致性。

### 代码示例
\`\`\`java
// AP + 最终一致性的典型工程模式：本地事件版本号 + 反熵合并（LWW 示例）
public class ReplicaStore {
    // key -> (value, versionTimestamp, originNodeId)
    private final Map<String, Entry> store = new ConcurrentHashMap<>();

    record Entry(String value, long versionTs, String nodeId) {}

    public void localWrite(String key, String value, long ts, String nodeId) {
        merge(key, new Entry(value, ts, nodeId));
    }

    // 网络恢复后同步副本数据：冲突解决规则必须「可交换、幂等、结合」才能无协调收敛！
    public synchronized void merge(String key, Entry incoming) {
        store.compute(key, (k, old) -> {
            if (old == null) return incoming;
            // 版本号大者胜；若版本号相同用 nodeId 字典序决胜，保证所有节点收敛结果一致
            if (incoming.versionTs() != old.versionTs()) {
                return incoming.versionTs() > old.versionTs() ? incoming : old;
            }
            return incoming.nodeId().compareTo(old.nodeId()) >= 0 ? incoming : old;
        });
    }
}
\`\`\`

### 常见追问
「Redis 主从集群更像 CP 还是 AP？」——单机 Redis 主从默认异步复制偏向 AP（主挂了从切换可能丢最新写），如果配置了 min-replicas-to-write（至少 N 个从库同步确认才写）就更偏 CP，但严格共识能力弱；ZooKeeper/etcd（Zab/Raft）是典型 CP；Nacos 支持临时实例（Distro 协议，AP）与持久化实例（Raft 协议，CP）两种模式，这是面试结合微服务高频加分点。`,
        relatedPointIds: ['dist-cap-base', 'microservice-core', 'redis-persistence-ha'],
        relatedDocs: [
          { text: '阅读：分布式理论：CAP 与 BASE', link: '/java/middleware#distributed-theory' },
          { text: '阅读：微服务核心组件', link: '/java/middleware#microservices' }
        ]
      },
      {
        id: 'dist-scene-plus-02',
        question: '分布式事务有哪些常见方案（2PC/3PC、TCC、Saga、本地消息表、事务消息、Seata AT）？分别适合什么业务？',
        tags: ['分布式事务', 'TCC', '本地消息表', 'Seata'],
        difficulty: '高频',
        answer: `### 参考答案
| 方案 | 核心原理 | 优点 | 缺点与代价 | 适用场景 |
| --- | --- | --- | --- | --- |
| **2PC 两阶段提交** | 准备阶段（Prepare）所有参与者执行 SQL 写 undo/redo 日志但暂不提交并持锁 → 协调者收齐 Yes 后第二阶段全部 Commit，否则 Rollback | 强一致语义直观、对业务代码零侵入 | 同步阻塞所有参与者、协调者单点故障时参与者永久持锁阻塞、网络超时数据不一致风险 | 数据库内部 XA 事务、同一物理资源跨库，互联网高并发业务极少直接用裸 2PC |
| **3PC 三阶段提交** | 增加 CanCommit（预询问）+ PreCommit（预提交，写入超时配置）+ DoCommit | 引入超时机制缓解协调者宕机死锁，参与者超时未完成可自动提交/终止减少阻塞 | 网络分区时老协调者失联、新协调者仍可能在 PreCommit 后误提交造成不一致（脑裂无法彻底解决） | 理论多于落地 |
| **TCC（Try-Confirm-Cancel）** | Try：预留资源（如冻结库存/冻结余额字段 freeze_amt）→ 全部 Try 成功后 Confirm：确认真正扣减；任一失败 Cancel：释放冻结资源 | 不长期锁行（Try 阶段把 DB 行锁释放，业务层面冻结），性能远好于 2PC，适合强一致性要求高的跨服务调用 | 业务侵入极大：每个接口都要写 Try/Confirm/Cancel 三套代码；需处理空回滚、悬挂、幂等三大异常 | 资金转账、账户余额扣款、金融级业务 |
| **Saga 模式** | 把长事务拆成 N 个本地子事务 T1→T2→...→TN，每个子事务配补偿事务 C1...CN；某步失败按逆序执行补偿；分协同式（事件驱动）与编排式（集中 Orchestrator 状态机） | 无资源冻结、隔离性好、适合长流程跨多个服务 | 本质是最终一致性，**隔离性弱**（中间提交被别的请求读到，需要业务层语义隔离如「状态置为处理中」）；补偿逻辑依赖业务可逆（积分扣了能补，短信发出去了收不回） | 跨微服务订单/履约长流程（下单→扣库存→发货→通知） |
| **本地消息表** | 业务表与「消息表」在**同一个本地数据库事务**写入 → 异步定时任务/守护线程扫描未发送消息投递 MQ → 下游消费幂等处理 → 回调标记消息成功 | 实现简单、可靠性极高（持久化兜底，不丢消息）、与 MQ 解耦 | 消息表落在业务库有一定耦合与轮询开销；只能保证最终一致性 | 订单创建后发积分/发通知、非即时强一致业务 |
| **RocketMQ 事务消息** | 1. 发 Half 半消息到 MQ（对消费者不可见）→ 2. 执行本地事务（DB commit）→ 3. 根据本地事务结果 Commit/Rollback 消息 → 若第 3 步网络超时未收到结果，Broker **定时回查（事务反查）** 生产者本地事务表确认结果 | 无需自建本地消息表轮询，由 MQ Broker 驱动事务状态确认，低耦合 | 依赖特定 MQ 能力（RocketMQ）；消费者端依然必须幂等 | 订单状态流转通知、积分与库存异步同步 |
| **Seata AT 模式** | 第一阶段：拦截 JDBC 自动记录业务 SQL 前镜像（before image）到 undo_log 表并本地提交释放行锁；向 TC 注册分支事务 → 二阶段：全局成功异步删除 undo_log；全局失败根据 undo_log 生成反向 SQL 回滚（补偿前需校验后镜像防止期间有人改了同一行脏数据覆盖，并基于全局锁防脏写） | 对业务零侵入（只需加 @GlobalTransactional 注解和建 undo_log 表）、SQL 自动解析 | 需要代理 DataSource，复杂 SQL 支持有限（存储过程、特殊函数），高并发热点行全局锁有争用开销，只适合关系型数据库 | 微服务改造型项目、多个 MySQL 数据库之间的中等并发事务 |

TCC 三大异常（面试必答，最能拉开档次）：
1. **空回滚**：Try 请求因网络拥塞未到达服务 B，但后续 Cancel 请求先到了服务 B——Cancel 不能报错，应当直接返回成功（并在回滚日志记录已回滚，防止随后迟到的 Try 再执行）。解法：记录 xid + branchId 的事务状态表，Cancel 发现无 Try 记录时插入「已回滚状态记录」并返回成功。
2. **悬挂（Suspension）**：Try 超时后触发了 Cancel，但迟到的 Try 请求随后又到达服务 B 被执行，冻结了资源却永远没人来 Confirm/Cancel 释放（资源悬挂泄漏）！解法：执行 Try 前先查状态表是否已有该分支的 Cancel 记录，有则拒绝执行 Try（或用状态表唯一键 + 并发控制保证 Cancel 优先）。
3. **幂等**：Confirm / Cancel 因网络超时重试多次，必须保证重复执行效果一致（状态表记录当前分支状态，已是 CONFIRMED/ROLLBACKED 直接返回成功）。

### 原理剖析
为什么 Seata AT 还要设计「后镜像（after image）校验」？想象事务 A 修改余额从 100 到 80（before=100, after=80），第一阶段本地提交后其他事务 B 又把余额从 80 改成 90 并提交；此时全局事务 A 回滚若直接按 before image 把余额写回 100，就会把事务 B 刚改的 90 覆盖成脏数据（脏写覆盖）。AT 回滚时会查出当前数据库值与 after image（80）比较：不一致说明有非 Seata 管理的本地事务修改了这行，无法自动安全补偿，需要转人工介入告警。而全局锁（TC 管理写隔离）能防止 Seata 管理的其他全局事务在 A 提交前修改同一行，但管不到不走 Seata 的本地修改，所以业务上要求所有改这张表的写路径都纳入 Seata 管控。

### 代码示例
\`\`\`java
// TCC 资源状态表防「空回滚」和「悬挂」核心伪代码（事务分支记录表 uk(global_tx_id, branch_id)）
@Transactional
public void cancel(long globalTxId, long branchId, String accountId, BigDecimal amount) {
    // 1. 尝试插入 CANCEL 状态记录，唯一键冲突说明 Try 已处理过
    try {
        branchLogMapper.insert(globalTxId, branchId, "CANCEL");
    } catch (DuplicateKeyException e) {
        String status = branchLogMapper.selectStatus(globalTxId, branchId);
        if ("CANCEL".equals(status)) return; // 重复回滚直接幂等返回
        // 如果 Try 已经插入 TRY 记录，正常执行解冻
    }

    String existingStatus = branchLogMapper.selectStatus(globalTxId, branchId);
    if (existingStatus == null) {
        // 记录不存在（说明 Try 尚未到达或不会再到）：刚插入的 CANCEL 记录拦截后续迟到 Try！
        return; // 空回滚成功，不更新账户
    }
    // Try 存在且刚转为 CANCEL，执行解冻：解冻后 update branch status = CANCELED
    accountMapper.unfreeze(accountId, amount);
    branchLogMapper.updateStatus(globalTxId, branchId, "CANCELED");
}

@Transactional
public void tryFreeze(long globalTxId, long branchId, String accountId, BigDecimal amount) {
    // 插入 TRY 状态记录；若唯一键冲突且状态是 CANCELED/CANCELLING，说明回滚先到，拒绝 Try 执行防悬挂！
    branchLogMapper.insert(globalTxId, branchId, "TRY");
    accountMapper.freeze(accountId, amount);
}
\`\`\`

### 常见追问
「本地消息表和 RocketMQ 事务消息哪个更好？」——本地消息表不绑定特定 MQ、跨 RabbitMQ/Kafka 通用且数据可查表对账，业务解耦通过抽公共模块降低耦合；RocketMQ 事务消息少维护一张表和轮询任务，吞吐更好，选型看团队基础设施栈。`,
        relatedPointIds: ['distributed-transaction-intro', 'mq-reliability-idempotent', 'spring-transaction'],
        relatedDocs: [
          { text: '阅读：分布式事务基础方案', link: '/java/middleware#distributed-tx' },
          { text: '阅读：事务管理、传播级别与失效场景', link: '/java/spring-data#transaction' }
        ]
      },
      {
        id: 'dist-scene-plus-03',
        question: '分布式 ID 生成方案怎么选？为什么数据库主键推荐用雪花 ID 而不是 UUID？雪花时钟回拨怎么解决？',
        tags: ['分布式ID', '雪花算法', 'UUID', '时钟回拨'],
        difficulty: '高频',
        answer: `### 参考答案
常见方案横向对比：
1. **UUID（random 36 位）**：优点本地生成无网络开销、去中心化、跨库不冲突；缺点：① 字符串太长无序（36 字符占空间大），作为 InnoDB 聚簇索引主键时 B+ 树节点每页（16KB）能存的主键数少、非叶子节点扇出低树变高；② **完全随机无序导致页分裂与随机 I/O**：插入随机主键位置落在叶子页中间，写满后触发页分裂（page split）产生大量磁盘碎片，范围查询顺序插入性变差， Buffer Pool 缓存命中率下降；③ 包含 MAC 地址老版本（UUID v1）有隐私泄露风险。若一定要无序 ID，可用 UUID 转二进制（BINARY(16)）存储省一半空间。
2. **数据库自增主键 / 步长自增**：单库自增简单有序，但多库主键冲突；分库分表可用设置步长（库 A 起始 1 步长 2，库 B 起始 2 步长 2），缺点是扩容加库时重新调整步长与迁移极痛苦。
3. **号段模式（Leaf-segment）**：中心化发号表维护 \`biz_tag -> max_id, step\`，每个服务节点一次性向 DB 批量申请一个号段（如 1～1000）缓存在本地内存里发号，用完再批量申请下一段（如 1001～2000）：
   - 性能极高（内存自增发号，QPS 数万起步），ID 趋势递增（比 UUID 友好得多，不是严格全局递增但完全够 B+ 树顺序追加）；
   - DB 压力低，服务实例宕机最多丢失当前内存里没用完的那段号（ID 空洞可接受，主键只要求唯一不要求连续）；
   - 可双 buffer（双号段缓存：当前号段消费到 10% 时异步预取下一段）消除切换瞬间同步查库毛刺。
4. **Snowflake 雪花算法（64 bit Long）**：最高位 1 bit 固定 0（保证正数），**41 bit 时间戳**（毫秒级，可用约 69.7 年，从自定义起始纪元开始算）+ **10 bit 工作机器 ID**（可拆 5 bit 数据中心 ID + 5 bit 机器 ID，支持 1024 节点）+ **12 bit 序列号**（同一毫秒内同一机器可发 4096 个号，单机理论峰值 409.6 万 ID/s）。

雪花算法优点：纯本地内存生成无中心依赖、Long 类型 8 字节紧凑、趋势递增（同一台机器严格递增，跨机器按时间毫秒递增）、自带时间戳解析可推出生成时间。
缺点：强依赖机器时钟同步（NTP）。

时钟回拨（Clock Move Backwards）问题：若服务器发生 NTP 校时回拨、人工改系统时间、虚拟机迁移时钟回跳，当前系统时间回到了上一秒甚至上一小时，而序列号又轮完了 → **生成重复的 ID**（同一 machineId 下同一毫秒时间戳和序列号组合相同）。解决方案分级：
1. 小回拨（如 < 5ms）：让当前线程短暂 sleep 等到时钟追上 lastTimestamp 再生成。
2. 大回拨：不阻塞等待（等几十秒服务会雪崩），抛出明确异常由上层换节点重试，或者切换**备用工作机 ID（扩展机器位/启动兜底）**并报警；更彻底的做法像美团 Leaf-snowflake 启动时通过 ZooKeeper 持久化节点序号并检测机器启动时间与上次相比是否异常回拨，运行时检测到回拨拒绝服务或走 etcd 动态分配新的 workerId。
3. 工程兜底：IDC/云服务器开启 chrony/NTP 平滑校时（slewing 加速微调时间流逝速率而不是直接 step 跳变时间），数据库主键加唯一索引兜底。

### 原理剖析
为什么 InnoDB 喜欢自增/趋势递增主键？因为 InnoDB 默认是聚簇索引（数据行物理存放在主键 B+ 树的叶子节点上）。自增主键每次插入都是往「最右侧的叶子页」追加写（Sequential Insert），页满了往后分裂追加新页，每个数据页都装满 15/16 利用率极高；而随机 UUID 插到已存在的随机中间页，页满时把一页拆成两半，页之间产生大量空隙（页填充率降到 50%～60%）且磁盘文件物理页不连续，范围扫描被迫随机读页。此外 32 位/64 位整型比较比 36 字节字符串 memcmp 快得多，CPU 比较指令一次搞定。

### 代码示例
\`\`\`java
public class SnowflakeIdGenerator {
    private final long epoch = 1704067200000L; // 自定义起始时间 2024-01-01
    private final long workerId;
    private final long datacenterId;
    private long sequence = 0L;
    private long lastTimestamp = -1L;

    // 位运算布局：1 + 41 + 5 + 5 + 12 = 64
    private static final long WORKER_ID_BITS = 5L;
    private static final long DATACENTER_ID_BITS = 5L;
    private static final long SEQUENCE_BITS = 12L;
    private static final long MAX_SEQUENCE = ~(-1L << SEQUENCE_BITS); // 4095

    public SnowflakeIdGenerator(long workerId, long datacenterId) {
        if (workerId > 31 || datacenterId > 31) throw new IllegalArgumentException("ID out of range");
        this.workerId = workerId;
        this.datacenterId = datacenterId;
    }

    public synchronized long nextId() {
        long timestamp = System.currentTimeMillis();
        if (timestamp < lastTimestamp) {
            long offset = lastTimestamp - timestamp;
            if (offset <= 5) {
                // 微小回拨：短暂等待时钟追平
                try { Thread.sleep(offset << 1); } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
                timestamp = System.currentTimeMillis();
                if (timestamp < lastTimestamp) throw new IllegalStateException("Clock moved backwards beyond tolerance");
            } else {
                throw new IllegalStateException("Clock moved backwards. Refusing to generate id for " + offset + "ms");
            }
        }
        if (timestamp == lastTimestamp) {
            sequence = (sequence + 1) & MAX_SEQUENCE;
            if (sequence == 0) {
                // 当前毫秒序列耗尽，自旋等到下一毫秒
                while ((timestamp = System.currentTimeMillis()) <= lastTimestamp) { /* spin */ }
            }
        } else {
            sequence = 0L;
        }
        lastTimestamp = timestamp;
        return ((timestamp - epoch) << 22)
                | (datacenterId << 17)
                | (workerId << 12)
                | sequence;
    }
}
\`\`\`

### 常见追问
「雪花 ID 直接作为 JSON 返回给前端为什么会丢精度？」——JS Number 是 IEEE-754 双精度浮点数，最大安全整数 Number.MAX_SAFE_INTEGER = 2^53 - 1（16 位十进制），而 64 位雪花 ID 是 18～19 位十进制（超过 2^53），前端 \`JSON.parse\` 会把末尾几位精度抹成 0！所以**后端必须把 Long 型雪花 ID 序列化成 String 字符串返回给前端**（Jackson 加 \`@JsonSerialize(using = ToStringSerializer.class)\` 或全局配置 Long → String）。这是前后端联调最常见的坑。`,
        relatedPointIds: ['dist-lock-id-consistency', 'mysql-index-btree'],
        relatedDocs: [
          { text: '阅读：分布式理论：CAP 与 BASE', link: '/java/middleware#distributed-theory' },
          { text: '阅读：MySQL 索引与 B+ 树', link: '/java/spring-data#mysql-index' }
        ]
      },
      {
        id: 'dist-scene-plus-04',
        question: '普通哈希取模在节点增减时有什么问题？一致性哈希环原理是什么，为什么还需要虚拟节点？',
        tags: ['一致性哈希', '哈希环', '虚拟节点', '负载均衡'],
        difficulty: '高频',
        answer: `### 参考答案
- 普通哈希取模 \`server = hash(key) % N\`：当服务器数量 N 从 3 增加到 4（扩一台缓存节点）时，几乎所有 key 的 \`% N\` 余数都变了，命中率瞬间暴跌——理论估算原来分布在 3 台上的 key 扩到 4 台后只有约 1/4 还在原节点，**约 75% 的 key 映射到了新节点导致缓存集体失效（缓存雪崩）**！减一台机器时（N=3 变 2）更是约 2/3 的 key 失效。
- 一致性哈希（Consistent Hashing）哈希环原理：
  - 把整个哈希值空间组织成一个首尾相连的环（例如 0 ～ 2^32 - 1）。
  - 将每台物理服务器节点的哈希值（如 \`hash(node_ip)\`）映射到环上的一个位置。
  - 每个 key 通过 \`hash(key)\` 映射到环上一个位置，然后**顺时针（Clockwise）找到遇到的第一个服务器节点**存储或读取数据。
  - 增删节点影响极小：新增一台节点 D 插入到 A 和 B 之间，**只有原本属于 A 顺时针区间、现在落在 D 之前的那段 key 会迁移到 D**，其余节点上的 key 完全不动！减少节点 B 故障时，只有 B 负责的那段区间迁移给下一个节点，其余不受影响。
- 为什么还需要虚拟节点（Virtual Nodes）：
  1. **节点太少时哈希倾斜（负载不均）**：环上只有 3～4 台物理节点时，随机哈希的位置很难均匀分布，某台节点可能分到环上 50% 甚至 70% 的弧段，压力爆炸。
  2. **机器性能异构**：新换的大内存高配机器希望承担更多请求，小机器承担少些，物理 1 节点对应 1 个哈希点无法调配权重。
  - 解法：给每台物理机生成大量「虚拟节点」（例如 nodeA#0～nodeA#159 共 160 个虚拟节点，按 IP#序号哈希撒到环上），物理机 C 对应环上均匀散布的 160 个点。虚拟节点越多，统计规律使各物理机负责的总弧段越接近平均（或权重比例）；节点挂掉时它的负载也被均匀打散分给其他多台机器，而不是集中砸给顺时针的下一个邻居。

### 原理剖析
一致性哈希在分布式系统中有三类经典用途：① 分布式缓存（Memcached 客户端分片，Redis 客户端分片/Jedis Sharded 同样思路，省去中心化路由表）；② 负载均衡（一致性哈希负载均衡，让同一用户会话 IP 固定路由到同一后端实例，兼顾粘性会话与节点增减平滑迁移）；③ 分布式数据库数据分片（Cassandra、DynamoDB 的数据分区环、Riak）。但要注意它有个弱点：如果未结合代理/网关做路由元数据管理，客户端需各自维护一份相同的哈希环视图，网络波动下不同客户端哈希环视图不一致会短暂路由错节点（Dubbo/Redis Cluster 后来改用「预分片哈希槽 Slot + 元数据路由表」解决精确控制与强一致性迁移问题）。

### 代码示例
\`\`\`java
import java.util.*;

// 最小可运行一致性哈希实现（TreeMap 尾键定位 O(log n) 顺时针查找）
public class ConsistentHashRing<T> {
    private final TreeMap<Integer, T> ring = new TreeMap<>();
    private final int virtualNodes; // 每个物理节点的虚拟节点数量

    public ConsistentHashRing(int virtualNodes) {
        this.virtualNodes = virtualNodes;
    }

    public synchronized void addNode(T node) {
        for (int i = 0; i < virtualNodes; i++) {
            ring.put(hash(node.toString() + "#vn" + i), node);
        }
    }

    public synchronized void removeNode(T node) {
        for (int i = 0; i < virtualNodes; i++) {
            ring.remove(hash(node.toString() + "#vn" + i));
        }
    }

    public T getNode(String key) {
        if (ring.isEmpty()) throw new IllegalStateException("No nodes in hash ring");
        int hash = hash(key);
        // tailMap 找到大于等于该哈希的第一个点；没有则绕回环首（headMap 第一个）
        Map.Entry<Integer, T> entry = ring.ceilingEntry(hash);
        return entry != null ? entry.getValue() : ring.firstEntry().getValue();
    }

    private int hash(String s) {
        // 使用稳定非 Java String.hashCode 的散列函数（如 MD5 前 4 字节或 MurmurHash3）
        return (s.hashCode() & 0x7fffffff); // 示例简化，生产建议换 MurmurHash
    }
}
\`\`\`

### 常见追问
「为什么生产示例里不直接用 Java 的 String.hashCode() 做哈希环散列？」——String.hashCode() 分布规律对某些字符串偏弱（如相差特定倍数的字符串哈希线性分布），容易出现大量哈希点碰撞挤在一起，导致虚拟节点反而分布极不均匀，生产用 MurmurHash / MD5 / CRC32 配合多趟 hash。`,
        relatedPointIds: ['dist-sharding', 'redis-cache-problems', 'dist-cap-base'],
        relatedDocs: [
          { text: '阅读：分布式理论：CAP 与 BASE', link: '/java/middleware#distributed-theory' },
          { text: '阅读：分库分表与读写分离概念', link: '/java/middleware#sharding' }
        ]
      },
      {
        id: 'dist-scene-plus-05',
        question: '固定窗口、滑动窗口、漏桶和令牌桶四种限流算法的区别是什么？网关层选哪种？',
        tags: ['限流算法', '漏桶', '令牌桶', '滑动窗口'],
        difficulty: '基础',
        answer: `### 参考答案
| 算法 | 核心机制 | 临界突刺 / 突发特性 | 特点与适用场景 |
| --- | --- | --- | --- |
| **固定窗口计数器**（Fixed Window） | 把每分钟划分成固定窗口（如 12:00:00～12:00:59），请求进来计数 +1，达到阈值直接拒绝，过窗口清零 | **有严重临界突刺**：设每分钟限 100 次，恶意请求在 12:00:59 发 100 次，紧接着 12:01:00 又发 100 次——在 1 秒间隔内实际打了 200 次请求（2 倍阈值），下游直接被打挂 | 实现最简单（Redis INCR + EXPIRE），精度要求低的防刷场景 |
| **滑动窗口日志**（Sliding Window Log） | 记录每次请求的时间戳，每次判断时清理窗口起点（如 60 秒前）之前的时间戳，统计窗口内剩余个数 | **无临界突刺**，精确限制任意 60s 内不超过阈值 | 精度最高，但每个请求都要存时间戳（ZSet 存 score=当前毫秒），高并发海量 IP 下内存开销大（O(请求数)）；进阶用滑动窗口分桶计数（分小格近似）降低内存 |
| **漏桶算法**（Leaky Bucket） | 请求像水一样进入漏桶（队列），桶满则溢出拒绝；桶底按**固定恒定速率**出水处理请求（如每秒固定放行 100 个） | **严格限制出水速率，不允许任何突发流量**——哪怕平时空闲攒了 10 秒没请求，下一秒来 500 个请求也只能按固定速率慢慢漏（200 个也会被排队拖慢或丢弃） | 保护对速率极度敏感的后端系统（如老数据库写入、第三方严格限速接口），典型代表 Nginx limit_req_zone 默认就是漏桶限速（可配合 burst 队列长度参数） |
| **令牌桶算法**（Token Bucket） | 系统以固定速率 r 往桶里发放令牌，桶容量上限为 b；请求来了先从桶里拿走 1 个令牌才能放行，桶里没令牌就拒绝或等待 | **允许突发流量**：系统空闲时桶里可以攒满 b 个令牌，瞬时来 b 个请求能一次性全部拿走令牌通过（短时吞吐最高 2b/r 内可控），之后退回平均速率 r | **Web API 业务限流最主流的选择**，兼顾了「长期平均速率保护」和「短时突发正常流量友好」；Guava RateLimiter、Resilience4j RateLimiter 均基于此思想 |

网关层选型建议：
- 按用户/API 做业务 QPS 配额（如普通用户每秒最多调 50 次接口，允许页面加载瞬间并发拉 20 个接口）→ 优先**令牌桶**。
- 对接第三方外部开放接口、老 ERP 同步系统，对方明确要求「必须匀速每秒调用不超过 10 次，突发零容忍」 → 优先**漏桶**（或带预热平滑模式 RateLimiter）。
- 防爬防刷基础风控（每分钟同 IP 最多 60 次请求） → 滑动窗口计数器即可，不必上太复杂的令牌桶。

### 原理剖析
漏桶和令牌桶「长得像但输出形态完全相反」：漏桶限制的是「出水的速度」，水满桶溢拒绝；令牌桶限制的是「拿令牌的速率」，桶里攒的是令牌不是请求，桶满了多余的是**令牌溢出丢弃而不是请求被拦**——因为攒满令牌的目的是留给未来突发用。所以令牌桶在请求到达时判断的是「桶里有没有令牌」，拿完立刻走；漏桶判断的是「桶里还有没有位置装下这个请求排队」，装下之后排队等固定速率放行，因此漏桶天然给请求引入了排队延迟（排队时间就是突发流量除以固定速率）。

### 代码示例
\`\`\`java
// 简单的纯内存滑动窗口（分 10 个小桶做近似滑动窗口计数，降低 Redis 内存占用）
public class SlidingWindowLimiter {
    private static final int BUCKETS = 10;
    private final long windowMillis = 60_000L;
    private final long maxRequests = 100L;
    private final AtomicLongArray counters = new AtomicLongArray(BUCKETS);
    private final AtomicLongArray timestamps = new AtomicLongArray(BUCKETS);

    public boolean tryAcquire() {
        long now = System.currentTimeMillis();
        long currentBucket = (now / (windowMillis / BUCKETS)) % BUCKETS;
        long bucketStart = now / (windowMillis / BUCKETS);

        synchronized (this) {
            if (timestamps.get((int) currentBucket) != bucketStart) {
                // 重置属于当前新时间片的桶计数
                timestamps.set((int) currentBucket, bucketStart);
                counters.set((int) currentBucket, 0);
            }
            long total = 0;
            for (int i = 0; i < BUCKETS; i++) {
                // 统计最近 windowMillis 内的有效小桶计数
                if (bucketStart - timestamps.get(i) < BUCKETS) total += counters.get(i);
            }
            if (total >= maxRequests) return false;
            counters.incrementAndGet((int) currentBucket);
            return true;
        }
    }
}
\`\`\`
\`\`\`yaml
# Spring Cloud Gateway 内置 RequestRateLimiter（基于 Redis 令牌桶）配置示例
spring:
  cloud:
    gateway:
      routes:
        - id: order_service
          uri: lb://order-service
          predicates:
            - Path=/api/order/**
          filters:
            - name: RequestRateLimiter
              args:
                key-resolver: '#{@ipKeyResolver}' # 引用 SpEL Bean 解析限流维度（IP/用户ID）
                redis-rate-limiter.replenishRate: 20  # 每秒补充令牌数（平均速率）
                redis-rate-limiter.burstCapacity: 60  # 令牌桶最大容量（允许突发次数）
\`\`\`

### 常见追问
「Redis 限流本身的性能瓶颈和可用性怎么保障？」——所有请求同步去 Redis 做一次 Lua 加锁评估，如果 Redis 抖动超时会导致接口 RT 变长甚至限流拖垮业务。解法：本地内存限流 + 异步批量扣减 Redis 配额（如 Sentinel 集群流控或分段配额预取），并给 Redis 限流设置降级策略（Redis 超时是 fail-open 放行还是 fail-close 拒绝？普通查询业务 fail-open 保可用，防刷抢券核心写接口 fail-close 防超卖）。`,
        relatedPointIds: ['perf-rate-limit-circuit', 'redis-distributed-lock'],
        relatedDocs: [
          { text: '阅读：限流、熔断、降级与隔离', link: '/java/middleware#resilience' },
          { text: '阅读：Redis 分布式锁与限流', link: '/java/spring-data#redis-lock' }
        ]
      },
      {
        id: 'dist-scene-plus-06',
        question: '超时、重试、熔断、降级和隔离分别解决什么问题？为什么说「盲目重试」会引发重试风暴？',
        tags: ['超时', '重试', '熔断降级', '隔离', '稳定性'],
        difficulty: '高频',
        answer: `### 参考答案
这五个概念是微服务**高可用（Resilience）**五件套，分别管不同的防线：
1. **超时（Timeout）**：给任何外部调用（HTTP/RPC/Redis/DB）设最大等待时间。默认不设超时是线上第一大杀手——下游一个慢查询卡 30 秒，上游调用方线程全部阻塞在 read 上，Tomcat 200 个线程 10 秒内被占光，上游直接瘫痪（**故障传导**）。超时还要设**连接超时（connectTimeout，如 200ms～1s）和读超时（readTimeout/socketTimeout，如 1～3s）**，并遵循「调用链逐级递减」原则（网关超时 5s > 服务 A 调服务 B 3s > 服务 B 调 DB/下游 1.5s），外层超时先触发时内层也赶紧终止释放连接（Context 超时传递）。
2. **重试（Retry）**：应对偶发网络抖动（丢包、瞬时超时）。规则：**只对幂等读操作自动重试**，写操作（扣款、下单）非幂等时重试可能造成重复扣款！重试必须带**指数退避（Exponential Backoff）+ 随机抖动（Jitter）**（第 1 次失败等 100ms×随机因子、第 2 次等 200ms×随机因子、第 3 次等 400ms×随机因子，最大重试 2～3 次封顶），重试次数翻倍增长防止并发重试瞬间叠加。并且**只在链路的某一层做重试，严禁上下游层层重试叠加**：网关重试 3 次 × A 重试 3 次 × B 重试 3 次，下游收到请求数放大 3×3×3 = **27 倍（重试放大 / Retry Amplification）**，本来只是轻微变慢（响应 2s），27 倍重试流量瞬间把下游彻底打挂（**重试风暴 / Retry Storm**）。
3. **熔断（Circuit Breaker）**：下游持续故障（错误率/慢调用比例超过阈值，如 10 秒内 100 次请求错误率 > 50%），熔断器像电路保险丝一样**跳闸（Open 打开状态）**，后续请求直接快速失败（Fail Fast，几毫秒返回错误，不再真调用下游浪费时间与线程）。经过一段冷却期（如 30s）进入 **Half-Open（半开状态）**，放少量试探请求进去（如 3～5 个）：试探成功则闭合（Closed 恢复正常），仍失败则重新打开继续冷却。代表组件：Sentinel、Resilience4j。
4. **降级（Fallback / Degradation）**：熔断触发、超时或系统负载过高时，给用户提供**兜底替代方案**而不是白屏报错：如商品详情页推荐模块超时，降级返回缓存里的兜底商品列表或干脆隐藏推荐位（保主流程下单）；读接口先读缓存降级返回旧数据并提示「数据可能非最新」；非核心业务在流量洪峰时主动关闭。降级分「自动降级（熔断触发）」和「人工预案开关降级（运维在大促时手动关掉非核心功能）」。
5. **隔离（Bulkhead 舱壁隔离）**：像轮船的隔水舱一样把资源隔开，防止一处进水全船沉没：
   - **线程池隔离**：给不同的下游服务分配独立的线程池（例如订单服务调支付分 20 个线程池、调物流分 20 个线程池），物流接口卡死最多把物流那 20 个线程占满，绝不会占用支付线程（隔离了爆炸半径）。缺点是额外线程上下文切换开销。
   - **信号量隔离**：不用额外线程，只限制并发调用某下游的最大许可数（Semaphore 计数），满了直接拒绝降级。轻量开销小，适合高并发低延迟链路。
   - **部署/连接池隔离**：核心服务与边缘服务分开部署，数据库连接池按业务重要性分池。

### 原理剖析
把这五者串起来的一次标准服务调用决策流是：请求进来 → 看熔断器是否 Open（Open 直接走降级 Fallback）→ 申请信号量/隔离资源（拿不到直接降级）→ 发起带超时限制的下游调用 → 若瞬时网络超时且幂等且重试预算未超，按退避策略重试 1～2 次 → 将最终结果（成功/失败/耗时）上报给熔断器滑动窗口统计 → 触发阈值更新熔断器状态。注意现代微服务最佳实践「**重试只在外层边界或专门重试层做一次，且受到重试预算 Retry Budget 约束**」（例如允许重试量不超过正常请求量的 10%，超出预算不再重试）。

### 代码示例
\`\`\`java
// Resilience4j 组合熔断 + 超时 + 舱壁隔离（代码配置式示例）
io.github.resilience4j.circuitbreaker.CircuitBreakerConfig cbConfig =
    CircuitBreakerConfig.custom()
        .slidingWindowType(SlidingWindowType.COUNT_BASED)
        .slidingWindowSize(50) // 统计最近 50 次调用
        .minimumNumberOfCalls(20)
        .failureRateThreshold(50) // 失败率超 50% 熔断
        .waitDurationInOpenState(Duration.ofSeconds(30)) // 熔断 30 秒进半开
        .permittedNumberOfCallsInHalfOpenState(5)
        .build();

TimeLimiterConfig tlConfig = TimeLimiterConfig.custom()
    .timeoutDuration(Duration.ofMillis(800)) // 单次调用 800ms 超时
    .build();

CircuitBreaker cb = CircuitBreaker.of("payment-service", cbConfig);
TimeLimiter tl = TimeLimiter.of("payment-service", tlConfig);

// 包装调用并指定降级兜底函数
Supplier<String> decorated = Decorators.ofSupplier(() -> paymentClient.pay(orderId))
    .withCircuitBreaker(cb)
    .withTimeLimiter(tl, executorService)
    .withFallback(Arrays.asList(CallNotPermittedException.class, TimeoutException.class),
        ex -> "降级返回：支付处理中，请稍后查询结果")
    .decorate();

String result = decorated.get();
\`\`\`

### 常见追问
「熔断器 Open 后拒绝了请求，这算调用失败导致熔断器永远关不上吗？」——熔断器状态统计只统计**实际发往下游的执行结果**（Open 期间直接抛 CallNotPermittedException 走降级的不计入下游失败样本），冷却结束自动转 Half-Open 放试探流量，试探成功就恢复闭合。`,
        relatedPointIds: ['perf-rate-limit-circuit', 'perf-high-concurrency', 'springmvc-rest'],
        relatedDocs: [
          { text: '阅读：限流、熔断、降级与隔离', link: '/java/middleware#resilience' },
          { text: '阅读：高并发核心手段：缓存、异步、削峰', link: '/java/middleware#high-concurrency' }
        ]
      },
      {
        id: 'dist-scene-plus-07',
        question: '分库分表什么时候该做、怎么做？分片键怎么选？跨分片深分页和非分片键查询怎么解决？',
        tags: ['分库分表', '分片键', '跨分片分页', '读写分离'],
        difficulty: '进阶',
        answer: `### 参考答案
- 先做前提判断：**能用单机 + 读写分离 + 索引优化解决的，绝不轻易分库分表**。分库分表会带来跨分片 join 困难、分布式事务复杂、全局唯一 ID 管理、扩容迁移麻烦等巨大运维成本。
- 触发分库分表的常见参考信号：
  - 单表数据量达到千万～亿级（经验值：MySQL 普通配置下 InnoDB 单表 **2000w 行左右** B+ 树高度从 3 层变 4 层只是经典参考阈值之一，现代 NVMe SSD + 合理索引几千万单表也能跑得不错，主要看**写入瓶颈、DDL 变更耗时（大表加索引锁表数小时）和单表体积是否超过单机 SSD 舒适容量**，而不是死背 2000w 数字）。
  - 写入 TPS 达到单机物理瓶颈，磁盘 IO 打满、连接数打满。
- 垂直拆分 vs 水平拆分：
  - **垂直分库**：按业务域拆库（用户库、订单库、商品库分开部署到不同 MySQL 实例）——微服务架构下天然按业务垂直拆库。
  - **垂直分表**：按字段访问频率与大小拆（商品表拆成商品基础表 + 商品详情扩展表存大 text 富文本描述，避免大字段挤爆缓冲池降低查询 IO 效率，常用列与热数据集中在一个小表里缓存命中率更高）。
  - **水平分表（或分库）**：按数据行切分，同一结构的表数据按规则散到多张表（如 order_0 ～ order_31），解决单表行数过大和单表写入热点。
- **分片键（Sharding Key）怎么选**（最核心决策）：
  1. 优先选**查询最高频、携带率最高**的维度字段（如订单表：90% 查询都按 user_id 查「我的订单」，则选 user_id 作分片键）。
  2. 数据分布要**均匀**（避免按性别分片只有 2 个分片且男女比 9:1，或按省份分片广东订单占全国 40% 出现单分片热点）。
  3. 常用取模路由（\`hash(user_id) % 64\` 预先分 64 张表，扩容少时好处理）或按时间范围分片（适合天然按时间冷热分离的日志/账单表，但写入全集中在当月最新分片有写热点）。可采用 **一致性哈希或预分片** 减少扩容数据迁移量。
- 非分片键查询怎么办（比如运营后台按 order_id、按手机号查订单）？三种方案：
  1. **映射路由表**：建立额外映射表 \`order_id -> user_id (或分片号)\`，先查映射表拿到分片键再路由（维护额外索引成本，适合 order_id 查这种低频管理查询）。
  2. **基因法（Genetic Hash）**：生成分布式 ID 时把分片键哈希结果的低位「基因」拼进 order_id 里（例如雪花 ID 低 5 位存 user_id 哈希值），那么按 order_id 查时直接从 order_id 里提取低 5 位基因直接算出落在哪张分片表——无需额外查询，非常巧妙！
  3. **异构索引 / ES 宽表检索**：Binlog 同步订单数据到 Elasticsearch（或其他查询库），管理后台复杂多条件查询直接查 ES 拿到分页的订单 ID 列表，再回查主表/缓存补齐详情（CQRS 读写分离思想，生产最常用）。
- **跨分片深分页（limit 1000000, 20）灾难**：普通分页 SQL \`SELECT * FROM t_order LIMIT 1000000, 20\` 下发到每个分片后，分片数据库无法只查自己的前 20 条就跳过——因为**不知道全局排在第 100 万到 100 万零 20 位的数据在每个分片内是什么位置**，MySQL 中间件（ShardingSphere/MyCat）只能**让 16 个分片各自查出前 1000020 条数据（共 1600 万行！）全部拉回内存重新排序取第 1000000～1000020 行**，直接 OOM 雪崩。解决方案：
  - **业务限制翻页深度**（C 端电商/外卖只开放前 10 页「只能点下一页最多翻 50 页」，深分页需求全部引导去 ES/数仓查）。
  - **游标分页（Cursor Pagination / 基于上次最后一条位置翻页）**：\`WHERE user_id=? AND id < last_seen_id ORDER BY id DESC LIMIT 20\`——利用索引直接定位起点，不需要 skip 前 N 条，时间复杂度 O(log n) 稳定不变，跨分片只需各分片取前 20 条合并取前 20 即可（数据精度准确，但不能跳页直接跳到第 500 页）。
  - **异步二次查询（Stream/延迟关联）**：如果确实要做后台跳页查询，先在各分片只查主键 ID（覆盖索引不占大字段，内存开销小）\`SELECT id FROM t WHERE ... LIMIT offset, size\` 归并出全局 20 个 ID，再用 \`WHERE id IN (...)\` 精确查这 20 行的完整数据回表——**避免了传输 1600 万行完整宽表记录**，代价是从 1600 万完整宽记录变成 1600 万个窄主键 ID 的内存排序。

### 原理剖析
为什么分库分表中间件不能自动知道跨分片的排序位置？因为分片键路由决定了「数据按 user_id 哈希散落」，而排序往往按 create_time 排序——某个时间点的订单在各分片中的分布比例未知（可能用户 A 在第 0 片一小时买了 1000 单，其他片只有 10 单），除非在全局维护一个跨分片的归并排序索引（如分布式 ES 的全局 DocValues 排序结构），否则只能靠拉取局部数据归并。这也是「为什么 OLTP 事务库和 OLAP/复杂搜索库分离（TiDB/ES 或列存 ClickHouse）」的根本原因：分片 MySQL 适合已知分片键的点查与小范围分页，不适合全局任意维度排序跳页。

### 代码示例
\`\`\`sql
-- 1. 游标分页（无深分页性能衰减，注意 (user_id, create_time, id) 联合索引）
SELECT id, order_no, amount, create_time
FROM t_order_12
WHERE user_id = 10001
  AND create_time < #{lastCreateTime}  -- 首次查询可不传此条件
ORDER BY create_time DESC, id DESC
LIMIT 20;

-- 2. 二次查询优化跨分片深分页的中间件原理等价手写（先轻量查主键，再回表查整行）
SELECT id FROM t_order_12
WHERE user_id = 10001 AND create_time >= '2026-01-01'
ORDER BY create_time DESC LIMIT 100000, 20;
-- 拿到这 20 个 id 后：
SELECT * FROM t_order_12 WHERE id IN (?, ?, ...);
\`\`\`
\`\`\`java
// 基因法思路：order_id 内嵌用户分片路由位（简化示意）
public static long buildOrderId(long userId, long snowflakeSeq) {
    // 低 5 位存用户分片号（0～31 分片），高 59 位放时间戳+序列
    long shardGene = Math.floorMod(userId, 32L);
    return (snowflakeSeq << 5) | shardGene;
}
public static int getShardByOrderId(long orderId) {
    return (int) (orderId & 31); // 无需查表，从 order_id 直接还原分片下标！
}
\`\`\`

### 常见追问
「分表数量选 100 张好还是 64 / 32 张好？」——工程上偏爱 **2 的幂（32、64、128）**，方便未来扩容一倍（32→64）时利用哈希低位一致性只迁移一半数据，且位运算或简单取模更均匀，不要选 100 这种扩容只能翻倍到 200 数据迁移难算的数字。`,
        relatedPointIds: ['dist-sharding', 'mysql-index-btree', 'sql-explain-optimize', 'dist-lock-id-consistency'],
        relatedDocs: [
          { text: '阅读：分库分表与读写分离概念', link: '/java/middleware#sharding' },
          { text: '阅读：SQL 编写与 EXPLAIN 优化', link: '/java/spring-data#sql-optimize' }
        ]
      },
      {
        id: 'dist-scene-plus-08',
        question: '设计一个秒杀/抢购系统：如何防超卖、防刷、削峰，库存扣减放在哪一层？',
        tags: ['秒杀设计', '防超卖', 'Redis Lua', 'MQ削峰'],
        difficulty: '进阶',
        answer: `### 参考答案
秒杀的核心矛盾是「**瞬时超高并发读与写（如百万 QPS 抢 1000 件库存） vs 数据库每秒几千次行级写上限**」。设计方案按请求链路从外到内层层过滤（漏斗模型）：
1. **前端与 CDN 层**（拦截 80% 无效流量）：
   - 秒杀开始前商品详情页静态化并推 CDN，按钮置灰由前端读本地时钟/服务端时间对齐到点放开（不要把秒杀接口 URL 提前暴露）。
   - 活动开始后按钮点击节流、防连点；动态秒杀 URL（开抢前通过接口下发带签名的随机地址，减少黄牛脚本提前抓包）。
   - 简单验证码/滑块验证（拉长黄牛机器请求间隔并区分人机）。
2. **网关与风控层**：网关按用户 ID / IP 做令牌桶限流（一人一单原则：同用户限购次数限流拦截），黑名单与风控规则拦截机器流量。
3. **Redis 预扣库存层（核心，扛 99% 请求）**：
   - 活动开始前**库存预热**：把商品库存数加载到 Redis（\`stock:{skuId} = 1000\`），并用 Redis Set/Hash 记录「已抢购用户集合」（防重复抢购同一用户抢多单）。
   - 扣减用 **Lua 脚本原子执行**（判断用户是否已买 + 检查库存余量 > 0 + DECR 扣库存 + SADD 已购买集合），一步完成，避免先查库存再扣减的并发超卖。
   - Lua 返回扣减成功后才继续往下走，扣减失败直接返回「已抢光/已购买」，**99% 未抢到流量根本不会打到 MySQL**。
4. **MQ 削峰异步下单层**：Redis 扣减成功后，向 MQ 发送一条「秒杀下单消息」，后端立即给用户返回「抢购排队中」（前端轮询订单状态接口或 WebSocket 推送结果）。后端订单消费者**按数据库能承受的速度**匀速消费 MQ 消息生成 MySQL 订单记录（数据库压力从瞬间 10 万 TPS 拉平到平稳的 2000 TPS）。
5. **订单兜底与库存回补**：消费者真正写库扣减 DB 库存（SQL 带条件 \`UPDATE sku_stock SET stock = stock - 1 WHERE sku_id=? AND stock > 0\` 作为最后一道防超卖防线，结合状态机幂等）+ 用户订单落库；若用户超时未支付（如下单后 5～10 分钟未付款），定时关单任务关单 → **回补 DB 库存和 Redis 库存**（同时把 Redis 已购用户集合移除），回补消息也要幂等处理（记录库存流水幂等键）。

### 原理剖析
为什么 Redis 扣了库存 DB 还要再扣一次防超卖？因为分布式链路任何一个环节都可能出现「状态不一致」：例如 Redis 扣减成功但发 MQ 消息时网络超时失败，或者人工调整了 DB 库存但忘了同步 Redis。两者职责不同：Redis 是「并发闸门（Admission Gate）」挡住洪峰并做极快预分配，MySQL 是「真实账本（Ledger）」记录真实交易账目和最终凭证。常见坑是**库存超卖 vs 库存少卖**：
- 超卖（卖出了比实际库存还多的货，要赔本或挨骂）→ 绝对要避免，靠 DB \`stock > 0\` 条件更新原子兜底万无一失。
- 少卖（Redis 扣减成功但后续流程失败没回补，导致仓库还剩货却显示抢光了）→ 业务可接受度比超卖高，但也要通过消息重试、定时对账任务（比较 Redis 剩余库存 + 成功订单数 是否等于 初始总库存）自动对齐修复。

### 代码示例
\`\`\`lua
-- KEYS[1]: 库存key; KEYS[2]: 已购买用户集合key; ARGV[1]: 用户ID
if redis.call('SISMEMBER', KEYS[2], ARGV[1]) == 1 then
    return -1  -- 已经抢购过，防重
end
local stock = tonumber(redis.call('GET', KEYS[1]) or '0')
if stock <= 0 then
    return 0   -- 库存不足
end
redis.call('DECR', KEYS[1])
redis.call('SADD', KEYS[2], ARGV[1])
return 1       -- 预扣成功
\`\`\`
\`\`\`java
// 1. Controller 层：Redis 原子预扣 -> 发 MQ -> 立即返回排队状态
public SeckillResultVO seckill(long userId, long skuId) {
    String key = "seckill:stock:" + skuId;
    String userSetKey = "seckill:bought:" + skuId;
    Long ret = stringRedisTemplate.execute(stockLua, Arrays.asList(key, userSetKey), String.valueOf(userId));
    if (ret == null || ret == 0L) return SeckillResultVO.fail("手慢了，已抢光");
    if (ret == -1L) return SeckillResultVO.fail("您已参与过抢购");

    // 发送 MQ（为防发 MQ 失败丢库存，本地事务消息表或发送异常时立即补偿回补 Redis 库存）
    try {
        mqProducer.sendSeckillOrder(userId, skuId);
        return SeckillResultVO.queuing("抢购排队中，请稍候查看结果");
    } catch (Exception e) {
        // 投递失败回滚 Redis 预扣
        compensateRedisRollback(skuId, userId);
        throw new BizException("系统繁忙，请重试");
    }
}

// 2. MQ 消费端：真实写库扣减（条件 stock > 0 防超卖 + 订单唯一索引幂等）
int updated = stockMapper.decreaseStock(skuId); // SQL: update stock set num=num-1 where sku_id=? and num>0
if (updated == 0) {
    // DB 库存不足兜底：回滚 Redis 并标记抢购失败
    compensateRedisRollback(skuId, userId);
    throw new BizException("库存已售罄");
}
\`\`\`

### 常见追问
「为什么秒杀场景用 Redis DECR 扣库存而不是数据库乐观锁 version 重试扣库存？」——数据库乐观锁在 10 万人抢 1000 件时，热点行锁冲突导致 99% 的事务重试后失败回滚，大量事务刷 redo/undo log 把数据库 CPU 和磁盘打满（行锁竞争+频繁冲突回滚），Redis 单线程内存自增自减每秒能扛 10 万次无磁盘压力，预筛效率天差地别。`,
        relatedPointIds: ['perf-high-concurrency', 'redis-distributed-lock', 'mq-reliability-idempotent', 'sys-design-patterns'],
        relatedDocs: [
          { text: '阅读：高并发核心手段：缓存、异步、削峰', link: '/java/middleware#high-concurrency' },
          { text: '阅读：常见架构设计与场景题方法', link: '/java/middleware#system-design' }
        ]
      },
      {
        id: 'dist-scene-plus-09',
        question: '设计一个短链接服务（如 dwz.cn/abc12X）：如何生成短码？301 和 302 跳转换哪个？如何防缓存穿透？',
        tags: ['短链接', '62进制', '301与302', '布隆过滤器'],
        difficulty: '进阶',
        answer: `### 参考答案
- 短码生成两种主流方案：
  1. **发号器（唯一递增 Long ID）+ 62 进制转换**（最常用）：利用统一发号器（数据库号段模式或雪花算法生成全局唯一自增 ID），把十进制数字转换成 **62 进制字符串**（字符集 \`0-9a-zA-Z\`）。62 进制表示 6 位字符可表达 \`62^6 ≈ 568 亿\` 个短码（5 位 \`62^5 ≈ 9.16 亿\`，7 位 \`62^7 ≈ 3.52 万亿\`）。优点：绝对唯一无碰撞，查表直接按短码或 ID 索引；可在短码前拼业务标识位做分库分表路由。
  2. **哈希截断法**（如 MD5/SHA256 原长 URL 后取前 6～7 位，再 62 进制）：优点是同一长 URL 天然映射同一短码（方便去重），缺点是**哈希冲突**：不同长 URL 算出相同 6 位短码的概率随着数据量增大显著上升（生日悖论：62^6=568 亿空间，插入约 \`sqrt(2×568亿) ≈ 34 万\` 条时发生碰撞概率就达约 50%！）。必须加唯一索引冲突时重试或拼接盐值重算——生产上短链生成通常选发号器方案更稳。
- **301（永久重定向 Moved Permanently）vs 302（临时重定向 Found）选型**：
  - **301**：浏览器第一次跳转后会把「短链 → 长链」永久缓存在本地，之后用户再次点这个短链**浏览器直接在本地跳转，不再向你的短链服务器发请求**！优点：短链服务服务器压力极小；缺点：**无法统计真实的点击次数、来源、地域用户画像**（第二次以后的点击你根本不知道）。
  - **302（或 307）**：临时重定向，浏览器**每次点击都会先请求你的短链服务器**，由服务器查询并返回 302 Location 跳转到长链接 → 服务端能精确统计每一次点击 PV、来源 Referer、设备画像，也能随时修改短链指向的长链（灵活运营投放）。**做运营营销短链服务强烈选 302**（牺牲一点服务器性能换来可控与数据）。注意 Nginx 默认 return 301 配置不要乱写。
- 防缓存穿透与热点优化：
  - 短链跳转通常是「极度读多写少」（发一条短链印到海报上一天被扫几百万次），缓存（Redis 存 \`短码 -> 长URL\`）命中率极高。
  - 缓存未命中查 DB，给不存在短码的请求缓存空值（短 TTL 30～60s）+ **布隆过滤器（Bloom Filter）**：布隆过滤器把所有已存在的短码哈希放进位图，不存在的短码 100% 被布隆过滤器在入口拦掉（布隆过滤器「说没有就一定没有」，「说有」有小概率误报需回源确认），防止恶意爬虫随机编造短码刷爆 MySQL。
  - 存储设计：短码本身加上固定业务前缀或数据库主键索引，查询时直接以短码为 key 走 Redis → DB 主键索引点查，毫秒级返回 302。

### 原理剖析
做容量估算（系统设计面试加分项）：
- 假设每天新增 1000 万个短链：一年新增 36.5 亿条，按 10 年留存约 365 亿条——用 62 进制需要 7 位（62^7=3.5 万亿）就绰绰有余。
- 跳转请求按「读写比 100:1」估算，日均跳转 QPS 峰值约为写入的几十倍，单条跳转记录约 100～200 字节，365 亿条约需 **7～14 TB** 原始存储（加 3 副本与索引考虑 50TB 级分布式存储，需按短码哈希分片到几十个 MySQL 分片集群，不能放一个单表数据库）。
- 哈希截断冲突公式（为什么 6 位哈希 34 万条就碰撞一半）：生日问题碰撞概率约为 \`p ≈ n^2 / (2N)\`，令 p=0.5 时 \`n ≈ sqrt(2 * N * ln2) ≈ 1.18 * sqrt(N)\`。62^6 = 568亿，sqrt(568亿) ≈ 23.8 万，乘 1.18 约 **28 万条**！这个数量级估算一说出来，面试官立刻知道你真懂概率而不是随口背「取哈希前几位就行」。

### 代码示例
\`\`\`java
public class ShortCodeUtil {
    private static final String BASE62 =
            "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";

    // 把发号器生成的唯一 ID 编码为 62 进制短码，并左补 '0' 到固定 7 位长度
    public static String encode(long id) {
        if (id < 0) throw new IllegalArgumentException("id must be non-negative");
        StringBuilder sb = new StringBuilder();
        do {
            int rem = (int) (id % 62);
            sb.append(BASE62.charAt(rem));
            id /= 62;
        } while (id > 0);
        while (sb.length() < 7) sb.append('0'); // 固定位数避免长短不一与枚举猜测
        return sb.reverse().toString();
    }

    public static long decode(String code) {
        long num = 0;
        for (char c : code.toCharArray()) {
            num = num * 62 + BASE62.indexOf(c);
        }
        return num;
    }

    public static void main(String[] args) {
        String code = encode(123456789L);
        System.out.println(code + " -> " + decode(code)); // 解码还原完全相等
    }
}
\`\`\`
\`\`\`java
// 跳转接口：优先 302 统计点击，走多级缓存
@GetMapping("/{code}")
public ResponseEntity<Void> redirect(@PathVariable String code, HttpServletRequest req) {
    String longUrl = redirectCache.get(code, () -> shortUrlMapper.selectLongUrlByCode(code));
    if (longUrl == null) {
        return ResponseEntity.status(HttpStatus.NOT_FOUND).build();
    }
    // 异步发送点击日志到 MQ，不在主跳转链路同步写统计表拖慢重定向 RT
    clickLogProducer.asyncSend(code, req.getHeader("Referer"));
    return ResponseEntity.status(HttpStatus.FOUND) // 302 Found，每次点击都打服务端便于统计
            .header(HttpHeaders.LOCATION, longUrl)
            .cacheControl(CacheControl.noStore()) // 禁止浏览器把 302 自己私下缓存成永久
            .build();
}
\`\`\`

### 常见追问
「短链跳转接口的 Cache-Control 为什么要加 no-store？」——如果响应头不带缓存控制指令，部分浏览器对 302 可能做启发式缓存（或服务商 CDN 缓存了 302），用户第二次点击又被浏览器/CDN 直接跳走不打你服务器，你照样统计不到点击次数，所以要显式 \`Cache-Control: no-store\`。`,
        relatedPointIds: ['sys-design-patterns', 'redis-cache-problems', 'mysql-index-btree'],
        relatedDocs: [
          { text: '阅读：常见架构设计与场景题方法', link: '/java/middleware#system-design' },
          { text: '阅读：缓存三大问题与缓存一致性', link: '/java/spring-data#redis-cache' }
        ]
      },
      {
        id: 'dist-scene-plus-10',
        question: '微服务核心组件怎么串起来（注册中心、网关、负载均衡、链路追踪）？异步线程池里 TraceId 怎么透传不断链？',
        tags: ['微服务', 'Nacos', '网关', '链路追踪', 'TraceId'],
        difficulty: '高频',
        answer: `### 参考答案
微服务一次请求的组件协作链路：
1. **服务注册与发现（Nacos / Eureka）**：服务启动时向注册中心注册自己的实例 IP + Port + 元数据，并定期发送心跳续约（或客户端主动拉取/订阅推送）。消费者（调用方）本地缓存一份「服务名 → 可用实例列表」，调用时从本地列表挑一个实例直连，**无需每次请求都问注册中心**。
   - Nacos 双模式（面试加分）：临时实例（ephemeral=true，默认）用客户端心跳 + 服务端 Distro 协议同步，AP 模式（实例挂了 15s 标记不健康、30s 剔除，Nacos 集群本身追求高可用）；持久化实例（ephemeral=false）用服务端主动探测健康 + Raft 协议，CP 模式。
2. **API 网关（Spring Cloud Gateway）**：统一流量入口，承担**非业务通用横切关注点**：路由转发（按 Path/Header 谓词匹配路由）、统一鉴权认证（校验 Token 解析 userId 放入请求头透传给下游内部服务）、限流熔断、跨域处理、灰度发布（按 Header 中版本标签把流量导入灰度实例）。
3. **客户端负载均衡（Spring Cloud LoadBalancer）**：网关 lb://service-name 转发或 OpenFeign/RestTemplate 内部调用时，由客户端本地负载均衡器从服务列表里选一个实例（策略：RoundRobin 轮询、WeightedResponseTime 按响应权重、Random、Sticky 粘性），替代 Nginx 集中式服务端负载均衡，少一跳网络转发。
4. **链路追踪（SkyWalking / OpenTelemetry + Zipkin / Jaeger）**：
   - 概念三个 ID：**TraceId**（标识一条完整请求链路的全局唯一 ID，跨微服务保持不变）、**SpanId**（本次调用跨度单元的唯一 ID，标识一次具体 RPC/DB/HTTP 调用）、**Parent SpanId**（指向父 Span 的 SpanId，从而串起 A 调 B、B 调 C 的树状调用拓扑）。
   - 上下文跨进程传递（Propagation）：通过 HTTP Header 自动注入和提取标准头部（如 W3C Trace Context 标准的 \`traceparent: 00-<trace-id>-<parent-id>-<flags>\`，或 B3 格式的 \`X-B3-TraceId\`、\`X-B3-SpanId\`）。OpenFeign/RestTemplate 拦截器把当前上下文的 traceparent 写入请求头，下游服务接收拦截器解析并放入 SLF4J MDC，日志 Pattern 配置 \`%X{traceId}\` 实现所有业务日志自动带 TraceId，方便 ELK 日志系统按 TraceId 一键聚合整条链路日志。
5. **网关与内部服务的信任边界**：外部直接请求内部微服务端口必须被安全组/K8s NetworkPolicy 禁止（只开放网关入口），网关完成鉴权后注入 \`X-User-Id\` 头传给内部服务，内部服务信任该头即可——同时内部服务也应校验请求确实来自内网/带内部网关签名，防止外部伪造 \`X-User-Id\` 越权（未清洗外部请求携带的同名伪造头也会有越权风险，网关必须先 remove 外部传入的 X-User-Id 再重新写入）。

### 原理剖析
异步线程池 / @Async / CompletableFuture 中 TraceId 为什么断链（经典线上坑）：
- SLF4J 的 MDC 底层是基于 **ThreadLocal** 存储的 Map！当你在主线程 A 把 \`traceId\` 放进 MDC，提交一个任务给 \`@Async\` 线程池里的线程 B 执行时，**线程 B 是一个早就存在的不同 Thread 对象，它的 ThreadLocal Map 里没有主线程的 traceId**，所以子线程打出的日志 \`%X{traceId}\` 是空的，调用链日志就断了。
- 更坑的是：线程池里的线程 B 复用了上一条任务残留的 MDC，如果没清理会串到别人的 TraceId 上（和 ThreadLocal 串号一样的问题）。
- 标准解法：用 **TaskDecorator**（Spring 官方提供的任务装饰器接口，\`taskExecutor.setTaskDecorator(...)\` 能对所有提交给该线程池的 Runnable/Callable 统一包装）在提交任务时**捕获父线程 MDC 快照**，在子线程执行前把快照拷贝进子线程 MDC，执行完 finally 里恢复原快照（或清理 MDC），同样适用于 Feign 的 RequestInterceptor 透传（若用 Hystrix/CompletableFuture 跨线程还需捕获 RequestAttributes 用 RequestContextHolder.setRequestAttributes(attrs, true) 可继承模式）。

### 代码示例
\`\`\`java
// 通用 MDC 线程池装饰器：完美解决 @Async 与线程池内 TraceId 透传与防串号
@Configuration
public class AsyncConfig implements AsyncConfigurer {
    @Override
    public Executor getAsyncExecutor() {
        ThreadPoolTaskExecutor executor = new ThreadPoolTaskExecutor();
        executor.setCorePoolSize(16);
        executor.setMaxPoolSize(32);
        executor.setQueueCapacity(500);
        executor.setTaskDecorator(runnable -> {
            // 1. 提交任务时在主线程捕获 MDC 快照
            Map<String, String> contextMap = MDC.getCopyOfContextMap();
            return () -> {
                // 2. 在子线程执行前保存旧值并设置父上下文快照
                Map<String, String> previous = MDC.getCopyOfContextMap();
                if (contextMap != null) MDC.setContextMap(contextMap);
                else MDC.clear();
                try {
                    runnable.run();
                } finally {
                    // 3. 执行完恢复原有上下文（或清空），防止线程复用污染后续任务！
                    if (previous != null) MDC.setContextMap(previous);
                    else MDC.clear();
                }
            };
        });
        executor.initialize();
        return executor;
    }
}
\`\`\`
\`\`\`yaml
# logback-spring.xml pattern 示例：日志中打印 traceId
# <pattern>%d{yyyy-MM-dd HH:mm:ss.SSS} [%thread] %-5level [%X{traceId:-}] %logger{36} - %msg%n</pattern>

# Nacos 临时/持久实例配置示例
spring:
  cloud:
    nacos:
      discovery:
        server-addr: 127.0.0.1:8848
        ephemeral: true   # true=AP(Distro临时实例), false=CP(Raft持久实例)
\`\`\`

### 常见追问
「为什么服务间调用超过 2 跳，全链路 TraceId 依然不变但 SpanId 每一跳都会变？」——因为 Span 是「树节点」，Trace 是「整棵树」，每次跨越进程边界发起一次新的 RPC/DB 调用都会生成一个新的子 SpanId（并把当前 SpanId 作为子 Span 的 ParentSpanId 发出去），这样才能在调用拓扑图上还原 A(根) → B(子) → C(孙) 的层级父子关系。`,
        relatedPointIds: ['microservice-core', 'springboot-autoconfig', 'concurrent-threadpool'],
        relatedDocs: [
          { text: '阅读：微服务核心组件', link: '/java/middleware#microservices' },
          { text: '阅读：线程池与并发工具', link: '/java/jvm-concurrency#pool' }
        ]
      }
    ]
  }
]
