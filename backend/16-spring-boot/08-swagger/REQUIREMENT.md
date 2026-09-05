# Swagger

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

API 文档的维护成本随接口数量线性增长，springdoc-openapi 通过扫描代码与注解自动生成 OpenAPI 3 文档并提供 Swagger UI，让文档与代码同源演进。掌握它包括：注解描述接口、DTO 注解生成 Schema、全局安全定义、以及生产环境关闭文档的开关策略。

本任务为 05/07 任务的图书 API 补全 OpenAPI 文档体系。

## 目标

完成本任务后，你将能够：
- 集成 springdoc-openapi 并访问 /v3/api-docs 与 /swagger-ui.html
- 用 @Tag/@Operation/@Parameter/@ApiResponse 描述 Controller
- 用 @Schema 描述 DTO 字段（示例值、约束、必填），让文档即契约
- 配置文档分组（GroupedOpenApi）与全局信息（标题、版本、联系人）
- 为文档添加 Bearer 认证定义（SecurityScheme）并在 UI 中调试
- 通过配置项控制文档开关与排序，理解生产关闭策略

## 功能需求

1. **依赖与基础访问**
   - 引入 `springdoc-openapi-starter-webmvc-ui`（2.x），启动后可访问 `/v3/api-docs`（JSON）与 `/swagger-ui/index.html`
2. **Controller 注解（BookController）**
   - 类上 `@Tag(name = "图书管理", description = "图书 CRUD API")`
   - 每个方法 `@Operation(summary, description)`；`@ApiResponse(responseCode = "404", ...)` 与 `@ApiResponse(responseCode = "409", ...)` 标注错误分支
   - 分页参数用 `@Parameter(description = "页码，从 0 开始", example = "0")` 描述
3. **DTO Schema（BookCreateRequest/BookResponse）**
   - `@Schema(description = "书名", example = "深入理解计算机系统", requiredMode = RequiredMode.REQUIRED, maxLength = 100)`
   - BookResponse 的只读字段标 `accessMode = Schema.AccessMode.READ_ONLY`
4. **OpenAPI 全局配置（OpenApiConfig 类）**
   - `@Bean OpenAPI customOpenAPI()`：标题 `demo-api`、版本 `1.0.0`、联系人邮箱
   - SecurityScheme：`type = SECURITY_SCHEME_TYPE_APIKEY` 或 HTTP Bearer（二选一写明），应用于全部接口
   - `@Bean GroupedOpenApi` 两个分组：`books`（路径 /api/books/**）与 `demo`（路径 /demo/**）
5. **配置项（application.yml）**
   - `springdoc.api-docs.path=/api-docs`（自定义路径）
   - `springdoc.swagger-ui.operations-sorter=method`、`springdoc.swagger-ui.tags-sorter=alpha`
   - `springdoc.enabled=false` 时全部文档端点 404（生产关闭开关）
6. **swagger-notes.md**
   - OpenAPI 3 结构速记（paths/components/servers）、注解与文档字段映射表、生产开关策略说明

## 输入

- 请求路径：05 任务全部端点（/api/books 系列）与 07 任务的 /demo/exceptions 系列
- 注解元数据：summary/description/example 等字符串，中文
- 配置项：如上 application.yml 三组

## 输出

- `/v3/api-docs`：合法 OpenAPI 3.1 JSON，包含 openapi、info、paths、components 字段；books 分组仅含 /api/books/** 路径
- Swagger UI 可交互：/books 分组可见 7 个操作，demo 分组可见异常演示端点
- POST /api/books 的 requestBody Schema 含 title（required=true）与 example 值
- 404/409 两个响应分支出现在文档 responses 中
- Bearer Auth 按钮出现在 UI 右上角，点击可输入 token
- springdoc.enabled=false 后 `/api-docs` 与 `/swagger-ui/index.html` 均返回 404

## 约束

1. JDK 17+，Spring Boot 3.2+，springdoc-openapi-starter-webmvc-ui 2.x，Maven 构建
2. 注解必须描述到每个端点（summary 非空）与每个请求/响应 DTO 的关键字段（5 个以上），禁止零注解裸奔
3. 分组必须用 GroupedOpenApi 而非多个 OpenAPI Bean 混写
4. 示例值必须真实可执行（example 值能直接在 UI 中 Try it out 成功）
5. 禁止手写静态 openapi.json 文件冒充生成结果

## 性能要求

文档 JSON 生成耗时不超过 1 秒（启动后首次请求）；Swagger UI 首页加载不超过 3 秒（本机）。文档端点不参与业务性能预算。

## 异常情况

1. 依赖缺失时访问 /v3/api-docs：404，需在 notes 中说明识别方法（区分"文档关闭"与"未集成"）
2. 注解的 responseCode 与实际返回状态码不一致：文档误导，测试中比对 @ApiResponse 声明与控制器真实行为
3. DTO 使用 record 且字段名与序列化名不一致（@JsonProperty）：Schema 字段名应与实际 JSON 一致，需验证
4. springdoc.enabled=false 时 @Operation 注解残留：不影响运行，仅文档不可见，验证业务接口正常
5. 两个分组路径重叠：同一端点出现在两个分组，需在 notes 说明重叠策略

## 验收标准

1. /v3/api-docs 返回合法 OpenAPI JSON（openapi 字段 3.1.x 或 3.0.x，写明版本）
2. 两个分组正确分流路径
3. 每个端点 summary 非空，404/409 响应分支已文档化
4. DTO Schema 含 example 与 requiredMode，UI 的 Try it out 用默认示例值可成功执行
5. SecurityScheme 配置生效，UI 出现认证入口
6. springdoc.enabled=false 后文档端点 404 且业务接口不受影响
7. `mvn test` 全部通过

## 测试要求

1. 正常场景：/api-docs JSON 结构断言（paths 含 /api/books、components 含 BookCreateRequest）
2. 分组场景：/api-docs/books 与 /api-docs/demo 各自路径范围
3. 注解场景：title 字段 required=true、example 非空断言
4. 开关场景：springdoc.enabled=false 时文档端点 404、业务端点 200
5. 一致性场景：@ApiResponse 声明的状态码集合与测试实测状态码集合一致
6. JSON 断言用 JsonPath/自选工具，不依赖 UI 截图

## 交付要求

```
16-spring-boot/08-swagger/
├── pom.xml                                    # springdoc-openapi-starter-webmvc-ui
├── swagger-notes.md
├── src/main/java/demo/openapi/
│   ├── OpenApiDemoApplication.java
│   ├── config/OpenApiConfig.java
│   ├── controller/BookDocController.java          # 完整注解的图书 API
│   ├── controller/ExceptionDemoDocController.java # 异常演示端点
│   └── dto/BookCreateRequest.java
│   └── dto/BookResponse.java
├── src/main/resources/application.yml         # springdoc.* 配置
└── src/test/java/demo/openapi/
    ├── OpenApiDocsStructureTest.java
    ├── GroupedOpenApiTest.java
    └── SpringdocDisabledTest.java
```

## 提示

- springdoc 与 springfox 已是两个时代，Spring Boot 3 只能用 springdoc 2.x，注意依赖名里带 starter-webmvc-ui
- 文档的价值在"能直接执行"：example 随手写个 abc 会让 Try it out 全红，示例值要过校验逻辑
- GroupedOpenApi 的 pathsToMatch 是 Ant 风格路径，分组是治理大型 API 面的第一手段
- SecurityScheme 只解决"UI 里能填 token"，真正的鉴权由 Spring Security 完成，两者别混淆
- springdoc.enabled=false 是最简单的生产关闭方式；更细粒度的方案是 profile 化配置文档分组
