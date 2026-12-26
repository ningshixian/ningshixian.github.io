# DP-不同路径

## [62.不同路径](https://leetcode.cn/problems/unique-paths/)
一个机器人位于一个 m x n_ _网格的左上角 （起始点在下图中标记为 “Start” ）。

机器人每次只能向下或者向右移动一步。机器人试图达到网格的右下角（在下图中标记为 “Finish” ）。

问总共有多少条不同的路径？



### python 代码
```python
class Solution:
    def uniquePaths(self, m: int, n: int) -> int:

        # 状态转移：dp[i][j]=dp[i-1][j]+dp[i][j-1]

        prev = [0] * n
        cur = [0] * n
        prev[0] = cur[0] = 1
        for i in range(m):
            for j in range(1, n):
                cur[j] = cur[j-1] + prev[j]
            prev = cur
        return cur[-1]


        # dp = [ [0]*n for _ in range(m) ]
        # for i in range(m):
        #     dp[i][0] = 1
        # for j in range(n):
        #     dp[0][j] = 1
        
        # for i in range(1, m):
        #     for j in range(1, n):
        #         dp[i][j] = dp[i-1][j] + dp[i][j-1]
        
        # return dp[-1][-1]
```



## [63.不同路径 II](https://leetcode.cn/problems/unique-paths-ii/)
一个机器人位于一个 m x n 网格的左上角 （起始点在下图中标记为 “Start” ）。

机器人每次只能向下或者向右移动一步。机器人试图达到网格的右下角（在下图中标记为 “Finish”）。

现在考虑网格中有障碍物。那么从左上角到右下角将会有多少条不同的路径？

网格中的障碍物和空位置分别用 1 和 0 来表示。

![](../img/9249bba13ba8761a.png)

### 解题思路
<mark>动态规划问题层层优化的通用步骤：</mark>

<mark>1、根据</mark><mark> </mark>[动态规划核心套路](https://labuladong.github.io/article/fname.html?fname=%E5%8A%A8%E6%80%81%E8%A7%84%E5%88%92%E8%AF%A6%E8%A7%A3%E8%BF%9B%E9%98%B6)<mark>，思考如何分解问题（状态转移方程），明确函数定义，写出暴力递归解；然后用</mark><mark> </mark><mark>memo</mark><mark> </mark><mark>备忘录消除重叠子问题，并根据</mark><mark> </mark>[这篇文章](https://labuladong.github.io/article/fname.html?fname=%E5%A4%87%E5%BF%98%E5%BD%95%E7%AD%89%E5%9F%BA%E7%A1%80)<mark> </mark><mark>确定 base case 的初始值。</mark>

<mark>2、（可选）根据</mark><mark> </mark>[动态规划核心套路](https://labuladong.github.io/article/fname.html?fname=%E5%8A%A8%E6%80%81%E8%A7%84%E5%88%92%E8%AF%A6%E8%A7%A3%E8%BF%9B%E9%98%B6)<mark> </mark><mark>将自顶向下的递归解法改为自底向上的迭代解法，根据</mark><mark> </mark>[这篇文章](https://labuladong.github.io/article/fname.html?fname=%E6%9C%80%E4%BC%98%E5%AD%90%E7%BB%93%E6%9E%84)<mark> </mark><mark>确定</mark><mark> </mark><mark>dp</mark><mark> </mark><mark>数组的迭代方向。</mark>

<mark>3、（可选）根据</mark><mark> </mark>[这篇文章](https://labuladong.github.io/article/fname.html?fname=%E7%8A%B6%E6%80%81%E5%8E%8B%E7%BC%A9%E6%8A%80%E5%B7%A7)<mark> </mark><mark>尝试对多维</mark><mark> </mark><mark>dp</mark><mark> </mark><mark>数组进行降维打击，优化空间复杂度。</mark>

<mark></mark>

<mark>这道题分解问题规模的关键是：</mark>

<mark>到达</mark><mark> </mark><mark>(i, j)</mark><mark> </mark><mark>的路径条数等于到达</mark><mark> </mark><mark>(i-1, j)</mark><mark> </mark><mark>和到达</mark><mark> </mark><mark>(i, j-1)</mark><mark> </mark><mark>的路径条数之和。</mark>

<mark>那么</mark><mark> </mark><mark>dp</mark><mark> </mark><mark>函数的定义就是：</mark>

<mark>从</mark><mark> </mark>grid[0][0]<mark> </mark><mark>出发到达</mark><mark> </mark>grid[i][j]<mark> </mark><mark>的路径条数为</mark><mark> </mark><mark>dp(grid, i, j)</mark><mark>。</mark>

<mark>然后走流程，一步步优化，我把所有步骤都写在解法代码中了。</mark>

<mark></mark>

### Python 代码
```python
class Solution:
    def uniquePathsWithObstacles(self, obstacleGrid: List[List[int]]) -> int:

        m = len(obstacleGrid)
        n = len(obstacleGrid[0])

        if obstacleGrid[0][0] == 1: return 0

        dp = [ [0]*n for _ in range(m) ]
        dp[0][0] = 1
        for i in range(1, m):
            if obstacleGrid[i][0] == 0:
                dp[i][0] = dp[i-1][0]
        for i in range(1, n):
            if obstacleGrid[0][i] == 0:
                dp[0][i] = dp[0][i-1]
        # print(dp)
        for i in range(1, m):
            for j in range(1, n):
                if obstacleGrid[i][j] == 0:
                    dp[i][j] = dp[i-1][j] + dp[i][j-1]
        # print(dp)
        return dp[-1][-1]
```
