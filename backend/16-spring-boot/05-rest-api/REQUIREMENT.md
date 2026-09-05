# REST API

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

REST 是后端服务的标准对外形态：资源化 URL、HTTP 动词语义、正确的状态码、统一的请求/响应结构。本任务在 Web 基础上实现一套完整的图书资源 CRUD API，覆盖资源设计、状态码语义、分页排序、与 H2 持久化，是参数校验（06）、异常处理（07）、Swagger（08）、Actuator（09）四个后续任务的共同载体。

## 目标

完成本任务后，你将能够：
- 按资源模型设计 REST 端点（集合/单项/子操作）并正确使用 GET/POST/PUT/DELETE
- 为每个场景选择正确的 HTTP 状态码（200/201/204/400/404/409）
- 实现统一响应包装（code/message/data）与分页响应结构
- 使用 Spring Data JPA（或 JdbcTemplate，写明）完成持久化
- 实现分页（page/size）与排序（sort=field,asc）参数解析
- 用 MockMvc/REST Assured 风格的集成测试验证完整 API 契约

## 功能需求

1. **资源模型 Book**
   - 字段：`id`（Long，自增）、`title`（String，1-100）、`author`（String，1-50）、`priceCents`（Integer，1-1000000）、`publishDate`（LocalDate）、`createdAt`
   - 表 `t_book`（H2 内存库），title+author 唯一
2. **API 端点清单（统一前缀 /api/books）**
   - `POST /api/books`：创建，成功 201 + `Location: /api/books/{id}` + 响应体（完整资源）
   - `GET /api/books/{id}`：命中 200；未命中 404 + `{"code":40400,"message":"book not found","data":null}`
   - `GET /api/books?page=0&size=10&sort=priceCents,asc`：分页 + 排序，返回 `{"code":0,"message":"ok","data":{"content":[...],"page":0,"size":10,"totalElements":N,"totalPages":M}}`
   - `GET /api/books?author=xx`：按作者过滤（与分页可组合）
   - `PUT /api/books/{id}`：全量更新，命中 200；未命中 404
   - `DELETE /api/books/{id}`：命中 204 无响应体；未命中 404
   - `POST /api/books` 重复 title+author：409 + `{"code":40900,"message":"duplicate book"}`
3. **统一响应结构 ApiResponse<T>**
   - 字段 `code`（int，0 成功）、`message`、`data`；错误码规则：400xx 参数、404xx 不存在、409xx 冲突、500xx 系统错误
4. **BookRepository 数据访问**
   - 方案 A：Spring Data JPA（starter-data-jpa + H2），方案 B：JdbcTemplate + 手写分页 SQL，二选一写明
   - `Page<Book> findByAuthorContaining(String author, Pageable pageable)`（方案 A）或等价 SQL（方案 B）
5. **分页参数默认值与上限**
   - page 默认 0、size 默认 10、size 上限 100（超出取 100 并在 message 提示 capped）
6. **api-examples.md**
   - 每个端点的 curl 命令 + 请求/响应 JSON 全文示例（含 404/409 案例）

## 输入

- 请求体（POST/PUT）：`{"title":"string(1-100)","author":"string(1-50)","priceCents":"int(1-1000000)","publishDate":"yyyy-MM-dd"}`
- 分页参数：`page`（0 起，int >= 0）、`size`（1-100）、`sort`（字段名,asc|desc，仅允许 priceCents/publishDate/createdAt）
- 过滤参数：`author`（String，0-50 字符，模糊匹配）
- id：路径中的正整数

## 输出

- POST 成功：201 + Location 头 + `{"code":0,"message":"ok","data":{"id":1,"title":"...","author":"...","priceCents":9900,"publishDate":"2024-01-01","createdAt":"..."}}`
- GET 单个命中：200 + 上述 data 结构
- GET 列表：200 + 分页结构（content/page/size/totalElements/totalPages）
- 未命中：404 + `{"code":40400,...}`；重复创建：409 + `{"code":40900,...}`；非法 JSON：400 + `{"code":40000,...}`
- DELETE 命中：204 且响应体为空
- size>100：实际返回 size=100，message 含 "capped to 100"

## 约束

1. JDK 17+，Spring Boot 3.2+，Maven 构建；持久化方案二选一并写明（推荐 Spring Data JPA，H2 内存库）
2. Controller 不直接返回 Entity（避免懒加载与契约泄漏）：响应 DTO（BookResponse）与请求 DTO（BookCreateRequest/BookUpdateRequest）分离
3. 状态码必须语义正确：禁止全 200 包 code 的"伪 REST"（统一结构指响应体包装，HTTP 状态码必须真实）
4. 本任务禁止使用 @Valid（参数校验逻辑仅手工最小化，完整校验是 06 任务）、禁止 @ControllerAdvice（07 任务）
5. 唯一冲突必须由数据库唯一约束触发（依赖 DuplicateKeyException 或 DataIntegrityViolationException），不允许先查后插

## 性能要求

单条 GET 在 10000 条种子数据下 P95 不超过 50ms（本机 H2）；分页查询（size=10）在同等数据量下不超过 100ms；连续 500 次 POST 不超过 5 秒。

## 异常情况

1. 请求 JSON 语法错误：400 + code=40000
2. id 不存在（GET/PUT/DELETE）：404 + code=40400
3. title+author 重复：409 + code=40900（由唯一约束异常翻译而来）
4. 非法分页参数（page=-1、size=0）：400 + code=40001，message 含参数名
5. 非法排序字段（sort=hack,asc）：400 + code=40002，禁止将用户输入直接拼入 SQL（方案 B 时用白名单校验）

## 验收标准

1. 7 个端点全部按契约工作（状态码、Location、响应结构）
2. 分页与排序正确（sort=priceCents,asc 与 desc 两种断言）
3. author 过滤与分页组合正确
4. 404/409/400 的响应体符合统一结构与错误码规则
5. DELETE 返回 204 且无响应体
6. api-examples.md 中每个 curl 示例可复制执行且结果与描述一致
7. `mvn test` 全部通过

## 测试要求

1. 正常场景：创建-查询-更新-删除闭环、分页三态（首页/中间页/超界页）
2. 边界场景：title 恰 100 字符、priceCents=1、size=100、page 超界返回空 content
3. 异常场景：404/409/400 三类错误码断言（jsonPath）
4. 排序场景：priceCents、publishDate、createdAt 三字段正逆序
5. 幂等场景：PUT 连续两次同请求结果一致；POST 重复 409
6. 集成测试用 @SpringBootTest(RANDOM_PORT) + TestRestTemplate 或 MockMvc，写明选择

## 交付要求

```
16-spring-boot/05-rest-api/
├── pom.xml
├── api-examples.md
├── src/main/java/demo/rest/
│   ├── RestApiApplication.java
│   ├── controller/BookController.java
│   ├── service/BookService.java
│   ├── repository/BookRepository.java        # 方案 A
│   ├── repository/BookDao.java               # 方案 B（二选一交付）
│   ├── entity/Book.java
│   ├── dto/BookCreateRequest.java
│   ├── dto/BookUpdateRequest.java
│   ├── dto/BookResponse.java
│   ├── dto/ApiResponse.java
│   └── exception/BusinessException.java       # 带 code 字段的业务异常基类
├── src/main/resources/
│   ├── application.yml
│   └── schema.sql / data.sql                  # 方案 B 或种子数据
└── src/test/java/demo/rest/
    ├── BookCrudIntegrationTest.java
    ├── BookPageSortTest.java
    └── BookErrorContractTest.java
```

## 提示

- 状态码语义是 REST 的骨架：201 配 Location、204 无 body、409 给唯一冲突——评审 API 时首先看这些
- "统一响应体 + 真实状态码"并不矛盾：body 的 code 是业务错误码，HTTP 状态码是传输层语义，两者各管一层
- 先查后插的重复检查有竞态，唯一约束 + 异常翻译才是可靠方案，这正是 09 任务异常翻译思想的延续
- DTO 与 Entity 分离不是形式主义：它同时解决契约稳定性、字段暴露、序列化循环三个问题
- 分页上限（size capped）是自我保护：没有它，一次 size=100000 的请求就能打挂接口
