# IO 系统与中断

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景
CPU 与外部设备的速度相差几个数量级，为此发展出三种基本 IO 控制方式：程序查询（CPU 轮询忙等）、中断驱动（设备完成后打断 CPU）和 DMA（设备直接与内存交换数据，CPU 仅在整块传输结束后被中断一次）。三者的差别本质是"CPU 花多少周期在等待上"。

本任务用离散周期模拟三种 IO 方式，量化 CPU 利用率与等待开销，让"为什么需要中断与 DMA"变成可测量的数字，并与存储层次任务共同构成理解整机性能的基础。

## 目标
完成本任务后，你将能够：
- 说明查询、中断、DMA 三种方式下 CPU 的职责划分
- 用离散周期模拟复现"轮询期间 CPU 无法做事"的现象
- 实现中断驱动的 IO：设备就绪后插入中断处理流程
- 实现 DMA：块传输期间 CPU 可继续执行、仅结束时中断一次，并用 CPU 有效利用率对比三种方式的量化差异

## 功能需求
1. **IoDevice**：慢速设备模型
   - 构造器 `IoDevice(int serviceCycles)`：完成一次传输需要 serviceCycles（100~100000）
   - `boolean isReady(int startedAt, int currentCycle)`：按启动时刻判断设备是否已完成
2. **PollingCpu**：程序查询方式
   - `PollingResult run(List<IoTask> tasks)`：每发起一次 IO 就轮询设备状态直到就绪，期间不执行任何计算
3. **InterruptCpu**：中断驱动方式
   - `PollingResult run(List<IoTask> tasks)`：发起 IO 后继续执行"计算任务"（以任务自带计算量模拟），设备就绪时产生中断，CPU 花固定 `interruptCost` 周期处理
4. **DmaCpu**：DMA 方式
   - `PollingResult run(List<IoTask> tasks)`：发起块传输后 CPU 完全自由执行，整块完成时仅一次中断
5. **PollingResult**：统计字段
   - 总周期数、CPU 忙碌周期数（执行计算与处理事务）、等待周期数、`double cpuUtilization()`
6. **IoSystemDemo**：同一组 IO 任务（10 次、每次 1000 周期传输）分别用三种方式运行，打印对比表

## 输入
- `serviceCycles`：100~100000
- `interruptCost`：中断处理固定开销，10~200
- 任务列表 `List<IoTask>`：1~100 个任务，`IoTask` 含传输大小（换算为传输周期）与随附计算量（0~10000 周期）
- 模拟总时长上限：10^7 周期

## 输出
- `PollingResult.cpuUtilization()`：三种方式得到可比较数值，查询方式明显低于 DMA
- Demo 输出示例：`查询: 总周期=..., CPU利用率=xx%`、`中断: ...`、`DMA: ...`
- 边界：任务列表为空时利用率定义为 1.0；计算量为 0 时中断方式的利用率反映纯 IO 开销

## 约束
1. 使用 Java（JDK 8+）实现
2. 全部为单线程确定性离散模拟：以"周期"为最小时间单位，禁止使用 `Thread.sleep`、`ScheduledExecutor` 等真实时间工具
3. 三种方式必须复用 `IoDevice` 与 `PollingResult`，仅在 CPU 等待策略上不同
4. 中断处理期间不得执行计算任务（模拟 CPU 被打断）
5. 代码需要说明每种方式的等待语义

## 性能要求
- 模拟 100 个任务、总时长 10^7 周期应在 1 秒内完成（可直接跳进到下一事件点，避免逐周期空转）
- 无特殊性能要求，重点在于理解三种方式的等待差异

## 异常情况
1. `serviceCycles`、`interruptCost` 超出范围或非正：抛出 `IllegalArgumentException`
2. 任务列表为 `null`：抛出 `IllegalArgumentException`；为空列表：返回利用率 1.0 的结果
3. `IoTask` 的传输周期或计算量为负：抛出 `IllegalArgumentException`
4. 模拟超出总时长上限仍未完成：抛出 `IllegalStateException`（防死循环）

## 验收标准
1. 同一任务集下三种方式的总周期数满足：查询 ≥ 中断 ≥ DMA
2. 查询方式的 CPU 有效利用率显著低于 DMA，且差距随 serviceCycles 增大而拉大
3. 中断方式中"计算任务"确实与设备传输并行（总周期不等于两者简单相加）
4. `PollingResult` 各字段自洽：总周期 = 忙碌 + 等待
5. 所有非法输入按约定抛异常；空任务列表返回利用率 1.0
6. Demo 输出的对比表可读且数值可手工复核；代码通过全部单元测试

## 测试要求
1. 编写单元测试覆盖：
   - 单任务：三种方式各一个可手工推演的用例（如 100 周期传输 + 0 计算）
   - 多任务：任务间衔接、先后次序
   - 参数边界：serviceCycles 最小/最大、计算量 0
   - 异常：负值参数、超时保护
2. 单调性测试：serviceCycles 增大时查询方式利用率下降
3. 自洽性断言：总周期 = 忙碌 + 等待对全部结果成立

## 交付要求
1. `IoDevice.java` - 设备模型；`IoTask.java` - IO 任务数据类
2. `PollingCpu.java`、`InterruptCpu.java`、`DmaCpu.java` - 三种 IO 方式
3. `PollingResult.java` - 统计结果类
4. `IoSystemDemo.java` - 三方式对比演示程序
5. 对应单元测试文件

## 提示
- 把"周期"当作离散时间轴上的格子，CPU 每个周期要么执行指令、要么轮询、要么空闲
- 查询方式不需要事件队列，但别真的逐周期自增浪费性能，可算出就绪时刻直接跳转
- 中断方式的难点在调度：设备就绪时刻与当前指令结束时刻取较晚者才开始处理中断
- DMA 可理解为"中断方式的一次性版本"，把 per-transfer 中断合并为 per-block
- 对比表建议同时打印总周期与利用率两行，差异一目了然
