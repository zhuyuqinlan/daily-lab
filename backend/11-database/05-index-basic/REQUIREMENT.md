# 索引基础

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

索引是数据库性能的第一杠杆，也是写放大与空间开销的来源。B+ 树索引支持等值、范围与前缀匹配；最左前缀、覆盖索引、索引选择性决定了"建了索引为什么还是慢"的答案。MySQL 内部实现留到 12 阶段，本任务先建立使用层的正确直觉。

本任务用 EXPLAIN 驱动，完成索引设计、验证与反例收集。

## 目标

完成本任务后，你将能够：
- 为常见查询设计合适的单列/联合索引
- 用 EXPLAIN 判断索引是否生效并读懂关键列
- 说出最左前缀原则、覆盖索引、回表的概念
- 识别索引失效的典型写法

## 功能需求

1. **百万级数据准备（seed_index.sql 或程序生成）**
   - orders 表 100 万行：id、user_id（1万档）、status（5 档）、amount、created_at、remark
2. **无索引基线（queries-index-baseline.sql）**
   - 记录典型查询耗时与 EXPLAIN：按 user_id 查、按 status 统计、按时间范围查、排序取 Top
3. **索引设计与验证（queries-index.sql）**
   - 建立设计好的索引（单列 + 联合 (user_id, status, created_at)）
   - 逐条查询对比 EXPLAIN（type/rows/Extra）与耗时，形成前后对照表
   - 覆盖索引用例：仅查索引列时 Extra 出现 Using index
4. **失效反例集（index-antipatterns.sql）**
   - 函数包裹列、隐式类型转换、前导通配 LIKE、联合索引跳过最左列、OR 混合无索引列——各验证一次失效

## 输入

- 上述数据集与查询集
- MySQL 8 实例（本地或容器）

## 输出

- 基线与优化后对照表（每条：EXPLAIN 关键列 + 耗时）
- 失效反例的结果记录

## 约束

1. MySQL 8，InnoDB，utf8mb4
2. 数据必须真实随机分布（避免建成"每值唯一"的假分布误导选择性判断）
3. 每条结论必须有 EXPLAIN 输出支撑

## 性能要求

- 按 user_id 查询建索引后应从全表扫降为 ref/const，耗时降低 ≥10 倍

## 异常情况

- 统计信息不准导致 EXPLAIN 误判，用 ANALYZE TABLE 后复测并记录
- 某查询优化器不走预期索引时，用 FORCE INDEX 验证并解释代价估算

## 验收标准

1. 基线与优化对照表完整（≥6 条查询）
2. 最左前缀：跳列、断列场景的 EXPLAIN 证据齐全
3. 覆盖索引用例正确
4. 五个反例全部复现失效并解释原因
5. 全部 SQL 可重复执行

## 测试要求

1. 索引对写入的影响：批量插入建索引前后的耗时对比
2. ORDER BY 是否走索引排序（Extra: Using filesort 的出现与消除）
3. 低选择性列（status）单独建索引的价值评估

## 交付要求

1. `seed_index.sql`（或生成程序）、`queries-index-baseline.sql`、`queries-index.sql`、`index-antipatterns.sql`
2. 对照表与结论笔记
3. 关键 EXPLAIN 输出粘贴

## 提示

- EXPLAIN 重点看：type（const/ref/range/index/ALL）、rows、Extra
- 联合索引先等值后范围，范围列放最后
- 回表 = 通过二级索引拿主键再查聚簇索引，覆盖索引可避免
- 建索引前先估算选择性：COUNT(DISTINCT col)/COUNT(*)
