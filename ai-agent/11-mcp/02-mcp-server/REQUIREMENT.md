# MCP Server

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

MCP Server 是能力的提供方：声明自己有什么（tools/resources/prompts 的 list），响应调用（call/read/get）。本任务手写一个功能完整的 MCP Server 框架：能力注册、方法分发、生命周期管理，stdio 传输。

## 目标
完成本任务后，你将能够：
- 实现 MCP Server 的方法分发骨架
- 实现 tools/list 与 tools/call 的服务端语义
- 处理服务器生命周期（启动/错误/关闭）与并发请求
- 用 stdio 传输跑通与真实客户端的互通

## 功能需求
1. **Server 框架（mcp_server.py）**
   - 方法表分发：initialize/tools/list/tools/call/ping/未知方法
   - 能力注册装饰器 `@server.tool(name, description, input_schema)`——实现体与声明一体
   - 服务器信息与能力（tools 能力开关）回告
2. **内置 Server（demo_server.py）**
   - 三个工具：get_time()、echo(text)、add(a, b)——schema 规范、执行与结果包装（content 数组格式）
   - 工具执行错误→ JSON-RPC error 或带 isError 的结果（协议语义查证并记录选择）
3. **stdio 传输（stdio_transport.py）**
   - stdin 读行→解析→分发→stdout 写响应；并发请求的顺序处理策略（stdio 单线程语义说明）
   - 大响应与特殊字符（换行）的转义处理
4. **互操作验证**
   - 与官方 MCP Inspector（npx @modelcontextprotocol/inspector）或官方 SDK Client 连通：list 与 call 成功
   - 与 03 自写 Client 互通

## 输入
- 工具实现与 schema 定义
- Inspector/SDK 环境（node 可选）

## 输出
- Server 框架与演示 Server、传输层、互通证据

## 约束
1. Python 3.10+；工具结果格式遵循 MCP 规范（content: [{type:"text", text:...}]）
2. 工具执行异常不得导致 Server 进程退出（错误隔离）
3. 未握手拒绝业务方法（复用 01 状态机）

## 性能要求
- 单次 tools/call 端到端 ≤50ms（不含工具耗时）

## 异常情况
- 工具抛异常的响应语义（记录协议选择与理由）
- stdout 被意外污染（调试 print）的防护——stdio 协议要求 stdout 只走协议消息
- schema 非法的工具注册拒绝

## 验收标准
1. 方法分发覆盖全部已实现方法与未知方法错误
2. 三工具 list/call 经官方 Inspector 验证通过
3. 与自写 Client 互通成功
4. 错误隔离（工具异常不崩 Server）
5. stdio 转义与消息完整性验证

## 测试要求
1. 分发矩阵（合法/未知/未握手）
2. 工具异常的响应格式
3. 消息含换行符的往返

## 交付要求
1. `mcp_server.py`、`demo_server.py`、`stdio_transport.py`
2. 互通验证记录（Inspector 截图/输出）
3. `test_server.py`

## 提示
- Server 的核心是一张"方法表"：所有 MCP 服务器无论多复杂，分发骨架都是一样的
- stdio 传输的铁律：stdout 只能走协议消息——一条调试 print 就会毒化整条流
- 工具结果用 content 数组是为了将来多模态（图片/音频）——按规范写，别偷懒用纯字符串
- 用官方 Inspector 做互通测试是自写 Server 的"体检仪"，五分钟验证协议正确性
