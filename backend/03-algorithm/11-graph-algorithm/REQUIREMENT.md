# 图算法

## 难度: ★★★★☆ | 预计时间: 4-6小时

## 背景

图是一种非线性数据结构，由顶点和边组成，广泛应用于社交网络、路由算法、任务调度、依赖关系等场景。图算法是计算机科学的核心内容，掌握图的遍历、最短路径、最小生成树等算法对于解决复杂问题至关重要。

理解图算法对于开发分布式系统、网络应用、推荐系统等都有重要意义，也是技术面试的高频考点。

## 目标

理解图的基本概念和表示方法，掌握图的遍历算法（BFS、DFS）、最短路径算法（Dijkstra、Floyd）和最小生成树算法（Prim、Kruskal）。

## 功能需求

1. 实现 `Graph` 类：图的邻接表表示
2. 实现 `BFS` 类：广度优先搜索遍历
3. 实现 `DFS` 类：深度优先搜索遍历
4. 实现 `ShortestPath` 类：Dijkstra 最短路径算法
5. 实现 `TopologicalSort` 类：拓扑排序
6. 实现 `MinimumSpanningTree` 类：最小生成树（Prim 或 Kruskal）

## 输入

- 图的边列表 `int[][] edges`，每条边 `[u, v, weight]`
- 顶点数量 `int n`
- 起始顶点 `int start`
- 顶点范围：0 到 n-1
- 边权范围：0 到 10000
- 图可能是有向或无向，可能包含环

## 输出

- BFS/DFS: 返回遍历顺序的顶点列表
- ShortestPath: 返回从起点到各顶点的最短距离数组
- TopologicalSort: 返回拓扑排序结果（有向无环图）
- MinimumSpanningTree: 返回最小生成树的边列表和总权重

## 约束

1. 使用 Java 语言实现
2. 图使用邻接表表示（`List<List<int[]>>` 或自定义类）
3. Dijkstra 算法使用优先队列优化
4. 时间复杂度要求：
   - BFS/DFS: O(V + E)
   - Dijkstra: O((V + E) log V)
   - TopologicalSort: O(V + E)
   - Prim: O((V + E) log V)
5. 空间复杂度 O(V + E)
6. 代码需要有良好的命名和结构

## 性能要求

| 算法 | 时间复杂度 | 空间复杂度 |
|------|------------|------------|
| BFS | O(V + E) | O(V) |
| DFS | O(V + E) | O(V) |
| Dijkstra | O((V + E) log V) | O(V + E) |
| TopologicalSort | O(V + E) | O(V) |
| Prim | O((V + E) log V) | O(V + E) |

## 异常情况

1. 输入图为 `null` 时，抛出 `IllegalArgumentException`
2. 空图返回空结果
3. 图不连通时的处理
4. 存在负权边时 Dijkstra 不适用（需要说明）
5. 有环图不能进行拓扑排序
6. 顶点越界时的处理

## 验收标准

1. 图的邻接表表示正确
2. BFS 和 DFS 遍历结果正确
3. Dijkstra 算法正确计算最短路径
4. 拓扑排序结果正确（无环图）
5. 最小生成树算法正确（总权重最小）
6. 代码通过所有单元测试

## 测试要求

1. 编写单元测试覆盖以下场景：
   - 空图
   - 单顶点图
   - 无向图
   - 有向图
   - 带权图
   - 不连通图
   - 有环图
   - DAG（有向无环图）
2. 验证遍历结果的正确性
3. 验证最短路径结果
4. 验证拓扑排序结果
5. 验证最小生成树结果
6. 验证 `null` 输入抛出异常

## 交付要求

1. `Graph.java` - 图的邻接表表示
2. `BFS.java` - 广度优先搜索实现
3. `DFS.java` - 深度优先搜索实现
4. `ShortestPath.java` - Dijkstra 最短路径实现
5. `TopologicalSort.java` - 拓扑排序实现
6. `MinimumSpanningTree.java` - 最小生成树实现
7. 所有算法的单元测试
8. 代码能通过所有测试

## 提示

- BFS 使用队列，DFS 使用栈或递归
- Dijkstra 使用优先队列（最小堆）优化
- 拓扑排序可以用于检测有环图
- Prim 从顶点出发，Kruskal 从边出发