# 循环工作流

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

循环处理集合（批处理）与迭代收敛（重试到满意/Reflexion 风格）是两大循环形态。循环的最大风险是不终止——最大次数、收敛条件、进度可观测三重保护缺一不可。

## 目标
完成本任务后，你将能够：
- 实现 foreach 批循环（子流程/子流复用）
- 实现 while 收敛循环（条件+上限）
- 实现循环的三重保护（max_iterations/收敛判定/超时）
- 处理循环内的部分失败与断点

## 功能需求
1. **foreach 节点（foreach.py）**
   - {items_source, subflow, concurrency, fail_policy: abort|skip_failed|collect}
   - 并发执行子流（复用 03 的并行语义）；items 动态来源（上游输出 list）
2. **while 节点（while_loop.py）**
   - {condition, body, max_iterations, convergence}：条件复用 04 求值器；收敛判定（输出变化 < ε 或模型判分达标——接 08-Reflection 场景）
3. **三重保护（loop_guard.md）**
   - max_iterations 硬顶；收敛条件（分数阈值/变化率）；整体超时——三者独立可配且同时生效
   - 进度可观测：迭代计数与最佳结果追踪（保留历史最优）
4. **部分失败与断点**
   - foreach 的 collect 模式：失败项清单可重跑（仅失败项）
   - while 的历史保留：每轮输出存档（防最优解丢失）
5. **示例与实验（loop-lab.md）**
   - 示例 1：批量文档摘要（foreach，10 项，2 失败→collect）
   - 示例 2：文案迭代优化（while+收敛，模型自评分到 8 分或 5 轮）
   - 实验：保护机制触发矩阵；收敛误判（震荡）案例与对策

## 输入
- 批量项（含故障注入）与收敛任务
- 配置参数集

## 输出
- 两循环节点、示例、实验报告

## 约束
1. Python 3.10+；max_iterations 无默认关闭（必须显式配置）——强制安全
2. foreach 的 items 为空：跳过循环体并记录（非错误）
3. 收敛判定的评分函数必须注入（模型判分=LLM 节点）

## 性能要求
- foreach 10 项并发 ≤2.5 秒（各 1s Mock）

## 异常情况
- items 非列表的校验
- 收敛指标震荡（分数上下跳）的检测与建议（带滞回）
- 子流实例间的状态隔离

## 验收标准
1. foreach 三种 fail_policy 行为正确
2. while 收敛与三重保护全部生效
3. 断点重跑（仅失败项）正确
4. 历史最优保留验证
5. 两示例端到端可演示

## 测试要求
1. fail_policy 矩阵
2. 收敛判定与震荡检测
3. 空列表与单元素边界

## 交付要求
1. `foreach.py`、`while_loop.py`、examples/{batch_summary,iterative_refine}.yaml
2. `loop-lab.md`、`loop_guard.md`
3. `test_loop.py`

## 提示
- 循环安全的三重锁：次数上限（防失控）、收敛条件（防无意义重复）、超时（防慢性死亡）——一个都不能少
- foreach 的 collect 模式让"100 项里 3 项失败"不至于全盘重来：失败项清单就是断点
- while 循环保留历史最优是工程直觉：迭代可能越改越差，别把最好的那版丢了
- 收敛震荡（分数 7→8→7）用滞回带处理：要求连续 N 轮不提升才算收敛
