# 条件工作流

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

条件分支让流程"看情况走"：if/else、多路 switch、条件跳过。条件表达式的求值安全性（不能 eval 用户数据）、分支覆盖的正确性、默认路径的兜底是三大要点。

## 目标
完成本任务后，你将能够：
- 实现安全的条件表达式求值（受限语法）
- 实现 if/switch 两类分支节点与默认路径
- 实现条件跳过（skip）的级联语义
- 验证分支覆盖与边界

## 功能需求
1. **条件求值器（cond_eval.py）**
   - 受限表达式：比较（==/!=/>/</in）、逻辑（and/or/not）、字段引用（ctx.order.amount）、字面量
   - AST 白名单实现（ast.parse + 节点白名单遍历）——禁调用/属性逃逸
   - 求值错误（字段缺失/类型不可比）的策略：false+告警 or 报错（可配）
2. **分支节点（condition_node.py）**
   - if-else 节点：{condition, then, else}；switch 节点：{expr, cases[], default}
   - 分支内嵌子流（组合嵌套）
3. **跳过语义（skip_propagation.md）**
   - 未被选中的分支节点标记 skipped；下游依赖 skipped 节点输出的级联 skip（复用 05-07 语义）
4. **验证与实验（conditional-lab.md）**
   - 表达式安全测试：注入攻击（__import__/lambda/属性链）全拦截
   - 覆盖验证：构造用例走遍全部分支路径（分支覆盖率 100% 的测试生成）
   - default 路径的价值实验：遗漏 case 时 default 兜底 vs 流程卡死

## 输入
- 条件工作流示例（订单审批：金额分级走不同审批流）
- 注入攻击样本集

## 输出
- 求值器/分支节点/跳过语义、示例、实验报告

## 约束
1. Python 3.10+；禁止 eval/exec——AST 白名单是唯一实现方式
2. 条件中引用的字段必须声明（静态检查 + 运行时双重）
3. 求值默认策略 fail-safe（false+告警）并文档化权衡

## 性能要求
- 表达式求值 ≤0.5ms

## 异常情况
- 类型不可比（str>int）的报错信息可读
- 深层嵌套条件的可读性建议（配置拆分）
- 级联 skip 的状态标注正确性

## 验收标准
1. 白名单求值器拦截全部注入样本
2. if/switch 分支与 default 语义正确
3. 级联 skip 状态标注正确
4. 分支覆盖测试全路径可达
5. 示例审批流端到端可演示

## 测试要求
1. 注入样本矩阵全拦截
2. 覆盖率生成器（路径枚举）
3. 级联 skip 断言

## 交付要求
1. `cond_eval.py`、`condition_node.py`、examples/approval_flow.yaml
2. `conditional-lab.md`、`skip_propagation.md`
3. `test_conditional.py`

## 提示
- 条件求值的安全红线：绝不 eval——AST 白名单遍历是 Python 的标准解法（不可调用节点直接拒）
- default 不是可选项：没有 default 的 switch 就是"等一个不会来的分支"
- 条件引用字段静态声明让"字段改名"这类重构在启动期就报错，而不是运行期静默走错分支
- fail-safe 策略（求值异常当 false）要打告警：静默走错分支是最难排查的故障
