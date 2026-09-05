# 动态 Schema

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

有些任务的输出结构由输入决定：抽取"报修单"要家电字段、抽"寄件单"要物流字段。动态 schema 要求程序按输入选择/生成 schema，并保证模型提示、校验、下游类型三层一致——不然就是"schema 漂移"事故源头。

## 目标

完成本任务后，你将能够：
- 实现按输入类型路由的 schema 集合
- 动态生成 schema（模板+参数组装）并同步生成 Prompt 提示
- 校验动态 schema 的合法性（引用闭合/无冲突字段）
- 保证三层（schema/prompt/代码类型）一致性

## 功能需求

1. **场景：多类型工单信息抽取**
   - 三类 schema：refund（退款：order_id, amount, reason, bank_info?）、repair（报修：product, issue, visit_time, address）、shipping（寄件：tracking_no, carrier, expected_date）
   - 分类器（复用 01 分类）决定走哪套 schema
2. **schema 注册表（schema_registry.py）**
   - 按类型注册 schema+对应 Prompt 模板+pydantic 模型映射
   - `resolve(ticket_type) -> SchemaBundle{schema, prompt_template, model_cls}`
3. **动态组装（dynamic_schema.py）**
   - 模板化生成：共用字段（ticket_id, customer_name）+ 类型专属字段组装成最终 schema
   - 组装后校验：必填无冲突、enum 引用存在、无重复字段
4. **三层一致性校验（consistency_check.py）**
   - schema 字段集 == prompt 声明字段集 == pydantic 模型字段集（diff 报告）
   - CI 钩子思路：新增 schema 时强制跑一致性检查
5. **端到端实验（dynamic-lab.md）**
   - 混合工单流（三类各 5 条）全自动处理：分类→路由→抽取→校验
   - 注入"路由错误"（refund 单走了 repair schema）的失败表现与恢复策略（用 refund schema 重试）

## 输入

- 15 条混合工单文本（标注期望类型与关键字段）
- Mock 按提示返回对应 schema 的正确/污染输出

## 输出

- 注册表/组装/一致性代码、端到端报告

## 约束

1. Python 3.10+；SchemaBundle 三组件必须同时注册（缺一报错）
2. 动态生成的 schema 过 02 的自实现校验器自检
3. 路由错误的恢复只允许一次重试（防循环）

## 性能要求

- resolve+组装 ≤5ms；一致性检查 ≤10ms

## 异常情况

- 未知 ticket_type 的默认 schema 与告警
- 共用字段与专属字段冲突（同名不同型）的组装报错
- pydantic 模型动态创建失败（字段非法名）的防御

## 验收标准

1. 三类 schema 注册完整且 bundle 结构正确
2. 动态组装 + 自检通过（注入冲突字段被抓出）
3. 三层一致性检查能发现注入的不一致
4. 端到端 15 条全处理成功（含路由错误恢复）
5. 报告含失败样本分析

## 测试要求

1. 组装冲突（同名不同型）的报错
2. 三层一致性 diff 的正确性
3. 端到端路由错误恢复路径

## 交付要求

1. `schema_registry.py`、`dynamic_schema.py`、`consistency_check.py`
2. `dynamic-lab.md`
3. `test_dynamic.py` 与三类 schema 文件

## 提示

- 动态 schema 的本质是"schema 的工厂"：工厂自身要被测试，否则错在源头
- 三层一致性是本任务的灵魂：schema 给校验、prompt 给模型、模型给代码——任何两层不一致都是事故
- 路由错误的恢复策略要"有界"：最多回退一次，否则错误配置会引发重试风暴
- 共用字段抽出来做成 base，能大幅减少三份定义的重复维护
