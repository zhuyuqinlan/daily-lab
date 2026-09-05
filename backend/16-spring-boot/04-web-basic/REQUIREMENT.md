# Web 基础

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

spring-boot-starter-web 一键获得内嵌 Tomcat + Spring MVC + Jackson。作为 Web 基础的第一站，需要理解内嵌容器与部署式容器的差异、DispatcherServlet 的请求分发链路、@Controller/@RestController 与 @RequestMapping 系注解的映射规则，以及 HTTP 状态码与消息转换器（HttpMessageConverter）的角色。

本任务搭建 Web 应用骨架，实现多种参数接收方式与响应形态，为 REST API 任务打底。

## 目标

完成本任务后，你将能够：
- 用 spring-boot-starter-web 启动内嵌 Tomcat 并自定义端口/上下文路径
- 使用 @RestController、@GetMapping/@PostMapping/@PathVariable/@RequestParam/@RequestHeader 接收请求
- 理解 DispatcherServlet 分发流程并定位 HandlerMapping/HandlerAdapter 在链路中的位置
- 区分 @ResponseBody、ResponseEntity 与直接返回对象的响应方式
- 使用 HttpMessageConverter（Jackson）完成 JSON 序列化，并验证 Content-Type 协商
- 用 MockMvc 与 curl 两种方式验证接口行为

## 功能需求

1. **WebConfig（application.yml）**
   - `server.port=18080`、`server.servlet.context-path=/demo`、自定义 Jackson：`spring.jackson.default-property-inclusion=non_null`
2. **HelloController 类**
   - `GET /hello`：返回字符串 `"hello, spring boot web"`
   - `GET /hello/{name}`：@PathVariable，返回 `{"greeting": "hello, <name>"}` 对象
   - `GET /hello/query`：@RequestParam(name="kw", required=false, defaultValue="boot")，返回接收到的参数回显
   - `GET /hello/header`：@RequestHeader("User-Agent")，返回 UA 字符串
3. **OrderController 类（POST 与 JSON）**
   - `POST /orders`：@RequestBody 接收 `{"itemName":"book","amountCents":9900}`，返回 `{"orderId":"<uuid>","itemName":"book","amountCents":9900,"status":"CREATED"}`，HTTP 201
   - `GET /orders/{orderId}`：内存 Map 存储，命中返回订单 JSON，未命中返回 404 与 `{"error":"order not found"}`（本任务用 ResponseEntity 手工构造，全局异常处理是 07 任务）
   - `GET /orders/{orderId}/status`：返回 ResponseEntity<Order> 并自定义 Header（X-Order-Status）
4. **ContentNegotiationDemo（同一接口双形态）**
   - `GET /reports/summary`：默认 JSON；携带 Accept: text/plain 时返回纯文本摘要（实现自定义 HttpMessageConverter 或 produces 切换，写明选择）
5. **DispatcherServletNotes.md**
   - 请求到响应的组件链路笔记（DispatcherServlet -> HandlerMapping -> HandlerAdapter -> Controller -> MessageConverter -> 响应），标注每个组件在本工程中的实例（可从 debug 日志取证）

## 输入

- name 路径变量：`String`，1 到 32 字符
- kw 查询参数：`String`，可选，默认 "boot"，长度 0 到 64
- POST /orders 请求体：`Content-Type: application/json`，`{"itemName":"string(1-64)","amountCents":"int 1-10000000"}`
- Accept 头：`application/json`（默认）或 `text/plain`
- orderId：URL 路径中的 UUID 字符串

## 输出

- GET /demo/hello：200，body 为纯文本
- GET /demo/hello/tom：200，`{"greeting":"hello, tom"}`
- POST /demo/orders：201，响应含 orderId（UUID 格式）与 status=CREATED，null 字段不输出（non_null 配置生效）
- GET /demo/orders/{orderId}：命中 200 返回订单 JSON；未命中 404 返回 `{"error":"order not found"}`
- GET /demo/orders/{id}/status：200，响应头含 `X-Order-Status: CREATED`
- Accept: text/plain 请求 /demo/reports/summary：200，Content-Type 为 text/plain

## 约束

1. JDK 17+，Spring Boot 3.2+，spring-boot-starter-web（内嵌 Tomcat 10.x），Maven 构建
2. 本任务显式使用 @RestController 与 ResponseEntity 手工处理错误，禁止引入 @ControllerAdvice（属于 07 任务）
3. 存储用内存 ConcurrentHashMap，禁止引入数据库
4. Jackson null 处理必须通过配置而非注解（验证全局配置生效）
5. README/Notes 中每个组件结论需有日志或断言来源，不接受纯文档描述

## 性能要求

单接口用 MockMvc 或 curl 连续请求 1000 次平均耗时不超过 20ms（本机内存实现）；应用启动不超过 5 秒。

## 异常情况

1. @RequestBody JSON 语法错误：返回 400（默认 HttpMessageNotReadableException 处理），本任务允许默认行为，需记录响应形态
2. itemName 为空字符串或 amountCents 为负：本任务不校验（校验是 06 任务），但 Controller 内手工判空返回 400 + `{"error":"invalid item"}`，验证手工方式与后续注解校验的差异
3. POST 请求缺 Content-Type: application/json：返回 415，验证消息转换器协商失败行为
4. 访问不存在的路径：404（NoHandlerFound 场景），记录默认响应
5. context-path 配置遗漏导致 404：作为常见错误在 README 记录（URL 需带 /demo 前缀）

## 验收标准

1. 应用在 18080 端口、/demo 上下文路径下启动，curl 验证 /demo/hello 返回 200
2. 三种参数接收方式（@PathVariable/@RequestParam/@RequestHeader）行为正确
3. POST /demo/orders 返回 201 与完整 JSON，GET 回查命中
4. 未命中订单返回 404 与错误 JSON，自定义 Header 正常输出
5. Accept 协商产生 JSON 与纯文本两种响应
6. null 字段不序列化的全局配置生效（响应无 null 键）
7. `mvn test` 全部通过

## 测试要求

1. 正常场景：全部端点的 MockMvc 正向断言（状态码 + JSON 路径断言）
2. 边界场景：name 恰 32 字符、kw 缺省值生效、amountCents=1
3. 异常场景：订单未命中 404、JSON 语法错误 400、缺 Content-Type 415
4. 协商场景：Accept 两种取值各一次
5. 集成场景：MockMvc 与 curl 手册各留一份验证命令（README）
6. 测试使用 @SpringBootTest(webEnvironment = MOCK) + MockMvc 或 RANDOM_PORT，写明选择

## 交付要求

```
16-spring-boot/04-web-basic/
├── pom.xml
├── DispatcherServletNotes.md
├── src/main/java/demo/web/
│   ├── WebDemoApplication.java
│   ├── controller/HelloController.java
│   ├── controller/OrderController.java
│   ├── controller/ReportController.java
│   ├── model/Order.java
│   ├── model/Greeting.java
│   ├── model/CreateOrderRequest.java
│   ├── store/OrderStore.java
│   └── converter/SummaryTextConverter.java     # 若选择自定义 Converter 方案
├── src/main/resources/application.yml
└── src/test/java/demo/web/
    ├── HelloControllerTest.java
    ├── OrderControllerTest.java
    └── ContentNegotiationTest.java
```

## 提示

- @RestController = @Controller + @ResponseBody，返回对象直接走 MessageConverter 而非视图解析
- HandlerMapping 决定"谁处理这个请求"，HandlerAdapter 决定"怎么调用它"，加一个 debug 日志就能看到匹配过程
- ResponseEntity 是最细粒度的响应控制：状态码、Header、Body 一次说完；对比返回裸对象理解抽象层次
- Content-Type 协商由消息转换器完成：415 说明"没有任何转换器能处理这个类型"，比 404 更值得排查
- 内嵌容器让应用成为普通 jar：java -jar 即服务，这是与外置 Tomcat war 部署的本质区别
