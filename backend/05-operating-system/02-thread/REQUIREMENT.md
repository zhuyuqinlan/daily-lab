# 线程

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

线程是操作系统调度的最小单位：同一进程内的多个线程共享地址空间，切换成本低于进程，但也因此引入共享变量的竞态条件。"多个线程同时给同一个计数器自增，结果比预期少"是理解为什么需要同步机制的最直接实验。

本任务是操作系统阶段第二个动手任务：用 Java 真实线程（而非模拟）完成线程创建、生命周期观察与竞态条件复现，先看见问题，后续同步任务才能理解解决方案。

## 目标

完成本任务后，你将能够：
- 用三种方式（继承 Thread、实现 Runnable、线程池）创建线程并说明适用场景
- 观察 Java 线程六种状态的实时迁移
- 复现共享计数器的丢失更新问题并解释发生原因
- 用 synchronized 将同一计数器修正为线程安全
- 使用 join 控制线程执行顺序并统计并发加速比

## 功能需求

1. **ThreadCreationDemo**：三种创建方式
   - 分别以继承 `Thread`、实现 `Runnable`、`ExecutorService` 三种方式各启动 3 个线程，每个线程打印自己的名称与循环轮次
   - main 方法等待全部结束后打印 `all done`
2. **ThreadLifecycleObserver**：状态观察
   - `void observe()`：启动一个工作线程，主线程轮询其 `getState()` 并记录出现过的状态（NEW、RUNNABLE、TIMED_WAITING、BLOCKED、WAITING、TERMINATED）
   - `Set<Thread.State> observedStates()`：返回观察到的状态集合
3. **Counter**：共享计数器
   - `void increment()`：执行 `count++`；`void incrementSync()`：synchronized 版本；`long get()`
4. **RaceConditionDemo**：竞态复现
   - `long run(int threads, int increments, boolean sync)`：threads 个线程各执行 increments 次自增（sync 选择是否加锁），join 后返回计数器终值
   - main 用 4 线程 × 100000 次、不加锁运行 10 轮，打印每轮终值与期望值 400000 的偏差
5. **SpeedupDemo**：加速比
   - 用 1、2、4 个线程并行执行同一批纯计算任务（各约 200ms 的忙等循环），join 计时并打印加速比

## 输入

- `threads`：1~64；`increments`：1~10^6
- 生命周期观察的轮询间隔：10~100 毫秒
- 线程名称：非空字符串，长度 ≤ 20
- 忙等任务的规模：以循环次数计 10^5 ~ 10^8

## 输出

- `ThreadCreationDemo` 控制台交错输出各线程名称与轮次，最后输出 `all done`
- `RaceConditionDemo` 输出示例：`round 1: expected=400000, actual=387213, lost=12787`（数值每次运行不同）
- sync=true 时 actual 恒等于 400000
- `SpeedupDemo` 输出形如 `threads=4, speedup=3.2x`（上限受 CPU 核数限制）
- 边界：threads=1 时加速比约为 1x；increments=1 时不加锁也可能不出错（竞态是概率性的，需在报告中说明）

## 约束

1. 使用 Java（JDK 8+）实现
2. 本任务只允许使用 `Thread`、`Runnable`、`synchronized`、`join`、`sleep` 等基础设施；竞态演示环节禁止使用 `AtomicLong`、`Lock`、并发集合等高级工具（这些留给同步任务）
3. 观察状态的轮询不得 busy-wait 占满 CPU，需 `Thread.sleep` 间隔
4. 所有 Demo 的 main 方法必须能在 30 秒内自然结束
5. 代码需要说明竞态产生的交错场景

## 性能要求

- `RaceConditionDemo` 单轮（4 线程 × 10^5 次）应在 1 秒内完成
- 无特殊性能要求，重点在于观察现象而非追求吞吐

## 异常情况

1. `threads`/`increments` 超出范围：抛出 `IllegalArgumentException`
2. 线程名为 `null` 或空：抛出 `IllegalArgumentException`
3. `join` 被中断：恢复中断标志并返回，不得吞掉 `InterruptedException`
4. 生命周期观察超时（子线程 10 秒未终止）：抛出 `IllegalStateException` 防止死等

## 验收标准

1. 三种线程创建方式均正确运行且能等待全部结束
2. 生命周期观察至少记录到 NEW、RUNNABLE、TIMED_WAITING、TERMINATED 四种状态
3. 不加锁竞态：10 轮中至少出现一次 actual < expected（丢失更新被复现）
4. 加锁竞态：任意轮次 actual 恒等于 expected
5. join 语义正确：Demo 不提前打印 `all done`
6. 所有非法输入按约定抛异常，中断被正确传播
7. 代码通过全部单元测试

## 测试要求

1. 编写单元测试覆盖：
   - Counter：单线程下 increment 与 incrementSync 结果一致
   - 竞态：4 线程 × 10^5 次不加锁运行多轮断言"可能小于期望"；加锁运行断言恒等
   - 生命周期：断言状态集合包含至少 4 种状态（TIMED_WAITING 可放宽）
   - 异常：非法 threads/increments
2. 加速比测试仅冒烟验证（CI 环境核数不定，不做严格断言）
3. 手工验收：多次运行 Demo 观察竞态数值波动

## 交付要求

1. `ThreadCreationDemo.java` - 三种创建方式演示
2. `ThreadLifecycleObserver.java` - 状态观察器
3. `Counter.java` - 共享计数器（含非同步与 synchronized 两个方法）
4. `RaceConditionDemo.java` - 竞态条件复现
5. `SpeedupDemo.java` - 并行加速比演示
6. 对应单元测试文件

## 提示

- `count++` 实际是"读-改-写"三步，两个线程交错执行就会丢更新，可据此解释实验结果
- join 的本质是"等待目标线程 TERMINATED"，注意它必须在启动之后调用
- 观察线程状态时让工作线程 sleep 或等锁，才能看到 WAITING/TIMED_WAITING
- 加速比受核数与任务并行度限制，单核机器上 4 线程不会有加速，属正常现象
- 竞态是概率性的：如果一轮没复现，加大 increments 或多跑几轮
- 想一想：把 increments 拆小、线程数加大，丢失更新的比例如何变化
