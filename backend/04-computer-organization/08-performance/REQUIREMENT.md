# 性能优化

## 难度: ★★★★☆ | 预计时间: 4-6小时

## 背景
性能优化的前提是测量：凭感觉优化往往适得其反。计算机组成知识——缓存层次、分支预测、指令吞吐——直接决定了 Java 程序在字节码之下的真实速度。矩阵乘法的循环顺序、字符串拼接方式、分支排列顺序，都会带来数倍到数十倍的性能差异。

本任务是计算机组成阶段的收官：搭建一个简化微基准框架，用实验量化"缓存友好""分支友好""减少临时对象"三类优化手段的收益，产出一份带数据的实验记录，为后续 JVM 调优任务打底。

## 目标
完成本任务后，你将能够：
- 编写考虑预热与多次迭代的可靠微基准，避免常见的计时陷阱
- 量化行优先与列优先遍历大矩阵的性能差异并解释缓存原因
- 量化可预测分支与随机分支、String 拼接与 StringBuilder 的性能差异
- 用数据支撑"为什么这样优化"的结论并写成实验记录

## 功能需求
1. **BenchmarkRunner**：简化微基准框架
   - `BenchmarkResult run(String name, int warmupRounds, int measureRounds, Runnable task)`
   - 预热轮次先行执行，测量轮次逐轮计时（纳秒），`BenchmarkResult` 含名称、每轮耗时数组、平均/最小/中位数耗时
   - 每轮之间调用 `System.gc()` 并在注释中说明其局限
2. **MatrixMultiplyBenchmark**：缓存实验
   - `long[][] multiply(int size)` 采用 i-k-j 循环顺序（行优先访问），`long[][] multiplyBad(int size)` 采用 i-j-k（列优先访问）；main 对 256×256 矩阵两种顺序各测一次并打印对比
3. **BranchBenchmark**：分支预测实验
   - `long sumSorted(int[] data)` 与 `long sumRandom(int[] data)`：对同一批数据分别按有序与随机顺序求和（内部含条件判断）
4. **StringConcatBenchmark**：对象分配实验
   - `String concatByPlus(int times)` 与 `concatByBuilder(int times)`：分别用 `+` 拼接与 `StringBuilder` 拼接 times 段字符串
5. **PerformanceReport**：报告
   - `String render(List<BenchmarkResult> results)`：输出对齐对比表（名称、平均、最小、中位数、相对倍数）
   - `void writeToFile(List<BenchmarkResult> results, Path path)`：把报告落盘为文本

## 输入
- `warmupRounds`：1~10；`measureRounds`：1~20
- 矩阵规模：64~512（2 的幂）；数组长度：10^5 ~ 10^7
- 拼接次数：1000 ~ 100000
- 数据：`int`，取值 0 ~ 255

## 输出
- `BenchmarkResult`：每轮纳秒耗时与统计值，`toString` 输出一行摘要
- 报告表示例：`名称 | 平均(ms) | 最小(ms) | 中位数(ms) | 相对`，相对列以最快者为 1.00x
- 实验结论以注释或报告末尾文字呈现（矩阵列优先约为行优先的 N 倍慢，N 依机器而异）；边界：measureRounds=1 时中位数等于该轮值，空任务耗时应接近计时误差

## 约束
1. 使用 Java（JDK 8+）实现，计时使用 `System.nanoTime()`
2. 禁止使用 JMH 等现成基准框架完成主逻辑（可借鉴其思想），测量循环内禁止打印日志
3. 每个被测任务必须有可观察的副作用（如结果累加并返回/存入字段），防止 JIT 死码消除；须在注释说明该手段及局限
4. 三组实验必须使用同一 `BenchmarkRunner`，保证计时口径一致
5. 代码需要有良好的命名与结构

## 性能要求
- 框架自身开销：单轮计时精度优于 1 毫秒
- 完整跑完三组实验（默认参数）应在 5 分钟内完成
- 本任务本身就是性能实验，重点在于测量方法与归因分析，而非追求绝对数值

## 异常情况
1. `warmupRounds`/`measureRounds`/矩阵规模/数组长度/拼接次数超出范围：抛出 `IllegalArgumentException`
2. `task` 为 `null` 或 `name` 为 `null`/空串：抛出 `IllegalArgumentException`
3. `writeToFile` 目标路径不可写：抛出 `java.io.IOException`，由调用方处理
4. 测量线程被中断：恢复中断标志并终止测量，不吞掉 `InterruptedException`

## 验收标准
1. 框架具备预热与多轮测量，结果含平均/最小/中位数三类统计
2. 矩阵实验：行优先明显快于列优先，且趋势随 size 增大更明显
3. 分支实验：有序数组求和快于随机顺序
4. 字符串实验：StringBuilder 显著快于 `+` 拼接，倍数随次数增长
5. 报告表对齐可读，相对倍数以最快者为 1.00x 基准；报告文件成功落盘且内容与控制台一致
6. 代码通过全部单元测试（框架逻辑用小型参数测试）

## 测试要求
1. 编写单元测试覆盖：
   - 框架：轮次数与结果数组长度、空任务耗时近似为 0、统计字段自洽
   - 正确性：`multiply` 与 `multiplyBad` 结果一致、两个 sum 结果一致、两种拼接结果一致（性能不同的前提是功能等价）
   - 异常与报告：非法参数、`null` 任务；`render` 输出格式断言、临时目录写文件并回读比对
2. 小规模性能冒烟：size=64 的矩阵实验能正常完成并产生结果
3. 人工验收：完整运行 Demo，检查三组实验方向符合预期并记录本机数据

## 交付要求
1. `BenchmarkResult.java`、`BenchmarkRunner.java` - 微基准框架
2. `MatrixMultiplyBenchmark.java` - 矩阵循环顺序实验
3. `BranchBenchmark.java` - 分支预测实验
4. `StringConcatBenchmark.java` - 字符串拼接实验
5. `PerformanceReport.java` - 报告渲染与落盘；`PerformanceDemo.java` - 一键运行三组实验并输出报告的 main 程序
6. `benchmark-report.txt` - 本机运行生成的实验报告（提交时重新生成）；对应单元测试文件

## 提示
- 先保证被测任务功能等价并写对测试，再谈性能，否则测的是两个不同的东西
- JIT 会消灭"没有任何作用的代码"，把结果累加并使用（打印或存字段）是常见对策
- 矩阵乘法 i-k-j 顺序让内层循环沿内存连续走，可与存储层次任务的缓存行知识呼应
- 分支实验用"数据是否有序"制造可预测/不可预测两种分支模式；报告"相对倍数"选最快者为基准，测量有抖动时取多轮中位数而非平均值
