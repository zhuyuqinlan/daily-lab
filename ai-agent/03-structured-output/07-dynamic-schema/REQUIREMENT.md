# 动态 Schema

## 学习目标
- 实现按输入类型路由的 schema 集合
- 动态生成 schema（模板+参数组装）并同步生成 Prompt 提示
- 校验动态 schema 的合法性（引用闭合/无冲突字段）
- 保证三层（schema/prompt/代码类型）一致性
