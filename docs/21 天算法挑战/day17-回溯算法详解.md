# day17-回溯算法详解

其实**回溯算法其实就是我们常说的 DFS 算法**，本质上就是一种暴力穷举算法。很多经典的数学问题都可以用回溯算法解决，比如 <u>排列、组合、子集、棋盘搜索、路径搜索、数独 & 八皇后</u>等约束搜索。



这些问题本质上都是：

> 枚举所有可能的选择路径，并从中找到符合条件的答案。
>



<mark>回溯可以理解为：</mark>**<mark>用 DFS 遍历“决策树”，枚举选择，并在返回上一层时撤销选择的算法。</mark>**

但要注意：**回溯通常使用 DFS，不代表所有 DFS 都是回溯。**



```python
def dfs(node):
    visited.add(node)

    for next_node in node.neighbors:
        if next_node not in visited:
            dfs(next_node)
```

```python
def backtrack():
    for choice in choices:
        做选择
        backtrack()
        撤销选择
```



## 通用解题框架


废话不多说，直接上回溯算法框架。

**解决一个回溯问题，实际上就是一个决策树的遍历过程**。最重要的 3 步：

> 做选择
>
> 递归
>
> 撤销选择
>



**回溯算法框架：**

```python
result = []
path = []	# 路径：存储已经做出的选择

def backtrack(路径, 选择列表):
    if 满足结束条件:
        result.append(路径[:])
        return

    for choice in 当前可选的选择列表:
        if choice 不合法:
            continue

        # 1. 做选择（收集答案）
        路径.append(choice)

        # 2. 进入下一层
        backtrack(路径, 新的选择列表)

        # 3. 撤销选择
        路径.pop()
```



**<mark>其核心就是 for 循环里面的</mark><mark>递归</mark><mark>，在递归调用之前「做选择」，在递归调用之后「撤销选择」</mark>**，特别简单。

什么叫做选择和撤销选择呢，这个框架的底层原理是什么呢？下面我们就通过「全排列」这个问题来解开之前的疑惑，详细探究一下其中的奥妙！



## 经典题目


### 全排列问题
[46.全排列（中等）](https://leetcode-cn.com/problems/permutations)



我们在高中的时候就做过排列组合的数学题，我们也知道 `n` 个不重复的数，全排列共有 `n!` 个。

> PS：**为了简单清晰起见，我们这次讨论的全排列问题不包含重复的数字**。
>



那么我们当时是怎么穷举全排列的呢？比方说给三个数 `[1,2,3]`，你肯定不会无规律地乱穷举，一般是这样：



先固定第一位为 1，然后第二位可以是 2，那么第三位只能是 3；然后可以把第二位变成 3，第三位就只能是 2 了；然后就只能变化第一位，变成 2，然后再穷举后两位……



其实这就是**回溯**算法，我们高中无师自通就会用，或者有的同学直接画出如下这棵回溯树：



![](./img/4884a5c5e6f37ec9.png)



只要从根遍历这棵树，记录路径上的数字，其实就是所有的全排列。**我们不妨把这棵树称为回溯算法的「决策树」**。



**为啥说这是决策树呢，因为你在每个节点上其实都在做决策**。比如说你站在下图的红色节点上：



![](./img/7278c4cbc8f89d58.png)



你现在就在做决策，可以选择 1 那条树枝，也可以选择 3 那条树枝。为啥只能在 1 和 3 之中选择呢？因为 2 这个树枝在你身后，这个选择你之前做过了，而全排列是不允许重复使用数字的。



**现在可以解答开头的几个名词：**`path=[2]` **就是「路径」，记录你已经做过的选择；**`[1,3]` **就是「选择列表」，表示你当前可以做出的选择；「结束条件」就是遍历到树的底层，在这里就是选择列表为空的时候**。



如果明白了这几个名词，**可以把「路径」和「选择」列表作为决策树上每个节点的属性**，比如下图列出了几个节点的属性：



![](./img/b2d7ea2d7e2d5e9e.png)



**我们定义的** `backtrack()` **函数其实就像一个指针，在这棵树上游走，同时要正确维护每个节点的属性，每当走到树的底层，其「路径」就是一个全排列**。



再进一步，如何遍历一棵树？这个应该不难吧。回忆一下之前「学习数据结构的框架思维」写过，各种搜索问题其实都是树的遍历问题，而多叉树的遍历框架就是这样：



```plain
void traverse(TreeNode root) {
    for (TreeNode child : root.childern)
        // 前序遍历需要的操作
        traverse(child);
        // 后序遍历需要的操作
}
```



而所谓的前序遍历和后序遍历，他们只是两个很有用的时间点，我给你画张图你就明白了：



![](./img/c8e14a6454b942fd.png)



**前序遍历的代码在进入某一个节点之前的那个时间点执行，后序遍历代码在离开某个节点之后的那个时间点执行**。



回想我们刚才说的，「路径」和「选择」是每个节点的属性，函数在树上游走要正确维护节点的属性，那么就要在这两个特殊时间点搞点动作：



![](./img/d1dcafa0651a2daf.png)



现在，你是否理解了回溯算法的这段核心框架？



```python
for 选择 in 选择列表:
    # 做选择
    将该选择从选择列表移除
    路径.add(选择)

    backtrack(路径, 选择列表)

    # 撤销选择
    路径.remove(选择)
    将该选择再加入选择列表
```



**我们只要在递归之前做出选择，在递归之后撤销刚才的选择**，就能正确得到每个节点的选择列表和路径。



下面，直接看全排列代码：



```python
class Solution:
    def permute(self, nums: List[int]) -> List[List[int]]:

        # 路径：记录在 track 中（做过的选择）
        # 选择列表：nums 中不存在于 track 的那些元素
        # 结束条件：没有可选项了
        def dfs(trace, choices):
            if not choices:
                paths.append(trace.copy())
                return

            for i in range(len(choices)):
                # 做选择
                trace.append(choices[i])
                # 递归
                dfs(trace, choices[:i]+choices[i+1:])
                # 撤销选择
                trace.pop()

        paths = []
        dfs([], nums)
        return paths
```



我们这里稍微做了些变通，没有显式记录「选择列表」，而是通过 `nums` 和 `track` 推导出当前的选择列表：



![](./img/f8e1003fe118aaf6.png)



至此，我们就通过全排列问题详解了回溯算法的底层原理。当然，这个算法解决全排列不是很高效，因为穷举整棵决策树是无法避免的。**<mark>这也是回溯算法的一个特点，不像动态规划存在重叠子问题可以优化，回溯算法就是纯暴力穷举，复杂度一般都很高</mark>**<mark>。</mark>



明白了全排列问题，就可以直接套回溯算法框架了，下面简单看看 N 皇后问题。



### 组合问题
[17. 电话号码的字母组合](https://leetcode.cn/problems/letter-combinations-of-a-phone-number/)



整体解题思路同排列问题，主要区别在递归时传入的选择列表：

+ **排列**：`choices[:i] + choices[i+1:]`，除当前元素外，前后元素都还能选，顺序不同算不同结果。
+ **组合**：特点是`choices[i+1:]`，**组合是不考虑顺序的**，**之后只能选当前元素后面的元素**，避免出现 `[1,2]` 和 `[2,1]` 这种重复组合。

```python
class Solution:
    def combine(self, digits) -> List[List[int]]:

        def dfs(trace, choices):
            if len(trace) == len(digits):
                paths.append(trace.copy())
                return

            for i in range(len(choices)):
                # 做选择
                trace.append(choices[i])
                # 只能继续选择当前元素后面的数字，避免重复组合
                dfs(trace, choices[i + 1:])
                # 撤销选择
                trace.pop()

        paths = []
        dfs([], digits)
        return paths
```



### 网格搜索模板
例如岛屿、单词搜索、迷宫路径。



一句话思路：**从网格中的某个位置出发，依次向四个方向选择可访问的相邻格子，递归后恢复现场，从而搜索所有可能路径。**

```python
def dfs(x, y):
    if 越界 or 当前格子不合法:
        return

    # 做选择：标记已经访问
    visited[x][y] = True

    for dx, dy in directions:
        dfs(x + dx, y + dy)

    # 如果其他路径还需要使用该格子，就撤销
    visited[x][y] = False
```

注意：

+  岛屿数量中，访问后不需要恢复，因为一个格子只需要永久访问一次。 
+  单词搜索中，需要恢复，因为其他搜索路径还可能使用该格子。 

所以岛屿问题虽然是 DFS，但通常不强调为回溯。



### N 皇后问题
> [51.N皇后（困难）](https://leetcode-cn.com/problems/n-queens)
>



这个问题很经典了，简单解释一下：给你一个 N×N 的棋盘，让你放置 N 个皇后，使得它们不能互相攻击。



PS：皇后可以攻击同一行、同一列、左上左下右上右下四个方向的任意单位。



这个问题本质上跟全排列问题差不多，决策树的每一层表示棋盘上的每一行；每个节点可以做出的选择是，在该行的任意一列放置一个皇后。



直接套用框架:



```plain
vector‹vector‹string›› res;

/* 输入棋盘边长 n，返回所有合法的放置 */
vector‹vector‹string›› solveNQueens(int n) {
    // '.' 表示空，'Q' 表示皇后，初始化空棋盘。
    vector‹string› board(n, string(n, '.'));
    backtrack(board, 0);
    return res;
}

// 路径：board 中小于 row 的那些行都已经成功放置了皇后
// 选择列表：第 row 行的所有列都是放置皇后的选择
// 结束条件：row 超过 board 的最后一行
void backtrack(vector‹string›& board, int row) {
    // 触发结束条件
    if (row == board.size()) {
        res.push_back(board);
        return;
    }
    
    int n = board[row].size();
    for (int col = 0; col ‹ n; col++) {
        // 排除不合法选择
        if (!isValid(board, row, col)) 
            continue;
        // 做选择
        board[row][col] = 'Q';
        // 进入下一行决策
        backtrack(board, row + 1);
        // 撤销选择
        board[row][col] = '.';
    }
}
```



这部分主要代码，其实跟全排列问题差不多，`isValid` 函数的实现也很简单：



```plain
/* 是否可以在 board[row][col] 放置皇后？ */
bool isValid(vector‹string›& board, int row, int col) {
    int n = board.size();
    // 检查列是否有皇后互相冲突
    for (int i = 0; i ‹ n; i++) {
        if (board[i][col] == 'Q')
            return false;
    }
    // 检查右上方是否有皇后互相冲突
    for (int i = row - 1, j = col + 1; 
            i ›= 0 && j ‹ n; i--, j++) {
        if (board[i][j] == 'Q')
            return false;
    }
    // 检查左上方是否有皇后互相冲突
    for (int i = row - 1, j = col - 1;
            i ›= 0 && j ›= 0; i--, j--) {
        if (board[i][j] == 'Q')
            return false;
    }
    return true;
}
```



函数 `backtrack` 依然像个在决策树上游走的指针，通过 `row` 和 `col` 就可以表示函数遍历到的位置，通过 `isValid` 函数可以将不符合条件的情况剪枝：



![](./img/d4300c216c5464f6.png)



如果直接给你这么一大段解法代码，可能是懵逼的。但是现在明白了回溯算法的框架套路，还有啥难理解的呢？无非是改改做选择的方式，排除不合法选择的方式而已，只要框架存于心，你面对的只剩下小问题了。



当 `N = 8` 时，就是八皇后问题，数学大佬高斯穷尽一生都没有数清楚八皇后问题到底有几种可能的放置方法，但是我们的算法只需要一秒就可以算出来所有可能的结果。



不过真的不怪高斯。这个问题的复杂度确实非常高，看看我们的决策树，虽然有 `isValid` 函数剪枝，但是最坏时间复杂度仍然是 O(N^(N+1))，而且无法优化。如果 `N = 10` 的时候，计算就已经很耗时了。



**有的时候，我们并不想得到所有合法的答案，只想要一个答案，怎么办呢**？比如解数独的算法，找所有解法复杂度太高，只要找到一种解法就可以。



其实特别简单，只要稍微修改一下回溯算法的代码即可：



```plain
// 函数找到一个答案后就返回 true
bool backtrack(vector‹string›& board, int row) {
    // 触发结束条件
    if (row == board.size()) {
        res.push_back(board);
        return true;
    }
    ...
    for (int col = 0; col ‹ n; col++) {
        ...
        board[row][col] = 'Q';

        if (backtrack(board, row + 1))
            return true;
        
        board[row][col] = '.';
    }

    return false;
}
```



这样修改后，只要找到一个答案，for 循环的后续递归穷举都会被阻断。也许你可以在 N 皇后问题的代码框架上，稍加修改，写一个解数独的算法？



### 校园自行车分配 II
> [1066. 校园自行车分配 II（中等）](https://leetcode-cn.com/problems/campus-bikes-ii)
>

> 在由 2D 网格表示的校园里有 n 位工人（worker）和 m 辆自行车（bike），n &lt;= m。所有工人和自行车的位置都用网格上的 2D 坐标表示。
>
> 
>
> 我们为每一位工人分配一辆专属自行车，使每个工人与其分配到的自行车之间的曼哈顿距离最小化。
>
> 
>
> p1 和 p2 之间的曼哈顿距离为 Manhattan(p1, p2) = |p1.x - p2.x| + |p1.y - p2.y|。
>
> 
>
> 返回每个工人与分配到的自行车之间的曼哈顿距离的最小可能总和。
>



示例 1：



```plain
输入：workers = [[0,0],[2,1]], bikes = [[1,2],[3,3]]
输出：6
解释：
自行车 0 分配给工人 0，自行车 1 分配给工人 1 。分配得到的曼哈顿距离都是 3, 所以输出为 6 。
```



代码



```python
class Solution(object):
    """思路：暴力解就是回溯， 所有取法都试一次，时间复杂度是O(N!)
    
    先用二维矩阵记录每个工人到每辆车的距离，dist[i][j] = distance就表示工人 i 和车 j 的距离为distance。
    然后问题就转化为：在二维矩阵里每一行取一个数digit，当前行取完 digit 之后别的行不能在 digit 在的这一列再取，
    求所有行都取一个数后，所有这些取出来数的最小和。

    """
    def assignBikes(self, workers, bikes):
        
        def man(x, y):
            return abs(x[0] - y[0]) + abs(x[1] - y[1])

        dist = [ [man(w, b) for b in bikes] for w in workers]
        dp = [0 for _ in bikes]

        def find(w_id, dp):
            if w_id>=len(workers):
                return 0
            min_dist = 100000
            for b_id in range(len(bikes)):
                if dp[b_id]==0:
                    dp[b_id]=1
                    min_dist = min(min_dist, dist[w_id][b_id] + find(w_id+1, dp))
                    dp[b_id]=0
            
            record[str([w_id, dp])] = min_dist
            return min_dist
        
        return find(0, dp)


record = {}
# workers = [[0,0],[2,1]]
# bikes = [[1,2],[3,3]]
workers = [[0,0],[1,1],[2,0]]
bikes = [[1,0],[2,2],[2,1],[3,4]]
s = Solution()
print(s.assignBikes(workers, bikes))
print(record)
```



## 总结


回溯算法就是穷举一棵决策树/多叉树的过程，只要在递归之前「做选择」，在递归之后「撤销选择」就行了。



算法框架如下：

```python
def backtrack(路径, 选择列表):
    if 满足结束条件:
        ...
        return
    for 选择 in 选择列表:
        做选择
        backtrack(...)
        撤销选择
```



写 `backtrack()` 函数时，需要维护走过的「路径」和当前可以做的「选择列表」，当触发「结束条件」时，将「路径」记入结果集。



其实想想看，回溯算法和动态规划是不是有点像呢？我们在动态规划系列文章中多次强调，动态规划的三个需要明确的点就是「状态」「选择」和「base case」，是不是就对应着走过的「路径」，当前的「选择列表」和「结束条件」？



某种程度上说，动态规划的暴力求解阶段就是回溯算法。<u>只是有的问题具有重叠子问题性质，可以用 dp table 或者备忘录优化，将递归树大幅剪枝，这就变成了动态规划。</u>而今天的两个问题，都没有重叠子问题，也就是回溯算法问题了，复杂度非常高是不可避免的。



本文就讲到这里，相信你已经掌握了回溯算法的核心逻辑。


