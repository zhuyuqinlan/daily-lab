# 虚拟内存

## 难度: ★★★★☆ | 预计时间: 4-6小时

## 背景

虚拟内存给每个进程一个独立、巨大的地址空间幻想：CPU 发出的是虚拟地址，经页表映射到物理页框；页面不在内存时产生缺页中断，由页面置换算法决定换出谁。FIFO、LRU、OPT、Clock 四种算法的缺页率差异，直接决定了"内存不够用时系统有多慢"。

本任务实现请求分页与页面置换模拟器，逐次访问输出页框状态表，量化各算法缺页率，并复现 Belady 异常，是操作系统阶段含金量最高的模拟任务之一。

## 目标

完成本任务后，你将能够：
- 解释虚拟地址到物理地址的页表映射过程与缺页中断的处理流程
- 实现页面访问序列的逐次模拟并输出页框状态表
- 实现 FIFO、LRU、OPT、Clock 四种置换算法
- 统计缺页次数与缺页率并对比算法优劣
- 复现并解释 FIFO 的 Belady 异常

## 功能需求

1. **PageTable**：页表
   - 构造器 `PageTable(int virtualPages, int physicalFrames)`：维护每页的有效位与页框号
   - `int translate(int virtualPage)`：映射成功返回页框号，未映射返回 -1
   - `void map(int virtualPage, int frame)`、`void unmap(int virtualPage)`
2. **ReplacementAlgorithm**：置换算法接口
   - `void onAccess(int page, boolean isHit)`：每次访问后通知算法维护元数据
   - `int chooseVictim(int[] frames)`：缺页且无空页框时返回被淘汰页框下标
   - 实现类：`FifoAlgorithm`、`LruAlgorithm`、`OptAlgorithm`（利用未来访问序列）、`ClockAlgorithm`（引用位 + 循环指针）
3. **PageReplacementSimulator**：模拟器
   - 构造器 `PageReplacementSimulator(int frameCount, ReplacementAlgorithm algorithm)`
   - `SimulationResult simulate(int[] pageReferences)`：逐次访问，缺页时置换并记录
   - `String stateTable()`：输出逐列的页框状态表，缺页处标记 `*`
4. **SimulationResult**：访问次数、缺页次数、缺页率 `double pageFaultRate()`、逐次访问的命中/缺页序列
5. **VirtualMemoryDemo**
   - 用固定访问序列对比四种算法的缺页率；再用 Belady 经典序列（1,2,3,4,1,2,5,1,2,3,4,5）分别以 3、4 个页框运行 FIFO，展示缺页次数不降反升

## 输入

- 页框数 `frameCount`：1~10
- 访问序列 `pageReferences`：长度 1~10000，页号 0~999
- OPT 允许预读完整序列（模拟场景，需注释说明与真实系统的差别）
- 页表维度：virtualPages 1~1000，physicalFrames 与模拟器一致

## 输出

- `SimulationResult.pageFaultRate()`：如 `0.55`（11 次缺页 / 20 次访问）
- `stateTable()` 输出形如：每列一次访问，每行一个页框，末行 `*` 标记缺页位置
- Belady 演示输出：3 页框缺页 9 次、4 页框缺页 10 次
- 边界：frameCount=1 时每次页号变化都缺页；空序列缺页率定义为 0.0

## 约束

1. 使用 Java（JDK 8+）实现
2. 四种算法实现同一接口，模拟器不感知具体策略；OPT 通过构造注入未来序列
3. Clock 算法必须维护引用位与循环指针，不得退化为 FIFO
4. 缺页统计口径：首次装入空页框也算缺页
5. 代码需要说明每种算法的淘汰依据

## 性能要求

- 模拟 10^4 次访问（frameCount ≤ 10）应在 1 秒内完成，即单次访问 O(frameCount) 级
- 无特殊性能要求，重点在于算法行为与统计正确性

## 异常情况

1. `frameCount` < 1 或 > 10：抛出 `IllegalArgumentException`
2. 访问序列为 `null` 或含负页号：抛出 `IllegalArgumentException`
3. `translate` 的页号超出 virtualPages：抛出 `IllegalArgumentException`
4. 空访问序列：返回访问数 0、缺页率 0.0 的结果，不抛异常
5. OPT 未注入未来序列却被选用：构造时抛出 `IllegalArgumentException`

## 验收标准

1. 教材经典序列下四种算法的缺页次数与手工推演一致
2. 同一序列上通常满足：OPT 缺页 ≤ LRU ≤ FIFO（反例可能性需在注释中说明）
3. Belady 异常复现成功：FIFO 在 3→4 页框时缺页次数上升
4. `stateTable()` 与逐次手工模拟的页框状态完全一致，缺页标记清晰
5. PageTable 映射/翻译/解除映射行为正确
6. 所有非法输入按约定抛异常或返回边界值
7. 代码通过全部单元测试

## 测试要求

1. 编写单元测试覆盖：
   - 正常：固定短序列（≤20）逐算法断言缺页次数与最终页框状态
   - Belady：经典序列 3/4 页框对比
   - 边界：frameCount=1、全相同页号、页号恰好等于页框数
   - 异常：null 序列、负页号、非法 frameCount
2. 状态表：解析 stateTable 的数据后与 simulate 内部记录比对
3. 大规模：10^4 次随机访问的缺页率在合理区间且性能达标

## 交付要求

1. `PageTable.java` - 页表
2. `ReplacementAlgorithm.java` 及 `FifoAlgorithm.java`、`LruAlgorithm.java`、`OptAlgorithm.java`、`ClockAlgorithm.java` - 四种算法
3. `SimulationResult.java`、`PageReplacementSimulator.java` - 模拟器与统计
4. `VirtualMemoryDemo.java` - 算法对比与 Belady 演示
5. 对应单元测试文件

## 提示

- 先实现"页框数组 + 缺页计数"的骨架，四种算法只是在 chooseVictim 上各显神通
- FIFO 记"进入顺序"，LRU 记"最近访问顺序"，OPT 记"下次使用位置"，Clock 用引用位 + 指针
- Clock 淘汰流程：指针所指引用位为 1 则清零前移，直到遇到 0 才淘汰
- Belady 序列是现成的测试数据，3 与 4 页框各跑一遍即可复现
- 状态表逐次打印最费调试时间，建议先在 simulate 中同步构建，再单独渲染
