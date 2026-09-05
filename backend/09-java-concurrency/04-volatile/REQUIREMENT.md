# volatile

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

volatile 保证可见性与禁止指令重排，但不保证原子性——这三句话人人会背，检验标准是能否复现与解释。JMM 的 happens-before 规则借此落地：volatile 写 happens-before 后续的 volatile 读。

本任务复现可见性问题与原子性问题，验证 volatile 的能力边界，并分析双重检查锁。

## 目标

完成本任务后，你将能够：
- 复现无 volatile 的可见性问题并解释 JIT/缓存的角色
- 证明 volatile 不能保证复合操作原子性
- 解释 volatile 禁止重排对 DCL 单例的必要性
- 说出 happens-before 与 volatile 的关系

## 功能需求

1. **可见性实验（VisibilityDemo.java）**
   - 普通布尔标志控制子线程循环退出：主线程改标志，子线程可能不退出（记录现象）
   - 加 volatile 后稳定退出；用 -Xint 或取消循环内打印对比现象复现难度（写进笔记）
2. **原子性实验（AtomicityDemo.java）**
   - volatile int counter 上 8 线程各 1 万次自增，观察结果 < 期望
   - 对比 synchronized 修复版与 AtomicInteger 修复版（引用后续任务，验证正确即可）
3. **DCL 单例分析（DclSingleton.java）**
   - 实现带 volatile 的正确 DCL；注释说明无 volatile 时"半初始化对象"重排风险
   - 用 happens-before 规则文字推导为什么 volatile 使其安全
4. **单写多读实验（SingleWriterReader.java）**
   - 单线程写、多线程读的 volatile long 变量，验证无"半写"撕裂（64 位读写）

## 输入

- 线程数与迭代次数为程序常量（8 线程 × 10 万次）

## 输出

- 各实验的观察记录与数据
- DCL 安全性推导文字

## 约束

1. 使用 Java 8 或更高版本
2. 可见性实验需在笔记中说明"现象可能不易复现"的原因（JIT 优化、机器差异），并给出提高复现概率的方法
3. 禁止在本任务引入 Lock/原子类作为主要手段（修复对比除外）

## 性能要求

- 无特殊性能要求，重点在于理解概念

## 异常情况

- 可见性实验子线程可能永不退出：必须设置总超时兜底（如 10 秒后强制结束并报告）
- DCL 反例不要求真实触发重排（几乎不可稳定复现），以图解与推导为准

## 验收标准

1. 可见性实验记录完整并解释复现难度来源
2. 自增实验数据证明 volatile 不保证原子性
3. DCL 代码正确且推导文字符合 happens-before 规则
4. 单写多读实验结论正确
5. 编译运行无错误

## 测试要求

1. 多次运行可见性实验统计"不退出"频率
2. 自增实验在 2/8/16 线程下的丢失比例
3. DCL 在多线程并发首次获取下的单实例验证

## 交付要求

1. `VisibilityDemo.java`、`AtomicityDemo.java`、`DclSingleton.java`、`SingleWriterReader.java`
2. 附编译运行命令
3. 实验记录与推导文字

## 提示

- 循环体为空或只读标志时 JIT 更可能提升变量到寄存器，更容易复现不退出
- 自增 = 读、加、写三步，volatile 只保证每步看到最新值，不保证三步连续
- DCL 的 volatile 禁止"分配内存→赋值引用→初始化"的重排暴露
- 单写多读的 volatile long 在 32 位 JVM 上历史意义更大，笔记里点一下
