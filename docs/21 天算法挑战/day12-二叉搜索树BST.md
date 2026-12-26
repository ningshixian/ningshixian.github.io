# day12-二叉搜索树BST

本文来实现 BST 的基础操作：判断 BST 的合法性、增、删、查。

其中「删」和「判断合法性」略微复杂。



## BST 简介


所谓二叉搜索树（Binary Search Tree，简称 BST）大家应该都不陌生，它是一种特殊的二叉树。



特殊在哪里呢？简单来说就是：<mark>左小右大</mark>。



BST 的完整定义如下：

> 1. BST 中任意一个节点的左子树所有节点的值都小于该节点的值，右子树所有节点的值都大于该节点的值。
> 2. BST 中任意一个节点的左右子树都是 BST。
>



有了 BST 的这种特性，就可以在二叉树中做类似二分搜索的操作，搜索一个元素的效率很高。比如下面这就是一棵合法的二叉树：

![](./img/cef7f5364ca53334.png)



对于 BST 相关的问题，你可能会经常看到类似下面这样的代码逻辑：

```python
def bst(root, target: int) -> None:
    if root.val == target:
        # 找到目标，执行相应操作
    if root.val < target:
        bst(root.right, target)
    if root.val > target:
        bst(root.left, target)
```



这个代码框架其实和二叉树的遍历框架差不多，无非就是利用了 BST 左小右大的特性而已。



接下来我们讲几道二叉搜索树的必知必会题目。



## 算法实践


### 判断 BST 的合法性
这里是有坑的哦，我们按照刚才的思路，每个节点自己要做的事不就是比较自己和左右孩子吗？看起来应该这样写代码：



```python
def is_valid_bst_wrong(root: Optional[TreeNode]) -> bool:
    if root is None:
        return True

    if root.left is not None and root.val <= root.left.val:
        return False
    if root.right is not None and root.val >= root.right.val:
        return False

    return (
        is_valid_bst_wrong(root.left)
        and is_valid_bst_wrong(root.right)
    )
```



但是这个算法出现了错误，BST 的每个节点应该要小于右边子树的所有节点，下面这个二叉树显然不是 BST，因为节点 10 的右子树中有一个节点 6，但是我们的算法会把它判定为合法 BST：



![](./img/61a9193b29a37eed.png)



**出现问题的原因在于，对于每一个节点** `**root**`**，代码值检查了它的左右孩子节点是否符合左小右大的原则；但是根据 BST 的定义，**`**root**` **的整个左子树都要小于** `**root.val**`**，整个右子树都要大于** `**root.val**`。



问题是，对于某一个节点 `root`，他只能管得了自己的左右子节点，怎么把 `root` 的约束传递给左右子树呢？



请看正确的代码：



```python
def is_valid_bst(root: Optional[TreeNode]) -> bool:
    def validate(
        node: Optional[TreeNode],
        lower: Optional[int],
        upper: Optional[int]
    ) -> bool:
        if node is None:
            return True

        if lower is not None and node.val <= lower:
            return False

        if upper is not None and node.val >= upper:
            return False

        return (
            validate(node.left, lower, node.val)
            and validate(node.right, node.val, upper)
        )

    return validate(root, None, None)
```



这里的限制是：

```python
lower < node.val < upper
```



**我们通过使用辅助函数，增加函数参数列表，在参数中携带额外信息，将这种约束传递给子树的所有节点，这也是二叉树算法的一个小技巧吧**。



### 在 BST 中搜索一个数


如果是在二叉树中寻找元素，可以这样写代码：



```python
def is_in_binary_tree(
    root: Optional[TreeNode],
    target: int
) -> bool:
    if root is None:
        return False

    if root.val == target:
        return True

    return (
        is_in_binary_tree(root.left, target)
        or is_in_binary_tree(root.right, target)
    )
```



这样写完全正确，但这段代码相当于穷举了所有节点，适用于所有普通二叉树。那么应该如何充分利用信息，把 BST 这个「左小右大」的特性用上？



很简单，其实不需要递归地搜索两边，类似二分查找思想，根据 `target` 和 `root.val` 的大小比较，就能排除一边。我们把上面的思路稍稍改动：



```python
def is_in_bst(
    root: Optional[TreeNode],
    target: int
) -> bool:
    if root is None:
        return False

    if root.val == target:
        return True # root
    elif target < root.val:
        return is_in_bst(root.left, target)
    else:
        return is_in_bst(root.right, target)
```



### 在 BST 中插入一个数


函数定义：

> `insert_into_bst(root, val)` 将 `val` 插入以 `root` 为根的 BST，并返回插入后的根节点。
>



```python
def insert_into_bst(
    root: Optional[TreeNode],
    val: int
) -> TreeNode:
    # 找到空位置，创建新节点
    if root is None:
        return TreeNode(val)

    if val < root.val:
        root.left = insert_into_bst(root.left, val)
    elif val > root.val:
        root.right = insert_into_bst(root.right, val)

    # 如果val已经存在，这里选择不重复插入
    return root
```



### 在 BST 中删除一个数


这个问题稍微复杂，跟插入操作类似，先「找」再「改」，先把框架写出来再说：



```python
def delete_node(
    root: Optional[TreeNode],
    key: int
) -> Optional[TreeNode]:
    if root is None:
        return None

    if key < root.val:
        root.left = delete_node(root.left, key)

    elif key > root.val:
        root.right = delete_node(root.right, key)

    else:
        # 找到待删除节点
        pass

    return root
```



找到目标节点了，比方说是节点 `A`，如何删除这个节点，这是难点。因为删除节点的同时不能破坏 BST 的性质。有三种情况，用图片来说明。



**情况 1**：`A` 恰好是末端节点，两个子节点都为空，那么它可以当场去世了。



![](./img/d7362bf0a4bd48f8.png)



```python
if (root.left == null && root.right == null)
return null;
```



**情况 2**：`A` 只有一个非空子节点，那么它要让这个孩子接替自己的位置。



![](./img/2c310dfe37f5ca38.png)



```python
// 排除了情况 1 之后
if (root.left == null) return root.right;
if (root.right == null) return root.left;
```



**情况 3**：`A` 有两个子节点，麻烦了，为了不破坏 BST 的性质，`A` <mark>必须找到左子树中最大的那个节点，或者右子树中最小的那个节点</mark>来接替自己。我们以第二种方式讲解。



![](./img/a611bf1b2b5e315b.png)



```python
def get_min(node: TreeNode) -> TreeNode:
    while node.left is not None:
        node = node.left
    return node
```



三种情况分析完毕，填入框架，简化一下代码：



```python
def delete_node(
    root: Optional[TreeNode],
    key: int
) -> Optional[TreeNode]:
    if root is None:
        return None

    if key < root.val:
        root.left = delete_node(root.left, key)
    elif key > root.val:
        root.right = delete_node(root.right, key)
    else:
        # 找到了待删除节点

        # 情况1和情况2：
        # 没有左孩子，返回右孩子
        if root.left is None:
            return root.right

        # 没有右孩子，返回左孩子
        if root.right is None:
            return root.left

        # 情况3：左右孩子都存在
        min_node = get_min(root.right)

        # 使用右子树最小节点的值替换当前节点
        root.val = min_node.val

        # 删除右子树中原来的最小节点
        root.right = delete_node(root.right, min_node.val)

    return root
```



删除操作就完成了。注意一下，这个删除操作并不完美，因为我们一般不会通过 `root.val = minNode.val` 修改节点内部的值来交换节点，而是通过一系列略微复杂的链表操作交换 `root` 和 `minNode` 两个节点。



因为具体应用中，`val` 域可能会是一个复杂的数据结构，修改起来非常麻烦；而链表操作无非改一改指针，而不会去碰内部数据。



不过这里我们暂时忽略这个细节，旨在突出 BST 基本操作的共性，以及借助框架逐层细化问题的思维方式。



## 最后总结


:::info
普通二叉树往往需要遍历左右两边，而 BST 可以通过比较大小排除一边；涉及修改树结构时，递归函数通常要返回修改后的子树根节点，并由父节点重新接收。

:::



通过这篇文章，我们总结出了如下几个技巧：



1、如果当前节点会对下面的子节点有整体影响，可以通过辅助函数增长参数列表，借助参数传递信息。



2、在二叉树递归框架之上，扩展出一套 BST 代码框架：



```python
def bst_operation(root, target):
    if root is None:
        ...

    if target == root.val:
        # 找到目标，执行操作
    elif target < root.val:
        root.left = bst_operation(root.left, target)
    else:
        root.right = bst_operation(root.right, target)

    return root
```

不同题目的区别主要在“找到目标后做什么”。

搜索：

```python
if root.val == target:
    return root
```

插入：

```python
if root is None:
    return TreeNode(val)
```

删除

```python
if root.val == key:
    # 根据孩子数量处理
```



## 作业


[700.二叉搜索树中的搜索（简单）](https://leetcode-cn.com/problems/search-in-a-binary-search-tree)



[701.二叉搜索树中的插入操作（中等）](https://leetcode-cn.com/problems/insert-into-a-binary-search-tree)



## 附加题


[98.验证二叉搜索树（中等）](https://leetcode-cn.com/problems/validate-binary-search-tree)



[450.删除二叉搜索树中的节点（中等）](https://leetcode-cn.com/problems/delete-node-in-a-bst)（再做一遍）
