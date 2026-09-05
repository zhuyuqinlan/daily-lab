# 动态规划基础

## 难度: ★★★★☆ | 预计时间: 4-6小时

## 背景

动态规划（Dynamic Programming，简称 DP）是算法设计中最重要的方法之一。它通过将复杂问题分解为重叠子问题，存储子问题的解来避免重复计算，从而将指数级复杂度降低到多项式级。动态规划广泛应用于最优化问题，如最短路径、背包问题、字符串编辑距离等。

理解动态规划的核心思想（最优子结构、重叠子问题、状态转移方程）是掌握高级算法的关键，也是技术面试的重点考察内容。

## 目标

理解动态规划的核心思想，掌握状态定义和状态转移方程的设计方法，并能应用动态规划解决基础问题。

## 功能需求

1. 实现 `Fibonacci` 类：计算第 n 个斐波那契数（DP 优化）
2. 实现 `ClimbingStairs` 类：计算爬到第 n 阶楼梯的方法数
3. 实现 `CoinChange` 类：计算凑成目标金额的最少硬币数
4. 实现 `LongestIncreasingSubsequence` 类：找到最长递增子序列长度
5. 实现 `01Knapsack` 类：解决 0-1 背包问题

## 输入

- 整数 n（Fibonacci、ClimbingStairs）
- 硬币数组 `int[] coins` 和目标金额 `int amount`（CoinChange）
- 整数数组 `int[]`（LongestIncreasingSubsequence）
- 物品重量数组 `int[] weights`、价值数组 `int[] values`、背包容量 `int capacity`（01Knapsack）
- 数组长度范围：0 到 10000
- n 范围：0 到 1000

## 输出

- Fibonacci: 返回第 n 个斐波那契数
- ClimbingStairs: 返回方法数
- CoinChange: 返回最少硬币数，无解返回 -1
- LongestIncreasingSubsequence: 返回最长递增子序列长度
- 01Knapsack: 返回最大价值

## 约束

1. 使用 Java 语言实现
2. 必须使用动态规划，不能使用暴力递归
3. 时间复杂度要求 O(n²) 或 O(n * W)，W 为背包容量
4. 空间复杂度可以优化到一维数组
5. 代码需要有良好的命名和结构
6. 需要能推导状态转移方程

## 性能要求

| 问题 | 递归复杂度 | DP复杂度 |
|------|------------|----------|
| Fibonacci | O(2ⁿ) | O(n) |
| ClimbingStairs | O(2ⁿ) | O(n) |
| CoinChange | O(2ⁿ) | O(n * amount) |
| LongestIncreasingSubsequence | O(2ⁿ) | O(n²) |
| 01Knapsack | O(2ⁿ) | O(n * W) |

## 异常情况

1. 输入数组/参数为 `null` 时，抛出 `IllegalArgumentException`
2. 空数组返回特定值
3. CoinChange 无解返回 -1
4. 边界条件处理（n=0, n=1 等）

## 验收标准

1. 所有动态规划问题均能正确求解
2. Fibonacci 使用 DP 优化，避免重复计算
3. ClimbingStairs 正确推导状态转移方程
4. CoinChange 正确处理无解情况
5. LongestIncreasingSubsequence 正确计算 LIS 长度
6. 01Knapsack 正确解决背包问题
7. 代码通过所有单元测试

## 测试要求

1. 编写单元测试覆盖以下场景：
   - 边界条件（n=0, n=1）
   - 正常情况测试
   - 无解的情况
   - 大规模数据测试
2. 验证结果的正确性
3. 验证 DP 优化效果（对比递归）
4. 验证 `null` 输入抛出异常

## 交付要求

1. `Fibonacci.java` - 斐波那契数列实现
2. `ClimbingStairs.java` - 爬楼梯实现
3. `CoinChange.java` - 零钱兑换实现
4. `LongestIncreasingSubsequence.java` - 最长递增子序列实现
5. `Knapsack01.java` - 0-1背包实现
6. 所有问题的单元测试
7. 代码能通过所有测试

## 提示

- 动态规划三步曲：定义状态、推导转移方程、确定初始条件
- 自顶向下（记忆化搜索）和自底向上（递推）是两种实现方式
- 画表格可以帮助理解状态转移过程
- 空间优化通常可以通过滚动数组实现