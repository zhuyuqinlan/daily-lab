# 操作系统项目

## 难度: ★★★★☆ | 预计时间: 6-8小时

## 背景

前九个任务分别实现了进程、调度、同步、死锁、内存、页面置换、文件系统与 IO 管理的独立模拟器。真实的操作系统是这些机制的有机整体：进程通过系统调用请求服务，内核按调度策略分配 CPU，按页表管理内存，按文件系统组织数据。

本任务是操作系统阶段的收官项目：把已有的独立模拟器整合为一个"内核"，对外提供系统调用接口与一个可交互的模拟 Shell，用命令驱动进程创建、内存分配、文件读写全流程，形成对操作系统全局图景的完整认知。

## 目标

完成本任务后，你将能够：
- 设计并实现系统调用接口，理解用户态与内核态的边界
- 将调度器、内存管理、文件系统整合为统一的内核子系统
- 实现一个支持 ps/kill/mem/ls/cat 等命令的模拟 Shell
- 用脚本驱动多进程并发运行并观察资源竞争
- 解释"一条命令从 Shell 到内核再到硬件"的完整路径

## 功能需求

1. **Syscall**：系统调用枚举
   - 取值 FORK、KILL、ALLOC、FREE、READ、WRITE、LS、PS、TICK 等，每个系统调用定义参数个数约定
2. **Kernel**：内核主体
   - `Object syscall(Syscall call, Object... args)`：统一系统调用入口，分发到子系统并返回结果；非法参数抛 `IllegalArgumentException`
   - 内部持有：进程状态机（复用进程基础任务）、`RoundRobinScheduler`（quantum=2）、页面置换模拟器（frameCount=4，LRU）、`SimpleFileSystem`
   - `void tick()`：时钟中断驱动一次调度（运行当前进程一个时间片，页访问序列同步推进）
3. **Shell**：交互解释器
   - `String execute(String line)`：解析命令行，调用内核系统调用，返回文本结果；`exit` 结束会话
   - `void loop()`：从标准输入循环读取命令直到 exit（交互模式）
   - 支持命令：`fork <name> <priority>`、`kill <pid>`、`ps`、`mem`、`alloc <pages>`、`free <addr>`、`mkdir <path>`、`write <path> <text>`、`cat <path>`、`ls [path]`、`tick [n]`、`exit`
4. **ScriptRunner**
   - `String run(Path script)`：逐行执行脚本中的命令并收集输出，`#` 开头为注释，用于确定性验收
5. **OsDemo**
   - `main` 提供两种模式：交互模式（控制台）与脚本模式（读 `demo-script.txt`），打印每步命令与内核响应

## 输入

- Shell 命令见上；priority 取 1~10；pages 取 1~8
- 脚本文件：每行一条命令
- 页访问序列：进程创建时由内核自动生成（如页号 = pid*10 + i 递增）
- 命令参数类型：pid 为整数，路径为 `/` 开头绝对路径

## 输出

- `ps`：进程表 `pid=1 name=job1 state=READY prio=3`
- `mem`：页框占用表与缺页统计，如 `F0<-P12 F1<-P13 ... faults=7`
- `cat`：文件内容；`ls`：目录列表；每条命令执行后输出回显
- `tick n` 推进 n 个时间片并打印每次调度决策，如 `tick 3: run pid=1 (READY->RUNNING)`
- 边界：kill 不存在进程返回 `error: no such pid`；脚本末尾未 exit 时自然结束；未知命令返回 `error: unknown command`

## 约束

1. 使用 Java（JDK 8+）实现
2. 必须复用此前任务实现的核心类（调度、页置换、文件系统至少三者），不得重新实现平行版本；如需适配，写薄包装层并注释
3. 所有功能只能通过 `Kernel.syscall` 触达子系统，Shell 不得绕过内核直接操作子系统对象
4. 单线程事件驱动模拟，`tick` 是唯一的并发推进手段
5. 代码需要说明关键设计决策（如复用方式、适配器取舍）

## 性能要求

- 单条命令响应在 100 毫秒内完成
- 执行 1000 行脚本的完整流程应在 10 秒内完成
- 无特殊性能要求，重点在于架构整合的正确性与可观察性

## 异常情况

1. 命令参数个数或类型错误：返回 `error: bad arguments for <cmd>`，不中断交互
2. 操作不存在的资源（pid、路径、地址）：返回 `error: no such <resource>`
3. `Kernel.syscall` 收到 `null` 系统调用：抛出 `IllegalArgumentException`
4. 子系统抛出的异常须被 Shell 捕获并转为错误行输出，交互不得崩溃退出
5. 脚本文件不存在：`ScriptRunner` 抛出 `java.io.IOException`

## 验收标准

1. 一条脚本完整走通：fork 2 个进程 → tick 数轮调度 → alloc 触发页置换 → mkdir/write/cat 文件 → ps/mem 观察状态 → exit
2. `ps` 状态与进程状态机转移规则一致；调度决策符合 RR quantum=2
3. `alloc` 后页框状态与 LRU 置换行为一致，缺页计数正确累计
4. `write` 后 `cat` 读回内容一致；`ls` 反映目录结构
5. Shell 不绕过内核：所有命令均经 `syscall` 分发（代码结构可检查）
6. 错误命令与错误参数返回错误行而非崩溃，交互可持续
7. 代码通过全部单元测试，脚本模式输出与手工推演一致

## 测试要求

1. 编写单元测试覆盖：
   - syscall 分发：每个系统调用至少一条成功路径与一条失败路径
   - 调度整合：fork 后 tick 的运行序列符合 RR
   - 内存整合：alloc 触发缺页与 LRU 淘汰
   - Shell：命令解析、错误处理、未知命令、参数错误不崩溃
   - 脚本：端到端运行示例脚本并断言关键输出行
2. 边界：连续 kill、重复 fork 同名、cat 不存在文件、tick 0
3. 回归：复用子系统时沿用其原有单元测试，保证整合未破坏行为

## 交付要求

1. `Syscall.java`、`Kernel.java` - 系统调用与内核
2. `Shell.java`、`ScriptRunner.java` - 交互解释器与脚本执行
3. `OsDemo.java` - 双模式入口
4. `demo-script.txt` - 端到端演示脚本
5. 集成的前序任务类（或适配包装类，如 `KernelRoundRobinAdapter.java`）
6. 对应单元测试文件

## 提示

- 先画模块图：Shell → Kernel →（进程/调度/内存/文件）四个子系统，明确每条命令的调用链再动手
- 系统调用统一入口用 switch 分发即可，重点是参数校验与错误约定的一致性
- tick 是这个模拟世界的"时钟中断"，把调度推进、页访问推进都挂在 tick 上，时序最清晰
- 复用前序类遇到接口不合时，优先写适配器而不是改前序代码，保护已完成并测试过的实现
- 演示脚本按"能讲出故事"设计：让观察者能从输出看出进程竞争 CPU、页面被淘汰、文件被创建的全过程
