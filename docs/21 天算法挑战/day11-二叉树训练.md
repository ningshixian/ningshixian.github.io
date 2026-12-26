# day11-二叉树训练

<mark>我经常建议先刷二叉树的题目，因为很多经典算法，以及我们之后会讲的回溯算法、动态规划算法，其实都是树的问题，而树的问题有规律，永远逃不开树的递归遍历框架这几行代码：</mark>



```python
def traverse(root: Optional[TreeNode]) -> None:
    # Base case / 终止条件
    if root is None:
        return
        
    # 前序位置：第一次到达当前节点
    traverse(root.left)
    # 中序位置：左子树处理完，准备处理右子树
    traverse(root.right)
    # 后序位置：左右子树都处理完
```



有很多读者说觉得「递归」非常难以理解，说实话，递归解法应该是最简单，最容易理解的才对，行云流水地写递归代码是学好算法的基本功，而二叉树相关的题目就是最练习递归基本功，最练习框架思维的。



我先花一些篇幅说明二叉树算法的重要性。



## 一、二叉树的重要性


举个例子，比如说我们的经典算法「快速排序」和「归并排序」，对于这两个算法，你有什么理解？**如果你告诉我，<mark>快速排序就是个二叉树的前序遍历，归并排序就是个二叉树的后序遍历</mark>，那么我就知道你是个算法高手了**。



为什么快速排序和归并排序能和二叉树扯上关系？我们来简单分析一下他们的算法思想和代码框架：



快速排序的核心是：

1. 先通过 `partition` 找到分界点。
2. 再递归处理左边。
3. 再递归处理右边。



因此，主要操作发生在两个递归调用之前，类似前序遍历。

```python
def quick_sort(nums: list[int]) -> None:
    def sort(lo: int, hi: int) -> None:
        if lo >= hi:
            return

        # 前序位置：先划分数组
        p = partition(lo, hi)

        # 递归处理左右两部分
        sort(lo, p - 1)
        sort(p + 1, hi)

    def partition(lo: int, hi: int) -> int:
        pivot = nums[hi]
        i = lo

        for j in range(lo, hi):
            if nums[j] <= pivot:
                nums[i], nums[j] = nums[j], nums[i]
                i += 1

        nums[i], nums[hi] = nums[hi], nums[i]
        return i

    sort(0, len(nums) - 1)
```



先构造分界点，然后去左右子数组构造分界点，你看这不就是一个二叉树的前序遍历吗？

---

再说说归并排序的逻辑，归并排序的核心是：

1. 先把左半部分排好序。
2. 再把右半部分排好序。
3. 最后合并两个有序部分。



主要操作发生在两个递归调用之后，因此类似后序遍历。

```python
def merge_sort(nums: list[int]) -> None:
    temp = [0] * len(nums)

    def sort(lo: int, hi: int) -> None:
        if lo >= hi:
            return
        mid = lo + (hi - lo) // 2
        sort(lo, mid)
        sort(mid + 1, hi)

        # 后序位置：左右部分都排好序以后再合并
        merge(lo, mid, hi)

    def merge(lo: int, mid: int, hi: int) -> None:
        temp[lo:hi + 1] = nums[lo:hi + 1]

        i = lo
        j = mid + 1

        for k in range(lo, hi + 1):
            if i > mid:
                nums[k] = temp[j]
                j += 1
            elif j > hi:
                nums[k] = temp[i]
                i += 1
            elif temp[i] <= temp[j]:
                nums[k] = temp[i]
                i += 1
            else:
                nums[k] = temp[j]
                j += 1

    sort(0, len(nums) - 1)
```



先对左右子数组排序，然后合并（类似合并有序链表的逻辑），你看这是不是二叉树的后序遍历框架？另外，这不就是传说中的分治算法嘛，不过如此呀。



如果你一眼就识破这些排序算法的底细，还需要背这些算法代码吗？这不是手到擒来，从框架慢慢扩展就能写出算法了。



说了这么多，旨在说明，二叉树的算法思想的运用广泛，甚至可以说，只要涉及递归，都可以抽象成二叉树的问题。



## 二、写递归算法的秘诀


**<mark>写递归算法的关键是要明确函数的「定义」是什么，然后相信这个定义，利用这个定义推导最终结果，绝不要跳入递归的细节</mark>**<mark>。</mark>



怎么理解呢，我们用一个具体的例子来说，比如说让你计算一棵二叉树共有几个节点：

```python
#函数定义：返回以 root 为根的二叉树共有多少个节点。
def count_nodes(root: Optional[TreeNode]) -> int:
    if root is None:
        return 0

    #自己加上子树的节点数就是整棵树的节点数
    left_count = count_nodes(root.left)
    right_count = count_nodes(root.right)
    return 1 + left_count + right_count
```



这个问题非常简单，大家应该都会写这段代码，`root` 本身就是一个节点，加上左右子树的节点数就是以 `root` 为根的树的节点总数。



左右子树的节点数怎么算？其实就是计算根为 `root.left` 和 `root.right` 两棵树的节点数呗，按照定义，递归调用 `count` 函数即可算出来。



**写树相关的算法，简单说就是，<mark>明确递归函数能帮你解决什么问题，相信左右子树会返回正确答案，然后只负责利用左右子树的答案，计算当前节点的答案</mark>。**



> 写二叉树递归题时，主要思考三件事：
>
> 1. 函数的定义是什么
> 2. 当前节点应该做什么（如树的节点数 = 1 + 左子树节点数 + 右子树节点数）
> 3. 这件事什么时候做（前/中/后序）
>



---

我们接下来看几道算法题目实操一下。



## 三、算法实践


### 力扣 226：翻转二叉树


我们先从简单的题开始，看看力扣第 226 题「翻转二叉树」，输入一个二叉树根节点 `root`，让你把整棵树镜像翻转，比如输入的二叉树如下：



```python
4
/   \
2     7
/ \   / \
1   3 6   9
```



算法原地翻转二叉树，使得以 `root` 为根的树变成：



```python
4
/   \
7     2
/ \   / \
9   6 3   1
```



通过观察，**我们发现只要把二叉树上的每一个节点的左右子节点进行交换，最后的结果就是完全翻转之后的二叉树**。



**前序遍历写法**

```python
def invert_tree(root: Optional[TreeNode]) -> Optional[TreeNode]:
    if root is None:
        return None

    # 前序位置：先交换当前节点的左右子树
    root.left, root.right = root.right, root.left

    # 再递归翻转左右子树
    invert_tree(root.left)
    invert_tree(root.right)

    return root
```



后序遍历写法

```python
def invert_tree(root: Optional[TreeNode]) -> Optional[TreeNode]:
    if root is None:
        return None

    invert_tree(root.left)
    invert_tree(root.right)

    # 后序位置：左右子树都已经翻转
    root.left, root.right = root.right, root.left

    return root
```



思考：**为什么不能直接放在中序位置**

> 问题在于，交换后 `root.right` 已经变成了原来的左子树。
>



### 力扣 116：填充每个节点的右侧指针
这是力扣第 116 题，看下题目：



![](./img/c734d5b02134462b.png)



题目的意思就是把二叉树的每一层节点都用 `next` 指针连接起来：



![](./img/3eca68b8c26e3e18.png)



而且题目说了，输入是一棵「完美二叉树」，形象地说整棵二叉树是一个正三角形，除了最右侧的节点 `next` 指针会指向 `null`，其他节点的右侧一定有相邻的节点。



这道题怎么做呢？把每一层的节点穿起来，是不是只要把每个节点的左右子节点都穿起来就行了？



只连接同一个父节点的左右孩子：

```python
def connect(root: Optional[Node]) -> Optional[Node]:
    if root is None or root.left is None:
        return root

    root.left.next = root.right

    connect(root.left)
    connect(root.right)

    return root
```



这样其实有很大问题，再看看这张图：



![](./img/23a26db04bbd18c0.png)



节点 5 和节点 6 不属于同一个父节点，那么按照这段代码的逻辑，它俩就没办法被穿起来，这是不符合题意的。



回想刚才说的，**二叉树的问题难点在于，如何把题目的要求细化成每个节点需要做的事情**，但是如果只依赖一个节点的话，肯定是没办法连接「跨父节点」的两个相邻节点的。



那么，我们的做法就是增加函数参数，一个节点做不到，我们就给他安排两个节点`connect_two_nodes(node1, node2)` 把两个相邻节点连接起来，并递归连接它们下面的相邻节点。

```python
def connect(root: Optional[Node]) -> Optional[Node]:
    if root is None:
        return None

    connect_two_nodes(root.left, root.right)
    return root


def connect_two_nodes(
    node1: Optional[Node],
    node2: Optional[Node]
) -> None:
    if node1 is None or node2 is None:
        return

    # 前序位置：连接当前两个相邻节点
    node1.next = node2

    # 连接node1内部的两个孩子
    connect_two_nodes(node1.left, node1.right)

    # 连接node2内部的两个孩子
    connect_two_nodes(node2.left, node2.right)

    # 连接跨父节点的两个孩子
    connect_two_nodes(node1.right, node2.left)
```



这样，`connect_two_nodes` 函数不断递归，可以无死角覆盖整棵二叉树，将所有相邻节点都连接起来，也就避免了我们之前出现的问题，这道题就解决了。



### 力扣 114：将二叉树展开为链表
这是力扣第 114 题，看下题目：



![](./img/c3aafca675818c75.png)



我们尝试给出这个函数的定义：

> `flatten(root)` 将以 `root` 为根的二叉树原地展开为链表。
>



我们再梳理一下，如何按题目要求把一棵树拉平成一条链表？很简单，以下流程：

1、将 `root` 的左子树和右子树拉平。

2、将 `root` 的右子树接到左子树下方，然后将整个左子树作为右子树。



![](./img/33e4004106833386.png)



**后续遍历写法：**

```python
def flatten(root: Optional[TreeNode]) -> None:
    if root is None:
        return

    # 先把左右子树分别展开
    flatten(root.left)
    flatten(root.right)

    # 后序位置：此时左右子树已经分别变成链表
    left = root.left
    right = root.right

    # 将左链表移动到右边
    root.left = None
    root.right = left

    # 找到当前右链表末尾
    p = root
    while p.right is not None:
        p = p.right

    # 将原来的右链表接到末尾
    p.right = right
```



你看，这就是递归的魅力，你说 `flatten` 函数是怎么把左右子树拉平的？说不清楚，但是只要知道 `flatten` 的定义如此，相信这个定义，让 `root` 做它该做的事情，然后 `flatten` 函数就会按照定义工作。另外注意递归框架是后序遍历，因为我们要先拉平左右子树才能进行后续操作。



## 四、总结


**<mark>二叉树递归可以概括成：明确函数的「定义」是什么，然后相信这个定义，利用这个定义推导最终结果，绝不要跳入递归的细节</mark>**<mark>。</mark>



:::info
**写二叉树的算法题，都是基于递归框架的，简单总结就是：**

1. 函数定义
2. base case 是什么？或者说终止条件是什么？
3. 搞清楚 `root` 节点要做什么
4. 根据要求选择使用前/中/后序的递归框架

:::



二叉树题目的难点在于如何通过题目的要求思考出每一个节点需要做什么，这个只能通过多刷题进行练习了。



## 作业


+ [226.翻转二叉树（简单）](https://leetcode-cn.com/problems/invert-binary-tree)
+ [114.二叉树展开为链表（中等）](https://leetcode-cn.com/problems/flatten-binary-tree-to-linked-list)
+ [116.填充每个节点的下一个右侧节点指针（中等）](https://leetcode-cn.com/problems/populating-next-right-pointers-in-each-node)


