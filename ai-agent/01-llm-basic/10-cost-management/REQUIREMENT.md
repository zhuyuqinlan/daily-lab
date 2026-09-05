# 成本管理

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

Agent 的 API 账单会随流量线性放大：没有用量统计、预算告警与成本归因，失控只是时间问题。成本治理三件套：按调用记录 usage、按维度聚合报表、按预算熔断。

## 目标

完成本任务后，你将能够：
- 为调用层接入完整的 usage 记录（请求/模型/输入输出 token/成本）
- 实现多维聚合报表（按日/按模型/按任务）
- 实现预算告警与硬熔断
- 输出成本归因分析（哪个任务最烧钱）

## 功能需求

1. **用量记录（usage_tracker.py）**
   - 从每次响应提取 usage（prompt/completion/total tokens），结合 09 单价表计算成本
   - 存储：SQLite 表 usage_log(ts, model, task_type, prompt_tokens, completion_tokens, cost)
   - 请求上下文标签（task_type）贯穿调用链
2. **聚合报表（cost_report.py）**
   - `report(start, end, group_by)`：按日/模型/任务类型聚合（次数/tokens/成本/均值）
   - 输出 markdown 表格
3. **预算控制（budget.py）**
   - 配置月/日预算；达到 80% 告警日志，100% 触发 `BudgetExceededError`（硬熔断，客户端拒发）
   - 预算重置周期管理
4. **归因实验（cost-lab.md）**
   - 模拟工作负载：任务 A（重）×100、任务 B（轻）×1000
   - 报表展示二八归因；对比"路由优化前后"（接 09 路由器）的成本差
5. **Mock usage 支持**
   - Mock 按请求字符数返回合理 usage，保证离线全链路

## 输入

- 工作负载脚本（负载参数可配）
- 预算配置（daily_budget 等）

## 输出

- 记录/报表/预算代码；cost-lab.md 归因分析

## 约束

1. Python 3.10+，SQLite 标准库 sqlite3
2. 熔断状态可手动解除（测试用）并记录审计日志
3. usage 缺失（老接口）时按 04 的估算模式记账并标记 estimated

## 性能要求

- 记录写入 <5ms/次；万级记录报表 <1 秒

## 异常情况

- usage 字段缺失/格式异常的降级估算
- 预算查询与写入的并发安全（SQLite WAL 或加锁）
- 熔断时的在途请求：允许完成但拒绝新请求

## 验收标准

1. usage 全链路记录正确（tokens 与 Mock 返回一致）
2. 报表三维度数字可核对（与原始记录 SQL 对照）
3. 80% 告警与 100% 熔断两阈值行为正确
4. 归因实验结论清晰（重任务占比）
5. estimated 标记路径可用

## 测试要求

1. 成本计算精度（分单位，浮点误差处理）
2. 跨天边界与预算重置
3. 熔断后恢复流程

## 交付要求

1. `usage_tracker.py`、`cost_report.py`、`budget.py`
2. `cost-lab.md`
3. `test_cost.py` 与负载脚本

## 提示

- 成本字段用"分"或 Decimal 存整数，float 累加会漂移
- task_type 标签要在发起调用时带上，事后无法归因
- 硬熔断看似粗暴，但比"月底超支十倍"体面——配合告警提前放量
- 报表先做"能看懂"，再考虑可视化：markdown 表格就够本阶段
