---
title: 第 1 课：数据结构与算法从零通关
description: 从大 O 复杂度直觉出发，亲手用 Java 跑通数组链表、栈队列、哈希表、二叉树、二分查找、排序与动态规划
updated: '2026-12-30'
---

# 第 1 课：数据结构与算法从零通关 {#ds-start}

很多人学数据结构的痛苦，来自一开始就背「红黑树旋转公式」「手撕 LRU」。这一课反过来：**先用生活直觉理解为什么要这个结构，再在 IDE 里把代码跑出来**。

建议你打开 IntelliJ IDEA（或任意 Java IDE），新建一个 Java 项目（JDK 17 及以上即可），每节的示例代码都可以直接粘贴为 `Main.java` 点击运行。

## 1. 复杂度直觉：不拿秒表，怎么预判代码快慢 {#complexity}

### 为什么要学这个

同一台电脑上跑两段功能完全一样的代码，一段 0.01 秒跑完，另一段在数据量大时卡死。我们用**时间复杂度**描述「输入规模 `n` 变大时，执行步数怎么增长」，用**空间复杂度**描述「额外需要多少内存（不算输入本身）」。

**大 O 记号只关心增长趋势**：忽略常数和低阶项，就像描述「从北京到上海的距离」时说「约 1200 公里」，而不是「1203.7 公里」——因为常数受 CPU、语言、编译器影响，而增长趋势是算法骨子里的性质。

### `n = 1000` 时实际要执行多少次

| 复杂度 | 名称 | 直觉类比 | `n = 1000` 时大约的操作次数 | `n` 翻倍后次数怎么变 |
| --- | --- | --- | --- | --- |
| `O(1)` | 常数 | 直接翻开字典某一页 | 1 次（或固定几次） | 不变 |
| `O(log n)` | 对数 | 折半猜数字（每次范围减半） | 约 10 次 | 只多 1 次 |
| `O(n)` | 线性 | 点名全班每个人 | 1,000 次 | 变 2 倍 |
| `O(n log n)` | 线性对数 | 高效排序（归并/快排） | 约 10,000 次 | 变略多于 2 倍（约 2.2 倍） |
| `O(n²)` | 平方 | 班里两两握手 | 1,000,000 次 | 变 4 倍 |
| `O(2ⁿ)` | 指数 | 每个决定都分叉成 2 条路 | 约 `10³⁰¹`（宇宙年龄都算不完） | 变成原来的 `2ⁿ` 倍（即平方暴涨） |

### 怎么数循环：看「基本操作执行次数」，不要数「for 的层数」

```java
public class LoopCount {
    public static void main(String[] args) {
        int n = 1000;

        // 反例 1：三层嵌套，但内层步长翻倍，次数是 n * log n，不是 n³
        long count1 = 0;
        for (int i = 0; i < n; i++) {          // n 次
            for (int j = 1; j < n; j *= 2) {   // 每次约 log2(n) 次
                count1++;
            }
        }

        // 反例 2：两个指针一起往前走，总共只扫一遍数组，是 O(n) 不是 O(n²)
        int[] arr = {1, 3, 5, 7, 9, 11, 13, 15};
        int left = 0, right = arr.length - 1;
        long count2 = 0;
        while (left < right) {                 // 每轮 left 和 right 至少有一个靠拢一步
            count2++;
            if (arr[left] + arr[right] > 15) right--;
            else left++;
        }

        System.out.println("三层循环但内层翻倍执行次数: " + count1 + "（n=1000 时约 9000，远小于 10 亿）");
        System.out.println("双指针相遇执行轮数: " + count2);
    }
}
```

运行输出：

```text
三层循环但内层翻倍执行次数: 9970（n=1000 时约 9000，远小于 10 亿）
双指针相遇执行轮数: 4
```

（`count2` 的具体轮数取决于数组和判断条件，这里数组和为 15 时第 4 轮 `left` 追上 `right`；重点是它最多走 `n` 步，绝不会两层都各走 `n` 步。）

### 最好、最坏、平均与均摊复杂度

- **最好 `Ω` / 最坏 `O` / 平均 Θ**：在数组里找一个数，运气最好第 1 个就是 `O(1)`；最坏在最后一个或不存在，是 `O(n)`。日常说大 O 时默认指**最坏情况上界**。
- **均摊复杂度（Amortized）**：大多数操作很便宜，偶尔一次很贵，把贵的那次「摊」到前面所有便宜操作上。

**动态数组扩容**就是均摊的最佳例子：数组满了就申请 2 倍大的新数组，把旧元素逐个搬过去（`O(n)`）。看起来单次插入可能是 `O(n)`，但下一次扩容要等很久以后，平均摊下来**每次插入仍是 `O(1)`**：

```text
容量 4:  [1][2][3][4]  满了！插入 5 时：
申请容量 8 → 搬 4 次旧元素 + 插 1 次新元素 = 5 次写入，换来接下来 4 次插入零搬运
均摊：(4 次普通插入 + 4 次搬运) / 8 次插入 ≈ 每次 1~2 步 → O(1)
```

**易错点**：把 `O(n²)` 理解成「恰好执行 `n²` 次」；或者看到两层 `for` 就直接判死刑——外层遍历、内层哈希表 `get` 是 `O(1)`，整体就是 `O(n)`。

## 2. 数组与链表：连续停车场 vs 寻宝地图 {#array-linked-list}

### 为什么要学这个

- **数组（Array）**像一排紧挨着的储物柜：知道第 0 个柜子的地址，第 `i` 个柜子的地址 = 起始地址 + `i × 每个元素字节数`。所以**随机访问 `arr[i]` 是 `O(1)`**。代价是在中间插入/删除一个元素，后面所有人都要挪位置，是 `O(n)`。
- **链表（Linked List）**像寻宝游戏：每个节点手里攥着「下一个节点在哪」的纸条（引用/指针）。节点在内存里**可以东一个西一个**，想插入或删除只需要改一两根纸条（`O(1)` 改指针），但要找到第 `i` 个节点必须从头一个个顺着找（`O(n)`）。

```text
数组（内存地址连续）：
地址:   1000   1004   1008   1012
内容:  [ 10 ] [ 20 ] [ 30 ] [ 40 ]     ← 找第 3 个直接算 1000 + 3×4 = 1012

单链表（节点离散，靠 next 串联）：
[val:10 | next:──┐]     [val:20 | next:──┐]     [val:30 | next:null]
                 └────→ 地址 5088          └────→ 地址 2100
（节点本身可能在 3000 号地址，它的 next 指着 5088）
```

### 代码：单链表反转 + 双指针找中点与判环

**反转链表（LeetCode 206）**：准备三根指针——`prev`（已经反转好的部分的头）、`curr`（当前要处理的节点）、`next`（临时保存下一个节点，防止断链后走丢）。

**Floyd 快慢指针判环**：快指针每次走 2 步，慢指针每次走 1 步。如果链表里有个环，快指针从后面追上慢指针就像「操场套圈」——操场是环形的，速度差是 1 步/轮，每轮两人距离缩短 1 步，有限步内必然相遇；如果没有环，快指针会先到 `null`。

把下面内容保存为 `Main.java`，直接运行：

```java
import java.util.Arrays;

public class Main {
    // 静态内部类：定义链表节点
    static class ListNode {
        int val;
        ListNode next;
        ListNode(int val) { this.val = val; }
    }

    // 反转链表：prev 表示已经反转好的链表头
    static ListNode reverseList(ListNode head) {
        ListNode prev = null;
        ListNode curr = head;
        int step = 0;
        while (curr != null) {
            ListNode nextTemp = curr.next; // 1. 先记住下一个节点，防止改指针后断链
            curr.next = prev;              // 2. 当前节点掉头指向前一个节点
            System.out.printf("第 %d 步: 处理值 %d，curr.next 改指向 %s%n",
                    ++step, curr.val, prev == null ? "null" : prev.val);
            prev = curr;                   // 3. prev 前进一位
            curr = nextTemp;               // 4. curr 沿着事先存好的 nextTemp 前进
        }
        return prev;                       // 循环结束时 curr 为 null，prev 是新头结点
    }

    // 快慢指针找中点：快指针走 2 步，慢指针走 1 步，快指针到底时慢指针在中点
    static ListNode middleNode(ListNode head) {
        ListNode slow = head, fast = head;
        while (fast != null && fast.next != null) {
            slow = slow.next;
            fast = fast.next.next;
        }
        return slow;
    }

    // Floyd 判圈：如果有环，快指针一定会在环内追上慢指针
    static boolean hasCycle(ListNode head) {
        ListNode slow = head, fast = head;
        while (fast != null && fast.next != null) {
            slow = slow.next;
            fast = fast.next.next;
            if (slow == fast) return true; // 比较的是「是不是同一个节点对象」，用 == 而非值
        }
        return false;
    }

    static ListNode build(int... nums) {
        ListNode dummy = new ListNode(0), tail = dummy;
        for (int x : nums) { tail.next = new ListNode(x); tail = tail.next; }
        return dummy.next;
    }

    static void print(ListNode head) {
        ListNode p = head;
        while (p != null) {
            System.out.print(p.val + (p.next != null ? " -> " : ""));
            p = p.next;
        }
        System.out.println();
    }

    public static void main(String[] args) {
        ListNode head = build(1, 2, 3, 4, 5);
        System.out.print("原始链表: ");
        print(head);

        // step 调试技巧：在 reverseList 第 2 行（curr.next = prev）打断点，按 F8 单步看 prev/curr 的值
        ListNode reversed = reverseList(head);
        System.out.print("反转结果: ");
        print(reversed);

        System.out.println("1->2->3->4->5 的中点是: " + middleNode(reversed).val);

        ListNode cycle = build(3, 2, 0, -4);
        // 手动把尾节点 next 指回值为 2 的节点，造一个环
        ListNode twoNode = cycle.next;
        ListNode tail = cycle;
        while (tail.next != null) tail = tail.next;
        tail.next = twoNode;
        System.out.println("带环节点是否有环: " + hasCycle(cycle));
    }
}
```

运行输出：

```text
原始链表: 1 -> 2 -> 3 -> 4 -> 5
第 1 步: 处理值 1，curr.next 改指向 null
第 2 步: 处理值 2，curr.next 改指向 1
第 3 步: 处理值 3，curr.next 改指向 2
第 4 步: 处理值 4，curr.next 改指向 3
第 5 步: 处理值 5，curr.next 改指向 4
反转结果: 5 -> 4 -> 3 -> 2 -> 1
1->2->3->4->5 的中点是: 3
带环节点是否有环: true
```

**step 调试思路**：在 IDE 里打开 `reverseList`，给 `ListNode nextTemp = curr.next;` 打断点，开启调试（Debug）后反复按「单步跳过（F8）」，在左侧 Variables 窗口展开 `curr.next` 和 `prev`，你会亲眼看到「1 指 null → 2 指 1 → 3 指 2」的链条掉头过程。

**易错点**：先把 `curr.next = prev` 写了再去取下一个节点——此时链条已经断掉，`curr.next` 指回前面去了！永远先用 `nextTemp` 把下一棒攥在手里。

## 3. 栈与队列：撤销键与排队打饭 {#stack-queue}

### 为什么要学这个

- **栈（Stack）**先进后出（LIFO），像一摞盘子，也像浏览器的「撤销（Ctrl+Z）」：最后做的操作最先被撤销。核心动作只有 `push`（压栈）、`pop`（弹栈）、`peek`（看栈顶不拿走）。
- **队列（Queue）**先进先出（FIFO），像食堂窗口排队：先到先服务。核心动作是 `offer`（入队到队尾）、`poll`（从队头出队）、`peek`（看队头）。

> Java 官方不推荐遗留的 `java.util.Stack` 类（它继承自 `Vector`，同步锁拖累性能且 API 混乱），统一使用 `java.util.ArrayDeque`：当栈用时调 `push/pop/peek`，当队列用时调 `offer/poll/peek`。

### 代码：ArrayDeque 的基本用法与「下一个更大元素」

**单调栈**：维护一个**从栈底到栈顶递减**的栈。每来一个新温度 `t`，只要栈顶那天的温度比 `t` 低，说明栈顶那天「终于等到了未来更热的一天」——把栈顶弹出来，答案就是 `t` 与它的下标差！不断弹到栈顶不小于 `t`（或栈空），再把当前下标压入栈。

以每日温度 `[73, 74, 75, 71, 69, 72, 76, 73]` 为例（下标从 0 开始）：

| 处理下标 `i` | 温度 `temps[i]` | 弹栈动作（谁找到了更高温） | 入栈后栈内下标（底→顶） | 栈顶温度（底→顶） | 已确定的等待天数 |
| --- | --- | --- | --- | --- | --- |
| 0 | 73 | 无 | `[0]` | `[73]` | - |
| 1 | 74 | 弹出 `0`（73 < 74） | `[1]` | `[74]` | `res[0] = 1-0 = 1` |
| 2 | 75 | 弹出 `1`（74 < 75） | `[2]` | `[75]` | `res[1] = 2-1 = 1` |
| 3 | 71 | 栈顶 75 ≥ 71，不弹 | `[2, 3]` | `[75, 71]` | - |
| 4 | 69 | 栈顶 71 ≥ 69，不弹 | `[2, 3, 4]` | `[75, 71, 69]` | - |
| 5 | 72 | 弹出 `4`（69）、`3`（71） | `[2, 5]` | `[75, 72]` | `res[4]=5-4=1`, `res[3]=5-3=2` |
| 6 | 76 | 弹出 `5`（72）、`2`（75） | `[6]` | `[76]` | `res[5]=6-5=1`, `res[2]=6-2=4` |
| 7 | 73 | 栈顶 76 ≥ 73，不弹 | `[6, 7]` | `[76, 73]` | - |
| 结束 | - | 栈内剩余 `6, 7` 后面没有更高温 | - | - | 保持默认值 `0` |

每个下标最多入栈 1 次、出栈 1 次，所以总时间复杂度是 `O(n)`，不是两层循环的 `O(n²)`。

```java
import java.util.ArrayDeque;
import java.util.Arrays;
import java.util.Deque;
import java.util.HashMap;
import java.util.Map;

public class Main {
    // 739. 每日温度 / 496. 下一个更大元素通用模板
    static int[] dailyTemperatures(int[] temperatures) {
        int n = temperatures.length;
        int[] result = new int[n]; // 默认全是 0，代表后面没有更高温度
        Deque<Integer> stack = new ArrayDeque<>(); // 注意：栈里存的是【下标】，方便算天数差

        for (int i = 0; i < n; i++) {
            // 当前温度比栈顶下标对应的温度高，栈顶那天的答案就是今天
            while (!stack.isEmpty() && temperatures[i] > temperatures[stack.peek()]) {
                int prevIndex = stack.pop();
                result[prevIndex] = i - prevIndex;
            }
            stack.push(i);
        }
        return result;
    }

    // 20. 有效的括号：栈空、字符不匹配、遍历完栈非空，三种情况对应失败
    static boolean isValid(String s) {
        Map<Character, Character> pairs = Map.of(')', '(', ']', '[', '}', '{');
        Deque<Character> stack = new ArrayDeque<>();
        for (char c : s.toCharArray()) {
            if (pairs.containsValue(c)) {        // 是左括号：直接压栈等匹配
                stack.push(c);
            } else {                             // 是右括号：必须和栈顶左括号成对
                if (stack.isEmpty()) return false;           // 情况 1：左括号不够，栈空了
                char left = stack.pop();
                if (pairs.get(c) != left) return false;      // 情况 2：类型对不上，如 ( ]
            }
        }
        return stack.isEmpty();                  // 情况 3：字符串扫完了还有左括号没配对
    }

    public static void main(String[] args) {
        // 1. ArrayDeque 当栈用
        Deque<String> undoStack = new ArrayDeque<>();
        undoStack.push("写第一行代码");
        undoStack.push("写第二行代码");
        System.out.println("栈顶（最近一步）: " + undoStack.peek());
        System.out.println("撤销（弹出）: " + undoStack.pop() + "，栈里还剩: " + undoStack);

        // 2. ArrayDeque 当队列用
        Deque<String> canteen = new ArrayDeque<>();
        canteen.offer("小明"); canteen.offer("小红");
        System.out.println("窗口叫到: " + canteen.poll() + "，排队剩余: " + canteen);

        // 3. 单调栈
        int[] temps = {73, 74, 75, 71, 69, 72, 76, 73};
        System.out.println("每日温度结果: " + Arrays.toString(dailyTemperatures(temps)));

        // 4. 有效括号
        System.out.println("\"()[]{}\" 是否合法: " + isValid("()[]{}"));
        System.out.println("\"([)]\" 是否合法: " + isValid("([)]"));
        System.out.println("\")(\" 是否合法: " + isValid(")("));
        System.out.println("\"(()\" 是否合法: " + isValid("(()"));
    }
}
```

运行输出：

```text
栈顶（最近一步）: 写第二行代码
撤销（弹出）: 写第二行代码，栈里还剩: [写第一行代码]
窗口叫到: 小明，排队剩余: [小红]
每日温度结果: [1, 1, 4, 2, 1, 1, 0, 0]
"()[]{}" 是否合法: true
"([)]" 是否合法: false
")(" 是否合法: false
"(()" 是否合法: false
```

**易错点**：
1. 单调栈里存「值」还是存「下标」？如果题目问「下一个更大元素的值」存值就行；问「距离几天/几个位置」**必须存下标**（数组下标唯一，值可能重复）。
2. `ArrayDeque` 不允许放入 `null` 元素；当栈为空时 `peek()`/`poll()` 返回 `null`，而 `pop()` 会抛 `NoSuchElementException`，所以循环前一定先判 `!stack.isEmpty()`。
3. 括号匹配别写 `stack.isEmpty()` 在循环外就忘判断——`"(()"` 扫描完栈里剩一个 `'('`，不检查最终栈空就会误判为 `true`。

## 4. 哈希表：按编号直达的储物柜 {#hash-table}

### 为什么要学这个

在图书馆找一本编号为 `JDK-1024` 的书，如果书堆成一排顺序翻要 `O(n)`；如果图书馆按编号规则算出它在「1024 号书架」，直接走过去就是 `O(1)`。**哈希表（Hash Table）**的 `hash(key)` 函数就是这台「算书架编号」的机器：把任意 key 映射成桶（bucket）数组下标 `0 ~ capacity-1`。

- **哈希冲突**：两本不同的书算出同一个书架号（比如 `hash("abc")` 和 `hash("cab")` 余数相同）。
  - **链地址法**：每个桶下挂一条链表（或树），冲突的元素排队挂在这个桶下面。
  - **开放寻址法**：桶被别人占了，就按约定（线性探测 +1、二次探测等）去找下一个空桶。
- **为什么平均 `O(1)` 最坏 `O(n)`**：只要哈希函数分布均匀、桶不挤，每个桶平均只有 1 个元素，查 1~2 次就到；但如果哈希函数很烂或有人恶意构造冲突 key，所有元素全挤进同一个桶，链表退化成长蛇，查找就退化到 `O(n)`。
- **负载因子（Load Factor）与扩容**：`负载因子 = 已存元素个数 / 桶数组长度`。比如负载因子阈值设为 `0.75`，桶占满 75% 时就申请 2 倍大的新桶数组、把所有元素重新哈希搬过去——和动态数组扩容一样的思路，用空间换查找速度。

### 代码：两数之和（暴力 vs 哈希）与异位词分组

两数之和最容易踩的坑是**哈希表 `value` 里存什么**。我们需要的是「找到对方元素后返回它的下标」，所以 `Map<值, 下标>`：**键存元素值（用来查），值存它的下标（用来返回）**。

同时必须**边查边存**（先查 `target - nums[i]` 在不在之前的元素里，查不到再把当前 `nums[i] → i` 放进 map）。如果先把所有数全放进 map 再查，遇到 `[3, 3]`、目标 `6` 时，第一个 `3` 会匹配到它自己（同一个下标用两次），边查边存天然避免了「用自己配自己」。

```java
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

public class Main {
    // 暴力法：枚举每一对 (i, j)，时间 O(n²)，空间 O(1)
    static int[] twoSumBruteForce(int[] nums, int target) {
        for (int i = 0; i < nums.length; i++) {
            for (int j = i + 1; j < nums.length; j++) { // j 从 i+1 开始，保证不重复用同一个元素
                if (nums[i] + nums[j] == target) return new int[]{i, j};
            }
        }
        return new int[]{-1, -1};
    }

    // 哈希表法：一遍扫描，时间 O(n)，空间 O(n)
    static int[] twoSumHash(int[] nums, int target) {
        Map<Integer, Integer> map = new HashMap<>(); // key: 元素值, value: 该值所在的下标
        for (int i = 0; i < nums.length; i++) {
            int complement = target - nums[i];       // 我需要找什么搭档
            if (map.containsKey(complement)) {
                return new int[]{map.get(complement), i}; // map 里的下标一定小于 i，不会是自己
            }
            map.put(nums[i], i);                     // 没找到搭档？先把自己登记在册，留给后面的人查
        }
        return new int[]{-1, -1};
    }

    // 49. 字母异位词分组：把排序后的字符串当作「共同指纹」作为 Map 的 key
    static List<List<String>> groupAnagrams(String[] strs) {
        Map<String, List<String>> groups = new HashMap<>();
        for (String s : strs) {
            char[] chars = s.toCharArray();
            Arrays.sort(chars);                      // "eat" 和 "tea" 排序后都变成 "aet"
            String key = new String(chars);
            // computeIfAbsent：如果 key 不存在先建一个 ArrayList，然后把 s 加进去
            groups.computeIfAbsent(key, k -> new ArrayList<>()).add(s);
        }
        return new ArrayList<>(groups.values());
    }

    public static void main(String[] args) {
        int[] nums = {2, 7, 11, 15};
        System.out.println("暴力法两数之和(9): " + Arrays.toString(twoSumBruteForce(nums, 9)));
        System.out.println("哈希法两数之和(9): " + Arrays.toString(twoSumHash(nums, 9)));
        System.out.println("边界测试 [3,3] 目标 6: " + Arrays.toString(twoSumHash(new int[]{3, 3}, 6)));
        System.out.println("异位词分组: " + groupAnagrams(new String[]{"eat", "tea", "tan", "ate", "nat", "bat"}));
    }
}
```

运行输出：

```text
暴力法两数之和(9): [0, 1]
哈希法两数之和(9): [0, 1]
边界测试 [3,3] 目标 6: [0, 1]
异位词分组: [[eat, tea, ate], [tan, nat], [bat]]
```

**易错点**：哈希表的 key 必须正确实现 `equals` 和 `hashCode`（`String`、`Integer` 已经实现好；自定义对象若只重写 `equals` 不重写 `hashCode`，`map.get` 会找不到你刚 `put` 进去的对象）。另外异位词分组若字符串含非英文字符，排序字符法最稳妥。

## 5. 树与递归：相信你的分身 {#tree-recursion}

### 为什么要学这个

数组和链表是一维的「线」，树是「分叉的结构」：文件系统目录、公司组织架构、JSON 嵌套、DOM 树全是树。而**树的问题几乎全部可以用递归自然解决**，因为每棵子树本身就是一棵小树。

> 学习递归最重要的心法：**递归 = 数学归纳法**。第 1 步写好终止条件（基本情况，对应 `n=1` 已成立）；第 2 步**盲目相信**递归调用 `maxDepth(left)`、`maxDepth(right)` 返回的结果一定是对的（对应假设 `n-1` 已成立），你只负责把左右结果合并出当前节点的答案。千万不要在脑子里同时追 5 层栈帧——人脑缓存只有几层，追栈必晕。

遍历顺序只看「什么时候处理当前节点（根）」：
- **前序（根→左→右）**：适合「从上往下传递信息」，比如打印路径、复制树。
- **中序（左→根→右）**：二叉搜索树（BST）的中序遍历结果恰好是**从小到大排好序**的。
- **后序（左→右→根）**：适合「从下往上汇总信息」，比如求子树高度、最大深度。
- **层序（BFS，用队列）**：一层一层横扫，适合求「最短步数」或按层打印。

### 代码：最大深度与四种遍历、调用栈展开

最大深度指从根节点到最远叶子节点经过的**节点层数**。我们用代码里真实构建的这棵树来演示，它的最大深度是 3：

```text
        1
       / \
      2   3
     / \
    4   5
```

`maxDepth(root)` 的**递归调用栈展开图**（缩进代表进入下一层函数调用）：

```text
maxDepth(1)                       ← 进来
 ├─ maxDepth(2)
 │   ├─ maxDepth(4) → 叶子，左右为 null 返回 0，max(0,0)+1 = 1
 │   ├─ maxDepth(5) → 叶子，max(0,0)+1 = 1
 │   └─ 合并：max(1, 1) + 1 = 2 返回给父节点 1
 ├─ maxDepth(3) → 叶子，max(0,0)+1 = 1 返回给父节点 1
 └─ 合并：max(2, 1) + 1 = 3        ← 返回 3
```

```java
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.List;
import java.util.Queue;

public class Main {
    static class TreeNode {
        int val;
        TreeNode left, right;
        TreeNode(int val) { this.val = val; }
    }

    // 104. 二叉树的最大深度：后序遍历 + 分治合并
    static int maxDepth(TreeNode root) {
        if (root == null) return 0;                  // 1. 终止条件：空节点深度为 0
        int leftDepth = maxDepth(root.left);         // 2. 递归左右：相信子树答案已正确算出
        int rightDepth = maxDepth(root.right);
        return Math.max(leftDepth, rightDepth) + 1;  // 3. 合并结果：较高那棵子树 + 当前这一层
    }

    static void preorder(TreeNode node, List<Integer> out) {
        if (node == null) return;
        out.add(node.val);                           // 根先处理
        preorder(node.left, out);
        preorder(node.right, out);
    }

    static void inorder(TreeNode node, List<Integer> out) {
        if (node == null) return;
        inorder(node.left, out);
        out.add(node.val);                           // 根在中间处理
        inorder(node.right, out);
    }

    static void postorder(TreeNode node, List<Integer> out) {
        if (node == null) return;
        postorder(node.left, out);
        postorder(node.right, out);
        out.add(node.val);                           // 根最后处理
    }

    // 层序遍历：用 Queue 存下一层要访问的节点，先入先出
    static List<Integer> levelOrder(TreeNode root) {
        List<Integer> out = new ArrayList<>();
        if (root == null) return out;
        Queue<TreeNode> queue = new ArrayDeque<>();
        queue.offer(root);
        while (!queue.isEmpty()) {
            TreeNode cur = queue.poll();
            out.add(cur.val);
            if (cur.left != null) queue.offer(cur.left);
            if (cur.right != null) queue.offer(cur.right);
        }
        return out;
    }

    public static void main(String[] args) {
        // 构建：    1
        //         / \
        //        2   3
        //       / \
        //      4   5
        TreeNode root = new TreeNode(1);
        root.left = new TreeNode(2);
        root.right = new TreeNode(3);
        root.left.left = new TreeNode(4);
        root.left.right = new TreeNode(5);

        System.out.println("最大深度: " + maxDepth(root));
        List<Integer> pre = new ArrayList<>(); preorder(root, pre);
        List<Integer> in = new ArrayList<>();  inorder(root, in);
        List<Integer> post = new ArrayList<>(); postorder(root, post);
        System.out.println("前序遍历: " + pre);
        System.out.println("中序遍历: " + in);
        System.out.println("后序遍历: " + post);
        System.out.println("层序遍历: " + levelOrder(root));
    }
}
```

运行输出：

```text
最大深度: 3
前序遍历: [1, 2, 4, 5, 3]
中序遍历: [4, 2, 5, 1, 3]
后序遍历: [4, 5, 2, 3, 1]
层序遍历: [1, 2, 3, 4, 5]
```

**易错点**：二叉树**最大深度**（最长路径节点数）与**叶子深度定义（边数还是节点数）**在个别题里定义不同，写代码前先看示例输入输出确认。另外递归不写 `if (node == null)` 终止条件，立刻 `StackOverflowError`（栈溢出，对应第 2 课要讲的调用栈内存）。

## 6. 二分查找与双指针：剪枝砍掉一半 {#binary-search}

### 为什么要学这个

在有序数组 `[1, 3, 5, 7, 9, 11, 13]` 里找 `7`：先看正中间 `7` 命中；如果找 `11`，正中间 `7 < 11`，说明左边一整半（包括 `7` 本身）**全部不可能**，直接砍掉，去右半继续折半。每次排除一半，时间复杂度 `O(log n)`。

### 代码：闭区间二分与二分答案直觉

写二分不要背口诀，盯住**区间不变量**：「目标值如果存在，一定在 `[left, right]` 这个闭区间里」。

- 初始化 `left = 0, right = n - 1`：区间涵盖整个数组。
- `while (left <= right)`：闭区间 `[left, right]` 里还剩元素（哪怕只剩 1 个，`left == right`）就要继续查；当 `left > right` 时区间为空，才说明真的不存在。这是防死循环的关键。
- `mid` 不等于目标时，无论 `left = mid + 1` 还是 `right = mid - 1`，都是**把已经检查过的 `mid` 排除在新区间之外**，所以区间每次严格缩小，绝不可能原地踏步死循环。
- 求 `mid` 写 `left + (right - left) / 2`，避免两个大整数相加溢出。

```java
import java.util.Arrays;

public class Main {
    // 标准闭区间二分：区间不变量为 target ∈ nums[left..right]
    static int binarySearch(int[] nums, int target) {
        int left = 0, right = nums.length - 1;       // 闭区间 [left, right]
        while (left <= right) {                      // 注意是 <=，因为单元素闭区间仍要查
            int mid = left + (right - left) / 2;     // 防 (left + right) 溢出
            if (nums[mid] == target) {
                return mid;                          // 找到了，直接返回下标
            } else if (nums[mid] < target) {
                left = mid + 1;                      // mid 已经查过且偏小，新区间为 [mid+1, right]
            } else {
                right = mid - 1;                     // mid 已经查过且偏大，新区间为 [left, mid-1]
            }
        }
        return -1;                                   // 区间为空仍未找到
    }

    // 二分答案直觉：「能否以速度 v 在 h 小时内吃完香蕉」（LeetCode 875 简化模型）
    // 速度越快，耗时越短。只要判断「速度 v 是否可行」，就能在 [1, 最大堆香蕉数] 里二分最小的可行速度！
    static boolean canFinish(int[] piles, int hours, int speed) {
        int time = 0;
        for (int p : piles) time += (p + speed - 1) / speed; // 向上取整：吃剩半堆也要再花 1 小时
        return time <= hours;
    }

    static int minEatingSpeed(int[] piles, int h) {
        int left = 1, right = 0;
        for (int p : piles) right = Math.max(right, p);      // 速度上限：每小时最多吃最多那堆的量
        while (left <= right) {
            int mid = left + (right - left) / 2;
            if (canFinish(piles, h, mid)) right = mid - 1;   // mid 可行，尝试更小的速度
            else left = mid + 1;                             // mid 太慢吃不完，加速
        }
        return left;
    }

    // 对撞双指针：有序数组两数之和（LeetCode 167 思想）
    static int[] twoSumSorted(int[] numbers, int target) {
        int left = 0, right = numbers.length - 1;
        while (left < right) {
            int sum = numbers[left] + numbers[right];
            if (sum == target) return new int[]{left + 1, right + 1}; // 题意要求 1-based 下标
            if (sum < target) left++;    // 和太小，排除最小值 left，换大一点的左端
            else right--;                // 和太大，排除最大值 right，换小一点的右端
        }
        return new int[]{-1, -1};
    }

    public static void main(String[] args) {
        int[] nums = {-1, 0, 3, 5, 9, 12};
        System.out.println("找 9 的下标: " + binarySearch(nums, 9));
        System.out.println("找 2 的下标: " + binarySearch(nums, 2));
        System.out.println("单元素数组边界测试: " + binarySearch(new int[]{5}, 5) + ", " + binarySearch(new int[]{5}, 1));
        System.out.println("最小吃香蕉速度: " + minEatingSpeed(new int[]{3, 6, 7, 11}, 8));
        System.out.println("有序两数之和(9): " + Arrays.toString(twoSumSorted(new int[]{2, 7, 11, 15}, 9)));
    }
}
```

运行输出：

```text
找 9 的下标: 4
找 2 的下标: -1
单元素数组边界测试: 0, -1
最小吃香蕉速度: 4
有序两数之和(9): [1, 2]
```

**二分答案思想**：把「直接求最优值」转化为「判断一个猜测值行不行」（单调性：速度 `4` 能吃完，速度 `5` 也一定吃得完），答案区间就从 `0 ~ 10¹⁸` 缩小到 `log2(10¹⁸) ≈ 60` 次判断。

**易错点**：把 `right = nums.length - 1` 配 `while (left < right)`、`right = mid` 混着写，导致最后一个元素没查到或死循环。选定闭区间模板就保持「排除 `mid` 用 `±1`」的一致性。

## 7. 排序与动态规划入门：拆小与记答案 {#sort-dp}

### 归并排序：先拆开，再合并两摞已排好的牌

**为什么要学这个**：归并排序是理解「分治」和「时间 `O(n log n)`、空间 `O(n)`」最干净的例子（快排平均 `O(n log n)` 但最坏 `O(n²)`，归并稳定保持 `O(n log n)`，链表的排序也用归并）。

过程像整理两摞洗好的扑克牌：每摞本身已经排好序，只要不断比较两摞最上面那张牌、把小的拿走放到新桌上，就能 `O(n)` 合成一摞更大的有序牌。递归地把数组对半劈到只剩 1 个元素（天然有序），再逐层合并：

```text
递归树（高度 log2(8) = 3 层，每层所有合并操作加起来恰好扫一遍全部 n 个数 → 共 O(n log n)）：

[5, 2, 4, 7, 1, 3, 2, 6]                 ← 第 0 层：数组长度 8，合并代价 8
 ├─ [5, 2, 4, 7]                          ← 第 1 层：左半长度 4
 │   ├─ [5, 2] → [2, 5]                   ← 第 2 层：长度 2
 │   │   ├─ [5]
 │   │   └─ [2]
 │   └─ [4, 7] → [4, 7]
 │       ├─ [4]
 │       └─ [7]
 └─ [1, 3, 2, 6] 同理分成 [1,2,3,6] 与 [1,2,4,5,7] 逐层汇合……
最终合并 [2,4,5,7] 与 [1,2,3,6] → [1, 2, 2, 3, 4, 5, 6, 7]
```

```java
import java.util.Arrays;

public class Main {
    static void mergeSort(int[] nums, int left, int right, int[] temp) {
        if (left >= right) return;                       // 只剩 1 个或 0 个元素，天然有序
        int mid = left + (right - left) / 2;
        mergeSort(nums, left, mid, temp);                // 排好左半 [left, mid]
        mergeSort(nums, mid + 1, right, temp);           // 排好右半 [mid+1, right]
        merge(nums, left, mid, right, temp);             // 合并两个有序区间
    }

    static void merge(int[] nums, int left, int mid, int right, int[] temp) {
        int i = left, j = mid + 1, k = left;             // i 指左半头，j 指右半头，k 指临时数组写入位置
        while (i <= mid && j <= right) {
            if (nums[i] <= nums[j]) temp[k++] = nums[i++];
            else temp[k++] = nums[j++];
        }
        while (i <= mid) temp[k++] = nums[i++];          // 把某一边剩下的尾巴全部接上
        while (j <= right) temp[k++] = nums[j++];
        for (int p = left; p <= right; p++) nums[p] = temp[p]; // 写回原数组
    }

    public static void main(String[] args) {
        int[] nums = {5, 2, 4, 7, 1, 3, 2, 6};
        mergeSort(nums, 0, nums.length - 1, new int[nums.length]);
        System.out.println("归并排序结果: " + Arrays.toString(nums));
    }
}
```

运行输出：

```text
归并排序结果: [1, 2, 2, 3, 4, 5, 6, 7]
```

**易错点**：合并时最容易漏掉最后两个收尾 `while`（当一边先耗尽时，另一边剩下的元素直接顺序接上，不需要再比较）。`temp` 数组在外面只创建一次复用，不要每次递归都 `new` 新数组。

### 动态规划（DP）三步法：把算过的答案记在小本本上

斐波那契数列 `1, 1, 2, 3, 5, 8...` 的朴素递归 `fib(n) = fib(n-1) + fib(n-2)` 慢到崩溃，因为 `fib(5)` 里 `fib(3)` 被重复算了无数次（时间 `O(2ⁿ)`）。**DP 的本质 = 带备忘录的递归**：把重叠子问题的答案存下来，后面直接查表。

**DP 三步法**（每一道 DP 题都按这个顺序问自己）：
1. **定义状态 `dp[i]` 的含义**：`dp[i]` 到底代表什么？（是「第 `i` 个位置的结果」，还是「前 `i` 个数的结果」？差一个 0 索引坑）
2. **写状态转移方程**：`dp[i]` 能从哪几个已知状态推出来？（看最后一步做了什么选择）
3. **确定初始化与遍历顺序**：`dp[0]`、`dp[1]` 这些起点是什么？从前往后算还是从后往前？

#### 例子 A：爬楼梯（LeetCode 70）

每次可以爬 1 阶或 2 阶台阶，爬到第 `n` 阶有多少种走法？

1. **定义**：`dp[i]` = 到达第 `i` 阶的不同走法总数。
2. **转移**：最后一步要么从 `i-1` 阶迈 1 步上来（有 `dp[i-1]` 种），要么从 `i-2` 阶迈 2 步上来（有 `dp[i-2]` 种），两类互不重叠 → `dp[i] = dp[i-1] + dp[i-2]`。这就是斐波那契！
3. **初始化与顺序**：`dp[1] = 1`（只走 1 步），`dp[2] = 2`（1+1，或 2），`i` 从 3 递增到 `n`。算 `dp[i]` 只依赖前两个值，可以把数组压缩成两个变量，**空间从 `O(n)` 降到 `O(1)`**。

#### 例子 B：打家劫舍（LeetCode 198）——不能偷相邻两家

1. **定义**：`dp[i]` = 考虑前 `i` 户人家（下标 `0` 到 `i-1`）时，能偷到的最大金额。
2. **转移**：对于第 `i-1` 户（金额 `nums[i-1]`），小偷面临二选一：
   - **不偷这一户**：那最大金额就等于前 `i-1` 户的最大金额，即 `dp[i-1]`。
   - **偷这一户**：因为相邻不能偷，上一户 `i-2` 绝不能偷，最大金额 = 前 `i-2` 户的最优解 `dp[i-2]` + 本户金额 `nums[i-1]`。
   - 合并取最大：`dp[i] = max(dp[i-1], dp[i-2] + nums[i-1])`。
3. **初始化与顺序**：`dp[0] = 0`（没房子偷到 0 元），`dp[1] = nums[0]`（只有一户只能偷它）。`i` 从 `2` 递增到 `n`（注意数组长度是 `n+1`）。

以 `nums = [2, 7, 9, 3, 1]` 逐格填表（`dp` 下标是「前 `i` 户」，房间下标从 0 开始）：

| `dp` 下标 `i` | 考虑的房子 | 本户 `nums[i-1]` | 不偷本户 `dp[i-1]` | 偷本户 `dp[i-2] + nums[i-1]` | 本格 `dp[i] = max(...)` |
| --- | --- | --- | --- | --- | --- |
| 0 | 无 | - | - | - | `0`（初始化） |
| 1 | 房 0 (`2`) | `2` | `dp[0]=0` | `dp[-1]` 不存在 → 直接用 `dp[1]=nums[0]` | `2`（初始化） |
| 2 | 房 0,1 (`2,7`) | `7` | `dp[1]=2` | `dp[0]+7 = 0+7 = 7` | `7` |
| 3 | 房 0,1,2 (`2,7,9`) | `9` | `dp[2]=7` | `dp[1]+9 = 2+9 = 11` | `11` |
| 4 | 房 0~3 (`2,7,9,3`) | `3` | `dp[3]=11` | `dp[2]+3 = 7+3 = 10` | `11` |
| 5 | 房 0~4 (`2,7,9,3,1`) | `1` | `dp[4]=11` | `dp[3]+1 = 11+1 = 12` | `12` |

最优方案是偷房 0（2 元）、房 2（9 元）、房 4（1 元），合计 `2 + 9 + 1 = 12` 元，与填表结果一致。

```java
public class Main {
    // 70. 爬楼梯：O(n) 时间，O(1) 空间
    static int climbStairs(int n) {
        if (n <= 2) return n;                  // dp[1]=1, dp[2]=2
        int prev2 = 1, prev1 = 2;              // prev2 代表 dp[i-2]，prev1 代表 dp[i-1]
        for (int i = 3; i <= n; i++) {
            int cur = prev1 + prev2;
            prev2 = prev1;                     // 窗口向前滚动一位
            prev1 = cur;
        }
        return prev1;
    }

    // 198. 打家劫舍：O(n) 时间，O(n) 空间（便于观察每一步，亦可压成两个变量）
    static int rob(int[] nums) {
        int n = nums.length;
        if (n == 0) return 0;
        if (n == 1) return nums[0];
        int[] dp = new int[n + 1];             // dp[i] 表示前 i 户人家能偷到的最大值
        dp[0] = 0;
        dp[1] = nums[0];
        for (int i = 2; i <= n; i++) {
            dp[i] = Math.max(dp[i - 1], dp[i - 2] + nums[i - 1]);
            System.out.printf("dp[%d] = max(%d, %d) = %d%n",
                    i, dp[i - 1], dp[i - 2] + nums[i - 1], dp[i]);
        }
        return dp[n];
    }

    public static void main(String[] args) {
        System.out.println("爬 2 阶走法数: " + climbStairs(2));
        System.out.println("爬 3 阶走法数: " + climbStairs(3));
        System.out.println("爬 5 阶走法数: " + climbStairs(5));
        System.out.println("打家劫舍最大金额: " + rob(new int[]{2, 7, 9, 3, 1}));
    }
}
```

运行输出：

```text
爬 2 阶走法数: 2
爬 3 阶走法数: 3
爬 5 阶走法数: 8
dp[2] = max(2, 7) = 7
dp[3] = max(7, 11) = 11
dp[4] = max(11, 10) = 11
dp[5] = max(11, 12) = 12
打家劫舍最大金额: 12
```

**易错点**：DP 十个错九个在**初始化与下标错位**。把 `dp[i]` 定义在纸上写清楚（「前 `i` 户」还是「第 `i` 户」），确认 `dp[0]` 代表的含义后再写 `for` 循环起始值。

## 8. 动手练习（先自己写 20 分钟，再展开提示） {#practice}

1. **LeetCode 21 · 合并两个有序链表（简单）**
   <details><summary>展开思路提示</summary>

   用「虚拟头结点（dummy）」省去特殊处理头结点的代码：准备一个 `tail` 指针始终指向合并后链表的末尾，比较 `l1.val` 和 `l2.val`，把小的接到 `tail.next` 上并前进，最后把没用完的那条链表剩余部分直接挂到 `tail.next`。时间 `O(n+m)`。

   </details>

2. **LeetCode 121 · 买卖股票的最佳时机（简单）**
   <details><summary>展开思路提示</summary>

   遍历第 `i` 天作为卖出日时，利润最大 = 今天股价 − **今天之前（含今天）的最低买入价**。只需一个变量 `minPrice` 维护历史最低价，每天更新一次最大利润，时间 `O(n)`、空间 `O(1)`，千万别用两层循环找最大差。

   </details>

3. **LeetCode 155 · 最小栈（中等偏简单）**
   <details><summary>展开思路提示</summary>

   准备两个 `ArrayDeque`：一个存正常数据，另一个 `minStack` 同步存「当前栈内最小值」。`push(x)` 时 `minStack` 压入 `min(x, minStack.peek())`（注意空栈先压 `x`）；`pop()` 时两个栈一起弹，保证任何时刻普通栈顶与最小栈顶一一对应。

   </details>

4. **LeetCode 102 · 二叉树的层序遍历（中等）**
   <details><summary>展开思路提示</summary>

   队列 BFS 基础上，外层循环每次先记录 `int size = queue.size()`——这个 `size` 就是当前这一层的节点数，内层只弹 `size` 次，弹出的节点依次放进这一层的小 `List` 里。这样既按层分组，又不会把下一层刚入队的节点混进来。

   </details>

## 下一步去哪学 {#next-steps}

当你把本篇所有 Java 代码亲手敲过一遍、练习能独立写出雏形后：

- 继续阅读 [数据结构与算法套路](/cs-basics/algorithm)：学习滑动窗口、回溯、LRU 缓存等进阶解题套路。
- 进入 [算法进阶专题与手撕代码模板](/cs-basics/algorithm-advanced)：攻克图论、并查集、最短路、手写堆与背包 DP。
