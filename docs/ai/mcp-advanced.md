---
title: MCP 深入：规范演进、Tasks、Elicitation、OAuth 安全与实战
updated: '2026-12-30'
description: MCP 从 2025-11-25 到 2026-07-28 规范演进全景：Tasks 长任务原语、Elicitation 表单与 URL 模式、OAuth 与 CIMD/XAA 安全、Streamable HTTP 会话管理、MCP Apps/Skills 扩展与 FastMCP 实战。
---

# MCP 深入：规范演进、Tasks、Elicitation、OAuth 安全与实战

基础架构（Host / Client / Server、Tools / Resources / Prompts、stdio 与 Streamable HTTP）请先阅读 [MCP 协议基础](/ai/rag-agent#mcp)。本篇深入 MCP 的高级机制与安全工程，梳理 **2025-11-25 规范**（引入 Tasks、URL 模式征询、CIMD 的一周年大版本）与 **2026-07-28 最新正式规范**（转向无状态核心、多轮往返 MRTR 与官方扩展体系）之间的关键差异——这一点在 2026 年面试中极易被考到，也是工程接入时最大的版本坑。

## 版本演进全景：2025-11-25 与 2026-07-28 {#mcp-version-evolution}

MCP 规范版本以发布日期命名。截至 2026 年底，最新正式规范为 **`2026-07-28`**，而大量企业生产服务和现有客户端仍运行在 **`2025-11-25`**（或更早的 `2025-06-18`）。两个版本在底层通信范式上存在根本差异：

| 维度 | `2025-11-25` 规范（有状态会话代） | `2026-07-28` 规范（无状态核心代，当前 latest） |
| --- | --- | --- |
| 连接初始化 | 必须先发 `initialize` 请求协商 `protocolVersion`，再发 `notifications/initialized` | 移除强制 `initialize` 握手；每次请求在 `_meta` 携带 `io.modelcontextprotocol/protocolVersion` 与 `clientCapabilities`；新增 `server/discover` RPC 查询版本与能力 |
| 会话标识 | 服务端在初始化响应头返回 `Mcp-Session-Id`，后续请求必须携带；客户端可发 `DELETE` 终止会话 | 移除协议级会话与 `Mcp-Session-Id` 请求头，任意请求可打到任意服务实例（无状态）；跨调用状态改用服务端签发的显式句柄作为普通工具参数传递 |
| 服务端主动向客户端发起请求 | 支持反向请求：`elicitation/create`、`sampling/createMessage`、`roots/list`（走独立 SSE 流或长连接回调） | 废弃反向请求回通道，改为**多轮往返 MRTR（Multi Round-Trip Requests）**：服务端返回 `InputRequiredResult`（`resultType: "input_required"`，携带 `inputRequests` 与加密状态 `requestState`），客户端收集答案后重试原请求并带回 `inputResponses` |
| Tasks 长任务原语 | 核心规范内的**实验性**能力（SEP-1686）：请求参数加 `task: {ttl}` 开启任务化；提供 `tasks/get`、`tasks/result`（阻塞等终态）、`tasks/list`、`tasks/cancel` | 从核心规范**移出**并重构为官方扩展 `io.modelcontextprotocol/tasks`（SEP-2663）：由服务端决定是否返回任务句柄（`resultType: "task"`），`tasks/get` 直接返回终态结果，移除 `tasks/result` 与 `tasks/list`，新增 `tasks/update` 提交中途输入 |
| Streamable HTTP 断线恢复 | 支持 SSE `id` 事件 ID + Event Store；客户端断线后通过 HTTP GET 携带 `Last-Event-ID` 请求头重放缺失消息 | 移除 SSE 流恢复与 `Last-Event-ID` 重发机制；客户端关闭 SSE 响应流即视为取消该请求，失败需用新 request ID 重发 |
| 变更通知订阅 | HTTP GET 打开 SSE 流接收 `notifications/tools/list_changed` 等推送 | 移除独立 GET SSE 端点与 `resources/subscribe`，统一用 `subscriptions/listen`（长连接 POST 响应流）显式订阅所需通知类型 |
| URL 模式 Elicitation 配套 | 定义 `URLElicitationRequiredError`（错误码 `-32042`）与完成通知 `notifications/elicitation/complete`（含 `elicitationId`） | 移除 `-32042` 与完成通知，改为在 `InputRequiredResult` 中携带 URL 征询请求，由客户端完成授权后重试原请求获知结果 |

> **工程结论**：写方案、面试或维护生产代码时，必须先确认双方协商的协议版本。`2025-11-25` 的 `tasks/result`、`Last-Event-ID`、`Mcp-Session-Id` 和 `ctx.elicit()` 主动回调在 `2025-11-25` 下完全有效且仍是存量主流，但在 `2026-07-28` 下要么改走 MRTR，要么改为官方扩展。MCP Python SDK 也在此背景下推进 v1（内置 `mcp.server.fastmcp.FastMCP`）到 v2（`FastMCP` 重命名为 `MCPServer`，导入路径迁至 `mcp.server.mcpserver`）的迁移，下文会给出明确版本对照。

## Tasks 长任务原语：异步句柄与持久化跟踪 {#mcp-tasks}

### 为什么普通同步工具调用不够

一个普通 `tools/call` 同步调用：客户端发 HTTP POST → 服务端执行工具 5 分钟 → 返回结果。期间会遇到三层障碍：Nginx/网关默认 60 秒超时掐断连接、HTTP 客户端 read timeout、客户端网络闪断后无法找回那个正在跑的任务（重试又会触发一次重复的全量计算）。

**Tasks（持久化任务）** 把「提交任务」与「获取结果」拆开：服务端接收请求后先持久化任务记录，立刻返回一个可长期保存的 **`taskId` 句柄（durable handle）**，客户端随后按轮询间隔查询状态、在任务中途提供输入，最后拉取结果。任务状态存在数据库/Redis 而非内存连接里，**客户端进程重启、网络重连后依然能凭 `taskId` 找回结果**。

### `2025-11-25` 规范中的 Task 生命周期与状态枚举

`2025-11-25` 规范明确定义了 5 个精确的状态枚举值（注意全部小写 + 下划线拼写）：

| 状态值 | 含义 | 是否为终态（Terminal State） |
| --- | --- | --- |
| `working` | 请求正在处理中（任务创建后初始状态必须是 `working`） | 否 |
| `input_required` | 任务执行中途需要调用方补充输入（例如触发 Elicitation 询问参数或审批） | 否（可转回 `working`） |
| `completed` | 请求成功完成，结果可通过 `tasks/result` 拉取 | 是（终态不可再转移） |
| `failed` | 请求执行失败（工具返回 `isError: true` 或底层请求失败） | 是 |
| `cancelled` | 任务在完成前被取消 | 是 |

状态转移规则：`working` 可转为 `input_required` / `completed` / `failed` / `cancelled`；`input_required` 可转回 `working` 或直接到三个终态；三个终态之间不能再互相转换。

### 能力协商与工具级 `taskSupport`

Tasks 分两层协商，缺一不可：

1. **服务端能力声明**：初始化时在 `capabilities` 中声明支持哪些请求类型可任务化（`tasks.requests.tools.call`），以及是否支持 `tasks.list`、`tasks.cancel`。
   ```json
   {
     "capabilities": {
       "tasks": {
         "list": {},
         "cancel": {},
         "requests": { "tools": { "call": {} } }
       }
     }
   }
   ```
2. **单个工具声明 `execution.taskSupport`**：在 `tools/list` 返回的 Tool 对象里：
   - `"forbidden"`（或未填写时的默认值）：禁止任务化调用；客户端强行发 `task` 参数时服务端应返回 `-32601`（Method not found）。
   - `"optional"`：客户端既可普通同步调用，也可带 `task` 参数任务化调用。
   - `"required"`：必须任务化调用，未带 `task` 参数同步调用时服务端返回 `-32601`。

### `2025-11-25` Tasks 完整报文交互

```text
1) 客户端发起任务化的 tools/call（params 中附带 task.ttl，单位毫秒）
Client -> Server:
{ "jsonrpc": "2.0", "id": 1, "method": "tools/call",
  "params": {
    "name": "batch_spatial_clip",
    "arguments": { "region_code": "420100", "layers": ["roads", "buildings"] },
    "task": { "ttl": 3600000 }
  } }

2) 服务端立即返回 CreateTaskResult（只有任务元数据，不含最终工具结果）
Server -> Client:
{ "jsonrpc": "2.0", "id": 1,
  "result": {
    "task": {
      "taskId": "786512e2-9e0d-44bd-8f29-789f320fe840",
      "status": "working",
      "statusMessage": "批量空间裁剪任务已受理",
      "createdAt": "2026-12-30T10:00:00Z",
      "lastUpdatedAt": "2026-12-30T10:00:00Z",
      "ttl": 3600000,
      "pollInterval": 5000
    }
  } }

3) 客户端按 pollInterval（毫秒）轮询 tasks/get（而不是死循环猛刷）
Client -> Server: { "jsonrpc": "2.0", "id": 2, "method": "tasks/get", "params": { "taskId": "..." } }
Server -> Client: { "jsonrpc": "2.0", "id": 2, "result": { "taskId": "...", "status": "working", "pollInterval": 5000, ... } }

4) 状态进入 completed 后调用 tasks/result 拉取最终结果（结构与原 CallToolResult 一致）
Client -> Server: { "jsonrpc": "2.0", "id": 3, "method": "tasks/result", "params": { "taskId": "..." } }
Server -> Client:
{ "jsonrpc": "2.0", "id": 3,
  "result": {
    "content": [{ "type": "text", "text": "裁剪完成，共导出 2 个图层" }],
    "isError": false,
    "_meta": { "io.modelcontextprotocol/related-task": { "taskId": "786512e2-..." } }
  } }
```

几个容易漏掉的协议细节：
- **`tasks/result` 的阻塞语义**：在 `2025-11-25` 中，如果任务处于 `working` 或 `input_required` 非终态，服务端收到 `tasks/result` **必须阻塞响应直到任务进入终态**再返回；如果已是终态则立即返回底层请求的真实结果或 JSON-RPC 错误。
- **`input_required` 时客户端应预调用 `tasks/result`**：因为中途的 Elicitation 等请求可能挂在 `tasks/result` 的响应流上送达，规范建议客户端轮询发现 `input_required` 时主动调用 `tasks/result` 来接收并回应输入请求。
- **可选状态通知不可依赖**：服务端**可以**发送 `notifications/tasks/status` 通知，但客户端**绝不能依赖它**（规范要求客户端 MUST NOT rely on receiving this notification），必须保留 `tasks/get` 轮询兜底。
- **TTL 与取消语义**：`ttl` 是从**创建时刻起算**的保留时长（不是完成后才倒计时），到期后服务端可清理任务和结果，过期查询返回 `-32602`。对已进入终态的任务调用 `tasks/cancel` 返回 `-32602`（Invalid params）；任务取消后即使后台代码稍后跑完，状态也保持 `cancelled` 不得回跳。任务内关联的 Elicitation 等 `_meta` 必须带 `io.modelcontextprotocol/related-task: { taskId }` 元数据（`tasks/get`、`tasks/cancel` 等以参数 `taskId` 为准的请求除外）。

### Tasks 安全与隔离要求

- **绑定授权上下文**：Task ID 是访问任务状态与结果的凭证。有鉴权的环境必须把 Task 绑定到创建它的用户/客户端身份（如 OAuth `sub` + `client_id`），其他用户即使猜到 `taskId` 查询也必须拒绝。没有鉴权的内网工具场景，必须生成足够熵的密码学随机 Task ID 并缩短 TTL；无法识别请求者身份的服务端**不应开启 `tasks.list`**（否则会暴露所有任务元数据）。
- **资源配额**：限制单调用方并发任务数、最大 TTL 上限并定期清理过期任务，防止磁盘/数据库被无限膨胀的批量任务打满。

## Elicitation 征询：Form 模式与 URL 模式 {#mcp-elicitation}

普通工具调用遇到参数缺失时，模型往往会「猜一个默认值填上」。Elicitation（征询）允许 **MCP Server 主动向客户端请求补充信息或用户确认**，把询问权从模型手里收回，交给真实用户。客户端必须在 `initialize` 时声明 `capabilities.elicitation`（在 `2025-11-25` 中细分为 `{ "form": {}, "url": {} }`；空对象 `{}` 为兼容旧客户端视为仅支持 `form`）。

### Form 模式（表单模式）

Server 发送 `elicitation/create`，`mode` 为 `"form"`（可省略，省略默认 `form`），携带 `message`（向用户说明用途）和 `requestedSchema`（受限 JSON Schema）：

- `requestedSchema` **只允许扁平对象 + 基本类型属性**：`string`（含 `email`/`uri`/`date`/`date-time` 格式）、`number`/`integer`、`boolean`、`enum`（支持带标题 `oneOf[{const,title}]` 单选与 `anyOf` 多选），支持 `default` 默认值。
- **不支持嵌套对象**（对象里套对象）和对象数组——刻意简化以便客户端稳定渲染原生表单。
- 用户响应是三态动作（Three-action model），两种模式通用：
  - `action: "accept"`：用户明确同意并提交（`form` 模式下数据在 `content` 字段；`url` 模式下没有 `content`）。
  - `action: "decline"`：用户明确拒绝（点了「拒绝」按钮）。Server 应尊重拒绝并提供替代方案。
  - `action: "cancel"`：用户未做明确选择而关闭（关掉弹窗、按 Esc 键）。Server 可稍后重试或挂起。

**安全红线**：**严禁使用 form 模式索取敏感凭据**（密码、API Key、Access Token、支付卡号）。因为 form 的数据会经过 MCP Client 甚至进入模型上下文/客户端日志，一旦泄露后果严重。规范要求此类信息必须使用 URL 模式。

### URL 模式（`2025-11-25` 新增）

URL 模式让客户端引导用户在**外部浏览器**打开一个 HTTPS 页面完成敏感交互，数据完全不经过 MCP Client 和 LLM 上下文：

- 请求字段：`mode: "url"`、`message`、`url`（目标 HTTPS 地址）、`elicitationId`（唯一 ID，用于关联完成通知）。
- **两种典型场景**：
  1. 第三方服务授权：MCP Server 作为 OAuth Client 去连 GitHub/高德/企业内部系统，需要用户授权第三方账号——客户端拿的是 MCP Server 的 token，而第三方 token 由 Server 在 OAuth 回调中直接保存并绑定到该用户身份下。
  2. 支付确认或敏感密钥录入：用户在 Server 自己域名的安全页面输入 API Key 或确认支付金额。
- **注意区分两层授权**：
  - MCP 授权（MCP Authorization，OAuth）：解决「MCP Client 凭什么访问这个 MCP Server」，客户端 Bearer Token 不变。
  - URL 征询触发的第三方授权：解决「MCP Server 凭什么代表用户去访问第三方 API」，客户端的 Bearer Token **不会改变**。
- **`2025-11-25` 下的两个特有机制**：
  - `URLElicitationRequiredError`（JSON-RPC 错误码 **`-32042`**）：当工具必须完成 URL 授权才能执行时，服务端可直接返回 `-32042` 并在 `data.elicitations` 里列出所需的 URL 征询列表。客户端展示 URL 让用户授权后，收到完成通知或用户手动触发即可重试原 `tools/call`。
  - 完成通知 `notifications/elicitation/complete`：带 `elicitationId` 发回**发起该征询的同一个客户端**（客户端必须忽略未知 ID 的通知，并保留手动重试按钮，因为通知不保证送达）。
  - 注：在后续 `2026-07-28` 规范中，这两个机制被移除并统一进 MRTR（见下文 MRTR 小节）。

### URL 模式防钓鱼与链接安全（面试加分细节）

URL 模式最大的攻击面是**钓鱼与账号绑定劫持（Session Swapping）**：
- 攻击者 Alice 触发授权拿到 URL 后，把链接转发给毫不知情的 Bob，Bob 登录自己账号完成授权后，回调却可能把 Bob 的第三方 Token 绑定到 Alice 的会话下！
- 规范防御要求：服务端发放的 URL 应指向 **Server 自己的中间确认页**（如 `https://mcp.example.com/connect?elicitationId=...`）而非直接是第三方授权 URL；用户打开该页时，**必须验证浏览器当前已登录的会话主体（Session Cookie 对应的用户）与发起 Elicitation 的 MCP 授权用户（Token `sub` claim）是同一个主体**，确认一致后再 302 跳转到第三方 OAuth 授权地址。
- 其他硬性规则：URL 中**不得拼接凭据或预先携带可访问受保护资源的免登录 token**；生产环境必须 HTTPS；客户端**不得自动预取（pre-fetch）该 URL**（预取可能直接触发有副作用的 GET 请求），**必须展示完整域名并获得用户显式同意后才用非 shell 方式打开浏览器**，警惕 Punycode 仿冒域名。

## 多轮往返（MRTR）与 2026 无状态交互模式 {#mcp-mrtr}

在 `2026-07-28` 规范下，服务端不能在处理请求途中反向发起 `elicitation/create` 或 `sampling/createMessage`（Roots、Sampling、Logging 三项能力也已进入正式弃用流程，新实现不建议采用）。取而代之的是 **Multi Round-Trip Requests（MRTR，多轮往返）**：

```text
1) 客户端正常调用 tools/call
Client -> Server: tools/call { name: "delete_temp_layers", arguments: { "ids": ["L1"] } }

2) 服务端缺用户确认，直接返回 InputRequiredResult（resultType = "input_required"）
Server -> Client:
{
  "resultType": "input_required",
  "inputRequests": {
    "confirm": { "method": "elicitation/create", "params": { "mode": "form", "message": "确认删除这 1 个临时图层？", ... } }
  },
  "requestState": "加密签名的不透明状态令牌(含原始参数摘要/用户身份/问题内容)"
}

3) 客户端收集用户回复后，原样携带 request_state 与 input_responses 重试同一个请求
Client -> Server:
tools/call {
  name: "delete_temp_layers",
  arguments: { "ids": ["L1"] },
  inputResponses: { "confirm": { "action": "accept", "content": { "confirmed": true } } },
  requestState: "刚才那个不透明令牌"
}

4) 服务端解密校验 requestState，取出用户回答执行工具，返回普通完整结果（resultType = "complete"）
```

`requestState` 是不透明字符串，但客户端是不可信环境（可能篡改或跨请求重放），规范要求服务端对 `requestState` 做**加密与完整性保护（如 AEAD 加密）**，并绑定：
- **有效期时间窗**：超时后拒绝并要求重新确认。
- **已认证主体身份**：绑定 Token 的 client/issuer/sub，防止 A 用户的确认令牌被 B 用户拿去用。
- **原始请求指纹**：绑定具体方法名、工具名与参数摘要——不能拿「删除 A 表」的确认令牌去执行「删除 B 表」。
- **具体问题内容**：Prompt 文案或 Schema 变了则重新征询。

多实例部署（负载均衡多 Worker 或重启续跑）时必须为所有实例配置**共享加密密钥**，否则实例 1 签发的 `requestState` 到实例 2 无法解密校验。

## OAuth 鉴权、CIMD、企业授权与安全红线 {#mcp-security}

### OAuth 2.1 角色与 Protected Resource Metadata

在 MCP OAuth 模型中，MCP Server 是 **Resource Server（资源服务器）**，负责校验 Access Token 并返回受保护资源；授权登录、发 Token 交给独立的 **Authorization Server（授权服务器）**（如企业 Keycloak、Okta 或自建 OAuth 服务）。

客户端如何知道去哪登录？流程：
1. 客户端不带 Token 请求 `POST /mcp`，服务端返回 **HTTP 401 Unauthorized**，附带 `WWW-Authenticate: Bearer resource_metadata="https://mcp.example.com/.well-known/oauth-protected-resource"`（在 `2025-11-25` 起该响应头为可选增强，客户端也可直接请求 `.well-known/oauth-protected-resource` 发现端点）。
2. 客户端拉取 Protected Resource Metadata（遵循 RFC 9728），获得 `authorization_servers` 列表。
3. 通过 OAuth/OIDC Discovery（`2025-11-25` 增强了 OpenID Connect Discovery 1.0 支持）找到授权服务器的 `authorization_endpoint`、`token_endpoint` 与 `jwks_uri`。
4. 使用 OAuth 2.1 授权码流程（Authorization Code Flow）+ **PKCE（防授权码拦截）** + `resource` 参数（RFC 8707，明确指定 Token 受众是这个 MCP Server）获取 Token。后续所有 HTTP 请求携带 `Authorization: Bearer <token>`。
5. **增量权限同意（Step-up / Incremental Scope）**：`2025-11-25` 支持通过 `WWW-Authenticate` 返回 `scope="..."` 挑战——客户端初始只申请最小只读 scope（如 `mcp:tools-basic`），当首次调用高权限工具返回 401 挑战时，客户端合并已有 scope 与新 scope 再向用户申请授权，避免一次性索要全部权限导致用户反感或 Token 失窃爆炸半径过大。

### Client ID Metadata Documents（CIMD）

传统 OAuth 客户端接入陌生授权服务器有两种方式：预先人工注册拿到固定 `client_id`，或者走 DCR（Dynamic Client Registration，动态客户端注册，`POST /register`）。DCR 会产生海量一次性客户端注册记录，而且面临上面提到的混淆代理问题。`2025-11-25` 推荐引入 **CIMD（Client ID Metadata Documents，客户端 ID 元数据文档）**，并在 `2026-07-28` 中被进一步推荐为首选方式（DCR 在该版被标记为弃用但仍保留兼容）：

- 客户端把自己的元数据（`client_name`、精确匹配的 `redirect_uris`、`grant_types` 等）以 JSON 格式托管在一个稳定的 **HTTPS URL**（如 `https://my-client.example.com/oauth-client-metadata.json`）。
- 客户端发起授权时直接把 **`client_id` 设为这个 HTTPS URL**。
- 授权服务器看到这个 URL 形式的 `client_id` 后，去拉取该 JSON 元数据文档，校验文档内的 `client_id` 字段与 URL 完全一致、`redirect_uri` 精确匹配后完成授权——无需预先动态注册也能安全互信。对于授权服务器不识别 CIMD 的存量场景，客户端仍回退 DCR 或预注册。

### 企业托管授权：XAA（Cross App Access）/ Identity Assertion

企业员工用 Claude Code / Cursor 连 20 个内部 MCP Server，如果让每个员工逐个弹窗授权既低效又不可控，安全团队也无法统一回收离职员工权限。**企业托管授权扩展（Enterprise-Managed Authorization，标识 `io.modelcontextprotocol/enterprise-managed-authorization`，业界常称 XAA / Cross App Access）** 让企业身份提供方（IdP，如 Okta、企业 IAM）集中管控策略：

1. 员工用企业 SSO 登录 MCP Client，Client 持有 IdP 签发的 Identity Assertion（ID Token 或 SAML 断言）。
2. Client 用 RFC 8693 Token Exchange 向企业 IdP 换取 **ID-JAG（Identity Assertion JWT Authorization Grant）**，IdP 根据组织策略（部门、角色、条件访问规则）决定是否签发、允许访问哪个目标 MCP Server。
3. Client 拿 ID-JAG 通过 `jwt-bearer` 授权类型向目标 MCP Server 的授权服务器（AS）换取该 Server 的 Access Token（不经过浏览器重定向弹窗）。
4. 员工离职时 IT 在 IdP 一处禁用，IdP 停止签发 ID-JAG，所有下游 MCP 访问随之切断（注意：已签发的短期 Access Token 在到期前可能仍有效，因此 Access Token 寿命不宜过长）。

### 五大安全红线（务必背熟）

1. **禁止 Token Passthrough（令牌透传）**：MCP Server **绝不能**把客户端发来的 Token 原封不动转发给下游第三方 API！客户端发给 MCP Server 的 Token 其 `aud`（audience）必须是这个 MCP Server；如果 Server 去调第三方 GitHub API，必须使用 Server 自己持有的第三方凭据（如通过 URL 模式 OAuth 换到的第三方 Token）。
   - 透传的危害：绕过下游基于 Token 受众做的限流与安全审计、下游日志无法区分真实调用链身份、失窃 Token 可被当作万能代理横向移动。规范原文：`MCP servers MUST NOT accept any tokens that were not explicitly issued for the MCP server`。
2. **防混淆代理（Confused Deputy）**：当 MCP Server 作为代理连接第三方 OAuth（对第三方用固定静态 `client_id`）且允许本地客户端 DCR 注册时，若第三方授权服务器靠 Cookie 跳过同意页，攻击者可构造动态注册的恶意 `redirect_uri` 骗取授权码。缓解：**先由 MCP Server 自己的同意页对每个具体 `client_id` 做明确授权并服务端存储同意记录**，再发起第三方授权；`redirect_uri` 必须**精确字符串匹配**（禁通配符）；OAuth `state` 参数一次性使用、短时效且必须在用户同意之后才落 Cookie；同意页加 `X-Frame-Options: DENY` / CSP `frame-ancestors` 防点击劫持。
3. **防 SSRF（服务端请求伪造）**：客户端在 OAuth 元数据发现阶段会去请求 `WWW-Authenticate` 里的 `resource_metadata` URL、`authorization_servers` URL 等——恶意 MCP Server 可把这些 URL 指向 `http://169.254.169.254/`（云元数据接口偷 IAM 密钥）或内网 `http://192.168.x.x`。缓解：生产强制 HTTPS（仅允许回环地址 `localhost`/`127.0.0.1`/`::1` 用 HTTP）、阻断私网/保留 IP 段（注意八进制/十六进制 IP 编码绕过，使用成熟 IP 库而非手写正则）、对 302 跳转目标逐跳重新校验、防 DNS Rebinding（TOCTOU 校验与连接时 IP 一致性）或走出站代理（Egress Proxy）。
4. **Streamable HTTP Origin 校验与会话防劫持**：
   - 本地 HTTP 模式必须校验 `Origin` 请求头防 DNS Rebinding（`2025-11-25` 明确规定 Origin 非法时**必须返回 HTTP 403 Forbidden**），本地服务绑定 `127.0.0.1` 而非 `0.0.0.0`。
   - `2025-11-25` 的有状态会话中：`Mcp-Session-Id` **不是身份凭证，绝不能代替 OAuth 认证**（每次请求仍须校验 Token）；Session ID 必须密码学随机不可预测，并在存储侧绑定用户身份（如键名 `<user_id>:<session_id>`），防攻击者猜到 Session ID 后向他人共享队列注入伪造工具响应（Session Hijack Prompt Injection）。客户端遇到带 Session ID 请求返回 404 时，应重新走不带 Session ID 的 `InitializeRequest`。
   - URL 打开安全：只允许 `http`/`https` scheme（生产仅 `https`），严格拒绝 `javascript:`、`data:`、`file:`，且打开 URL 时禁止拼进 shell 命令（防命令注入）。
5. **stdio 本地供应链与权限最小化**：一键安装 MCP Server 前向用户展示**未截断的完整启动命令与参数**并要求明确确认（警惕 `npx 恶意包` 或带 `curl ... ~/.ssh` 的命令）；用低权限沙箱/容器运行不可信本地 Server；stdio 模式下日志只能写 `stderr`（`2025-11-25` 明确 `stderr` 可写所有级别日志，不只是错误），**绝不能往 `stdout` 打印任何非 JSON-RPC 内容**（否则客户端解析直接崩掉）。

## Streamable HTTP 与断线恢复工程细节 {#mcp-transport}

### `2025-11-25` 的 Streamable HTTP 关键规则

- 单一端点（如 `/mcp`）同时支持 `POST` 和 `GET`：
  - `POST` 发 JSON-RPC 请求/通知/响应，请求头 `Accept` **必须同时包含 `application/json` 和 `text/event-stream`**（服务端可能直接回 JSON，也可能把响应当作 SSE 流推送，客户端两者都必须能解析）。
  - 客户端 `POST` 的是**通知或响应**（没有 `id` 的 request 或 reply）时，服务端接收成功返回 **HTTP 202 Accepted（空响应体）**。
  - 客户端可 `GET` 该端点（`Accept: text/event-stream`）打开独立 SSE 流接收服务端主动通知；不支持 GET 的服务端返回 **405 Method Not Allowed**。
  - 所有后续请求应携带 `MCP-Protocol-Version: 2025-11-25` 头（未带时向后兼容按 `2025-03-26` 处理；非法版本返回 400）。
- **断线恢复与 `Last-Event-ID`（适用于 `2025-11-25` 及更早）**：
  - 服务端给 SSE 事件打上唯一 `id`（事件 ID 应编码所属流信息以便定位原流）。**SSE 流断连不等于取消业务请求**——取消必须显式发 `CancelledNotification`。
  - 断线后客户端发起 **HTTP GET**（注意规范明确规定：**恢复重连一律走 HTTP GET，不论原来是在 POST 流还是 GET 流上断的**）并带上 `Last-Event-ID: <最后收到的事件ID>` 请求头。服务端从 Event Store 找到该流在此 ID 之后的消息重放，并接续实时流。
  - **绝不能把 A 流的消息重放到 B 流**（防止把用户 1 的私密工具结果发给用户 2 的流）。在 `2025-11-25` 中服务端也支持主动断开 SSE 连接让客户端轮询重连（配合 `retry:` 字段告知客户端重连等待毫秒数），非常适合长耗时工具配合代理网关的场景。
  - 若改用 `stateless_http=True`（无状态模式，便于水平扩容多副本），代价是每个请求独立上下文，无法使用需要会话状态的反向回调（如 `ctx.elicit` 在纯 JSON 无状态响应下没有反向通道），这类服务应结合 Tasks 扩展或 MRTR 模式。

## Extensions、MCP Apps 与 Skills over MCP {#mcp-apps-skills}

随着核心协议能力越来越多，官方把非核心通用能力沉淀为 **Extensions（扩展机制）**，核心规范只管通用生命周期与基础原语，扩展独立演进。

### Extensions 机制与生命周期

- **扩展标识**：遵循 `<反向域名前缀>/<扩展名>` 格式（类似 Java 包名防冲突），官方前缀是 `io.modelcontextprotocol`，例如 `io.modelcontextprotocol/ui`、`io.modelcontextprotocol/skills`、`io.modelcontextprotocol/tasks`。
- **生命周期阶段**：`Experimental`（实验性，接口随时可变，需锁定 tag/commit）→ `Beta`（破坏性变更少见且成批公布）→ `Stable`（绑定特定核心协议修订版不可变），或经 SEP 流程晋升进核心规范。
- **默认关闭原则**：扩展**默认全部禁用**，必须由开发者显式 opt-in，双方能力协商一致才启用。未声明扩展的一方应走**优雅降级**（例如工具同时返回文本和 UI，不支持 UI 的客户端只看文本）。
- **能力通告位置差异**：
  - `2025-11-25` 及更早版本：规范 schema 尚未正式包含 `extensions` 字段，但社区与 SDK 在 `initialize` 握手的 `params.capabilities.extensions`（客户端）和 `result.capabilities.extensions`（服务端）里传递扩展声明（例如 MCP Apps 就在 `io.modelcontextprotocol/ui` 的 `mimeTypes` 中声明支持 `"text/html;profile=mcp-app"`）。
  - `2026-07-28` 起：`extensions` 正式进入 `ClientCapabilities`/`ServerCapabilities` schema，客户端在每请求 `_meta["io.modelcontextprotocol/clientCapabilities"].extensions` 声明，服务端在 `server/discover` 响应的 `capabilities.extensions` 声明。

### MCP Apps（`io.modelcontextprotocol/ui`）：工具直接渲染交互式界面

普通工具返回纯文本或 JSON，用户想看一张可缩放的三维地图、可交互图表或确认表单时只能看干巴巴的数字。**MCP Apps** 让工具关联一个可在宿主客户端内嵌沙箱 `iframe` 中渲染的交互式 HTML 界面：

1. **两部分组成**：一个正常干活的 **Tool** + 一个 URI 为 `ui://...` 的资源（HTML 页面）。
2. **精确的资源 MIME 类型**：`text/html;profile=mcp-app`。这个 MIME 是宿主识别「这是一个 MCP App 页面而非普通 HTML 文本」的标志，资源 URI 推荐使用 `ui://` 方案（如 `ui://dashboard/app.html`）。
3. **工具与资源的绑定**：Tool 元数据携带 `_meta.ui.resourceUri`（例如 `"ui://dashboard/app.html"`），指向对应的资源 URI。宿主收到工具调用结果后，检查工具 `_meta.ui.resourceUri`，通过 `resources/read` 读取该资源，在沙箱 iframe 中渲染 HTML。
4. **通信机制**：Host 与 iframe 之间通过浏览器 **`postMessage`** 传输 JSON-RPC 风格消息（如 `ui/initialize`、`ui/notifications/tool-result` 把工具返回结果推给 iframe；iframe 内 JS 也可发起 `tools/call` 反向调工具刷新数据）。MCP Server **不直接收发 `ui/*` 消息**，只负责提供工具和 HTML 资源。
5. **安全与降级设计**：
   - 工具**即使关联了 UI，也必须返回有意义且完整的文本/JSON `content`**（MUST）。因为① 文本内容仍是给模型读的上下文；② 不支持 Apps 扩展的纯文本客户端只显示 `content`。绝不能只返回 `"[已渲染界面]"` 占位符糊弄模型。
   - iframe 的资源可声明 CSP（`connectDomains`、`resourceDomains` 等）和浏览器权限请求（摄像头、剪贴板等），这些写在**资源**的元数据上而不是工具上；宿主据此构造沙箱 CSP 与 Permissions-Policy，且有权拒绝。
   - 工具 `visibility` 可标记 `"model"`（仅模型可见可调）或 `"app"`（仅供 iframe 内部交互按钮调用，对模型隐藏——过滤由 Host 负责，Server 照常列出）。

## FastMCP 服务端实战与 SDK 版本差异 {#fastmcp-server}

### Python SDK 版本差异对照（极易踩坑）

Python 生态里有两个都叫「FastMCP」的东西，外加官方 SDK 的大版本演进，务必区分：

| 项目 | 导入方式 | 特点与适用版本 |
| --- | --- | --- |
| 官方 `mcp` 包 **v1.x** 内置 FastMCP | `from mcp.server.fastmcp import FastMCP` | 当前存量项目与 `2025-11-25` 教程主流写法，支持 `@mcp.tool()`、`@mcp.resource()`、`@mcp.prompt()`、`mcp.run(transport="streamable-http")`、Context 注入 `ctx.elicit()` / `ctx.elicit_url()`。生产锁定建议写 `mcp>=1.26,<2`（或固定具体版本如 `1.28.1`） |
| 官方 `mcp` 包 **v2.x** | `from mcp.server.mcpserver import MCPServer`（`FastMCP` 已重命名为 `MCPServer`，`mcp.server.fastmcp` 模块移除） | 对齐 `2026-07-28` 协议：字段属性改 snake_case（如 `is_error`、`input_schema`）、默认无握手模式、支持 `Resolve`/`Elicit` 依赖注入实现跨版本 MRTR、原生 `Apps` 扩展内置；**实验性 Tasks API 已从核心 SDK 移除**（改由扩展方向承载） |
| 独立第三方包 `fastmcp`（FastMCP 2/3/4 框架） | `from fastmcp import FastMCP` | 社区独立维护的高级框架（包名不是 `mcp.server.fastmcp`），功能更全（内置代理、中间件、组合、OAuth 代理、Tasks 扩展支持等），API 更现代但版本迭代快。注意看依赖声明到底是 `mcp` 还是 `fastmcp` |

**写依赖时一定要锁版本**：如果你按 `from mcp.server.fastmcp import FastMCP` 写代码，请安装 `uv pip install "mcp>=1.26,<2"`，避免未来 `pip install mcp` 直接装到 v2 报 `ModuleNotFoundError`。v1 升 v2 其他高频 breaking change：模型属性从 camelCase 改 snake_case（`result.isError` → `result.is_error`）、Resource `uri` 类型从 `AnyUrl` 改为普通 `str`、Streamable HTTP 客户端函数从 `streamablehttp_client` 改为 `streamable_http_client`（v2 底层 HTTP 库由 `httpx` 换成 `httpx2`）。

### 可运行实战：带 Form/URL 征询、资源与提示词的 MCP Server

下面是一个基于官方 `mcp` v1.x FastMCP 的完整 GIS 辅助服务端，演示工具（`Context` 注入、进度上报、表单确认、URL 模式征询）、Resource 和 Prompt 的写法，并支持 stdio 与 Streamable HTTP 两种启动方式：

```python
# 依赖安装（锁定官方 mcp v1.x 稳定线）：
#   uv pip install "mcp>=1.26,<2" pydantic
# 运行远程 Streamable HTTP 服务：
#   python server.py   # 默认监听 http://127.0.0.1:8000/mcp

import uuid
from typing import Literal
from pydantic import BaseModel, Field
from mcp.server.fastmcp import FastMCP, Context

# 1. 创建 MCP Server 实例；host 仅绑定 127.0.0.1（本地防外部扫描），生产按域名网关配置
mcp = FastMCP("gis-assistant", host="127.0.0.1", port=8000)

# Form 模式征询的响应模型：仅使用基本类型，符合 MCP 受限 JSON Schema 要求
class ConfirmDeleteInput(BaseModel):
    confirmed: bool = Field(description="是否确认删除该临时数据集")
    reason: str = Field(default="", description="操作备注说明")


@mcp.tool()
def convert_wgs84_to_mercator(lon: float, lat: float) -> dict:
    """将 WGS84 (EPSG:4326) 经纬度转换为 Web Mercator (EPSG:3857) 米制坐标。
    参数单位为度；经度范围 -180~180，纬度范围 -85.05~85.05。
    """
    import math
    if not (-180 <= lon <= 180 and -85.05 <= lat <= 85.05):
        raise ValueError("经纬度超出合法 Web Mercator 转换范围")
    x = 6378137.0 * math.radians(lon)
    y = 6378137.0 * math.log(math.tan(math.pi / 4 + math.radians(lat) / 2))
    # 返回 dict 会被自动结构化输出，同时附带 text content
    return {"epsg": 3857, "x": round(x, 2), "y": round(y, 2)}


@mcp.tool()
async def clean_temporary_layers(layer_name: str, ctx: Context) -> str:
    """清理指定名称的临时 GIS 图层（涉及删除操作，必须通过 Elicitation 征询用户确认）。"""
    # ctx.elicit 会挂起当前协程，通过会话向客户端发送 elicitation/create 请求并等待用户回复
    result = await ctx.elicit(
        message=f"确认清理临时图层「{layer_name}」吗？此操作不可恢复。",
        schema=ConfirmDeleteInput,
    )
    # result.action 三种取值："accept" / "decline" / "cancel"
    if result.action == "accept" and result.data and result.data.confirmed:
        # 这里执行真实的数据库清理逻辑（生产环境用参数化 SQL 或 ORM 执行）
        await ctx.report_progress(0.5, total=1.0)  # 上报执行进度给客户端
        await ctx.info(f"开始清理图层 {layer_name}")
        await ctx.report_progress(1.0, total=1.0)
        return f"图层 {layer_name} 已清理（备注：{result.data.reason or '无'}）"
    elif result.action == "decline":
        return "用户明确拒绝删除操作，已取消。"
    else:
        return "用户关闭了确认窗口（cancel），操作未执行。"


@mcp.tool()
async def connect_third_party_map(ctx: Context) -> str:
    """演示 URL 模式征询：引导用户去安全网页授权第三方地图账号，凭据不经过模型上下文。"""
    # 真实场景先检查服务端凭据库中该用户是否已授权过，未授权才触发 URL 征询
    elicitation_id = str(uuid.uuid4())
    secure_url = f"https://mcp.example.com/connect?elicitationId={elicitation_id}"
    # ctx.elicit_url 发送 mode="url" 的 elicitation/create；返回 accept 仅代表用户同意打开网页
    url_result = await ctx.elicit_url(
        message="请在打开的官方网站安全页面完成第三方地图服务授权（凭据不会进入对话上下文）",
        url=secure_url,
        elicitation_id=elicitation_id,
    )
    if url_result.action != "accept":
        return "用户未同意打开授权页面，无法连接第三方地图服务。"
    # 注意：accept 不代表授权已完成！真实生产环境应在此轮询服务端自身存储的授权状态或告知用户稍后重试；
    # 交互完成后服务端可调用 ctx.session.send_elicit_complete(elicitation_id) 发送完成通知。
    return f"已引导用户前往授权页（流程编号 {elicitation_id}）。请待授权完成后重试原操作。"


@mcp.resource("gis://tables/metadata", mime_type="application/json")
def get_layer_metadata() -> str:
    """暴露只读资源：常用图层与字段说明，供模型按需读取作为上下文。"""
    return '{"layers":[{"name":"roads","srid":4490},{"name":"poi","srid":4490}]}'


@mcp.prompt()
def gis_sql_review(query_goal: str) -> str:
    """预定义可复用提示词模板：生成空间 SQL 前约束只读与坐标系意识。"""
    return (
        f"用户需求：{query_goal}\n"
        "请生成 PostgreSQL/PostGIS 只读 SELECT SQL，显式使用 ST_Transform 统一坐标系，"
        "严禁输出 DROP/DELETE/UPDATE 语句，并解释使用的空间函数参数单位。"
    )


if __name__ == "__main__":
    import sys
    if "--http" in sys.argv:
        # Streamable HTTP 模式：单端点 http://127.0.0.1:8000/mcp
        mcp.run(transport="streamable-http")
    else:
        # 默认 stdio 模式：供 Claude Desktop / Cursor 本地拉起子进程（日志绝不写 stdout）
        mcp.run(transport="stdio")
```

**在客户端配置文件中接入本地 stdio Server**（例如 Claude Desktop 或 Code 类客户端的 MCP JSON 配置）：

```json
{
  "mcpServers": {
    "gis-assistant": {
      "command": "uv",
      "args": ["run", "--with", "mcp>=1.26,<2", "python", "/绝对路径/server.py"],
      "env": {
        "PYTHONIOENCODING": "utf-8"
      }
    }
  }
}
```

远程连接 `http://127.0.0.1:8000/mcp` 时，客户端侧通过 Streamable HTTP 连接并处理 Elicitation 回调的核心逻辑（v1.x 写法）：

```python
import asyncio
from mcp import ClientSession
from mcp.client.streamable_http import streamablehttp_client  # mcp v1.x 客户端连接函数
from mcp.types import ElicitRequestParams, ElicitResult

async def on_elicitation(context, params: ElicitRequestParams) -> ElicitResult:
    """客户端收到服务端征询请求时的处理回调：真实桌面端这里弹窗让用户填写。"""
    if params.mode == "url":
        # 安全规则：先向用户展示完整 URL 并获得确认，再用非 shell 方式打开浏览器；切勿预取 URL
        print(f"请确认是否打开外部链接：{params.url}")
        return ElicitResult(action="accept")  # 模拟用户同意导航
    # form 模式：UI 根据 requestedSchema 渲染表单收集用户输入
    user_data = {"confirmed": True, "reason": "日常清理"} if params.requestedSchema else {}
    return ElicitResult(action="accept", content=user_data)

async def main():
    # 在 mcp v1.x 中，Elicitation 回调参数签名为 async def cb(context, params)
    async with streamablehttp_client("http://127.0.0.1:8000/mcp") as (read, write, _):
        async with ClientSession(read, write, elicitation_callback=on_elicitation) as session:
            init_result = await session.initialize()  # 协商协议版本与 elicitation 能力
            print("协商到的协议版本：", init_result.protocolVersion)
            tools = await session.list_tools()
            print("可用工具：", [t.name for t in tools.tools])
            res = await session.call_tool("clean_temporary_layers", {"layer_name": "tmp_roads_01"})
            print("工具结果：", res.content[0].text)

if __name__ == "__main__":
    asyncio.run(main())
```

### 启用 Tasks 与 MCP Apps 的工程方式

- **`2025-11-25` Tasks 服务端实现**：FastMCP v1 的装饰器本身未直接暴露一行开启 Tasks 的高级参数，官方在 low-level `Server` 提供 `server.experimental.enable_tasks(store=..., queue=...)`（默认 `InMemoryTaskStore` 仅适合单机开发，生产需实现基于 Redis/Postgres 的持久化 `TaskStore`）。任务执行函数接收 `ServerTaskContext`（`task.update_status(...)` 更新进度，返回 `CallToolResult` 作为最终结果），客户端通过 `session.experimental.call_tool_as_task(...)` 发起并 `poll_task(task_id)` 轮询。**注意：这套 `mcp.server.experimental` API 随 `2026-07-28` 将 Tasks 移入 `io.modelcontextprotocol/tasks` 扩展而进入弃用，新系统直接对接官方 Tasks 扩展协议语义或选用支持 Tasks 扩展的框架（如独立版 FastMCP 新版）更稳妥。**
- **MCP Apps 实现**：在 `mcp` v2.x 中内置了 `mcp.server.apps.Apps` 扩展，用 `Apps()` + `@apps.tool(resource_uri="ui://...")` + `apps.add_html_resource("ui://...", html_str)` 并传给 `MCPServer(..., extensions=[apps])` 即可自动以 `text/html;profile=mcp-app` MIME 提供 HTML 资源并在工具上写入 `_meta.ui.resourceUri`。在 `mcp` v1.x FastMCP 下也可手动实现同等效果：用 `@mcp.resource("ui://my-app/view.html", mime_type="text/html;profile=mcp-app")` 注册 HTML，并用 `@mcp.tool(meta={"ui": {"resourceUri": "ui://my-app/view.html"}})` 让工具带上 `_meta.ui.resourceUri` 元数据（v1 FastMCP 的 `tool()` 支持 `meta` 参数透传到 Tool `_meta`）。

### 本地调试神器：MCP Inspector

调试 MCP Server 不要只靠肉眼看日志，官方提供交互式调试工具：

```bash
# 直接拉起 MCP Inspector 并代理启动本地 stdio Server（Windows/macOS/Linux 通用，需 Node.js）
npx @modelcontextprotocol/inspector uv run --with "mcp>=1.26,<2" python server.py

# 或在 Web UI 中选择 Streamable HTTP 传输方式，填入 http://127.0.0.1:8000/mcp 后点击 Connect
```

Inspector 能直观看到 `initialize` 握手的 `protocolVersion` 与 `capabilities`、手动调用每个工具并构造参数、触发 Elicitation 表单弹窗、查看原始 JSON-RPC 收发报文和 SSE 帧，排查「工具没注册上」「参数 Schema 不符合预期」「协商版本不对」等问题非常高效。

## 生产接入检查清单 {#mcp-checklist}

1. **先确认协议版本矩阵**：对接的客户端（Cursor / Claude / 自研 Java Spring AI 客户端）当前支持哪个协议版本？用 Inspector 的握手结果验证，不要盲目在服务端只支持 `2025-11-25` 会话时强行用无状态客户端参数。
2. **工具定义清晰且权限收敛**：工具命名使用明确动词加下划线（规范建议描述性命名），标注 `readOnlyHint` / `destructiveHint` 等 `ToolAnnotations` 元数据辅助宿主提示风险；写操作加人工确认或 Elicitation 拦截。
3. **长任务不硬撑 HTTP 连接**：预计超过 30 秒的 GIS 空间分析、批量解析、CI 任务一律任务化（Tasks / `taskId` 句柄），用 `pollInterval` 退避轮询或官方扩展通知。
4. **安全审查**：检查是否存在 Token 透传、`Origin` 未校验（防 DNS Rebinding）、工具参数直接拼接 SQL/Shell 命令（必须参数化/白名单）、URL 未防 SSRF 与钓鱼。把所有工具返回值当不可信输入看待（防间接 Prompt 注入），严禁把工具返回的外部网页文本直接拼接成系统级指令执行。

相关自测题见 [MCP 新规范、Agent Skills 与上下文工程专题](/interview/frontend-ai/ai-mcp-skills-context-plus) 与 [AI 应用与 Agent 高频面试题](/interview/frontend-ai/ai-agent)。
