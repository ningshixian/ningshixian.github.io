# DP-最大子数组和（最大连续子序和）

## [q53_最大子数组和](https://leetcode-cn.com/problems/maximum-subarray/)
给你一个整数数组 nums ，请你找出一个具有最大和的连续子数组（子数组最少包含一个元素），返回其最大和。**子数组 **是数组中的一个连续部分。



**示例 1：**

输入：nums = [-2,1,-3,4,-1,2,1,-5,4] 

输出：6 

解释：连续子数组 [4,-1,2,1] 的和最大，为 6 。 

**示例 2：**

输入：nums = [1] 

输出：1 

**示例 3：**

输入：nums = [5,4,-1,7,8] 

输出：23



### 解题思路
> [https://writings.sh/post/algorithm-largest-sum-contiguous-subarray](https://writings.sh/post/algorithm-largest-sum-contiguous-subarray)
>

<mark>dp</mark><mark> </mark><mark>数组的含义：</mark>

**<mark>以</mark><mark> </mark>nums[i]<mark> </mark><mark>为结尾的「最大子数组和」为</mark><mark> </mark>dp[i]<mark>。</mark>**

dp[i]<mark> </mark><mark>有两种「选择」，要么与前面的相邻子数组连接，形成一个和更大的子数组；要么不与前面的子数组连接，自成一派，自己作为一个子数组。</mark>

<mark>在这两种选择中择优，就可以计算出最大子数组，而且空间复杂度还有优化空间</mark>

<mark></mark>

### Python 代码
```python
class Solution:
    def maxSubArray(self, nums: List[int]) -> int:
        index_dp = [0]*len(nums)
        dp = [nums[0]]
        for i in range(1, len(nums)):
            dp.append(max(dp[-1]+nums[i], nums[i]))

            if dp[i-1] < 0:
                index_dp[i] = i
            else:
                index_dp[i] = index_dp[i-1]

        sum_max = max(dp)
        end = dp.index(sum_max)+1
        return sum_max, nums[start:end]

nums = [9, 11, 1,19, -9, 10, -3, -100, 7, 4,15, -100, -9, 9, 11]
print(Solution().maxSubArray(nums))
```


