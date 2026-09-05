# SQL 基础

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

SELECT/INSERT/UPDATE/DELETE 与 WHERE/ORDER BY/GROUP BY 构成 SQL 的日常主体。写得对不难，写得好（可读、可维护、避免全表扫）需要刻意练习。

本任务在电商数据集上完成 15 道渐进式查询题，覆盖基础语法的全部高频用法。

## 目标

完成本任务后，你将能够：
- 熟练组合 WHERE/ORDER BY/LIMIT 完成精确查询
- 使用聚合函数与 GROUP BY/HAVING 完成统计
- 正确执行多表 JOIN 并区分四种连接语义
- 用 INSERT/UPDATE/DELETE 完成数据变更

## 功能需求

1. **数据集准备（沿用 01 的三表结构，扩充数据）**
   - 20 用户、10 商品、100 订单，时间跨度 30 天，含 NULL 与边界值
2. **15 道查询题（queries-basic.sql，逐题编号）**
   - 基础：条件组合（AND/OR/IN/BETWEEN/LIKE）、排序分页
   - 聚合：COUNT/SUM/AVG/MAX 配合 GROUP BY、HAVING 过滤组
   - 连接：INNER/LEFT JOIN 统计每用户订单金额；自连接（无）
   - 子查询：金额高于平均值的所有订单
3. **变更题 3 道**
   - 插入批量数据、条件更新（如将 30 天未下单用户标记）、条件删除并验证

## 输入

- 上述数据集（data.sql 提供可重复执行的种子）

## 输出

- 15+3 道题的 SQL 与每题结果集（或影响行数）

## 约束

1. MySQL 8（或 SQLite，写明），题 15 中 MySQL 特有语法注明兼容性
2. 每题一条 SQL，禁止把多题合并
3. WHERE 中禁止隐式类型转换写法（如字符串比数字）

## 性能要求

- 无特殊性能要求，重点在于语法正确

## 异常情况

- GROUP BY 出现非聚合列在 ONLY_FULL_GROUP_BY 下的报错，记录并修正
- UPDATE/DELETE 无 WHERE 的误操作风险，用事务包裹演示回滚

## 验收标准

1. 18 道题全部通过且结果正确（附人工核对说明）
2. 四种连接语义在笔记中有结果差异对照
3. HAVING 与 WHERE 的区别有实例佐证
4. 变更题有事务保护与回滚演示
5. 全部 SQL 可重复执行

## 测试要求

1. 边界：LIMIT 0、空结果集的聚合（COUNT 为 0，SUM 为 NULL）
2. LEFT JOIN 后 WHERE 与 ON 条件放置位置的差异题
3. 批量插入含冲突主键的行为（IGNORE 或 ON DUPLICATE 知识点）

## 交付要求

1. `data.sql`、`queries-basic.sql`、`changes.sql`
2. 每题结果截图或文本粘贴
3. 简要题解笔记（可并入 queries 注释）

## 提示

- 聚合查询的执行顺序：FROM→WHERE→GROUP BY→HAVING→SELECT→ORDER BY→LIMIT
- HAVING 过滤"组"，WHERE 过滤"行"，先想清楚再写
- LEFT JOIN 的"右表条件"放 ON 还是 WHERE 结果不同，亲自试
- 变更前 BEGIN，核对影响行数再 COMMIT
