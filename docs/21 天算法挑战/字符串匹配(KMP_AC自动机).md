# 字符串匹配(KMP/AC自动机)

### KMP算法
> 关于kmp算法,讲的最好的当属阮一峰的<[字符串匹配的KMP算法](http://www.ruanyifeng.com/blog/2013/05/Knuth%E2%80%93Morris%E2%80%93Pratt_algorithm.html)>.一路读下来,豁然开朗.
>

KMP 算法是根据三位作者（D.E.Knuth，J.H.Morris 和 V.R.Pratt）的名字来命名的，算法的全称是 Knuth Morris Pratt 算法，简称为 KMP 算法。

KMP算法利用了模式串中已匹配的信息来尽量减少不必要的比较。通过构建一个部分匹配表（也称为next数组），可以在不匹配时直接跳过一部分字符，提高匹配效率。

KMP算法在匹配到某个字符失败时，文本串的匹配指针不会回退，模式串则根据**部分匹配表(也叫next数组)** 向右滑动一定距离后继续与上次在文本串中不匹配的位置进行匹配，若仍不匹配，则继续根据部分匹配表向右滑动模式串，重复上述不匹配–滑动的过程，当匹配指针指到模式串的初始位置依然不匹配，则模式串向右滑动一位，文本串的匹配指针向前移动一位；若匹配，则继续匹配其他位置的字符。当匹配指针连续匹配的字符数与模式串的长度相等，则匹配完成。

形象图解可参考[字符串匹配的KMP算法](http://www.ruanyifeng.com/blog/2013/05/Knuth%E2%80%93Morris%E2%80%93Pratt_algorithm.html)。

代码为：

```python
# next数组表示pattern串中前缀后缀最长公共子串长度
def calNext(s2):
    j, i = 0, 1
    next = [0] * len(s2)
    while i < len(s2):
        if s2[j] == s2[i]: 
            next[i] = j + 1
            j += 1
            i += 1
        else:
            if j != 0:
                j = next[j - 1]
            else:
                next[i] = 0
                i += 1
    return next

def KMP(s1, s2, pos = 0):   # pos为开始比较的位置，一般为0
    res = []
    next = calNext(s2)  # [0, 0, 0, 1, 2, 0]
    i, j = pos, 0
    while i < len(s1) and j < len(s2):
        if s1[i] == s2[j]:
            i += 1
            j += 1
        else:
            if j != 0:
                j = next[j - 1]  # 具有公共前缀的pattern字符索引
            else:
                i += 1
        if j == len(s2):  # 匹配到结尾了
            res.append(i - j)  # 返回第一个字母的索引
            j = next[j - 1]
    return res  # 所有匹配的开头索引列表

# 灵神版本kmp
def kmp(text: str, pattern: str) -> List[int]:
    m = len(pattern)
    pi = [0] * m
    c = 0
    for i in range(1, m):
        v = pattern[i]
        while c and pattern[c] != v:
            c = pi[c - 1]
        if pattern[c] == v:
            c += 1
        pi[i] = c

    res = []
    c = 0
    for i, v in enumerate(text):
        while c and pattern[c] != v:
            c = pi[c - 1]
        if pattern[c] == v:
            c += 1
        if c == len(pattern):
            res.append(i - m + 1)
            c = pi[c - 1]
    return res
 
s1 = "abxabcabcaby"  # txt串
s2 = "abcaby"  # pattern串
print(KMP(s1, s2))	# 6
```



<u>部分匹配表中的数值是指</u>**<u>某个子串的前缀和后缀的最长共有元素的长度。</u>** 以"ABCDABD"为例，

![](./img/e1cc8eab636c9fa8.png)

部分匹配表partialMatchTable的计算过程如下：

```python
"A"的前缀和后缀都为空集，共有元素的长度为0；

"AB"的前缀为[A]，后缀为[B]，共有元素的长度为0；

"ABC"的前缀为[A, AB]，后缀为[BC, C]，共有元素的长度0；

"ABCD"的前缀为[A, AB, ABC]，后缀为[BCD, CD, D]，共有元素的长度为0；

"ABCDA"的前缀为[A, AB, ABC, ABCD]，后缀为[BCDA, CDA, DA, A]，共有元素为"A"，长度为1；

"ABCDAB"的前缀为[A, AB, ABC, ABCD, ABCDA]，后缀为[BCDAB, CDAB, DAB, AB, B]，共有元素为"AB"，长度为2；

"ABCDABD"的前缀为[A, AB, ABC, ABCD, ABCDA, ABCDAB]，后缀为[BCDABD, CDABD, DABD, ABD, BD, D]，共有元素的长度为0。
```



partialMatchTable 有两种构建方式。一种是手动法，详见[字符串匹配的KMP算法](http://www.ruanyifeng.com/blog/2013/05/Knuth%E2%80%93Morris%E2%80%93Pratt_algorithm.html)。相关代码如下：

```python
# 手动法求部分匹配表
def partialMatchTable(p): # 也叫next数组
    prefix,suffix = set(),set()
    pLen = len(p)
    Next = [0]
    for i in range(1,pLen):
        prefix.add(p[:i]) 
        suffix = {p[j:i+1] for j in range(1,i+1)}
        common_len = len((prefix & suffix or {''}).pop())
#         print(p[:i+1],prefix,suffix,common_len)
        Next.append(common_len) 
    return Next

p='ababaca'
partialMatchTable(p)
```



另一种是程序法，模式串针对自己的前后缀的匹配。详见[KMP算法：线性时间O(n)字符串匹配算法](https://blog.csdn.net/qingdujun/article/details/85281936)中的部分匹配表部分。相关代码如下：



```python
# 由模式串生成的部分匹配表，其存储的是前缀尾部 的位置。有前缀尾部 = next(后缀尾部)，
# 当后缀之后q不匹配时，通过查询部分匹配表，确定前缀尾部的位置k,然后将前缀滑动过来与后缀对齐，继续后续匹配工作
# 程序法计算部分匹配表 
def partialMatchTable(p):
    pLen = len(p)
    Next = [0]
    k = 0 # 模式串nP的下标
    for q in range(1,pLen): # 文本串nT的下标
        while k > 0 and p[k] != p[q]:
            k = Next[k-1]
        if p[k] == p[q]:
            k += 1
        Next.append(k)
    return Next

p='ababaca'
partialMatchTable(p)
```



### Z 函数（后缀的前缀）
> 注：在国内算法竞赛圈，这个算法也叫扩展 KMP。
>

对于字符串 s，定义 z[i] 表示后缀 s[i:] 与 s 的 LCP（最长公共前缀）的长度，其中 s[i:] 表示从 s[i] 到 s[n−1] 的子串。

常用技巧是构造字符串 pattern+s，如果发现 z[m+i]≥m（m 是 pattern 的长度），则说明从 s[i] 开始的子串与 pattern 匹配。

所以上面的一些 KMP 题目（子串匹配相关的），也可以用 Z 函数解决。读者可以尝试用 Z 函数解决 28. 找出字符串中第一个匹配项的下标。

模板：

```python
# 计算并返回 z 数组，其中 z[i] = |LCP(s[i:], s)|
def calc_z(s: str) -> List[int]:
    n = len(s)
    z = [0] * n
    box_l = box_r = 0
    for i in range(1, n):
        if i <= box_r:
            z[i] = min(z[i - box_l], box_r - i + 1)
        while i + z[i] < n and s[z[i]] == s[i + z[i]]:
            box_l, box_r = i, i + z[i]
            z[i] += 1
    z[0] = n
    return z
```



### AC自动机
Aho–Corasick automaton，简称AC自动机，著名的多模匹配算法，由Alfred V. Aho和Margaret J.Corasick于1975年在贝尔实验室发明，主要用于多模式串匹配问题，即给几个关键词（模式串），再给一篇文章，判断关键词是否在文章中出现，或出现的次数。



Aho-Corasick算法，通过将模式串预处理为确定有限状态自动机，扫描文本一遍就能结束。其复杂度为O(n)，即与模式串的数量和长度无关。**简单地讲，AC自动机就是字典树+kmp算法+失配指针。在Trie树上通过KMP来实现多模串的匹配。**其中Trie树负责状态转移，KMP负责减少重复匹配。



**AC自动机的实现**

在多模式环境中，AC自动是使用前缀树来存放所有模式串的前缀，然后通过失配指针来处理失配的情况。分为三个步骤：构建前缀树（生成goto表），添加失配指针（生成fail表），模式匹配（构造output表）。以经典的ushers为例，模式串是“he、she、his、hers”，文本为“ushers”。构建的自动机如下图所示：



![模式串是“he、she、his、hers”，文本为“ushers”](./img/5e60b2a8fdabed2a.png)



其中实线部分是一颗Trie树，虚线部分为各节点的fail路径。



**匹配过程：**

1. 按字符转移成功，但不是模式串的结尾。即成功转移到另一个状态，对应success表/goto表；
2. 按字符转移成功，是模式串的结尾。即命中一个模式串，对应emits/output；
3. **按字符转移失败，此时跳转到一个特定的节点，对应failure。从根节点到这个特定的节点的路径恰好是失败前的文本的一部分，类似KMP算法中利用部分匹配表来加速模式串的滑动从而减少重复匹配**

上述匹配过程只需扫描一遍文本串，其时间复杂度为O(n)，与模式串的数量和长度无关。



以上图为例进行演示。自动机从根节点0出发，

1. 首先尝试按success表转移（图中实线）。按照文本的指示转移，也就是接收一个u。此时success表中并没有相应路线，转移失败。
2. 失败了则按照failure表回去（图中虚线）。按照文本指示，这次接收一个s，转移到状态3。
3. 成功了继续按success表转移，直到失败跳转步骤2，或者遇到output表中标明的“可输出状态”（图中红色状态）。此时输出匹配到的模式串，然后将此状态视作普通的状态继续转移。



算法高效之处在于，当自动机接受了“ushe”之后，再接受一个r会导致无法按照success表转移，此时自动机会聪明地按照failure表转移到2号状态，并经过几次转移后输出“hers”。来到2号状态的路不止一条，从根节点一路往下，“h→e”也可以到达。而这个“he”恰好是“ushe”的结尾，状态机就仿佛是压根就没失败过（没有接受r），也没有接受过中间的字符“us”，直接就从初始状态按照“he”的路径走过来一样（到达同一节点，状态完全相同）。



AC自动机的构建虽然与Trie树的构建类似，但其fail路径(**本质是一种回溯，避免重复匹配**)是AC自动机中特有的。goto表、output 表、failure 表的具体构建逻辑可参考《[Aho-Corasick算法的Java实现与分析](https://www.hankcs.com/program/algorithm/implementation-and-analysis-of-aho-corasick-algorithm-in-java.html)-hankcs》
