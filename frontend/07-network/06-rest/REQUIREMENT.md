# REST

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

REST 用"资源+方法+表现"建模 API：URL 是名词、方法是动词、状态码是结果。好的 REST 设计自解释；坏的设计把 RPC 藏在 POST 里。本任务为菜谱数据设计并实现一套规范的 REST API。

## 目标
完成本任务后，你将能够：
- 应用 REST 资源建模原则（名词/层级/过滤分页）
- 实现完整 CRUD + 过滤分页排序
- 设计一致的错误与分页响应格式
- 用 OpenAPI 文档化接口

## 功能需求
1. **API 设计（rest-design.md）**
   - 资源建模：/recipes /recipes/{id} /recipes/{id}/comments /categories
   - 约定：过滤（?category=&difficulty=）、分页（page/size + 总数）、排序（sort=field,-field）
   - 错误格式与状态码（复用 06-04）
2. **服务端实现（server-rest.js）**
   - 内存数据 + 完整 CRUD：创建 201+Location、删除 204、更新 200、校验失败 422、不存在 404
   - 分页/过滤/排序实现与参数校验
3. **前端对接（rest-client.ts）**
   - 类型化 fetch 封装：ApiResult<T> 判别联合（复用 04-03）、错误分流
   - 列表页接入分页与筛选（状态进 URL，复用 05-browser History）
4. **文档化**
   - OpenAPI 3 规范文件（手写核心端点）+ Swagger UI 预览验证
5. **设计评审（rest-review.md）**
   - 反模式对照：动词 URL/全 POST/状态藏在体里——自评与改进记录

## 输入
- 菜谱数据与前端

## 输出
- REST API、前端对接、OpenAPI 文档

## 约束
1. URL 全名词化（无动词）；方法语义正确（幂等性正确）
2. 分页响应统一 envelope（{data, page, total}）
3. OpenAPI 与实现一致（抽查 3 端点对拍）

## 性能要求
- 列表接口百级数据 ≤50ms

## 异常情况
- 深层级资源 URL 的过深问题（/recipes/1/comments/2/likes 的边界讨论）
- PUT vs PATCH 的语义差异与选择
- 过滤参数命名的团队一致性（camelCase vs snake_case 冲突记录）

## 验收标准
1. 设计文档完整（资源/过滤/分页/错误约定）
2. 服务端全端点语义正确（状态码对）
3. 前端类型化对接（ApiResult 全覆盖）
4. OpenAPI 与实现对拍一致
5. 反模式自评有改进项

## 测试要求
1. 端点 curl 全清单
2. 分页/过滤/排序用例
3. 前端三态（成功/错误/空）验证

## 交付要求
1. `server-rest.js`、`rest-client.ts`、openapi.yaml
2. `rest-design.md`、`rest-review.md`
3. 对接演示

## 提示
- REST 的心智检查："URL 读起来像资源目录吗"——/recipes/123 是资源，/getRecipe?id=123 是动作冒充资源
- 方法语义即幂等契约：PUT 幂等（整体替换）、PATCH 不保证——重试安全靠它
- 分页三件套（页码/大小/总数）+ 过滤参数是列表 API 的标配，缺了前端就得全量拉
- OpenAPI 是"契约先行"的载体：先写文档再写实现，前后端并行开发的通行证
