---
title: 算法进阶专题与手撕代码模板
updated: '2026-12-30'
description: Java 17 手写图论与拓扑、并查集、最短路、优先队列与最小堆、位运算与状压 DP、区间差分、KMP 与动态规划进阶完整模板及题单。
---

# 算法进阶专题与手撕代码模板

基础数据结构、链表、二叉树、双指针、滑动窗口、二分与 DP 入门见 [数据结构与算法套路](/cs-basics/algorithm#基础数据结构)。本篇覆盖社招中高阶岗位（P6+/2-2 及以上）经常加试的**图论、并查集、堆与手写堆、区间与前缀和、字符串匹配与进阶动态规划**。所有核心代码均可直接用 Java 17 编译运行，注释说明边界条件与不变量。

## 图论与拓扑排序 {#graph-topology}

### 邻接表表示与 BFS/DFS 连通分量、判环

图 `G = (V, E)`，面试中最常用**邻接表**：`List<List<Integer>> graph = new ArrayList<>();`（节点编号 `0 ~ n-1` 时直接建 `n` 个空列表；稀疏大图或点值很大时也可用 `Map<Integer, List<Integer>>`）。邻接矩阵 `int[n][n]` 只在点数很小（`n <= 1000`）或稠密图/ Floyd 多源最短路时使用。

**无向图 BFS 求连通分量个数**与**有向图 DFS 三色标记判环**是最高频的两个基础子程序：
- 无向图连通块：用 `visited[]` 标记，外层遍历每个未访问节点发起一次 BFS/DFS，发起次数就是连通分量个数。判无向图是否有环注意不能简单判断「邻接点已访问」——**访问父节点的下一条边会立刻回到父节点，必须排除 `next == parent`（或直接交给并查集判断两端是否已连通）**。
- 有向图判环（三色标记 DFS）：
  - 颜色 0（白色/未访问）：没碰过。
  - 颜色 1（灰色/正在当前递归栈中）：**祖先路径上的节点**。如果当前节点发现邻接点颜色为 1，说明找到了一条指回祖先的边——**存在有向环**！
  - 颜色 2（黑色/已彻底处理完并出栈）：它的所有后代都确认无环，再次遇到直接跳过。
  - 为什么只用 `visited[2]` 标记「访问过」判有向环是错的？因为节点 A 可达 B 和 C，B 和 C 又都指向 D：第二次从 C 走到 D 时 D 已访问，但根本不在当前递归栈路径上（不是环）。

```java
import java.util.*;

public class GraphBasics {
    // 有向图判环：true 表示存在环
    public boolean canFinishDirectedCycle(int n, int[][] edges) {
        List<List<Integer>> graph = new ArrayList<>();
        for (int i = 0; i < n; i++) graph.add(new ArrayList<>());
        for (int[] e : edges) graph.get(e[0]).add(e[1]);

        int[] state = new int[n]; // 0 未访问，1 在当前递归栈中，2 已完成
        for (int i = 0; i < n; i++) {
            if (state[i] == 0 && hasCycleDfs(i, graph, state)) return true;
        }
        return false;
    }

    private boolean hasCycleDfs(int u, List<List<Integer>> graph, int[] state) {
        state[u] = 1; // 进入当前路径栈
        for (int v : graph.get(u)) {
            if (state[v] == 1) return true;            // 遇到灰色祖先节点，成环
            if (state[v] == 0 && hasCycleDfs(v, graph, state)) return true;
        }
        state[u] = 2; // 出栈标记为彻底完成
        return false;
    }

    // 无向图连通分量个数（网格岛屿连通块就是 grid 形式的同一逻辑）
    public int countComponents(int n, int[][] edges) {
        List<List<Integer>> graph = new ArrayList<>();
        for (int i = 0; i < n; i++) graph.add(new ArrayList<>());
        for (int[] e : edges) {
            graph.get(e[0]).add(e[1]);
            graph.get(e[1]).add(e[0]); // 无向图加双向边
        }
        boolean[] visited = new boolean[n];
        int count = 0;
        Deque<Integer> queue = new ArrayDeque<>();
        for (int i = 0; i < n; i++) {
            if (visited[i]) continue;
            count++;
            visited[i] = true;
            queue.offer(i);
            while (!queue.isEmpty()) {
                int u = queue.poll();
                for (int v : graph.get(u)) {
                    if (!visited[v]) {
                        visited[v] = true;
                        queue.offer(v);
                    }
                }
            }
        }
        return count;
    }
}
```

### Kahn 拓扑排序与字典序最小拓扑（LC 207 / 210 / 269）

拓扑排序针对**有向无环图（DAG）**，把节点排成一条线性序列，使得每条有向边 `u -> v` 中 `u` 都排在 `v` 前面（典型场景：课程先修依赖、编译任务依赖、包依赖解析）。

**Kahn 算法（BFS 入度剥离法，代码最短最稳）**：
1. 建邻接表，同时统计每个节点的**入度（indegree）**：入度为 0 表示「没有任何前置依赖，现在立刻可以学」。
2. 把所有入度为 0 的节点放入队列。
3. 循环取出队首节点 `u` 加入结果列表：遍历 `u` 的所有后继 `v`，把 `v` 的入度减 1（表示去掉 `u -> v` 这条依赖约束），如果 `v` 入度减到 0，入队。
4. **结束判环铁律：如果结果列表大小 < n（图的节点总数），说明有剩余节点的入度永远降不到 0（互相卡住成环了）→ 拓扑排序失败返回空数组！**

- **字典序最小拓扑（如 LC 269 火星文 alien order、多解时求特定顺序）**：把普通 `ArrayDeque` 换成 **`PriorityQueue<Integer>`（最小堆）** 存放当前入度为 0 的节点即可，每次贪心取出当前可选课程中编号/字典序最小的那个，其他逻辑一字不动。
- **DFS 版拓扑排序**：利用上面的三色判环 DFS，当节点出栈（标记为 2）时把它插入到结果列表**头部**（或尾插到最后 `Collections.reverse`）——因为先学完依赖的课程最后才出栈回溯，所以逆后序遍历即拓扑序。

```java
import java.util.*;

public class TopoSort {
    public int[] findOrder(int numCourses, int[][] prerequisites) {
        List<List<Integer>> graph = new ArrayList<>();
        int[] indegree = new int[numCourses];
        for (int i = 0; i < numCourses; i++) graph.add(new ArrayList<>());

        for (int[] edge : prerequisites) {
            int course = edge[0], prereq = edge[1]; // prereq 是 course 的先修课：prereq -> course
            graph.get(prereq).add(course);
            indegree[course]++;
        }

        // 如需字典序最小，替换为 new PriorityQueue<>()
        Deque<Integer> queue = new ArrayDeque<>();
        for (int i = 0; i < numCourses; i++) {
            if (indegree[i] == 0) queue.offer(i);
        }

        int[] order = new int[numCourses];
        int idx = 0;
        while (!queue.isEmpty()) {
            int u = queue.poll();
            order[idx++] = u;
            for (int v : graph.get(u)) {
                indegree[v]--;
                if (indegree[v] == 0) queue.offer(v);
            }
        }
        // 未入队的节点都在环上，返回长度为 0 的数组表示无法完成
        return idx == numCourses ? order : new int[0];
    }
}
```

### 并查集 Union-Find（LC 547 / 684 / 1319 / 200 连通块替代解）

并查集用**一个父指针数组 `parent[]`** 管理「等价关系/集合归属」，支持近乎常数时间完成两种操作：
- `find(x)`：查找 `x` 所在集合的根节点（代表元）。
- `union(x, y)`：把 `x` 和 `y` 所在集合合并成一个集合（若已经属于同一集合则合并失败，返回 `false`——**合并失败次数/边特征正是判环的依据**！无向图加一条边时若两端已经连通，这条边必然构成环，这就是 LC 684「冗余连接」一秒出答案的原理）。

两个必须掌握的优化（缺一个就可能退化到 O(n) 链式查找）：
1. **路径压缩（Path Compression）**：在 `find(x)` 递归查找根节点返回的路上，顺手把沿途所有节点的 `parent` 直接指向根节点（扁平化树高），下次查询一步到位。
2. **按秩合并（Union by Rank / Size）**：维护 `rank[]`（或 `size[]` 树大小）记录每棵树的深度（或规模），合并时**把矮树/小树挂到高树/大树下面**，避免把一棵高树挂到单节点下面导致树高退化。

复杂度：未优化时单次 `find` O(n)；加上路径压缩与按秩合并后，单次操作的摊还复杂度为 **`O(α(n))`**，`α` 是反阿克曼函数，在现实任何输入规模下 **`α(n) ≤ 4`**，可以当作 **O(1)** 对外表述（空间复杂度 O(n)）。注意：并查集**只能处理无向图连通性与动态合并等价关系**，不支持删除边和求有向图可达性！

```java
import java.util.*;

public class UnionFind {
    private final int[] parent;
    private final int[] rank;
    private int components; // 维护当前连通分量个数：每次成功合并减 1

    public UnionFind(int n) {
        parent = new int[n];
        rank = new int[n];
        components = n;
        for (int i = 0; i < n; i++) parent[i] = i;
    }

    // 带路径压缩的 find（路径折半压缩，不用递归避免栈溢出）
    public int find(int x) {
        while (x != parent[x]) {
            parent[x] = parent[parent[x]]; // 指向祖父节点，隔代压缩
            x = parent[x];
        }
        return x;
    }

    // 合并返回 true 表示原本不连通成功合并；false 表示本来就在同一集合（加边会成环）
    public boolean union(int x, int y) {
        int rootX = find(x), rootY = find(y);
        if (rootX == rootY) return false;
        if (rank[rootX] < rank[rootY]) {
            parent[rootX] = rootY;
        } else if (rank[rootX] > rank[rootY]) {
            parent[rootY] = rootX;
        } else {
            parent[rootY] = rootX;
            rank[rootX]++; // 同秩合并后根高度加 1
        }
        components--;
        return true;
    }

    public boolean connected(int x, int y) {
        return find(x) == find(y);
    }

    public int getComponents() {
        return components;
    }

    // 实战示例：冗余连接 LC 684（无向图多了一条边成环，返回导致环的那条边）
    public static int[] findRedundantConnection(int[][] edges) {
        UnionFind uf = new UnionFind(edges.length + 1); // 节点编号从 1 开始
        for (int[] e : edges) {
            if (!uf.union(e[0], e[1])) return e;
        }
        return new int[0];
    }
}
```

### 最短路与最小生成树（Dijkstra / Bellman-Ford / Kruskal / Prim）

#### Dijkstra（单源非负权最短路，LC 743 / 1631 / 787）

- 适用：**边权必须非负**！有负权边时，Dijkstra 一旦把某点标记为「已确定最短距离」弹出后就再也不更新它，而负权边可能绕一圈回来让这条已确定路径变得更短，导致结果错误。
- 核心思路（贪心 + 松弛 Relaxation）：维护 `dist[v]` 表示源点到 `v` 的当前已知最短距离（初始全为 `+∞`，源点 `dist[src] = 0`）。每次用**最小堆**弹出当前 `dist` 最小的节点 `u` 作为已确定节点，然后遍历它的所有出边 `u -> v (cost)`，若 `dist[u] + cost < dist[v]`，更新 `dist[v]` 并入堆。
- 堆优化复杂度：**`O((V + E) log V)`**（邻接表建图）；稠密图用原始数组找最小值是 `O(V²)`。
- **Java 代码手写细节防坑**：堆里会出现同一个节点的旧距离「过时项（lazy deletion）」。弹出 `int[] top = pq.poll()` 时必须先检查 `if (top[1] > dist[top[0]]) continue;` 跳过过时的更大距离条目！不检查会多做好多无用扩展甚至超时。若求「限定经过最多 K 条边」（如 LC 787 中转不超过 K 次航班），改用 Bellman-Ford 限轮数松弛更合适。

#### Bellman-Ford 与负权环检测

- 允许**负权边**，可检测负权环。核心：对图中所有边做 **`V - 1` 轮松弛**（因为不含负环时最短路径最多包含 `V - 1` 条边，最多经过 `V - 1` 个中转节点）。每一轮都尝试用 `dist[u] + w < dist[v]` 更新所有边。
- **负权环检测**：做完 `V - 1` 轮后，再做第 `V` 轮检查，如果**还有任意一条边能继续松弛变小**，说明存在负权环（可以无限绕圈把距离拉到 `-∞`），返回 `true` 告警。复杂度 `O(V * E)`。

#### 最小生成树 MST（Kruskal 与 Prim 思想）

在无向带权连通图中，选 `V - 1` 条边把所有 `V` 个顶点连成一棵树且**边权总和最小**（典型题：LC 1584 连接所有点的最小费用、集群组网铺光缆最低造价）：
- **Kruskal（克鲁斯卡尔，按边贪心 + 并查集）**：
  1. 把所有边按权重从小到大排序（`Arrays.sort(edges, (a, b) -> Integer.compare(a[2], b[2]))`，注意手写比较器别用 `a[2] - b[2]` 防整型溢出）。
  2. 用并查集遍历排好序的边：若这条边的两端**不在同一连通分量**（`uf.union(u, v)` 返回 `true`），就选这条边加入 MST 并累加费用；若已连通就跳过（避免成环）。
  3. 选够 `n - 1` 条边提前结束；不够说明原图不连通。复杂度 `O(E log E)`（瓶颈在排序），稀疏图首选。
- **Prim（普里姆，按点贪心 + 最小堆）**：
  与 Dijkstra 长得像，但松弛目标不同：堆里存的不是「源点到某点的距离」，而是「**当前已选 MST 集合中的某个点，连接到未选点 v 的最短一条边的边权**」。每次弹出离 MST 最近的未选点拉进 MST，累加这条边权并更新它的邻居距离。复杂度 `O(E log V)`，稠密图适用。
- **Kruskal vs Prim 一句话对比**：Kruskal 以**边**为中心用并查集防环（适合稀疏图，代码短）；Prim 以**点**为中心维护已选集合向外扩展（像 Dijkstra 一样用最小堆，适合稠密图）。

```java
import java.util.*;

public class ShortestPathAndMst {
    // Dijkstra 堆优化：返回从 start 到所有点的最短距离（不可达为 Long.MAX_VALUE）
    public long[] dijkstra(int n, int[][][] graph, int start) {
        // graph.get(u) 存 {邻居v, 边权w}；这里用三维数组示意外层邻接表
        long[] dist = new long[n];
        Arrays.fill(dist, Long.MAX_VALUE);
        dist[start] = 0;
        // 优先队列元素：{节点编号, 当前距离}，按距离升序（最小堆）
        PriorityQueue<long[]> pq = new PriorityQueue<>(Comparator.comparingLong(a -> a[1]));
        pq.offer(new long[]{start, 0});

        while (!pq.isEmpty()) {
            long[] cur = pq.poll();
            int u = (int) cur[0];
            long d = cur[1];
            if (d > dist[u]) continue; // 关键：跳过堆里的过时旧条目（惰性删除）
            for (int[] edge : graph[u]) {
                int v = edge[0];
                long nd = d + edge[1];
                if (nd < dist[v]) {
                    dist[v] = nd;
                    pq.offer(new long[]{v, nd});
                }
            }
        }
        return dist;
    }

    // Bellman-Ford 判负权环：有负权环返回 true
    public boolean hasNegativeCycle(int n, int[][] edges) {
        long[] dist = new long[n]; // 从超级源点连向所有点初始为 0，可检测任意位置的孤立负环
        for (int i = 0; i < n; i++) {
            boolean relaxed = false;
            for (int[] e : edges) {
                int u = e[0], v = e[1], w = e[2];
                if (dist[u] + w < dist[v]) {
                    dist[v] = dist[u] + w;
                    relaxed = true;
                    // 第 n 轮（i == n - 1）仍能松弛说明存在负权环
                    if (i == n - 1) return true;
                }
            }
            if (!relaxed) break; // 提前收敛优化
        }
        return false;
    }

    // Kruskal 最小生成树：返回最小总权值；图不连通返回 -1
    public int kruskalMst(int n, int[][] edges) {
        Arrays.sort(edges, (a, b) -> Integer.compare(a[2], b[2]));
        UnionFind uf = new UnionFind(n);
        int total = 0, used = 0;
        for (int[] e : edges) {
            if (uf.union(e[0], e[1])) {
                total += e[2];
                used++;
                if (used == n - 1) break;
            }
        }
        return used == n - 1 ? total : -1;
    }

    // Prim 最小生成树（邻接表 graph[i] 存 {邻居, 边权}）
    public int primMst(int n, List<int[]>[] graph) {
        boolean[] inMst = new boolean[n];
        PriorityQueue<int[]> pq = new PriorityQueue<>(Comparator.comparingInt(a -> a[1]));
        pq.offer(new int[]{0, 0}); // 从 0 号节点出发：{点, 连入MST所需边权}
        int total = 0, count = 0;
        while (!pq.isEmpty() && count < n) {
            int[] cur = pq.poll();
            int u = cur[0], w = cur[1];
            if (inMst[u]) continue;
            inMst[u] = true;
            total += w;
            count++;
            for (int[] next : graph[u]) {
                if (!inMst[next[0]]) pq.offer(next);
            }
        }
        return count == n ? total : -1;
    }
}
```
注：`ShortestPathAndMst` 中引用的 `UnionFind` 与上文定义同名同类，放在同一编译单元时保留一份即可。

## 堆、优先队列与手写最小堆 {#heap-priority-queue}

### Java PriorityQueue 使用要点

Java 的 `PriorityQueue` 底层是一个**二叉小顶堆数组**，默认 `poll()`/`peek()` 弹出最小元素。想要大顶堆传比较器 `new PriorityQueue<>(Comparator.reverseOrder())`；存对象时自定义比较键 `(a, b) -> b[0] - a[0]`（大顶堆按第一个元素比较，建议用 `Integer.compare(b[0], a[0])` 防溢出）。
- **入队 `offer` 与出队 `poll` 都是 `O(log n)`，查看队首 `peek` 是 `O(1)`**；无参 `remove(obj)` 删除指定任意元素是 `O(n)`（堆里找完还要 siftDown/siftUp 修复堆性质）。
- 非线程安全；多线程并发场景用 `PriorityBlockingQueue`。

### TopK 用「小顶堆」还是「大顶堆」？（最容易说反的点）

问「从 100 万个数里找**最大的**前 K 个」：
- 用**小顶堆（容量固定为 K）**！堆里维护当前见过的「最大的 K 个数」，堆顶就是这 K 个里**最小的那个门槛值**。每次遍历新元素：如果比堆顶大（说明有资格挤进 TopK），把堆顶 `poll()` 掉，把新元素 `offer()` 进去；比堆顶小直接忽略。
- 遍历完所有 N 个数，堆里剩下的就是最大的 K 个。时间复杂度 **`O(N log K)`**，空间复杂度 `O(K)`（比全量排序 `O(N log N)` 和全部塞进大小为 N 的堆都省得多，特别适合数据流或海量文件不能全装进内存的场景）。
- 反过来，求**最小的前 K 个**用**大顶堆**（堆里最大的当门槛）。
- **合并 K 个有序链表（LC 23）/ 数据流滑动窗口最大值（LC 239）**：
  - 合并 K 个有序链表：把 K 个链表的头结点放进**小顶堆（按节点 val 排序）**，每次弹出最小节点接到结果链表尾部，并把它非空的 `next` 入堆。每个节点出入堆一次，时间 `O(N log K)`（N 为总节点数），空间 `O(K)`。
  - 滑动窗口最大值：用**大顶堆存 `{值, 下标}`** 比较值大小，或手写**单调递减双端队列 `ArrayDeque<Integer>` 存下标**做到 **O(n)**！滑窗最优解是单调队列（右端新元素入队前弹掉队列尾部所有比它小的元素，因为它们在当前窗口内永远不可能再成为最大值；每次取队首时下标若已滑出窗口左界则弹掉队首），面试手撕单调队列比大顶堆 O(n log k) 更亮眼。

### 手写最小堆（siftUp / siftDown 必背）

面试「手写一个最小堆 / 实现 PriorityQueue 的 push 和 pop」考察标准模板：底层数组从索引 `0` 开始，节点 `i` 的左孩子是 `2*i + 1`，右孩子是 `2*i + 2`，父节点是 `(i - 1) / 2`。

- **插入 `offer(val)`（上浮 siftUp）**：放到数组末尾（最后一个叶子位置），然后不断与父节点比较，**比父节点小就交换**，直到比父节点大或到达根节点（下标 0）为止。
- **弹出 `poll()`（下沉 siftDown）**：把根节点（下标 0）保存为返回值，把**最后一个元素（下标 size-1）搬到根位置**，数组长度减 1；然后从根开始做「下沉」：找到左右孩子中**更小的那一个**（先判有没有右孩子 `right < size`），如果**更小孩子比当前节点还小**，就与更小孩子交换继续往下沉，否则停止。

```java
import java.util.Arrays;

public class MinHeap {
    private int[] heap;
    private int size;

    public MinHeap(int capacity) {
        this.heap = new int[Math.max(capacity, 16)];
        this.size = 0;
    }

    public int size() {
        return size;
    }

    public int peek() {
        if (size == 0) throw new IllegalStateException("堆为空");
        return heap[0];
    }

    public void offer(int val) {
        if (size == heap.length) heap = Arrays.copyOf(heap, size * 2); // 动态扩容
        int i = size++; // 放到末尾空位
        // siftUp 上浮：当父节点存在且父节点比 val 大时，把父节点拉下来（优化减少交换次数）
        while (i > 0) {
            int parent = (i - 1) >>> 1;
            if (heap[parent] <= val) break;
            heap[i] = heap[parent];
            i = parent;
        }
        heap[i] = val; // 落到最终位置
    }

    public int poll() {
        if (size == 0) throw new IllegalStateException("堆为空");
        int top = heap[0];
        int last = heap[--size]; // 取最后一个元素填到根，size 减 1
        if (size > 0) siftDown(0, last);
        heap[size] = 0; // 清掉原末尾引用/值，防止内存或调试干扰
        return top;
    }

    private void siftDown(int i, int val) {
        int half = size >>> 1; // 非叶子节点的最后一个下标之前的区间
        while (i < half) {
            int left = (i << 1) + 1;
            int right = left + 1;
            int smaller = (right < size && heap[right] < heap[left]) ? right : left;
            if (heap[smaller] >= val) break; // 比两个孩子都小，位置正确
            heap[i] = heap[smaller];
            i = smaller;
        }
        heap[i] = val;
    }

    public static void main(String[] args) {
        MinHeap h = new MinHeap(2);
        h.offer(5); h.offer(1); h.offer(9); h.offer(3);
        System.out.println(h.peek()); // 1
        System.out.println(h.poll()); // 1
        System.out.println(h.poll()); // 3
        System.out.println(h.poll()); // 5
    }
}
```

## 位运算与位掩码技巧 {#bit-manipulation}

### 常用位运算公式速记

- `x & 1` 判断奇偶（1 奇数 0 偶数）；`n & (n - 1)` **消掉二进制最低位的那个 1**（统计二进制有多少个 1 的汉明重量就是循环执行 `n &= (n - 1)` 计数直到 n=0）。
- **`lowbit(x) = x & (-x)`**：提取二进制中**最低位的那个 1**（例如 `x = 12 = 1100`，`-12` 补码为 `...0100`，相与得到 `4 = 0100`）。lowbit 是**树状数组 Fenwick Tree（求前缀和区间和 O(log n)）**的核心运算，也可用于位掩码 DP 中取出一个未选元素位。
- 异或 `^` 三定律：交换律结合律、自反性 `a ^ a = 0`、`a ^ 0 = a`。
  - **两数交换**：`a = a ^ b; b = a ^ b; a = a ^ b;`（了解即可，工程代码直接写中间变量更清晰，自己异或自己清零问题）。
  - **只出现一次的数字（LC 136，其他数字均出现两次）**：全数组异或一遍，成对的全抵消为 0，剩下的就是唯一数，时间 `O(n)` 空间 `O(1)`。
  - **只出现一次的数字 II（LC 137，其他出现三次）**：对 32 个二进制位分别统计出现次数，模 3 取余后的位拼回去就是答案（注意负数用无符号右移 `>>>` 或转 `long` 处理第 31 位符号位）。
  - **判断是否是 2 的幂**：`n > 0 && (n & (n - 1)) == 0`（只有最高位一个 1，减 1 后低位全是 1，相与为 0）。

### 布隆过滤器位数组基础

布隆过滤器本质是一个 **m 位的大位数组（bit array）+ k 个独立的哈希函数**：
- 加入元素：用 k 个哈希函数算出 k 个位置（`hash_i(key) % m`），把这些 bit 位置为 1。
- 查询元素：检查这 k 个位置是否**全部为 1**。只要有一个是 0，该元素**一定不存在**（100% 准确）；如果全是 1，该元素**可能存在但可能是其他元素凑出来的哈希碰撞**（有误判率 False Positive）。
- 特性：**不支持直接删除单个元素**（把 bit 置 0 可能误伤其他共享该哈希位的元素；计数布隆过滤器每个槽用计数器才支持删除）；位数组若用 Java `long[]` 存储，第 i 位操作写法：`bits[i >>> 6]`（除以 64 找第几个 long），位置掩码 `1L << (i & 63)`（对 63 取模找 long 内偏移）。

### 状态压缩 DP 与旅行商 TSP（小规模概念）

当**集合大小 n 很小（典型 `n <= 20`）**，而我们需要记录「**哪些元素已经被选过/访问过**」时，用一个 **n 位的整数 `mask`（二进制第 i 位为 1 表示已选/已访问第 i 个城市）** 当数组下标状态，复杂度从阶乘级暴力 `O(n!)` 暴降到 **`O(n² · 2^n)`**。
- **TSP 旅行商问题（从 0 号城出发走遍所有城市回到 0，求最短路径）**：
  - 状态定义：`dp[mask][i]` 表示「当前已经访问过的城市集合是 `mask`，且人**此刻停留在城市 i**」时所走的最短距离。
  - 初始状态：`dp[1][0] = 0`（只访问了城市 0，人在城市 0）。
  - 状态转移：从 `mask` 中挑一个还没访问过的城市 `next`（判断 `(mask & (1 << next)) == 0`），走过去更新 `dp[mask | (1 << next)][next] = min(..., dp[mask][i] + cost[i][next])`。
  - 最终答案：`min(dp[(1 << n) - 1][i] + cost[i][0])`（所有城市都访问完了，从最后停留的 i 回到起点 0 再加一段）。
  - 复杂度：`O(n² * 2^n)`。`n = 20` 时 `20² × 2^20` 约 4 亿偏大，一般 `n <= 15` 在 Java 中轻松跑完。LC 对应题：LC 847 最短路径访问所有节点、LC 1125 小题大做的最小代价。

## 区间、扫描线、前缀和与差分 {#interval-diff-prefix}

### 区间合并与重叠区间箭靶（LC 56 / 452）

- **合并区间（LC 56）**：按区间**左端点升序**排序 `Arrays.sort(intervals, (a, b) -> Integer.compare(a[0], b[0]))`。遍历每个区间，若它的左端点 `<=` 当前结果列表最后一个区间的右端点（`cur[0] <= last[1]`），说明有重叠，更新合并区间右端点为 `max(last[1], cur[1])`；否则直接把它作为新组加入。时间 `O(n log n)`（瓶颈在排序），合并逻辑 `O(n)`。
- **射爆气球最少箭数（LC 452）**：每支箭打在**气球右端点**上（经典贪心）。按区间右端点升序排序，维护 `arrow = 第一组气球的右端点`；遍历后续气球，只要当前气球左端点 `<= arrow`（说明箭穿过左边界也能同时射爆它）就跳过，否则说明错开了，必须多射一箭并把 `arrow` 更新为这个新气球的右端点。空间 O(1)（不计排序栈），时间 `O(n log n)`。

### 一维差分数组与二维前缀和（区间修改 vs 区间查询）

这两者是「区间问题」的孪生神器，**适用方向完全相反，千万别混用**：

| 工具 | 解决什么问题 | 预处理 | 单次查询 | 单次区间修改 | 核心原理 |
| --- | --- | --- | --- | --- | --- |
| **前缀和 `pre[]`** | 原数组**不变**，反复查询子数组区间和 | `O(n)` 建 `pre[i+1] = pre[i] + nums[i]` | **`O(1)`**：`sum(l, r) = pre[r+1] - pre[l]` | 改原数组后前缀和失效，单点更新 `O(n)` | 累加和相减 |
| **差分数组 `diff[]`** | 原数组会经历**大量区间加法修改**，最后一次性还原数组 | `O(n)` 建 `diff[i] = nums[i] - nums[i-1]` | 不支持单点 O(1) 查询（需还原或树状数组） | **`O(1)`**：区间 `[l, r]` 加 `v` 只需 `diff[l] += v; diff[r+1] -= v;` | **前缀和是差分的逆运算**：对 `diff` 做一遍前缀和累加就能还原每次加减传导到后缀的效果 |

- **差分直觉**：给区间 `[l, r]` 都加 `v`，从 `l` 开始的每个位置都多 `+v`，直到 `r+1` 位置开始「不加了」需要减去 `v`。因此只需在起点 `diff[l] += v`、终点后一格 `diff[r+1] -= v`（注意 `r + 1 < n` 边界判断），全部区间操作执行完后，从头到尾做累加 `cur += diff[i]` 即得最终每个位置的值！典型题：LC 1109 航班预订统计、LC 370 区间加法。
- **二维前缀和（LC 304 二维区域和检索）**：
  定义 `pre[i+1][j+1]` 为矩阵左上角 `(0,0)` 到 `(i,j)`（含）所有元素之和（外扩一圈 0 避免判断负下标，代码最干净）。
  - 构建（容斥原理：大矩形 = 上方矩形 + 左方矩形 - 左上重叠矩形 + 当前格子）：
    `pre[i+1][j+1] = pre[i][j+1] + pre[i+1][j] - pre[i][j] + matrix[i][j]`
  - 查询子矩形 `(r1, c1)` 到 `(r2, c2)` 的和（O(1)）：
    `pre[r2+1][c2+1] - pre[r1][c2+1] - pre[r2+1][c1] + pre[r1][c1]`（同样是大块减上块减左块，把多减掉的左上角重叠块再加回来）。

```java
public class PrefixSum2D {
    private final int[][] pre;

    public PrefixSum2D(int[][] matrix) {
        int m = matrix.length, n = matrix[0].length;
        pre = new int[m + 1][n + 1]; // 多开一行一列填 0，彻底省掉边界 if 判断
        for (int i = 0; i < m; i++) {
            for (int j = 0; j < n; j++) {
                pre[i + 1][j + 1] = pre[i][j + 1] + pre[i + 1][j] - pre[i][j] + matrix[i][j];
            }
        }
    }

    // 包含两端边界行列的闭区间 [r1..r2] × [c1..c2] 求和，O(1)
    public int sumRegion(int r1, int c1, int r2, int c2) {
        return pre[r2 + 1][c2 + 1] - pre[r1][c2 + 1] - pre[r2 + 1][c1] + pre[r1][c1];
    }
}
```

## 字符串算法：KMP 与滚动哈希 {#kmp-rolling-hash}

### KMP 算法与 next 数组原理

暴力匹配主串 `s`（长度 n）和模式串 `p`（长度 m）最坏复杂度 `O(n * m)`（比如 `aaaa...aaab` 匹配 `aaaab`）。KMP 把复杂度降到 **`O(n + m)`** 的核心突破是：**主串指针 `i` 永不回退！** 匹配失败时，利用模式串自身的「前后缀重复信息」把模式串向右滑一段距离接着比。

- **前缀函数 / next 数组的含义（最不容易记混的精确定义）**：
  这里采用 `next[j]` 定义为：**模式串前缀 `p[0..j-1]`（长度为 j 的子串）中，最长的「相等真前缀和真后缀」的长度**。
  - 什么是「真前缀/真后缀」？不能等于整个子串本身（不然任意串最大重复就是它本身长度了）。例如 `"abab"`：前缀 `"ab"` 等于后缀 `"ab"`，所以最长公共真前后缀长度是 **2**。
  - 预计算 `next` 数组本身也是一次「模式串自己匹配自己」的 KMP 过程，时间 `O(m)`。

- **主串匹配过程**：设 `j` 表示当前模式串已经匹配成功的字符个数（`p[0..j-1]` 已经和主串对齐匹配好了），此时看 `s[i]` 和 `p[j]`：
  - 若 `s[i] == p[j]`：`i++`，`j++` 继续往后比；若 `j == m` 说明完整匹配成功（起始下标 `i - j`），可把 `j` 回退为 `next[m - 1]`（或 `next[j-1]`）继续找下一个出现位置。
  - 若 `s[i] != p[j]`：**`i` 不动！** 模式串向右滑，让 `j` 跳到 `next[j - 1]`（意思是：既然当前位置失配，前面的 `j` 个字符已经匹配上了，其中前缀有 `len = next[j-1]` 个字符和后缀 `len` 个字符本来就一样，直接让 `j` 退到 `len` 接着拿 `p[len]` 和当前 `s[i]` 比！）。若 `j == 0` 还失配，说明模式串第一个字符都不匹配，只能 `i++` 移到下一个主串字符。

```java
public class KMP {
    // 构建 next 数组：next[j] 表示 p[0..j] 这个前缀的最长相等真前后缀长度（下标版本，代码最经典）
    public static int[] buildNext(String p) {
        int m = p.length();
        int[] next = new int[m];
        int j = 0; // j 同时表示当前匹配的前缀长度
        for (int i = 1; i < m; i++) { // i 从第二个字符开始扫描后缀端
            while (j > 0 && p.charAt(i) != p.charAt(j)) {
                j = next[j - 1]; // 失配回跳到前一个更短前缀的 next 值，i 不动
            }
            if (p.charAt(i) == p.charAt(j)) {
                j++;
            }
            next[i] = j;
        }
        return next;
    }

    // 返回模式串 p 在主串 s 中第一次出现的起始下标，找不到返回 -1
    public static int strStr(String s, String p) {
        if (p.isEmpty()) return 0;
        int[] next = buildNext(p);
        int j = 0; // 已匹配的模式串前缀长度
        for (int i = 0; i < s.length(); i++) {
            while (j > 0 && s.charAt(i) != p.charAt(j)) {
                j = next[j - 1]; // 主串指针 i 不回退，只右移模式串
            }
            if (s.charAt(i) == p.charAt(j)) {
                j++;
            }
            if (j == p.length()) return i - p.length() + 1;
        }
        return -1;
    }
}
```

### Rabin-Karp 滚动哈希概念

KMP 适合精确匹配单个串；如果要在主串里**同时匹配多个模式串**（例如敏感词过滤、字符串重复子串搜索），**Rabin-Karp（滚动哈希）** 更通用：
- 把长度为 `L` 的子串看作一个进制为 `base`（如 26 或 128）、模一个大素数 `mod`（如 `10^9+7`，防哈希值溢出可配合 `long` 或双模哈希）的多项式哈希值：`H = (s[0]*base^(L-1) + s[1]*base^(L-2) + ... + s[L-1]) mod mod`。
- **滚动更新（O(1) 滑向下一个窗口）**：窗口向右移一格时，把最高位的旧字符贡献减掉、剩下的乘以 `base`、再加上新进来字符的值：
  `H_new = ((H - s[left] * basePow) * base + s[rightNew]) mod mod`（Java 负数取模要处理：写成 `(val % mod + mod) % mod` 保证非负）。
- 时间复杂度平均 **`O(n + m)`**（哈希计算每次 O(1)），但有理论哈希碰撞概率——严格场景命中哈希相同后要再比对一次真实字符串确认，这就是「哈希粗筛 + 原串精校」的标准套路（LC 187 重复的 DNA 序列常用哈希编码替代 HashSet 大字符串降内存）。

## 动态规划进阶 {#dp-advanced}

### 01 背包 vs 完全背包遍历顺序铁律（必考原理）

基础递推公式见 [DP 入门](/cs-basics/algorithm#高频算法套路)。一维压缩 DP `dp[j]` 表示「容量为 `j` 时能获得的最大价值」时，为什么内层容量循环方向完全相反？

- **01 背包（每件物品最多选 1 次）——容量 `j` 必须逆序（从大到小：`for (int j = W; j >= weight; j--)`）**：
  转移方程 `dp[j] = max(dp[j], dp[j - weight] + value)`。注意公式右边读的是**旧的 `dp[j - weight]`**！只有**从大容量往小容量倒着更新**，才能保证当你更新 `dp[j]` 去读 `dp[j - weight]` 时，本轮的物品**还没有被写入过 `dp[j - weight]`**（因为小下标还没轮到今天更新）。若正序更新，`dp[j]` 会用到刚刚本轮更新过的 `dp[j - weight]`（里面已经含了一次当前物品），就变成同一件物品选了两次甚至更多次了。
- **完全背包（每件物品可无限次选）——容量 `j` 必须正序（从小到大：`for (int j = weight; j <= W; j++`)**：
  完全背包恰恰**希望**更新 `dp[j]` 时能用到「本轮刚更新过、已包含当前物品的 `dp[j - weight]`」！正序时小容量先更新，当轮到 `dp[j]` 时，`dp[j - weight]` 已经是包含本轮物品的状态，所以 `dp[j]` 直接基于它再加一件物品，天然实现了「可以无限重复选」。
- **进阶追问：求「凑成金额的排列数 vs 组合数」（LC 518 零钱兑换 II vs LC 377 组合总和 IV）**：
  - **求组合数（{1,2} 与 {2,1} 算同一种）→ 外层循环物品、内层循环容量**：物品一个一个按固定顺序引入，后面的物品不会颠倒回前面跟已用过的物品换位置，天然去掉了顺序排列。
  - **求排列数（{1,2} 与 {2,1} 算不同种）→ 外层循环容量、内层循环物品**：每种金额都从全部面额里挑最后一个硬币（1 元结尾或 2 元结尾），先后顺序都能被独立累加起来。

```java
// 01 背包与完全背包最值模板（maxVal[i] = 重量, val[i] = 价值, capacity 背包容量）
public static int zeroOneKnapsack(int[] weight, int[] val, int capacity) {
    int[] dp = new int[capacity + 1];
    for (int i = 0; i < weight.length; i++) {
        for (int j = capacity; j >= weight[i]; j--) { // 逆序！保证每件物品只用一次
            dp[j] = Math.max(dp[j], dp[j - weight[i]] + val[i]);
        }
    }
    return dp[capacity];
}

public static int completeKnapsack(int[] weight, int[] val, int capacity) {
    int[] dp = new int[capacity + 1];
    for (int i = 0; i < weight.length; i++) {
        for (int j = weight[i]; j <= capacity; j++) { // 正序！允许当前物品重复用
            dp[j] = Math.max(dp[j], dp[j - weight[i]] + val[i]);
        }
    }
    return dp[capacity];
}
```

### 最长公共子序列 LCS（LC 1143）与编辑距离（LC 72）

- **LCS（Longest Common Subsequence）**：求两个字符串的最长公共子序列长度（子序列允许不连续，子数组/子串必须连续！）。定义 `dp[i][j]` 为 `text1[0..i-1]` 和 `text2[0..j-1]` 的最长公共子序列长度：
  - 当末尾两个字符 `text1[i-1] == text2[j-1]`：`dp[i][j] = dp[i-1][j-1] + 1`（两个末尾刚好配对上，等于前面子问题 +1）。
  - 不等时，当前最优解来自「丢掉 text1 末尾字符」或「丢掉 text2 末尾字符」中更大的那个：`dp[i][j] = max(dp[i-1][j], dp[i][j-1])`。
  - 初始化第 0 行第 0 列为 0（空串与任何串 LCS 为 0）。时间 `O(m*n)`，空间可滚动数组压缩至 `O(min(m,n))`。
- **编辑距离（Levenshtein Distance，LC 72）**：把 `word1` 变成 `word2` 所需的最少操作次数，允许三种操作：**插入、删除、替换**一个字符。定义 `dp[i][j]` 为 `word1` 前 `i` 个字符变成 `word2` 前 `j` 个字符的最少步数：
  - 若末尾字符 `word1[i-1] == word2[j-1]`：末尾不用动，直接继承 `dp[i][j] = dp[i-1][j-1]`。
  - 不等时，取三种操作的最小值加 1：
    1. 删除 `word1` 末尾字符 → 消耗 `1 + dp[i-1][j]`（剩下 `i-1` 与 `j` 匹配）。
    2. 在 `word1` 末尾插入 `word2` 的末尾字符 → 消耗 `1 + dp[i][j-1]`（插完之后这个字符已对齐，剩下 `i` 与 `j-1` 匹配——**注意不是 `dp[i-1][j-1]`**，想清楚「插入后两个字符相等消除了，回到什么子问题」）。
    3. 把 `word1` 末尾替换成 `word2` 末尾 → 消耗 `1 + dp[i-1][j-1]`。
  - 初始化：第 0 行 `dp[0][j] = j`（空串变成长度 j 的串要插 j 次），第 0 列 `dp[i][0] = i`（长度 i 删成空串要删 i 次）。时间 `O(m*n)`，空间 `O(n)`（滚动数组）。

```java
public class StringDp {
    public int longestCommonSubsequence(String text1, String text2) {
        int m = text1.length(), n = text2.length();
        int[][] dp = new int[m + 1][n + 1];
        for (int i = 1; i <= m; i++) {
            for (int j = 1; j <= n; j++) {
                if (text1.charAt(i - 1) == text2.charAt(j - 1)) {
                    dp[i][j] = dp[i - 1][j - 1] + 1;
                } else {
                    dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]);
                }
            }
        }
        return dp[m][n];
    }

    public int minDistance(String word1, String word2) {
        int m = word1.length(), n = word2.length();
        int[][] dp = new int[m + 1][n + 1];
        for (int i = 0; i <= m; i++) dp[i][0] = i; // 删 i 次变空串
        for (int j = 0; j <= n; j++) dp[0][j] = j; // 插 j 次成目标
        for (int i = 1; i <= m; i++) {
            for (int j = 1; j <= n; j++) {
                if (word1.charAt(i - 1) == word2.charAt(j - 1)) {
                    dp[i][j] = dp[i - 1][j - 1];
                } else {
                    int deleteCost = dp[i - 1][j] + 1;
                    int insertCost = dp[i][j - 1] + 1;
                    int replaceCost = dp[i - 1][j - 1] + 1;
                    dp[i][j] = Math.min(deleteCost, Math.min(insertCost, replaceCost));
                }
            }
        }
        return dp[m][n];
    }
}
```

### 最长递增子序列 LIS（LC 300）O(n log n) 贪心二分

- **普通 DP 解法（必须会兜底）**：`dp[i]` 表示**以 `nums[i]` 结尾**的最长递增子序列长度（注意不是「前 i 个元素的最长递增子序列」，因为最后一个元素必须确定才好往后接！）。状态转移：枚举 `0 <= j < i`，若 `nums[j] < nums[i]`，则 `dp[i] = max(dp[i], dp[j] + 1)`，初始全为 1，答案取 `max(dp)`。时间 `O(n²)`（`n <= 2500` 够用，`n` 到 `10^5` 会超时）。
- **贪心 + 二分 `O(n log n)` 解法（面试加分项）**：
  维护一个数组 `tails`（或 `len`），定义 **`tails[k]` 表示「长度为 `k+1` 的递增子序列中，最小的结尾元素值」**。
  - `tails` 天然是**严格单调递增**的！直觉：如果长度 3 的子序列都能以很小的数 5 结尾，那长度 4 的子序列结尾肯定比 5 大；`tails[k]` 越小，说明「这个长度的递增序列门槛越低，越容易接后续新元素」，是纯粹的贪心优势。
  - 遍历每个 `x = nums[i]`：
    - 在 `tails` 中用**二分查找第一个 `>= x` 的位置 `pos`**（`lower_bound` 语义）：
      - 若 `pos == tails.size()`（所有已有结尾都比 x 小），说明 `x` 可以把最长长度再接长一格 → `tails.add(x)`。
      - 否则，用 `x` 替换 `tails[pos]`（`tails.set(pos, x)`）。因为 `x` 比原来的结尾更小或相等，让同样长度的子序列拥有了更低的「结尾门槛」，对后面的元素更有利，不会变差。
  - **最终 `tails.size()` 就是最长递增子序列的长度**（注意：`tails` 数组里的元素本身**不一定是原数组某一个真实的 LIS 序列**，因为替换中间位置会破坏连续性，但求长度精确无误！面试官要具体序列就用 `O(n²)` DP 记录前驱指针或另存最小结尾下标）。

```java
import java.util.ArrayList;
import java.util.List;

public class LisSolver {
    public int lengthOfLIS(int[] nums) {
        List<Integer> tails = new ArrayList<>();
        for (int x : nums) {
            int left = 0, right = tails.size() - 1;
            int pos = tails.size(); // 默认追加到末尾（所有 tails 都比 x 小）
            while (left <= right) {
                int mid = left + ((right - left) >>> 1);
                if (tails.get(mid) >= x) {
                    pos = mid; // 找到第一个 >= x 的位置，继续往左找更左边界
                    right = mid - 1;
                } else {
                    left = mid + 1;
                }
            }
            if (pos == tails.size()) tails.add(x);
            else tails.set(pos, x);
        }
        return tails.size();
    }
}
```

### 打家劫舍与股票买卖状态机 DP

这类题的本质是**「当前处于什么状态，每天/每步状态之间允许怎么转移」**，画好状态机图就不会乱写维度：
1. **打家劫舍 I（LC 198，相邻两家不能同时偷）**：
   `dp[i]` 为前 `i` 家最大收益：`dp[i] = max(dp[i-1], dp[i-2] + nums[i-1])`（不偷第 i 家继承前 i-1 最优；偷第 i 家加上前 i-2 最优）。滚动变量优化成 `O(1)` 空间：`prev2`（i-2）、`prev1`（i-1）。
2. **打家劫舍 II（LC 213，环形排列首尾相连不能同时偷）**：
   把环拆成两条链分两次算取最大：情况 A 偷第 0 家则**不能偷最后一家**，求下标 `[0, n-2]` 的最优；情况 B **不偷第 0 家**则随便偷最后一家，求下标 `[1, n-1]` 的最优。最后 `max(结果A, 结果B)`（`n=1` 直接特判返回 `nums[0]` 防越界）。
3. **最佳买卖股票时机含冷冻期（LC 309，最多持有一股，卖出后次日冷冻不能买）——三维状态简化成三维状态机**：
   每天收盘后只可能有三种互斥状态（`dp[i][state]`）：
   - `s0`：**不持股，且今天不处于冷冻期**（可以买）。
   - `s1`：**持股中**（可能是以前买的今天没动，或今天刚买）。
   - `s2`：**不持股，但今天刚卖出股票，明天处于冷冻期**（今天不能买也不能再卖，明天转入 s0）。
   状态转移方程（每天从昨天状态转移）：
   - 今天新买入进 `s1`：只能从昨天 `s0` 买 → `newS1 = max(昨天s1(继续持有), 昨天s0 - price[i](今天买))`。
   - 今天处在 `s0`（明天想处在 `s0` 即今天结束时在 `s0`）：要么昨天就在 `s0` 且今天没买，要么昨天处在 `s2` 解冻了今天也没买 → `newS0 = max(昨天s0, 昨天s2)`。
   - 今天刚卖出进入 `s2`：只能从昨天持股 `s1` 卖掉 → `newS2 = 昨天s1 + price[i]`。
   初始第 0 天：`s0 = 0, s1 = -prices[0], s2 = 0`，最终答案取 `max(s0, s2)`（**最后一天手里不能还留着股票**，留着没卖不算收益；`s0` 和 `s2` 都不持股，取最大即可）。
4. **最多完成 K 笔交易（LC 188）**：把 `k` 笔买入卖出状态当成 `2k` 个奇偶状态 DP（持有第 1 次/空仓第 1 次……持有第 k 次/空仓第 k 次），状态数小（`2*k`），每天只在「空仓买入（奇数态）」和「持股卖出（偶数态）」两条线交替更新。

配套手撕进阶自测题见 [算法进阶与手撕题库](/interview/cs-basics/cs-algorithm-plus)。

## LeetCode 高频对应题号清单 {#lc-topics-table}

刷题优先级按「先掌握 ★ 高频题，再补进阶题」执行：

| 题号 | 题名 | 核心套路 | 时间复杂度 | 优先级 |
| --- | --- | --- | --- | --- |
| LC 207 | 课程表 | Kahn 入度 BFS 拓扑排序判环（或三色 DFS） | `O(V + E)` | ★ |
| LC 210 | 课程表 II | Kahn 拓扑排序输出完整学习顺序 | `O(V + E)` | ★ |
| LC 269 | 火星词典 | 字符依赖建图 + 优先队列字典序最小拓扑 | `O(V + E log V)` | 进阶 |
| LC 200 | 岛屿数量 | 网格 DFS 沉岛 / BFS 染色标记 visited | `O(m * n)` | ★ |
| LC 547 | 省份数量 | 无向图连通分量（DFS 或并查集） | `O(n²)` / `O(n·α(n))` | ★ |
| LC 323 | 无向图中连通分量的数目 | 并查集或 DFS 统计连通分量个数 | `O(E·α(n))` | ★ |
| LC 684 | 冗余连接 | 并查集加边返回首次合并失败的那条边 | `O(n·α(n))` | ★ |
| LC 128 | 最长连续序列 | 哈希集合去重 + 只从序列起点（`num-1` 不在集合中）向后扩展 | `O(n)` | ★ |
| LC 743 | 网络延迟时间 | 单源 Dijkstra 堆优化求最大最短距离（含不可达返回 -1 特判） | `O(E log V)` | ★ |
| LC 787 | K 站中转内最便宜的航班 | 限定边数的 Bellman-Ford 松弛 K+1 轮（注意用上一轮 dist 快照） | `O(K * E)` | 进阶 |
| LC 1584 | 连接所有点的最小费用 | Kruskal 排序边 + 并查集 或 Prim 堆优化 | `O(E log E)` | ★ |
| LC 215 | 数组中的第K个最大元素 | 小顶堆容量 K 求 TopK 或快速选择 QuickSelect（平均 O(n)） | `O(n log k)` / 平均 `O(n)` | ★ |
| LC 23 | 合并 K 个升序链表 | 最小堆存当前各链表头结点逐一归并 | `O(N log K)` | ★ |
| LC 347 | 前 K 个高频元素 | HashMap 统计频率 + 小顶堆按频率维护 TopK | `O(n log k)` | ★ |
| LC 239 | 滑动窗口的最大值 | 单调递减双端队列（存下标维护候选最大值） | `O(n)` | ★ |
| LC 136 / 137 | 只出现一次的数字 I / II | 异或抵消 / 按位统计模 3 还原 | `O(n)` | ★ |
| LC 191 | 位 1 的个数 | 汉明重量：`n &= (n - 1)` 每次消去最低位 1 | `O(log n)` | ★ |
| LC 78 / 90 | 子集 / 子集 II（含重复） | 回溯选与不选 / 位掩码枚举 `0 .. (1<<n)-1` | `O(n · 2^n)` | 进阶 |
| LC 847 | 最短路径访问所有节点 | BFS + 状态压缩（状态为 `{当前节点, 访问集合mask}`） | `O(n · 2^n)` | 进阶 |
| LC 56 | 合并区间 | 左端点排序 + 贪心合并重叠区间 | `O(n log n)` | ★ |
| LC 452 | 用最少数量的箭引爆气球 | 右端点排序 + 贪心在右端点射箭 | `O(n log n)` | ★ |
| LC 1109 | 航班预订统计 | 一维差分数组区间 `[l, r]` 加减、最后前缀和还原 | `O(n + m)` | ★ |
| LC 304 | 二维区域和检索 | 二维前缀和预处理 + 容斥 O(1) 查询子矩形和 | 预处理 `O(mn)`，查询 `O(1)` | ★ |
| LC 28 | 找出字符串中第一个匹配项的下标 | KMP next 数组主串指针不回退匹配 | `O(n + m)` | ★ |
| LC 139 | 单词拆分 | 字符串 DP（前缀能否被字典组合）或 KMP/字典树优化 | `O(n²)` | ★ |
| LC 416 | 分割等和子集 | 转化为 01 背包容量为 `total/2` 能否装满（布尔 dp） | `O(n * sum)` | ★ |
| LC 494 | 目标和 | 01 背包计数：转化为选正数子集满足 `2*posSum = target + total` | `O(n * sum)` | 进阶 |
| LC 518 | 零钱兑换 II | 完全背包求**组合数**：外层物品、内层容量正序 | `O(n * amount)` | ★ |
| LC 377 | 组合总和 Ⅳ | 完全背包求**排列数**：外层容量、内层物品循环 | `O(amount * n)` | 进阶 |
| LC 322 | 零钱兑换 | 完全背包求最少硬币数（求 min 初始化 `dp[0]=0` 其余为 INF） | `O(n * amount)` | ★ |
| LC 1143 | 最长公共子序列 | 二维 DP 字符相等对角线 +1，不等取上左最大 | `O(m * n)` | ★ |
| LC 72 | 编辑距离 | 二维 DP 增删改三操作取最小 + 1 | `O(m * n)` | ★ |
| LC 300 | 最长递增子序列 | 贪心维护最小结尾数组 `tails` + 二分插入 | `O(n log n)` | ★ |
| LC 198 / 213 | 打家劫舍 I / II（环形） | 一维滚动 DP / 拆首尾两条链求最大值 | `O(n)` | ★ |
| LC 309 | 最佳买卖股票时机含冷冻期 | 三状态机 DP（不持股可买 / 持股 / 今日卖出冷冻） | `O(n)` | ★ |
| LC 123 / 188 | 买卖股票的最佳时机 III / IV（限定 2 / k 笔交易） | 买卖次数状态机 DP 滚动交替更新 | `O(n * k)` | 进阶 |
