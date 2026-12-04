# Web 基础

## 学习目标
- 用 spring-boot-starter-web 启动内嵌 Tomcat 并自定义端口/上下文路径
- 使用 @RestController、@GetMapping/@PostMapping/@PathVariable/@RequestParam/@RequestHeader 接收请求
- 理解 DispatcherServlet 分发流程并定位 HandlerMapping/HandlerAdapter 在链路中的位置
- 区分 @ResponseBody、ResponseEntity 与直接返回对象的响应方式
- 使用 HttpMessageConverter（Jackson）完成 JSON 序列化，并验证 Content-Type 协商
- 用 MockMvc 与 curl 两种方式验证接口行为
