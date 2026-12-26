# DP-最长公共子串和最长公共子序列

> 参考：《[最长公共子串和最长公共子序列](https://writings.sh/post/algorithm-longest-common-substring-and-longest-common-subsequence)----[春水煎茶 · 王超的个人博客](https://writings.sh/)》
>

## 最长公共子串
给出两个字符串 a 和 b 的最长连续公共子串的长度。

例如 "abcbcde" 和 "bbcbce" 的最长连续公共子串是 "bcbc" ，长度为 4 。



采用动态规划的思路。

> 壮爷思路：可以假设 dp[0...i-1] 都已经被算出来了，然后问自己：怎么通过这些结果算出 dp[i]？
>
> 另外可以手推几个最简单case的答案，记录好中间状态，然后找规律
>

假设字符串 a 和 b 的长度分别是 m 和 n，绘制一张 m x n 的二维表格 table[m][n]。

取字符串 a 和 b 的前缀字符串 a' 和 b' ， 表格位置 i,j 上的数字含义是， 字符串 a' 和 b' 的、以它们尾巴字符结尾的、最长公共子串的长度 。

![](../img/d970777362695adc.png)

假设，已经知道 i-1, j-1 处的数值，考虑位置 i, j 的数值：

+ 如果新的字符 a[i] 和 b[j] 相等，则最长公共子串得到扩展，因此，数值加一。
+ 否则，以两个字符为尾巴的最长公共子串不复存在，因此，数值清零。

下图中的左右示例对应着上面的两种情形：

![](../img/b9bc92d8be165fe5.png)

于是得到填表规律：

+ 如果当前格子对应的两个字符不同，则写 0 。
+ 否则，采用斜上方的格子的数值加一。

![](../img/81e1275720fa4f9a.png)

用代码来描述这个填表规则：

+ 如果 a[i] != b[j] ，则填写 table[i][j] = 0
+ 否则，填写 table[i][j] = table[i-1][j-1] + 1

表格中的最大值就是最长公共子串的长度。



### Python 代码
```python
class Solution:
    def find_lcsubstr(self, text1: str, text2: str) -> int:
        # 生成0矩阵，为方便后续计算，比字符串长度多了一列
        dp = [[0] * (len(text2)+1) for i in range(len(text1)+1)]
        mmax=0   #最长匹配的长度
		p=0  #最长匹配对应在s1中的最后一位
        for i in range(1, len(text1)+1):
            for j in range(1, len(text2)+1):
                if text1[i-1] == text2[j-1]:
                    dp[i][j] = dp[i-1][j-1]+1
                	# 和最长公共子序列只有这里不同
                    if dp[i][j]>mmax:
    					mmax=dp[i][j]
    					p=i
        
        return s1[p-mmax:p],mmax   #返回最长子串及其长度
```



## [最长公共子序列](https://leetcode.cn/problems/longest-common-subsequence/description/)
<mark>给出两个字符串</mark><mark> </mark>**<mark>a</mark>**<mark> </mark><mark>和</mark><mark> </mark>**<mark>b</mark>**<mark> </mark><mark>的最长公共子序列的长度。</mark>

<mark>和公共子串的不同是，公共子序列不要求连续。</mark>

<mark>例如 </mark>**<mark>"abcbcde"</mark>**<mark> 和 </mark>**<mark>"acabdef"</mark>**<mark> 的最长公共子序列是 </mark>**<mark>"acbde"</mark>**<mark> ，长度为 </mark>**<mark>5</mark>**<mark> 。</mark>

<mark></mark>

<mark>采用动态规划的思路。</mark>

<mark>假设字符串</mark><mark> </mark>**<mark>a</mark>**<mark> </mark><mark>和</mark><mark> </mark>**<mark>b</mark>**<mark> </mark><mark>的长度分别是</mark><mark> </mark>**<mark>m</mark>**<mark> </mark><mark>和</mark><mark> </mark>**<mark>n</mark>**<mark>，绘制一张</mark><mark> </mark>**<mark>m x n</mark>**<mark> </mark><mark>的二维表格</mark><mark> </mark>**table[m][n]**<mark>。</mark>

<mark>取字符串</mark><mark> </mark>**<mark>a</mark>**<mark> </mark><mark>和</mark><mark> </mark>**<mark>b</mark>**<mark> </mark><mark>的前缀字符串</mark><mark> </mark>**<mark>a'</mark>**<mark> </mark><mark>和</mark><mark> </mark>**<mark>b'</mark>**<mark> </mark><mark>，</mark>

<mark>表格位置 </mark>**<mark>i,j</mark>**<mark> 上的数字含义是 </mark>**<mark>f(i,j)</mark>**<mark> ，即 字符串 </mark>**<mark>a'</mark>**<mark> 和 </mark>**<mark>b'</mark>**<mark> 的最长公共子序列的长度 。</mark>

![](../img/b8ccd714170df0eb.png)

<mark>利用已分析的递推关系，表格填写规则如下：</mark>

+ <mark>如果字符</mark><mark> </mark>**a[i]**<mark> </mark><mark>和</mark><mark> </mark>**b[j]**<mark> </mark><mark>相同，则最长公共子序列得到扩展，数值加一。</mark>
+ <mark>否则，采用左边的和上面的方格中的数值的最大值。</mark>

![](../img/2a8486400374361e.png)

<mark>按照此规律，可以示例的两个字符串的填表过程如下：</mark>

![](../img/b79247a8b50d1266.png)

<mark>用代码来描述这个填表规则：</mark>

+ <mark>如果</mark><mark> </mark>**a[i] == b[j]**<mark>， 则填写</mark><mark> </mark>**table[i][j] = table[i-1][j-1] + 1**
+ <mark>否则，填写 </mark>**table[i][j] = max(table[i-1][j], table[i][j-1])**

<mark>表格中的最大值就是最长公共子串的长度。</mark>

<mark></mark>

  
[Leetcode 1143 最长公共子序列](https://www.pythonf.cn/read/103359)

![](../img/1a3a987ca3808f99.png)

### Python 代码
```python
"""
最长公共子序列（不连续）
"""
class Solution:
    def longestCommonSubsequence(self, text1: str, text2: str) -> int:
        # 生成0矩阵，为方便后续计算，比字符串长度多了一列
        dp = [[0] * (len(text2)+1) for i in range(len(text1)+1)]
        # dp2 = [[""] * (len(text2)+1) for i in range(len(text1)+1)]
        for i in range(1, len(text1)+1):
            for j in range(1, len(text2)+1):
                if text1[i-1] == text2[j-1]:
                    dp[i][j] = dp[i-1][j-1]+1
                    # dp2[i][j] = dp2[i-1][j-1]+text1[i-1]
                # 和最长公共子数组只有这里不同
                else:
                    dp[i][j] = max(dp[i][j-1], dp[i-1][j])
        return dp[len(text1)][len(text2)]
```


