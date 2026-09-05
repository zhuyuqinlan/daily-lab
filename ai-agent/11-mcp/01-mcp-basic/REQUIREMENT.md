# MCP 基础

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

MCP（Model Context Protocol）是 LLM 应用与外部能力（工具/数据/提示）之间的开放协议：基于 JSON-RPC 2.0，把"Agent 接工具"从逐个定制变成标准插座。本任务掌握协议骨架：消息格式、initialize 握手、能力协商、基础生命周期。

## 目标
完成本任务后，你将能够：
- 解释 MCP 的角色（Host/Client/Server）与通信模型
- 手写 JSON-RPC 2.0 消息构造与解析
- 实现 initialize 握手与能力协商流程
- 用协议级消息完成 ping/关闭等生命周期操作

## 功能需求
1. **协议理解笔记（mcp-notes.md）**
   - 架构图：Host（如 IDE/Agent 应用）内嵌 Client，Server 提供能力；stdio 与 HTTP 两种传输概览
   - 消息类型：Request（带 id）/Response（result|error）/Notification（无 id）
2. **JSON-RPC 层（jsonrpc.py）**
   - `make_request(method, params, id)`/`make_notification(method, params)`/`make_response(id, result)`/`make_error_response(id, code, message)`
   - 解析器：入站字节→消息对象，校验 jsonrpc 字段与方法名规范
   - 标准错误码（-32700 parse error/-32600 invalid request/-32601 method not found…）
3. **握手实现（handshake.py）**
   - Client → `initialize`（protocolVersion/capabilities/clientInfo）→ Server 回 capabilities → Client 发 `notifications/initialized`
   - 版本协商规则（客户端版本不在支持列表的处理）
4. **握手演示（basic_demo.py）**
   - 进程内两个对象（伪传输管道：内存队列）完成一次完整握手 + ping/pong
   - 消息日志打印（含方向与 id）

## 输入
- 协议版本字符串与能力声明常量
- 演示脚本参数

## 输出
- JSON-RPC 层与握手实现、协议笔记、演示输出

## 约束
1. Python 3.10+；不使用 mcp 官方 SDK（手写以理解协议），SDK 对比留给 09
2. 消息序列化统一 JSON；字段顺序不敏感（解析侧）
3. 握手状态机：未 initialize 前拒绝业务方法（错误码规范）

## 性能要求
- 消息构造/解析 ≤0.1ms 级（单条）

## 异常情况
- 非法 JSON / 缺 jsonrpc 字段 / 未知方法的错误响应
- 未握手就调 tools/list 的拒绝
- id 类型规范（string|int，notification 无 id）校验

## 验收标准
1. 四类消息构造与解析全部正确（含错误响应）
2. 握手全流程可演示且状态机拒绝非法调用
3. 协议笔记架构与消息类型准确
4. ping/pong 与优雅关闭可演示
5. 标准错误码使用正确

## 测试要求
1. 消息往返（构造→序列化→解析→字段相等）
2. 错误码矩阵（各非法输入）
3. 握手状态机的拒绝路径

## 交付要求
1. `jsonrpc.py`、`handshake.py`、`basic_demo.py`
2. `mcp-notes.md`
3. `test_jsonrpc.py`

## 提示
- JSON-RPC 2.0 的三要素：id 配对请求与响应、notification 无需应答、error 带标准码
- initialize 是 MCP 的"TCP 三次握手"：版本与能力协商决定后续能聊什么
- Host/Client/Server 的区分是理解 MCP 的钥匙：你的 Agent 是 Host，它内嵌 Client 去连各 Server
- 先手写再学官方 SDK，你会知道 SDK 替你做了什么——这是学协议的正确顺序
