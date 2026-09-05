# 存储引擎

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

存储引擎决定数据如何组织在磁盘上。InnoDB 的事务、行锁、聚簇索引、MVCC 使其成为默认引擎；MyISAM 的表锁与无事务在老系统中仍会遇到；Memory、Archive 各有场景。理解 InnoDB 的页、区、段结构与 Buffer Pool 是读懂一切 MySQL 性能问题的根基。

本任务对比引擎行为并深入 InnoDB 磁盘与内存结构。

## 目标

完成本任务后，你将能够：
- 对比 InnoDB/MyISAM/Memory 的能力差异
- 解释聚簇索引与二级索引的组织方式
- 说明 Buffer Pool 的作用与 LRU 变体（预读、young/old 区）
- 观察页大小与行格式对存储的影响

## 功能需求

1. **引擎对比实验（engine-compare.sql）**
   - 同一表分别以 InnoDB/MyISAM 建（或用特性表验证）：事务回滚、锁行为（并发更新阻塞面）、崩溃恢复（kill 进程重启后数据状态）
2. **InnoDB 磁盘结构观察**
   - `SHOW GLOBAL STATUS LIKE 'Innodb_page_size'` 确认 16KB
   - 用 innodb_ruby/innodb_space（可选工具）或系统表 information_schema.INNODB_TABLESPACES 观察文件大小与页数
3. **Buffer Pool 实验（buffer-pool-notes.md）**
   - `SHOW ENGINE INNODB STATUS` 与 information_schema.INNODB_BUFFER_POOL_STATS：命中率、LRU young/old 分布
   - 冷热数据实验：大表扫描把热数据挤出 Buffer Pool 的现象（young 区被冲刷）与 join_buffer 的关系说明
4. **行格式实验**
   - 建表 COMPACT 与 DYNAMIC 行格式存长 VARCHAR，观察 off-page（溢出页）行为与表文件大小差异

## 输入

- 测试数据 ≥100 万行（复用种子脚本）
- 引擎与行格式参数

## 输出

- 引擎对比表（事务/锁/恢复三维度证据）
- Buffer Pool 观察数据与解读；行格式实验记录

## 约束

1. MySQL 8.0+，InnoDB 为主研究对象
2. 崩溃恢复实验在容器/虚拟机中做，避免污染宿主
3. 每个结论附状态查询输出

## 性能要求

- 无硬性指标；Buffer Pool 命中率实验需给出数值

## 异常情况

- MyISAM 在 8.0 仍可建但已边缘化，实验中记录其限制
- 大页扫描实验注意控制数据量避免影响宿主机 IO

## 验收标准

1. 三维度引擎对比证据齐全
2. 页大小/页数观察正确
3. Buffer Pool 命中率与 LRU 行为实验数据完整
4. 行格式溢出页行为记录清晰
5. 全部实验可复现

## 测试要求

1. kill -9 后 InnoDB 与 MyISAM 的恢复差异
2. B+ 树高度估算：百万行表的高度（用页数与扇出推算）
3. 更新长字段前后行是否移出原页的观察（可选）

## 交付要求

1. `engine-compare.sql`、`buffer-pool-notes.md`
2. 状态输出粘贴
3. 结论笔记

## 提示

- 聚簇索引=数据本身按主键组织，二级索引叶子存主键值（这就是回表）
- Buffer Pool 默认 128MB 太小，实验先调大（-innodb_buffer_pool_size）
- young/old 5:3 的 LRU 变体是为了保护热点免受全表扫描冲击
- 行溢出：长列移出页外只留 20 字节指针（DYNAMIC）
