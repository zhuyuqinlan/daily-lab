# REST API

## 学习目标
- 按资源模型设计 REST 端点（集合/单项/子操作）并正确使用 GET/POST/PUT/DELETE
- 为每个场景选择正确的 HTTP 状态码（200/201/204/400/404/409）
- 实现统一响应包装（code/message/data）与分页响应结构
- 使用 Spring Data JPA（或 JdbcTemplate，写明）完成持久化
- 实现分页（page/size）与排序（sort=field,asc）参数解析
- 用 MockMvc/REST Assured 风格的集成测试验证完整 API 契约
