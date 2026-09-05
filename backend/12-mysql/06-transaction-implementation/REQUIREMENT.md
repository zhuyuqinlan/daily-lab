# 事务实现

## 难度: ★★★★☆ | 预计时间: 4-6小时

## 背景

ACID 的实现底座是三本"账"：redo log 保证崩溃不丢（持久性）、undo log 支持回滚与 MVCC（原子性/隔离性）、binlog 服务复制与恢复。两阶段提交把 redo 与 binlog 绑成原子，这是"主从一致、崩溃一致"的关键。

本任务观察三类日志的物理行为，验证组提交与两阶段提交的内部时序。

## 目标

完成本任务后，你将能够：
- 说明 redo/undo/binlog 的结构、用途与写入时机
- 解释 redo 两阶段提交（prepare/binlog/commit）与崩溃恢复规则
- 验证组提交（组参数 sync_binlog/innodb_flush_log_at_trx_commit）对吞吐的影响
- 用 undo 链解释 MVCC 版本可见性

## 功能需求

1. **日志行为观察（log-observability.sql）**
   - `SHOW ENGINE INNODB STATUS` 的 LOG 段：LSN 推进
   - 更新一条记录前后 LSN 差值；批量插入的 redo 生成速率
   - binlog 事件观察：ROW 格式下 UPDATE 事件的 before/after image（mysqlbinlog 解析）
2. **崩溃恢复实验（crash-recovery.md，容器环境）**
   - 半提交状态构造：innodb_flush_log_at_trx_commit=2 时 kill -9，重启后观察丢失窗口
   - 记录恢复日志（InnoDB recovery 段）
3. **组提交基准（group-commit-benchmark.sql）**
   - 三种安全配置组合（1/1、1/0、2/1…）下单事务提交吞吐对比（10 万笔小额更新）
   - binlog_group_commit_sync_delay 微调实验（可选）
4. **undo 与 MVCC 链**
   - 长事务期间反复更新同一行，观察 HISTORY LIST 长度增长；事务结束后清理
   - 用 07 的快照读结论串讲 undo 版本链（笔记配图）

## 输入

- 演示表与 10 万笔更新负载
- 容器化 MySQL 实例（便于 kill）

## 输出

- 日志观察记录、崩溃恢复时间线、吞吐对比表

## 约束

1. MySQL 8.0+；崩溃实验仅在可丢弃环境进行
2. 吞吐基准固定负载与机器状态，三次平均
3. 生产建议组合（1,1）与折中（2,1 或 1,0）的风险矩阵写入笔记

## 性能要求

- 记录 (1,1) 与 (1,0) 的吞吐差异（预期数倍），解释 fsync 次数差异

## 异常情况

- kill 时机不同（redo prepare 后、binlog 写后）恢复结果差异，构造并记录
- binlog 格式（ROW/STATEMENT）对复制安全性的差异说明

## 验收标准

1. 三类日志的观察证据齐全（LSN、binlog 事件）
2. 崩溃恢复实验有完整时间线与结论
3. 组提交吞吐数据与理论解释一致
4. undo 链与 MVCC 讲解图正确
5. 全部实验可复现（容器脚本）

## 测试要求

1. 大事务（单事务插 10 万行）对 undo/binlog 的影响观察
2. innodb_log_file_size（或 8.0.30+ 的 innodb_redo_log_capacity）对写入吞吐的影响（可选）
3. XA 外部两阶段与内部两阶段的关系说明（笔记）

## 交付要求

1. `log-observability.sql`、`group-commit-benchmark.sql`
2. `crash-recovery.md`、MVCC 链笔记
3. 容器与实验脚本

## 提示

- redo 是物理日志（页级改动），binlog 是逻辑日志（语句/行变更），用途不同
- 崩溃恢复规则：redo prepare 且 binlog 完整→提交，否则回滚——这就是两阶段提交的意义
- fsync 是提交延迟的大头，组提交把多次 fsync 合并
- HISTORY LIST 长=长事务拖住 purge，主从延迟与磁盘涨都可能与它有关
