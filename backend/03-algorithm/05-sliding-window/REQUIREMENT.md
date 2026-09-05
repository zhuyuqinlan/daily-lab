# 滑动窗口

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

滑动窗口是双指针技巧的一种扩展，用于解决数组/字符串的子串或子数组问题。通过维护一个窗口，根据条件动态调整窗口大小，可以将暴力解法的 O(n²) 或 O(n³) 优化到 O(n)。滑动窗口在处理连续子数组问题时非常高效。

掌握滑动窗口技巧对于解决最大子数组和、最小覆盖子串、无重复字符的最长子串等经典问题至关重要。

## 目标

理解滑动窗口的核心思想，掌握定长窗口和变长窗口两种模式，并能应用滑动窗口技巧解决实际问题。

## 功能需求

1. 实现 `MaxSubArraySum` 类：计算长度为 k 的子数组的最大和
2. 实实现 `MinSubArraySum` 类：找到和大于等于目标值的最短子数组长度
3. 实现 `LongestSubstringWithoutRepeating` 类：找到无重复字符的最长子串长度
4. 实现 `MinWindowSubstring` 类：找到包含目标字符串所有字符的最小窗口
5. 实现 `MaxConsecutiveOnes` 类：最多翻转 k 个 0 后，最大连续 1 的长度

## 输入

- 整数数组 `int[]` 或字符串 `String`
- 窗口大小 `int k`（定长窗口）
- 目标值 `int target` 或目标字符串 `String t`
- 数组长度范围：0 到 100000
- 字符串长度范围：0 到 100000

## 输出

- MaxSubArraySum: 返回最大和整数
- MinSubArraySum: 返回最短子数组长度，不存在返回 0
- LongestSubstringWithoutRepeating: 返回最长子串长度
- MinWindowSubstring: 返回最小窗口子串，不存在返回空字符串
- MaxConsecutiveOnes: 返回最大连续 1 的长度

## 约束

1. 使用 Java 语言实现
2. 时间复杂度要求 O(n) 或 O(n log n)
3. 空间复杂度要求 O(1) 或 O(k)，k 为字符集大小
4. 不能使用暴力解法（嵌套循环）
5. 代码需要有良好的命名和结构

## 性能要求

| 问题 | 暴力解法 | 滑动窗口 |
|------|----------|----------|
| MaxSubArraySum | O(nk) | O(n) |
| MinSubArraySum | O(n²) | O(n) |
| LongestSubstringWithoutRepeating | O(n²) | O(n) |
| MinWindowSubstring | O(n²) | O(n) |
| MaxConsecutiveOnes | O(n²) | O(n) |

## 异常情况

1. 输入数组/字符串为 `null` 时，抛出 `IllegalArgumentException`
2. 空数组/空字符串根据问题返回特定值
3. 窗口大小 k 大于数组长度时的处理
4. 无解时返回特定值（0 或空字符串）

## 验收标准

1. 所有滑动窗口问题均能正确求解
2. 定长窗口和变长窗口问题实现正确
3. 时间复杂度达到 O(n) 级别
4. 边界条件处理正确
5. 代码通过所有单元测试

## 测试要求

1. 编写单元测试覆盖以下场景：
   - 空数组/空字符串
   - 单元素/单字符
   - 窗口大小等于数组长度
   - 窗口大小为 1
   - 正常情况测试
   - 无解的情况
   - 边界值测试
2. 验证结果的正确性
3. 验证时间复杂度（大输入测试）
4. 验证 `null` 输入抛出异常

## 交付要求

1. `MaxSubArraySum.java` - 最大子数组和实现
2. `MinSubArraySum.java` - 最短子数组实现
3. `LongestSubstringWithoutRepeating.java` - 无重复字符最长子串实现
4. `MinWindowSubstring.java` - 最小覆盖子串实现
5. `MaxConsecutiveOnes.java` - 最大连续 1 实现
6. 所有问题的单元测试
7. 代码能通过所有测试

## 提示

- 滑动窗口的核心是维护窗口的左右边界，根据条件移动
- 定长窗口：窗口大小固定，适合求最大/最小值
- 变长窗口：窗口大小动态变化，适合求满足条件的最短/最长子数组
- 使用 HashMap 或数组来维护窗口内的元素频率