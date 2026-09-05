# GraphQL

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

GraphQL 让客户端"声明要什么"：单一端点、Schema 强类型、按需取字段、一次请求取多个资源。它解决 REST 的过度获取与多请求往返，代价是缓存与复杂度。本任务搭建 GraphQL 服务并接入前端。

## 目标
完成本任务后，你将能够：
- 设计 Schema（类型/查询/变更/关系）
- 实现 Resolver（含 N+1 问题的 DataLoader 缓解）
- 前端查询（字段选择/变量/片段）
- 客观对比 GraphQL 与 REST

## 功能需求
1. **Schema 设计（schema.js，graphql-js 或 Apollo）**
   - 类型：Recipe/Ingredient/Category；Query：recipe(id)/recipes(filter)/categories；Mutation：addComment
   - 关系字段（recipes.comments）嵌套查询支持
2. **Resolver 实现**
   - 字段级 resolver；N+1 现象复现（嵌套 comments 逐条查）→ DataLoader 批量合并修复（前后查询数对比）
3. **前端查询（graphql-client.ts）**
   - 查询/变量/片段；错误处理（errors 数组与部分数据语义——HTTP 200 带 errors 的初见）
   - 菜谱列表页改用 GraphQL 取数（按需字段验证：只取 title 的响应更小）
4. **实验对比（graphql-vs-rest.md）**
   - 同需求两实现的请求次数/响应体积/缓存策略对比
   - GraphQL 的代价：缓存（HTTP 缓存失效）/复杂度/权限粒度讨论

## 输入
- 菜谱数据与前端
- graphql/apollo-server 或 graphql-js

## 输出
- GraphQL 服务、前端接入、对比文档

## 约束
1. Schema 与 Resolver 分离清晰（类型优先设计）
2. N+1 必须复现再修复（对比数据）
3. 前端错误处理覆盖"部分数据"语义（errors 与 data 并存）

## 性能要求
- 列表查询（10 条含关联）≤100ms（内存数据）

## 异常情况
- 深层嵌套查询的复杂度攻击（depth limit 讨论）
- 变量的类型不匹配报错解读
- fragments 的循环引用限制

## 验收标准
1. Schema 设计合理（关系/过滤/变更齐备）
2. N+1 复现与 DataLoader 修复有数据
3. 前端查询按需取字段生效（体积对比）
4. 部分数据错误语义处理正确
5. 对比文档结论客观（两面都讲）

## 测试要求
1. N+1 前后查询数记录
2. 按需字段的体积对比
3. 部分数据处理验证

## 交付要求
1. graphql server + `graphql-client.ts`
2. `graphql-vs-rest.md`
3. 列表页接入 diff

## 提示
- GraphQL 的杀手锏："一个请求拿全页面数据，一个字段都不多要"——移动端与聚合页的福音
- N+1 是 GraphQL 的头号性能坑：字段级 resolver 天然逐条查询——DataLoader 批量化是标准解药
- HTTP 200 + errors 数组是 GraphQL 的"文化冲击"：错误语义移进了响应体——HTTP 缓存也因此失效
- GraphQL 不是 REST 杀手：公开缓存友好的资源用 REST、聚合与多端按需用 GraphQL——按场景选
