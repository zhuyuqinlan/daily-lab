# 调度

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

当多个进程竞争 CPU 时，操作系统必须决定"下一个运行谁、运行多久"，这就是调度。调度算法直接决定了平均周转时间、平均等待时间与响应速度：FCFS 简单公平但平均等待差，SJF 理论上平均等待最优但需要预知时长，RR 用时间片在公平与响应之间折中。

本任务把进程基础任务的状态机延伸到调度层面：实现 FCFS、SJF、RR、优先级四种调度算法的模拟器，统一输出甘特图与统计指标，直观比较算法优劣。

## 目标

完成本任务后，你将能够：
- 说明四种调度算法的决策规则与优缺点
- 在统一调度器接口下实现四种算法
- 计算每个进程的周转时间、等待时间及整体平均值
- 输出调度甘特图并手工验证其正确性
- 解释时间片长短对 RR 平均等待时间的影响

## 功能需求

1. **SchedulingProcess**：调度用进程
   - 字段：`int pid`、`int arrivalTime`、`int burstTime`、`int priority`（1~10，越大越高）
   - 派生统计字段：`startTime`、`finishTime`、`turnaroundTime`、`waitingTime`
2. **Scheduler**：调度器接口
   - `List<TimeSlice> schedule(List<SchedulingProcess> processes)`：返回时间片序列，`TimeSlice` 含 pid、开始时间、结束时间
3. **四种调度器**：
   - `FcfsScheduler`：按到达时间先来先服务
   - `SjfScheduler`：非抢占，每次在已到达进程中选 burstTime 最小者（相同取 pid 小者）
   - `RoundRobinScheduler`：构造器指定时间片 `quantum`（1~10），时间片用尽即切换，就绪队列 FIFO
   - `PriorityScheduler`：非抢占，已到达进程中优先级数值最大者先运行
4. **SchedulingSimulator** 与 **SchedulingStats**
   - `SchedulingStats run(Scheduler scheduler, List<SchedulingProcess> processes, int contextSwitchOverhead)`：驱动调度并填写各进程统计字段
   - `SchedulingStats` 含平均周转时间、平均等待时间、上下文切换次数与 `String ganttChart()`（形如 `| P1(0-3) | P2(3-6) |`）
5. **SchedulingDemo**：用同一组进程跑四种算法并打印对比表

## 输入

- 进程列表：1~20 个进程；`arrivalTime` 取 0~50 且允许相同；`burstTime` 取 1~20；`priority` 取 1~10
- `quantum`：1~10；`contextSwitchOverhead`：0~2
- 数据可来自代码构造或 `processes.txt`（每行 `pid arrival burst priority`）

## 输出

- 每进程统计：`P1: start=0 finish=3 turnaround=3 waiting=0`
- `SchedulingStats`：如 `平均周转时间=8.4, 平均等待时间=5.1, 上下文切换=6`
- 甘特图字符串，时间轴连续无缝隙（无进程可运行时输出 `IDLE(start-end)` 段）
- 边界：同一时刻到达的进程按 pid 升序入队；单进程时无上下文切换

## 约束

1. 使用 Java（JDK 8+）实现
2. 四种算法必须实现同一 `Scheduler` 接口，模拟器对算法无感知
3. 均为非抢占调度（RR 的时间片耗尽是唯一"强制切换"），如实现抢占版需另加开关并注释
4. 不得修改进程的输入字段（arrivalTime/burstTime），统计字段单独维护
5. 代码需要说明每种算法的选择规则

## 性能要求

- 调度 20 个进程、总时长 1000 以内，单次模拟应在 10 毫秒内完成
- 无特殊性能要求，重点在于算法正确性与指标计算

## 异常情况

1. 进程列表为 `null` 或为空：抛出 `IllegalArgumentException`
2. `burstTime` ≤ 0、`arrivalTime` < 0、`priority` 越界：抛出 `IllegalArgumentException`
3. pid 重复：抛出 `IllegalArgumentException`
4. `quantum` 超出 1~10：构造 `RoundRobinScheduler` 时抛出 `IllegalArgumentException`
5. `contextSwitchOverhead` < 0：抛出 `IllegalArgumentException`

## 验收标准

1. 教材经典用例（4 进程、到达 0/1/2/3、burst 6/8/7/3）四种算法的甘特图与手工推演一致
2. SJF 的平均等待时间在该用例上不劣于 FCFS（理论保证的复现）
3. RR 在 quantum=1 与 quantum=4 下的平均等待时间可对比并解释差异
4. 周转时间 = finish - arrival、等待时间 = turnaround - burst 对每个进程成立
5. 上下文切换次数与甘特图段数 - 1 一致（含开销时反映在时间轴上）
6. 所有非法输入按约定抛异常
7. 代码通过全部单元测试

## 测试要求

1. 编写单元测试覆盖：
   - 正常：经典教材用例逐算法断言甘特图与指标
   - 同时到达、交错到达、中途到达（调度时进程尚未就绪）
   - 边界：单进程、quantum=1、burst 全相同、优先级全相同
   - 异常：空列表、重复 pid、非法 burst、非法 quantum
2. 不变式：任意时刻 CPU 至多运行一个进程；甘特图时间轴连续
3. 手工推演至少 2 组用例作为基准答案写入测试

## 交付要求

1. `SchedulingProcess.java`、`TimeSlice.java` - 数据类
2. `Scheduler.java` - 调度器接口
3. `FcfsScheduler.java`、`SjfScheduler.java`、`RoundRobinScheduler.java`、`PriorityScheduler.java` - 四种算法
4. `SchedulingStats.java`、`SchedulingSimulator.java` - 统计与驱动
5. `SchedulingDemo.java` - 四算法对比演示程序
6. `processes.txt` - 示例进程数据文件
7. 对应单元测试文件

## 提示

- 统一模式：维护"当前时间"循环，每轮从"已到达未完成"的进程集合中按算法规则选一个
- SJF 与优先级调度只在"选择键"上不同，考虑抽取公共逻辑
- RR 每次最多运行 quantum，剩余 burst > 0 就重新排队，注意新到达进程与重新入队进程的排队次序约定
- 甘特图就是 TimeSlice 序列的字符串化，先保证 slices 正确再渲染
- 上下文切换开销可在切换点把当前时间前移 overhead，观察对平均值的影响
