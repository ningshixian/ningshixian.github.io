# day06-二分搜索技巧（高阶）

:::info
前面讲的二分查找，本质上是在**有序数组中寻找元素**。

更一般地，二分搜索解决的是：

**在一个单调的函数/答案空间中，寻找满足条件的最小值或最大值。**

:::

我们前文详细介绍了二分搜索的细节问题，探讨了「搜索一个元素」，「搜索左侧边界」，「搜索右侧边界」这三个情况，教你如何写出正确无 bug 的二分搜索算法。



**但是前文总结的二分搜索代码框架仅仅局限于「在有序数组中搜索指定元素」这个基本场景，具体的算法问题没有这么直接，可能你都很难看出这个问题能够用到二分搜索**。



所以本文就来总结一套二分搜索算法运用的框架套路，帮你在遇到二分搜索算法相关的实际问题时，能够有条理地思考分析，步步为营，写出答案。



## 二分搜索问题的泛化
> 什么问题可以运用二分搜索算法技巧？
>



### 1. 抽象出 `x、f(x)、target`
首先问自己三个问题：

```plain
x：我要二分的变量是什么？
f(x)：如何根据 x 计算结果？
target：我要让 f(x) 满足什么条件？
```



### 2. 确定搜索区间
确定 `x` 的取值范围：

```plain
left = x_min
right = x_max
```

使用左闭右闭区间：

```plain
while left <= right:
```



### 3. 根据 `f(mid)` 调整区间
假设 `f(x)` 单调递增：

```plain
if f(mid) < target:
    left = mid + 1      # f 太小，x 往右

elif f(mid) > target:
    right = mid         # f 太大，x 往左

else:
    # 找到了 target
    # 根据题目决定找左边界还是右边界
```



### 4. 通用模板


想要运用二分搜索解决具体的算法问题，可以从以下代码框架着手思考：



```python
def f(x):
    # 根据 x 计算结果
    pass


def solution(target):
    left = ...
    right = ...

    while left <= right:
        mid = left + (right - left) // 2

        if f(mid) < target:
            left = mid + 1
        elif f(mid) > target:
            right = mid - 1
        else:
            # 找左边界 right = mid -1
            # 找右边界则：left = mid + 1

    return left
```



具体来说，想要用二分搜索算法解决问题，分为以下几步：

① 找 x、f(x)、target

② 确定 x 的搜索范围/**区间，初始化 **`**left**`** 和 **`**right**`** 变量。**

③ 根据 f(mid) 判断向左还是向右



---



## leetcode 例题讲解
下面用几道例题来讲解这个流程。



### 例题一、珂珂吃香蕉


这是力扣第 875 题「爱吃香蕉的珂珂」：



![](./img/8a0d3ec564c5898c.png)



珂珂每小时最多只能吃一堆香蕉，如果吃不完的话留到下一小时再吃；如果吃完了这一堆还有胃口，也只会等到下一小时才会吃下一堆。



他想在警卫回来之前吃完所有香蕉，让我们确定吃香蕉的**最小速度** `**K**`。函数签名如下：`int minEatingSpeed(int[] piles, int H);`



那么，对于这道题，如何运用刚才总结的套路，写出二分搜索解法代码？



按步骤思考即可：



**1、确定** `**x, f(x), target**` **分别是什么，并写出函数** `**f**` **的代码**。



自变量 `x` 是什么呢？回忆之前的函数图像，二分搜索的本质就是在搜索自变量。



所以，题目让求什么，就把什么设为自变量，珂珂吃香蕉的速度就是自变量 `x`。



那么，在 `x` 上单调的函数关系 `f(x)` 是什么？



显然，吃香蕉的速度越快，吃完所有香蕉堆所需的时间就越少，速度和时间就是一个单调函数关系。



所以，`f(x)` 函数就可以这样定义：



若吃香蕉的速度为 `x` 根/小时，则需要 `f(x)` 小时吃完所有香蕉。



代码实现如下：



```plain
// 定义：速度为 x 时，需要 f(x) 小时吃完所有香蕉
// f(x) 随着 x 的增加单调递减
int f(int[] piles, int x) {
    int hours = 0;
    for (int i = 0; i ‹ piles.length; i++) {
        hours += piles[i] / x;
        if (piles[i] % x › 0) {
            hours++;
        }
    }
    return hours;
}
```



`target` 就很明显了，吃香蕉的时间限制 `H` 自然就是 `target`，是对 `f(x)` 返回值的最大约束。



**2、找到** `**x**` **的取值范围作为二分搜索的搜索区间，初始化** `**left**` **和** `**right**` **变量**。



珂珂吃香蕉的速度最小是多少？多大是多少？



显然，最小速度应该是 1，最大速度是 `piles` 数组中元素的最大值，因为每小时最多吃一堆香蕉，胃口再大也白搭嘛。



这里可以有两种选择，要么你用一个 for 循环去遍历 `piles` 数组，计算最大值，要么你看题目给的约束，`piles` 中的元素取值范围是多少，然后给 `right` 初始化一个取值范围之外的值。



我选择第二种，题目说了 `1 ‹= piles[i] ‹= 10^9`，那么我就可以确定二分搜索的区间边界：



```plain
public int minEatingSpeed(int[] piles, int H) {
    int left = 1;
    // 注意，right 是开区间，所以再加一
    int right = 1000000000 + 1;

    // ...
}
```



**3、根据题目的要求，确定应该使用搜索左侧还是搜索右侧的二分搜索算法，写出解法代码**。



现在我们确定了自变量 `x` 是吃香蕉的速度，`f(x)` 是单调递减的函数，`target` 就是吃香蕉的时间限制 `H`，题目要我们计算最小速度，也就是 `x` 要尽可能小：



![](./img/fd36272ab61df24c.png)



这就是搜索左侧边界的二分搜索嘛，不过注意 `f(x)` 是单调递减的，不要闭眼睛套框架，需要结合上图进行思考，写出代码：



```plain
public int minEatingSpeed(int[] piles, int H) {
    int left = 1;
    int right = 1000000000 + 1;
    
    while (left ‹ right) {
        int mid = left + (right - left) / 2;
        if (f(piles, mid) == H) {
            // 搜索左侧边界，则需要收缩右侧边界
            right = mid;
        } else if (f(piles, mid) ‹ H) {
            // 需要让 f(x) 的返回值大一些
            right = mid;
        } else if (f(piles, mid) › H) {
            // 需要让 f(x) 的返回值小一些
            left = mid + 1;
        }
    }
    return left;
}
```



至此，这道题就解决了，现在可以把多余的 if 分支合并一下，最终代码如下：



```plain
public int minEatingSpeed(int[] piles, int H) {
    int left = 1;
    int right = 1000000000 + 1;
    
    while (left ‹ right) {
        int mid = left + (right - left) / 2;
        if (f(piles, mid) ‹= H) {
            right = mid;
        } else {
            left = mid + 1;
        }
    }
    return left;
}


// f(x) 随着 x 的增加单调递减
int f(int[] piles, int x) {
    // 见上文
}
```



PS：我们代码框架中多余的 if 分支主要是帮助理解的，写出正确解法后建议合并多余的分支，可以提高算法运行的效率。



### 例题二、运送货物


再看看力扣第 1011 题「在 D 天内送达包裹的能力」：



![](./img/f8488d9351162b7b.png)



要在 `D` 天内按顺序运输完所有货物，货物不可分割，如何确定运输的最小载重呢？



函数签名如下：



```plain
int shipWithinDays(int[] weights, int days);
```



和上一道题一样的，我们按照流程来就行：



**1、确定** `**x, f(x), target**` **分别是什么，并写出函数** `**f**` **的代码**。



题目问什么，什么就是自变量，也就是说船的运载能力就是自变量 `x`。



运输天数和运载能力成反比，所以可以让 `f(x)` 计算 `x` 的运载能力下需要的运输天数，那么 `f(x)` 是单调递减的。



函数 `f(x)` 的实现如下：



```plain
// 定义：当运载能力为 x 时，需要 f(x) 天运完所有货物
// f(x) 随着 x 的增加单调递减
int f(int[] weights, int x) {
    int days = 0;
    for (int i = 0; i ‹ weights.length; ) {
        // 尽可能多装货物
        int cap = x;
        while (i ‹ weights.length) {
            if (cap ‹ weights[i]) break;
            else cap -= weights[i];
            i++;
        }
        days++;
    }
    return days;
}
```



对于这道题，`target` 显然就是运输天数 `D`，我们要在 `f(x) == D` 的约束下，算出船的最小载重。



**2、找到** `**x**` **的取值范围作为二分搜索的搜索区间，初始化** `**left**` **和** `**right**` **变量**。



船的最小载重是多少？最大载重是多少？



显然，船的最小载重应该是 `weights` 数组中元素的最大值，因为每次至少得装一件货物走，不能说装不下嘛。



最大载重显然就是`weights` 数组所有元素之和，也就是一次把所有货物都装走。



这样就确定了搜索区间 `[left, right)`：



```plain
public int shipWithinDays(int[] weights, int days) {
    int left = 0;
    // 注意，right 是开区间，所以额外加一
    int right = 1;
    for (int w : weights) {
        left = Math.max(left, w);
        right += w;
    }
    
    // ...
}
```



**3、需要根据题目的要求，确定应该使用搜索左侧还是搜索右侧的二分搜索算法，写出解法代码**。



现在我们确定了自变量 `x` 是船的载重能力，`f(x)` 是单调递减的函数，`target` 就是运输总天数限制 `D`，题目要我们计算船的最小载重，也就是 `x` 要尽可能小：



![](./img/f6fbaddda0f25fa4.png)



这就是搜索左侧边界的二分搜索嘛，结合上图就可写出二分搜索代码：



```plain
public int shipWithinDays(int[] weights, int days) {
    int left = 0;
    // 注意，right 是开区间，所以额外加一
    int right = 1;
    for (int w : weights) {
        left = Math.max(left, w);
        right += w;
    }
    
    while (left ‹ right) {
        int mid = left + (right - left) / 2;
        if (f(weights, mid) == days) {
            // 搜索左侧边界，则需要收缩右侧边界
            right = mid;
        } else if (f(weights, mid) ‹ days) {
            // 需要让 f(x) 的返回值大一些
            right = mid;
        } else if (f(weights, mid) › days) {
            // 需要让 f(x) 的返回值小一些
            left = mid + 1;
        }
    }
    
    return left;
}
```



到这里，这道题的解法也写出来了，我们合并一下多余的 if 分支，提高代码运行速度，最终代码如下：



```plain
public int shipWithinDays(int[] weights, int days) {
    int left = 0;
    int right = 1;
    for (int w : weights) {
        left = Math.max(left, w);
        right += w;
    }

    while (left ‹ right) {
        int mid = left + (right - left) / 2;
        if (f(weights, mid) ‹= days) {
            right = mid;
        } else {
            left = mid + 1;
        }
    }

    return left;
}

int f(int[] weights, int x) {
    // 见上文
}
```



好了，本文就讲到这里，相信你已经掌握了二分搜索算法运用的核心逻辑。



总结来说，如果发现题目中存在单调关系，就可以尝试使用二分搜索的思路来解决。搞清楚单调性和二分搜索的种类，通过分析和画图，就能够写出最终的代码。



---

## 作业


[875.爱吃香蕉的珂珂（中等）](https://leetcode-cn.com/problems/koko-eating-bananas/)（再做一遍）



## 附加题


[1011.在D天内送达包裹的能力（中等）](https://leetcode-cn.com/problems/capacity-to-ship-packages-within-d-days/)
