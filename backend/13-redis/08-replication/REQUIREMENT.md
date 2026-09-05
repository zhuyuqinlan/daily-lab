# 主从复制

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

Redis 复制提供读扩展与热备：全量同步（RDB+缓冲）与增量同步（复制积压缓冲区 repl_backlog）两级机制，SENTINEL 负责故障自动转移。与 MySQL 复制相比，Redis 复制更"轻"也更"脆"——理解边界才能安全使用。

本任务搭建一主两从与哨兵，完成同步模式与故障转移实验。

## 目标

完成本任务后，你将能够：
- 独立搭建主从与哨兵集群
- 解释全量/增量/无盘复制的选择条件
- 观察 repl_backlog 大小与断线重连的同步代价
- 完成 Sentinel 自动故障转移与客户端通知

## 功能需求

1. **环境搭建（replication-setup.md）**
   - 一主两从（Docker 三容器），REPLICAOF 配置；INFO replication 主从视角全验证
   - Sentinel 三节点监控该主库，quorum=2
2. **同步模式实验**
   - 新从库加入触发全量同步（master_repl_offset/复制进度观察）
   - 断线短暂重连（<backlog 覆盖时间）触发增量同步 vs 断线过久触发全量的对比实验
   - repl_backlog_size 调小后重现全量的实验
3. **读写分离实验**
   - 从库只读（replica-read-only）验证；主写从读的延迟窗口观测（写入后立刻读从库的旧值概率）
4. **故障转移（failover-report.md）**
   - kill 主库：Sentinel 选举、SDOWN→ODOWN 状态流、新主提升与从库跟随的时间线记录
   - 客户端通过 Sentinel 获取新主地址的演示（sentinel get-master-addr-by-name）
5. **脑裂讨论**
   - min-replicas-to-write 参数的防护作用与旧主复活后的处理

## 输入

- 容器化 Redis ×3 + Sentinel ×3
- 写入负载脚本（持续短写）

## 输出

- 搭建文档、同步模式实验记录、故障转移时间线报告

## 约束

1. Redis 7；Sentinel quorum 与容器网络写明
2. 故障转移实验全程抓时间戳（秒级）
3. 旧主复活必须手动 replicaof 新主，实验记录此步骤

## 性能要求

- 无硬性指标；增量 vs 全量同步耗时对比需量化（同数据规模）

## 异常情况

- Sentinel 分区（暂停两个 Sentinel）下不转移的 quorum 行为验证
- 复制风暴（多个从库同时全量）的规避建议记录

## 验收标准

1. 主从与哨兵搭建文档可一键复现
2. 全量/增量同步的触发条件实验证据齐全
3. 读写延迟窗口有实测数据
4. 故障转移时间线完整（秒级）
5. 脑裂防护讨论正确

## 测试要求

1. 从库提升后原主写入被拒（写权限）行为
2. Sentinel 客户端（JedisSentinelPool）自动重连新主的验证
3. repl_backlog 覆盖时间估算公式验证

## 交付要求

1. `replication-setup.md` + compose 文件
2. `failover-report.md`
3. 各实验输出粘贴

## 提示

- 全量触发：首次/积压覆盖/无盘复制限制；增量靠 replid+offset 匹配
- repl_backlog_size ≥ 写入速率 × 允许断线时长，公式写进笔记
- Sentinel 只做高可用不做负载均衡，读扩展仍需客户端分发
- 异步复制意味着 failover 可能丢最后几条写——min-replicas-to-write 是止损开关
