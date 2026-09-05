# GC 收集器

## 难度: ★★★★☆ | 预计时间: 4-6小时

## 背景

收集器是算法的工程化产品：Serial 追求简单、Parallel 追求吞吐、CMS 追求低停顿、G1 用 Region 化布局兼顾两者、ZGC 追求亚毫秒停顿。选型的本质是"你的应用在意吞吐还是停顿"。

本任务在同一负载下实测各收集器的吞吐与停顿，形成第一手的选型数据。

## 目标

完成本任务后，你将能够：
- 画出经典收集器组合与分代关系
- 用统一负载实测 Serial/Parallel/CMS/G1 的差异
- 解读各收集器日志的关键行
- 按业务特征选择收集器

## 功能需求

1. **统一压测负载（GcWorkload.java）**
   - 模拟典型服务：分配速率恒定（短命对象为主 + 10% 中命 + 缓存长命对象）
   - 记录：总吞吐（完成事务数）、最大/平均 GC 停顿、GC 总耗时
2. **四收集器实测（CollectorBenchmark.java + 脚本）**
   - 固定 -Xmx1g -Xms1g，分别以 -XX:+UseSerialGC / UseParallelGC / UseConcMarkSweepGC(JDK8) / UseG1GC 运行
   - 各记录 5 分钟负载的指标；G1 额外观察 Region 大小与 Mixed GC
3. **日志解读（collector-notes.md）**
   - 各收集器日志样例逐段解读（DefNew/ParNew/PSYoungGen、CMS 前后缀、G1 的 pause 与 evacuat）
4. **选型报告**
   - 给出三类应用（批处理、交易接口、大堆缓存）的选择建议

## 输入

- 统一负载程序与 JVM 参数矩阵（文档列明）

## 输出

- 四收集器指标对比表（吞吐/停顿/GC 次数）
- 日志解读笔记与选型报告

## 约束

1. JDK 8 下完成（CMS 可用）；JDK 11+ 环境以 G1/ZGC 做补充实验并注明版本
2. 压测参数固定：同样分配速率、同样时长，保证可比
3. 停顿数据来自 GC 日志（-XX:+PrintGCDetails -XX:+PrintGCDateStamps）或统一日志（-Xlog:gc*）

## 性能要求

- 无硬性指标，但需给出"在你机器上"的真实数据

## 异常情况

- CMS 出现 Concurrent Mode Failure 的条件说明（晋升过快/碎片），可构造（缩 Old）复现一次并记录
- G1 出现 Full GC（to-space exhausted）的现象记录与参数应对

## 验收标准

1. 四组实验数据齐全且负载一致
2. 每组日志关键行解读正确
3. 指标差异与理论预期定性一致（Parallel 吞吐高、CMS/G1 停顿低），偏离处有解释
4. 选型报告结论自洽
5. 编译运行无错误

## 测试要求

1. 堆大小变化（512m/1g/2g）对各收集器表现的影响（抽做一组）
2. 停顿敏感负载（大批长命对象晋升）的复测
3. 日志时间戳与停顿时长的交叉核对

## 交付要求

1. `GcWorkload.java`、`CollectorBenchmark.java`、运行脚本
2. `collector-notes.md`（日志解读+数据+选型报告）
3. 四组 GC 日志原始文件

## 提示

- 控制变量是关键：除收集器外所有参数保持一致
- CMS 的并发标记阶段不停顿，但重新标记与并发失败会停顿
- G1 的停顿目标 -XX:MaxGCPauseMillis 是"目标"不是"保证"
- 吞吐=有效工作时间/总时间，别把 GC 前后统计口径搞错
