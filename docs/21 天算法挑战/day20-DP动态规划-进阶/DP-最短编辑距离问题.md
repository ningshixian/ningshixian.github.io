# DP-最短编辑距离问题

> 参考《[最短编辑距离问题 - 动态规划方法及打印](https://writings.sh/post/algorithm-minimum-edit-distance)》
>



![](../img/5e3c41abd2ceeecc.png)

### <mark>问题</mark><mark> </mark>
<mark>将一个字符串</mark><mark> </mark>**<mark>a</mark>**<mark> </mark><mark>编辑为另一个字符串</mark><mark> </mark>**<mark>b</mark>**<mark> </mark><mark>，求需要的最少的编辑步数。</mark>

<mark>允许三种编辑动作：删除一个字符、替换一个字符 和 插入一个字符。</mark>

<mark>例如，把字符串</mark><mark> </mark>**<mark>horse</mark>**<mark> </mark><mark>编辑为</mark><mark> </mark>**<mark>ros</mark>**<mark> </mark><mark>的最少编辑步数是</mark><mark> </mark>**<mark>3</mark>**<mark> </mark><mark>：</mark>

![](../img/786cf6a7ab07c579.jpeg)

[leetcode 题目 - 最短编辑距离](https://leetcode-cn.com/problems/edit-distance/)

### <mark>最短编辑距离</mark><mark> </mark>
##### <mark>初始化</mark>
<mark>采用动态规划方法，假设字符串</mark><mark> </mark>**<mark>a</mark>**<mark> </mark><mark>和</mark><mark> </mark>**<mark>b</mark>**<mark> </mark><mark>的长度分别是</mark><mark> </mark>**<mark>m</mark>**<mark> </mark><mark>和</mark><mark> </mark>**<mark>n</mark>**<mark> </mark><mark>。</mark>

<mark>建立一个二维数组</mark><mark> </mark>**<mark>dp</mark>**<mark> </mark><mark>，即一个二维表格。</mark>

<mark>取字符串</mark><mark> </mark>**<mark>a</mark>**<mark> </mark><mark>以位置</mark><mark> </mark>**<mark>i</mark>**<mark> </mark><mark>结尾的前缀</mark><mark> </mark>**<mark>a'</mark>**<mark> </mark><mark>，字符串</mark><mark> </mark>**<mark>b</mark>**<mark> </mark><mark>以位置</mark><mark> </mark>**<mark>j</mark>**<mark> </mark><mark>结尾的前缀</mark><mark> </mark>**<mark>b'</mark>**<mark> </mark><mark>。</mark>

<mark>表格中数字</mark><mark> </mark>**dp[i][j]**<mark> </mark><mark>的含义是：</mark><mark> </mark><mark>将字符串</mark><mark> </mark>**<mark>a'</mark>**<mark> </mark><mark>编辑为</mark><mark> </mark>**<mark>b'</mark>**<mark> </mark><mark>的最少编辑步数</mark><mark> </mark><mark>。</mark>

![](../img/876b5c3cd987254f.jpeg)

<mark>为方便边界处理，在两个字符串的头部插入一个表示空的字符</mark><mark> </mark>**<mark> $</mark>**<mark> </mark><mark>，稍后将看到这样做的好处</mark><mark> </mark><mark>。</mark>

![](../img/b7a02a4e6d6e93f4.jpeg)

<mark>如此一来，表格</mark><mark> </mark>**<mark>dp</mark>**<mark> </mark><mark>的大小就是</mark><mark> </mark>**<mark>(m+1)x(n+1)</mark>**<mark> </mark><mark>。</mark>

![](../img/27e7e79799638e59.jpeg)

<mark>首先考虑表格第一行的值，即如何把单字符的字符串</mark><mark> </mark>**<mark> $</mark>**<mark> </mark><mark>编辑为任何一个</mark><mark> </mark>**<mark>b</mark>**<mark> </mark><mark>的前缀</mark><mark> </mark>**<mark>b'</mark>**<mark> </mark><mark>。</mark>

<mark>容易想到，不断执行插入操作，即可。</mark>

![](../img/c2e0801def6be3d8.jpeg)

<mark>因此，第一行的每一个方格</mark><mark> </mark>**dp[0][j]**<mark> </mark><mark>填写</mark><mark> </mark>**<mark>j</mark>**<mark> </mark><mark>。</mark>

<mark>同样道理，第一列的每一个方格</mark><mark> </mark>**dp[i][0]**<mark> </mark><mark>填写</mark><mark> </mark>**<mark>i</mark>**<mark> </mark><mark>。</mark>

![](../img/855869f60fcca5f2.jpeg)

<mark>至此，表格已经初始化完毕，如下图所示。</mark>

![](../img/21ebf9c54e1027ad.jpeg)

##### <mark>递推关系</mark>
<mark>下面考虑如何递推填表。</mark>

<mark>再次明确，表格</mark><mark> </mark>**dp[i][j]**<mark> </mark><mark>的数值， 是原字符串</mark><mark> </mark>**<mark>a</mark>**<mark> </mark><mark>以</mark><mark> </mark>**<mark>i-1</mark>**<mark> </mark><mark>结尾的前缀</mark><mark> </mark>**<mark>a'</mark>**<mark> </mark><mark>编辑到原字符串</mark><mark> </mark>**<mark>b</mark>**<mark> </mark><mark>以</mark><mark> </mark>**<mark>j-1</mark>**<mark> </mark><mark>结尾的前缀</mark><mark> </mark>**<mark>b'</mark>**<mark> </mark><mark>的最小编辑距离。</mark>

![](../img/6232a58353baf60c.jpeg)

<mark>下面考虑如何填写</mark><mark> </mark>**dp[i][j]**<mark> </mark><mark>的值。</mark>

<mark>考虑将</mark><mark> </mark>**<mark>a'</mark>**<mark> </mark><mark>编辑为</mark><mark> </mark>**<mark>b'</mark>**<mark> </mark><mark>的所有可能情况：</mark>

1. <mark>如果已经知道如何把</mark><mark> </mark>**<mark>a'</mark>**<mark> </mark><mark>编辑为更短一位的</mark><mark> </mark>**<mark>b''</mark>**<mark> </mark><mark>的话</mark><mark>在此基础上， 直接再插入一个字符即可形成</mark><mark> </mark>**<mark>b'</mark>**<mark>。</mark>![](../img/57f23f830f8b1937.jpeg)<mark>上一次形成</mark><mark> </mark>**<mark>b'</mark>**<mark> </mark><mark>的过程，最少需要</mark><mark> </mark>**dp[i][j-1]**<mark> </mark><mark>步。</mark><mark>可知，</mark><mark> </mark><mark>当前表格的值至多是当前表格的左边表格的数值加一</mark><mark> </mark><mark>。</mark>![](../img/35b6536e65f828b7.jpeg)<mark>此时，插入的字符是</mark><mark> </mark>**b[j-1]**<mark> </mark><mark>。</mark>
2. <mark>同样，如果已经知道如何把更短一位的</mark><mark> </mark>**<mark>a''</mark>**<mark> </mark><mark>编辑为</mark><mark> </mark>**<mark>b'</mark>**<mark> </mark><mark>的话</mark><mark>那么只需先把</mark><mark> </mark>**<mark>a'</mark>**<mark> </mark><mark>删除末尾字符形成</mark><mark> </mark>**<mark>a''</mark>**<mark> </mark><mark>，再编辑为</mark><mark> </mark>**<mark>b'</mark>**<mark> </mark><mark>即可。</mark>![](../img/166219e52beac448.jpeg)<mark>由</mark><mark> </mark>**<mark>a''</mark>**<mark> </mark><mark>编辑到</mark><mark> </mark>**<mark>b'</mark>**<mark> </mark><mark>的过程，最少需要</mark><mark> </mark>**dp[i-1][j]**<mark> </mark><mark>步。</mark><mark>可知，</mark><mark> </mark><mark>当前表格的值至多是当前表格的上边表格的数值加一</mark><mark> </mark><mark>。</mark>![](../img/8a870d4fa7db0258.jpeg)<mark>此时，删除的字符是</mark><mark> </mark>**a[i-1]**<mark> </mark><mark>。</mark>
3. <mark>如果已经知道如何把更短一位的</mark><mark> </mark>**<mark>a''</mark>**<mark> </mark><mark>编辑为更短一位的</mark><mark> </mark>**<mark>b''</mark>**<mark> </mark><mark>呢？</mark><mark>在此基础上，只需要把</mark><mark> </mark>**<mark>a'</mark>**<mark> </mark><mark>的尾巴字符替换为</mark><mark> </mark>**<mark>b'</mark>**<mark> </mark><mark>的尾巴字符即可。</mark>![](../img/4b460b7bd97bbe01.jpeg)<mark>此时，是把字符</mark><mark> </mark>**a[i-1]**<mark> </mark><mark>替换为</mark><mark> </mark>**b[j-1]**<mark> </mark><mark>。</mark><mark>但是，如果两个字符本来就相同，就无需替换了。</mark>![](../img/001959345ef9594b.jpeg)<mark>由</mark><mark> </mark>**<mark>a''</mark>**<mark> </mark><mark>编辑到</mark><mark> </mark>**<mark>b''</mark>**<mark> </mark><mark>的过程，最少需要</mark><mark> </mark>**dp[i-1][j-1]**<mark> </mark><mark>步。</mark><mark>可知：</mark>![](../img/82133c35bb384e85.jpeg)
    1. <mark>如果尾巴字符相等，那么当前表格拷贝左上方表格的值</mark><mark>。</mark>
    2. <mark>否则，至多是左上方表格的数值加一</mark><mark>。</mark>

<mark>综合以上，当前表格的值</mark><mark> </mark>**dp[i][j]**<mark> </mark><mark>取它们的最小值。</mark>

<mark>总结如下：</mark>

1. <mark>考虑由左面方格的数字加一而来：</mark>**left = dp[i][j-1] + 1**
2. <mark>考虑由上面方格的数字加一而来：</mark>**up = dp[i-1][j] + 1**
3. <mark>考虑由左上方的数字而来：</mark>
    1. <mark>如果尾巴字符相等，那么</mark><mark> </mark>**left_up = dp[i-1][j-1]**
    2. <mark>否则，</mark>**left_up = dp[i-1][j-1] + 1**
4. **dp[i][j]**<mark> </mark><mark>取上面三个数的最小值。</mark>

![](../img/41c92b750c3c7c48.jpeg)

<mark>递推过程，会用到左方、上方和左上方表格的数值，</mark><mark> </mark>[添加一个空字符](https://writings.sh/post/algorithm-minimum-edit-distance#insert-empty-symbol)<mark> </mark><mark>使表格的第一行和第一列的得以初始化， 从而避免繁琐的边界处理。</mark>

<mark>最右下角的方格数值就是将</mark><mark> </mark>**<mark>a</mark>**<mark> </mark><mark>编辑为</mark><mark> </mark>**<mark>b</mark>**<mark> </mark><mark>的最少步数，即</mark><mark> </mark>**dp[m][n]**<mark> </mark><mark>就是结果。</mark>

<mark>下面是对本文中所用例子的填表过程，图中也标出了一种最短的编辑路径。</mark>

![](../img/250142f09d0d0fbd.jpeg)



### python 代码
```python
class Solution:
    def minDistance(self, word1: str, word2: str) -> int:
        n1 = len(word1)
        n2 = len(word2)
        dp = [[0] * (n2 + 1) for _ in range(n1 + 1)]
        # 第一行
        for j in range(1, n2 + 1):
            dp[0][j] = dp[0][j-1] + 1
        # 第一列
        for i in range(1, n1 + 1):
            dp[i][0] = dp[i-1][0] + 1
        
        for i in range(1, n1 + 1):
            for j in range(1, n2 + 1):
                if word1[i-1] == word2[j-1]:
                    dp[i][j] = dp[i-1][j-1]
                else:
                    dp[i][j] = min(dp[i][j-1], dp[i-1][j], dp[i-1][j-1] ) + 1
        #print(dp)      
        return dp[-1][-1]
```
