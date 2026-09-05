# MCP 项目

## 难度: ★★★★☆ | 预计时间: 6-8小时

## 背景

本任务是 MCP 阶段毕业设计：交付"企业数据 MCP Server 套件"——把公司知识库/数据库/工单系统封装为标准 MCP Server 组，配管理面板、安全治理、合规测试，可被任意 MCP Host（Claude Desktop/自研 Agent）直接使用。

## 目标
构建"数据能力 MCP 套件"（DataHub MCP），满足下列功能与工程要求。

## 功能需求
1. **三个 MCP Server**
   - kb-server：知识库（RAG 检索工具 + 文档资源 + 领域提示）——复用 06
   - db-server：数据库查询（只读 SQL 工具 + 表结构资源 + 结果格式化提示）
   - ticket-server：工单系统（创建/查询/更新工具——含 critical 更新确认、情景记忆查询工具复用 10-04）
2. **治理与管理**
   - Server 注册表与信任分级（复用 11-07）；调用审计与确认门全覆盖
   - 管理面板（最小 Web）：Server 状态/工具目录/调用记录/审批队列
3. **Client 集成**
   - 聚合 Client（复用 11-03）接入 09-10 WorkBuddy：Agent 通过 MCP 使用全部数据能力
   - 双传输支持：本地 stdio + 远程 HTTP（带鉴权）
4. **质量体系**
   - 11-09 合规测试套件 × 三 Server 全绿；互操作（官方 SDK Client/Inspector）
   - 性能基准：并发调用/大数据结果（分页与截断策略）
   - 混沌：Server 崩溃隔离/慢工具/会话过期
5. **文档与交付**
   - 各 Server 的接入文档（给数据 owner 的"如何把我的系统接入 DataHub"指南）
   - 架构图、ADR（≥5 条）、RUNBOOK

## 输入
- 前序全部组件（06/09/10/11）
- Mock 知识库/数据库/工单后端

## 输出
- DataHub 完整工程、合规与性能报告、接入指南

## 约束
1. Python 3.10+；三 Server 独立进程可独立部署（不共享状态）
2. critical 工具（工单更新）确认门 100% 覆盖且跨传输生效
3. SQL 工具只读 enforced（语法层拒绝写语句 + 权限账号双保险）

## 性能要求
- 检索类工具 P95 ≤1 秒；三 Server 并发 50 调用无错误
- 聚合 Client 连接 3 Server 启动 ≤5 秒

## 异常情况
- 单 Server 故障时的 Agent 降级行为（其余能力可用+故障告知）
- 大结果集的分页与截断策略（工具层强制）
- 面板与治理组件的并发一致性

## 验收标准
1. 三 Server 全部通过合规套件与官方 Inspector 互操作
2. WorkBuddy 经 MCP 完成跨 Server 复合任务（检索知识库→查 DB→开工单）
3. 治理四件套（信任/扫描/确认/审计）全链路生效
4. 混沌三场景通过且基准达标
5. 接入指南可让新人按文档新增一个 Server

## 测试要求
1. 三 Server 合规矩阵
2. 跨 Server 复合任务 E2E
3. 只读 SQL 强制（写语句注入尝试）

## 交付要求
1. datahub/ 工程（servers/*/client/panel/tests）
2. `compliance-report.md`、`performance.md`、`architecture.md`、`runbook.md`
3. 演示脚本与 Mock 后端

## 提示
- 套件的价值在"标准化复用"：三个 Server 写完，任何 MCP Host 都能用——这是协议的意义
- 只读 SQL 工具的双保险：应用层拒绝写语句 + 数据库权限账号——单层防御总会被绕
- 接入指南是生态文档：让别人能照着加 Server，你的平台才算平台
- 跨 Server 复合任务是收官验收：知识库+数据库+工单一线串起，MCP 的全部价值一目了然
