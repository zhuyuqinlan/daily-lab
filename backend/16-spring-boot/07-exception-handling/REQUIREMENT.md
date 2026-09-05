# 异常处理

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

生产 API 不能把堆栈直接抛给调用方。Spring MVC 提供三层异常处理机制：Controller 局部 @ExceptionHandler、@ControllerAdvice/@RestControllerAdvice 全局处理、以及 Bottom-line 的 ErrorController（/error 端点）。合理的异常体系 = 业务异常分类 + 全局翻译 + 统一错误码，这是 05/06 两个任务的收口。

本任务建立全局异常处理体系，覆盖业务异常、框架异常、兜底异常三层翻译，并统一日志规范。

## 目标

完成本任务后，你将能够：
- 用 @RestControllerAdvice + @ExceptionHandler 建立全局异常翻译层
- 设计业务异常基类（带错误码）与若干子类，实现异常到 HTTP 状态码/错误码的映射
- 处理框架异常：404（NoResourceFoundException）、405、415、400（校验与消息转换）
- 自定义 ErrorController 替换默认 /error 白板响应
- 区分可预期异常（记 WARN 不打堆栈）与未知异常（记 ERROR 全堆栈）
- 说明 @Order 对多个 @ControllerAdvice 的选择顺序影响

## 功能需求

1. **异常体系（exception 包）**
   - `abstract class ApiException extends RuntimeException`：字段 `int httpStatus`、`String code`（如 BIZ-404）
   - 子类 `BookNotFoundException`（404/BIZ-404）、`DuplicateBookException`（409/BIZ-409）、`InsufficientStockException`（422/BIZ-422）
2. **GlobalExceptionHandler（@RestControllerAdvice）**
   - `@ExceptionHandler(ApiException.class)`：按异常携带的 httpStatus/code 输出 `{"code":"BIZ-404","message":"book not found","data":null}`，日志级别 WARN 不打印堆栈
   - `@ExceptionHandler(MethodArgumentNotValidException.class)`：400 + code=VALID-400 + 违规字段数组（复用 06 任务结构）
   - `@ExceptionHandler(HttpMessageNotReadableException.class)`：400 + code=JSON-400，message 含解析失败位置提示
   - `@ExceptionHandler(NoResourceFoundException.class)`：404 + code=URL-404
   - `@ExceptionHandler(HttpRequestMethodNotSupportedException.class)`：405
   - `@ExceptionHandler(HttpMediaTypeNotSupportedException.class)`：415
   - `@ExceptionHandler(Exception.class)`：500 + code=SYS-500 + 通用消息 "internal error"，日志 ERROR 含完整堆栈，响应体不泄露内部信息
3. **自定义 ErrorController**
   - 实现 `ErrorController` 接口，映射 `/error`：转发到这里的错误（未被 ExceptionHandler 覆盖的，如 Filter 层异常）输出 `{"code":"ERR-xxx","message":"...","status":...}`，禁止输出 Whitelabel 页面
4. **触发用 Controller（DemoExceptionController）**
   - `GET /demo/exceptions/book`：抛 BookNotFoundException
   - `GET /demo/exceptions/duplicate`：抛 DuplicateBookException
   - `POST /demo/exceptions/stock`：抛 InsufficientStockException
   - `GET /demo/exceptions/boom`：抛 IllegalStateException 模拟未知异常
5. **AdviceOrderExperiment**
   - 定义两个 @ControllerAdvice（@Order(1) 处理 IllegalState、@Order(2) 处理 Exception），验证更精确匹配优先于 Order（记录实验结论）
6. **error-handling-notes.md**
   - 异常处理三层机制（局部/全局/ErrorController）的作用域与优先级笔记 + 本工程异常到响应的映射表

## 输入

- DemoExceptionController 各端点无业务参数（GET）或任意 JSON 体（POST）
- 业务异常入参：BookNotFoundException("book-999") 之类资源标识
- 请求错误输入：非法 JSON 体、错误方法（对 POST 端点发 GET）、错误 Content-Type

## 输出

- BookNotFoundException：HTTP 404 + `{"code":"BIZ-404","message":"book-999 not found","data":null}`
- InsufficientStockException：HTTP 422 + BIZ-422
- 未知异常：HTTP 500 + `{"code":"SYS-500","message":"internal error","data":null}`，日志含堆栈，响应不含堆栈
- 校验失败：400 + VALID-400 + 违规数组
- Filter 层异常或转发 /error：JSON 响应，无 Whitelabel HTML
- 日志行规范：`[WARN] BIZ-404 book-999 not found`（无堆栈）/ `[ERROR] unhandled exception`（有堆栈）

## 约束

1. JDK 17+，Spring Boot 3.2+，spring-boot-starter-web，Maven 构建
2. 全局处理器必须覆盖上表 7 类异常，且 Exception.class 兜底处理器必须存在
3. 500 响应体禁止包含异常类名、堆栈、SQL 片段等内部信息（可配置 `server.error.include-*` 验证默认泄露面）
4. 业务异常禁止被兜底 Exception 处理器捕获（HandlerExceptionResolver 对具体类型的优先匹配），需实验证明
5. error-handling-notes.md 必须包含 @Order 与精确匹配优先级的实测结论

## 性能要求

无特殊性能要求，重点在于理解处理链路；异常路径单次请求处理不超过 50ms；500 异常的堆栈打印不得使接口延迟超过 200ms。

## 异常情况

1. 业务异常（三类）：精确映射各自状态码与错误码
2. 未知 RuntimeException：兜底 500，日志 ERROR 带堆栈，响应体无内部信息
3. Filter/转发到 /error 的异常：自定义 ErrorController 输出 JSON
4. 多个 Advice 都能处理同一异常：精确匹配优先；同精度时 @Order 小者胜出，实验记录
5. ExceptionHandler 自身抛异常：验证结果（容器会记录并返回 500），在 notes 中说明处理器必须自身健壮

## 验收标准

1. 7 类异常全部返回约定状态码与错误码（测试逐一断言）
2. 业务异常日志 WARN 无堆栈，未知异常日志 ERROR 有堆栈（通过 appender 或日志文件断言）
3. 500 响应体不含任何堆栈/类名信息
4. /error 端点输出 JSON，无 Whitelabel 页面
5. 精确匹配优先于 @Order 的结论有实验数据
6. 校验失败复用 06 任务的 data 数组结构
7. `mvn test` 全部通过

## 测试要求

1. 正常场景：三类业务异常各自的映射断言
2. 边界场景：异常消息为空、code 相同但 status 不同的两个异常
3. 异常场景：未知异常 500、非法 JSON 400、405、415、URL 404
4. 日志场景：使用 OutputCaptureExtension 或自定义 appender 断言日志级别与堆栈有无
5. Advice 场景：@Order 与精确匹配的两组对照
6. 全部测试用 MockMvc 或 TestRestTemplate，断言 status + jsonPath(code/message)

## 交付要求

```
16-spring-boot/07-exception-handling/
├── pom.xml
├── error-handling-notes.md
├── src/main/java/demo/errorhandling/
│   ├── ExceptionHandlingDemoApplication.java
│   ├── exception/ApiException.java
│   ├── exception/BookNotFoundException.java
│   ├── exception/DuplicateBookException.java
│   ├── exception/InsufficientStockException.java
│   ├── advice/GlobalExceptionHandler.java
│   ├── advice/LowOrderAdvice.java              # @Order 实验
│   ├── advice/HighOrderAdvice.java
│   ├── error/JsonErrorController.java
│   └── controller/DemoExceptionController.java
├── src/main/resources/application.yml          # server.error.include-* 配置
└── src/test/java/demo/errorhandling/
    ├── ApiExceptionMappingTest.java
    ├── FrameworkExceptionTest.java
    ├── ErrorControllerTest.java
    └── AdviceOrderTest.java
```

## 提示

- 处理优先级：方法内 try-catch > Controller 局部 @ExceptionHandler > @ControllerAdvice（按精确度与 Order）> ErrorController
- 业务异常携带状态码的设计让全局处理器"零 if 分发"：新增业务异常只需继承基类
- server.error.include-stacktrace 等 include-* 属性决定默认 /error 的信息泄露面，生产应逐一审视
- 拦截器/Filter 层的异常不进 @ExceptionHandler（还没到 MVC 处理链），会走 /error——这是三层机制的分界线
- 日志规范的另一半是"可预期异常不打堆栈"，WARN + 错误码即可检索，堆栈留给真正的 BUG
