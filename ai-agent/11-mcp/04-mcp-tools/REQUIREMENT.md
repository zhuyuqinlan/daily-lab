# MCP Tools

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

Tools 是 MCP 三大能力中最核心的一个：面向"模型可调用"。本任务深入 Tools 的规范细节：JSON Schema 输入校验、注解（readOnlyHint 等）、进度通知、长任务与取消。

## 目标
完成本任务后，你将能够：
- 实现符合规范的工具定义（schema/注解）与校验闭环
- 实现工具调用的进度通知（notifications/progress）
- 实现长任务与取消（notifications/cancelled）
- 建立工具行为的一致性测试

## 功能需求
1. **规范工具定义（tool_spec.py）**
   - inputSchema（JSON Schema）完整支持：required/enum/default；注解字段：readOnlyHint/destructiveHint/idempotentHint/openWorldHint
   - 服务端注册时 schema 自检；客户端调用前校验（复用 03 组件）
2. **进度通知（progress_demo.py）**
   - 长任务工具（批量处理）：多次 notifications/progress（progressToken/进度值）→ Client 端接收展示
   - progressToken 生命周期与未知 token 的忽略语义
3. **长任务与取消（cancellable_tool.py）**
   - 可取消长任务：Client 发 notifications/cancelled → Server 协作式停止（检查取消标志）
   - 取消后状态语义（任务中断的清理）
4. **一致性测试集（tools-test.md）**
   - schema 校验（合法/缺参/多参/类型错）
   - 注解语义消费：Client 根据 readOnlyHint 决定是否需确认（联动 04-09 安全）
   - 进度与取消的时序验证

## 输入
- 工具集：瞬时工具/长任务工具/可取消工具
- 官方规范文档（对照用）

## 输出
- 工具规范实现、进度/取消演示、测试记录

## 约束
1. Python 3.10+；注解字段遵循规范定义（hint 语义写进代码注释）
2. 取消是协作式的：工具实现需配合检查点（文档说明限制）
3. progressToken 由 Client 提供，Server 无 token 时静默跳过进度

## 性能要求
- schema 校验 ≤1ms；进度通知延迟 ≤10ms

## 异常情况
- 进度值倒退（1.0 后又 0.5）的防御
- 取消后工具又完成的响应处理（迟到结果的丢弃策略）
- 非法 progressToken（未注册）的忽略与日志

## 验收标准
1. schema 校验闭环（两端）正确
2. 进度通知端到端可见（Client 打印进度序列）
3. 取消语义：工具停止、资源清理、Client 收到中止
4. 注解驱动的安全联动可演示
5. 一致性测试全绿

## 测试要求
1. schema 边界用例矩阵
2. 进度时序（倒退防御）
3. 取消竞态（刚完成又取消）

## 交付要求
1. `tool_spec.py`、`progress_demo.py`、`cancellable_tool.py`
2. `tools-test.md`
3. `test_tools.py`

## 提示
- 注解（readOnlyHint 等）是工具的"安全元数据"：Client 靠它决定是否加确认门——认真标注
- 进度通知让长任务从"黑盒等待"变成"进度条体验"：progressToken 的握手要按规范来
- 取消是协作式的：Server 端工具代码要主动检查取消标志，Client 只能"请求"取消
- 迟到结果（取消后完成）的处理体现工程成熟度：明确丢弃+日志，别让它污染会话
