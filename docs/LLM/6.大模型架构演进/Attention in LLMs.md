# Attention in LLMs

![](../img/03d46230029e2dab.png)



Raschka 在 26 年 3 月底放出了另一篇重磅博客《**A Visual Guide to Attention Variants in Modern LLMs**》。在这篇文章中，他回顾了近年来开发的并在著名的开放权重架构中使用的所有注意力变体。他表示： 「我的目标是使这个集合既能作为参考资料，又能作为轻量级的学习资源。」

+ 博客地址：[https://magazine.sebastianraschka.com/p/visual-attention-variants](https://magazine.sebastianraschka.com/p/visual-attention-variants)
+ 中文翻译：[必看！Sebastian Raschka新博客盘点了所有主要注意力机制](https://mp.weixin.qq.com/s?__biz=MzA3MzI4MjgzMw==&mid=2651023106&idx=1&sn=cf7819f0a37b38ac328dfa5963e26f8a&chksm=853d74ae3b247982798eae93407b1a99e4d99d7a5b14f33d1d30dda33c3103d8b94cd0e6d927&mpshare=1&scene=24&srcid=0323UWfma3PlF0GdWR7XRBRW&sharer_shareinfo=18b1b5614c7f57a40856d75d616a2eb5&sharer_shareinfo_first=18b1b5614c7f57a40856d75d616a2eb5#rd)

> 26.09 新增《[Attention Mechanisms in LLMs, clearly explained](https://x.com/akshay_pachaar/status/2096215921568498042?s=20)》
>

1. Multi-Head Attention (MHA)
2. Grouped-Query Attention (GQA)
3. Multi-Head Latent Attention (MLA)  
3.1 Compression, Not Sharing  
3.2 MLA Ablation Studies  
3.3 How MLA Spread After DeepSeek
4. Sliding Window Attention (SWA)  
4.1 Gemma 3 As A Reference Point  
4.2 The Ratio And Window Size  
4.3 Combining SWA with GQA
5. DeepSeek Sparse Attention (DSA)  
5.1 Changes Relative To Sliding-Window Attention  
5.2 DeepSeek Sparse Attention and MLA
6. Gated Attention  
6.1 Where Gated Attention Appears  
6.2 Gated Attention Relative To Standard Attention
7. Hybrid Attention  
7.1 Gated DeltaNet in Qwen3-Next  
7.2 Kimi Linear And Modified Delta Attention （KDA）  
7.3 Ling 2.5 And Lightning Attention  
Nemotron And Mamba-2
8. Conclusion

---

## 多头注意力 (MHA)
几乎每个搞大模型或 NLP 的人，都能把 **Multi-Head Attention (MHA)** 的公式倒背如流：

$ {Attention}(Q, K, V)=softmax(\frac{QK^T}{\sqrt{d_k&#125;&#125;)V
 $

所谓的多头注意力，其实就是将原始的输入序列分成多组分别进行自注意力处理（最后一维 $D$），然后再将每一组得到的自注意力结果拼接起来，再通过一个线性层进行处理，得到最终的输出。

假设输入的（行）向量序列为 $x_1,x_2,⋯,x_l$，其中 $x_i∈R^d$，那么 MHA 可记为：

![](../img/df03230c089e5b4f.png)

简单起见，这里省略了Attention矩阵的缩放因子。实践上，常见的设置是 $d_k=d_v=d/h$

### 核心代码
现代工程最佳实践：通过矩阵运算巧妙地实现并行的多头计算：mha多种实现方式.ipynb

```python
class MultiHeadAttention(nn.Module):
    def __init__(self, d_model: int, n_heads: int, bias: bool = False):
        super().__init__()
        assert d_model % n_heads == 0, "d_model 必须能被 n_heads 整除"
        self.n_heads = n_heads
        self.d_k = d_model // n_heads

        self.qkv_proj = nn.Linear(d_model, 3 * d_model, bias=bias)
        self.out_proj = nn.Linear(d_model, d_model, bias=bias)

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        B, T, D = x.shape

        # 1. 投影并分头: (B, T, 3D) -> (B, T, 3, H, d_k) -> 3*(B, H, T, d_k)
        q, k, v = self.qkv_proj(x).view(B, T, 3, self.n_heads, self.d_k).permute(2, 0, 3, 1, 4)

        # 使用KV缓存(用于推理加速)
        # # 硬件级并行因果注意力（底层自动调用 FlashAttention）
        # out = F.scaled_dot_product_attention(q, k, v, is_causal=True)
        # out = out.transpose(1, 2).contiguous().view(B, T, D)
        
        # 2. 缩放点积分数: (B, H, T, T)
        scores = (q @ k.transpose(-2, -1)) / (self.d_k ** 0.5)

        # 3. 因果掩码 (屏蔽未来 token)
        mask = torch.ones(T, T, device=x.device, dtype=torch.bool).triu(diagonal=1)
        scores.masked_fill_(mask, float('-inf'))

        # 4. Softmax 与加权求和
        attn = F.softmax(scores, dim=-1)
        out = (attn @ v).transpose(1, 2).contiguous().view(B, T, D)

        return self.out_proj(out)
```



<mark>但如果仔细盘问几个底层细节，很多人其实心里直打鼓：</mark>

+ 为什么代码里从来**不写 **`**for head in heads**`** 循环**？多头是如何并行计算的？
+ 多头把一个 $d_k = D$大向量切碎分别计算，最后**为什么是“拼接 + 投影”而不是“相加再还原维度”**
+ **一个 ** $d_k = D$**的超大单头，和 ** $H$** 个小维度的多头，在数学上等价吗？**
+ 如果不等价，**多头凭什么彻底碾压单头？**



### Q&A
**A1：把“多头”伪装成“批次”实现并行？**

:::info
很多初学者容易误以为多头注意力需要 `for head in heads` 跑循环。实际上，**它**是利用张量维度的重组完成高效并行的。



整个并行过程的核心，只有两步妙招：

1. **合并投影：**通过单个大线性层 `Linear(D, 3*D)` 一次性算出 $Q, K, V$，减少 GPU Kernel 启动次数与显存重复加载。

$(B, T, D) \times (D, 3D) \longrightarrow (B, T, 3D)$

2. **维度重塑：把“头”塞进 Batch 维度**

**这是最关键的技巧。**

拿到输出后，进行投影并分头：

$(B, T, 3D) \xrightarrow{\text{投影} } (B, T, 3, H, d_k) \xrightarrow{\text{permute} } (3, B, H, T, d_k)$

此时 $Q, K, V$ 的形状变成了 `**(B, H, T, d_k)**`。注意这个维度的位置！将头数$H$移动到$T$前面！



在底层显存中，GPU 视 `(B, H)` 为一个整体的批次大小 `B * H`。这意味着：**对 GPU 来说，算 8 个注意力头和算 8 倍 Batch Size 的单头注意力没有任何底层区别。**

:::



A2：多头**“拼接 + 投影”**与数学等价性

:::info
注意论文里的公式： $\text{Output} = \text{Concat}(\text{head}_1, \dots, \text{head}_H) W^O$。

我们将输出大矩阵 $W^O \in \mathbb{R}^{D \times D}$ 纵向切成 $H$ 个子矩阵 $W^O_i \in \mathbb{R}^{d_k \times D}$。根据分块矩阵乘法法则：

$\text{Output} = \begin{bmatrix} \text{head}_1 & \text{head}_2 & \dots & \text{head}_H \end{bmatrix} \begin{bmatrix} W^O_1 \ W^O_2 \ \vdots \ W^O_H \end{bmatrix} = \sum_{i=1}^{H} \mathbf{\text{head}_i W^O_i}$

这就是代数上最精妙的地方：

**<mark>“拼接后乘一个大矩阵”在数学上严格等价于“每个头先通过各自的 </mark>** $W_i^O$<mark> </mark>**<mark>升维映射回 512 维，然后再逐位相加”！</mark>**

:::

:::info
**“拼接 + 投影”相当于是对每个头加权求和，为啥“先相加再加权”不行？**

“拼接 + 投影”在数学展开后确实表现为一种加权求和，但它与“先相加再加权”之间有一个根本性的数学区别：

$A \cdot W_1 + B \cdot W_2 \neq (A + B) \cdot W$

只有当强制约束 $W_1 = W_2 = W$ 时，两边才能画等号。但一旦加上这个约束，多头注意力的核心优势便荡然无存。

:::



**A3：一个D维单头 ≠ H个小多头**

:::info
在总参数量和计算复杂度上，它们完全一致：

+ **参数量**：都是 $4D^2$
+ **计算量**：都是 $O(T^2 D)$

**但在数学和表达能力上，二者严格不等价！**

核心分歧点就卡在 **Softmax 的非线性屏障**：

+ **单头（** $d_k=D \$**）**：只能生成**一个**全局打分矩阵，算**一次** Softmax：
+ **多头（** $H \times d_k=D \$**）**：生成 **H 个完全独立**的打分矩阵，算 **H 次**独立的 Softmax：

$\text{Softmax}\left(\sum_{i=1}^H S_i\right) \neq \sum_{i=1}^H \text{Softmax}(S_i)$

因为 Softmax 具有不可交换的非线性指数归一化特性，多头输出是由 $H$ 个**互不相干的概率分布**调控的，单头无论如何也退化不出这种效果。

:::



**A4：多头＞单头（好在哪？）**

“不等价”不是缺陷，正是多头注意力打破单头表达瓶颈的关键：

| **瓶颈 / 维度** | **单头注意力** | **多头注意力** |
| --- | --- | --- |
| **注意力竞争机制** | **零和博弈**：Softmax 指数运算会急速放大最大项、压制其余项，导致无法同时捕捉<u>多重依赖</u>（如兼顾主谓句法与长程代词指代）。 | **多元共存**：每个头各自拥有独立的 Softmax 分布，各个头可同时尖锐地捕捉不同的语义关系。 |
| **矩阵秩（Rank）** | 容易陷入**<u>低秩</u>瓶颈（Rank Collapse）**，长序列变换易同质化。 | 输出为 $H$ 个低秩注意力的线性组合，**理论总秩上限大幅提升**，函数表达容量更强。 |
| **空间几何特征** | 单一内积将句法、语义、位置相似度**强行压缩为同一个标量**，相互干扰。 | 投射到不同的**<u>正交子空间</u>**，各头独立度量几何距离与软聚类，最后组合。 |




## 分组查询注意力 (GQA)
MQA 对KV Cache的压缩太严重，以至于会影响模型的学习效率以及最终效果。为此，一个MHA与MQA之间的过渡版本 GQA（**G**rouped-**Q**uery **A**ttention） 应运而生。相比MHA速度更快，同时性能相比MQA更好，当前大多新模型都使用GQA架构。

除了Llama3 之外，Qwen3 4B、Qwen3 235B-A22B、Gemma 3 27B、等都采用了 GQA。GQA 已成为 Transformer 架构中兼顾推理带宽、KV Cache 显存与建模表达能力的标准选择。

1. 降低了参数数量和 KV 缓存流量，相比MHA速度更快；
2. 同时性能相比MQA更好；
3. 并且无需像稍后将讨论的多头潜在注意力 (MLA) 那样进行大幅度的实现更改。

![Head=8，H_kv=4](../img/55a47de0453fc56d.png)

它的做法<mark>让几个查询头共享相同的键值投影</mark>，摒弃了为每个查询头提供各自键和值的做法。这使得 KV 缓存的成本更低（主要是减少了内存），同时也没有对整体解码器方案进行太大的改变。

用数学公式表示为：

![](../img/16d1d7ec2002bcdd.png)

这里的⌈⋅⌉是上取整符号。 $h$ 是 query 的头数， $g$是 kv 的头数/分组数， $s$是当前 Query 头的序号（ $1 \le s \le h$）； $\left\lceil \frac{s \cdot g}{h} \right\rceil = \left\lceil \frac{s}{h/g} \right\rceil$表示第  $s$ 个 Query 头所复用的 **KV 头索引**



**效果如何：**Llama3 在tech report中也做了MHA、MQA、GQA的效果对比，可以看到效果确实很不错。

![](../img/5d02244faee90d6d.png)



**GQA 算法原理：**

![](../img/48fdb8090e3a4868.png)

**核心代码**

```python
class GroupedQueryAttention(nn.Module):
    def __init__(self, d_model, num_heads, num_kv_heads, max_seq_len, qkv_bias=False):
        super().__init__()
        assert d_model % num_heads == 0, "d_model 必须能被 num_heads 整除"
        assert num_heads % num_kv_heads == 0, "num_heads 必须能被 num_kv_heads 整除"

        self.d_model = d_model
        self.num_heads = num_heads# Query 头数，记为 H_q
        self.num_kv_heads = num_kv_heads  # Key/Value 头数，记为 H_kv
        self.d_k = d_model // num_heads  # 每个头的维度，记为 head_dim
        self.repetitions = num_heads // num_kv_heads   # K/V 会被 repeat 到 Q 的头数

        # Q 全头
        self.wq = nn.Linear(d_model, num_heads * self.d_k, bias=qkv_bias)
        # K/V 少头
        self.wk = nn.Linear(d_model, num_kv_heads * self.d_k, bias=qkv_bias)
        self.wv = nn.Linear(d_model, num_kv_heads * self.d_k, bias=qkv_bias)
        self.wo = nn.Linear(d_model, d_model)

        # # 注册为模型的缓冲区，用于存储因果掩码
        # self.register_buffer('mask', torch.tril(torch.ones(max_seq_len, max_seq_len)))  # 下三角
        self.register_buffer('mask', torch.triu(torch.ones(max_seq_len, max_seq_len), diagonal=1))  # 上三角
    
    # def repeat_kv(hidden_states: torch.Tensor, n_rep: int) -> torch.Tensor:
    #     """
    #     将形状 [B, H_kv, S, D] 的 KV 头复制 n_rep 次，
    #     输出为 [B, H_kv * n_rep, S, D]，以匹配 Query 头的数量。
    #     当 n_rep == 1 时（即 MHA），直接返回原张量。
    #     """
    #     B, H_kv, T, d_k = hidden_states.shape
    #     if n_rep == 1:
    #         return hidden_states
    #     hidden_states = hidden_states.unsqueeze(2)
    #     return (
    #         hidden_states.unsqueeze(2)  # x[:, :, 1, :, :]
    #         .expand(-1, -1, n_rep, -1, -1)    # -1 表示保持原维度
    #         .reshape(B, H_kv * n_rep, T, d_k)
    #     )

    def forward(self, x, past_key_value= None):
        B, T, D = x.shape  # T: Prefill 阶段为 prompt 长度，Decode 阶段为 1

        # 1. 线性投影 + 拆分多头
        # q: (B, T, D) -> (B, T, H_q, d_k)
        # k, v: (B, T, D) -> (B, T, H_kv, d_k)
        q = self.wq(x).view(B, T, self.num_heads, self.d_k)
        k = self.wk(x).view(B, T, self.num_kv_heads, self.d_k)
        v = self.wv(x).view(B, T, self.num_kv_heads, self.d_k)
        
        # 2. 转置(便于矩阵乘法)
        # q: (B, T, H_q, d_k) -> (B, H_q, T, d_k)
        # k, v: (B, T, H_kv, d_k) -> (B, H_kv, T, d_k)
        q = q.transpose(1, 2)
        k = k.transpose(1, 2)
        v = v.transpose(1, 2)
        
        # =========施加 RoPE 旋转位置编码（只作用 Q/K）
        
        # =========使用KV缓存
        # GQA 让 KV Cache 缩小到 H_kv/H，提升吞吐量

        # =========GQA：扩展 KV 到 Q 的头数 (H_kv -> H_q)
        # [B, H_kv, T, d_k] → [B, n_heads, T, d_k]
        k = torch.repeat_interleave(k, repeats=self.repetitions, dim=1)
        v = torch.repeat_interleave(v, repeats=self.repetitions, dim=1)

        # 3 缩放点积计算（与 MHA 相同）
        # (B, H_q, T, d_k) @ (B, H_q, d_k, T) -> (B, H_q, T, T)
        scores = (q @ k.transpose(-2, -1)) / (self.d_k ** 0.5) 
        
        # 因果掩码处理
        # 仅在 Prefill 阶段且输入长度大于 1 时需要添加因果下三角 Mask
        if T > 1:
            scores.masked_fill_(self.mask.bool()[:T, :T], -torch.inf)
        
        attn = F.softmax(scores, dim=-1)
        context = attn @ v
        # (B, H_q, T, T) @ (B, H_q, T, d_k) -> (B, H_q, T, d_k)

        # 合并 heads
        context = context.transpose(1, 2).contiguous().view(B, T, -1)
        output = self.wo(context)
        
        return output, (k, v)  # 返回 KV Cache 以便下次调用
```



### GQA 内存节省
GQA 在 KV Cache 方面节省了大量空间，因为每层我们保留的键值头越少，每个 token 所需的缓存状态就越少。这就是为什么随着序列长度的增加，GQA 变得更有用的原因。

![图 11 ：越低越好。一旦上下文窗口扩大，KV 缓存的节省就会变得更加明显。](../img/e22260715db63254.png)



### 为什么 GQA 在 2026 年仍然重要
诸如 MLA（Multi-Head Latent Attention） 等更高级的变体正变得越来越受欢迎，因为它们可以在相同的 KV 效率水平下提供更好的建模性能，但它们也涉及更复杂的实现：MLA 包含矩阵吸收（Matrix Absorption）等优化技巧（将投影视角融入 Query 投影矩阵以消除解码计算开销）

GQA 仍然具有吸引力，因为它具有稳健性，更容易实现，并且更容易训练（根据我的经验，需要调整的超参数更少）。



典型案例：Sarvam AI 在设计 **Sarvam 30B** 和 **Sarvam 105B** 时采取了不同的注意力机制（GQA vs MLA），

+ **GQA 在超大模型与长上下文下的局限性**：
    - GQA 通过让多个 Query 头共享少量的 Key/Value 头（如 8 组 KV heads）来缩减显存，通常只能带来约 4x 到 8x 的 KV Cache 缩减。
    - 当模型层数加深（105B 拥有更多的 Transformer Blocks）、并发请求数（Batch）增多以及上下文长度延伸至 64K/128K 时，GQA 的 KV Cache 占用依然十分可观，极大限制了最大并发 Batch Size，从而拉低显存带宽利用率（MFU）。
+ **MLA 的极致压缩优势**：
    - MLA 通过低秩投影将 Key 和 Value 压缩进一个共享的低维隐藏向量  $c_t^{KV}$，维度通常很小
    - 在自回归解码期间，**显存中只需缓存这个低维隐藏向量以及 RoPE 相关的解耦位置向量**，不需要显式缓存解压后的完整 Key/Value 矩阵。
    - 相比 GQA，MLA 能将每个 Token 的 KV Cache 占用进一步压缩数倍以上（相比 MHA 通常达 80%~90%+ 的显存缩减），使得 105B 在长文本、高并发场景下能跑出远高于 GQA 的吞吐量。

![](../img/6f93bb13515147ea.png)

_图 12 ：105B Sarvam（使用 MLA）与 30B Sarvam（使用 GQA）以及使用普通 MHA 的总 KV 缓存大小对比。_



## 多头潜在注意力 (MLA)
> [缓存与效果的极限拉扯：从MHA、MQA、GQA到MLA](https://spaces.ac.cn/archives/10091)
>

GQA 虽然缩小了 KV 体积，但当压缩倍率过高（退化为 MQA，$n_{kv}=1$）时，模型表达能力会明显下降。DeepSeek-V2/V3 提出的 **MLA（Multi-Head Latent Attention）** 换了一条思路：**不再缓存高维的 K 和 V，而是缓存极低维的联合潜向量**`<font style="color:rgba(0, 0, 0, 0.9);">c_kv</font>`**，并在需要时重建可用状态 **`**<font style="color:rgba(0, 0, 0, 0.9);">k/v</font>**`**。**

```plain
传统 GQA-8:
  K, V 维度: 2048 (每个头 256 维 × 8 组)
  KV Cache: 每个 token 存 2048 个参数

MLA:
  K, V → 压缩到潜空间 → 576 维 (或 512 维)
  KV Cache: 每个 token 只存 576 个参数
  ↓
  压缩率 ≈ 72%，推理显存大幅下降
```

![图 13 ：与 GQA 不同，MLA 并非通过对头进行分组来降低 KV 成本。它通过缓存压缩的潜在表示来降低成本。请注意，它也应用于查询，为简单起见未显示](../img/2c7ea50c0b21e6fe.png)



主要围绕三个部分展开：**低秩联合压缩（写入缓存）**、**解耦旋转位置编码（Decoupled RoPE）**，以及**推理期矩阵吸收（Weight Absorption）**。

设输入隐状态为 $h_t \in \mathbb{R}^{d}$，注意力头数为 $n_h$，单头维度为 $d_h$。

### 低秩压缩与生成（写入 KV Cache）
MLA 不直接投影出高维的 $K$ 和 $V$，而是先将 $h_t$ 压缩为一个极低维的联合潜向量  $c_t^{KV} \in \mathbb{R}^{d_c}$（通常 $d_c \ll n_h d_h$）：

$c_t^{KV} = W^{DKV} h_t$

在需要计算完整多头表示时，通过升维矩阵 $W^{UK}, W^{UV} \in \mathbb{R}^{n_h d_h \times d_c}$ 还原（其中 $C$ 部分表示不带位置编码的内容分支）：

$k_t^C = W^{UK} c_t^{KV}, \quad v_t^C = W^{UV} c_t^{KV}$

_(注：为了减少训练期激活值显存，Query 侧通常也做类似的低秩压缩：_ $c_t^Q = W^{DQ} h_t$_，_ $q_t^C = W^{UQ} c_t^Q$_)_。

---

### 解耦 RoPE（解决位置编码与矩阵吸收的冲突）
<u>如果直接对还原后的 </u> $k_t^C$<u> 施加旋转位置编码矩阵 </u> $R_t$<u>，在计算注意力分数 </u> $q_t^\top R_t^\top R_j k_j$<u> 时，相对位置矩阵 </u> $R_{j-t}$<u> 会夹在 </u> $W^{UQ}$<u> 和 </u> $W^{UK}$<u> 中间，导致两个投影矩阵无法在推理期提前合并。</u>

为此，MLA 将携带位置信息的维度剥离出来，单独计算一组极窄的向量（单头维度为 $d_h^R$，且所有头共享同一个 $k_t^R$）：

$q_t^R = \text{RoPE}(W^{QR} c_t^Q), \quad k_t^R = \text{RoPE}(W^{KR} h_t)$

最终用于注意力计算的完整 Query 和 Key 由两部分拼接（Concat）而成：

$q_t = \begin{bmatrix} q_t^C \ q_t^R \end{bmatrix}, \quad k_t = \begin{bmatrix} k_t^C \ k_t^R \end{bmatrix}$

+ **显存实际缓存内容**：每个 token 仅需存入 $\left\{ c_t^{KV}, k_t^R \right\}$，总维度为 $d_c + d_h^R$（例如 DeepSeek-V3 中为 $512 + 64 = 576$ 维，远小于标准 MHA 的 $128 \times 128 \times 2 = 32768$ 维）。

:::info
后续 Kimi K3 的 **Gated MLA（门控多头潜变量注意力）**升级；门控用学习得到的系数调节注意力输出。紧凑路径保存 512 维潜变量和参与  $QK^{\mathsf T} \$ 点积的 64 维额外分支。Kimi K3 的全部 MLA 层采用 **NoPE**（No Position Encoding），查询和键都不施加 RoPE，位置信息由 **KDA** 层（第 2.3.4 节）的递推门控与衰减提供；参考实现仍投影并缓存这 64 维分支，只是不对它做旋转，所以每个 token 保存  $512+64$ 维。

:::

---

### 推理期矩阵吸收（免还原计算路径）
在 Decode 阶段，为避免把 $c_j^{KV}$ 升维还原成巨大的多头 $k_j^C, v_j^C$，MLA 利用矩阵乘法结合律重组计算顺序：

**（1）注意力分数计算（吸收 ** $W^{UK}$**）**

第 $i$ 个注意力头的点积拆分为“内容项 + 位置项”：

$q_{t,i}^\top k_{j,i} = (q_{t,i}^C)^\top k_{j,i}^C + (q_{t,i}^R)^\top k_j^R$

将内容项展开并调整括号位置（将 $W_i^{UK}$ 吸收到 Query 侧）：

$q_t^\top k_j = (h_t^\top W^{UQ}) (W^{UK} c_j^{KV})^\top = \underbrace{(h_t^\top W^{UQ} W^{UK})}_{\tilde{q}_t^\top \text{（在线计算当前步）} } c_j^{KV}$

这样，历史序列中的所有潜向量 $c_j^{KV}$ 可以直接与吸收后的 $\tilde{q}_{t,i}^C$ 做内积，无需在显存中展开 $K$。

**（2）注意力输出计算（吸收 ** $W^{UV}$**）**

设注意力权重为 $\alpha_{t,j,i}$，第 $i$ 个头的输出加权和原本为 $o_{t,i} = \sum_j \alpha_{t,j,i} (W_i^{UV} c_j^{KV})$。提取公共矩阵 $W_i^{UV}$ 后，直接合并进最终的输出投影矩阵 $W^O$ 中：

$u_t = \sum_{i=1}^{n_h} W_i^O o_{t,i} = \sum_{i=1}^{n_h} \underbrace{(W_i^O W_i^{UV})}_{\tilde{W}_i^O \text{（权重可离线合并）} } \left( \sum_j \alpha_{t,j,i} c_j^{KV} \right)$

通过这两步吸收，整个 Decode 阶段从 HBM 读出 $c_j^{KV}$ 后直接参与乘加，彻底消除了中间多头 KV 张量的显存占用与访存开销



### 核心代码
+ mla.py
+ mla_with_rope_kvcache.py

![](../img/26967c689757393c.png)



### Q&A
Q1：相较与MHA而已，MLA 只是在MHA之前多了一些对 qkv的处理，为什么长上下文推理会变的更高效？

:::info
A：KV Cache变小了。具体来说，我们只需要缓存一个较短的 $c_t^{K V}$向量，而不是 $k_t^C$ 和 $v_t^C$ 。用白话说就是缓存长的变成缓存短的，缓存两个变成缓存一个。

:::

Q2：位置编码信息RoPE为什么单独编码？

:::info
A：根本原因在于：**RoPE 的旋转位置编码与 MLA 推理阶段的核心加速手段——“权重吸收（Weight Absorption）”在数学上不可调和。不兼容**

:::

:::info
**MLA 的点积计算为：**

$q_t k_j^T = q_t (c_j^{KV} W^{UK})^T = q_t (W^{UK})^T (c_j^{KV})^T = \underbrace{(q_t (W^{UK})^T)}_{\tilde{q}_t} (c_j^{KV})^T$

我们可以提前把上投影矩阵 $W^{UK}$ 吸收到当前的 Query 中（算出 $\tilde{q}_t$），然后直接让 $\tilde{q}_t$ 与低维隐变量 $c_j^{KV}$ 做点积。缓存只需保存低维的 $c^{KV}$，计算量也极小。



**如果直接对 Key 加 RoPE 会发生什么？**

$k_j = \text{RoPE}(c_j^{KV} W^{UK}, j) = (c_j^{KV} W^{UK}) R_j$

此时两者的点积为：

$q_t k_j^T = (q_t R_t) \left( (c_j^{KV} W^{UK}) R_j \right)^T = q_t R_t R_j^T (W^{UK})^T (c_j^{KV})^T$

**由于旋转矩阵 ** $R_j$** 夹在了解压矩阵 ** $W^{UK}$** 的右侧，且每个历史 token 的位置 ** $j$** 都不同，导致矩阵乘法无法交换结合**



**为了既保留低秩压缩与权重吸收，又拥有 RoPE 优良的外推能力与相对位置建模能力，将打分直接拆解为两部分的相加：**

$\text{Score}_{t, j} \propto \underbrace{(q_{t}^{NOPE} (W^{UK})^T) (c_j^{KV})^T}_{\text{内容打分（矩阵吸收计算）} } + \underbrace{(q_{t}^{PE} R_t) (k_j^{PE} R_j)^T}_{\text{相对位置打分（极低维共享计算）} }$

:::

Q3：为什么对于查询向量q，也要进行潜向量的计算？

:::info
A：将Q的输入也改为了低秩投影形式（潜向量），这与减少KV Cache无关。个人认为主要是为了特征的对齐，如果只对键 k 和值 v 进行潜在向量计算，而忽略查询 q，会导致 q 和 k、v 的特征空间不一致，影响注意力机制的效果。在注意力机制中，q、k、v是平等的输入，对它们进行相同的潜在向量计算可以保持模型的对称性和一致性。

:::

Q4：q和k的位置编码维度不一样，那么rope的维度是否一样

:::info
**RoPE 的隐藏层特征维度 ** $d_{rope}$** 在 ** $Q$** 和 ** $K$**之间必须且完全一致**，只是在注意力头数量上， $Q$是多头， $K$是共享单头。

+ Query 的位置向量：`<font style="color:rgba(0, 0, 0, 0.9);">[bsz, n_heads, seq_len, d_rope]</font>`（每个头独立投影出各自的 $q^{PE}$）
+ Key 的位置向量：`<font style="color:rgba(0, 0, 0, 0.9);">[bsz, 1, seq_len, d_rope]</font>`（单头共享，所有注意力头共用一个$k^{PE}$）

:::

```python
q_rope:    [bsz,  n_heads,  seq_len_q,  d_rope]
k_rope:    [bsz,     1,     seq_len_k,  d_rope]
                       ↓ (通过 expand 广播)
k_rope:    [bsz,  n_heads,  seq_len_k,  d_rope]

点积得分:   q_rope @ k_rope.T 
         → [bsz,  n_heads,  seq_len_q,  seq_len_k]
```

Q5：MLA并行参数分配、张量并行细节和通信

:::info
**切分方案A**

1. 先说down 参数矩阵， Wk_down ( d x c ), 如果按照c切分，每个GPU 存储 wk_down_shard (d x c'), 输出 h(l,d) -> C(l, c')
2. up 矩阵，wk_up (c x d), 按照c切分, 每个gpu存储 wk_up_shard(c' x d) ，每个GPU输出   C(l, c') x  (c', d) -> K(l, d)

这里就有问题K在每个GPU上都是满头的， 重新切分：

**切分方案B**

1. 先说down 参数矩阵， Wk_down ( d x c ), 如果按照c切分，每个GPU 存储 wk_down_shard (d x c'), 输出 h(l,d) -> C(l, c')
2. 将每个 C(l, c') 分发给其他GPU， 那么每块GPU都有完整的 C(l, c)， # 考虑到c‘是非常小量的, 比如c是64， c‘是8
3. up 矩阵，wk_up (c x d), 按照d切分,  每个gpu存储 wk_up_shard(c x d'), 每个GPU输出 C(l, c) x  (c, d') -> K(l, d')

所以这样，每个头独立存在各GPU上，那么就可以head-parallel算 多头注意力了。

+ 待分析， 上述未分析是否backward通信友好

依次类推可以设计出MLA的tensor parallel架构

:::



## 滑动窗口注意力 (SWA)
滑动窗口注意力通过限制每个 token 仅关注前方固定窗口内的邻近 token，利用环形缓冲区实现 KV Cache 的恒定显存占用，从而将注意力计算复杂度从平方级降至线性 $O(N) \$，大幅降低了长上下文推理的计算与内存开销。

![常规注意力是全局注意力，而滑动窗口注意力是局部注意力。全局注意力让每个 token 都能看到完整的前缀；SWA 只关注其前方固定窗口内的 token](../img/a77fe92ac71d7a6b.png)

如上图右侧为**滑动窗口注意力**（SWA），每个 token 只关注其前方固定大小（如 $W=4 \$）的邻近 token。随着序列向后生成，窗口不断向右滑动，将注意力计算复杂度降至线性的 $O(N \times W) \$。

### 以 Gemma 3 作为参考点
Gemma 3 仍然是最近最清晰的 SWA 示例之一，因为它很容易与 Gemma 2 进行比较。Gemma 2 已经使用了一种混合注意力设置，局部层与全局层的比例为 1:1 ，并具有 4096 个 token 的窗口。Gemma 3 将这一比例进一步推至 5:1 ，并将窗口大小减小到 1024。

> + Gemma 3 和 Xiaomi 使用 5:1 的局部到全局模式。
> + OLMo 3 和 Arcee Trinity 使用 3:1 的模式。
> + Xiaomi 还使用 128 的窗口大小，这比 Gemma 的 1024 小得多，因此也更加激进。
>

关键发现并不在于局部注意力更便宜，因为这已经是众所周知的。从 Gemma 3 的消融研究中得出的更有趣的结论是，较小的窗口和更激进的局部与全局比例对困惑度的影响微乎其微。

![](../img/4e51712e3614d276.png)



## 稀疏注意力
GQA/MLA 可以让单个 token 缓存变小，但只要执行全序列注意力（Full Attention），单步访存量仍随上下文长度呈 $O(S)$ 线性增长。对于必须保留超长上下文召回能力的任务（如 1M 上下文大海捞针），全量扫描 HBM 带宽开销过大。

现代大模型的稀疏注意力（Sparse Attention）不再局限于早期（如 Sparse Transformer、Longformer）依赖人工死板预设的静态几何掩码（如固定步长），也突破了滑动窗口注意力（SWA）只能死板关注局部邻近窗口的局限，而是演进为“动态内容感知”与“硬件对齐”的工程化架构。最大优点是在上下文长度变大时降低推理成本。

### vs 滑动窗口注意力
选取 token 子集的方式是与滑动窗口注意力的主要区别：

+ SWA 的关注范围：仅固定大小的局部邻近窗口。
+ DeepSeek 稀疏注意力：全局范围内动态检索最相关的 Top-k 个 token

![与滑动窗口注意力类似，DeepSeek 稀疏注意力也将每个 token 限制在先前 token 的一个子集内，只不过它没有通过固定的局部窗口来实现这一点](../img/379a2568ee43e522.png)

### DeepSeek NSA
> [~~小冬瓜AIGC：【手撕NSA】DeepSeek新作-原生稀疏注意力-超长文(附代码)~~](https://zhuanlan.zhihu.com/p/24841366485)
>

DeepSeek 提出的硬件友好型原生稀疏架构，通过三条并行分支捕捉不同粒度的上下文特征，最后由可学习门控进行融合：

+ **压缩分支（Compression）**：将历史 Token 按固定大小的块（Block）进行聚合压缩（如 MLP 映射），生成少量粗粒度摘要 Token，低成本扫视全局大意。
+ **选择分支（Selection）**：利用压缩分支的注意力得分作为重要性代理指标，在全部历史块中动态筛选出得分最高的 **Top-k 个块**，对其内部原始 Token 进行细粒度精算。
+ **滑窗分支（Sliding Window）**：固定关注当前位置前方的局部邻近窗口，确保局部语法和短距离依赖无损。

![](../img/2df482d69c45bc0e.png)

+ **硬件对齐**：以块（Block）为最小选择单位而非离散的单个 Token，完美契合 GPU Tensor Core 的分块矩阵乘法（Tiling）和连续显存加载。

### Kimi MoBA（Mixture of Block Attention，块注意力混合）
由月之暗面（Moonshot AI）提出，借鉴了 MoE（混合专家）的路由思想：

+ **核心机制**：将长上下文切分为多个历史块，每个块视作一个“专家”。当前 Query 通过轻量级门控网络计算与各块摘要特征（如块内 Key 的均值池化）的匹配度，动态路由至最相关的 **Top-k 个历史块**计算注意力（同时强制保留当前块以维持因果性）。
+ **模式无缝切换**：由于底层共享同一套权重参数，MoBA 支持在推理时根据任务难度在“全量注意力模式”与“稀疏注意力模式”之间动态切换。

![](../img/62a652df78f5bd70.png)

### DSA（DeepSeek Sparse Attention）
> [小冬瓜AIGC：【手撕 DSA】 DeepSeek-V3.2 的 Sparse Attention 比 NSA 好在哪？](https://zhuanlan.zhihu.com/p/1957032283270812718)
>

DeepSeek Sparse Attention（DSA） 是 DeepSeek 在 V3.2-Exp 等长上下文模型中引入的核心注意力优化架构。先利用轻量级索引器计算粗粒度相关性，仅筛选出 Top-K 个最相关的历史 token，再从 HBM 中按需读取这些稀疏块进行精确注意力计算，将访存复杂度从 $O(S)$ 降至亚线性甚至常数级。

```plain
DSA 稀疏注意力:
  Q → Lightning Indexer(FP8) → 筛选出 top-k 个最相关 token
  → 只对这些 token 做注意力 → Softmax → 加权求和
  复杂度: O(L × k), k=2048 ≈ O(L) (线性！)
```

1. **第一步：闪电索引器（Lightning Indexer）**
    - 采用极速且轻量化的 FP8 计算，采用简化的多头点积结构，使用 `ReLU` 代替昂贵的 `Softmax` 来生成 logits 得分，无需访问完整的 Value 向量，快速为当前 Query Token 与全部历史 Token 的相关性打分（得分条）。
2. **第二步：topk-token 选择器**
    - 根据索引器打出的分数，直接选出相关性最高的 **Top-k** 个历史 token，将那些与当前内容不相关的 Token（未选中）Mask 掉。
3. **第三阶段：细粒度主注意力 (Sparse MLA/MQA)**：
    - 针对选中的高亮 Token，基于 **MLA（多头潜在注意力）的 MQA 模式**仅加载这 $k$ 个压缩后的潜在 KV 向量进行精算，大幅降低了 KV Cache 显存与访存开销。



![](../img/c2242ec791c46891.png)

### 优缺点
+ **性能与成本收益**：在 128K 等超长上下文场景下，DSA 能够削减约 70% 的冗余注意力计算，将推理延迟与 API 成本降低 50% 左右，同时在长文档检索（RAG）、代码库全局分析等任务上几乎无损甚至优于全量注意力（过滤掉了无关噪音的干扰）。
+ **局限性（适用边界）**：对于信息密度极高、几乎每个 token 都强耦合的任务（如超长多步形式化数学证明、全局精确词频统计），Top-k 截断仍可能存在信息筛选偏差，因此通常需要保留全量注意力的切换能力作为兜底。



## 门控注意力 (Gated)
**Gated attention **在输出投影之前，对**缩放点积注意力（SDPA）**输出应用逐元素门控机制，用于消除 Attention Sink 并增强非线性表达能力：

$Y = \text{SDPA}(Q, K, V) \odot \sigma(X W_g)$

+ 其中$\sigma$ 是 `<font style="color:#000000;">sigmoid</font>` 函数，$W_g$ 是要学习的门投影矩阵，$\odot$表示逐元素乘法
+ 门控输出再通过输出矩阵  $\mathbf{W}^O$投影以产生最终输出。
+ Attention Sink 现象：某些 token（如句首 token）往往会吸引过多注意力，门控机制可以抑制这种现象。减少使训练不稳定的大激活，**稳定训练并减少loss尖峰**

门控并没有改变原本 Attention 的存储和访问方式，底层依然依赖标准的 **GQA / MHA KV Cache**。

![](../img/d614b4153169334d.png)



## 线性注意力（Linear）
最近线性注意力机制的复兴，旨在提升大型语言模型的效率。

**线性注意力（Linear Attention）**是突破标准 Softmax 注意力 $O(L^2) \$ 计算复杂度与随序列长度线性膨胀的 KV Cache 显存瓶颈的核心路线。其核心思想是**去掉非线性的 ** $\exp(\cdot)$** 归一化，利用矩阵乘法结合律，将注意力机制重构成一种带有“隐藏状态矩阵（State Matrix）”的循环神经网络（RNN）**，从而在训练时保持并行计算，在推理时实现每步  $O(1)$** 复杂度与恒定显存**。

> 从基础线性注意力到 **Gated DeltaNet**，再到 **KDA（Kimi Delta Attention）**，本质上是一部不断强化“状态矩阵记忆容量与精准遗忘更新能力”的演进史。
>

### 数学本质与演进
#### 标准注意力与二次成本
标准缩放点积注意力的矩阵计算公式为：

$\text{Attention}(\boldsymbol{Q}, \boldsymbol{K}, \boldsymbol{V}) = \text{softmax}\left(\frac{\boldsymbol{Q}\boldsymbol{K}^T}{\sqrt{d} }\right)\boldsymbol{V}$

对于序列中的第 $t$ 个查询向量 $\boldsymbol{q}_t \in \mathbb{R}^{d}$，其自回归输出 $\boldsymbol{o}_t \in \mathbb{R}^{d}$ 的逐项求和形式为：

$\boldsymbol{o}_t = \frac{\sum_{i=1}^{t} \exp\left(\frac{\boldsymbol{q}_t^T \boldsymbol{k}_i}{\sqrt{d} }\right) \boldsymbol{v}_i}{\sum_{i=1}^{t} \exp\left(\frac{\boldsymbol{q}_t^T \boldsymbol{k}_i}{\sqrt{d} }\right)}$

**核心瓶颈： **由于非线性指数核 $\exp\left({\boldsymbol{q}_t^T \boldsymbol{k}_i}\right) \$ 无法拆分为独立关于 $\boldsymbol{q}_t$ 和 $\boldsymbol{k}_i$ 的乘积，无法提前聚合历史状态。自回归推理时必须缓存所有历史的 $\boldsymbol{k}_i$ 和 $\boldsymbol{v}_i$（即 KV Cache），导致全序列计算复杂度为 $\mathcal{O}(N^2 d)$，单步 Decode 的访存复杂度和显存占用随序列长度 $N$ 呈 $\mathcal{O}(N d)$ 线性增长。

#### 线性注意力（Linear Attention）的核函数近似
最早的一篇是 2020 年的《[Transformers are RNNs: Fast Autoregressive Transformers with Linear Attention](https://arxiv.org/abs/2006.16236)》论文，研究人员在其中近似了注意力机制：

$\text{Attention}(\boldsymbol{Q}, \boldsymbol{K}, \boldsymbol{V}) = \text{softmax}\left(\frac{\boldsymbol{Q}\boldsymbol{K}^T}{\sqrt{d} }\right)\boldsymbol{V} \approx \phi(\boldsymbol{Q})\left(\phi(\boldsymbol{K})^T \boldsymbol{V}\right)$

这里，φ（·）是一个核特征函数，设置为  $\phi(x) =\text{elu}(x)+1$。

将相似度近似为内积  $\phi(q_t)^\top \phi(k_i)$，分子部分利用**矩阵乘法结合律**改写.......

$\text{Attention}(\boldsymbol{Q}, \boldsymbol{K}, \boldsymbol{V}) \approx \frac{\phi(\boldsymbol{Q})\left(\phi(\boldsymbol{K})^T \boldsymbol{V}\right)}{\phi(\boldsymbol{Q})\left(\phi(\boldsymbol{K})^T \mathbf{1}\right)}$

_(注：简化省略归一化分母时，即写作 _ $\phi(\boldsymbol{Q})\left(\phi(\boldsymbol{K})^T \boldsymbol{V}\right)$_)_

**复杂度降维：** 这种近似计算十分高效，因为它避免了显式计算  $n \times n$ 次注意力矩阵  $QK^T$，不再执行所有成对 Token 交互（这会消耗  $\mathcal{O}(N^2)$ 的时间和显存）。通过先计算  $\phi(\boldsymbol{K})^T \boldsymbol{V} \in \mathbb{R}^{d \times d}$，计算复杂度从  $\mathcal{O}(N^2 d)$ 骤降至  $\mathcal{O}(N d^2)$。当序列长度  $N \gg d$（例如  $N = 128\text{k}, d = 128$）时，带来了数量级的吞吐提升。

![](../img/762bba6484045e92.png)

#### 早期线性注意力的局限性
然而，Linear attention 并未真正获得广泛支持，在很长一段时间内并未成为主流大模型的标配，原因在于：

1. **精度掉点明显：** 去除 Softmax 的锐化（Sharpening）特性后，注意力分布变得过于平滑（低熵聚焦能力丧失），在需要精准检索长距离细节（如 Needle-in-a-Haystack 大海捞针、复杂推理）的任务上显著弱于标准 Softmax Attention。
2. **数值不稳定：** 分母累加项  $\sum \phi(\boldsymbol{k}_i)$ 在长序列下容易出现数值下溢（除以接近 0 的数导致梯度爆炸）或无限累积。

(注：随着 **门控机制（Gating）** 与 **Delta Rule（增量更新规则）** 的引入，现代线性注意力变体——如 **Gated DeltaNet**、**Mamba-2** 以及 **Kimi Linear（KDA）**——已成功突破上述精度瓶颈，通过与全注意力层按比例混合（Hybrid Attention），正式进入现代超大规模开放权重推理模型的生产架构中。)

#### 状态递推形式（推理期 Decode）与工程修正
状态递推形式（**前缀和**状态压缩）

在自回归 Decode 阶段，引入两个随时间步  $t$ 累加的固定大小状态变量——分子状态矩阵  $\boldsymbol{S}_t \in \mathbb{R}^{d \times d}$ 和 分母状态向量  $\boldsymbol{z}_t \in \mathbb{R}^{d}$：

$\boldsymbol{S}_t = \boldsymbol{S}_{t-1} + \phi(\boldsymbol{k}_t)\boldsymbol{v}_t^T, \qquad \boldsymbol{z}_t = \boldsymbol{z}_{t-1} + \phi(\boldsymbol{k}_t)$

第 $t$ 步的输出即可通过 $\mathcal{O}(d^2)$ 的状态查询直接得出（初始状态 $\boldsymbol{S}_0 = \mathbf{0}, \boldsymbol{z}_0 = \mathbf{0}$）：

$\boldsymbol{o}_t = \frac{\phi(\boldsymbol{q}_t)^T \boldsymbol{S}_t}{\phi(\boldsymbol{q}_t)^T \boldsymbol{z}_t}$

**Output Normalization** 修正（现代工程标配）

直接除以标量分母 $\phi(\boldsymbol{q}_t)^T \boldsymbol{z}_t$ 在低精度（FP16/BF16）推理中极易因分母趋近于零而引发数值崩溃。现代线性注意力（如 RetNet、Lightning Attention、Gated DeltaNet）普遍在计算时不再保留分母累加项 $\boldsymbol{z}_t$，而是直接在特征维度上套一层归一化（RMSNorm 或 GroupNorm）：

$\boldsymbol{o}_t = \text{RMSNorm}\left(\phi(\boldsymbol{q}_t)^T \boldsymbol{S}_t\right) \quad \text{或} \quad \boldsymbol{O} = \text{GroupNorm}\left(\phi(\boldsymbol{Q})\left(\phi(\boldsymbol{K})^T \boldsymbol{V}\right)\right)$



**工程意义**：无论上下文拉长到 100 万还是 1000 万 Token，历史信息全部被外积累加压缩进固定大小的矩阵  $S_t \in \mathbb{R}^{d_k \times d_v}$ 中。推理期无需存储不断膨胀的历史 Key/Value 序列，单步 Decode 的显存占用与计算延迟严格恒定（ $\mathcal{O}(1)$），彻底消除了长文本推理的 Memory-Bound（访存墙）瓶颈。

### Gated DeltaNet：门控遗忘 + 增量纠错（Delta Rule）
⚠️早期线性注意力单纯做累加 $S_t = S_{t-1} + k_t v_t^\top$ 存在两个严重问题：

1. **有去无回（只加不减）**：状态矩阵容量有限（最多只能正交存储 $d_k$ 组键值对），随着序列变长，旧信息不断堆积导致状态饱和、新旧特征互相覆盖（记忆碰撞）。
2. **缺乏选择性遗忘**：无法像人类或 Softmax 注意力那样，在遇到新上下文时主动清空过时的局部状态。

为了解决上述痛点，Qwen3-Next 提出了 **Gated DeltaNet**，将“门控衰减（Gating）”**与经典的**“增量学习法则（Delta Rule）”融合进状态更新方程中。



**核心状态更新公式**

$S_t = \alpha_t S_{t-1} - \beta_t (\alpha_t S_{t-1} k_t - v_t) k_t^\top$__

这一公式精妙地协同了两种互补的记忆管理机制：

1. **全局门控衰减（** $\alpha_t \in (0, 1)$
    - $\alpha_t$ 是一个与当前输入相关的标量遗忘门。当遇到话题切换或段落结束时， $\alpha_t \to 0$，可快速对整个状态矩阵 $S_{t-1}$ 进行指数级衰减清空，腾出记忆空间。
2. **精确键值覆写（Delta Rule，** $(I - \beta_t k_t k_t^\top)$**）**：
    - **原理**：在写入新值 $v_t$ 之前，先用当前的键 $k_t$ 去查询旧记忆矩阵 $S_{t-1}$ 中原本存储的旧值 $\hat{v}_{old} = S_{t-1} k_t$，计算两者的残差（误差） $(v_t - \hat{v}_{old})$，再以学习率 $\beta_t \in (0, 1)$ 沿着 $k_t$ 方向进行**精确替换（擦除旧值 + 写入新值）**，而不是盲目累加。
    - **收益**：当同一个 Key（如某个变量名或实体）在长文中多次更新状态时，Delta Rule 能够精准覆盖旧值，避免正交容量被重复键耗尽，在“联想召回（Associative Recall）”任务上表现远超纯门控线性模型（如 Mamba-2、GLA）。

---

### KDA（Kimi Delta Attention）：通道级细粒度门控的终极进化
**KDA** 是月之暗面在 **Kimi Linear / K3** 架构中提出的核心线性注意力算子。它直击了 Gated DeltaNet 在超大规模长上下文推理中的一个隐蔽瓶颈：**门控粒度过于粗糙**。

> Gated DeltaNet 的局限：标量门控（Scalar Gating）
>
> 在 Gated DeltaNet 中，每个注意力头的遗忘因子 $\alpha_t$ 是一个**标量**（或头级标量）。这意味着**同一时刻，整个状态矩阵的所有**特征通道的记忆衰减速度被迫一致。
>

**KDA 的核心创新：细粒度通道级门控（Fine-Grained Channel-Wise Gating）**

KDA 将标量门控 $\alpha_t$ 升级为**与特征维度对齐的向量门控 ** $\text{Diag}(\alpha_t)$（即每个特征通道拥有独立的可学习遗忘率）：

$S_t = \text{Diag}(\alpha_t)  S_{t-1} - \beta_t (\alpha_t S_{t-1} k_t - v_t) k_t^\top$__

+ **隐式位置编码与 NoPE 协同**：由于 KDA 的通道级衰减门自带丰富且多尺度的相对位置衰减偏置，Kimi Linear 在与全量注意力（MLA）做 `3:1` 混合时，得以彻底移除全量层的 RoPE（采用 **NoPE**），消除了长上下文外推时的位置编码衰减问题。

---

### 三者核心机制横向对比
| 维度 | 基础线性注意力 (Linear Attention) | Gated DeltaNet | KDA (Kimi Delta Attention) |
| --- | --- | --- | --- |
| **状态更新核心** | 纯外积累加： $S_t = S_{t-1} + k_t v_t^\top$ | **标量遗忘 + Delta 纠错擦写** | **通道级向量遗忘 + Delta 纠错擦写** |
| **遗忘控制粒度** | 无遗忘（只增不减） | **头级标量（Head-wise Scalar）** | **通道级向量（Channel-wise Diagonal）** |
| **旧记忆覆写能力** | 弱（易发生记忆碰撞饱和） | **强**（通过 $I - \beta_t k_t k_t^\top$ 精准替换旧值） | **极强**（精准替换 + 多时间尺度独立衰减） |
| **底层矩阵结构** | 秩-1 累加 | 标量缩放 + 秩-1 修正 | **DPLR（对角加低秩）分块并行** |
| **典型应用模型** | 早期 Performer / Linear Transformer | **Qwen3-Next**（3:1 混合 GQA） | **Kimi K3**（3:1 混合 NoPE MLA） |


:::info
### 为什么Linear训练时能“保持并行计算”？
传统 RNN 必须按时间步串行推进，训练吞吐极低。

线性注意力**的解法（矩阵形式 / 分块并行）**：在训练阶段，整条长度为  $L$ 的序列直接**一次性全部输入**。此时模型不按步维护隐藏状态  $S_t$，而是直接利用等效的全局矩阵乘法一次性算出所有位置的输出：

$O = \left( (Q K^\top) \odot M \right) V$

_对于带门控的 Gated DeltaNet / KDA，则通过 __**Chunkwise Parallel 分块并行算法**__，将长序列切分成若干长度为 _ $C=64$_ 的小块，块内用大矩阵乘法 GEMM 喂饱 GPU Tensor Core，块间做极短的扫描)_。块内并行借助 **WY 表示法**，块内所有 Token 的并行输出和状态累积可以直接转化为标准的  $64 \times d$** 级别的稠密矩阵乘法（GEMM）**，直接跑在 GPU Tensor Core 上，将 MFU 提升至与 FlashAttention 持平的水平。

:::



### 补充：Lightning Attention ([MiniMax-M1](https://arxiv.org/abs/2506.13585))
> Lightning Attention 是如何克服传统线性注意力机制需要累加求和的缺陷的？ [https://www.zhihu.com/question/9740764576/answer/80735153803](https://www.zhihu.com/question/9740764576/answer/80735153803)
>

Lightning Attention 正是为了解决`<font style="color:rgba(0, 0, 0, 0.9);">cumsum</font>`这一瓶颈而提出。

它的目标不是改变 Linear Attention 的数学形式，而是优化其工程实现，使 GPU 能真正跑满。

**核心思想：Chunk-wise Parallel**

Lightning Attention 将整个序列划分成多个固定大小的 **Chunk**。

然后把计算拆成两部分：

+ **Chunk 内**：采用 Linear Attention 并行计算； 
+ **Chunk 间**：只维护 Chunk 级别的状态更新。 

这样：

+  大部分计算可以矩阵化； 
+ ** cumsum 不再作用于整个序列，而只发生在 Chunk 之间； **
+  循环次数显著减少。 

因此训练和推理速度都得到明显提升，同时整体复杂度仍保持 $O(n)$

![](../img/7a02cca59fb6e01b.png)

![](../img/4eb5d5f9dab1a80e.png)

chunkwise 过程可以用下图表示：  
![from https://sustcsonglin.github.io/blog/2024/deltanet-2/](../img/9f0e9abe90555afe.png)



**I/O-Aware 优化**

Lightning Attention 还借鉴了 **FlashAttention** 的 I/O-Aware 思想。

具体来说，

+ Lightning Attention 把这个前缀和的计算拆分成若干块(blocks)。将一个 Chunk 对应的输入数据从慢速存储(HBM)搬到高速存储(SRAM)里，在SRAM内完成矩阵乘法、累积、激活等计算； 然后再把Chunk 输出做一次累加并写回HBM中。这样可以显著减少显存访问次数，提高 GPU 利用率。

因此可以认为：

**Lightning Attention ≈ FlashAttention 在线性注意力上的工程化实现。**

它优化的是数据搬运，而不仅仅是计算公式。



**Lightning Attention 的优势**

相比传统 Linear Attention：

+  保持线性复杂度； 
+  大幅减少 cumsum 带来的串行瓶颈； 
+  GPU 利用率更高； 
+  长上下文吞吐量显著提升； 
+  在多数任务上性能接近甚至超过 Softmax Attention。 

因此，Lightning Attention 成为了 MiniMax 百万上下文模型的重要技术基础。



## 混合注意力架构 (Hybrid)
现代大模型为了打破标准 Softmax 全量注意力在百万级（1M+）长上下文下的算力与 KV Cache 显存墙，已经放弃了“全层同构单一注意力”的设计，全面转向**混合注意力（Hybrid Attention）架构**，用以弥补线性模型在状态容量有限时容易丢失细节的短板。

+ **分层交替配比**：将绝大多数层替换为高吞吐、恒定状态的**线性注意力层（如 Gated DeltaNet）或滑动窗口层**，仅每隔几层（例如按 3:1 或 7:1 的比例）保留一层**全注意力（GQA 或 MLA）**。
+ **双模态状态管理**：在推理引擎中，每个请求的状态由两部分组成——占据主体的**固定大小循环状态（Recurrent State）**，以及少数层按需增长的**全局 KV Cache**。这种设计在保持长程精确检索能力的同时，将长序列下的显存占用和 Decode 访存量压低了一个数量级。



### Gemma 3 / Mistral（SWA + Full Attention）
这是最成熟、工程落地最稳健的层间异构（Inter-Layer Hybrid）方案。

+ **核心结构**：将网络按固定比例交替堆叠（典型比例为 **3:1** 或 **5:1**）。绝大多数层使用窗口大小固定（如 4096 或 8192）的**滑动窗口注意力（SWA）**，仅在每隔 K 层插入一层无限制的**全量全局注意力**
+ **设计逻辑**：
    - **SWA 层**：处理局部句法与短距依赖，KV Cache 锁定为固定大小的环形缓冲区（Ring Buffer），单步显存与访存呈常数级 $O(W) \$。
    - **Global 层**：充当跨窗口的信息高速公路，打通长距离语义关联，防止多层滑窗传递带来的特征衰减。



### Qwen3-Next（3GDN + 1GQA）
Qwen3-Next 是首个采用**混合注意力**的接近旗舰级 LLM 的显著例子：

+ **核心结构**：Gated DeltaNet 和门控注意力块的 3:1 混合
+ **设计逻辑**：
    - 轻量级的 Gated DeltaNet 块承担了大部分长上下文的工作，并使内存增长比全注意力平缓得多。
    - 保留全局 GQA 注意力，弥补线性模型在状态容量有限时容易丢失细节的短板

后来的架构保留了相同的整体思路，但换成了其他的轻量级序列混合器，例如 Kimi Delta Attention 、Lightning Attention 或标准的 Mamba-2。

![](../img/af7d45cde43ca303.png)



### Kimi Linear（3KDA+1MLA）
Kimi Linear 是月之暗面在 Kimi K2（MLA + MoE）之后推出的**混合线性注意力架构**

Kimi Linear 延续了 Qwen3-Next/Qwen3.5 提出的 Hybrid Linear Attention 架构思想，不过，Kimi 对轻量层和重量层都进行了升级：<u>将 Gated DeltaNet 升级为 Kimi Delta Attention，将 Qwen3-Next 的 Gated Attention 替换为 Gated MLA</u>，进一步降低 KV Cache 和推理成本。 

+ **结构比例**：每 **3 层 KDA 线性注意力层 + 1 层无位置编码的全量注意力层（NoPE MLA）** 周期性交替堆叠。
+ **去位置编码设计（NoPE）**：全量注意力层刻意移除 RoPE 等显式位置编码，将局部顺序感知完全交给前面的 KDA 层处理（KDA 自带因果衰减隐式位置偏置），使全局层纯粹专注于跨百万 Token 的无偏语义检索（在 1M 上下文外推中无位置衰减）。
+ **收益**：在 1M 上下文下，KV Cache 显存占用直接削减 **75%**，Decode 阶段单 Token 推理吞吐提升高达 **6 倍**。

> Kimi K3 共 93 层，其中 69 个 KDA 层、24 个 MLA 层。
>



### MiniMax-01（7Lightning Attention+1MLA）
相比 Kimi，**MiniMax **选择了另一条路线。

它轻量层没有继续采用 DeltaNet，而是替换成 **Lightning Attention**；重量层放弃传统的 GQA，转而采用 **MLA。**

采用 **7:1** 混合比例（每 7 层 Lightning Attention 线性注意力 + 1 层标准 Softmax 注意力），原生支持 4M（400万）上下文窗口。<u>区别 Qwen、Kimi 总结：</u>

| 模型 | 线性 Attention | 重型 Attention |
| --- | --- | --- |
| Qwen3-Next | Gated DeltaNet | Gated Attention |
| Kimi Linear | Kimi Delta Attention | Gated MLA |
| **MiniMax-01** | **Lightning Attention** | **MLA** |


MiniMax 官方表示，这种混合架构设计重点优化的是**长上下文吞吐量**，在检索和推理任务上均优于纯 softmax 注意力模型。

![](../img/48cba3eebda7cb87.png)



### DeepSeek CSA 与 HCA
如果说 **DSA** 解决的是“从海量历史中精准挑出有用的 Token”，那么 **DeepSeek V4** 引入的 `**CSA**`**（Compressed Sparse Attention，压缩稀疏注意力）** 与 `**HCA**`**（Heavily Compressed Attention，重度压缩注意力）** 则是将这一思路推向 **<mark>1M（百万级）</mark>超长上下文**的终极工程形态。

为什么有了 DSA 还要做 CSA？

在 DSA 中，虽然主注意力只精算 Top-k 个 Token，但**闪电索引器依然需要对全部 L 个原始 Token 逐一打分**，且 KV Cache 依然按 1:1 比例存储每个历史 Token 的潜在向量。当上下文拉长到 **1,000,000（1M）** 时，1:1 的索引扫描和显存占用依然过于昂贵。

**CSA 的核心直觉是：“先合并压缩序列长度，再在压缩后的条目上做 DSA 稀疏检索”**：

+ **DSA 流程**：`原始 Tokens (1M) ──▶ 索引器全量打分 ──▶ Top-k 筛选 ──▶ 注意力计算`
+ **CSA 流程**：`原始 Tokens (1M) ──▶ 4:1 显著性压缩 (250K 条目) ──▶ 索引器打分 ──▶ Top-k (1024) 筛选 ──▶ 注意力计算`

CSA 与 HCA 的协同设计

在同一模型内部同时融合三种不同时间分辨率的注意力机制，且全部构建在 MLA（多头潜在注意力） 底座之上：

1. **短期无损滑窗**：保留最近 128 个 Token 的未压缩原始 KV，保证当前生成位置的局部精度。
2. **中期轻量压缩（CSA，**压缩率 $m=4$**）**：将历史 Token 按 4:1 显著性压缩后，再通过索引器动态筛选 Top-k（如 1024 个）条目进行精算。
3. **远期重度压缩（HCA，**压缩率 $m'=128$**）**：在交替层中将历史序列按 128:1 重度浓缩，对压缩后的极短序列做全量密集计算，保留全局宏观脉络。

![](../img/668111e652771515.png)



## FLA 开源库
[**Flash Linear Attention**](https://github.com/fla-org/flash-linear-attention)** (fla)** 是一个基于 PyTorch 和 Triton 开发的开源高效线性注意力计算库，旨在为新兴的序列模型架构（如线性/稀疏注意力、状态空间模型 SSM、混合大语言模型）提供硬件友好、平台无关的高性能实现。

主要特性

+ 丰富的线性注意力内核与模型（如 GLA、DeltaNet、Gated DeltaNet、KDA、Mamba 等）。
+ Triton 和 fused 模块提升内存与计算效率。
+ 与 Hugging Face `transformers` 集成，提供示例与基准工具。


