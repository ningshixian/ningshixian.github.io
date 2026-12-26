# 图论-拓扑排序（Topological sort）

![](../img/fb11641d53de33d2.png)

## 什么是拓扑排序？
:::info
把一个 有向无环图 转成 线性的排序 就叫 拓扑排序

:::

对于任何**有向无环图**而言，其拓扑排序为其**所有结点的一个线性排序**（对于同一个有向图而言可能存在多个这样的结点排序）。该排序满足这样的条件——对于图中的任意两个结点u和v，若存在一条有向边从u指向v，则在拓扑排序中u一定出现在v前面。

<mark>拓扑排序主要用来解决有向图中的依赖解析（dependency resolution）问题。比如</mark>[<mark>207. 课程表</mark>](https://leetcode.cn/problems/course-schedule/)

举例来说，如果我们将一系列需要运行的任务构成一个有向图，**图中的有向边则代表某一任务必须在另一个任务之前完成这一限制**。那么运用拓扑排序，我们就能得到满足执行顺序限制条件的一系列任务所需执行的先后顺序。当然也有可能图中并不存在这样一个拓扑顺序，这种情况下我们无法根据给定要求完成这一系列任务，这种情况称为循环依赖（circular dependency）



## 拓扑排序的算法和实现
拓扑排序的问题存在一个线性时间解。也就是说，若有向图中存在n个结点，则我们可以在O(n)时间内得到其拓扑排序，或在O(n)时间内确定该图不是有向无环图，也就是说对应的拓扑排序不存在。

例如一个有向无环图如下：

![](../img/b66ac98ff2debe6d.jpeg)

根据图中的边的方向，我们可以看出，若要满足得到其拓扑排序，则结点被遍历的顺序必须满足如下要求：

1. 结点1必须在结点2、3之前
2. 结点2必须在结点3、4之前
3. 结点3必须在结点4、5之前
4. 结点4必须在结点5之前

则一个满足条件的**拓扑排序为**`<font style="color:rgb(44, 62, 80);">[1, 2, 3, 4, 5]</font>`。



为了说明如何得到一个有向无环图的拓扑排序，我们首先需要了解有向图有 **入度** 和 **出度** 的概念：

+ 如果存在一条有向边 A --> B，则这条边给 A 增加了 1 个出度，给 B 增加了 1 个入度。
+ 上图中，
    - 所有顶点的入度：in_degree[1]=0，in_degree[2]=1，in_degree[3/4/5]=2
    - 所有顶点的出度：out_degree[1]=2，out_degree[2/3]=2，out_degree[4]=1，out_degree[5]=0



在了解了入度和出度的概念之后，再根据拓扑排序的定义，我们自然就能够得出结论：

> 要想完成拓扑排序，我们每次都应当从入度为0的结点开始遍历。因为只有入度为0的结点才能够成为拓扑排序的起点。
>
> 否则根据拓扑排序的定义，只要一个结点v的入度不为0，则至少有一条边起始于其他结点而指向v，那么这条边的起点在拓扑排序的顺序中应当位于v之前，则v不能成为当前遍历的起点。
>

由此我们可以进一步得出一个改进的深度优先遍历或广度优先遍历算法来完成拓扑排序。以广度优先遍历为例，这一改进后的算法与普通的广度优先遍历唯一的区别在于我们应当保存每一个结点对应的入度，并<u>在遍历的每一层选取入度为0的结点开始遍历</u>（而普通的广度优先遍历则无此限制）。

<mark></mark>

<mark>拓扑排序算法描述如下：</mark>

1. 初始化一个int[] inDegree，先遍历一遍有向图，保存每一个结点的入度。
2. 选取入度为0的结点开始 `<font style="color:rgb(44, 62, 80);">BFS</font>`，并将该节点加入队列。
3. 对于遍历过的每个结点，更新其子结点的入度（减1）
4. 重复步骤3，直到遍历完所有的结点。
5. 如果无法遍历完所有的结点，则意味着当前的图不是有向无环图。不存在拓扑排序。



**广度优先遍历拓扑排序：**

| ```python from collections import deque  def topological_sort(graph):     # 统计每个顶点的入度     in_degree = {v: 0 for v in graph}      # 计算每个顶点的入度     for v in graph:         for neighbor in graph[v]:             in_degree[neighbor] += 1      # 创建一个队列用于存储入度为0的顶点id     queue = deque([v for v in in_degree if in_degree[v] == 0])      # 存储拓扑排序的结果     result = []      while queue:         v = queue.popleft()         result.append(v)          # 将相邻顶点的入度减1，并将入度变为0的顶点加入队列         for neighbor in graph[v]:             in_degree[neighbor] -= 1             if in_degree[neighbor] == 0:                 queue.append(neighbor)      # 如果图中存在环路，则无法进行拓扑排序     if len(result) != len(graph):         raise ValueError("The graph contains a cycle.")      return result   # 邻接表存储有向图 graph = {     'A': ['B', 'C'],     'B': ['D'],     'C': ['D'],     'D': ['E'],     'E': [] } result = topological_sort(graph) print(result)    # ['A', 'C', 'B', 'D', 'E'] ```  |
| --- |




## 复杂度
+ 时间复杂度：`<font style="color:rgb(44, 62, 80);background-color:rgba(127, 127, 127, 0.12);">O(n + e)</font>`，其中n为图中的结点数目，e为图中的边的数目
+ 空间复杂度：`<font style="color:rgb(44, 62, 80);background-color:rgba(127, 127, 127, 0.12);">O(n)</font>`

<mark></mark>
