# IO 管理与零拷贝

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

在机械硬盘上，磁头移动（寻道）是访问延迟的主要来源。磁盘调度算法——FCFS、SSTF（最短寻道优先）、SCAN（电梯）、C-SCAN——通过重排请求的服务顺序显著降低总寻道距离。这套"沿一个方向扫到底再折返"的思想，在电梯调度、任务队列设计中同样常见。

本任务实现磁盘调度算法模拟器：给定磁道请求序列与磁头状态，输出各算法的服务顺序与总移动道数，量化算法差异，并与调度任务的对比方法呼应。

## 目标

完成本任务后，你将能够：
- 说明四种磁盘调度算法的决策规则与适用场景
- 在统一接口下实现 FCFS、SSTF、SCAN、C-SCAN 调度器
- 计算服务顺序、总移动道数与平均寻道长度
- 处理磁头方向、边界折返等细节并手工验证
- 对比算法在同一请求序列下的寻道开销差异

## 功能需求

1. **DiskRequest** 与 **Direction**：数据类型
   - `DiskRequest` 字段：`int track`、`int arrivalOrder`
   - `Direction` 枚举：UP（向高磁道）、DOWN（向低磁道）
2. **DiskScheduler**：调度接口
   - `ScheduleResult schedule(List<DiskRequest> requests, int headPosition, Direction direction, int maxTrack)`
3. **四种调度器**：
   - `FcfsDiskScheduler`：按到达顺序服务
   - `SstfScheduler`：每次选距当前磁头最近的请求（距离相同选磁道号小者）
   - `ScanScheduler`：沿当前方向服务，扫到边界后折返（电梯算法），边界折返规则需在注释明确
   - `CScanScheduler`：沿一个方向服务到顶后回到另一端继续（单向服务）
4. **ScheduleResult**：结果类
   - 服务顺序（磁道列表）、逐步移动明细、总移动道数 `int totalSeek()`、平均寻道长度 `double averageSeek()`
5. **DiskSchedulingDemo**：用同一请求序列（8 个请求、磁头位于 53、0~199 磁道）运行四种算法，打印服务顺序、总寻道与对比表
6. **零拷贝专题（ZeroCopyNotes.md）**
   - 传统 read+write 路径的 4 次拷贝与 2 次上下文切换图解（自绘）
   - sendfile/mmap 的路径对比（复用 08-06 的 Java transferTo 实测数据，此处补 OS 侧原理）；Linux 下用 strace 观察静态文件服务是否走 sendfile
   - 现实案例连线：Kafka/RocketMQ 的存储层、静态文件服务为什么都依赖零拷贝

## 输入

- 磁道范围：0 ~ maxTrack，maxTrack 取 99~999
- 磁头初始位置：0 ~ maxTrack
- 请求序列：1~100 个请求，磁道可重复、可等于当前磁头位置
- 方向：UP 或 DOWN（FCFS 忽略方向）

## 输出

- `ScheduleResult` 示例：服务顺序 `[65, 67, 98, ...]`、`totalSeek=236`、`averageSeek=29.5`
- Demo 输出四算法对比表：`算法 | 服务顺序 | 总寻道 | 平均寻道`
- 逐步明细：`53→65→67→...`，用于手工核对
- 边界：空请求序列 totalSeek=0、averageSeek=0；请求在当前磁头上移动距离 0；SCAN 到边界后无剩余请求时不做多余折返（LOOK 语义，需注释说明所选变体）

## 约束

1. 使用 Java（JDK 8+）实现
2. 四种算法实现同一 `DiskScheduler` 接口，Demo 对算法无感知
3. SCAN/C-SCAN 的边界折返规则必须在注释中明确（扫到 maxTrack 还是最后一个请求）
4. 不得修改输入请求列表（可拷贝后排序）
5. 代码需要说明每种算法的重排规则

## 性能要求

- 单次调度 O(n log n)（排序）或 O(n²)（SSTF 逐次选择）均可，n ≤ 100
- 无特殊性能要求，重点在于寻道计算与折返逻辑的正确性

## 异常情况

1. 请求列表为 `null`：抛出 `IllegalArgumentException`；为空列表：返回全 0 结果
2. 磁道号 < 0 或 > maxTrack：抛出 `IllegalArgumentException`
3. 磁头位置 < 0 或 > maxTrack：抛出 `IllegalArgumentException`
4. `direction` 为 `null`（SCAN/C-SCAN）：抛出 `IllegalArgumentException`
5. `maxTrack` < 99：抛出 `IllegalArgumentException`

## 验收标准

1. 教材经典用例（磁头 53，请求 98/183/37/122/14/124/65/67，0~199）四种算法的总寻道数与教材答案一致
2. FCFS 不改变请求顺序；SSTF 每步选择可手工复核
3. SCAN 按指定方向折返，C-SCAN 单向循环，UP/DOWN 两种方向均正确
4. `totalSeek` 与逐步明细累加一致，`averageSeek` 等于 totalSeek / 请求数（空序列除外）
5. 所有非法输入按约定抛异常
6. Demo 对比表可读，四种算法结果同屏可比
7. 代码通过全部单元测试
8. 零拷贝原理图解与 sendfile 观察记录完成，并能说出两个现实使用方

## 测试要求

1. 编写单元测试覆盖：
   - 正常：经典教材用例逐算法断言顺序与总寻道
   - 方向：SCAN/C-SCAN 的 UP 与 DOWN 两种方向
   - 边界：请求位于磁道 0 与 maxTrack、磁头恰在请求上、重复磁道请求
   - 异常：越界磁道、null 方向、空列表返回值
2. 不变式：服务顺序是请求序列的重排（元素多重集合相等）
3. 手工推演 2 组用例写入测试作为基准

## 交付要求

1. `DiskRequest.java`、`Direction.java` - 数据类型
2. `DiskScheduler.java` - 调度接口
3. `FcfsDiskScheduler.java`、`SstfScheduler.java`、`ScanScheduler.java`、`CScanScheduler.java` - 四种算法
4. `ScheduleResult.java` - 结果与统计
5. `DiskSchedulingDemo.java` - 对比演示程序
6. 对应单元测试文件

## 提示

- FCFS 与 SSTF 不需要排序之外的任何状态，先实现它们建立信心
- SCAN 排序后按方向"切两段"处理：当前方向上的请求按顺序服务，再反向服务剩余
- C-SCAN 反向段不是真的服务，而是快速回到另一端再沿原方向服务
- 总寻道 = 相邻两次服务磁道差的绝对值之和，逐步明细打出来对账最可靠
- 与 CPU 调度任务的 `TimeSlice` 类比：这里的核心也是"输出一个被重排的序列 + 统计量"
