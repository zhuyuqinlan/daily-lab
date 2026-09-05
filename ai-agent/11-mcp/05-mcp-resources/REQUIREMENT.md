# MCP Resources

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

Resources 是 MCP 的"数据暴露"能力：把文件/数据库记录/API 数据以 URI 标识的资源提供给 Client 读取。与 Tools（动作）相对，Resources 是"上下文数据"。本任务实现资源声明、读取、模板化 URI 与订阅更新。

## 目标
完成本任务后，你将能够：
- 实现 Resources 的 list/read 语义与资源模型
- 实现资源模板（URI Template）与动态资源
- 实现订阅（subscribe）与更新通知
- 理解 Resources 与 Tools 的分工

## 功能需求
1. **资源模型（resource_spec.py）**
   - Resource{uri, name, description, mimeType}；静态资源注册
   - read_resource：文本资源（text/*）与二进制（base64 blob）两种返回
2. **资源模板（resource_templates.py）**
   - URI 模板（file:///{path}、db://users/{id}）：templates/list 与参数展开读取
   - 模板校验（参数缺失/非法字符）
3. **订阅机制（subscribe_demo.py）**
   - resources/subscribe → 文件变更 → notifications/resources/updated → Client 重新读取
   - 文件监控（polling 或 watchdog，写明选择）
4. **Client 侧消费（resource_client.py）**
   - 资源目录浏览、读取、注入 Agent 上下文（资源内容作为背景资料进 system/消息）
5. **实验（resources-lab.md）**
   - 模板展开的正确性矩阵
   - 订阅时延（文件变更到通知到达）
   - Resources vs Tools 的分工案例（查天气：作为资源"今日天气快照" vs 作为工具"实时查询"的取舍讨论）

## 输入
- 资源源：目录文件/SQLite 表（做成 db:// 资源）
- 变更注入脚本

## 输出
- 资源实现全家桶、实验报告

## 约束
1. Python 3.10+；URI 语义自定义命名空间需文档化（避免与 file:// 语义冲突）
2. 二进制资源大小上限（如 1MB，超出报错并说明分块思路）
3. 订阅泄漏防护：连接关闭时自动取消订阅

## 性能要求
- list ≤20ms（百级资源）；订阅通知延迟 ≤1 秒（polling 1s 档）

## 异常情况
- 资源读取失败的错误语义（找不到/权限/过大）
- 模板注入（path 含 ../）的路径穿越防护
- 大量订阅的泄漏检测

## 验收标准
1. 静态+模板资源全部可 list/read
2. 二进制资源 base64 往返正确
3. 订阅-更新-重读闭环时延达标
4. Client 资源注入 Agent 可演示
5. 分工案例讨论清晰

## 测试要求
1. 模板展开矩阵（合法/缺参/穿越）
2. 二进制往返一致性
3. 订阅生命周期（关闭清理）

## 交付要求
1. `resource_spec.py`、`resource_templates.py`、`subscribe_demo.py`、`resource_client.py`
2. `resources-lab.md`
3. `test_resources.py`

## 提示
- Resources 与 Tools 的分界：Resources 是"读上下文"（模型被动接收），Tools 是"做动作"（模型主动触发）
- URI 模板让"一类资源"（每个用户一份报表）不必逐个注册——模板是资源界的通配符
- 路径穿越是资源服务的经典漏洞：模板参数永远要校验规范化
- 订阅让资源"活"起来：文件更新自动推给 Agent，比轮询优雅得多
