# 性能优化

## 难度: ★★★★☆ | 预计时间: 4-6小时

## 背景

Redis 性能问题集中在四类：慢命令（大 key/复杂度）、内存（碎片/大 value）、网络（批量/管道）、热点（单 key 风暴）。redis-benchmark 建基线、SLOWLOG/latency monitor 定位、 redis-cli --bigkeys 扫描是标准套路。

本任务作为 Redis 阶段毕业设计，完成"压测→诊断→优化→复测"全闭环。

## 目标

完成本任务后，你将能够：
- 用 redis-benchmark 建立各命令基线
- 用 SLOWLOG/bigkeys/latency 定位四类问题
- 实施管道、批量、拆 key 等优化并量化收益
- 输出 Redis 性能检查清单

## 功能需求

1. **基线压测（benchmark-baseline.md）**
   - redis-benchmark：GET/SET/HGETALL/ZADD 等，1/8/32/64 并发梯度，记录 QPS 与 P99
2. **四类问题注入与诊断**
   - 慢命令：4MB 大 value GET、万元素 ZRANGE 全量、KEYS（小规模）——SLOWLOG 抓取记录
   - 大 key：--bigkeys 扫描自造大 key 集合；MEMORY USAGE 记录
   - 内存：maxmemory 淘汰策略对比（noeviction/allkeys-lru/volatile-lru）的行为实验
   - 热点：单 key 10 万 QPS 压测的表现与"本地缓存+随机后缀拆 key"优化
3. **优化实施与复测**
   - 管道（pipeline）把 1 万次 SET 的 RTT 优化（逐条 vs 管道耗时对比）
   - MGET 批量替代循环 GET；大 value 拆分（分片/压缩）实验
   - 复测同一负载，形成优化前后对照表
4. **检查清单（redis-performance-checklist.md）**
   - 慢命令 Top 风险、容量公式、监控指标（命中率/碎片率/慢日志）速查

## 输入

- Redis 7 容器 + redis-benchmark + 自研 Java 压测程序

## 输出

- 基线报告、四类诊断记录、优化对照表、检查清单

## 约束

1. 每项优化"单一变量"前后对比
2. 大 key 实验数据量控制在 100MB 以内，避免拖垮容器
3. KEYS/慢脚本实验注明生产禁止

## 性能要求

- 管道优化收益 ≥10 倍（1 万次 SET）
- 拆 key 后热点 key P99 显著下降（记录倍数）

## 异常情况

- benchmark 结果波动大时的复测与取中位数策略
- 淘汰策略实验数据丢失的恢复（重新灌数据脚本）

## 验收标准

1. 基线报告完整（多并发梯度）
2. 四类问题均完成"注入→诊断→证据"闭环
3. 优化对照表量化收益
4. 检查清单可复用
5. 全部实验可重放

## 测试要求

1. SLOWLOG RESET 与阈值（slowlog-log-slower-than）调整实验
2. mem_fragmentation_ratio 高于 1.5 时的现象与处理讨论
3. 大 value 压缩（gzip）后的 CPU/网络权衡测量

## 交付要求

1. `benchmark-baseline.md`、诊断记录
2. 优化实验 Java 代码与对照表
3. `redis-performance-checklist.md`

## 提示

- 管道省的是 RTT 不是服务端处理时间，对比时明确度量口径
- 大 key 的删除也慢：UNLINK 异步删除（lazy free）优于 DEL
- 缓存命中率 = keyspace_hits/(hits+misses)，低于 90% 先查 key 设计
- 热点拆 key：value 分片读全量、或加本地缓存吸收读
