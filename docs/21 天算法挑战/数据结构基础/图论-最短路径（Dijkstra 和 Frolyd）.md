# 图论-最短路径（Dijkstra 和 Frolyd）

> 最短路径问题是图论研究中的一个经典算法问题，旨在寻找图（由结点和路径组成的）中两结点之间的最短路径。
>

从图中某一顶点(称为源点)到达另一顶点(称为终点)的路径可能不止一条，如何找到一条路径使得沿此路径上各边上的权值总和达到最小，例：公交查询系统。

## Dijkstra
> 适用：**<mark>有向 / 无向图、边权非负</mark>**，求单源最短路 
>
> 使用 `<font style="color:rgb(0, 0, 0);background-color:rgba(0, 0, 0, 0);">heapq</font>` 优先队列，邻接表存储图
>

Dijkstra 算法是典型的单源最短路径算法（非负权边），用于计算一个节点到其他所有节点的最短路径。主要特点是以起始点为中心向外层层扩展，直到扩展到终点为止。

对于加权图的最短路径来说，Dijkstra 使用`<font style="color:rgb(76, 73, 72);">优先队列</font>`将路径权重较小的节点排在队列前面，以此为基础施展 BFS 算法，也即 Dijkstra 算法。

+ 它维护一个距离数组Dist，其中每个分量`<font style="color:rgb(44, 62, 80);background-color:rgba(127, 127, 127, 0.12);">Dist[k]</font>`表示当前所求得的从源点到其余各顶点k的最短路径。算法的迭代过程中，每次选择距离数组中值最小的顶点，并对其邻接顶点进行松弛操作，更新距离数组中的值。通过不断选择最短路径估计值最小的顶点，最终可以确定起点到其他所有顶点的最短路径。
+ Dijkstra 可以理解成一个带 dp table（或者说备忘录）的 BFS 算法。

基本步骤：

1. 初始化：将起点的距离设为 0，其余顶点的距离设为无穷大。
2. 迭代更新：重复以下步骤，直到所有顶点都被处理或者没有可选顶点为止：
    1. 选择距离数组中值最小的顶点作为当前顶点；
    2. 对当前顶点的邻接顶点进行松弛操作，更新距离数组中的值。
3. 返回结果：最终的距离数组就是起点到所有顶点的最短路径。

| ```python import heapq  def dijkstra(graph, start):     """     graph: 邻接表，dict格式         graph[u] = [(v, weight), ...]     start: 起点节点     return dist: 起点到各点最短距离     """     # 初始化距离：无穷大     INF = float("inf")     dist = {node: INF for node in graph}     dist[start] = 0  # 起点到自身距离0          heap = []     heapq.heappush(heap, (0, start))  # (当前距离, 节点)      while heap:         cur_dist, u = heapq.heappop(heap)                  # 如果弹出的记录不是当前已知最短路，直接跳过（旧的无效冗余记录）         if cur_dist > dist[u]:             continue                  # 遍历u所有邻边         for v, w in graph[u]:             if dist[v] > dist[u] + w:                 dist[v] = dist[u] + w                 heapq.heappush(heap, (dist[v], v))     return dist   # ========== 测试示例 ========== if __name__ == "__main__":     # 邻接表构建图     G = {         1: [(2, 2), (3, 5)],         2: [(1, 2), (3, 1), (4, 7)],         3: [(1, 5), (2, 1), (4, 3)],         4: [(2, 7), (3, 3)]     }     res = dijkstra(G, start=1)     print("起点1到各点最短距离：", res) ```  |
| --- |




## Floyd 算法
> 适用：多源最短路，一次求出任意两点之间最短路径
>

特点：

1. 支持负权边，但不能有**负权环**
2. 三重循环，简洁好写；适合节点数量较少（n ≤ 200）
3. 动态规划思想：`dist[i][j]` 代表 i → j 的最短距离

<mark></mark> $dist[i][j] = \min(dist[i][j],\ dist[i][k] + dist[k][j])$

基本实现步骤：

1. 初始化：将距离矩阵的对角线元素设为 0，表示每个顶点到自身的距离为 0。对于有边相连的顶点，将距离矩阵的相应位置设为边的权重；对于没有边相连的顶点，将距离矩阵的相应位置设为无穷大。
2. 迭代更新：对于每个顶点 k，依次考虑所有顶点对 (i, j) 的距离。如果通过顶点 k 可以获得更短的路径，则更新距离矩阵中的值 dist[i][j]。
3. 返回结果：最终的距离矩阵就是所有顶点对之间的最短路径。

![](../img/ee81829a39f51bf7.png)

| ```python def floyd(n, graph):     """     n: 节点个数（编号0~n-1）     graph: 邻接矩阵         graph[i][j] = i直接到j的权值         i==j 填0；无法直达填无穷大     return dist: 任意两点最短路矩阵     """     INF = float("inf")     # 复制一份作为距离数组，不修改原图     dist = [[graph[i][j] for j in range(n)] for i in range(n)]      # k：中转点，必须放在最外层循环     for k in range(n):         for i in range(n):             for j in range(n):                 # 如果i能到k、k能到j，尝试更新i->j                 if dist[i][k] + dist[k][j] < dist[i][j]:                     dist[i][j] = dist[i][k] + dist[k][j]     return dist   # ========== 测试示例 ========== if __name__ == "__main__":     INF = float("inf")     n = 4     # 邻接矩阵初始化     g = [         [0, 2, 5, INF],         [2, 0, 1, 7],         [5, 1, 0, 3],         [INF, 7, 3, 0]     ]     res = floyd(n, g)     # 打印起点0到所有点最短路     print("节点0到各点最短距离：", res[0]) ```  |
| --- |




## 进阶算法
### Bellman-Ford
Bellman-Ford 算法是一种用于解决带有负权边的单源最短路径问题的算法。它可以应对图中存在负权边和负权环的情况。

+ 基本思想：通过逐步松弛边的权重来逐步逼近最短路径。它维护一个距离数组，记录从起点到每个顶点的最短路径估计值。算法的迭代过程中，通过对每条边进行松弛操作，不断更新距离数组中的值，直到无法再进行松弛为止。
+ 基本步骤：
    1. 初始化：将起点的距离设为 0，其余顶点的距离设为无穷大。
    2. 迭代更新：对于图中的每条边，逐步松弛边的权重。对于边 (u, v) 来说，如果从起点到顶点 u 的路径经过边 (u, v) 能够获得更短的路径，则更新顶点 v 的距离值。
    3. 检测负权环：在迭代更新的过程中，如果存在顶点的距离值发生变化，则说明图中存在负权环。由于负权环可以无限次地减小路径的长度，因此 Bellman-Ford 算法可以通过检测负权环来判断是否存在无限小的最短路径。
    4. 返回结果：如果不存在负权环，则最终的距离数组就是起点到所有顶点的最短路径。
+ 时间复杂度：O(V * E)，其中 V 是顶点的数量，E 是边的数量。
+ 代码：

| ```python INF = float('inf')  def bellman_ford(graph, start):     n = len(graph)     distance = [INF] * n     distance[start] = 0     predecessor = [-1] * n      for _ in range(n - 1):         for u in range(n):             for v, weight in graph[u]:                 if distance[u] != INF and distance[u] + weight < distance[v]:                     distance[v] = distance[u] + weight                     predecessor[v] = u      # 检测负权环     for u in range(n):         for v, weight in graph[u]:             if distance[u] != INF and distance[u] + weight < distance[v]:                 raise ValueError("Graph contains a negative weight cycle.")      # # Check for negative-weight cycles，并记录环路径negative_cycle     # negative_cycle = None     # for u in range(n):     #     for v, weight in graph[u]:     #         if distance[u] + weight < distance[v]:     #             # Negative-weight cycle found     #             negative_cycle = []     #             cycle_vertex = v     #             while cycle_vertex not in negative_cycle:     #                 negative_cycle.append(cycle_vertex)     #                 cycle_vertex = predecessor[cycle_vertex]     #             negative_cycle.append(cycle_vertex)     #             negative_cycle.reverse()     #             break     #     if negative_cycle is not None:     #         break      return distance  graph = [     [(1, 4), (2, 2)],     [(3, 3)],     [(1, 1), (3, -5)],     [(4, 2)],     [] ]  start_vertex = 0 distances = bellman_ford(graph, start_vertex) print(distances) ```  |
| --- |


### SPFA
SPFA（Shortest Path Faster Algorithm）是一种用于求解带有负权边的单源最短路径问题的算法。它是对 Bellman-Ford 算法的一种优化，通过使用队列进行松弛操作的选择，减少了不必要的重复操作，从而提高了算法的效率。

+ 基本步骤：
1. 初始化：将起点的距离设为 0，其余顶点的距离设为无穷大。将起点加入队列中。
2. 迭代更新：从队列中取出一个顶点，并对其邻接顶点进行松弛操作。如果通过当前顶点 u 可以获得更短的路径，则更新邻接顶点 v 的距离值，并将 v 加入队列中（如果 v 不在队列中）。继续迭代，直到队列为空。
3. 检测负权环：通过统计每个顶点的入队次数来实现的。如果某个顶点入队的次数超过图中顶点的数量，即超过了 n 次（n 是顶点的数量），则说明存在负权环。
4. 返回结果：如果不存在负权环，则最终的距离数组就是起点到所有顶点的最短路径。
+ 时间复杂度：一般情况下的时间复杂度是 O(kE)，其中 k 是松弛操作的次数，E 是边的数量。在大多数情况下，SPFA 算法的运行时间要比 Bellman-Ford 算法更快。
+ 代码：

| ```python from collections import deque  INF = float('inf')  def spfa(graph, start):     n = len(graph)     distance = [INF] * n     distance[start] = 0      queue = deque()     queue.append(start)      # 记录每个顶点入队的次数。如果某个顶点的入队次数超过 n 次，则直接返回 "存在负权环"。     count = [0] * n     count[start] = 1      while queue:         u = queue.popleft()          for v, weight in graph[u]:             new_dist = distance[u] + weight              if new_dist < distance[v]:                 distance[v] = new_dist                  if v not in queue:                     queue.append(v)                     count[v] += 1                      # 检测负权环                     if count[v] > n:                         return "存在负权环"      return distance ```  |
| --- |


### A*算法
A*算法是一种启发式搜索算法，用于在图形表示的问题中找到最短路径或最优解。它结合了Dijkstra算法的广度优先搜索和贪心算法的启发式评估，以在搜索过程中更快地找到目标。

+ 基本思想：通过维护一个开放列表和一个关闭列表来搜索图形中的节点。开放列表存储待扩展的节点，而关闭列表存储已经访问过的节点。在每一步中，A算法根据节点的启发式评估值选择最有希望的节点进行扩展。这个启发式评估值通常是一个估计值，用于预测从当前节点到目标节点的最短路径代价。
+ 基本步骤：
    1. 将起点加入开放列表，并设置起点的启发式评估值（例如，预估的从起点到目标节点的最短路径代价）。
    2. 重复以下步骤直到找到目标节点或开放列表为空：从开放列表中选择启发式评估值最低的节点作为当前节点。将当前节点从开放列表中移除，并将其加入关闭列表。如果当前节点是目标节点，搜索结束，找到了最短路径或最优解。否则，对当前节点的所有邻接节点进行如下操作：如果邻接节点已经在关闭列表中，则跳过该节点。如果邻接节点不在开放列表中，将其加入开放列表，并计算它的启发式评估值。如果邻接节点已经在开放列表中，更新其启发式评估值为更低的值（如果需要）。
    3. 如果开放列表为空，表示无法到达目标节点，搜索结束。
+ 注意：A算法的效率和搜索结果的质量高度依赖于所选择的启发式评估函数。一个合理的启发式评估函数能够提供较为准确的路径代价估计，从而指导搜索过程朝着最有希望的方向前进。但如果启发式评估函数不准确或不适当，可能会导致搜索结果不是最优解或搜索效率较低。因此，在使用A算法时，选择和设计合适的启发式评估函数非常重要。
+ 代码：

| ```python import heapq  def heuristic(node, goal):     # 启发式评估函数，计算当前节点到目标节点的估计代价     return abs(node[0] - goal[0]) + abs(node[1] - goal[1])  def astar(graph, start, goal):     # 初始化数据结构     open_list = []     closed_set = set()     came_from = {}     g_score = {start: 0}     f_score = {start: heuristic(start, goal)}      # 将起点加入开放列表     heapq.heappush(open_list, (f_score[start], start))      while open_list:         current = heapq.heappop(open_list)[1]          if current == goal:             # 找到目标节点，构建路径并返回             path = []             while current in came_from:                 path.append(current)                 current = came_from[current]             path.append(start)             return path[::-1]          closed_set.add(current)          for neighbor in graph[current]:             if neighbor in closed_set:                 continue              # 计算当前节点到邻接节点的实际代价             tentative_g_score = g_score[current] + 1              if neighbor not in open_list:                 open_list.append((f_score.get(neighbor, float('inf')), neighbor))             elif tentative_g_score >= g_score.get(neighbor, float('inf')):                 continue              came_from[neighbor] = current             g_score[neighbor] = tentative_g_score             f_score[neighbor] = tentative_g_score + heuristic(neighbor, goal)      # 开放列表为空，无法到达目标节点     return None  # 示例使用 graph = {     (0, 0): [(0, 1), (1, 0)],     (0, 1): [(0, 0), (1, 1)],     (1, 0): [(0, 0), (1, 1), (2, 0)],     (1, 1): [(0, 1), (1, 0), (2, 1)],     (2, 0): [(1, 0), (2, 1)],     (2, 1): [(1, 1), (2, 0)] }  start = (0, 0) goal = (2, 1)  path = astar(graph, start, goal) if path:     print("找到最短路径：", path) else:     print("无法到达目标节点") ```  |
| --- |

