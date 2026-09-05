# 死锁

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

死锁是指一组进程互相持有对方需要的资源、永久阻塞的局面。产生死锁需要四个必要条件（互斥、持有并等待、不可剥夺、循环等待），破坏其一即可预防；银行家算法通过"试探分配后系统仍处于安全状态"来避免死锁；死锁检测则在资源分配图中找环即可。

本任务先用真实 Java 线程复现死锁，再实现银行家算法与死锁检测两个模拟器，把"死锁如何发生、如何避免、如何检测"三个层面全部落到可运行、可验证的代码上。

## 目标

完成本任务后，你将能够：
- 列出死锁四个必要条件并各举一个破坏手段
- 用两个线程与两把锁稳定复现死锁并解释锁序问题
- 实现银行家算法的安全性检查并求出安全序列
- 判断一次资源请求应批准还是等待
- 实现死锁检测算法并识别死锁进程集合

## 功能需求

1. **DeadlockDemo**：死锁复现
   - `void run()`：两个线程分别以相反顺序获取 lockA、lockB，稳定进入死锁
   - `boolean detectByTimeout(long timeoutMs)`：通过线程状态与超时判断演示程序是否陷入死锁
2. **BankerAlgorithm**：银行家算法
   - 构造器 `BankerAlgorithm(int[] available, int[][] max, int[][] allocation)`
   - `boolean isSafe()` 与 `int[] safeSequence()`：执行安全性检查，安全返回一个安全序列，不安全返回空数组
   - `boolean request(int pid, int[] request)`：试探分配并做安全性检查，安全则落实分配返回 true，否则回滚返回 false
3. **DeadlockDetector**：死锁检测
   - 构造器接收"已分配矩阵 allocation、请求矩阵 request、资源总量 total"
   - `List<Integer> detect()`：用"找出可完成进程并回收其资源"的化简算法找出无法完成的进程集合，非空即存在死锁
4. **DeadlockSimulator**：整合演示
   - 内置 3 进程 3 类资源的场景，分别演示安全、不安全、检测出死锁三种结局并打印矩阵快照与结论

## 输入

- 资源种类 m：1~10；进程数 n：1~10
- `available`：长度 m，元素 0~100；`max`、`allocation`、`request`：n×m 矩阵，元素 0~100
- 约束：allocation[i][j] ≤ max[i][j]；各列分配之和 + available = total
- `DeadlockDemo` 超时参数：100~10000 毫秒

## 输出

- `safeSequence()` 示例：`[2, 0, 1]`；不安全时返回空数组
- `request` 返回 true/false，false 时系统状态必须与调用前完全一致（回滚）
- `detect()` 返回陷入死锁的 pid 列表，如 `[1, 2]`
- Demo 打印三种场景的矩阵快照与判定结论
- 边界：所有进程立即可完成时 detect 返回空列表；available 全 0 且无进程可完成时 isSafe 为 false

## 约束

1. 使用 Java（JDK 8+）实现
2. 银行家算法必须实现教科书标准流程：Need = Max - Allocation，逐个寻找 Need ≤ Available 的可完成进程并回收
3. `request` 失败时必须完整回滚，不得留下半分配状态
4. `DeadlockDemo` 只用 `synchronized` 与基本线程设施复现死锁，禁止使用会自动规避死锁的并发工具
5. 代码需要说明安全性检查与死锁检测的区别

## 性能要求

- 安全性检查复杂度 O(n²·m)，n、m ≤ 10 时应在 1 毫秒内完成
- 支持连续 10^4 次请求判定在 1 秒内完成
- 无特殊性能要求，重点在于算法正确性

## 异常情况

1. 矩阵尺寸与 n、m 不符：抛出 `IllegalArgumentException`
2. `allocation[i][j] > max[i][j]`：构造时抛出 `IllegalArgumentException`
3. `request` 数量超过该进程的 Need：返回 false（视为非法请求拒绝），并在注释说明
4. `request` 中某资源量超过 available：按标准算法返回 false（等待）
5. `pid` 越界、矩阵为 `null`：抛出 `IllegalArgumentException`

## 验收标准

1. 教材经典银行家用例（如 5 进程 3 资源）求得的安全序列与教材答案一致
2. 构造不安全状态时 `isSafe()` 返回 false、`safeSequence()` 为空
3. `request` 批准后矩阵更新正确；拒绝后所有矩阵与调用前逐元素相等
4. 死锁检测对"循环等待"场景返回正确的死锁进程集合
5. `DeadlockDemo` 能稳定复现死锁并通过超时检测确认
6. 所有非法矩阵按约定抛异常
7. 代码通过全部单元测试

## 测试要求

1. 编写单元测试覆盖：
   - 银行家：安全状态求序列、不安全状态判定、请求批准/拒绝/回滚
   - 检测：无死锁返回空、两进程环、部分进程死锁（其余正常完成）
   - Demo：死锁复现的超时检测
   - 异常：尺寸不符、allocation > max、null、pid 越界
2. 随机测试：随机生成满足约束的矩阵 100 组，isSafe 与 detect 对"系统是否可全部完成"的结论一致
3. 回滚验证：拒绝请求前后矩阵逐元素断言相等

## 交付要求

1. `DeadlockDemo.java` - 死锁复现演示
2. `BankerAlgorithm.java` - 银行家算法
3. `DeadlockDetector.java` - 死锁检测
4. `DeadlockSimulator.java` - 三种结局的整合演示
5. 对应单元测试文件

## 提示

- 复现死锁的关键是让两个线程交错到"各持一把锁"的窗口，可插入 sleep 扩大窗口
- 安全性检查就是"模拟放行所有能完成的进程并回收其资源"，注意用布尔数组标记已完成
- 回滚最简单的实现：先拷贝矩阵再试探，失败就丢弃副本
- 死锁检测算法与安全性检查结构相似，差别在于它是"诊断"而非"决策"，判定依据是当前请求而非 Need
- 写 Demo 时先想清楚打印什么才能让人看出"死锁发生了"（如线程状态与等待对象）
