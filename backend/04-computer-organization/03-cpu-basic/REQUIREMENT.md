# CPU 基础

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景
CPU 的本质是一个按照"取指 → 译码 → 执行 → 访存 → 写回"周期不断循环的状态机。寄存器组保存少量高速状态，ALU 负责运算，程序计数器（PC）决定下一条指令的位置。理解这个循环，就理解了程序在硬件上运行的最小模型。

本任务把前面实现的 ALU 部件与寄存器概念整合成一个单周期 CPU 模拟器，执行一个极简指令集，为指令集编码（下一任务）和汇编器任务奠定运行环境。

## 目标
完成本任务后，你将能够：
- 描述单周期 CPU 五个阶段的职责与数据流向
- 实现 4 个通用寄存器、PC 与零标志的寄存器组
- 模拟执行装载、存取、算术、比较跳转、停机共 8 条指令
- 跟踪并打印每条指令执行后的 PC 与寄存器状态，并用累加 1~5 的小程序验证模拟器正确性

## 功能需求
1. **RegisterFile**：寄存器组
   - 构造器分配 R0~R3 共 4 个 16 位通用寄存器及 PC、ZERO 零标志
   - `int read(int index)`、`void write(int index, int value)`、`int getPc()`、`void setPc(int value)`
2. **Alu**：算术逻辑单元
   - `AluResult execute(AluOp op, int a, int b)`：支持 ADD、SUB、AND、OR、NOT（忽略 b）、CMP
   - `AluResult` 含 `result` 与 `zero` 标志；CMP 只置零标志（a == b 时 zero=true），不产生运算结果
3. **CpuSimulator**：单周期 CPU
   - 构造器 `CpuSimulator(int[] memory)`：内存 256 字，指令与数据同放（冯·诺依曼结构）
   - `void step()`：执行一个完整周期（取指、译码、执行、访存、写回）
   - `void run()`：连续执行直到 HALT 或 PC 越界；`boolean isHalted()`
   - `String lastTrace()`：返回最近一条指令的执行轨迹（阶段、PC、寄存器变化）
4. **指令集**（16 位定长，本任务可暂用整数常量硬编码）：`LOAD rd, addr`；`STORE rs, addr`；`ADD/SUB/AND/OR rd, rs, rt`；`BEQ rs, rt, offset`；`JMP addr`；`HALT`

## 输入
- 内存数组 `int[] memory`：长度 1~256，每个元素 0~65535，指令以操作码整数硬编码写入
- `step`/`run` 无参数，程序通过构造内存注入
- 寄存器下标 0~3；地址 0~255；BEQ 偏移 -128~127（相对 PC）

## 输出
- `run()` 结束后可通过 `RegisterFile` 读取最终寄存器与内存状态
- `lastTrace()` 示例：`PC=3 ADD R1,R1,R2 => R1=6, PC=4`
- 求和程序（R1 累加 1~5）结束后 R1 = 15
- 边界：HALT 后再调用 `step()` 不产生任何状态变化；PC 越界时停机并可通过 `isHalted()` 观察

## 约束
1. 使用 Java（JDK 8+）实现
2. 必须按阶段拆分方法：`fetch()`、`decode()`、`execute()`、`memoryAccess()`、`writeBack()`，各司其职
3. 指令执行必须在单周期内完成，不模拟流水线
4. R0 不作特殊约定（可作为普通寄存器），行为需在注释中明确
5. 内存读写不做只读保护，取指时将内存值视为指令整数

## 性能要求
- 单条指令执行 O(1)
- 连续执行 10^6 条指令应在 1 秒内完成（可用循环程序压测）
- 无特殊性能要求，重点在于理解指令周期与数据通路

## 异常情况
1. 内存数组为 `null` 或长度超过 256：构造时抛出 `IllegalArgumentException`
2. 寄存器下标不在 0~3：`read`/`write` 抛出 `IllegalArgumentException`
3. 取指得到非法操作码：`step()` 抛出 `IllegalStateException`，消息包含 PC 与该指令值
4. 内存地址越界（>255 或 <0）：抛出 `IllegalStateException`
5. `run()` 遇到 PC 越界：不停机崩溃，而是标记 halted 并返回（防死循环）

## 验收标准
1. 五阶段方法职责清晰，`step()` 一次恰好执行一条指令
2. 每条指令行为符合定义（LOAD/STORE 读写内存、BEQ 在零标志置位时跳转、JMP 无条件跳转）
3. 累加 1~5 的程序运行后 R1 = 15 且正确停机
4. `lastTrace()` 能还原每条指令的关键状态变化
5. 非法操作码、越界地址、非法寄存器号按约定抛异常；HALT 后 CPU 状态冻结，重复 step/run 无副作用
6. 代码通过全部单元测试

## 测试要求
1. 编写单元测试覆盖：
   - 单指令：每条指令单独装载并执行，断言寄存器/内存/PC
   - 分支：BEQ 成立与不成立两种路径
   - 程序级：累加程序、用条件分支跳出循环的程序
   - 异常：非法操作码、地址越界、寄存器号越界
2. 轨迹验证：对 3~5 条指令的程序逐条断言 `lastTrace()` 内容
3. 压测与边界：一个循环 10^6 次的程序验证性能；内存仅 1 字（HALT）时 `run()` 立即停机

## 交付要求
1. `RegisterFile.java` - 寄存器组
2. `Alu.java`、`AluOp.java`、`AluResult.java` - ALU 及结果类型
3. `Opcode.java` - 指令操作码常量（枚举或 int 常量类）
4. `CpuSimulator.java` - 单周期 CPU 模拟器；`SumProgram.java` - 装载累加 1~5 程序的工厂类（返回 int[] 内存镜像）
5. 对应单元测试文件与 Demo 程序

## 提示
- 先画数据通路草图：PC → 取指 → 译码出寄存器号/地址 → ALU → 写回，再映射成方法
- 译码阶段把指令整数拆成操作码与操作数字段，为下一任务"指令集编码"做准备
- BEQ 的偏移是相对 PC 的，注意"取指后 PC 已加一"带来的偏移基准问题
- 用 `lastTrace()` 串联每一步，调试模拟器时比断点更直观
- HALT 的实现可以是一个 halted 标志，step 开头检查即可
