# 分布式锁

## 难度: ★★★★☆ | 预计时间: 4-6小时

## 背景

多实例部署后 JVM 锁失效，分布式锁成为跨进程互斥的标配。三大实现：Redis（SET NX PX + RedLock 争议）、ZooKeeper（临时顺序节点）、etcd（lease+revision）。锁的三大坑：过期时间误删、锁续期、Redis 主从切换丢锁。

本任务实现 Redis 与 ZooKeeper 两版锁，构造边界场景并给出可靠性结论。

## 目标

完成本任务后，你将能够：
- 实现生产级 Redis 锁（唯一 token+Lua 释放+看门狗续期）
- 实现 ZooKeeper 临时顺序节点锁与公平性
- 复现"锁过期误删""主从切换双主"两大故障
- 按可靠性需求选择锁方案与兜底策略

## 功能需求

1. **Redis 锁（RedisDistributedLock.java）**
   - 加锁：SET key token NX PX ttl；Lua 脚本判定 token 删除（防误删）
   - 看门狗：后台线程 TTL 剩 1/3 时续期，业务结束停止
   - 可重入：Hash 结构（token 计数）版本实现（可选加分）
2. **ZooKeeper 锁（ZkDistributedLock.java）**
   - /locks/{name}/seq- 临时顺序节点；监听前一个节点；最小者持锁
   - 会话断开自动释放验证
3. **边界场景实验（lock-pitfalls.md）**
   - 过期误删：A 持锁业务超时→锁过期→B 获锁→A 醒来删锁——无 token 版复现失败，token 版验证防护
   - 主从切换双主：容器环境模拟 Redis 主从切换，两客户端同时持锁的概率性复现（或 RedLock 讨论替代）
   - ZK 与 Redis 锁的公平性对比（顺序节点 FIFO vs NX 抢占）
4. **选型结论**
   - 三档需求：防重（可容忍小概率失效）、强互斥（金融）、大批量任务去重——各自推荐方案+兜底（如幂等）

## 输入

- Redis（单机+主从容器）、ZooKeeper 容器
- 业务模拟任务（可配置执行时长）

## 输出

- 两版锁代码、边界实验记录、选型结论

## 约束

1. Java 8+，Jedis/curator 客户端
2. 看门狗续期必须原子（Lua 判定 token 后 PEXPIRE）
3. 误删实验必须真实复现（受控 sleep）

## 性能要求

- Redis 锁单次加/解锁 RTT <5ms；100 并发抢锁无死锁

## 异常情况

- 看门狗线程异常退出的兜底（锁自然过期）
- ZK 会话超时与业务时长的匹配问题讨论

## 验收标准

1. Redis 锁加锁/释放/续期三原子操作验证通过
2. ZK 锁公平序获取验证（按序号）
3. 过期误删复现+防护实验证据齐全
4. 主从切换风险有实验或论证
5. 选型结论与兜底方案可落地

## 测试要求

1. 同线程可重入加锁（若实现）
2. 持锁客户端 kill -9 后 Redis 与 ZK 的释放行为对比
3. 100 并发抢锁的获锁分布与等待时长统计

## 交付要求

1. `RedisDistributedLock.java`、`ZkDistributedLock.java`
2. `lock-pitfalls.md`、选型笔记
3. Lua 脚本与容器环境配置

## 提示

- "设置过期+加锁"必须一条原子命令（SET NX PX），分两步是新手必踩坑
- 看门狗本质是把"固定租约"改成"会话心跳"，与 ZK 临时节点思想同源
- RedLock 的争议（Martin Kleppmann vs antirez）值得读原文，结论放笔记
- 锁不解决幂等：即使锁完美，业务仍要幂等兜底——双保险是工程常态
