# Supervisor Agent

## 难度: ★★★★☆ | 预计时间: 4-6小时

## 背景

Supervisor 模式是中心化多 Agent 架构：一个主管 Agent 持有全局目标，动态决定"派谁、派什么、何时收"，Worker 专注执行。它是 LangGraph supervisor、AutoGen 组内协作的主流形态。本任务实现完整 Supervisor 系统。

## 目标
完成本任务后，你将能够：
- 实现 Supervisor 的动态委派循环（规划→派发→收集→推进）
- 实现 Worker 结果的评估与任务重派
- 实现全局进度与预算管控
- 通过复合任务验收 Supervisor 模式

## 功能需求
1. **Supervisor 核心（supervisor.py）**
   - 循环：审视目标与当前进度→决定下一步（派任务给谁/汇总/结束）→执行→更新状态
   - 决策输出结构化（复用 03）：action ∈ {delegate, wait, finalize, replan}
2. **Worker 注册与派发（workers.py）**
   - Worker 池（复用 13-03 能力目录）；派发用 TaskBrief（复用 13-03）
   - Worker 结果回传（含自评置信度）→ Supervisor 验收（复用 13-03 acceptance）
3. **全局管控（global_control.py）**
   - 进度看板（目标→子任务→状态树）；总预算（token/时间）与分配
   - 死锁/停滞检测：无 Worker 在跑且未 finalize 的局面处理
4. **复合任务验收（supervisor-tasks.py）**
   - 任务："生成市场进入报告"（需要研究/数据分析/写作三类 Worker 协作）
   - 验收：终稿质量 + 过程合理性（委派决策回放评审）
5. **实验（supervisor-lab.md）**
   - 决策质量分析：委派决策与"事后最优"的偏差
   - 重派价值：首轮失败任务的 Supervisor 干预成功率
   - 预算耗尽的行为（优雅终止+部分成果交付）

## 输入
- 三类 Worker（复用 09/13 组件）与复合任务集（4 条）
- Mock 模型（Supervisor 决策可控）

## 输出
- Supervisor 系统、复合任务演示、实验报告

## 约束
1. Python 3.10+；Supervisor 不亲自执行专业工作（只协调）——角色纪律检查
2. 决策结构化校验失败的重试 ≤1 次，再失败走保守动作（wait）
3. 全轨迹贯穿（Supervisor↔Worker 消息均入 trace）

## 性能要求
- Supervisor 决策循环单轮 ≤5 秒；4 Worker 并发派发 ≤3 秒

## 异常情况
- Worker 全部不可用：降级为 Supervisor 单干（保留能力边界声明）
- Worker 返回伪造成功（自评高但验收不过）的防御
- 决策循环震荡（反复派给同一 Worker 失败）的熔断

## 验收标准
1. 委派循环四动作（delegate/wait/finalize/replan）行为正确
2. 复合任务端到端成功且过程回放合理
3. 重派干预提升最终成功率（数据完整）
4. 预算耗尽优雅终止且交付部分成果
5. 角色纪律与全轨迹验证通过

## 测试要求
1. 决策结构化与保守降级
2. 验收不过的重派闭环
3. 停滞检测与熔断

## 交付要求
1. `supervisor.py`、`workers.py`、`global_control.py`、`supervisor-tasks.py`
2. `supervisor-lab.md`
3. `test_supervisor.py`

## 提示
- Supervisor 的价值在"全局视角"：它看得到全部进度与预算，Worker 只看得到自己的任务书
- 角色纪律是 Supervisor 模式的生命线：主管一亲自下场干活，全局视角就丢了
- 结构化决策（delegate/wait/finalize/replan）让主管循环可审计：每个决定都有记录
- "部分成果交付"是预算耗尽时的体面收场：有 80% 的报告也好过没有报告
