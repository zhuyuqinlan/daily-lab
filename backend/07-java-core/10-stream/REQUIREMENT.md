# Stream

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

Stream 是 Java 8 对集合批量处理的声明式封装：filter/map/reduce 管道、惰性求值、并行流。它大幅提升集合代码可读性，但惰性与短路、并行陷阱、装箱开销也需要正确理解才能用对。

本任务系统练习中间/终端操作，实测并行流收益与陷阱，并对比手写循环。

## 目标

完成本任务后，你将能够：
- 熟练组合 filter/map/flatMap/sorted/distinct/limit 完成数据加工
- 正确使用 collect 与 Collectors.groupingBy/partitioningBy/joining
- 解释惰性求值与短路操作（findFirst/anyMatch）
- 判断并行流适用场景并实测收益

## 功能需求

1. **管道练习（StreamPipeline.java）**
   - 基于 10 万条模拟订单（id、user、amount、category、date）完成：
     - 每类目金额 Top3 用户（groupingBy + comparing）
     - 各用户消费总额与订单数（collect toMap / groupingBy counting）
     - 金额大于阈值的前 10 条（filter + limit + sorted）
2. **惰性与短路实验（StreamLaziness.java）**
   - 用 peek 打印证明"无终端操作时中间操作不执行"
   - 演示 findFirst 在大集合上的短路效果（limit 与无限流 iterate 的配合）
3. **并行流实验（ParallelStreamDemo.java）**
   - 同一任务串行 vs parallel 测耗时（CPU 密集用例，如素数统计）
   - 演示并行流下 forEach 乱序与 forEachOrdered 代价
   - 演示共享 ArrayList 收集在并行下的错误与 toList 的正确性

## 输入

- 订单数据程序内随机生成（固定种子），10 万条

## 输出

- 各统计结果与耗时数据（ms）
- 惰性/短路/并行实验的打印证据

## 约束

1. 使用 Java 8 或更高版本
2. 统计题必须用 Stream 完成，同时附一个等价 for 循环版本作对照
3. 并行实验使用固定数据量，避免结果不可比

## 性能要求

- 10 万条订单三项统计总计低于 2 秒
- 素数统计（1~200 万）并行版在多核机器上应明显快于串行（记录倍数）

## 异常情况

- 空流findFirst返回 Optional.empty（为 Optional 任务铺垫）
- groupingBy 遇到 null key 抛 NPE，实验中演示并说明避免方式

## 验收标准

1. 三项统计结果与手写循环对照一致
2. 惰性/短路实验输出能证明求值时机
3. 并行实验有真实耗时数据与结论（何时快、何时不快）
4. 并行收集陷阱演示清晰
5. 编译运行无错误

## 测试要求

1. 空集合、单元素、全同值数据下的管道正确性
2. 无限流 + limit 的终止性
3. flatMap 展开嵌套集合的正确性

## 交付要求

1. `StreamPipeline.java`、`StreamLaziness.java`、`ParallelStreamDemo.java`
2. 附编译运行命令
3. 耗时数据与结论记录

## 提示

- peek 只用于调试观察，不要依赖它做副作用
- groupingBy 默认 HashMap 无序，需要有序用 TreeMap/LinkedHashMap 参数
- 并行流默认用公共 ForkJoinPool，IO 密集任务不适合
- 求素数可用 IntStream.rangeClosed(...).filter + parallel 观察 scale
