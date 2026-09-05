# 动态规划进阶

## 难度: ★★★★☆ | 预计时间: 4-6小时

## 背景

动态规划进阶涉及更复杂的状态定义和转移方程设计，包括多维 DP、区间 DP、树形 DP 等。这些问题通常需要更深的洞察力来定义状态和推导转移方程，是算法能力的进一步提升。

掌握动态规划进阶对于解决编辑距离、最长公共子序列、股票买卖、博弈论等问题至关重要，是高级工程师和架构师的必备技能。

## 目标

理解复杂动态规划问题的状态设计，掌握多维 DP、区间 DP 等技巧，并能应用动态规划解决复杂问题。

## 功能需求

1. 实现 `LongestCommonSubsequence` 类：计算两个字符串的最长公共子序列长度
2. 实现 `EditDistance` 类：计算将一个字符串转换为另一个字符串的最少操作数
3. 实现 `UniquePaths` 类：计算从左上角到右下角的不同路径数
4. 实现 `MaximalSquare` 类：找到只包含 1 的最大正方形面积
5. 实现 `BestTimeToBuyAndSellStock` 类：计算股票买卖的最大利润（最多交易 k 次）

## 输入

- 两个字符串 `String text1, String text2`（LongestCommonSubsequence、EditDistance）
- 网格大小 `int m, int n`（UniquePaths）
- 二维矩阵 `char[][] matrix`（MaximalSquare）
- 股票价格数组 `int[] prices` 和最大交易次数 `int k`（BestTimeToBuyAndSellStock）
- 字符串长度范围：0 到 1000
- 网格大小范围：1 到 100
- 价格数组长度范围：0 到 10000

## 输出

- LongestCommonSubsequence: 返回最长公共子序列长度
- EditDistance: 返回最少操作数
- UniquePaths: 返回不同路径数
- MaximalSquare: 返回最大正方形面积
- BestTimeToBuyAndSellStock: 返回最大利润

## 约束

1. 使用 Java 语言实现
2. 必须使用动态规划，不能使用暴力解法
3. 时间复杂度要求 O(m * n) 或 O(n * k)
4. 空间复杂度可以优化到一维数组
5. 代码需要有良好的命名和结构

## 性能要求

| 问题 | 暴力解法 | DP解法 |
|------|----------|--------|
| LongestCommonSubsequence | O(2^(m+n)) | O(m * n) |
| EditDistance | O(3^(m+n)) | O(m * n) |
| UniquePaths | O(2^(m+n)) | O(m * n) |
| MaximalSquare | O((mn)²) | O(m * n) |
| BestTimeToBuyAndSellStock | O(2ⁿ) | O(n * k) |

## 异常情况

1. 输入数组/字符串为 `null` 时，抛出 `IllegalArgumentException`
2. 空数组/空字符串返回特定值
3. 边界条件处理（空字符串、单字符等）
4. k 为 0 或 prices 为空时返回 0

## 验收标准

1. 所有动态规划问题均能正确求解
2. LongestCommonSubsequence 正确计算 LCS 长度
3. EditDistance 正确计算编辑距离
4. UniquePaths 正确计算路径数
5. MaximalSquare 正确找到最大正方形
6. BestTimeToBuyAndSellStock 正确计算最大利润
7. 代码通过所有单元测试

## 测试要求

1. 编写单元测试覆盖以下场景：
   - 空数组/空字符串
   - 单字符/单元素
   - 正常情况测试
   - 边界值测试
   - 大规模数据测试
2. 验证结果的正确性
3. 验证 DP 优化效果
4. 验证 `null` 输入抛出异常

## 交付要求

1. `LongestCommonSubsequence.java` - 最长公共子序列实现
2. `EditDistance.java` - 编辑距离实现
3. `UniquePaths.java` - 不同路径实现
4. `MaximalSquare.java` - 最大正方形实现
5. `BestTimeToBuyAndSellStock.java` - 股票买卖实现
6. 所有问题的单元测试
7. 代码能通过所有测试

## 提示

- 二维 DP 问题需要定义 dp[i][j] 的含义
- 字符串 DP 通常以两个字符串的前缀作为状态
- 区间 DP 以区间 [i, j] 作为状态
- 空间优化时注意遍历顺序（正序还是逆序）