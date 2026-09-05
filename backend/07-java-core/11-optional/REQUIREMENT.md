# Optional

## 难度: ★★☆☆☆ | 预计时间: 1-2小时

## 背景

NullPointerException 是 Java 最常见的运行时异常。Optional 用类型系统表达"可能没有值"，把空值检查从运气变成编译期契约。但用错（如直接 get()、把 Optional 做字段）反而更糟。

本任务掌握 Optional 的正确姿势，并重构一段链式判空代码。

## 目标

完成本任务后，你将能够：
- 用 of/ofNullable/empty 正确构造 Optional
- 用 map/flatMap/orElse/orElseThrow 链式处理可能为空的取值链
- 辨别 Optional 的反模式（字段、参数、get()）
- 将多层嵌套判空重构为 Optional 管道

## 功能需求

1. **基础 API 练习（OptionalBasics.java）**
   - map/flatMap 与 filter 的组合：从 Map<String, User> 中取 user → 取 address → 取 city，任一缺失得到默认值
   - orElse 与 orElseGet 的差异实验：默认值构造有副作用时打印两者调用次数差异
   - orElseThrow 自定义异常携带上下文信息
2. **反模式演示（OptionalAntiPatterns.java）**
   - 演示并注释说明：直接 get() 无检查、Optional 作字段、Optional 作方法参数、包装集合返回 Optional<List>
3. **重构实战（NullCheckRefactor.java）**
   - 给定三层嵌套判空的原始版本（Order→Customer→Address→City），重构为 Optional 链式版本，两版本行为一致

## 输入

- 程序内构造的 User/Order/Address 对象图，含各层级缺失的用例

## 输出

- 各用例的取值结果与异常路径信息
- orElse/orElseGet 调用次数证据打印

## 约束

1. 使用 Java 8 或更高版本
2. 禁止在业务代码出现裸 get()（反模式演示中除外，且需注释）
3. 重构前后对外行为必须完全一致（含异常类型）

## 性能要求

- 无特殊性能要求，重点在于理解概念

## 异常情况

- of(null) 抛 NPE，实验中演示并用 ofNullable 区分场景
- orElseThrow 传入的 Supplier 抛出的自定义异常需含字段名与层级路径

## 验收标准

1. 链式取值在对象图各级缺失时均正确回落默认值
2. orElse 与 orElseGet 副作用差异实验结论清晰
3. 四类反模式均有演示与正确替代写法注释
4. 重构版本与原始版本对所有用例行为一致
5. 编译运行无错误

## 测试要求

1. 对象图全存在、逐级缺失、全缺失的用例矩阵
2. map 与 flatMap 在"返回值本身是 Optional"时的区别验证
3. filter 不满足时链路短路验证

## 交付要求

1. `OptionalBasics.java`、`OptionalAntiPatterns.java`、`NullCheckRefactor.java`
2. 附编译运行命令
3. 输出与重构前后对照记录

## 提示

- Optional 设计初衷是"返回类型"，文档里写明它不是为字段设计的
- flatMap 用于"取值函数本身返回 Optional"的场景
- orElse 的参数无论是否需要都会求值，这是它与 orElseGet 的本质差异
- 重构时先画出对象图与各层缺失点，再写链
