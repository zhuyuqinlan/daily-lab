# 参数校验

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

REST API 的健壮性始于入口校验。Spring Boot 3.x 通过 spring-boot-starter-validation 集成 Bean Validation（Jakarta Validation 3.0，Hibernate Validator 实现）：在 DTO 上声明约束注解，Controller 参数加 @Valid 即自动校验，失败抛 MethodArgumentNotValidException。掌握内置注解、分组校验与自定义校验器，是接口质量的底线工程。

本任务为 05 任务的图书 API 补上完整参数校验体系。

## 目标

完成本任务后，你将能够：
- 引入 spring-boot-starter-validation 并在 @RequestBody/@RequestParam/@PathVariable 上启用校验
- 熟练使用 @NotNull/@NotBlank/@Size/@Min/@Max/@Past/@Pattern/@Positive 等内置注解
- 实现分组校验（Create 与 Update 两组约束不同）
- 实现自定义校验注解（类级与方法级）与跨字段校验
- 自定义 400 错误响应结构（本任务内允许一个局部 @ExceptionHandler，全局方案在 07 任务展开）
- 校验 List<DTO> 批量请求体（@Valid 容器元素校验）

## 功能需求

1. **依赖与启用**
   - pom 增加 `spring-boot-starter-validation`；Controller 的 @RequestBody 参数标注 @Valid
2. **BookCreateRequest（Create 分组约束）**
   - `@NotBlank(message = "title 不能为空") @Size(max = 100) String title`
   - `@NotBlank @Size(min = 1, max = 50) String author`
   - `@NotNull @Min(1) @Max(1000000) Integer priceCents`
   - `@NotNull @Past LocalDate publishDate`
3. **BookUpdateRequest（Update 分组）**
   - id 必填（@NotNull @Positive），其余字段全部可选但提供时受相同范围约束（组接口 `CreateValidation`/`UpdateValidation`）
4. **自定义校验器**
   - `@Isbn`（方法级/字段级）：校验 13 位 ISBN（去横线后 13 位数字且校验位正确），实现 `ConstraintValidator<Isbn, String>`，错误消息含实际值
   - `@DateRange`（类级）：校验 `publishDate` 不晚于 `nextPublishDate`（跨字段），错误消息含两个字段名
5. **批量接口**
   - `POST /api/books/batch`：@RequestBody `@NotEmpty List<@Valid BookCreateRequest>`，任一元素校验失败整体 400
6. **400 响应结构（校验专用）**
   - `{"code":40001,"message":"validation failed","data":[{"field":"title","rejectedValue":"","message":"title 不能为空"}]}`，多个违规全部返回（非首个即止）
7. **Query/Path 参数校验**
   - Controller 类上 @Validated，`GET /api/books?minPrice=xx` 的 @RequestParam @Min(0) int minPrice 失败抛 ConstraintViolationException，处理为 400

## 输入

- POST /api/books 请求体：见 05 任务字段，新增可选字段 `isbn`（String，符合 13 位校验则通过）
- 批量请求体：JSON 数组，长度 1-100
- 查询参数：`minPrice`（int >= 0）、`page`、`size`（沿用 05 任务）
- publishDate：`yyyy-MM-dd`，必须晚于今天-1（@Past）
- 分组：创建走 CreateValidation，更新走 UpdateValidation

## 输出

- 校验通过：正常进入业务逻辑（201/200）
- 校验失败：400 + 统一结构，data 数组按字段名列出全部违规，rejectedValue 为实际传入值
- ISBN 错误：`{"field":"isbn","rejectedValue":"978-3-16-148410-1","message":"ISBN 校验失败: 978-3-16-148410-1"}`
- 跨字段错误：field 为 `publishDate,nextPublishDate`
- 批量中第 3 个元素违规：data 中该元素违规项的 field 带 `[2].title` 前缀
- @Past 违规（未来日期）：`{"field":"publishDate","message":"必须是过去的日期"}` 类语义

## 约束

1. JDK 17+，Spring Boot 3.2+，jakarta.validation + hibernate-validator（starter 自带），Maven 构建
2. 校验注解必须声明在 DTO 字段上（或 record 组件上，二选一写明），Controller 内禁止写 if 校验重复逻辑（手工校验仅允许业务规则如唯一性）
3. 自定义校验器必须无状态（ConstraintValidator 实现不得有实例可变字段）
4. 400 响应结构中的 code/message 与 05 任务错误码规则一致（40001 为校验失败）
5. 分组校验必须用 `@Validated(CreateValidation.class)` 显式指定，禁止两组共用一套约束

## 性能要求

校验本身对接口延迟的增量不超过 5ms（10000 次含 ISBN 校验的 POST 总耗时与不含时差距在 10% 以内）；批量 100 个对象的校验不超过 20ms。

## 异常情况

1. MethodArgumentNotValidException（@RequestBody 失败）：400 + data 数组，必须聚合全部违规（默认异常只含首个，需自行收集）
2. ConstraintViolationException（@RequestParam/@PathVariable 失败）：400 + 单项违规结构
3. HttpMessageNotReadableException（JSON 语法错误）：400 + code=40000（区别于校验失败 40001）
4. 批量数组为空：@NotEmpty 违规，400
5. 自定义校验器抛运行时异常：500 而非 400（校验器内部错误不应伪装成用户错误），需验证

## 验收标准

1. Create 请求缺 title/priceCents=null/priceCents=0 三种违规均 400 且消息符合注解定义
2. Update 请求仅 id 与 title 提供时通过（可选字段语义正确）
3. @Isbn 对正确 ISBN 通过、校验位错误被拒
4. 类级 @DateRange 对跨字段矛盾（publishDate 晚于 nextPublishDate）返回 400
5. 批量请求部分违规时整体 400，field 带索引前缀
6. 400 响应 data 数组包含全部违规项而非首个
7. `mvn test` 全部通过

## 测试要求

1. 正常场景：各端点合法输入通过、正确 ISBN 通过
2. 边界场景：title 恰 100 字符、priceCents=1 与 1000000、ISBN 全 0 但校验位正确
3. 异常场景：七种内置注解违规各至少一例、跨字段违规、批量索引前缀、Query 参数越界
4. 分组场景：同一 DTO 在 Create/Update 两组下的不同约束结果
5. 聚合场景：一次请求 3 个字段同时违规，data 长度为 3
6. 测试断言 jsonPath 走到 data[].field 与 message，不依赖状态码 400 单一断言

## 交付要求

```
16-spring-boot/06-validation/
├── pom.xml                                    # 增加 spring-boot-starter-validation
├── src/main/java/demo/validation/
│   ├── ValidationDemoApplication.java
│   ├── controller/BookValidatedController.java   # 含 batch 端点
│   ├── dto/BookCreateRequest.java
│   ├── dto/BookUpdateRequest.java
│   ├── dto/BatchBookRequest.java
│   ├── validation/Isbn.java
│   ├── validation/IsbnValidator.java
│   ├── validation/DateRange.java
│   ├── validation/DateRangeValidator.java
│   ├── validation/group/CreateValidation.java
│   ├── validation/group/UpdateValidation.java
│   └── advice/ValidationExceptionHandler.java    # 本任务局部 @ExceptionHandler
├── src/main/resources/application.yml
└── src/test/java/demo/validation/
    ├── BuiltInConstraintTest.java
    ├── CustomValidatorTest.java
    ├── GroupValidationTest.java
    └── BatchValidationTest.java
```

## 提示

- @NotNull（非 null）、@NotEmpty（非 null 且非空容器）、@NotBlank（非 null 且含非空白字符）三兄弟的适用对象完全不同，选错是最高频错误
- @RequestBody 的校验失败抛 MethodArgumentNotValidException，而 @RequestParam 抛 ConstraintViolationException——后者需要类级 @Validated 才生效
- Hibernate Validator 的默认消息可以覆盖，但错误消息里带上 rejectedValue 能省大量排查时间
- 自定义注解的 value 要支持 groups 与 payload 属性（规范要求），写完整才算合格
- record + 校验注解时，注解要标在 record 组件上（会传播到字段），注意 @Valid 级联写法略有差异
