# MySQL 架构

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

一条 SQL 在 MySQL 内部要经过：连接器→查询缓存(8.0 已移除)→分析器→优化器→执行器→存储引擎。理解这条链路才能回答"为什么这条 SQL 慢""参数在哪一层起作用"。Server 层与引擎层的分界也是理解 binlog/redo log 的前提。

本任务沿 SQL 生命周期做逐层观察实验，画出属于自己的架构图。

## 目标

完成本任务后，你将能够：
- 画出 MySQL 逻辑架构并标注 Server 层与 InnoDB 层
- 观察连接、分析、优化、执行各层的行为证据
- 使用 SHOW PROFILE/performance_schema 定位语句耗时分布
- 解释长连接与短连接的取舍

## 功能需求

1. **架构笔记（architecture-notes.md）**
   - 自画架构图（文字/mermaid），标注各组件职责与一条 SELECT 的流动路径
2. **连接层实验**
   - `SHOW PROCESSLIST` 观察连接状态（Sleep/Query）；`SHOW VARIABLES LIKE 'wait_timeout'`
   - 对比长/短连接执行 1000 条查询的耗时（Java 或 mysqlslap）
3. **分析/优化层实验**
   - 构造语法错误、字段不存在、权限不足三类错误，对应报错层的证据
   - 同一查询两种写法的执行计划差异（优化器改写的证据）
4. **执行层观察**
   - `EXPLAIN ANALYZE`（8.0）看实际执行时间分布
   - performance_schema 的 events_statements_summary_by_digest 查 Top SQL

## 输入

- 复用 11-database 的电商数据集（或重建种子）
- 实验命令与 SQL

## 输出

- 架构图与逐层实验记录
- 长/短连接对比数据；Top SQL 列表

## 约束

1. MySQL 8.0+，实验结果注明版本
2. 每个论断附命令输出
3. 查询缓存行为仅在笔记中说明（8.0 已移除的历史）

## 性能要求

- 无特殊性能要求，重点在于观察

## 异常情况

- performance_schema 未开启时的开启方法与重启要求记录
- 长连接内存涨（临时表/权限缓存）现象说明

## 验收标准

1. 架构图组件齐全且层次正确
2. 三类错误定位到对应层
3. EXPLAIN ANALYZE 与 digest 表均有真实输出
4. 长/短连接数据完整且结论正确
5. 全部实验可复现

## 测试要求

1. SHOW PROCESSLIST 中 KILL 一个长查询的行为
2. 预编译语句（PREPARE）在服务端的效果观察
3. max_connections 达到上限的新连接报错复现

## 交付要求

1. `architecture-notes.md`
2. 实验脚本 experiments-arch.sql
3. 命令输出粘贴与结论

## 提示

- "Server 层管功能，引擎层管存储与事务"——binlog 在前者，redo 在后者
- 优化器会做谓词下推、连接顺序调整，EXPLAIN 的行序变化就是证据
- 长连接收益在高频短查询，注意定期断开或 mysql_reset_connection
- 8.0 的 information_schema.processlist 可用 SQL 查询，更灵活
