# 存储层次

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景
存储器体系呈金字塔结构：寄存器最快最小，Cache 居中，内存大而慢。Cache 利用程序的时间局部性与空间局部性，把最近使用的数据块放在离 CPU 更近的地方。缓存命中率对程序性能影响巨大——同一算法不同的数据访问顺序，性能可差一个数量级。

本任务实现一个可配置的缓存命中率模拟器，用不同参数与访问序列观察命中/未命中行为，为性能优化任务中"写缓存友好代码"提供直观依据。

## 目标
完成本任务后，你将能够：
- 说明缓存行、容量、相联度与组号的计算方法
- 手工推演给定访问序列在直接映射与全相联缓存下的命中情况
- 实现 LRU、FIFO、Random 三种替换策略
- 统计命中率、未命中率与平均访问时间（AMAT），并解释块大小、相联度变化对命中率的影响趋势

## 功能需求
1. **CacheSimulator**：缓存模拟器
   - 构造器 `CacheSimulator(int blockSize, int numBlocks, int associativity, ReplacementPolicy policy)`
   - `boolean access(long address)`：模拟一次按字节寻址的访问，返回是否命中
   - `void reset()`：清空缓存与统计
   - 组数 = numBlocks / associativity，组号 = (地址 / 块大小) % 组数
2. **ReplacementPolicy** 及实现 `LruPolicy`、`FifoPolicy`、`RandomPolicy`
   - `int chooseVictim(long[] validTags, int validCount)`：在组内选择被替换的行下标，参数含义需在注释说明
3. **CacheStats**：统计类
   - 记录命中次数与未命中次数；`double hitRate()`：访问数为 0 时返回 0.0
   - `double amat(double hitTimeNs, double missPenaltyNs)`：AMAT = hitTime + missRate * missPenalty
4. **MemoryHierarchyDemo**
   - 对同一个 1024 元素 int 数组分别按顺序遍历与步长 16（跨缓存行）遍历，打印两种模式的命中率对比

## 输入
- 构造参数：`blockSize` 取 4~64 且为 2 的幂；`numBlocks` 取 1~1024 且为 2 的幂；`associativity` 取 1~numBlocks 且整除 numBlocks；`policy` 非空
- `access`：`long address`，0 ~ 2^32 - 1
- 演示程序：遍历模式（顺序/跨行）、数组长度、重复次数

## 输出
- `access` 返回 true 表示命中；首次访问某块必然未命中
- `CacheStats` 提供命中数、未命中数、命中率
- 演示输出示例：`顺序访问: 命中率=93.8%`、`跨行访问: 命中率=50.0%`（数值以实际参数为准）
- 边界：reset 后所有统计归零，缓存为空

## 约束
1. 使用 Java（JDK 8+）实现
2. 不得用 `LinkedHashMap` 的 removeEldestEntry 机制直接替代 LRU 实现（可用于测试对照）
3. 地址分解必须用位运算与取模完成，块内偏移、组号、标记位要拆分清晰
4. 同一时刻同一块只能占用组内一个行位
5. 代码需要说明命中/替换的判定逻辑

## 性能要求
- 单次访问 O(相联度)，即组内线性查找
- 模拟 10^6 次访问（相联度 ≤ 8）应在 2 秒内完成
- 无特殊性能要求，重点在于理解命中/替换的判定逻辑

## 异常情况
1. 构造参数不满足"2 的幂""整除"等约束：抛出 `IllegalArgumentException` 并指出哪个参数
2. `blockSize`、`numBlocks`、`associativity` 非正：抛出 `IllegalArgumentException`
3. `access` 地址为负：抛出 `IllegalArgumentException`
4. `policy` 为 `null`：抛出 `NullPointerException`
5. `amat` 的 hitTimeNs 或 missPenaltyNs 为负：抛出 `IllegalArgumentException`

## 验收标准
1. 直接映射缓存下，同一块内第二次访问命中（可手工推演用例）
2. 直接映射下两个映射到同组的块交替访问全部未命中，而全相联下全部命中
3. LRU 对经典序列的替换选择与手工推演一致
4. 命中率统计与手工计数一致，`hitRate` 在 0 次访问时返回 0.0
5. 演示程序能展示"顺序访问命中率显著高于跨缓存行访问"
6. 所有非法构造参数按约定抛异常；代码通过全部单元测试

## 测试要求
1. 编写单元测试覆盖：
   - 正常：单块重复访问、相邻块顺序访问
   - 替换策略：固定序列分别验证 LRU/FIFO 的未命中次数，Random 用固定种子复现
   - 相联度：1 路 vs 2 路 vs 全相联在同一序列下的命中率对比
   - 异常：非 2 的幂、不整除、负地址、`null` 策略
2. 对照验证：与手工推演的小型访问序列逐次断言命中/未命中
3. 边界：块大小等于容量（numBlocks=1）、单字节块

## 交付要求
1. `CacheSimulator.java` - 缓存模拟器
2. `ReplacementPolicy.java` 及 `LruPolicy.java`、`FifoPolicy.java`、`RandomPolicy.java` - 替换策略
3. `CacheStats.java` - 统计类；`MemoryHierarchyDemo.java` - 访问模式对比演示
4. 对应单元测试文件

## 提示
- 地址三段式：块内偏移 | 组号 | 标记，先拆偏移（log2 blockSize 位）再拆组号
- 直接映射是相联度为 1 的特例，全相联是组数为 1 的特例，代码上让它们走同一条路径
- LRU 记录"最近使用顺序"，FIFO 记录"进入顺序"，两者在命中时的行为不同（LRU 要更新顺序）
- Random 策略用固定种子的 `java.util.Random` 便于测试复现
- 跨缓存行演示：int 为 4 字节，块大小 64 字节时步长 16 个元素正好每元素落在新块
