# 事务

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

事务把一组操作变成"要么全做、要么全不做"的原子单元，是转账、下单等业务正确性的底线。ACID 四特性中，原子性由 undo log 支持，持久性由 redo log 支持，一致性与隔离性由锁和 MVCC 保障——后两者在本阶段实验，实现细节在 12-mysql 展开。

本任务用转账场景验证事务语义与异常分支。

## 目标

完成本任务后，你将能够：
- 用 BEGIN/COMMIT/ROLLBACK 控制事务生命周期
- 验证原子性：部分失败时全部回滚
- 处理 SAVEPOINT 部分回滚
- 在 Java/JDBC 或命令行中正确管理事务边界

## 功能需求

1. **转账存储过程/SQL 脚本（transfer.sql）**
   - accounts(id, name, balance) 两账户；转账逻辑：扣款→入账→写流水
   - 余额不足时抛错并整体回滚；成功时提交
2. **原子性验证（txn-atomicity.sql）**
   - 构造第二步失败（入账账户被删/触发器报错），验证第一步也被回滚，余额不变
3. **SAVEPOINT 实验（txn-savepoint.sql）**
   - 多步操作中设置保存点，回滚到保存点而保留之前步骤
4. **JDBC 事务（TxnDemo.java）**
   - setAutoCommit(false) + commit/rollback 完成同样转账；演示异常时 rollback 的 finally 模板
5. **隐式提交陷阱笔记（txn-notes.md）**
   - 记录 DDL（ALTER/TRUNCATE）导致隐式提交的实验证据

## 输入

- accounts 初始数据（A=1000, B=1000）
- 转账金额参数（正常/超额/负数）

## 输出

- 各场景的最终余额与流水记录
- 失败场景的完整报错与回滚证据

## 约束

1. MySQL 8，InnoDB（MyISAM 无事务，笔记中说明原因）
2. 流水表 transfers(from_id, to_id, amount, created_at) 必须与余额变更同事务
3. JDBC 用 try-with-resources + finally rollback 模板

## 性能要求

- 无特殊性能要求，重点在于语义正确

## 异常情况

- 转账金额 ≤0 的参数校验失败路径
- 死锁场景（两账户互转并发）的初步观察：捕获报错 1213 并重试一次（锁细节留给后续任务）

## 验收标准

1. 正常转账后余额与流水一致（对账 SQL 验证）
2. 失败场景零净变更（原子性证据）
3. SAVEPOINT 行为符合预期
4. JDBC 版本与 SQL 版本行为一致
5. 隐式提交实验证据齐全

## 测试要求

1. 超额转账、自转账（from=to）、不存在账户三类参数
2. 回滚后再次尝试同一笔转账的幂等性
3. 并发两笔不相关转账互不阻塞

## 交付要求

1. `transfer.sql`、`txn-atomicity.sql`、`txn-savepoint.sql`、`TxnDemo.java`
2. `txn-notes.md`
3. 每场景前后余额对比输出

## 提示

- 先 SELECT ... FOR UPDATE 思路可作为预告，本任务先靠"单事务+约束"保证
- 记住口诀：DDL 隐式提交，事务里别写 ALTER
- JDBC 的 rollback 必须捕获 SQLException 后再尝试，避免掩盖原始异常
- 余额列加 CHECK (balance >= 0)（MySQL 8 生效）是数据库侧最后防线
