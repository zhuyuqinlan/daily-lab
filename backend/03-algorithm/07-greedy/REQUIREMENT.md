# 贪心算法

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

贪心算法是一种在每一步选择中都采取当前状态下最优（最有利）的选择，从而希望导致结果是全局最优的算法策略。贪心算法不从整体最优考虑，仅考虑局部最优，因此不一定能得到全局最优解，但对于许多问题确实能得到最优解。

理解贪心算法对于解决区间调度、最优装载、哈夫曼编码等问题至关重要，也是理解动态规划的基础。

## 目标

理解贪心算法的核心思想，掌握贪心选择性质和最优子结构，并能判断问题是否适合用贪心算法解决。

## 功能需求

1. 实现 `ActivitySelection` 类：选择最多的不重叠活动
2. 实现 `JumpGame` 类：判断是否能到达数组末尾
3. 实现 `JumpGameII` 类：计算到达末尾的最少跳跃次数
4. 实现 `PartitionLabels` 类：将字符串分割成尽可能多的片段
5. 实实现 `TaskScheduler` 类：计算任务调度的最短时间

## 输入

- 整数数组 `int[]`（JumpGame、JumpGameII）
- 字符串 `String`（PartitionLabels）
- 活动开始/结束时间数组（ActivitySelection）
- 字符数组 `char[]` 和冷却时间 `int n`（TaskScheduler）
- 数组长度范围：0 到 10000

## 输出

- ActivitySelection: 返回最多可选择的活动数量
- JumpGame: 返回 boolean
- JumpGameII: 返回最少跳跃次数
- PartitionLabels: 返回每个片段长度的列表
- TaskScheduler: 返回最短总时间

## 约束

1. 使用 Java 语言实现
2. 必须使用贪心策略，不能使用暴力解法
3. 时间复杂度要求 O(n log n) 或 O(n)
4. 空间复杂度要求 O(1) 或 O(n)
5. 代码需要有良好的命名和结构

## 性能要求

| 问题 | 暴力解法 | 贪心解法 |
|------|----------|----------|
| ActivitySelection | O(2ⁿ) | O(n log n) |
| JumpGame | O(2ⁿ) | O(n) |
| JumpGameII | O(2ⁿ) | O(n) |
| PartitionLabels | O(n²) | O(n) |
| TaskScheduler | O(n²) | O(n) |

## 异常情况

1. 输入数组/字符串为 `null` 时，抛出 `IllegalArgumentException`
2. 空数组/空字符串根据问题返回特定值
3. 无解时返回特定值（如 -1 或空列表）
4. 边界条件处理（单元素、全相同等）

## 验收标准

1. 所有贪心问题均能正确求解
2. ActivitySelection 正确选择最多不重叠活动
3. JumpGame 和 JumpGameII 正确计算跳跃
4. PartitionLabels 正确分割字符串
5. TaskScheduler 正确计算最短时间
6. 代码通过所有单元测试

## 测试要求

1. 编写单元测试覆盖以下场景：
   - 空数组/空字符串
   - 单元素/单字符
   - 正常情况测试
   - 边界值测试
   - 无解的情况
   - 大规模数据测试
2. 验证结果的正确性
3. 验证贪心策略的正确性
4. 验证 `null` 输入抛出异常

## 交付要求

1. `ActivitySelection.java` - 活动选择实现
2. `JumpGame.java` - 跳跃游戏实现
3. `JumpGameII.java` - 跳跃游戏II实现
4. `PartitionLabels.java` - 划分字母区间实现
5. `TaskScheduler.java` - 任务调度器实现
6. 所有问题的单元测试
7. 代码能通过所有测试

## 提示

- 贪心的关键是找到贪心策略（局部最优选择）
- 证明贪心策略的正确性通常需要数学证明
- 区间问题通常按结束时间排序
- 跳跃游戏问题维护当前能到达的最远位置