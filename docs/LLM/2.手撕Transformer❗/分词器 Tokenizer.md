# 分词器 Tokenizer

> 参考 [Index - 笔记](https://mingchao.wang/ZfZEmye9/)、[第五章：模型与分词器 · Transformers快速入门](https://transformers.run/c2/2021-12-11-transformers-note-2/#52-%E5%88%86%E8%AF%8D%E5%99%A8)、[NLP领域中的token和tokenization到底指的是什么？-知乎](https://www.zhihu.com/question/64984731/answer/3183726323)
>

由于神经网络模型不能直接处理文本，因此我们需要先将文本转换为数字，这个过程被称为**编码 (Encoding)**，其包含两个步骤：

1. <mark>Tokenization（分词）</mark>：使用分词器 (tokenizer) 将文本按词、子词、字符切分为 tokens 序列
2. <mark>通过词表一一映射：</mark>将所有的 token 映射到对应的 token ID

## 分词策略
根据切分粒度的不同，分词策略可以分为以下几种：

### 按词切分 (Word-based)
![](../img/b4a7499cbbe04417.png)

这种策略的问题是会将文本中所有出现过的独立片段都作为不同的 token，从而产生巨大的词表，很容易出现 OOV（Out Of Vocab）问题。而实际上很多词是相关的，例如 “dog” 和 “dogs”、“run” 和 “running”，如果给它们赋予不同的编号就无法表示出这种关联性。

:::color2
词表就是一个映射字典，负责将 token 映射到对应的 ID（从 0 开始）。神经网络模型就是通过这些 token ID 来区分每一个 token。

:::

当遇到不在词表中的词时，分词器会使用一个专门的 [UNK] token 来表示它是 unknown 的。显然，如果分词结果中包含很多 [UNK] 就意味着丢失了很多文本信息，因此一个好的分词策略，应该尽可能不出现 unknown token。

### 按字符切分 (Character-based)
![](../img/f151b7c8370f3491.png)

这种策略把文本切分为字符而不是词语，这样就只会产生一个**非常小的词表**，并且很少会出现词表外的 tokens。

但是从直觉上来看，字符本身并没有太大的意义，把文本中的词汇信息、语法信息等等都丢失了，因此将文本切分为字符之后就会变得不容易理解。这也与语言有关，例如中文字符会比拉丁字符包含更多的信息，相对影响较小。此外，这种方式切分出的 tokens 会很多，例如一个由 10 个字符组成的单词就会输出 10 个 tokens，而实际上它们只是一个词。

因此**<mark>现在广泛采用的是一种同时结合了按词切分和按字符切分的方式——按子词切分</mark>** (Subword tokenization)。

### 按子词切分 (Subword) 
高频词直接保留，低频词被切分为更有意义的子词。例如 “annoyingly” 是一个低频词，可以切分为 “annoying” 和 “ly”，这两个子词不仅出现频率更高，而且词义也得以保留。下图展示了对 “Let’s do tokenization!“ 按子词切分的结果：

![](../img/ce6e326ef0c4049c.png)

可以看到，“tokenization” 被切分为了 “token” 和 “ization”，不仅保留了语义，而且只用两个 token 就表示了一个长词。这种策略只用一个较小的词表就可以覆盖绝大部分文本，基本不会产生 unknown token。尤其对于土耳其语等黏着语，几乎所有的复杂长词都可以通过串联多个子词构成。



## Subword-Tokenizer 详解
**基于subword的切分包括：BPE（Byte Pair Encoding）、WordPiece 和 Unigram 三种分词模型。**

| 分词方法 | 典型模型 |
| --- | --- |
| BPE | GPT, GPT-2, GPT-J, GPT-Neo, RoBERTa, BART, LLaMA, ChatGLM-6B, Baichuan |
| WordPiece | BERT, DistilBERT，MobileBERT |
| Unigram | AlBERT, T5, mBART, XLNet |




### BPE（Byte Pair Encoding）🔥
**字节对编码（Byte Pair Encoding, BPE）是大模型主流的子词切分（Subword Tokenization）算法：它从最基础的单字符 **character** 集合出发，在训练语料上反复统计并找出<mark>共现频率最高的相邻 Token 对</mark>**，将其合并为一个新的子词 Token 加入词表；这一“统计-合并”过程不断迭代，直到词表扩充至预设大小（如 32k、128k）。

通过这种自底向上的贪心合并策略，BPE 将高频词凝聚为完整词（缩短序列长度、提升计算效率），将低频词或生僻词拆解为有意义的词根词缀甚至基础字节（彻底消除未登录词 OOV 问题），从而在**词表体积**与上下文序列长度（Token 压缩率）之间取得最优平衡。

> BPE 和 WordPiece 是非常相似的，都是先从单个 character 开始自底向上合并，主要的不同就是采用的合并策略不同，<mark>BPE 采用</mark><u><mark>词频</mark></u><mark>进行合并，WordPiece 采用</mark><u><mark>互信息</mark></u><mark>进行合并</mark>。
>



**核心流程直观拆解（以语料中高频出现 **`**"hug"**`**、**`**"pug"**`**、**`**"pun"**`** 为例）：**

1. **初始拆解：** 先将所有文本打散为最小颗粒度的字符序列，基础词表仅包含单字符，如 `['g', 'h', 'n', 'p', 'u']`。
2. **迭代合并：** 扫描语料发现相邻对 `('u', 'g')` 出现频率最高，便将其合并为新 Token `'ug'` 并写入词表与合并规则表（Merge Rules）；下一轮继续扫描，可能将 `('p', 'ug')` 合并为 `'pug'`，或将 `('u', 'n')` 合并为 `'un'`。
3. **编码推理（Tokenizer 切词）：** 词表构建完成后，面对新输入（如未见过的生词 `"pugs"`），分词器按训练时记录的**合并优先级顺序**依次合并已知子词，最终切分为 `['pug', 's']`——既保留了核心语义单元，又不会因为词表没收录 `"pugs"` 而报错。



BPE 算法中词元词表的计算过程：

![https://www.cnblogs.com/fasterai/p/18560189](../img/6383e156b42122f5.png)

**使用词表做编码：**得到合并好的词表，将词表中所有的词按照长度进行降序排列。编码时，遍历排好序的词表，查找词表中是否有是当前单词的子字符串的子词。如果有，那么这个子词就作为表示该单词的 token 之一，原单词中除去该子词之后剩余的部分继续遍历排好序的词表，查找词表中是否有匹配的子词。一直重复该操作。当所有的词表都遍历完了之后，如果依然有子字符串没有匹配上词表中的任何子词，那么就使用&lt;UNK&gt;表示该部分。下面举个例子说明：

```plain
# 给定输入文本
the highest mountain

# 转为单词序列
["the</w>", "highest</w>", "mountain</w>"]

# 假设已有排好序的subword词表
["errrr</w>", "tain</w>", "moun", "est</w>", "high", "the</w>", "a</w>"]

# 每个单词的编码结果
"the</w>" -> ["the</w>"]
"highest</w>" -> ["high", "est</w>"]
"mountain</w>" -> ["moun", "tain</w>"]

# 输入文本编码后的token序列
["the</w>", "high", "est</w>", "moun", "tain</w>"]
```

**使用词表做解码：**解码的过程就比较简单了，如果 token 是以 &lt;/w&gt; 结尾的，说明这是一个单词的结尾，如果 token 不是以 &lt;/w&gt; 结尾的，说明这个 token 需要和其后面的 token 拼接起来构成单词。整体来看，就等同于把 &lt;/w&gt; 替换成空格之后，直接把全部 token 拼接成一个字符串。



### WordPiece ❌
**WordPiece **与 BPE 有非常相似的思想，都是从一个小词汇表开始，通过迭代地合并连续的词元扩大词表，但在合并的选择标准上略有不同。

**<mark>WordPiece 不是选择最频繁的对，而是</mark><mark>最大化互信息（似然度增量）</mark>**

WordPiece 认为“两个 Token 频繁相邻，可能只是因为它们各自本就极度高频（如单字母 `<font style="color:rgb(33, 37, 41);">'e'</font>` 和 `<font style="color:rgb(33, 37, 41);">'s'</font>`）”。因此，WordPiece 选择能够**最大化训练语料语言模型似然度**的相邻对，等价于计算点互信息（PMI）变体：

$\text { score }=\frac{\text { 词元对出现的频率 } }{\text { 第一个词元出现频率 } \times \text { 第二个词元出现频率 } }$

这么做的好处是引入类似<u>点互信息</u>的机制，可以惩罚无太多语义信息的高频词元的权重。但是存在 OOV 风险（遇到词表外生僻字符会整体退化为 `<font style="color:rgb(33, 37, 41);">[UNK]</font>`）

**推理差异：** WordPiece **不保存训练时的合并规则顺序（Merge Rules）**，仅保存最终词表（通常用 `##` 标记非词首子词，如 `["play", "##ing"]`）。推理分词时直接采用从左到右的**贪心最长匹配（Longest-Match-First）**。

> 典型代表模型：BERT、DistilBERT、Electra、ERNIE
>



### 3.2 Byte-level BPE (BBPE)
传统 BPE 以 Unicode 字符为基本单位，面对多语言语料时基础字符表可能高达数万个；而 **Byte-level BPE** 直接将文本转换为 **UTF-8 字节流**，初始词表固定为 **256 个基础字节**，理论上可以表示这个世界上的所有字符。随后在语料上不断寻找共现频次最高的相邻 Token 对 $(A, B)$ 进行合并：

+ **优势：** 100% 消除 `<unk>`（任何乱码、Emoji、生僻汉字都能回退为 1~4 个 UTF-8 字节表示）；训练与推理逻辑极其纯粹，工业界生态最成熟（如 OpenAI `tiktoken`、HuggingFace `tokenizers`）。
+ **劣势：** 纯看绝对频次容易合并出无独立语义的高频字符组合；对于非拉丁语系（如中文或小语种），若某生僻字未合并成完整 Token，拆成 3 个 Byte 会导致序列长度膨胀并截断字符语义。



BBPE 按照UTF-8进行编码，每个字符在UTF-8的表示中占据1-4个byte。在字节序列（byte）上再使用BPE算法，进行byte level的相邻合并。编码形式如下图所示：  
![](../img/fcc85c93ace284f5.png)

通过这种方式可以更好的处理跨语言和不常见字符的特殊问题(例如，颜文字)，相比传统的BPE更节省词表空间（同等词表大小效果更好），每个token也能获得更充分的训练。



### 3.5 ~~**Unigram Language Model (ULM)**~~
Unigram Language Model(ULM)同样使用语言模型来挑选子词。不同之处在于，BPE和WordPiece算法的词表大小都是从小到大变化，属于增量法。而Unigram Language Model则是减量法，即先初始化一个大词表，根据评估准则不断丢弃词表，直到满足限定条件。

细节待补充...



## 为什么现代主流 LLM 几乎全面倒向 Byte-level BPE？
1. **零 OOV 的多模态与代码兼容性：** 现代大模型需要处理海量代码（缩进、特殊转义符）、数学公式、多国语言以及乱码日志。Byte-level BPE 以 256 个字节兜底，保证**任何二进制可表示的字符串都能无损还原（Lossless Reconstruction）**，绝不会吐出破坏生成连贯性的 `<unk>`。
2. **大词表时代的边际收敛：** 早期词表较小（30k）时，Unigram 在形态切分和压缩率上略优于 BPE；但当 LLaMA 3（128k）、Qwen 2.5（151k）将词表扩大到十万级以上时，绝大多数常用词和词根都已直接进入词表，BPE 与 Unigram 的切分质量差距几乎抹平，而 BPE + 正则预切分（如 `tiktoken`）的工程极简性与超高吞吐量优势被无限放大。

通常，使用现有 LLM 分词器就足够了；只有当我们想为低资源语言训练或有不同的数据混合时，才应该继续训练我们自己的分词器。


