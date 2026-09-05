# MCP Client

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景
MCP Client 是能力的消费方——发现、调用、订阅变更，并把 Server 能力转译成 Agent 可用的工具/上下文。本任务实现完整 Client：连接管理、能力发现、调用封装、多 Server 聚合。

## 目标
完成本任务后，你将能够：
- 实现 MCP Client 的连接与握手管理
- 实现能力发现（tools/resources/prompts 的 list 与缓存）
- 实现调用封装（超时/错误/重试）
- 把多 Server 的工具聚合成统一工具集（供 Agent 使用）

## 功能需求
1. **Client 核心（mcp_client.py）**
   - `connect(server_cmd)`：启动子进程（stdio）→握手→能力缓存；`disconnect` 优雅关闭
   - 请求-响应配对（id 管理）+ 通知分发；请求超时
2. **能力发现（discovery.py）**
   - list_tools/list_resources/list_prompts 的缓存与刷新（notifications/tools/list_changed 触发刷新）
   - 能力目录：跨 Server 汇总视图（工具名可能冲突→命名空间化 server.tool）
3. **调用封装（invoker.py）**
   - tools/call 包装：参数校验（按 list 到的 schema）、超时、错误归一（协议错误/工具错误两类）
   - 结果解包：content 数组→文本抽取
4. **Agent 集成（agent_bridge.py）**
   - 把 MCP 工具转译为 04 的 ToolInterface（spec/execute 对齐）——Agent 无感使用 MCP 工具
5. **多 Server 实验（mcp-client-lab.md）**
   - 连接 2+ 个 Server（demo_server + 自建第二个）：聚合目录、跨 Server 调用、一个 Server 崩溃时的隔离

## 输入
- 02 的 Server；自建第二个 Server（文件类工具）
- 故障注入配置

## 输出
- Client 全家桶、Agent 桥接、实验报告

## 约束
1. Python 3.10+；请求 id 唯一性与并发请求支持（异步或线程安全映射）
2. 工具名冲突必须命名空间化（不允许静默覆盖）
3. Server 崩溃不拖垮 Client（其他 Server 可用）

## 性能要求
- 握手 ≤2 秒；工具调用开销（除执行）≤10ms

## 异常情况
- 子进程启动失败/立即退出的诊断信息
- Server 无响应（超时）的标记与重连策略
- tools/list_changed 通知后的缓存失效

## 验收标准
1. 连接/握手/调用/关闭全生命周期正确
2. 多 Server 聚合目录正确且冲突命名空间化
3. Agent 通过桥接成功调用 MCP 工具（E2E）
4. Server 崩溃隔离验证
5. 变更通知刷新生效

## 测试要求
1. 并发请求的 id 配对
2. 超时与崩溃隔离
3. 聚合目录的冲突处理

## 交付要求
1. `mcp_client.py`、`discovery.py`、`invoker.py`、`agent_bridge.py`
2. `mcp-client-lab.md`
3. `test_client.py`

## 提示
- Client 是"协议翻译官"：对下说 JSON-RPC，对上说 Agent 的 ToolInterface——翻译层做干净，上层无感
- 请求-响应配对靠 id 映射表：这是并发正确性的命门
- 多 Server 世界的工具名冲突是现实问题：命名空间化（server_tool）是标准解
- 一个 Server 崩溃不能影响别人：连接级隔离让 MCP 生态"坏一个不坏全家"
