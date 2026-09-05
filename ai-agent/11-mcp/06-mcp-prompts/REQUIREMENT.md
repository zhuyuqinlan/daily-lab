# MCP Prompts

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

Prompts 是 MCP 的第三能力：Server 提供可复用的提示模板（带参数），Client/用户可选用。它让"最佳实践 Prompt"可以随能力一起分发——相当于"工具说明书+操作指南"的标准化。本任务实现 prompts 能力闭环。

## 目标
完成本任务后，你将能够：
- 实现 prompts/list 与 prompts/get 的服务端语义
- 编写参数化 Prompt 模板（含资源嵌入）
- 实现 Client 侧的提示选择与注入流程
- 建立 Prompts 的组织规范

## 功能需求
1. **Prompt 模型（prompt_spec.py）**
   - Prompt{name, description, arguments[{name, description, required}]}
   - get 返回 messages（role/content）序列——支持静态文本与资源嵌入（resource content 类型）
2. **内置 Prompt 库（demo_prompts.py）**
   - 三个模板：code-review（参数：语言/代码）、data-analysis（参数：数据集描述）、incident-report（参数：事件描述）
   - 资源嵌入示例：data-analysis 内嵌 db:// 资源内容
3. **Client 侧流程（prompt_client.py）**
   - 列出可用 Prompt→用户选择→参数收集→get→注入会话（作为 user 消息模板）
   - 参数缺失的交互（提示补全）
4. **与 02-prompt 阶段的衔接**
   - MCP Prompt 模板复用 Jinja 渲染规范（02-06）的子集；版本注解（模板变更记录）
5. **实验（prompts-lab.md）**
   - 模板渲染正确性矩阵（必填缺失/类型不符/资源不可读）
   - 实用性评估：同一任务"裸 Prompt vs Server 提供的结构化 Prompt"的输出质量对比（人工评 10 例）

## 输入
- 三模板内容与参数定义
- Mock 资源服务

## 输出
- Prompts 能力实现、Client 流程、实验报告

## 约束
1. Python 3.10+；get 的参数校验：required 缺失→协议错误；可选参数缺省渲染
2. 资源嵌入失败（资源被删）的降级：占位说明而非静默空白
3. 模板遵循 02-06 的"模板不含业务逻辑"规范

## 性能要求
- prompts/get ≤50ms（含资源嵌入小资源）

## 异常情况
- 资源嵌入的循环依赖（prompt 引用的资源不存在/过大）
- 参数名非法字符的校验
- 模板渲染异常的隔离（单模板坏不影响 list）

## 验收标准
1. 三模板 list/get 全流程正确
2. 参数校验与降级路径符合规范
3. 资源嵌入可演示
4. Client 选择-注入流程完整
5. 实用性对比有结论

## 测试要求
1. 渲染矩阵（各参数状态）
2. 资源嵌入失败降级
3. list 与坏模板隔离

## 交付要求
1. `prompt_spec.py`、`demo_prompts.py`、`prompt_client.py`
2. `prompts-lab.md`
3. `test_prompts.py`

## 提示
- Prompts 是"随能力分发的最佳实践"：好的 MCP Server 不仅给工具，还教你怎么用工具
- 资源嵌入让 Prompt 自带数据上下文——模板+数据的打包分发是它的独特价值
- 参数校验在 get 时做：required 缺失是协议错误，语义错误（值不对）是使用问题——分层处理
- 模板质量评估别省：Server 给的 Prompt 不好，Client 侧一切白搭
