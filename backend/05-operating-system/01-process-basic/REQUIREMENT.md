# 进程与 IPC

## 难度: ★★★☆☆ | 预计时间: 3-4小时


## 背景

进程是操作系统对"正在运行的程序"的抽象：操作系统为每个进程维护一份进程控制块（PCB），并用状态机（新建、就绪、运行、阻塞、终止）管理其一生。进程模型是操作系统所有调度、内存、IO 机制的出发点，也是后续线程、调度任务的概念地基。

本任务用 Java 实现 PCB 与进程状态机模拟器，逐事件驱动状态变迁并输出日志，让你在不依赖真实内核的情况下观察进程的完整生命周期。

## 目标

完成本任务后，你将能够：
- 列出进程五状态模型的全部合法状态转移及触发事件
- 实现 PCB 数据结构并解释每个字段的用途
- 实现带非法转移检查的状态机模拟器
- 用事件序列驱动多个进程并发演化并输出状态日志
- 在真实 Linux 系统中用 ps/top 观察进程并对照模拟器概念

## 功能需求

1. **ProcessState**：状态枚举
   - 取值 NEW、READY、RUNNING、BLOCKED、TERMINATED
   - `boolean canTransitTo(ProcessState target)`：内置合法转移表（NEW→READY；READY→RUNNING；RUNNING→READY/BLOCKED/TERMINATED；BLOCKED→READY）
2. **Process**：PCB
   - 字段：`int pid`、`String name`、`ProcessState state`、`int priority`（1~10）、`int programCounter`、`List<String> stateHistory`
   - `void transitTo(ProcessState target)`：合法则变更状态并追加历史，非法抛出 `IllegalStateException`
   - `String history()`：输出形如 `NEW→READY→RUNNING→BLOCKED→READY` 的历史串
3. **ProcessSimulator**：事件驱动模拟
   - `void create(int pid, String name, int priority)`：创建 NEW 状态进程
   - `void admit(int pid)`、`void dispatch(int pid)`、`void preempt(int pid)`、`void block(int pid, String reason)`、`void wakeup(int pid)`、`void exit(int pid)`：对应各状态转移事件
   - `List<Process> snapshot()`：返回所有进程当前状态
   - `String log()`：返回按时间排序的事件日志，每行形如 `[t=3] pid=2 dispatch: READY->RUNNING`
4. **ProcessDemo**：模拟两个进程交错运行（创建→就绪→运行→阻塞→唤醒→退出）并打印日志与快照表
5. **进程间通信初探（IpcDemo.java）**
   - 管道：ProcessBuilder 启动子进程并用流双向传数据（父子进程通信）
   - 信号语义：对 Java 进程发送 SIGTERM/SIGKILL，观察 shutdown hook 的执行差异（复用 19-04 信号实验）
   - 文件锁（FileLock）作为共享资源互斥的最简演示
   - 笔记：对照 OS 理论 IPC 清单（管道/消息队列/共享内存/信号量/信号/套接字），标注 Java 各自的对应物与典型使用方（如 MQ=消息队列、Redis=共享内存思想）

## 输入

- `pid`：1~999 的正整数，模拟器内唯一
- `name`：长度 1~20 的非空字符串
- `priority`：1~10 的整数，数值越大优先级越高
- 事件序列：可来自代码或 `events.txt` 文本（每行一个事件，格式 `t=1 dispatch 2`）
- 事件时间戳 `t`：单调不减的非负整数

## 输出

- 快照表：每进程一行 `pid=2 name=worker state=BLOCKED priority=5 pc=128`
- 事件日志：每个成功转移一行，含时间、pid、事件名、状态变化
- `history()` 示例：`NEW→READY→RUNNING→BLOCKED→READY`
- 边界：对不存在 pid 的任何事件抛异常；进程 exit 后再接收任何事件均非法

## 约束

1. 使用 Java（JDK 8+）实现
2. 状态转移合法性只能由 `ProcessState.canTransitTo` 判定，模拟器不得绕过
3. 状态历史必须完整保留，不得只保留最新状态
4. 模拟为单线程确定性执行，不使用多线程
5. 代码需要说明每个事件对应的状态转移

## 性能要求

- 单个事件处理 O(1)
- 支持 1000 个进程、10^5 个事件的模拟在 1 秒内完成
- 无特殊性能要求，重点在于理解状态机与事件驱动模型

## 异常情况

1. 创建重复 pid：抛出 `IllegalArgumentException`
2. pid/name/priority 非法（越界、空名）：抛出 `IllegalArgumentException`
3. 非法状态转移（如 BLOCKED→RUNNING）：抛出 `IllegalStateException`，消息含当前态与目标态
4. 对不存在或已终止进程发事件：抛出 `IllegalArgumentException` 或 `IllegalStateException`（按转移表判定结果）
5. 事件时间戳回退（t 小于上一事件）：抛出 `IllegalArgumentException`

## 验收标准

1. 合法转移表覆盖五状态模型全部 6 条合法边，且拒绝其余所有组合
2. 单进程完整生命周期（创建→退出）的状态历史与手工推演一致
3. 两进程交错事件的日志顺序与事件序列一致
4. 日志行格式统一，可按时间重放整个演化过程
5. 所有非法输入与非法转移按约定抛异常
6. Demo 运行输出快照表与日志，进程最终均处于 TERMINATED
7. 代码通过全部单元测试
8. 进程间通信初探完成（管道/信号/文件锁三例）并能对照 OS IPC 清单

## 测试要求

1. 编写单元测试覆盖：
   - 转移表：枚举全部 25 种状态组合断言合法性
   - 生命周期：单个进程完整与中途阻塞两条路径
   - 多进程：交错事件、日志顺序
   - 异常：重复 pid、非法转移、不存在 pid、时间回退
2. 事件文件驱动：从 `events.txt` 读取事件序列重放并断言最终快照
3. 边界：priority=1 与 10、pid 边界值

## 交付要求

1. `ProcessState.java` - 状态枚举与转移表
2. `Process.java` - PCB 实现
3. `ProcessSimulator.java` - 事件驱动模拟器
4. `ProcessDemo.java` - 演示程序
5. `events.txt` - 示例事件序列文件
6. 对应单元测试文件

## 提示

- 先把 6 条合法转移边画成图再编码，canTransitTo 用 switch 或 Map 实现均可
- PCB 字段不求多，但要能支撑后续调度任务（优先级、程序计数器将来都有用）
- 日志建议在 transitTo 成功后统一记录，保证"状态变化"与"日志"不脱节
- 事件文件的解析保持简单：按空格 split 足够
- 顺手在 Linux 上跑一下 `ps -eo pid,stat,cmd`，把 S/R/Z 等状态字母与本任务的状态对应起来
