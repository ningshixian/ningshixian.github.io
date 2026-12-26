# DP-最长回文子序列和最长回文子串

> 参考《[最长回文子序列问题（两种方法）](https://writings.sh/post/algorithm-longest-palindromic-subsequence)》和《[最长回文子串问题（五种方法）](https://writings.sh/post/algorithm-longest-palindromic-substring)》
>

## 最长回文子序列
### <mark>最长公共子序列方法</mark><mark> </mark>
<mark>字符串</mark><mark>反转</mark><mark>后，和原字符串的</mark><mark>最长公共子序列</mark><mark>就是</mark><mark>最长回文子序列</mark><mark> 。</mark>

### <mark>动态规划方法 </mark>
<mark>假设二维数组 </mark>**dp[i][j]**<mark> 记录子串 </mark>**<mark>i..j</mark>**<mark> 内的最长回文序列长度。</mark>

<mark>显然，任何一个子串的最长回文序列长度至少是 1， 即可初始化所有的</mark><mark> </mark>**dp[i][j] = 1**<mark> </mark><mark>。</mark>

<mark>考虑 </mark>**<mark>dp</mark>**<mark> 数组的递推关系：</mark>

+ <mark>如果子串的两边字符相等，那么去掉这俩字符后的子串的最长回文子序列长度比原来少了 </mark>**<mark>2</mark>**<mark> 。</mark>

<mark>即当 </mark>**s[i] == s[j]**<mark> 时，</mark>**dp[i][j] = dp[i+1][j-1] + 2**<mark> </mark>

+ <mark>如果两边字符不相等，最长回文序列要么全落在去掉右边界字符后的左子串内，要么全落在去掉左边界字符后的右子串内 。</mark>

<mark>即，</mark>**dp[i][j] = max(dp[i+1][j], dp[i][j-1])**<mark> </mark>

<mark>上面的两种递推关系，对于子串起始位置的变量 </mark>**<mark>i</mark>**<mark> 的利用逻辑是：先知道 </mark>**<mark>i+1</mark>**<mark> 时候的情况，才能知道 </mark>**<mark>i</mark>**<mark> 时候的情况。 所以 应倒序迭代变量 </mark>**<mark>i</mark>**<mark> ，同样的道理， 应正序迭代变量 </mark>**<mark>j</mark>**<mark> 。</mark>

<mark>最后，要求的结果即</mark><mark> </mark>**dp[0][n-1]**<mark> </mark><mark>，其中</mark><mark> </mark>**<mark>n</mark>**<mark> </mark><mark>是字符串长度。</mark>



## [最长回文子串](https://leetcode.cn/problems/longest-palindromic-substring/description/)
+ [中心扩展方法](https://writings.sh/post/algorithm-longest-palindromic-substring#%E4%B8%AD%E5%BF%83%E6%89%A9%E5%B1%95%E6%96%B9%E6%B3%95)
+ [动态规划法（一维）](https://writings.sh/post/algorithm-longest-palindromic-substring#%E4%B8%80%E7%BB%B4%E5%8A%A8%E6%80%81%E8%A7%84%E5%88%92%E6%96%B9%E6%B3%95)
+ [动态规划法（二维）](https://writings.sh/post/algorithm-longest-palindromic-substring#%E4%BA%8C%E7%BB%B4%E5%8A%A8%E6%80%81%E8%A7%84%E5%88%92%E6%96%B9%E6%B3%95)
+ [Manacher 方法](https://writings.sh/post/algorithm-longest-palindromic-substring#manacher-%E6%96%B9%E6%B3%95)（略）



给你一个字符串 s，找到 s 中最长的回文子串。

如果字符串的反序与原始字符串相同，则该字符串称为回文字符串。



### <mark>中心扩展方法</mark><mark> </mark>
<mark>中心扩展方法的思路是非常自然的：</mark>

<mark>遍历每一个字符，向两边扩展找到以其为中心的最长回文子串， 所有找到的回文子串的最大长度即所求 。</mark>

<mark>不过，以当前字符为中心的回文串的长度可能是奇数，也可能是偶数，两种情况都需要考察：</mark>

<mark>时间复杂度是 </mark><mark>O(n</mark><mark>2</mark><mark>)</mark>

### <mark>一维动态规划方法</mark><mark> </mark>
<mark>采用动态规划的方法，使用一个一维数组</mark><mark> </mark>**<mark>dp</mark>**<mark> </mark><mark>。</mark>

**dp[j]**<mark> 表示以位置 </mark>**<mark>j</mark>**<mark> 结束的最长的回文子串的起始位置 </mark>**<mark>i</mark>**<mark> 。</mark>

<mark>探测的方法是，起两个变量</mark><mark> </mark>**<mark>left</mark>**<mark> </mark><mark>和</mark><mark> </mark>**<mark>right</mark>**<mark> </mark><mark>对向比对字符：</mark>

+ <mark>遇到不匹配的字符，把 </mark>**<mark>right</mark>**<mark> 拉回右边，因为要找的是以位置 </mark>**<mark>j</mark>**<mark> 结尾的回文串。</mark>
+ <mark>遇到匹配的两个字符，则左右继续靠拢：</mark>
+ <mark>直到左右变量相遇，就找到了一个回文串。</mark>

<mark>在遭遇左右不匹配的时候，除了重置 </mark>**<mark>right</mark>**<mark> 之外，可以用一个变量记录当时 </mark>**<mark>left</mark>**<mark> 的位置， 这样在回文寻找完毕时，它就是回文串的起始位置，也就是 </mark>**dp[j]**<mark> 。</mark>

### <mark>二维动态规划方法</mark><mark> </mark>
<mark>方法是，建立二维数组</mark><mark> </mark>**<mark>dp</mark>**<mark> </mark><mark>，找出所有的回文子串。</mark>

**dp[i][j]**<mark> 记录子串 </mark>**<mark>i..j</mark>**<mark> 是否为回文串 。</mark>

+ <mark>首先，初始化所有</mark><mark>dp元素为</mark><mark> </mark><mark>false</mark><mark> </mark>
+ <mark>单个字符就形成一个回文串，所以有对角线 </mark>**dp[i][i] = true**<mark> 。</mark>
+ <mark>当 </mark>**i+1 &lt;= j-1**<mark> 时，如果 </mark>**s[i] == s[j]**<mark> 且 </mark>**dp[i+1][j-1] = true**<mark> 时，</mark>**dp[i][j] = true**<mark> 。</mark>
+ <mark>最后，考虑到 </mark>[<mark>主要的递推关系</mark>](https://writings.sh/post/algorithm-longest-palindromic-substring#dp2-main-recur)<mark> 是由已知子串 </mark>**<mark>i+1..j-1</mark>**<mark> 的情况， 递推到 </mark>**<mark>i..j</mark>**<mark> 的情况， 因此，迭代过程需要反序迭代变量 </mark>**<mark>i</mark>**<mark> ，正序迭代 </mark>**<mark>j</mark>**<mark> 。</mark>



### python 代码
```python
class Solution:
    def longestPalindrome(self, s: str) -> str:
        
        def helper(s, i, j):
            while i>=0 and j<len(s) and s[i]==s[j]:
                i -= 1
                j += 1
            return s[i+1:j]
        
        res = ""
        for i in range(len(s)):
            # 奇数
            tmp1 = helper(s, i, i)
            tmp2 = helper(s, i, i + 1)
            res = max(res, tmp1, tmp2, key=len)
        return res
```
