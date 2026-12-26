# 树形DP-二叉树中的最大路径和

> [https://mp.weixin.qq.com/s?__biz=MzI1Njk4NDcxNQ==&mid=2247484043&idx=1&sn=88660603963db78bac0675295b643457&chksm=ea1f116fdd6898792cd3bfd9720e03c64fd4ac072ef954a774dbe7e2dddfc88ad092652e374d&scene=21#wechat_redirect](https://mp.weixin.qq.com/s?__biz=MzI1Njk4NDcxNQ==&mid=2247484043&idx=1&sn=88660603963db78bac0675295b643457&chksm=ea1f116fdd6898792cd3bfd9720e03c64fd4ac072ef954a774dbe7e2dddfc88ad092652e374d&scene=21#wechat_redirect)
>

## [124.二叉树中的最大路径和](https://leetcode.cn/problems/binary-tree-maximum-path-sum/)
二叉树中的** 路径** 被定义为一条节点序列，序列中每对相邻节点之间都存在一条边。同一个节点在一条路径序列中 **至多出现一次** 。该路径** 至少包含一个 **节点，且不一定经过根节点。

**路径和** 是路径中各节点值的总和。

给你一个二叉树的根节点 root ，返回其 **最大路径和** 。



**示例 1：**

![](../img/c75048ae5da7a47d.png)

输入：root = [1,2,3] 

输出：6 

解释：最优路径是 2 -> 1 -> 3 ，路径和为 2 + 1 + 3 = 6  


### 解题思路1
这是一道**树形 dp** 入门题，也就是树上的动态规划。

首先要理解它这个输入什么意思，虽然写代码的时候不用你管，已经给你处理成结构体了。输入是一个数组，其实是二叉树的层次遍历，也就是从第一层（根结点）开始，往下一层一层遍历结点，同一层从左往右遍历。

这题要求的是一条路径，路径上的数字之和要最大。我们采用递归来做这题，**假设dfs(r)表示以 r 为根结点的子树中最长路径的和，而左右子结点用 l 和 r 来表示**。

那么有人可能会说，这不是很简单了嘛。一共就下面几种情况：

1. 只取根结点：r->val
2. 只取左子树：dfs(l)
3. 只取右子树：dfs(r)
4. 取根结点和左子树：r->val + dfs(l)
5. 取根结点和右子树：r->val + dfs(r)
6. 取根结点和左子树和右子树：r->val + dfs(l) + dfs(r)

最后的答案就是dfs(root)。

然而这样对吗？其实是错的，刚开始我也犯了这样的错误（好久没做树形 dp 了，见笑了）。为什么是错的呢？试想这么一种情况，万一左子树的最优解是不经过左子结点的话，怎么与根结点连接起来呢？这种情况下你的计算就有问题了，所以我们必须加强一下之前的假设。

这次我们假设dfs(r)表示以 r 为根结点的子树中**经过根结点 r** 的最长路径的和。现在继续分成上面的几种情况讨论，然而最后的dfs(root)意思变了，指的是必须经过根结点 root 的最优路径之和。那怎么办呢？很好办，只需要用一个全局变量，每次递归的时候都更新一下最大值就行了，因为总有一个结点是最优路径所在子树的根结点。

分析到这里，貌似都对了，但是还有问题吗？注意看上面的第2、3、6三种情况，如果最优情况是这三种，然后用它们更新dfs(r)，会出现什么情况？情况2、3会导致回溯之后，在根结点 r 处断开了，也就是不经过 r 了，那再高层也就没法求解了。而情况6会导致路径出现左右分叉，这也是不允许的。所以递归的最后更新时，只能用其他三种情况更新。



### python 代码
```python
class Solution:

    res = -sys.maxsize

    def dfs(self, root: TreeNode) -> int:
        if root == None:
            return 0
        l_max_sum = self.dfs(root.left)
        r_max_sum = self.dfs(root.right)
        sum = root.val
        sum = max(sum, sum + l_max_sum)
        sum = max(sum, sum + r_max_sum)
        self.res = max(self.res, sum)
        return max(0, l_max_sum, r_max_sum) + root.val

    def maxPathSum(self, root: Optional[TreeNode]) -> int:
        self.dfs(root)
        return self.res
```



### 解题思路2
> [https://leetcode.cn/problems/binary-tree-maximum-path-sum/solutions/2281668/shi-yong-di-gui-de-fang-shi-jie-jue-zui-xfi3m/](https://leetcode.cn/problems/binary-tree-maximum-path-sum/solutions/2281668/shi-yong-di-gui-de-fang-shi-jie-jue-zui-xfi3m/)
>

这道题说难也不难，但说容易也真不是那么容易能想到的（写得比较多，但都是心得，耐心看完就更上一层楼了）。 首先就是递归的方式，很多人都对递归一头雾水，一看就会，一写就废。不用担心，这是正常现象。 下面，我们详细解释一下这道题，顺便疏通一下递归的基本思路。



我们不要先去考虑整个递归的代码怎么去写，而是要明确一个递归的主体，就是这个递归的主体要怎么构造，然后再去想边界条件，返回值等等。



1、那么，首先我们可以假设走到了某个节点，现在要面临的问题是路径的最大值问题，显然对于这种问题，每遍历到一个节点，我们都要求出包含该节点在内的此时的最大路径，并且在之后的遍历中更新这个最大值。<mark>对于该节点来说，它的最大路径currpath就等于左右子树的最大路径加上本身的值，也就是currpath = left+right+node,val</mark>，但是有一个前提，我们要求的是最大路径，所以若是left或者right小于等于0了，那么我们就没有必要把这些值加上了，因为加上一个负数，会使得最大路径变小。这里的最大路径中的最其实就是一个限定条件，也就是我们常说的贪心算法，只取最大，最好，其余的直接丢弃。



2、好了，1中的主体我们已经明确了，但是还存在一个问题，那就是left和right具体应该怎么求，也就是left和right的递归形式。显然我们要把node.left和node.right再次传输到递归函数中，重复上述的操作。但如果到达了叶子节点，是不是需要往上一层返回了呢？那么返回值又是多少呢？ <mark>我们要明确left和right的基本含义，它们表示的是最大贡献，那么一个节点的最大贡献就等于node.val+max(left,right)</mark>，这个节点本身选上，然后从它的左右子树中选择最大的那个加上。 对于叶子节点也是这样，但是叶子节点的左右子树都为空，所以加上0，哎，注意看，此时是不是边界条件也出来了，但节点为空时，返回0 。 好了，至此循环的主体，返回值，边界条件都定义好了，那么整个递归的代码是不是就水到渠成了。这样一看递归也没什么了不起的！！！



ps:除了向下思考，其实也可以向上思考，比如还是遍历到了某个节点，那么这个节点向上一层走，是不是要有一个返回值呢，那么返回值是什么呢？是不是和自己原来需要的right(or left)相同，只不过现在轮到自己了，自己原来需要最大贡献，那么此时返回时就返回最大贡献，自己的最大贡献不就是node.val+max(left,right)。就像是老板一层一层的压榨员工一样。



### python 代码
```python
class Solution:
    def maxPathSum(self, root: Optional[TreeNode]) -> int:
        self.ans = -inf
        
        def dfs(node):
            if not node:
                return 0  # 没有节点，和为 0
            l = dfs(node.left)  # 左子树最大链和
            r = dfs(node.right)  # 右子树最大链和
            self.ans = max(self.ans, l+r+node.val)  # 两条链拼成路径
            return max(max(l, r)+node.val, 0)  # 当前子树最大链和
        
        dfs(root)
        return self.ans
```
