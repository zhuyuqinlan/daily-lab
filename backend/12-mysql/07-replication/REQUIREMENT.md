# 主从复制

## 难度: ★★★★☆ | 预计时间: 4-6小时

## 背景

主从复制是高可用与读写分离的基石：主库写 binlog，从库 IO 线程拉取存 relay log，SQL 线程重放。异步复制存在丢失窗口，半同步复制用 ACK 换安全，GTID 让位点管理自动化。延迟监控与切换演练是 DBA 日常。

本任务搭建一主一从，完成延迟观测、半同步切换与故障演练。

## 目标

完成本任务后，你将能够：
- 独立搭建并验证一主一从复制
- 解释 binlog 三种格式与三种复制模式（异步/半同步/增强半同步）
- 监控复制延迟并分析延迟来源
- 完成一次受控的主从切换演练

## 功能需求

1. **环境搭建（replication-setup.md + 脚本）**
   - 两个 MySQL 容器（3306/3307），主库开启 binlog 与 server_id，创建复制账号
   - CHANGE REPLICATION SOURCE（8.0 语法）启动复制，SHOW REPLICA STATUS 全绿验证
2. **格式实验**
   - STATEMENT/ROW/MIXED 三格式下同一批 DML 的 binlog 事件对比（mysqlbinlog 解析），说明 NOW()/UUID() 的不确定性问题
3. **延迟观测（replication-lag.md）**
   - 主库压写 10 分钟（sysbench 或脚本），记录 Seconds_Behind_Source 曲线与磁盘 IO 对应关系
   - 从库单线程 vs 并行复制（replica_parallel_workers）的追平速度对比
4. **半同步实验**
   - 安装 rpl_semi_sync 插件，验证 ACK 行为；断开从库观察超时降级（rpl_semi_sync_master_timeout）再恢复
5. **故障演练**
   - kill 主库，从库提主的检查清单（数据一致性核对、只读开关、应用重连）
   - 旧主恢复后的重新接入流程

## 输入

- 容器化 MySQL 8 × 2
- 压写负载脚本

## 输出

- 搭建文档与验证输出；格式对比记录；延迟曲线数据；演练报告

## 约束

1. MySQL 8.0+，GTID 开启（gtid_mode=ON）
2. 全部实验在容器/虚拟机中，禁止影响宿主数据库
3. 演练前必须备份（mysqldump 或 xtrabackup 任一）

## 性能要求

- 压写下并行复制能显著缩短追平时间（记录两组数据）

## 异常情况

- 复制中断（主键冲突 1062）的跳过处理（GTID 注入空事务）记录——并强调这是危险操作
- Seconds_Behind_Source=0 不代表真零延迟的局限说明

## 验收标准

1. 复制环境搭建文档可被他人一键复现
2. 三格式 binlog 对比证据齐全
3. 延迟实验数据完整、并行复制结论明确
4. 半同步降级与恢复行为验证成功
5. 切换演练清单完整且实际执行过

## 测试要求

1. 只读从库上误写的行为（super_read_only）
2. 大事务（批量 10 万行 UPDATE）造成的延迟尖峰观察
3. binlog_expire 设置与磁盘占用关系（可选）

## 交付要求

1. `replication-setup.md` + docker-compose/脚本
2. `replication-lag.md`、演练报告
3. binlog 解析样例

## 提示

- GTID = source_uuid:transaction_no，位点不再是 file:pos，切换更安全
- ROW 格式记录行变更，安全但日志量大；STATEMENT 反之
- 延迟大头常是从库单线程 SQL 重放与大事务，先查这两个
- 切换前先校验"旧主无写入"（只读+杀连接），再提主
