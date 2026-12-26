# Positional Embeddings

[https://magazine.sebastianraschka.com/p/understanding-positional-embeddings](https://magazine.sebastianraschka.com/p/understanding-positional-embeddings)

位置编码（Positional Encoding）是 Transformer 架构能够理解序列顺序的关键。从最初的绝对位置编码（Sin-Cos）到如今大语言模型标配的相对位置编码（RoPE）及其变体（YaRN），这一领域的演进非常迅速。

## 主流大模型位置编码
| **编码类型** | **核心机制与原理** | **经典模型** |
| :---: | :---: | :---: |
| Learned Positional Embedding | 将每个位置视为一个独立的 Token，通过可学习的 Embedding 矩阵映射位置向量。 | BERT, Roberta, GPT, **GPT2** |
| Sinusoidal | 利用不同频率的正弦和余弦函数生成固定的绝对位置向量，直接与词向量相加。 | **Transformer** (原版) |
| RoPE | 通过复数旋转矩阵对 Q 和 K 进行旋转，利用内积性质**以绝对位置的形式实现相对位置编码**。 | RoFormer, LLaMA, GLM，**Qwen**, Mistral |
| NTK-Aware   (位置插值与高频外推) | 将长序列的位置索引按比例压缩进原训练区间；**NTK** 则通过调整 RoPE 的旋转基频（Base），做到“高频外推、低频内插”。 | Code LLaMA, Qwen-7B, LLaMA-2-Long |
| YaRN   (Yet another RoPE extensioN) | NTK-aware 的拓展，结合温度缩放和NTK-by-parts插值技术，提升长文本外推能力 | **DeepSeek-V2/V3/R1**, **Qwen2/2.5** |
| NoPE | 完全移除显式的位置编码，依赖 Decoder-only 架构中的因果掩码 隐式推断位置信息。 | **Llama-4, SmolLM3, 学术前沿模型** |


许多前沿大模型开始采用 **NoPE + RoPE 混合层**（例如每 4 层使用 3 层 RoPE 捕捉局部精确位置，1 层 NoPE 负责全局长距离聚合），在降低 KV Cache 显存占用的同时进一步提升长文本性能。

## 绝对位置编码 absolute
### Learned Positional Embedding
最简单、最直接（但并非“最便宜”）的方法，直接通过可学习的Positional Embedding来编码位置信息。BERT就是这种方式，后续的一系列工作Roberta，**GPT2**等也都是采用这种方式。

为了说明在输入嵌入中使用显式、学习到的位置向量，我们以 GPT-2 为例。GPT-2 在训练过程中学习一张位置向量表。下图展示了这些向量在架构中的作用，

![GPT-2 在变压器块之前添加绝对位置信息，以紫色标示。](../img/b7dd66c7eeef53bd.png)

上图所示的位置嵌入层采用了与 token 嵌入层相同的实现方式，即它们具有完全相同的输出维度，因此所得输入向量可以相互相加。下面的代码摘录了 GPT-2 代码实现：

```python
class GPTModel(nn.Module):
    def __init__(self, cfg):
        super().__init__()
        self.tok_emb = nn.Embedding(cfg["vocab_size"], cfg["emb_dim"])
        self.pos_emb = nn.Embedding(cfg["context_length"], cfg["emb_dim"])
        self.drop_emb = nn.Dropout(cfg["drop_rate"])

        self.trf_blocks = nn.Sequential(
            *[TransformerBlock(cfg) for _ in range(cfg["n_layers"])])

        self.final_norm = LayerNorm(cfg["emb_dim"])
        self.out_head = nn.Linear(
            cfg["emb_dim"], cfg["vocab_size"], bias=False
        )

    def forward(self, in_idx):
        batch_size, seq_len = in_idx.shape
        tok_embeds = self.tok_emb(in_idx)
        pos_embeds = self.pos_emb(torch.arange(seq_len, device=in_idx.device))
        x = tok_embeds + pos_embeds  # Shape [batch_size, num_tokens, emb_size]
        x = self.drop_emb(x)
        x = self.trf_blocks(x)
        x = self.final_norm(x)
        logits = self.out_head(x)
        return logits
```

当然这个方案的问题也非常明显，不具备外推的性质。长度在预设定好之后就被固定了。



### Sinusoidal position encodings
这是 "Attention Is All You Need" 论文中最初提出的绝对位置编码。它通过不同频率的正弦和余弦函数生成固定的位置向量，直接**加**到词嵌入（Word Embedding）上。

![](../img/b4c95db5cec0fa6d.png)

具体来说，每个位置向量具有以下元素：

![](../img/a51e4a86eac930db.png)

_其中 m_ 表示位置，索引 $i$用于向量中的一对特征， $d$是词嵌入的维度。

---

这里，特征是位置矢量中的一个数字。例如，假设有一个小矢量（_d_<sub>model</sub>= 8），其元素编号为 0 到 7。我们将这些组合分为四对，i 从 0 到 3。

![每个特征对的正弦和余弦条目](../img/ffd84a55f9a97dee.png)

根据前面的公式， 位置 _m_ 处的角度 （随后输入正弦函数或余弦函数分别得到 $P_{m, 2}$或 $P_{m, 2+ 1}$）的计算方式如下：

![Figure 9 — angle and frequency](../img/f3865d3819469b1c.png)

计算结果如下：

![位置2上的四对正弦和余弦](../img/b65306e08bce7d84.png)

下图可视化了不同对的正弦和余弦计算，然后这些计算被收集成位置向量。

![Figure 11 — sinusoidal encoding采样正弦函数和余弦函数以形成位置向量](../img/7db64f76e1d7691a.png)

---

**Implementing Sinusoidal in PyTorch**

```python
import torch
import math

class SinusoidalPositionalEncoding(torch.nn.Module):
    def __init__(self, d_model, max_len=5000):
        super().__init__()
        
        # 创建一个 (max_len, d_model) 的矩阵
        pe = torch.zeros(max_len, d_model)
        
        # 生成位置索引: [0, 1, ..., max_len-1]
        position = torch.arange(0, max_len, dtype=torch.float).unsqueeze(1)
        
        # 计算分母中的频率项 (使用 log 空间计算以保持数值稳定性)
        div_term = torch.exp(torch.arange(0, d_model, 2).float() * (-math.log(10000.0) / d_model))
        
        # 偶数维度用 sin，奇数维度用 cos
        pe[:, 0::2] = torch.sin(position * div_term)
        pe[:, 1::2] = torch.cos(position * div_term)
        
        # 注册为 buffer，不是模型参数（不参与梯度更新），但在 state_dict 中
        self.register_buffer('pe', pe.unsqueeze(0))

    def forward(self, x):
        # x shape: [batch_size, seq_len, d_model]
        # 将位置编码直接加到输入 x 上
        x = x + self.pe[:, :x.size(1), :]
        return x

# 示例调用
d_model = 512
pos_enc = SinusoidalPositionalEncoding(d_model)
x = torch.randn(1, 64, d_model) # 模拟输入
output = pos_enc(x)
print(f"Sin-Cos output shape: {output.shape}")
```

### 小结
总结来说，下面的图12比较了我们迄今讨论的两种获取 绝对位置矢量的方法。

![Figure 12 — fixed vs learned positions图12：固定正弦和学习的绝对位置嵌入。](../img/170f08aa1e5086af.png)

---

## RoPE 相对位置编码
> 1. **苏神的《**[**Transformer升级之路：2、博采众长的旋转式位置编码**](https://kexue.fm/archives/8265)**》**
> 2. EleutherAI团队《[Rotary Embeddings: A Relative Revolution](https://blog.eleuther.ai/rotary-embeddings/)》
>

RoPE（Rotary Position Embedding，旋转位置编码）是苏神在 2021 年 [RoFormer](https://arxiv.org/abs/2104.09864) 论文中提出的，目前已成为 LLaMA、Qwen、DeepSeek、Mistral 等几乎所有现代大语言模型的标配。

它的核心思想极其优雅：**通过绝对位置编码的形式，实现相对位置编码的效果**——即对 Query 和 Key 向量按其绝对位置进行复数旋转，使得两者的内积仅依赖于它们的相对距离。

下图 14 展示了在相对较新的 MiniMax-M3 中 RoPE 应用的概况，其中 QK-Norm 在 RoPE 之前对查询和键进行了归一化。

![MiniMax-M3 对 attention 内的 qk 应用 RoPE](../img/4ad4b21e627359a6.png)

> 顺便说一句：MiniMax-M3 只旋转每个查询和键头的一部分，这种变体被称为“partial RoPE”，我们将在后文中详细介绍。
>

### 数学原理与核心推导
传统绝对位置编码（如 Sinusoidal 或 Learned）是在进入 Attention 之前将位置向量直接加到词嵌入上（ $x_m + p_m$），这会导致  $q_m^T k_n$ 展开后产生大量交叉项，无法纯粹体现相对距离  $m - n$。<mark>RoPE 则是在复平面上给向量做旋转，使得它们在计算注意力内积时，位置信息自动抵消并转化为只与相对距离相关的相位差。</mark>

<mark></mark>

**二维情况（复数几何视角）**

RoPE 最优美的地方在于其内积的平移不变性。我们要证明的是：两个向量 $q$ 和 $k$ 分别旋转了 $m\theta$ 和 $n\theta$ 后，它们的内积只与相对距离 $(m-n)\theta$ 有关。

假设向量是二维的 $\mathbf{q} = [q_0, q_1]^T$，我们可以将其看作复平面上的一个复数 $q_0 + i q_1$。根据复数乘法的几何意义，将向量逆时针旋转 $m\theta$ 角度，等价于乘以 $e^{im\theta}$：

$f(\mathbf{q}, m) = \mathbf{q} e^{im\theta}$

同理，位置 $n$ 的 Key 旋转 $n\theta$ 角度： $f(\mathbf{k}, n) = \mathbf{k} e^{in\theta}$。

计算两者的<u>复数内积</u>（ $\text{Re}[\mathbf{q} \mathbf{k}^*]$）：

$\langle f(\mathbf{q}, m), f(\mathbf{k}, n) \rangle = \text{Re}\left[ (\mathbf{q} e^{im\theta}) (\mathbf{k} e^{in\theta})^* \right] = \text{Re}\left[ \mathbf{q} \mathbf{k}^* e^{i(m-n)\theta} \right]$

可以看到，旋转因子 $e^{im\theta}$和 $e^{in\theta}$相乘后，指数部分的绝对位置 $m$和 $n$相减，变成了**相对位置** $(m-n)$。这就是为什么 RoPE 能够通过乘性的旋转，实现比加性位置编码更好的**相对位置感知**。

:::warning
Attention 机制里唯一传递信息交互的通道就是 $\mathbf{q}_m$ 与 $\mathbf{k}_n$ 的内积。当这个内积的结果既不丢掉词义（保留 $\mathbf{q}\mathbf{k}^*$），又只随相对距离 $m-n$ 发生规律性变化（乘以 $e^{i(m-n)\theta}$）时，模型在计算注意力分布的瞬间，就已经同时完成了“语义匹配”和“相对位置定位”这两件事——这就是最理想的位置编码。

:::



> 复数旋转 $\mathbf{q} e^{im\theta}$ 如何变成二维旋转矩阵？
>

工程计算中神经网络的张量都是实数，我们需要把复数乘法 $\mathbf{q} e^{im\theta}$ 还原回实数向量 $[q_0', q_1']^T$。利用欧拉公式（ $e^{i\theta} = \cos \theta + i \sin \theta$），把这个复数乘法用欧拉公式展开成实数：

$\begin{aligned} \mathbf{q} e^{im\theta} &= (q_0 + i q_1)(\cos m\theta + i \sin m\theta) \ &= q_0 \cos m\theta + i q_0 \sin m\theta + i q_1 \cos m\theta + i^2 q_1 \sin m\theta \end{aligned}$

因为虚数单位满足 $i^2 = -1$，整理实部和虚部：

$\mathbf{q} e^{im\theta} = \underbrace{(q_0 \cos m\theta - q_1 \sin m\theta)}_{\text{新的第 0 维（实部）} } + i \underbrace{(q_0 \sin m\theta + q_1 \cos m\theta)}_{\text{新的第 1 维（虚部）} }$

把变换前后的实部和虚部写成列向量的形式：

$\begin{pmatrix} q_0' \ q_1' \end{pmatrix} = \begin{pmatrix} q_0 \cos m\theta - q_1 \sin m\theta \ q_0 \sin m\theta + q_1 \cos m\theta \end{pmatrix}$

将右边的系数提取出来，**写成矩阵与向量的乘积，就得到了标准的二维逆时针旋转矩阵**：

$\begin{pmatrix} q_0' \ q_1' \end{pmatrix} = \underbrace{\begin{pmatrix} \cos m\theta & -\sin m\theta \ \sin m\theta & \cos m\theta \end{pmatrix} }_{\text{旋转矩阵 } \mathbf{R} } \begin{pmatrix} q_0 \ q_1 \end{pmatrix}$

  
![Figure 16 — position rotations成对轮换生成用于计算注意力分数的旋转查询和关键向量](../img/e102d203f2e14ee8.png)



**高维推广（两两分组）**

> <mark>将 RoPE 应用于注意力机制</mark>
>

对于 $d$ 维（ $d$ 为偶数）的隐藏层向量，

1. RoPE 将相邻（或前后半段配对）的两个维度分为一组，共 $d/2$ 组，

 → $[x_1, ..., x_{d/2}]$+ $[x_{d/2+1}, ..., x_d]$

2. 每组赋予不同的旋转频率 $\theta_j$：

$\theta_j = \text{base}^{-2j/d}, \quad j \in \{0, 1, \dots, d/2 - 1\}$

其中 $\text{base}$默认通常为 10,000（现代长文本模型常将其调大至 500,000 或 1,000,000）。“频率”可以理解为句子每往后移动一个词，向量要多转多少度。

3. **稀疏矩阵表示**：整体的变换可以表示为一个分块对角矩阵 $\mathbf{R}_{\Theta, m}^d$：

$ \boldsymbol{\mathcal{R&#125;&#125;_{d, m} = \begin{pmatrix} 
\cos m\theta_1 & -\sin m\theta_1 & 0 & 0 & \cdots \\
\sin m\theta_1 & \cos m\theta_1 & 0 & 0 & \cdots \\
0 & 0 & \cos m\theta_2 & -\sin m\theta_2 & \cdots \\
0 & 0 & \sin m\theta_2 & \cos m\theta_2 & \cdots \\
\vdots & \vdots & \vdots & \vdots & \ddots 
\end{pmatrix} $

![](../img/480f843618ec197d.png)



这个高维旋转矩阵 $\mathbf{R}_{\Theta, m}^d ∈ d \times d$ 通常是一个稀疏矩阵（除了对角线附近的块，其他地方全是 0）。为了避免稀疏矩阵乘法的低效，工程实现上直接利用逐元素乘法（Hadamard 积）等价计算：



$\mathbf{R}_{\Theta, m}^d \mathbf{x} = \begin{pmatrix} x_0 \ x_1 \ x_2 \ x_3 \ \vdots \ x_{d-2} \ x_{d-1} \end{pmatrix} \otimes \begin{pmatrix} \cos m\theta_0 \ \cos m\theta_0 \ \cos m\theta_1 \ \cos m\theta_1 \ \vdots \ \cos m\theta_{d/2-1} \ \cos m\theta_{d/2-1} \end{pmatrix} + \begin{pmatrix} -x_1 \ x_0 \ -x_3 \ x_2 \ \vdots \ -x_{d-1} \ x_{d-2} \end{pmatrix} \otimes \begin{pmatrix} \sin m\theta_0 \ \sin m\theta_0 \ \sin m\theta_1 \ \sin m\theta_1 \ \vdots \ \sin m\theta_{d/2-1} \ \sin m\theta_{d/2-1} \end{pmatrix}$

(注：HuggingFace 的实现中，通常将前半维 $[0, d/2)$ 与后半维 $[d/2, d)$ 配对，即 `q * cos + rotate_half(q) * sin`，数学性质完全等价且内存访问更连续)



### feature-pairing
最初的 RoPE 论文（RoFormer）采用的是**相邻交错配对**（Interleaved），即 $(x_0, x_1), (x_2, x_3), \dots$；

但现在大多数代码实现几乎全部转向了**前后对半分割**（Split-halves），即 $(x_0, x_{d/2}), (x_1, x_{d/2+1}), \dots$。

这两种写法在**数学上完全等价**，转向前后分割的核心原因全部来自**底层硬件访存效率、向量化指令对齐以及工程代码简洁性**。

Split-halves（前后分割）的优势：

1. 将长度为 $d$ 的向量从正中间一刀切开，前半段 $\mathbf{x}_1 = \mathbf{x}[0 : d/2]$ 和后半段 $\mathbf{x}_2 = \mathbf{x}[d/2 : d]$ 各自在物理显存中都是完全连续的一大块内存。
2. 构造旋转项 $[-\mathbf{x}_2, \mathbf{x}_1]$ 只需要两次连续块读取和拼接，完美契合 GPU 的合并访存（Memory Coalescing）与向量化加载指令。

![](../img/2f72bfe86151597d.png)



### PyTorch 核心实现
[https://github.com/karpathy/nanochat/blob/master/nanochat/gpt.py#L51](https://github.com/karpathy/nanochat/blob/master/nanochat/gpt.py#L51)

```python
import torch
import torch.nn.functional as F

def precompute_freqs_cis(dim: int, max_seq_len: int, theta: float = 10000.0):
    # 1. 计算各维度的基础频率 theta_j = base^(-2j/d)
    freqs = 1.0 / (theta ** (torch.arange(0, dim, 2)[: (dim // 2)].float() / dim))
    # 2. 生成位置索引 m = [0, 1, ..., max_seq_len - 1]
    t = torch.arange(max_seq_len, device=freqs.device)
    # 3. 外积得到每个位置、每个维度的旋转角度 m * theta_j -> shape: (seq_len, dim // 2)
    freqs = torch.outer(t, freqs).float()
    # 4. 拼接为 (seq_len, dim)，以适配 rotate_half 的前后半段配对
    emb = torch.cat((freqs, freqs), dim=-1)
    return emb.cos(), emb.sin()

def rotate_half(x: torch.Tensor) -> torch.Tensor:
    # 将最后一维切分为前半部分 x1 和后半部分 x2，返回 [-x2, x1]
    d = x.shape[-1] // 2
    x1, x2 = x[..., :d], x[..., d:]
    return torch.cat((-x2, x1), dim=-1)

def apply_rotary_pos_emb(q: torch.Tensor, k: torch.Tensor, cos: torch.Tensor, sin: torch.Tensor):
    # q, k shape: (batch_size, num_heads, seq_len, head_dim)
    # cos, sin 广播对齐至 (1, 1, seq_len, head_dim)
    cos = cos.unsqueeze(0).unsqueeze(0)
    sin = sin.unsqueeze(0).unsqueeze(0)
    
    q_embed = (q * cos) + (rotate_half(q) * sin)
    k_embed = (k * cos) + (rotate_half(k) * sin)
    return q_embed, k_embed
```



### 为什么 RoPE 能成为大模型主流？
+ 天然的相对位置感知：内积结果严格只依赖 $m - n$，完全满足平移不变性，无需像 T5 或 Transformer-XL 那样在 Attention 内部维护复杂的相对位置偏置矩阵。
+ 远程衰减特性（Long-term Decay）：由于不同维度叠加了从高频到低频的三角函数，随着相对距离 $\vert{}m - n\vert{}$ 增大，各频段相位逐渐抵消，Attention 分数的上界整体呈现随距离衰减的趋势，符合自然语言“局部依赖更强”的先验直觉。
+ 硬件与算子极度友好：
    - 仅作用于 $Q$ 和 $K$（不改变 $V$），不引入任何可训练参数。
    - 计算完全是逐元素乘加（Element-wise），不破坏标准点积注意力 $QK^T$ 的结构，可以无缝融合进 FlashAttention 等高性能 CUDA 算子中，且对 KV Cache 极其友好（只需缓存旋转后的 $K$ 即可）。
+ 极强的长文本扩展/长度外推：虽然原生 RoPE 在超出预训练长度后注意力分布会崩溃，但得益于其清晰的频域结构（高频捕捉局部位置、低频捕捉全局距离），衍生出了 PI（位置插值）、[NTK-RoPE](https://kexue.fm/archives/9675)、[YaRN](https://papers.cool/arxiv/2309.00071)、[ReRoPE](https://kexue.fm/archives/9708) 等一系列低成本甚至免微调的上下文长度外推方案，轻松将窗口从 4K 扩展至 128K 乃至 1M。[Transformer升级之路：16、“复盘”长度外推技术](https://spaces.ac.cn/archives/9948)



---

## 为什么rope直接外推在长文本外推中受限？
尽管rope在预训练窗口范围内表现优异，其主要限制在于：

1. **频率不变性：**0在预训练时被固定，无法适应更长的上下文长度。
2. **频率分布的刚性：**所有维度的频率分布固定，不支持动态调整，导致当序列长度超出预训练范围  
时，旋转编码出现混乱。

> “但随着序列长度的增长，RoPE 旋转角度通过  $\Delta m \cdot \theta_i$增长，导致 RoPE 的长度外推失效（OOD，分布外泛化失败）”
>

这句话的字面意思就是： 序列长度  $L$ 越长，token 之间的最大相对距离  $\Delta m$（或位置索引  $m$）就越大；在基础频率  $\theta_i$ 固定不变的前提下，旋转角度  $\Delta \phi_i = (m - n) \cdot \theta_i = \Delta m \cdot \theta_i$ 会随着距离  $\Delta m$ 线性无界增长。导致原版 RoPE 的旋转角度随长度按  $m\theta_i$ 线性增长会超出训练时的角度范围，此时，旋转频率无法捕捉新的位置信息，导致模型性能显善下降。

---

## RoPE 长文本外推
为了进一步提升 RoPE 的长文本处理能力，一系列的 RoPE 变种被提出...

| **方法** | **修改后的旋转角度公式** | **核心思路** |
| --- | --- | --- |
| **原版 RoPE** | $m \cdot \theta_i \$， $\theta_j = \text{base}^{-2j/d} \$ | 角度随位置  $m$ 线性增长，超出训练长度即越界 |
| **PI（线性位置插值）** |  $\left(\frac{m}{s}\right) \cdot \theta_i$ | **位置压缩**：不改频率  $\theta_i$，直接把长序列的位置索引  $m$ 按比例缩小  $s$ 倍，硬塞进  $[0, L]$ 的训练舒适区内。必须微调恢复 |
| **NTK-aware   （调大基频 base）** | $m \cdot (b \cdot \alpha)^{-2i/d}$<br/>(通常取 $\alpha = s^{\frac{d}{d-2} }$) | 等价于调大基频  $b$（如从 10000 →500000），低频维度旋转大幅减慢（接近插值），高频维度几乎不变（接近外推）。 |
| [**YaRN**](https://arxiv.org/abs/2309.00071)<br/>**(NTK-by-parts + 温度缩放)** | $m \cdot \left[(1 - \gamma_i)\frac{\theta_i}{s} + \gamma_i \theta_i\right]$<br/>(配合注意力缩放 $\frac{1}{\sqrt{t} } \mathbf{q}_m^T \mathbf{k}_n$) | **按波长分频段 + 熵补偿**：高频维度不缩放（保局部精度），低频维度按 $1/s$插值缩放（防角度越界），中频平滑过渡，再配合注意力温度补偿抵消长序列下的注意力熵增。 |




### 位置内插（Position Interpolation）
它的做法是将预测的长文本的位置编码乘上一个因子$$k=\frac{L_{train} }{L_{test} }$$，缩放到训练长度范围内。这样一来，只要调整k，就可以保证最大的相对位置也不超过训练长度，因此避免了外推。然而，它使得位置信息更加“拥挤”了，所以还需要进行一定步数的微调才能让模型重新工作。

### NTK-Aware Interpolation
非均匀频率缩放，介于直接外推和线性内插之间的平滑方法

NTK-RoPE 针对频率插值时高频信息丢失的问题进行了优化......

### [ReRoPE](https://spaces.ac.cn/archives/9708)
ReRoPE (Rectified RoPE) 是一种RoPE的后处理方案，**结合长度外推和位置内插**的方法，设定一个窗口大小$$w$$，在窗口内我们使用大小为 1 的位置间隔（直接外推），在窗口外我们使用大小为$$1/k$$的位置间隔（位置内插）。实验结果表明，它们能够在几乎不损失训练效果的情况下免微调地扩展LLM的Context长度，并且实现了“longer context, lower loss”的理想特性。此外，不同于NTK-RoPE在超过某个长度后能力会大幅下降，ReRoPE似乎在任意长度下都表现良好。

![](../img/92517e87704f9a6b.png)

### [Yarn (Yet another RoPE extensioN)](https://papers.cool/arxiv/2309.00071)
Yarn (NTK-aware + NTK-by-parts + Dynamic NTK) 是基于NTK-aware方法的进一步拓展，通过结合温度缩放和NTK-by-parts插值技术，全面提升长文本外推能力。它核心解决的问题是线性内插导致的self-attention 点积的值增大。由于线性内插会改变旋转向量转动的幅度，原来距离较远的q,k点积由于旋转幅度变小，他们的点积结果会增大，进而导致Softmax操作过于“锐化”，使得注意力分布集中于少数位置，削弱模型对全局上下文的关注能力。 

Yarn在 NTK-by-parts 基础上，引入注意力温度因子 t 来调整注意力分布：

![](../img/c601b239f0a35828.png)

<u>“YaRN”是免训练长度外推方案</u>，在LLAMA和LLAMA2的测试中，它的外推效果非常好，只是略逊于Leaky ReRoPE和ReRoPE。但 **YaRN 不改变Attention和RoPE的形式，因此不会有额外的实现成本和推理成本**，在满足这个条件之下（即可以完全代入已有的实现），YaRN是笔者测试过的效果最佳的长度外推方法。

**核心差异：** RoPE 的 `inv_freq` 是固定的，而 YaRN 根据扩展倍数 `scale` 动态调整这个频率。



目前在**国产大模型**中，**DeepSeek** 是使用 YaRN 最具代表性的厂商。如果你在做后训练（Post-training）阶段的长文本扩展任务，YaRN 几乎是目前的 SOTA（State of the Art）首选方案。

```python
import torch
import math

def yarn_get_mscale(scale=1, mscale=1):
    if scale <= 1:
        return 1.0
    return 0.1 * math.log(scale) + 1.0

class YaRNRotaryEmbedding(torch.nn.Module):
    def __init__(self, dim, max_position_embeddings=2048, base=10000, scale=1, original_max_position_embeddings=2048):
        super().__init__()
        self.dim = dim
        self.base = base
        self.scale = scale # 扩展倍数 (例如想扩展到 4倍长度)
        
        # 核心逻辑：修改 inv_freq
        # 1. 计算原始频率
        inv_freq = 1.0 / (base ** (torch.arange(0, dim, 2).float() / dim))
        
        # 如果不扩展，直接使用原始 RoPE 逻辑
        if scale <= 1:
            self.register_buffer("inv_freq", inv_freq)
            self.mscale = 1.0
        else:
            # YaRN 的核心：频率修正 (Interpolation vs Extrapolation)
            # 计算每个维度的波长
            low, high = math.floor(dim * 2 / 3), math.ceil(dim / 2)
            
            # 这里简化展示：对不同频段应用不同的插值策略
            # 实际上 YaRN 使用一个 ramp 函数在 "线性插值" 和 "不插值" 之间平滑过渡
            
            # 生成修正因子 (simplified idea)
            factor = scale * original_max_position_embeddings / max_position_embeddings
            
            # 对 inv_freq 进行缩放 (模拟 NTK-aware 缩放)
            # 注意：这里是极大简化的示意，真实 YaRN 实现会计算 ramp_func
            inv_freq = 1.0 / (base ** (torch.arange(0, dim, 2).float() / dim))
            
            # 使用 scale 修改 base (NTK 方法) 或者直接修改 freq
            # 假设我们做一个简单的线性插值作为演示：
            inv_freq = inv_freq / scale 

            self.register_buffer("inv_freq", inv_freq)
            self.mscale = yarn_get_mscale(scale) # 长度缩放因子

    def forward(self, x, seq_len=None):
        if seq_len is None:
            seq_len = x.shape[1]
            
        t = torch.arange(seq_len, device=x.device).type_as(self.inv_freq)
        freqs = torch.outer(t, self.inv_freq)
        emb = torch.cat((freqs, freqs), dim=-1)
        
        # YaRN 通常还会应用一个额外的幅度缩放 mscale
        cos = emb.cos() * self.mscale
        sin = emb.sin() * self.mscale
        
        # 后续旋转逻辑与 RoPE 一致
        # ... (省略 rotate_half 调用，同 RoPE)
        return cos, sin 

# 示例：尝试将上下文扩展 4 倍
dim = 64
# 假设原始模型只能处理 2048，现在我们想处理 8192
yarn = YaRNRotaryEmbedding(dim, max_position_embeddings=8192, scale=4, original_max_position_embeddings=2048)
print(f"YaRN freq shape (half dim): {yarn.inv_freq.shape}")
```



:::info
**开源社区大量的长文本微调版本都使用了 YaRN，why？**

+ **数据高效：** YaRN 只需要大约 **0.1%** 的原始预训练数据量（约为几亿 token）进行微调，就能把窗口扩大 4-8 倍。对于 DeepSeek 这种追求模型迭代速度的厂商，这是极其划算的。
+ **解决“注意力熵”问题：** 传统的线性插值（Linear Interpolation）直接拉伸位置编码会导致注意力分布变得过于“平坦”（高熵），模型会变“困惑”。YaRN 通过引入 **Temperature Scaling**（温度系数），修正了注意力分数的分布，使得模型在长距离下依然能保持敏锐的关注度。
+ **兼容 FlashAttention：** YaRN 本质上只是修改了 RoPE 的频率（Frequency），完全不改变 Attention 的计算逻辑，因此可以无缝兼容 FlashAttention 2，这对工业级推理至关重要。

:::

:::info
**为什么 YaRN 要额外加一个注意力温度补偿（Attention Temperature Scaling）？**

+ 当上下文从 $4\text{K}$ 暴增到 $128\text{K}$ 时，注意力矩阵要对多出 32 倍的 Token 做 Softmax 归一化，注意力分布会变得过于“平坦”（熵变大），导致模型抓不住重点。
+ YaRN 在计算 Softmax 之前给 $\mathbf{q}_m^T \mathbf{k}_n$ 乘以系数 $\frac{1}{t}$（工程实现上直接等价于在旋转时把 $\mathbf{q}$ 和 $\mathbf{k}$ 的模长同时乘以 $\sqrt{1/t} = 0.1\ln(s) + 1$），把变平的注意力分布重新“拉尖”，无需修改底层 FlashAttention 算子即可生效。

:::



## 现代架构 RoPE 演进
### Partial RoPE
常规的“完整”RoPE 会在每个查询和键头中轮换所有维度。Partial RoPE 是一种变体，只旋转部分，其余维度保持不变。

例如，[MiniMax-M3 的配置](https://huggingface.co/MiniMaxAI/MiniMax-M3/blob/main/config.json)在每个 128 维 head 内使用 64 个旋转维度。这就意味着 32 个旋转特征对和 64 个不变的尺寸。下图展示了这种状况。

![Figure 29 — partial128 维头中的全 RoPE 和部分 RoPE](../img/c520f93f7813344d.png)

那么，partial RoPE 的意义是什么？这样可以节省一些内存。例如，在上述 MiniMax-M3 示例中，旋转一半特征会使预先计算的余弦和正弦表的大小也减半。因此，在 partial RoPE 中，每个表不再需要 64 列，而是只需 32 列。不过需要注意的是，KV 缓存仍然会为每个缓存的令牌存储完整的密钥和值向量。

> 在我看来，partial RoPE 几乎不值得。
>

### NoPE (no position embedding) 
在传统认知中，自注意力（Self-Attention）本身具有**置换不变性**，如果不加位置编码，模型就分不清“猫追狗”和“狗追猫”。

> 置换对称性：无论输入序列中元素的排列顺序如何打乱（置换），模型对每个元素计算出的输出特征集合在数值上完全不变，即模型本身完全“分不清顺序”。
>

<mark>但 </mark>[<mark>NoPE</mark>](https://arxiv.org/abs/2305.19466)<mark> 打破了这一固有认知，仅依靠 Decoder-only 架构中的因果掩码（Causal Mask）打破置换对称性，让模型在多层前向传播中自动隐式涌现出位置感知能力。。理论上不受特定窗口长度的显式位置边界约束。</mark>

<mark></mark>

彻底去掉显式位置编码，模型如何将因果掩模作为位置信号使用？

核心在于**因果掩码（Causal Mask）在第一层破坏了置换对称性，**由于**参与加权平均的上下文长度 ** $t$** 不同**，不同位置输出的隐藏状态向量在**方差、模长以及各维度分布上必然存在统计差异。随后第二层及更深层将这些隐式特征读取并转化为相对距离判断**

你可以把因果掩码想象成“每个词只能回头看自己前面的人，看不到后面的人”。因为每个词能看到的人数不一样——第 1 个词只能看到 1 个人，第 10 个词能看到 10 个人——所以当大家把看到的信息做平均汇总时，排在越后面的词，汇总的样本越多，算出来的数值大小（方差/信号浓度）就越稀释。就像往一杯水里滴一滴墨水：第 1 个词是 1 滴墨水配 1 份水（浓度 100%），第 10 个词是 1 滴墨水配 10 份水（浓度 10%）。第一层网络通过感受这种“信息被稀释的程度”（或者专门盯着开头第一个词占了多少比重），就自动摸清了自己排在第几位，后面的网络层再拿着这个“隐形编号”去计算词与词之间隔了多远。



NoPE 的局限性与挑战

1. **短距离精细位置感知较弱：** 对于需要精确计数的任务（如“数出这句话里第 5 个词”、“局部窗口内的严格词序对齐”），第一层完全依靠统计方差隐式推断位置，收敛速度慢于直接注入高频旋转角的 RoPE，小参数量模型上表现尤为明显。
2. **上下文窗口拉长后的注意力稀释（Attention Dilution）：** 当序列极长时，依靠因果掩码统计特性区分位置 $t=100,000$ 和 $t=100,001$ 的方差差异会变得极其微弱（ $\frac{1}{t} 与 \frac{1}{t+1} \$ 几乎无差别），导致超长距离下的纯 NoPE 依然可能出现位置分辨率退化，需要配合 **Attention Scaling（如 ** $\log n$** 温度缩放）** 或局部 RoPE 层协同工作。
3. **不适用于双向 Encoder：** 如果没有因果掩码（如 BERT 类双向模型），自注意力完全恢复置换不变性，NoPE 会彻底失效。



### [RNoPE](https://arxiv.org/abs/2501.18795) 
虽然因果掩码足以让模型“学出”位置编码，但这种隐式机制存在天然的物理瓶颈⬆️

**RNoPE（RoPE + NoPE 混合方法）**：在部分层（通常是局部滑动窗口注意力层）保留 RoPE 以精准捕捉局部相对词序，而在另一部分层（通常是全局注意力层）采用 NoPE 以消除长距离位置衰减限制，兼顾短文本精细理解与超长上下文泛化能力。

[SmolLM3](https://huggingface.co/blog/smollm3#architecture-and-training-details)（3B 参数）在三层中应用 RoPE，并在第四层跳过，这一模式重复运行 36 层。有趣的是，SmolLM3 作者提到，这种分层模式提高了长上下文性能。

![SmolLM3 的架构（左）及其 36 个变压器模块所采用的位置方法（右）。每四个区块跳过 RoPE。](../img/70683207ae7ddb8e.png)



### 最新趋势咋选？
![](../img/5b70866c4fd449f0.png)

如上图 35 所示， using RoPE in _every_ softmax attention layer 仍然是最常见的选择。不过，其使用率在逐年下降，这可能是一个趋势。

而混合 RoPE 和 NoPE 的模型数量不断增加。这些群体仍然很小，因此很难说这些趋势是否会持续。

在使用 RoPE 的模型中，partial RoPE 在 2025 至 2026 年间变得更为常见。它从 2025 年 RoPE 模型中的少数，增长到 2026 年在两个组别中占多数，如下图所示。

![](../img/87bb4510c11d5678.png)


