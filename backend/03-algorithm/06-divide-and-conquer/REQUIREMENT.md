# 分治算法

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

分治（Divide and Conquer）是一种重要的算法设计思想，核心是将大问题分解为小问题，递归求解小问题，然后合并结果。分治算法通常具有 O(n log n) 的时间复杂度，是高效算法的基础。

理解分治思想对于掌握排序算法（归并排序、快速排序）、大整数乘法、最近点对等问题至关重要，也是理解后续动态规划和贪心算法的基础。

## 目标

理解分治算法的核心思想，掌握问题分解和结果合并的技巧，并能应用分治思想解决实际问题。

## 功能需求

1. 实现 `Power` 类：计算 x 的 n 次幂（快速幂）
2. 实现 `MajorityElement` 类：找到数组中出现次数超过 n/2 的元素
3. 实现 `KthLargestElement` 类：找到数组中第 k 大的元素
4. 实现 `CountInversions` 类：计算数组中的逆序对数量
5. 实现 `MaxSubArray` 类：找到具有最大和的连续子数组

## 输入

- 整数数组 `int[]`
- 整数参数（如 k、n、target）
- 数组长度范围：0 到 100000
- 可能包含重复元素
- 可能包含负数

## 输出

- Power: 返回 x^n 的结果（double）
- MajorityElement: 返回多数元素
- KthLargestElement: 返回第 k 大的元素
- CountInversions: 返回逆序对数量（long）
- MaxSubArray: 返回最大子数组和

## 约束

1. 使用 Java 语言实现
2. 必须使用分治思想，不能使用暴力解法
3. 时间复杂度要求优于 O(n²)
4. 空间复杂度 O(log n)（递归栈）
5. 代码需要有良好的命名和结构

## 性能要求

| 问题 | 暴力解法 | 分治解法 |
|------|----------|----------|
| Power | O(n) | O(log n) |
| MajorityElement | O(n²) | O(n) |
| KthLargestElement | O(n log n) | O(n) |
| CountInversions | O(n²) | O(n log n) |
| MaxSubArray | O(n²) | O(n) |

## 异常情况

1. 输入数组为 `null` 时，抛出 `IllegalArgumentException`
2. 空数组根据问题返回特定值或抛出异常
3. Power 需要处理负指数和零的情况
4. KthLargestElement 需要处理 k 超出范围的情况
5. 递归深度过深时注意栈溢出风险

## 验收标准

1. 所有分治问题均能正确求解
2. Power 实现快速幂，时间复杂度 O(log n)
3. MajorityElement 使用分治或 Boyer-Moore 投票算法
4. KthLargestElement 使用快速选择算法
5. CountInversions 使用归并排序思想
6. MaxSubArray 使用分治或 Kadane 算法
7. 代码通过所有单元测试

## 测试要求

1. 编写单元测试覆盖以下场景：
   - 空数组
   - 单元素数组
   - 正常情况测试
   - 边界值测试
   - 包含重复元素的情况
   - 大规模数据测试
2. 验证结果的正确性
3. 验证时间复杂度（大输入测试）
4. 验证 `null` 输入抛出异常

## 交付要求

1. `Power.java` - 快速幂实现
2. `MajorityElement.java` - 多数元素实现
3. `KthLargestElement.java` - 第K大元素实现
4. `CountInversions.java` - 逆序对计数实现
5. `MaxSubArray.java` - 最大子数组和实现
6. 所有问题的单元测试
7. 代码能通过所有测试

## 提示

- 分治的关键是找到问题的分解方式和合并方式
- 快速幂利用二进制思想，将指数分解为二进制位
- 快速选择是快速排序的变体，只递归一半
- 逆序对计数在归并排序的合并过程中完成