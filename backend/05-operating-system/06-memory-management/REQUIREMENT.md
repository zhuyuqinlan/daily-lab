# 内存管理

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

操作系统要把有限的物理内存分配给多个进程，最朴素的方式是连续分配：把内存划成若干分区。分配算法（首次适应、最佳适应、最坏适应）决定了查找速度与碎片形态，回收时的相邻空闲块合并则决定碎片是否会不断恶化。这些概念同样是理解 malloc 与 JVM 堆分配的基础。

本任务实现一个可配置策略的内存分配模拟器，用一系列分配/回收请求观察内存布局与外部碎片的变化，输出 ASCII 内存图让分配行为可视化。

## 目标

完成本任务后，你将能够：
- 说明首次/下次/最佳/最坏适应四种策略的选择规则
- 实现分配、回收与相邻空闲块合并的完整流程
- 量化外部碎片随请求序列的演化
- 用 ASCII 图渲染内存布局并手工核对
- 对比四种策略在同一请求序列下的表现差异

## 功能需求

1. **FreeBlock**：空闲分区
   - 字段：`int start`、`int size`，支持按 start 排序
2. **MemoryAllocator**：策略接口
   - `int allocate(int size)`：按策略选择空闲块，返回起始地址；无合适块返回 -1
   - 实现类：`FirstFitAllocator`（第一个满足的块）、`NextFitAllocator`（从上次结束位置继续找）、`BestFitAllocator`（满足条件的最小块）、`WorstFitAllocator`（最大块）
3. **MemoryManager**：模拟器主体
   - 构造器 `MemoryManager(int totalSize, MemoryAllocator strategy)`：totalSize 取 256~65536
   - `boolean free(int address, int size)`：释放分区并合并相邻空闲块（左邻、右邻、双侧三种情况）
   - `List<FreeBlock> freeList()`：当前空闲分区列表（按地址升序）
   - `double fragmentation()`：外部碎片度量 = 1 - 最大空闲块/总空闲量
4. **MemoryVisualizer**
   - `String render(MemoryManager manager)`：输出 ASCII 内存图，如 `[##P1#|..free..|##P2#]`，各区宽度按实际大小比例绘制并附图例
5. **MemoryDemo**：对同一请求序列（分配 A/B/C、释放 B、分配 D…共 10 步）分别用四种策略执行，逐步打印布局与碎片度

## 输入

- 总内存 `totalSize`：256~65536，模拟粒度 1 单位
- 分配请求 `size`：1 ~ totalSize
- 释放请求：address + size 必须与此前某次分配完全匹配
- 请求序列可来自代码或 `requests.txt`（每行 `ALLOC size` 或 `FREE addr size`）

## 输出

- `allocate` 返回分配起始地址（int）；无法满足返回 -1
- `free` 成功返回 true；地址/大小与任何在用分区不匹配返回 false
- `render` 输出比例正确的 ASCII 图与图例
- `fragmentation()` 取值 0~1，无空闲内存时定义为 0
- 边界：分配整个内存后 freeList 为空；释放首块/末块时与内存边界的合并正确

## 约束

1. 使用 Java（JDK 8+）实现
2. 空闲块数据结构自行实现（有序数组或链表均可）
3. 回收合并必须处理左邻、右邻、两侧同时相邻三种情况
4. 四种策略必须复用 `MemoryManager` 的分区维护逻辑，差异只在"选择哪个空闲块"
5. 代码需要说明每种策略的选择规则

## 性能要求

- 分配/回收单次操作 O(空闲块数)
- 处理 10^4 次请求应在 1 秒内完成
- 无特殊性能要求，重点在于理解策略差异与碎片演化

## 异常情况

1. `totalSize` 超出 256~65536 或非正：抛出 `IllegalArgumentException`
2. `size` ≤ 0 或大于总内存：`allocate` 抛出 `IllegalArgumentException`
3. `free` 的参数与任何在用分区不匹配：返回 false（不抛异常，注释说明）
4. 重复释放同一分区：第二次返回 false
5. `requests.txt` 格式错误：抛出 `IllegalArgumentException` 并含行号

## 验收标准

1. 教材用例（总 1024，A=200、B=300、C=250、释放 B、D=280）下四种策略的分配地址与手工推演一致
2. 首次适应与最佳适应在同一序列上至少出现一次不同选择（构造差异用例验证）
3. 回收合并三种情况（左邻、右邻、双侧）均正确
4. `fragmentation` 计算正确，且能反映"最坏适应碎片更多"的趋势
5. ASCII 图与 freeList 数据一致
6. 所有非法输入按约定处理（抛异常或返回 false）
7. 代码通过全部单元测试

## 测试要求

1. 编写单元测试覆盖：
   - 正常：顺序分配、部分释放、再分配（复用空闲块）
   - 合并：左邻、右邻、双侧、无相邻
   - 边界：size 等于整块空闲、恰好等于空闲块大小的分配、全内存分配与全释放
   - 异常：非法 size、重复释放、错误格式文件
2. 策略对比：固定序列下断言四种策略各自的选择结果
3. 压测：10^4 次随机分配/回收后，总空闲量 + 已分配量 == totalSize（守恒断言）

## 交付要求

1. `FreeBlock.java` - 空闲分区
2. `MemoryAllocator.java` - 策略接口
3. `FirstFitAllocator.java`、`NextFitAllocator.java`、`BestFitAllocator.java`、`WorstFitAllocator.java` - 四种策略
4. `MemoryManager.java` - 模拟器主体
5. `MemoryVisualizer.java`、`MemoryDemo.java` - 可视化与演示
6. `requests.txt` - 示例请求序列
7. 对应单元测试文件

## 提示

- 把空闲块维护成按地址有序的列表，合并时检查前后邻居即可
- 四种策略的差别只在"遍历时选中第一个满足的还是极值块"，先写 FirstFit 再改造成其余三个
- NextFit 需要记住"上次分配到的位置"，注意到达末尾要回绕到开头
- fragmentation 用"最大空闲块占总空闲量的比例"度量，能直观反映碎片化程度
- 随机压测中分配可能失败（返回 -1），序列生成器要能容忍并继续
