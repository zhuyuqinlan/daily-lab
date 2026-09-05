# MCP 传输

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

MCP 传输层决定 Client/Server 在哪、怎么通信：stdio（本机子进程）、Streamable HTTP（远程，SSE 流式）。本任务实现双传输层并抽象统一接口，覆盖会话管理、断线重连、鉴权与并发。

## 目标
完成本任务后，你将能够：
- 实现 stdio 与 Streamable HTTP 双传输的统一抽象
- 实现 HTTP 传输的会话管理（session id）与 SSE 流式响应
- 实现断线重连与状态恢复
- 理解两传输的安全与适用差异

## 功能需求
1. **传输抽象（transport.py）**
   - Transport 接口：send/receive/close + 生命周期回调；Client/Server 与传输解耦（同一业务跑双传输）
2. **stdio 完善（复用 02，补齐）**
   - 分帧健壮性（超长行/二进制噪声）；子进程重启检测
3. **HTTP 传输（http_transport.py）**
   - Server：POST /mcp（JSON-RPC 请求）+ 响应可走 JSON 或 SSE 流（长任务流式进度）；session id 管理（initialize 发放，后续携带）
   - Client：会话保持、GET SSE 通道（服务端主动通知：resources/updated 等）
4. **鉴权与安全（http-auth）**
   - Bearer Token 鉴权（简单实现）；HTTP 模式的 Origin/CORS 考量文档
5. **可靠性实验（transport-lab.md）**
   - 断线重连：HTTP Server 重启→Client 重连→会话恢复或重新 initialize（语义按规范选择并记录）
   - 并发请求：HTTP 多请求并发 vs stdio 单通道串行的吞吐对比
   - 双传输一致性：同一业务工具在两传输下行为一致（对拍）

## 输入
- 02/03 的 Server/Client 业务层
- HTTP 压测与断网注入

## 输出
- 双传输实现、可靠性实验报告

## 约束
1. Python 3.10+；HTTP 遵循 Streamable HTTP 规范要点（POST 单一端点、SSE 可选流式、会话头）——规范查证记录在笔记
2. 鉴权失败统一 401 且不泄漏内部信息
3. 重连策略可配（立即/退避）

## 性能要求
- HTTP 单请求 P95 ≤100ms（本机）；SSE 通知延迟 ≤100ms

## 异常情况
- SSE 流中断（半条消息）的解析容错
- 会话过期（Server 重启丢会话）的 Client 处理
- stdio 子进程僵死（不退出不响应）的检测与清理

## 验收标准
1. 统一抽象下双传输可切换（同一 Client 代码跑两传输）
2. HTTP 会话管理与鉴权正确
3. SSE 通知通道工作（订阅类通知可达）
4. 断线重连语义实现并验证
5. 对拍实验证明传输无关性

## 测试要求
1. 双传输行为对拍
2. 会话过期与重连
3. SSE 半条消息容错

## 交付要求
1. `transport.py`、`http_transport.py`
2. `transport-lab.md`（含规范查证笔记）
3. `test_transport.py`

## 提示
- stdio 是"本地信任域"的传输（子进程同机），HTTP 是"跨信任域"的传输（必须鉴权）——安全模型随传输变化
- Streamable HTTP 的精髓：POST 上行请求，SSE 下行流式响应/通知——单向 HTTP 也能有服务端推送
- 会话 id 是 HTTP 无状态之上的有状态补丁：重启丢会话要按规范优雅降级（重新 initialize）
- 传输抽象的价值：业务代码一次编写，本地远程两处运行
