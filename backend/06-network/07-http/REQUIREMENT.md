# HTTP

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

HTTP 是后端服务最核心的应用层协议，REST API、微服务间调用、网关转发都构建其上。理解请求方法、报文结构、状态码与连接管理，是学习 Spring MVC、RESTful 设计与接口排障的基础。

本任务通过抓包解析真实报文并手写一个极简 HTTP 服务器，彻底搞懂 HTTP 报文的每个字节。

## 目标

完成本任务后，你将能够：
- 默写 HTTP 请求与响应报文的结构
- 常用方法（GET/POST/PUT/DELETE）与状态码（200/301/404/500）的含义与使用
- 解释 Content-Type、Content-Length、Connection 等关键头字段
- 手写一个能响应静态内容的极简 HTTP 服务器

## 功能需求

1. **报文解析器（HttpParser.java）**
   - `HttpRequest parse(byte[] raw)`：解析请求报文为方法、路径、版本、头部 Map、体
   - `String buildResponse(int status, String body, String contentType)`：构造合规响应报文
2. **极简 HTTP 服务器（TinyHttpServer.java）**
   - 监听 8080，支持 GET：返回指定目录下文件内容，路径 / 返回 index.html
   - 正确设置 Content-Type（html/text/css/js/json 至少五种）、Content-Length
   - 不存在的路径返回 404 页面
3. **抓包对照实验**
   - curl -v 请求自建服务器，把实际报文与解析器输出对照记录

## 输入

- parse 输入：完整请求报文字节（含 CRLF）
- 服务器输入：浏览器或 curl 的 GET 请求

## 输出

- 解析后的结构化字段；构造的响应报文含状态行、头、体
- 浏览器访问能看到文件内容

## 约束

1. 使用 Java 8 或更高版本，基于 ServerSocket 手写，禁止使用 com.sun.net.httpserver 与任何 Web 框架
2. HTTP/1.1 语法，支持 Connection: close 即可，不要求 keep-alive 复用
3. 静态目录限定在 workspace 下，防目录穿越

## 性能要求

- 串行处理 100 次请求耗时低于 2 秒

## 异常情况

- 报文不完整（无 CRLFCRLF）时阻塞等待或返回 400（写明选择）
- 不支持的返回 501；路径含 .. 时返回 403
- 读取文件失败返回 500 并记录日志

## 验收标准

1. 解析器对 curl 抓到的真实请求字段全部正确
2. 浏览器与 curl -v 访问均返回正确内容与状态码
3. Content-Type 至少正确区分 html/css/js/json/txt
4. .. 穿越返回 403，404/501 行为符合约定
5. 编译运行无错误

## 测试要求

1. 解析器：无 body 的 GET、带 JSON body 的 POST、带多值头的请求
2. 服务器：存在/不存在文件、各类扩展名 Content-Type、路径穿越
3. 用 curl -v --http1.0 与 http1.1 各请求一次对比响应差异

## 交付要求

1. `HttpParser.java`、`TinyHttpServer.java`
2. `http-notes.md` 含报文结构笔记与抓包对照记录
3. 附启动与 curl 验证命令

## 提示

- 报文头部与 body 之间以 CRLFCRLF 分隔，先按此切分再逐行解析
- 状态行格式：HTTP/1.1 404 Not Found，注意头之后要空一行再接 body
- 目录穿越判断先把路径规范化再检查前缀
- curl -v 输出的 > 与 < 分别是请求与响应报文
