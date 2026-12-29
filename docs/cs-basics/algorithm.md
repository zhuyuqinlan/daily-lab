---
title: 数据结构与算法套路
updated: '2026-12-29'
description: 面向 Java 后端社招的高频数据结构、算法模式模板（双指针、滑动窗口、链表、二叉树、回溯、二分、DP）与刷题策略。
---

# 数据结构与算法套路

社招手撕算法通常难度在 LeetCode **简单～中等**（Hard 主要在大厂高 T 级别或校招出现）。面试官看重的顺序是：**暴力思路能开口 → 想到优化 → 边界条件清楚 → 代码写得干净能跑**。



## 基础数据结构 {#基础数据结构}

### 复杂度速查与数据结构选型

| 操作 | 数组 `int[]` | `ArrayList` | `LinkedList` | `HashMap`（均摊） | `TreeMap` |
| --- | --- | --- | --- | --- | --- |
| 按索引访问 | `O(1)` | `O(1)` | `O(n)` | — | — |
| 尾部插入 | — | 均摊 `O(1)` | `O(1)` | `O(1)` | `O(log n)` |
| 查找某值是否存在 | `O(n)` | `O(n)` | `O(n)` | `O(1)`（keySet） | `O(log n)` |
| 删除指定值（含移位） | — | `O(n)` | 找到后 `O(1)`（删下标仍 `O(n)`） | `O(1)` | `O(log n)` |

算法题中解决「两数之和 / 判断重复 / 统计频率」第一反应想到**用空间换时间：哈希表 `HashMap` 或 `HashSet`**。

### 链表解题四板斧

链表题 90% 靠「**哑结点 dummy + 快慢指针 + 局部翻转指针重连**」解决，不需要额外数据结构：
1. **虚拟头结点 `ListNode dummy = new ListNode(0, head)`**：只要涉及可能改变头节点（删除节点、两两反转、合并两个有序链表），挂上 dummy 后返回 `dummy.next`，不用单独 `if (head.val == ...)` 特判头节点，代码干净 10 倍。
2. **快慢指针**：快指针走 2 步慢指针走 1 步找中点；快指针先走 k 步慢指针再同步走，快指针到 null 时慢指针指向倒数第 k 个节点；有环链表快慢指针必相遇（Floyd 判环）。
3. **反转链表三指针**：`cur`（当前）、`pre`（前一个）、`next`（暂存下一个），循环里保存 `next = cur.next` → `cur.next = pre` → `pre = cur` → `cur = next`，注意循环条件 `while (cur != null)` 返回 `pre`。

```java
public ListNode reverseList(ListNode head) {
    ListNode pre = null, cur = head;
    while (cur != null) {
        ListNode next = cur.next; // 先暂存后继，防止断链丢失
        cur.next = pre;
        pre = cur;
        cur = next;
    }
    return pre;
}
```

## 树与递归 {#树与递归}

二叉树的本质就是一棵树形结构，几乎所有二叉树问题只需想明白两件事：**「递归函数定义是做什么的」**和**「递归返回什么给上一层」**。

三种遍历顺序（记处理节点的时机）：
- 前序（根→左→右）：先拿到节点建路径、复制树、序列化树。
- 中序（左→根→右）：**二叉搜索树 BST 的中序遍历结果是有序递增数组**（BST 题眼！求第 k 小、验证 BST 都靠中序）。
- 后序（左→右→根）：**先拿到左右子树的结果再算父节点**，适合求树高、判断平衡二叉树、最近公共祖先 LCA（后序天然先收集子树信息往上汇报）。

层序遍历（BFS）：用 `Queue`（Java 中推荐 `LinkedList` 或 `ArrayDeque` 当队列用，不要 `new LinkedList` 当栈用一堆封装方法），每轮记录 `int size = queue.size()`，内层循环处理当前这一层的 `size` 个节点，方便求「二叉树最大宽度」「按层分组结果 `List<List<Integer>>`」。

```java
// 二叉树最大深度：标准的后序自底向上递归定义
public int maxDepth(TreeNode root) {
    if (root == null) return 0; // 终止条件：空节点高度为 0
    int left = maxDepth(root.left);
    int right = maxDepth(root.right);
    return Math.max(left, right) + 1; // 当前节点高度 = 左右较高者 + 1
}
```

手写题中遇到 BST（二叉搜索树）插入/查找/删除，善用性质：左子树所有值 `< root.val <` 右子树所有值，搜索时和二分查找很像，只需 O(h) 时间。

## 高频算法套路 {#高频算法套路}

### 1. 双指针（Two Pointers）

- **对撞指针（左右指针）**：有序数组上求两数之和、盛最多水的容器、接雨水（单调栈/双指针两种解法都要知道）。左右指针根据移动哪边能让结果更优来决定收缩边界。
- **快慢指针**：原地删除数组元素（removeDuplicates）、移除指定元素、移动零（`slow` 指向下一个非零元素应该放的位置，`fast` 遍历扫描，遇到非零交换 `nums[slow]` 与 `nums[fast]`）。

### 2. 滑动窗口（Sliding Window）

适用场景：**连续子数组 / 子字符串** 满足某条件的最长/最短长度问题。核心是「**右指针扩张窗口加入元素，当窗口不满足条件时左指针收缩窗口移出元素**」。

```java
// 模板：无重复字符的最长子串长度
public int lengthOfLongestSubstring(String s) {
    Set<Character> window = new HashSet<>();
    int left = 0, max = 0;
    for (int right = 0; right < s.length(); right++) {
        char c = s.charAt(right);
        while (window.contains(c)) { // 右端字符导致重复，收缩左边界
            window.remove(s.charAt(left));
            left++;
        }
        window.add(c);
        max = Math.max(max, right - left + 1);
    }
    return max;
}
```
写滑动窗口时，只在 `while` 里收缩左边界（不是写死 `if` 只移一格——移一格可能仍不满足条件）。

### 3. 二分查找与二分答案

普通有序数组找 target 要注意**防整数溢出**用 `mid = left + (right - left) / 2`（或 `(left + right) >>> 1`），循环不变量：闭区间 `[left, right]` 对应 `while (left <= right)`，排除 mid 后更新 `right = mid - 1` 或 `left = mid + 1`。

更高阶的「二分答案」：当问题问「最小速度/最小天数/最小阈值是多少，才能完成任务」，且**答案具备单调性（比如速度 v 能行，比 v 大的速度也一定行）**，就可以对答案范围 `[left, right]` 二分，写一个 `check(mid)` 函数模拟验证可行性，O(能验证的复杂度 × log(答案范围))。

```java
// 二分查找完整模板（闭区间不变量，处理找不到的情况）
public int binarySearch(int[] nums, int target) {
    int left = 0, right = nums.length - 1;
    while (left <= right) {
        int mid = left + (right - left) / 2; // 防溢出写法
        if (nums[mid] == target) return mid;
        if (nums[mid] < target) left = mid + 1;
        else right = mid - 1;
    }
    return -1; // 循环结束时 left > right，若要求找插入位置直接返回 left
}

// 二分答案经典应用：Koko 吃香蕉的最小速度（LC 875）
// 单调性：速度 k 能吃完，则速度 > k 一定能吃完
public int minEatingSpeed(int[] piles, int h) {
    int left = 1, right = 0;
    for (int p : piles) right = Math.max(right, p); // 速度上界就是最大堆香蕉数
    while (left < right) {
        int mid = left + (right - left) / 2;
        if (canFinish(piles, mid, h)) {
            right = mid;          // mid 可行，尝试更小速度（保留 mid）
        } else {
            left = mid + 1;       // mid 太慢，加大速度
        }
    }
    return left;
}
private boolean canFinish(int[] piles, int speed, int h) {
    long hours = 0;
    for (int p : piles) hours += (p + speed - 1L) / speed; // 向上取整
    return hours <= h;
}
```

#### LRU 缓存手写模板（LC 146，面试手写频率极高）

考点关键词：**哈希表 + 双向链表**，哈希表保证 `get` O(1) 找到节点，双向链表保证移动节点到头部和删除尾节点都是 O(1)（单向链表删前驱要遍历，所以不要省事用单向链表！）：

```java
class LRUCache {
    static class Node {
        int key, val;
        Node prev, next;
        Node(int k, int v) { key = k; val = v; }
    }

    private final int capacity;
    private final Map<Integer, Node> map = new HashMap<>();
    // 虚拟头尾哨兵节点：head <-> 最新使用 ... 最久未使用 <-> tail，免去空指针特判
    private final Node head = new Node(0, 0), tail = new Node(0, 0);

    public LRUCache(int capacity) {
        this.capacity = capacity;
        head.next = tail;
        tail.prev = head;
    }

    public int get(int key) {
        Node node = map.get(key);
        if (node == null) return -1;
        removeNode(node);
        addFirst(node); // 访问即视为最近使用，移到最前
        return node.val;
    }

    public void put(int key, int value) {
        Node existing = map.get(key);
        if (existing != null) {
            existing.val = value;
            removeNode(existing);
            addFirst(existing);
            return;
        }
        if (map.size() >= capacity) {
            Node last = tail.prev; // 淘汰链表末尾（最久未使用）的节点
            removeNode(last);
            map.remove(last.key);
        }
        Node node = new Node(key, value);
        addFirst(node);
        map.put(key, node);
    }

    private void removeNode(Node n) {
        n.prev.next = n.next;
        n.next.prev = n.prev;
    }

    private void addFirst(Node n) {
        n.next = head.next;
        n.prev = head;
        head.next.prev = n;
        head.next = n;
    }
}
```

### 4. 回溯算法（Backtracking）

回溯 = 在解空间树上做 **DFS 遍历 + 做选择 + 撤销选择**，适用于排列、组合、子集、N 皇后、括号生成。

万能三段模板：
```java
void backtrack(路径 path, 选择列表 options) {
    if (满足结束条件) { result.add(new ArrayList<>(path)); return; }
    for (选择 s : options) {
        path.add(s);              // 1. 做选择
        backtrack(path, 新选择列表); // 2. 递归进入下一层决策树
        path.removeLast();        // 3. 撤销选择（回溯到父节点状态恢复现场）
    }
}
```
- 组合去重靠 `start` 起始下标（保证只往后选，避免 `[1,2]` 与 `[2,1]` 重复）；同层元素去重先排序再 `if (i > start && nums[i] == nums[i-1]) continue;`。
- **排列题**：不需要 start，但需要 `boolean[] used` 标记哪些元素已经在当前路径里用过。

### 5. 动态规划入门（Dynamic Programming）

DP 解题五步法：**① 定义 `dp[i]` 含义 → ② 写状态转移方程 → ③ 初始化 dp 数组 → ④ 确定遍历顺序 → ⑤ 举例验证小数据**。
- 爬楼梯：`dp[i] = dp[i-1] + dp[i-2]`（斐波那契数列变形，可用两个变量滚动降到 O(1) 空间）。
- 0-1 背包（物品选/不选，求最大价值或凑成目标金额的方案数/最少硬币数）：
  - 求**组合数/方案数**（如零钱兑换 II、完全平方数，外层物品内层容量 vs 外层容量内层物品决定排列还是组合，面试能说清这点就是加分项）。
  - 背包容量内循环正序是**完全背包（每个物品可用无限次）**，逆序是 **0-1 背包（每个物品只能用一次）**。
- 打家劫舍：`dp[i]` 表示偷前 i 家最大收益 = `max(dp[i-2] + nums[i], dp[i-1])`（偷当前家就不能偷上一家）。

### 6. 单调栈与 BFS 网格

- **单调栈**：求「下一个更大元素」「每日温度」「柱状图中最大的矩形」，维护栈内元素单调递增/递减，遇到破坏单调性的元素出栈结算答案（每条数据最多入栈出栈一次，所以总复杂度是 O(n) 而非 O(n²)）。
- **网格 BFS 最短路径**（腐烂的橘子、岛屿最大面积、最短桥）：找最短步数/最少天数优先用 BFS（第一次到达终点就是最短路径）；只求连通块数量/面积，DFS 沉岛（遍历过的格子置为 0）最简洁。

## 面试刷题与手撕策略 {#面试策略}

### 错题本按题型归类，不按 LeetCode 题号死记

推荐二刷题单（约 60 题，足够应付绝大多数初中级社招）：
1. **哈希与数组**（10 题）：两数之和(1)、字母异位词分组(49)、最长连续序列(128)、移动零(283)、合并区间(56)。
2. **双指针与滑动窗口**（12 题）：盛最多水的容器(11)、三数之和(15)、接雨水(42，有余力)、无重复字符最长子串(3)、找到字符串中所有字母异位词(438)。
3. **链表**（10 题）：反转链表(206)、环形链表(141/142)、合并两个有序链表(21)、两数相加(2)、链表倒数第 K 个(剑指 Offer 22)、相交链表(160)、LRU 缓存(146，必练！面试手写高频)。
4. **二叉树**（15 题）：最大深度(104)、翻转二叉树(226)、对称二叉树(101)、层序遍历(102)、验证 BST(98)、最近公共祖先(236)、二叉树直径(543)、前序/中序/后序构造二叉树(105)、路径总和(112/113)。
5. **回溯、二分与 DP 基础**（15 题）：组合总和(39)、全排列(46)、子集(78)、搜索二维矩阵 II(240)、旋转排序数组搜索(33)、二分查找(704)、爬楼梯(70)、打家劫舍(198)、最大子数组和(53)、买卖股票最佳时机(121)、零钱兑换(322)、最长递增子序列(300)。

### 现场写代码沟通流程

1. **先用嘴复述并确认需求**（30 秒）：「面试官您好，我理解一下，输入可能是空数组或长度为 1 吗？如果有多个答案返回任意一个还是按字典序？」——主动问边界直接加分。
2. **先说暴力法再说优化**：「最直接的办法是两重循环暴力枚举，时间 O(n²)。我们可以用哈希表把查找优化到 O(1)，这样整体降到 O(n)，空间复杂度变为 O(n)，您看可以的话我开始写代码。」
3. **写代码时变量命名清晰**：不用 `a`、`b`、`tmp1` 满天飞，用 `prev`、`curr`、`windowCount`。
4. **写完必跑测试用例（心里模拟或纸上跑）**：至少跑 3 个用例——正常 case、边界 case（空/null/单元素）、特殊 case（重复值/全负数）。发现 bug 当场改过来不丢人，交了段从不自测的代码才扣大分。
