# day01-双指针技巧：原地修改数组

## 双指针技巧：原地修改数组


我们知道对于数组来说，在尾部插入、删除元素是比较高效的，时间复杂度是 O(1)，但是如果在中间或者开头插入、删除元素，就会涉及数据的搬移，时间复杂度为 O(N)，效率较低。



那么这篇文章我们来看几个场景，讲一讲如何在原地修改数组，避免数据的搬移。



### 有序数组/链表去重


先讲讲如何对一个有序数组去重，先看下题目：



![](./img/d0b0054bf06fea18.png)



函数签名如下：



```plain
int removeDuplicates(int[] nums);
```



显然，由于数组已经排序，所以重复的元素一定连在一起，找出它们并不难，但如果毎找到一个重复元素就立即删除它，就是在数组中间进行删除操作，整个时间复杂度是会达到 O(N^2)。



简单解释一下什么是原地修改：



如果不是原地修改的话，我们直接 new 一个 `int[]` 数组，把去重之后的元素放进这个新数组中，然后返回这个新数组即可。



但是原地删除，不允许我们 new 新数组，只能在原数组上操作，然后返回一个长度，这样就可以通过返回的长度和原始数组得到我们去重后的元素有哪些了。



这种需求在数组相关的算法题中时非常常见的，通用解法就是使用快慢指针技巧。



我们让慢指针 `slow` 走在后面，快指针 `fast` 走在前面探路，找到一个不重复的元素就告诉 `slow` 并让 `slow` 前进一步。这样当 `fast` 指针遍历完整个数组 `nums` 后，`**nums[0..slow]**` **就是不重复元素**。



```plain
int removeDuplicates(int[] nums) {
    if (nums.length == 0) {
        return 0;
    }
    int slow = 0, fast = 0;
    while (fast ‹ nums.length) {
        if (nums[fast] != nums[slow]) {
            slow++;
            // 维护 nums[0..slow] 无重复
            nums[slow] = nums[fast];
        }
        fast++;
    }
    // 数组长度为索引 + 1
    return slow + 1;
}
```



看下算法执行的过程：



![](./img/b548503888c35abf.gif)



再简单扩展一下，如果给你一个有序链表，如何去重呢？这是力扣第 83 题，其实和数组去重是一模一样的，唯一的区别是把数组赋值操作变成操作指针而已：



```plain
ListNode deleteDuplicates(ListNode head) {
    if (head == null) return null;
    ListNode slow = head, fast = head;
    while (fast != null) {
        if (fast.val != slow.val) {
            // nums[slow] = nums[fast];
            slow.next = fast;
            // slow++;
            slow = slow.next;
        }
        // fast++
        fast = fast.next;
    }
    // 断开与后面重复元素的连接
    slow.next = null;
    return head;
}
```



![](./img/824ed99d7cfa1806.gif)



### 移除元素


这是力扣第 27 题，看下题目：



![](./img/7408bc026def8aac.png)



函数签名如下：



```plain
int removeElement(int[] nums, int val);
```



题目要求我们把 `nums` 中所有值为 `val` 的元素原地删除，依然需要使用 [双指针技巧](https://app6aigdwnl3832.h5.xiaoeknow.com/v1/course/%E7%AE%97%E6%B3%95%E6%80%9D%E7%BB%B4%E7%B3%BB%E5%88%97/%E5%8F%8C%E6%8C%87%E9%92%88%E6%8A%80%E5%B7%A7.md) 中的快慢指针：



如果 `fast` 遇到需要去除的元素，则直接跳过，否则就告诉 `slow` 指针，并让 `slow` 前进一步。



这和前面说到的数组去重问题解法思路是完全一样的，就不画 GIF 了，直接看代码：



```plain
int removeElement(int[] nums, int val) {
    int fast = 0, slow = 0;
    while (fast ‹ nums.length) {
        if (nums[fast] != val) {
            nums[slow] = nums[fast];
            slow++;
        }
        fast++;
    }
    return slow;
}
```



**注意这里和有序数组去重的解法有一个重要不同**，我们这里是先给 `nums[slow]` 赋值然后再给 `slow++`，这样可以保证 `nums[0..slow-1]` 是不包含值为 `val` 的元素的，最后的结果数组长度就是 `slow`。



本文就到这里，请你完成如下作业，进行巩固。



### 作业


[26.删除排序数组中的重复项（简单）](https://leetcode-cn.com/problems/remove-duplicates-from-sorted-array/)



[27.移除元素（简单）](https://leetcode-cn.com/problems/remove-element/)



### 附加题


[283.移动零（简单）](https://leetcode-cn.com/problems/move-zeroes/)



[83.删除排序链表中的重复元素（简单）](https://leetcode-cn.com/problems/remove-duplicates-from-sorted-list/)
