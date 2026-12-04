# 事务实现

## 学习目标
- 说明 redo/undo/binlog 的结构、用途与写入时机
- 解释 redo 两阶段提交（prepare/binlog/commit）与崩溃恢复规则
- 验证组提交（组参数 sync_binlog/innodb_flush_log_at_trx_commit）对吞吐的影响
- 用 undo 链解释 MVCC 版本可见性
