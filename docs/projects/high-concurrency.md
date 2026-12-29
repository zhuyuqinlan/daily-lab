---
title: 亮点实战：高并发业务模块与缓存一致性
updated: '2026-12-29'
description: 用「高并发预约/抢号」模块演示防超卖、防重复预约、缓存穿透击穿防护、MQ 异步削峰与压测验证的完整过程。
---

# 亮点实战：高并发业务模块与缓存一致性

适合作为 Java 后端求职简历的第二个项目亮点模块。推荐选一个简单好解释的业务场景——例如「公共资源场馆 / 地块使用权 / 测试设备限时预约抢号」，核心难点和普通秒杀/抢票完全等价，但业务比烂大街的电商秒杀更容易讲得具体，也更容易结合空间设施资源场景。

## 场景设定与并发矛盾

假设平台开放一批带空间位置属性的公共设施（如 500 个观测站点、园区展位、公园球场场地）供用户在固定时段线上预约：
- 预约开始瞬间（例如上午 10:00）大量用户同时点击「预约」按钮；
- **目标 1（不超卖）**：库存只有 500 个，绝不能成功发出第 501 个名额。
- **目标 2（一人一单）**：同一用户针对同一预约场次只能成功预约 1 次，即使他一秒连点 10 次按钮或恶意并发脚本请求。
- **目标 3（高可用与响应快）**：抢约接口平均响应要快，数据库不能被瞬时几万并发直接打垮，热点详情查询不能缓存击穿。

## 技术方案演进（面试最爱听「怎么一步步优化过来的」）

### 第一版：直接查库判断 + 插入（指出它为什么错）

`SELECT stock FROM stock WHERE id=?` → Java 判断 `stock > 0` → `UPDATE stock SET stock=stock-1`。
并发下 100 个请求同时查到 stock=1，都判断成立并写回 stock=0，最终超卖 99 个（典型的**丢失更新问题**）。

**修复方案 A：悲观锁 `SELECT ... FOR UPDATE`**——行锁串行化同一库存记录操作，确实不超卖，但 1000 个并发排队拿一把行锁吞吐量暴跌，接口大量超时。

**修复方案 B：数据库原子条件更新（乐观扣减，简单且正确）**
```sql
UPDATE venue_stock SET available_count = available_count - 1
WHERE venue_id = #{venueId} AND session_date = #{date} AND available_count > 0
```
利用 InnoDB **同一行更新的行级排他锁与当前读特性**：第二条 UPDATE 会等第一条提交后再判断最新 `available_count > 0`，不会超卖。返回 `affectedRows == 1` 代表扣减成功，返回 `0` 说明没库存直接返回失败。
同时建立**唯一约束防一人一单重复**（数据库兜底最后防线，即使代码 bug 也不会漏）：
```sql
ALTER TABLE venue_booking ADD UNIQUE KEY uk_user_session (user_id, session_id, schedule_date);
```
程序捕获 `DuplicateKeyException` 友好返回「您已预约过该场次」。这样单机低并发已经绝对正确了。

### 第二版：引入 Redis 预扣库存 + Lua 脚本原子防重 + MQ 异步落库

为了把数据库保护起来应对瞬时大流量：
1. **活动开始前预热**：定时任务把当天各场次库存写入 Redis（`venue:stock:{sessionId}`），把场次已预约用户集合预写入 Redis Set（`venue:booked:{sessionId}`）。
2. **预约接口核心逻辑（Lua 脚本原子执行，放在 Redis 一次网络往返完成判断与扣减）**：
   ```lua
   -- KEYS[1]: 已预约用户集合 key, KEYS[2]: 剩余库存 key
   -- ARGV[1]: userId
   -- 1. 判断用户是否已预约过（防重，一人一单）
   if redis.call('SISMEMBER', KEYS[1], ARGV[1]) == 1 then
       return 2 -- 返回 2 代表重复预约
   end
   -- 2. 获取当前剩余库存
   local stock = tonumber(redis.call('GET', KEYS[2]) or '0')
   if stock <= 0 then
       return 0 -- 返回 0 代表库存不足
   end
   -- 3. 扣减库存并记录用户到已预约集合（三步要么全成要么全不成）
   redis.call('DECR', KEYS[2])
   redis.call('SADD', KEYS[1], ARGV[1])
   return 1 -- 返回 1 代表预扣成功
   ```
3. **Lua 返回 1 后发送 MQ 消息**：向 RabbitMQ 发送 `{ orderNo: 雪花ID, userId, sessionId }` 消息，发送成功后立即返回前端「预约处理中 / 预约成功」（根据业务是否需即时知结果选择同步返回成功或前端轮询查询异步订单状态）。
   - **进阶可靠性细节（面试必追问）**：如果 Redis 扣了库存，但发 MQ 消息失败了（Broker 宕机/网络闪断）怎么办？→ Redis 里的库存就扣少了，库存泄漏！解决：发 MQ 失败时执行一个**补偿 Lua 脚本**（INCR 回补库存 + SREM 移除已预约集合记录），同时记录异常日志。如果担心补偿也失败（极端 Redis 也抖），用数据库唯一约束做最终兜底或定时对账任务（Reconciliation，定时比对 Redis 已预约数与实际成功订单数校准库存）。
4. **消费者异步落库（幂等）**：
   - 消费端监听队列，**同一个 `orderNo` 作为唯一键**（防 MQ 重复投递导致同一订单插入两次或扣两次 DB 库存），在**同一个数据库本地事务**中执行 `INSERT INTO booking_order(order_no UNIQUE, ...) VALUES (...)` 和 `UPDATE venue_stock SET available_count = available_count - 1 WHERE ... AND available_count > 0`。
   - 若唯一键冲突说明重复消费直接 ACK 丢弃跳过；若扣减为 0（极端补偿边界）记录异常人工对账，不抛异常无限重试。
5. **MQ 消费限速削峰保护 DB**：消费者 `concurrency`（并发消费者数）不要开太大（如设 10～20 个消费者匀速消费），瞬时 5 万预约请求进 MQ 不到 1 秒，后端数据库按每秒 2000 单平滑落库十几秒消化完，接口前端几乎无感——这就是削峰填谷的真实意义。

## 热点详情页缓存击穿与穿透防护实战

预约详情页 `GET /venue/detail/{id}` 并发极高，且恶意用户可能传 `id=-1` 刷接口。

```java
public VenueDetailVO getVenueDetail(Long venueId) {
    String cacheKey = "venue:detail:" + venueId;
    String json = redisTemplate.opsForValue().get(cacheKey);
    if (json != null) {
        // 注意：空对象标记（防穿透）与正常对象区分处理
        VenueDetailVO cached = JSON.parseObject(json, VenueDetailVO.class);
        return cached.getId() == null ? null : cached; // id 为 null 说明之前缓存的是空值占位
    }

    // 缓存 miss，加本地互斥锁或分布式锁防止热点重建击穿（不同 venueId 锁 key 不同，互不阻塞）
    String lockKey = "lock:venue:detail:" + venueId;
    String lockValue = UUID.randomUUID().toString();
    Boolean locked = redisTemplate.opsForValue().setIfAbsent(lockKey, lockValue, Duration.ofSeconds(10));

    if (Boolean.TRUE.equals(locked)) {
        try {
            // 双重检查：拿到锁后再查一次缓存，防止等待锁期间别的线程已经重建好了缓存
            String again = redisTemplate.opsForValue().get(cacheKey);
            if (again != null) return JSON.parseObject(again, VenueDetailVO.class);

            VenueDetailVO dbData = venueMapper.queryDetail(venueId);
            if (dbData == null) {
                // 缓存空对象并设置短 TTL（如 60 秒），防缓存穿透！
                VenueDetailVO empty = new VenueDetailVO();
                redisTemplate.opsForValue().set(cacheKey, JSON.toJSONString(empty), Duration.ofSeconds(60));
                return null;
            }
            // 正常缓存 TTL 30 分钟 + 随机 0～300 秒抖动，防大量 key 同时过期雪崩
            long ttl = 1800 + ThreadLocalRandom.current().nextInt(300);
            redisTemplate.opsForValue().set(cacheKey, JSON.toJSONString(dbData), Duration.ofSeconds(ttl));
            return dbData;
        } finally {
            // Lua 脚本安全释放锁（只删自己的锁），此处可抽成工具方法
            releaseLockByLua(lockKey, lockValue);
        }
    } else {
        // 没抢到锁：短暂休眠（如 50ms）后自旋重试读缓存（限定最大重试次数，防死循环），拿不到则降级返回数据库或兜底旧值
        for (int i = 0; i < 5; i++) {
            LockSupport.parkNanos(TimeUnit.MILLISECONDS.toNanos(50));
            String retryJson = redisTemplate.opsForValue().get(cacheKey);
            if (retryJson != null) return JSON.parseObject(retryJson, VenueDetailVO.class);
        }
        // 兜底策略：直接查库（并考虑降级日志告警）或返回降级提示
        return venueMapper.queryDetail(venueId);
    }
}
```
**面试官追问「为什么要把本地锁和分布式锁结合（如 Caffeine + Redisson）」**：分布式锁保护的是多实例部署下所有机器只放一个请求查库，但每个实例本地如果能先加一个 JVM 内 `ReentrantLock`（`Striped` 锁桶）就能在单台机器内部先把并发合并成 1 个查库请求（本地合并回源，SingleFlight 思想），进一步减少去抢 Redis 分布式锁的网络开销。

## 压测与验证（项目真实的硬证据来源）

项目做完不压测，简历就写不出有说服力的数字。自己动手跑一轮压测（在本地或云服务器）：
1. 用 JMeter 或 wrk 编写压测脚本：准备 1 万个不重复测试用户 token（批量在测试库生成 userId=1..10000），并发数设为 500 线程、循环跑完 5000 个请求去打预约接口（库存设为 1000）。
2. **验证结果正确性 SQL**：压测完后查询数据库，验证 `COUNT(*) == 1000`（预约成功数恰好等于库存 1000，0 超卖）且 `SELECT user_id, COUNT(*) FROM booking GROUP BY user_id HAVING COUNT(*) > 1` 结果为空（一人一单 0 重复）——**把这两条 SQL 验证结果写进你的学习笔记，面试时讲出来就是真实工程素养**。
3. 用 JMeter 聚合报告记录 `Throughput (QPS)`、`Average`、`95% Line`、`99% Line` 和异常率，对比「纯数据库悲观锁版 vs 原子 SQL 版 vs Redis Lua + MQ 异步版」三种方案的数据差异，总结哪一层是瓶颈（一般是数据库连接池 HikariCP 默认最大连接数 10 或 20 满了导致排队）。
