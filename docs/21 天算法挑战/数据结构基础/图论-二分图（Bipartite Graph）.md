# 图论-二分图（Bipartite Graph）

二分图（Bipartite Graph），也称为二部图，是图论中一种特殊的图结构。

+ 基本概念：二分图是指一个图可以将所有顶点分为两个不相交的顶点集合，且图中的每条边的两个端点分别属于不同的顶点集合。

![](../img/138afd3403ea58d0.jpeg)

+ 判断：判断一个图是否为二分图有多种方法，其中最常用的方法是使用深度优先搜索（DFS）或广度优先搜索（BFS）进行染色。<u>通过从任意一个顶点开始，将其染成一种颜色，然后按照染色规则继续染色相邻的顶点，如果在染色过程中发现相邻顶点已经染成了相同的颜色，则图不是二分图；如果染色完成后没有发现相邻顶点染成相同的颜色，则图是二分图。</u>
+ 应用：二分图可以用于建模和解决各种问题，例如匹配问题、调度问题、分配问题等。最大匹配问题可以在二分图上求解，而匈牙利算法是常用于解决最大匹配问题的算法之一。
    - 力扣第 785 题「[判断二分图](https://leetcode.cn/problems/is-graph-bipartite/)」、力扣第 886 题「[可能的二分法](https://leetcode.cn/problems/possible-bipartition/)」

代码：

| ```python def is_bipartite(graph):     # 定义三种颜色：0 表示未染色，1 表示染成红色，-1 表示染成蓝色     colors = {}      def dfs(node, color):         colors[node] = color         for neighbor in graph[node]:             if neighbor not in colors:                 if not dfs(neighbor, -color):                     return False             elif colors[neighbor] == color:                 return False         return True      # 对每个顶点进行DFS染色判断     for node in graph:         if node not in colors:             if not dfs(node, 1):                 return False      return True  graph = {     'A': ['B', 'C'],     'B': ['A', 'D'],     'C': ['A', 'D'],     'D': ['B', 'C', 'E'],     'E': ['D'] }  result = is_bipartite(graph) print(result) ```  |
| --- |



