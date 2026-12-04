# 数据访问

## 学习目标
- 在纯注解容器中配置 DataSource（H2）与 JdbcTemplate Bean
- 用 JdbcTemplate 完成 CRUD 与简单分页查询
- 实现 RowMapper 将结果集映射为领域对象，并理解 extractValue 的索引/列名两种取法
- 使用 NamedParameterJdbcTemplate 完成具名参数查询，避免位置参数易错问题
- 使用 KeyHolder 回填自增主键
- 使用 batchUpdate 完成批量写入并验证性能优势
