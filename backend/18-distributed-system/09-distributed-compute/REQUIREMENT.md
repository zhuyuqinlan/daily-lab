# 分布式计算

## 难度: ★★★★★ | 预计时间: 6-8小时

## 背景

单机算不动的数据需要分布式计算框架：MapReduce 的分治思想、Spark 的内存迭代、Flink 的流处理。理解 MapReduce 的 Shuffle 机制与容错模型是理解一切批处理框架的起点。手写一个微型 MapReduce 是打通概念的最短路径。

本任务手写 MiniMapReduce 框架并跑通词频统计，再体验 Spark 与 Flink 的编程模型。

## 目标

完成本任务后，你将能够：
- 解释 MapReduce 编程模型与 Shuffle 全流程
- 手写支持多进程容错的 MiniMapReduce
- 用 Spark 完成 batch 统计并对比手写版的抽象差异
- 理解流处理的时间语义（事件时间/水位线）

## 功能需求

1. **MapReduce 原理笔记（mapreduce-notes.md）**
   - Map→Shuffle（分区/排序/合并）→Reduce 流程图；容错模型（重试/推测执行）；与 Spark 的 shuffle 差异
2. **MiniMapReduce 框架（mini-mapreduce/）**
   - Job 提交：输入目录→Split（按行块）→Map 任务（进程/线程池）→中间文件→Shuffle 分组→Reduce 任务→输出目录
   - 框架接口：`Mapper<K1,V1,K2,V2>`、`Reducer<K2,V2,K3,V3>`，用户只写业务函数
3. **两个作业**
   - WordCount：1GB 英文文本（生成器造数）；TopK 访问 IP 日志分析（组合键排序或两轮 MR）
4. **容错演练**
   - 杀掉运行中的 Map 任务进程：Master 检测超时并重派，作业最终成功
   - 记录重试时间线与最终输出正确性（对拍单机版）
5. **Spark/Flink 体验（spark-flink-lab.md）**
   - Spark：同一 WordCount 的 RDD 与 DataFrame 两种写法，与 MiniMR 的代码量对比
   - Flink：窗口词频（事件时间+水位线）最小示例，乱序数据处理验证

## 输入

- 文本数据生成器（1GB 词频分布可控）
- 3 个 Worker 进程

## 输出

- 框架代码与两个作业、容错演练记录、对比笔记

## 约束

1. Java 8+；中间结果落盘为文件（模拟 MR 语义），禁止纯内存 shortcuts
2. Shuffle 分区数与 Split 大小可配并记录对性能的影响
3. Spark/Flink 允许容器运行，仅要求体验级示例

## 性能要求

- 1GB WordCount 在 3 Worker 下 ≤3 分钟（记录机器配置）
- 重派容错下作业仍正确完成

## 异常情况

- 空文件/空分区的边界处理
- Reduce 端大 key（某词占比过高）的数据倾斜现象观察与缓解讨论

## 验收标准

1. 框架完整跑通 Split→Map→Shuffle→Reduce 四阶段
2. 两个作业结果与单机版对拍一致
3. 容错演练：任务被杀后自动重派成功
4. Shuffle 参数影响实验数据齐全
5. Spark/Flink 体验笔记含代码对比结论

## 测试要求

1. 重复 key 的 reduce 聚合正确性（手工核对样例）
2. 分区不均（哈希倾斜）时的负载观察
3. Job 重复提交的幂等（输出目录冲突处理）

## 交付要求

1. mini-mapreduce 工程代码
2. `mapreduce-notes.md`、`spark-flink-lab.md`
3. 数据生成器与运行脚本

## 提示

- Shuffle 是 MR 的性能心脏：分区（决定谁 reduce）+排序（决定分组方式）
- MR 容错靠"任务级重试+幂等输出"，这是它慢但稳的根源
- Spark 把 Shuffle 结果缓存内存、血缘（lineage）重算——快与容错的新平衡
- Flink 水位线 = 声明"再也不会有更早的数据了"，是乱序世界的时间标尺
