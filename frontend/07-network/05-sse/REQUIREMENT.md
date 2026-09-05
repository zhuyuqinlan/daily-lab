# SSE

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

SSE（Server-Sent Events）是单向服务器推送的轻量方案：纯 HTTP、文本流、自动重连。比 WS 简单一个数量级，适合"服务器说、客户端听"的场景（进度/通知/流式 AI 回答）。

## 目标
完成本任务后，你将能够：
- 实现 SSE 服务端（响应格式/事件类型/重连语义）
- 使用 EventSource 客户端（事件监听/重连/关闭）
- 处理 SSE 的鉴权与跨域
- 判断 SSE 与 WS 的适用边界

## 功能需求
1. **SSE 服务端（server-sse.js）**
   - /events 流：正确响应头（text/event-stream/no-cache）；data/event/id 字段；注释行（心跳: keepalive）
   - 多事件类型（update/notice）；消息 id 支持 Last-Event-ID 补发
2. **客户端（sse-client.ts）**
   - EventSource 使用：onmessage/addEventListener(自定义事件)/onerror 与自动重连观察
   - 关闭语义（显式 close 阻止重连）；Last-Event-ID 的续传验证
3. **实验（sse-lab.md）**
   - 重连机制验证（服务重启后自动重连+id 续传——服务端记录收到的 Last-Event-ID）
   - 鉴权限制实验：EventSource 不支持自定义头→用 cookie 或 token query 的取舍记录
   - 跨域 SSE 的 CORS 配置
4. **实战：菜谱"烹饪进度流"**
   - 模拟长任务进度推送（进度条 UI 更新）——LLM 流式回答的同款模式
5. **选型落地**
   - 更新 04 的 ws-vs-sse.md：补 SSE 实测维度（自动重连/兼容性/代理友好）

## 输入
- 本地服务与菜谱站

## 输出
- 双端实现、实验记录、进度流接入

## 约束
1. 响应头三件套必须正确（content-type/charset/no-cache）
2. 消息 id 服务端递增、客户端断线续传闭环验证
3. 心跳注释行实现（代理超时防护）

## 性能要求
- 推送延迟 ≤20ms（本地）；断线重连 ≤3 秒

## 异常情况
- 响应被代理缓冲（Nginx X-Accel-Buffering）的讨论
- EventSource 的 6 连接限制（HTTP/1.1）记录——h2 下解除
- 事件名大小写与监听匹配问题

## 验收标准
1. 服务端流格式正确（头/字段/心跳）
2. 自动重连+Last-Event-ID 续传闭环验证
3. 三种事件类型监听可用
4. 进度流 UI 接入演示
5. 选型对比更新且有实测支撑

## 测试要求
1. 断线续传时序记录
2. 响应头验证
3. 进度条演示

## 交付要求
1. `server-sse.js`、`sse-client.ts`、进度流接入
2. `sse-lab.md`
3. 选型文档更新

## 提示
- SSE 的哲学："单向就别上双向"——服务器推、客户端收，纯 HTTP 就够，重连都是白送的
- id + Last-Event-ID 是 SSE 的"断点续传"：断线重连从最后一条接着推——这个细节让它生产可用
- 心跳注释行（`: ping`）防代理杀连接：沉默的长连接会被中间设备当死链
- LLM 流式回答就是把 SSE 用到极致的案例：token 逐个推，打字机效果的原生燃料
