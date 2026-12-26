# 图论-最小生成树（Kruskal和Prim）

> [https://zhuanlan.zhihu.com/p/136387766](https://zhuanlan.zhihu.com/p/136387766)
>

## 什么是最小生成树？
+ **生成树**🌳**的定义**

一个连通图的生成树是一个极小的连通子图，它包含图中全部的n个顶点，但只有构成一棵树的n-1条边。

![](../img/e86fcfedc221f66a.png)

+ **最小生成树**

在给定一张无向图，如果在它的子图中，任意两个顶点都是互相连通，并且是一个树结构，那么这棵树叫做生成树。当连接顶点之间的图有权重时，<mark>权重之和最小的树结构为最小生成树！</mark>

> ⚠️最小生成树是和带权图联系在一起的；如果仅仅只是非带权的图，只存在生成树。
>

![](../img/c6f8328eb38133bf.png)



在实际中，这种算法的应用非常广泛，比如我们需要在n个城市铺设电缆，则需要n-1条通信线路，那么我们如何铺设可以使得电缆最短呢？最小生成树就是为了解决这个问题而诞生的。

另外，还可以间接应用于纠错的LDPC码、Renyi 熵图像配准、学习用于实时脸部验证的显著特征、减少蛋白质氨基酸序列测序中的数据存储，在湍流（turbulent）中模拟粒子交互的局部性，以及用于以太网桥接的自动配置，以避免在网络中形成环路。除此之外，最小生成树在聚类算法中也是应用广泛。



## 两种求最小生成树算法
最小生成树算法主要有 <mark>Prim 算法</mark>（普里姆算法）和 <mark>Kruskal 算法</mark>（克鲁斯卡尔算法）两种，这两种算法虽然都运用了贪心思想。Kruskal 算法从边的角度出发，使用贪心的方式选择出图中的最小生成树，而 Prim 算法从顶点的角度出发，逐步找各个顶点上最小权值的边来构建最小生成树的。

> 贪婪算法：将所有边按照权重从小到大排序，从权重最小的边开始遍历，如果这条边和最小生成树中的其它边不会形成环，则这条边是最小生成树的一部分，将它加入最小生成树集合；否则，这条边不是最小生成树的一部分，不要把它加入最小生成树集合。
>

### <mark>Kruskal 算法 </mark><mark>☑️</mark>
Kruskal 算法将图中的**边按权重排序**，然后从最小权重边开始逐步添加到生成树中。在添加边的过程中，需要确保不形成环路，即新添加的边与已有的边不构成环。

![](../img/67fab06466585d7b.png)

Kruskal 算法使用`<font style="color:rgb(76, 73, 72);">并查集</font>`数据结构来判断边的两个顶点是否处于同一个连通分量，从而避免形成环路。

```python
def kruskal(graph):
    n = len(graph)
    disjoint_set = UnionFind(n)	# 并查集
    min_span_tree = []

    # 将图中的边按权重排序
    edges = [(weight, u, v) for u in range(n) for v, weight in graph[u]]
    edges.sort()

    for weight, u, v in edges:
        if disjoint_set.find(u) != disjoint_set.find(v):
            disjoint_set.union(u, v)
            min_span_tree.append(weight)
```

### <mark>Prim 算法</mark>
Prim 算法是从一个起点的切分（一组横切边）开始执行类似 BFS 算法的逻辑，借助切分定理和优先级队列动态排序的特性，从这个起点「生长」出一棵最小生成树。**它以贪心的方式选择边，每次选择与当前生成树连接的最小权重边所连接的顶点，并将该边加入生成树。**

![](../img/5da3f759854a86f4.png)

Prim 算法可以使用`<font style="color:rgb(76, 73, 72);">优先队列</font>`来选择最小权重边，保证了边的选择是按照权重递增的顺序进行的。Prim 算法不需要事先对所有边排序，而是利用优先级队列动态实现排序的效果，Prim 算法类似于 Kruskal 的动态过程。每次切分都能找到最小生成树的一条边，然后又可以进行新一轮切分，直到找到最小生成树的所有边为止。

| ```python import heapq  def prim(graph):     # graph = [[(weight, v), ()], [], ...]     n = len(graph)     visited = [False] * n     min_heap = [(0,0,-1)]  # 权值、当前节点、父节点     min_span_tree = []	# 最小生成树      while min_heap:         weight, node, parent = heapq.heappop(min_heap)         if visited[node]:             continue         visited[node] = True          # 起始节点没有父节点，不加入最小生成树         if parent != -1:             # min_span_tree.append((weight, node))             min_span_tree.append((parent, node, weight))          for edge_weight, neighbor in graph[node]:             if not visited[neighbor]:                 heapq.heappush(min_heap, (edge_weight, neighbor, node))      return min_span_tree ```  |
| --- |


复杂度分析：假设一幅图的节点个数为V，边的条数为E，首先需要O(E)的空间装所有边，而且 Union-Find 算法也需要O(V)的空间，所以 Kruskal 算法总的空间复杂度就是O(V + E)。时间复杂度主要耗费在排序，需要O(ElogE)的时间，Union-Find 算法所有操作的复杂度都是O(1)，套一个 for 循环也不过是O(E)，所以总的时间复杂度为O(ElogE)。




