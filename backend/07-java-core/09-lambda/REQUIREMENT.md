# Lambda

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

Lambda 与函数式接口把"行为"变成了可传递的值，是 Stream、回调、策略模式的现代写法。理解函数式接口四大家族、方法引用、变量捕获与延迟执行，是从命令式 Java 跨入函数式风格的关键。

本任务从手写函数式接口开始，到组合器与延迟执行，为 Stream 任务打好基础。

## 目标

完成本任务后，你将能够：
- 说清函数式接口与 @FunctionalInterface 的关系
- 熟练使用 Function/Consumer/Supplier/Predicate 及其变体
- 掌握方法引用四种形式与变量捕获规则
- 用默认方法组合器（andThen/compose）构造复杂行为

## 功能需求

1. **自定义函数式接口（LambdaBasics.java）**
   - 定义 `interface TriFunction<A,B,C,R> { R apply(A a, B b, C c); }` 并用 Lambda 实现三数求和
   - 用 JDK 四大接口各写两个实用示例（如 Function 做单位换算、Supplier 做对象工厂）
   - 方法引用四形式各一例：静态方法、实例方法、任意对象的实例方法、构造器
2. **组合器实验（CombinatorDemo.java）**
   - `Function<Integer,Integer> inc` 与 `Function<Integer,Integer> square`，分别用 andThen/compose 组合并对比结果
   - Predicate 的 and/or/negate 组合实现复杂过滤条件
3. **变量捕获实验（CaptureDemo.java）**
   - 演示捕获局部变量（事实 final）与修改它的编译错误
   - 演示用数组/AtomicInteger 绕开并讨论该做法的线程安全含义
4. **延迟执行验证（LazyDemo.java）**
   - 对比 `log.debug("val=" + expensive())` 与 `log.debug(() -> ...)` 风格的执行次数（用计数器打印 expensive 被调用次数）

## 输入

- 均为程序内定义的示例数据

## 输出

- 各实验控制台输出，标注实验编号与结论

## 约束

1. 使用 Java 8 或更高版本
2. 自定义接口必须加 @FunctionalInterface 验证
3. 禁止用匿名内部类完成可用 Lambda 表达的场景（对比实验除外）

## 性能要求

- 无特殊性能要求，重点在于理解概念

## 异常情况

- 多抽象方法的接口加 @FunctionalInterface 产生编译错误，注释展示
- 捕获非常量变量的编译错误，注释展示
- 组合器链中 null 函数抛 NPE，说明应做前置校验

## 验收标准

1. 自定义 TriFunction 通过 @FunctionalInterface 校验并正确运行
2. 四种方法引用示例编译运行正确
3. andThen 与 compose 的执行顺序差异输出清晰
4. 变量捕获规则实验与延迟执行计数实验结论正确
5. 编译运行无错误

## 测试要求

1. 四大接口各变体（BiFunction、IntPredicate 等）至少各一例
2. 组合器链 ≥3 层的行为验证
3. Lambda 与匿名类在 this 语义上的差异实验（打印 this 类名）

## 交付要求

1. `LambdaBasics.java`、`CombinatorDemo.java`、`CaptureDemo.java`、`LazyDemo.java`
2. 附编译运行命令
3. 输出与结论粘贴

## 提示

- 方法引用 "String::compareToIgnoreCase" 属于"任意对象实例方法"，第一个参数成为接收者
- andThen 是先自己后别人，compose 是先别人后自己，写个 1 加再平方的例子最直观
- Lambda 里的 this 指向外围实例，匿名类里指向匿名类自身
- 延迟执行的价值在"条件不满足时零成本"
