# 并发控制

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

隔离性靠并发控制实现：悲观路线用锁（共享锁/排他锁/意向锁/间隙锁），乐观路线用版本号（MVCC）。应用层还有"先查再改"的丢失更新问题需要 FOR UPDATE 或乐观锁解决。秒杀、库存扣减是这些技术的直接试金石。

本任务复现丢失更新，分别用悲观锁与乐观锁修复，并对比并发吞吐。

## 目标

完成本任务后，你将能够：
- 区分共享锁与排他锁及其相容矩阵
- 复现并修复"先查后改"的丢失更新
- 实现乐观锁版本号方案并处理重试
- 观察死锁的形成与 InnoDB 的自动处理

## 功能需求

1. **丢失更新复现（lost-update.sql）**
   - 两会话同时"读余额→程序计算→写回"（更新为计算值而非增量），造成一次更新丢失
   - 用 UPDATE balance = balance - X 的原子写法对照（永不丢失）
2. **悲观锁修复（pessimistic.sql）**
   - SELECT ... FOR UPDATE 串行化读改写全过程
   - FOR SHARE（共享锁）行为与死锁风险观察
3. **乐观锁实现（optimistic.sql + OptmisticStock.java）**
   - stock 表带 version 列：UPDATE ... SET stock=stock-1, version=version+1 WHERE id=? AND version=? 
   - 影响行数为 0 时重试（上限 3 次），Java 版实现重试循环
4. **死锁实验（deadlock-demo.sql）**
   - 两会话以相反顺序锁定两行，触发死锁，观察 InnoDB 自动回滚一方（错误 1213）并解读 SHOW ENGINE INNODB STATUS 的 LATEST DETECTED DEADLOCK 段
5. **吞吐对比**
   - 同一库存扣减 1000 次：悲观锁版 vs 乐观锁版（不同冲突率：10%/50%/90%）耗时对比

## 输入

- stock(id, num, version) 初始 1000 件；并发会话数可配置

## 输出

- 各实验现象记录；死锁报错与状态输出解读；吞吐对比表

## 约束

1. MySQL 8，InnoDB
2. 乐观锁重试要有上限与放弃日志，防止无限循环
3. 死锁实验必须解读 LATEST DETECTED DEADLOCK 中的锁信息（HEX 记录、等待的索引）

## 性能要求

- 无硬性指标，但需给出"冲突率越高乐观锁重试越亏"的数据验证

## 异常情况

- 锁等待超时（错误 1205）的出现条件记录，与死锁（1213）区分
- 乐观锁在高冲突下大量失败的降级策略（改为悲观）写进笔记

## 验收标准

1. 丢失更新稳定复现且两种写法修复有效
2. FOR UPDATE 与 FOR SHARE 行为差异记录正确
3. 乐观锁 Java 版重试逻辑健壮（重试耗尽有日志）
4. 死锁实验拿到自动回滚证据并完成解读
5. 三档冲突率吞吐数据完整

## 测试要求

1. 原子 UPDATE 在 100 并发下库存精确扣减 1000 不超卖
2. FOR UPDATE 超时参数（innodb_lock_wait_timeout）调整实验
3. 乐观锁 version 用时间戳替代的可行性讨论（笔记）

## 交付要求

1. `lost-update.sql`、`pessimistic.sql`、`optimistic.sql`、`deadlock-demo.sql`、`OptmisticStock.java`
2. 实验记录与吞吐表
3. SHOW ENGINE INNODB STATUS 关键段粘贴

## 提示

- "读→算→写"三步只要不在同一原子操作里就可能丢更新
- 悲观锁=先锁再算；乐观锁=先算再 CAS（版本号就是数据库里的 CAS）
- 死锁四条件里 InnoDB 打破的是"环路等待"（按序+回滚打破）
- 库存扣减首选原子 UPDATE（WHERE num >= n），把判断下推到数据库
