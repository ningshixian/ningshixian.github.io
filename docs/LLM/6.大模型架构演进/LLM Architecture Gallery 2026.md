# LLM Architecture Gallery 2026

> 原文：[The Big LLM Architecture Comparison | sebastian raschka](https://sebastianraschka.com/blog/2025/the-big-llm-architecture-comparison.html)
>
> 原文：[A Dream of Spring for Open-Weight LLMs: 10 Architectures from Jan-Feb 2026](https://magazine.sebastianraschka.com/p/a-dream-of-spring-for-open-weight)
>
> 中文解读：[从 DeepSeek-V3 → Kimi K2 → GLM4.6：9大模型架构演变历程一次性看明白](https://mp.weixin.qq.com/s/k6TZUYFndo4tGrVbSUrn0g)
>



自原始 GPT 架构开发以来已经过去了七年。乍一看，从 2019 年的 GPT-2 回溯，再到 2024-2025 年的 DeepSeek-V3 和 Llama 4，人们可能会惊讶地发现这些模型在结构上仍然如此相似。

当然，位置嵌入已经从绝对位置嵌入发展到旋转位置嵌入（RoPE），多头注意力（Multi-Head Attention）大多被分组查询注意力（Grouped-Query Attention）所取代，更高效的 SwiGLU 也取代了像 GELU 这样的激活函数。但在这些细微改进之下，我们是否真正看到了突破性的变化，还是我们只是在对相同的架构基础进行打磨？

比较 LLM 以确定其表现良好（或不佳）的关键因素是出了名的具有挑战性：数据集、训练技术和超参数差异很大，且往往没有得到很好的记录。

**然而，我认为，检查架构本身的结构变化仍然具有很大的价值，可以了解 LLM 开发者们在做什么。**

![LLM Architecture Gallery](../img/d82cacdaf258de2e.png)

因此，在这篇文章中，我将专注于定义当今旗舰开放模型的<mark>架构发展，而不是讨论基准性能或训练算法</mark>。

## 目录
1. DeepSeek V3/R1  
1.1 Multi-Head Latent Attention (MLA)  
1.2 Mixture-of-Experts (MoE)  
1.3 DeepSeek Summary
2. OLMo 2  
2.1 Normalization Layer Placement  
2.2 QK-Norm  
2.3 OLMo 2 Summary
3. Gemma 3  
3.1 Sliding Window Attention  
3.2 Normalization Layer Placement in Gemma 3  
3.3 Gemma 3 Summary  
3.4 Bonus: Gemma 3n
4. Mistral Small 3.1
5. Llama 4
6. Qwen3  
6.1 Qwen3 (Dense)  
6.2 Qwen3 (MoE)
7. SmolLM3  
7.1 No Positional Embeddings (NoPE)
8. Kimi K2 and Kimi K2 Thinking
9. GPT-OSS  
9.1 Width Versus Depth  
9.2 Few Large Versus Many Small Experts  
9.3 Attention Bias and Attention Sinks
10. Grok 2.5
11. GLM-4.5
12. Qwen3-Next  
12.1 Expert Size and Number  
12.2 Gated DeltaNet + Gated Attention Hybrid  
12.3 Multi-Token Prediction  
12.4 Qwen3-Coder-Next
13. MiniMax-M2  
13.1 Per-Layer QK-Norm  
13.2 MoE Sparsity  
13.3 Partial RoPE
14. Kimi Linear  
14.1 Traditional Attention and Quadratic Costs  
14.2 Linear attention  
14.3 Linear Attention Revival  
14.4 Kimi Linear vs. Qwen3-Next  
14.5 Kimi Delta Attention
15. Olmo 3 Thinking
16. DeepSeek V3.2
17. Mistral 3
18. Nemotron 3 Nano and Super
19. Xiaomi MiMo-V2-Flash
20. Arcee AI Trinity Large (Jan 27, 2026)
21. Kimi K2.5 (Jan 27, 2026)
22. GLM-5 (Feb 12, 2026)
23. MiniMax M2.5 (Feb 12, 2026)
24. Qwen 3.5 (Feb 15, 2026)
25. Qwen 3.8 (8 月, 2026)

---

## DeepSeek V3/R1
DeepSeek R1 在 2025 年 1 月发布时引起了巨大反响。

DeepSeek R1 是一个以 DeepSeek V3 架构为基础构建的推理模型，而 DeepSeek V3 最初于 2024 年 12 月推出。尽管本文重点讨论 2025 年发布的架构，但作者认为应当将 DeepSeek V3 纳入其中。

本节将重点介绍 DeepSeek V3 引入的两项关键架构技术，这些技术提升了其计算效率，也使其在众多大型语言模型中脱颖而出。

### 多头潜在注意力机制 (MLA)
在讨论多头潜在注意力机制之前，应从近年来被广泛采用的分组查询注意力机制（GQA）说起，它已成为相较于传统多头注意力机制（Multi-Head Attention, MHA）更具计算与参数效率的新标准替代方案。

下面是对 GQA 的简要说明：与 MHA 中每个注意力头都有自己的一组键（key）和值（value）不同，GQA 的做法是将多个注意力头分组，让它们共享相同的 key 和 value 投影，从而降低内存使用。

如下图 2 所示，假设有 2 组 key-value 和 4 个注意力头，那么注意力头 1 和 2 可以共享第一组 key 和 value，而注意力头 3 和 4 共享第二组。这种做法减少了总的 key 和 value 计算量，降低了内存使用，提高了效率。

![图 2：多头注意力机制（MHA）与分组查询注意力机制（GQA）的对比示意图。](../img/07f359cb32dd568a.png)

GQA 的核心思想是：**通过让多个 query 头共享一组 key 和 value，从而减少 key 和 value 的总数**。这带来了两个主要好处：

1. 降低模型参数总量；
2. 在推理时减少 KV 缓存中 key 和 value 张量的内存带宽使用，因为需要存取的键值对变少了。

接下来介绍的 多头潜在注意力机制（MLA），则提供了一种 不同的内存节省策略，并且它与 KV 缓存机制的配合更加紧密。

与 GQA 通过「共享键值头」不同，**MLA 是将 key 和 value 张量压缩到一个低维潜在空间后再存入 KV 缓存**。而在推理过程中，这些压缩张量会被重新投影回原始维度再使用（如图 3 所示）。这一过程中虽然引入了一次额外的矩阵乘法，但大大节省了内存使用。

![图 3：多头潜在注意力机制（MLA，应用于 DeepSeek V3 和 R1）与常规多头注意力机制（MHA）的对比。](../img/d8bb7f267d8455a7.png)

值得说明的是，**MLA 并不是 DeepSeek V3 首创的技术**，它的前代模型 DeepSeek V2 就已经使用（甚至首次提出）了该机制。

MLA 是一种非常巧妙的技术手段，能够在提升模型表现的同时，大幅降低 KV 缓存的内存占用。相比之下，它甚至略优于传统的 MHA。接下来将进入下一个架构模块的分析。

### Mixture-of-Experts (MoE)
DeepSeek 架构中另一个值得重点关注的重要组成部分是它对 MoE（Mixture-of-Experts，专家混合）层的应用。虽然 MoE 并非由 DeepSeek 首创，但这一技术在 2025 年迎来了回归，在后文介绍的许多架构中也能看到它的身影。

MoE 的核心思想是：将 Transformer 中的每个前馈模块（FeedForward）替换为多个「专家层」（每个专家层本质上也是一个前馈网络）。也就是说，原本单一的前馈结构被替换为多个并行的前馈子模块，具体如图 5 所示。

![图 5：右图展示了 DeepSeek V3/R1 中 Mixture-of-Experts（MoE）模块的结构，对比左图中标准 LLM 所使用的普通前馈模块。](../img/03970e8ddc0f93ac.png)

在 Transformer 块内部的前馈模块（上图中的深灰色块）通常占据了模型总参数量的很大一部分。

因此，将一个前馈模块替换为多个前馈模块（即构建 MoE 结构）会显著增加模型的总参数量。不过，关键的技巧在于：**并不为每个 token 启用所有的专家模块（experts）**，而是由一个「路由器（router）」为每个 token 挑选出其中一小部分进行激活。MoE 的这种设计使得模型拥有极大的参数容量，在训练阶段能吸收更多知识；但在推理时由于稀疏激活，大幅降低了计算开销。

举个例子：DeepSeek-V3 每个 MoE 模块中拥有 256 个专家，总参数量高达 6710 亿。但在推理时，每个 token 实际只激活其中 9 个专家（1 个共享专家 + 路由选出的 8 个专家）

![图 6：DeepSeekMoE 的注释图](../img/c6c626a149dadc75.png)

关于 DeepSeek MoE 的更多细节，请参阅以下论文：

> [DeepSeekMoE: Towards Ultimate Expert Specialization in Mixture-of-Experts Language Models](https://arxiv.org/abs/2401.06066)
>

在 DeepSpeedMoE 论文中首次指出，引入「共享专家」（shared expert）可以显著提升模型整体的建模性能。其原理很可能是：对于通用或重复性强的模式，不需要多个专家分别学习；只需由共享专家统一处理，从而释放出其他专家的容量，专注于学习更加专业的知识模式。

---

## OLMo 2
> 论文链接：[https://arxiv.org/abs/2501.00656](https://arxiv.org/abs/2501.00656)
>

由非营利机构 Allen Institute for AI 发布的 **OLMo 系列模型**，因其在训练数据、代码和技术报告方面的高度透明而备受关注。

OLMo 模型结构清晰、设计规范，更重要的是，由于极高的透明度，它们为大语言模型的开发提供了极佳的参考范式。

<mark>在 OLMo 2 中有哪些值得注意的架构设计选择呢？</mark>

主要集中在归一化策略上：包括 RMSNorm 层的位置安排，以及 QK-norm（Query-Key 归一化） 的引入。

另一个值得一提的是，OLMo 2 **仍采用传统的多头注意力机制（MHA）**，并未采用 MLA 或 GQA 等新型注意力结构。

### Normalization Layer Placement
总体而言，OLMo 2 在架构上大体沿用了最初 GPT 模型的设计，与当前多数主流大型语言模型相似。但它也存在一些值得关注的不同之处，先从归一化层的设计说起。

与 Llama、Gemma 以及大多数现代 LLM 一样，OLMo 2 **将归一化方法从 LayerNorm 替换为 RMSNorm**。

真正值得讨论的是 RMSNorm 的位置选择。在最初的 Transformer 架构中，两个归一化层分别位于注意力模块和前馈模块之后，这种结构被称为 Post-LN 或 后归一化（Post-Norm）。

而 GPT 及其后大多数的 LLM 模型，则将归一化层放在注意力模块和前馈模块的之前，这种做法称为 Pre-LN 或 前归一化（**Pre-Norm**）。

下图展示了 Post-Norm 与 Pre-Norm 的结构对比：

![图 8：Post-Norm、Pre-Norm 以及 OLMo 2 采用的 Post-Norm 变体的对比图。](../img/ebcdcced3cc35ea5.png)

早在 2020 年，Xiong 等人就指出 <u>Pre-LN 在模型初始化时可以带来更稳定的梯度</u>。此外，研究人员还提到，<u>Pre-LN 即使在不使用学习率预热的情况下也能正常训练，而这是 Post-LN 通常难以做到的</u>。

在 OLMo 2 中，归一化层并不是放在注意力层和前馈网络之前，而是放在之后，如上图所示。然而，与最初 Transformer 架构不同的是，这些归一化层仍然嵌套在残差层内部。

那么，他们为何要调整归一化层的位置呢？

**原因在于这种设计有助于提升训练的稳定性**，这一点将在下图中进行展示。

![图 9：展示了 Pre-Norm（如 GPT-2、Llama 3 等所采用）与 OLMo 2 所采用的 Post-Norm 变体在训练稳定性方面的对比。](../img/b0de7d4720a7adcb.png)

不过遗憾的是，这张图展示的结果同时包含了归一化顺序调整和 QK-Norm 两个因素，而后者是一个独立的概念。因此很难明确判断，归一化位置的改变对训练稳定性的提升到底贡献了多少。

### QK-Norm
[QK-Norm](https://arxiv.org/abs/2106.04560) 本质上是另一个 RMSNorm 层，它被放置在多头注意力（MHA）模块内部，在应用旋转位置编码（RoPE）之前，对 Query 和 Key 进行归一化处理。

为便于说明，下面是我为 Qwen3 模型自行实现的分组查询注意力（GQA）层中的相关代码片段；在 GQA 中，QK-Norm 的应用方式与 OLMo 中的 MHA 类似。

```plain
class GroupedQueryAttention(nn.Module):
    def __init__(
        self, d_in, num_heads, num_kv_groups,
        head_dim=None, qk_norm=False, dtype=None
    ):
        # ...

        if qk_norm:
            self.q_norm = RMSNorm(head_dim, eps=1e-6)
            self.k_norm = RMSNorm(head_dim, eps=1e-6)
        else:
            self.q_norm = self.k_norm = None

    def forward(self, x, mask, cos, sin):
        b, num_tokens, _ = x.shape

        # Apply projections
        queries = self.W_query(x) 
        keys = self.W_key(x)
        values = self.W_value(x) 

        # ...

        # Optional normalization
        if self.q_norm:
            queries = self.q_norm(queries)
        if self.k_norm:
            keys = self.k_norm(keys)

        # Apply RoPE
        queries = apply_rope(queries, cos, sin)
        keys = apply_rope(keys, cos, sin)

        # Expand K and V to match number of heads
        keys = keys.repeat_interleave(self.group_size, dim=1)
        values = values.repeat_interleave(self.group_size, dim=1)

        # Attention
        attn_scores = queries @ keys.transpose(2, 3)
        # ...
```

### OLMo 2 Summary
简而言之，OLMo 2 架构中的主要设计亮点是 **RMSNorm 的放置方式**：将 RMSNorm 放置在注意力模块和前馈模块之后（属于 Post-Norm 的一种变体），并在注意力机制中对 query 和 key 引入额外的 RMSNorm（即 QK-Norm）。这两项改动结合使用，有助于稳定训练损失。

下图展示了 OLMo 2 与 Llama 3 的架构对比；可以看到，除了 OLMo 2 仍使用传统的 MHA 而非 GQA 外，二者在整体结构上相对接近。

![图 10：Llama 3 与 OLMo 2 的架构对比图。](../img/0a78c05d05f78f31.png)

---

## Gemma 3
谷歌的 Gemma 系列模型一直表现非常出色，但相比于 Llama 系列等热门模型，它们的关注度似乎总是略显不足。

Gemma 3 在架构上使用了另一种「技巧」来降低计算成本：**滑动窗口注意力（sliding window attention）。**

借助滑动窗口注意力机制，Gemma 3 团队成功大幅降低了 KV 缓存的内存需求，具体效果如下图所示。

![图 11：Gemma 3 的 KV 缓存内存节省效果。](../img/3841628b88c4d954.png)

### sliding window attention
如果把常规的自注意力看作一种「全局」注意力机制，因为序列中的每个元素都可以访问其他所有元素，那么滑动窗口注意力则可以看作是一种「局部」注意力机制，因为它限制了当前查询位置周围的上下文范围。下图展示了这一机制的原理。

![图 12：常规注意力机制（左）与滑动窗口注意力机制（右）的对比图。](../img/a2ca0c6628439070.png)

需要注意的是，滑动窗口注意力机制既可以与多头注意力配合使用，也可以与分组查询注意力（GQA）一起使用；Gemma 3 就采用了 GQA。

如上所述，滑动窗口注意力也被称为「局部注意力」，因为其关注的上下文仅限于围绕当前查询位置的一个局部窗口，并且该窗口会随着查询位置的移动而滑动。相对地，常规注意力机制则是「全局」的，每个 token 都可以访问所有其他 token。

虽然滑动窗口注意力是 Gemma 3 架构中最显著的特点，但作为对前文 OLMo 2 部分的补充，在此简要介绍一下 Gemma 3 中**归一化层的放置方式**。

### Gemma 3 中归一化层的放置位置
一个小但有趣的细节是：**Gemma 3 在其 GQA 模块周围同时使用了 RMSNorm 的 Pre-Norm 和 Post-Norm 形式**。

这与 Gemma 2 的做法类似，但依然值得强调，因为它不同于以下几种主流做法：

1. 原始 Transformer 架构使用的 Post-Norm；
2. 由 GPT-2 推广、并被许多后续架构采用的 Pre-Norm；
3. 前文在 OLMo 2 中看到的、特殊的 Post-Norm 变体。

Gemma 3 的这种双重归一化策略展示了一种不同寻常的归一化设计选择，可能与其在推理效率和训练稳定性之间的权衡有关。

![图 14：OLMo 2 与 Gemma 3 的架构对比；请注意 Gemma 3 中额外的归一化层。](../img/6414edf6a4b24b8e.png)

这种归一化层的放置方式相对直观，因为它结合了 Pre-Norm 和 Post-Norm 的优势。

作者认为，**多加一点归一化并无坏处**。

---

## Mistral Small 3.1
<u>Mistral Small 3.1 24B</u> 于 25 年 3 月发布，紧随 Gemma 3 之后。它值得关注的一个原因是，在多个基准测试中，其表现优于 Gemma 3 27B，同时推理速度更快。

造成 Mistral Small 3.1 推理延迟低于 Gemma 3 的主要原因，可能在于其采用了自定义的分词器（tokenizer），以及更小的 KV 缓存和更少的层数。除此之外，它整体上采用的是标准架构，如下图所示。

![图 16：Gemma 3 27B 与 Mistral 3.1 Small 24B 的架构对比图。](../img/b8998d817be8ddd2.png)

有趣的是，早期的 Mistral 模型曾使用滑动窗口注意力机制，但在 Mistral Small 3.1 中似乎放弃了这一设计。

与使用滑动窗口的 Gemma 3 不同，Mistral 采用了常规的 GQA。

作者推测，尽管滑动窗口注意力可以降低内存使用，但它并不一定能降低推理延迟，而这正是 Mistral Small 3.1 所优先关注的性能指标。

---

## Llama 4
前文对专家混合模型（MoE）的详细介绍又派上用场了。

Llama 4 同样采用了 MoE 架构，其余部分则延续了较为标准的设计，整体架构与 DeepSeek-V3 非常相似，如下图所示。

![图 17：DeepSeek V3（6710 亿参数）与 Llama 4 Maverick（4000 亿参数）架构对比图。](../img/76137ddf2008e521.png)

尽管 Llama 4 Maverick 的整体架构看起来与 DeepSeek-V3 非常相似，但其中仍有一些值得注意的差异。

首先，Llama 4 采用了与其前代模型相同的 GQA，而 DeepSeek-V3 则使用了 MLA。这两款模型都是非常庞大的架构，DeepSeek-V3 的总参数量大约比 Llama 4 Maverick 多出 68%。但从实际推理中参与计算的参数数量来看，DeepSeek-V3 启用的参数达 370 亿，是 Llama 4 Maverick（170 亿）的两倍多。

在 MoE 设置方面，Llama 4 Maverick 使用的是更为传统的架构：每次仅激活 2 个专家，每个专家的隐藏层维度为 8192；而 DeepSeek-V3 每次激活 9 个专家，每个专家的隐藏层维度为 2048。此外，DeepSeek 在除了前 3 层外的每个 Transformer Block 中都插入了 MoE 层，而 Llama 4 则是交替使用 MoE 模块和密集（Dense）模块，即每隔一个 Block 加一次 MoE。

可以明确的一点是，**MoE 架构在 2025 年迎来了显著的发展与普及。**

---

## Qwen3
2025年4月29日，Qwen团队发布了 Qwen3 系列模型，再次成为各自参数规模下的榜单冠军，表现依旧亮眼。包括6个**Dense**模型（0.6B, 1.7B, 4B, 8B, 14B, 32B）以及2个**MoE**模型（Qwen3-30B-A3B、Qwen3-235B-A22B）

![](../img/2ade28b879f9bc8f.png)

### Qwen3 (Dense)
先来看看 Qwen3 Dense 模型架构。截至目前，Qwen3 0.6B 可能是当前世代中体量最小的开源权重模型之一。因此，在大多数用途上，Qwen3 0.6B 已经取代了 Llama 3 1B。

在本地运行时，它具有很高的每秒生成 token 数（token/sec）和很低的显存占用，非常适合轻量部署。而且因为参数量小，对于想在本地进行训练实验（例如教学用途）的人来说，也非常友好。

![图 18：Qwen3 0.6B 与 Llama 3 1B 架构对比图。](../img/d28f8a143eaa8d0a.png)

可以看到，Qwen3 架构更深（有更多的 transformer 层），而 Llama 3 架构更宽（具有更多的注意力头）。

如果你对一个没有外部第三方 LLM 库依赖的可读 Qwen3 实现感兴趣，我最近从零开始实现了 [Qwen3 from scratch (in pure PyTorch)](https://github.com/rasbt/LLMs-from-scratch/tree/main/ch05/11_qwen3).

### Qwen3 (MoE)
如前所述，Qwen3 系列还包括两个 MoE（Sparse）变体。那么，为什么像 Qwen3 这样的架构会同时发布普通（Dense）和 MoE（Sparse）版本呢？

正如本文开头所提到的，MoE 变体旨在降低大规模基础模型的推理成本。提供 Dense 和 MoE 两种版本，可以让用户根据不同的目标与资源约束灵活选择。

通过同时发布这两类模型，Qwen3 系列能够覆盖更广泛的应用场景：致密模型强调鲁棒性、简单性和可微调性；MoE 模型则面向大规模部署中的推理效率。

![图 19：DeepSeek-V3 与 Qwen3 235B-A22B 架构对比。](../img/bf2204bd2dc947ac.png)

如上图所示，DeepSeek-V3 和 Qwen3 235B-A22B 在架构上非常相似。不过值得注意的是，<mark>Qwen3 模型取消了共享专家（此前的 Qwen2.5-MoE 等模型采用了共享专家机制）。</mark>

**Update. **Qwen3 的开发者之一林[俊阳](https://x.com/JustinLin610/status/1947364862184853626)这样回应：当时我们发现共享专家的改进不够显著，我们担心共享专家带来的推理优化。说实话，这个问题没有一个直接的答案。

---

## SmolLM3
SmolLM3 或许不像本文其他提到的大模型那样广为人知，但作者认为它依然值得纳入讨论，因为该模型在仅有约 30 亿参数的体量下，展现出非常出色的建模性能，定位介于 Qwen3 的 17 亿参数模型与 40 亿参数模型之间，如下图所示。

此外，SmolLM3 也像 OLMo 一样公开了大量训练细节，这在业内并不常见，因此尤为值得称赞。

![图 20：SmolLM3 相较于 Qwen3 1.7B 和 4B，以及 Llama 3 3B 和 Gemma 3 4B 的胜率比较。](../img/da5d69a02309181e.png)

如下面的架构对比图所示，SmolLM3 的整体结构相对标准。不过，其中最有趣的一点或许是它采用了 无位置嵌入（NoPE）机制。

![图 21：Qwen3 4B 与 SmolLM3 3B 的并排架构对比图](../img/185bc90856264846.png)<sup></sup>

### No Positional Embeddings (NoPE)
在 LLM 的背景下，NoPE 是一种较早提出的理念，该方法旨在移除显式的位置编码信息注入机制，例如早期 GPT 架构中常用的绝对位置嵌入，或当前主流的 RoPE（旋转位置编码）。

在基于 Transformer 的语言模型中，位置编码通常是必要的，因为**自注意力机制默认对输入序列中的 token 顺序不敏感**，即每个 token 被独立处理。为了解决这一问题，绝对位置嵌入通过添加一个额外的嵌入层，将位置信息与 token 嵌入相加，从而为模型提供序列顺序感知能力。

![图 22：展示了绝对位置嵌入的机制](../img/c0095a3303dbadc9.png)

相比之下，RoPE 通过将 Query 和 Key 向量按 token 的位置进行旋转来注入位置信息。

而在 NoPE 层中，则完全不加入任何位置编码信息：没有固定的、没有可学习的，也没有相对位置编码 —— 什么都没有。

即使没有显式的位置编码，模型依然可以通过因果注意力掩码知道哪些 token 是在前面。这个掩码会阻止每个 token 访问其后的 token，从而保证了自回归顺序的正确性。也就是说，位于位置 t 的 token 只能「看到」位置小于等于 t 的 token。

总结来说，**NoPE 不仅不需要注入位置编码，还在序列长度泛化方面更具优势**。也就是说，随着输入序列长度的增加，模型的表现下降幅度更小。如下图所示：

![图 23：展示了 NoPE 在长度泛化上的优势表现。](../img/52b1071bb9743ff2.png)

正因如此，SmolLM3 团队在实际应用中，并未在每一层都使用 NoPE，而是选择在每 4 层中使用一次 NoPE（或说每 4 层省略一次 RoPE），作为一种折中策略。

> 关于 NoPE 的更多细节，请参阅以下论文：
>
> + 论文标题：The Impact of Positional Encoding on Length Generalization in Transformers
> + 论文链接：[https://arxiv.org/abs/2305.19466](https://arxiv.org/abs/2305.19466)
>

---

## Kimi K2
> 技术报告：[Kimi-K2/tech_report.pdfatmain·MoonshotAI/Kimi-K2·GitHub](https://github.com/MoonshotAI/Kimi-K2/blob/main/tech_report.pdf)
>

Kimi K2 最近因其出色的性能在 AI 社区引起了巨大反响。作为一个开源权重模型，它在多个基准测试中表现堪比 Google 的 Gemini、Anthropic 的 Claude 和 OpenAI 的 ChatGPT 等顶级闭源模型。

一个值得注意的方面是，它在训练中**首次在此规模的生产级模型中使用了 **`**<font style="color:rgb(51, 51, 51);">Muon</font>**`** 优化器的变体，而非传统的 **`**<font style="color:rgb(51, 51, 51);">AdamW</font>**`。

据作者所知，这是 Muon 优化器首次在超大模型中应用（此前仅在最多 160 亿参数规模上展示过可扩展性）。这一选择带来了极为理想的训练损失曲线，很可能正是 Kimi  K2 能在上述各项基准测试中脱颖而出的重要原因。

Kimi  K2 的参数规模达到了 1 万亿（1T），这无疑令人印象深刻。它可能是目前这一代中最大的 LLM（截至本文撰写时），在不考虑尚未发布的 Llama 4 Behemoth、闭源模型以及架构不同的 Google 1.6 万亿 Switch Transformer（其为编码器 - 解码器模型）前提下，Kimi  K2 几乎是无出其右的。

从架构上看，Kimi K2 基于本文开头提到的 DeepSeek-V3 架构，但进行了更大规模的扩展和增强，如下图所示（图略）。这也标志着一种「循环回归」：<mark>Kimi  K2 将 DeepSeek-V3 的设计理念推向了极致</mark>。

![图 25.1：DeepSeek V3 与 Kimi K2 架构对比。](../img/2fc2ab4d4a7c4276.png)

如上图所示，Kimi  K2 在整体架构上基本与 DeepSeek V3 保持一致，主要的差异在于：

+ Kimi K2 在 MoE 模块中使用了更多的专家，
+ 在 MLA 模块中使用了更少的注意力头（heads）。

**更新：**2025 年 11 月 6 日，Kimi K2 团队还发布了他们的新款“Thinking”车型。架构与上述 Kimi K2 没有变化，只是将上下文大小从 128k 扩展到 256k。

---

## GPT-OSS
> [https://magazine.sebastianraschka.com/p/from-gpt-2-to-gpt-oss-analyzing-the](https://magazine.sebastianraschka.com/p/from-gpt-2-to-gpt-oss-analyzing-the)
>

**gpt-oss** 是 OpenAI 于 2025 年 8 月正式推出的开源权重（Open-Weight）大语言模型系列，这是自 2019 年 GPT-2 以来他们的首批开放权模型。该系列专为强推理、智能体（Agentic）工具调用及低成本本地/边缘部署而设计。

gpt-oss 系列包含两款基于混合专家架构（MoE）的纯文本模型——gpt-oss-20b 和 gpt-oss-120b，如下图 26 所示。

![图 26：两款 GPT-OSS 模型的架构概述。](../img/d1c28108161f41dd.png)

**技术细节**：两款模型均支持 **128K** 上下文窗口，采用交替注意力机制（全上下文注意力 GQA 与 128-token 滑动窗口交替）以及可学习的 Attention Sink 技术。

为了在 128k 长上下文下避免二次方计算复杂度和 KV Cache 爆炸，gpt-oss 借鉴了类似 Gemma / Mistral 的混合注意力布局，在 Transformer 层之间**交替使用两种注意力模式**：

+ **奇数层（局部带状滑动窗口注意力）：** 每个 Token 仅关注其前方 **128 个 Token** 范围内的局部上下文（Window Size = 128），计算开销极低且 KV Cache 恒定。
+ **偶数层（全局密集注意力）：** 允许 Token 关注序列中的全部历史上下文，负责跨长距离的信息聚合与全局推理。

### Attention Sink（注意力汇）机制
在标准的自回归 Transformer 中，由于 Softmax 归一化要求所有注意力权重之和必须严格等于 $1$，当当前 Token 在上下文中找不到强相关的语义目标时（例如长推理链条中的格式词、停用词，或滑动窗口移出早期内容时），模型往往会被迫把大量“多余”的注意力权重倾倒在序列的第一个 Token（通常是 `<BOS>` 或初始系统提示词）上——这一现象在学术界被称为 **Attention Sink**。

在传统模型中，这种“被迫聚焦于首个 Token”的行为属于训练中自发涌现的副作用，容易在长上下文滑动窗口切换时引发**注意力分布剧烈震荡**和**数值溢出（激活值异常尖峰）**。gpt-oss 对此进行了显式的结构化改造：

可学习的虚拟 Sink 参数（Learned Per-Head Sink Bias）

+ **不占用真实 Token 位置：** gpt-oss 并没有强迫模型去盯住序列里的第 1 个真实 Token，而是为**每一个注意力头（Attention Head）引入了一个独立的可学习标量参数（Sink Logit / Bias）**。
+ **写入 Softmax 分母但不关联 Value：** 在计算注意力得分时，这个可学习的标量会被拼接到当前 Token 对所有 Key 的点积得分向量末尾，共同参与 Softmax 归一化：

$\text{Attention}(Q, K, V) = \text{Softmax}\left(\frac{[Q K^T,\; s_{\text{head} }]}{\sqrt{d_k} }\right) \begin{bmatrix} V \ \mathbf{0} \end{bmatrix}$

其中 $s_{\text{head} }$ 就是该注意力头专属的 Sink 参数。由于它对应的 Value 向量恒为零（ $\mathbf{0}$），分配给它的注意力概率不会向输出注入任何冗余特征。

---

## Grok 2.5
---

## GLM4.5
> [2508.06471] [GLM-4.5:Agentic,Reasoning,andCoding(ARC)FoundationModels](https://arxiv.org/abs/2508.06471)
>

GLM-4.5的核心突破在于首次在单个模型中原生融合了三大关键能力（ARC），以衡量其通用人工智能（AGI）水平：

+ A(Agentic)智能体能力：模型与外部工具（如搜索引擎、代码编辑器、API）及现实世界进行交互，以完成多步复杂任务的能力。
+ R(Reasoning)复杂推理能力：解决需要多步逻辑推导的问题，尤其在数学、科学等领域的复杂问题求解能力。
+ C(Coding)高级编程能力：应对真实世界的软件工程任务，例如修复GitHub issue、全栈应用开发等。

其设计遵循“第一性原理”，旨在不损失原有通用能力的前提下，融合更多通用智能能力，标志着大模型从“知识库”向“求解器”的演进。  
![图 34：GLM-4.5 与尺寸相近的 Qwen3 模型。](../img/a21d87377ef4138e.png)

4.5的模型架构跟其他主流开源模型类似，都采用了MOE训练。但 GLM-4.5 采用了 DeepSeek V3 首次引入的结构选择：在 Mixture-of-Experts（MoE）模块之前，先有 3 层致密层。为什么？从多个密集层开始，可以提升大型 MoE 系统的收敛稳定性和整体性能。如果立即引入 MoE 路由，稀疏的专家选择不稳定性可能会干扰早期的句法和语义特征提取。

GLM4.5包含两个主要版本：

| 模型版本 | 总参数量 | 激活参数量 | 网络层数 | 专家数量 |
| --- | --- | --- | --- | --- |
| GLM-4.5 | 3550亿 | 320亿 | 89层 | 160个 |
| GLM-4.5-Air | 1060亿 | 120亿 | 45层 | 128个 |


主要技术特点包括：

+ 深而非宽的设计：借鉴了DeepSeek-V3的部分思想，但减少了模型宽度（隐藏维度为5120），增加了模型深度（最多89层）。这种设计被认为对提升推理能力更有效。
+ 注意力机制优化：
    - 采用分组查询注意力（Grouped-Query Attention,GQA），提升长上下文处理的效率。
    - 使用多达96个注意力头（约为Llama3的1.5倍），虽未显著降低训练损失，但在MMLU、BBH等推理基准上表现更好。
    - 引入RoPE（旋转位置编码）并调整其基频至1,000,000，以支持长达128K的上下文窗口。
    - 应用QK-Norm稳定注意力logits的范围，防止训练不稳定。
+ 高效的MoE路由：采用无损平衡路由（loss-free balance routing）和Sigmoid门控机制，确保专家负载均衡。
+ 推测式解码支持：在多Token预测（MTP）层中加入MoE层，以支持推理阶段的推测式解码，从而提升生成速度。

---

## Qwen3-Next
2025 年 9 月 11 日，Qwen3 团队发布了 Qwen3 Next 80B-A3B（图 35），提供 Instruct 和 Thinking 两种版本。虽然其设计基于之前讨论的 Qwen3 架构，但我将其作为单独条目列入此处，以保持图号编号一致，并引起对其部分设计变化的关注。

### 专家数量和规模
新的 Qwen3 Next 架构之所以引人注目，是因为它比之前的 235B-A22B 模型小了 3 倍（图 35），但引入了四倍的专家数量，甚至增加了一个共享专家。<mark>这两种设计选择（高专家数量和包含共享专家）都是我在这次发布之前强调的未来方向</mark>，特别是在我链接在文章顶部的视频版本中。

![图 35：5 月份发布的原始 Qwen3 模型（左）与 9 月份发布的 Qwen3 Next 模型（右）。](../img/50481108a04bb403.jpeg)

### 12.2 **Gated DeltaNet + Gated Attention Hybrid**
另一个亮点是，它们用 [Gated DeltaNet](https://arxiv.org/abs/2412.06464) + [Gated Attention](https://arxiv.org/abs/2505.06708) 混合方式取代了常规注意力机制 ，这有助于实现原生 262k 令牌上下文长度的内存使用（之前的 235B-A22B 模型原生支持 32k，并在 YaRN 缩放时支持 131k ）。

那么这个新的注意力混合机制是如何工作的呢？与仍然标准的分组查询注意力（GQA）相比，后者虽然共享 K/V 以减少 KV 缓存大小和内存带宽（如前文所述，但其解码成本和缓存仍随序列长度增长），他们的混合机制以图 36 所示的比例将 Gated DeltaNet 模块与 Gated Attention 模块混合，比例为 3:1。

![图 36：Gated DeltaNet + Gated Attention 混合机制。注意这些模块以 3:1 的比例排列，意味着 3 个使用 Gated DeltaNet 的 Transformer 模块后跟 1 个使用 Gated Attention 的 Transformer 模块。](../img/59b235232c6f15a2.jpeg)

> 右下方的子图来自官方 Qwen3 博客：https://qwen.ai/blog?id=4074cca80393150c248e508aa62983f9cb7d27cd&from=research.latest-advancements-list
>

我们可以将 **Gated Attention** 模块视为可用于 GQA 的标准缩放点积注意力，但它有一些改进。门控注意力和普通 GQA 模块之间的主要区别是：

1. 一个输出门（由 Sigmoid 控制，通常按通道进行）在注意力结果被加回到残差之前对其进行缩放；
2. QKNorm 使用零中心的 RMSNorm，而不是标准的 RMSNorm；
3. partial RoPE (on a subset of dimensions).

请注意，这些本质上只是 GQA 的稳定性调整。

**Gated DeltaNet **是一个更显著的变化。在 DeltaNet 模块中，q、k、v 和两个门（α、β）由带有归一化的线性层和轻量级卷积层产生，该层用快速权重 Delta 规则更新替换了注意力机制。

然而，权衡在于 DeltaNet 提供的基于内容的检索不如全注意力精确，这也是为什么保留了一个门控注意力层。

鉴于注意力机制的计算复杂度呈平方级增长，DeltaNet 组件被添加以帮助提高内存效率。在"线性时间、无缓存"系列中，DeltaNet 模块本质上是一个 Mamba 的替代方案。Mamba 维护一个带有学习状态空间滤波器的状态（本质上是对时间进行动态卷积）。DeltaNet 维护一个由α和β更新的微小快速权重内存，并用 q 读取它，仅使用小的卷积来帮助形成 q、k、v、α、β。

$S_t = \alpha_t S_{t-1} - \beta_t (\alpha_t S_{t-1} k_t - v_t) k_t^\top$__

### 12.3 Multi-Token Prediction
上述两个小节描述了两个旨在提高效率的设计决策。除此之外，Qwen3 还在顶部增加了一种额外的效率技术：Multi-Token Prediction（MTP）。

（请注意，DeepSeek V3 & V3.2 以及后续的 GLM-4.5 和 MiniMax-M2 在训练中都使用 MTP；然而，由于这是一种训练技术，我在架构比较中并未明确讨论它。）

MTP 训练 LLM 在每一步预测多个未来 token，而不是一个。在这里，在每个位置 t，小的额外头部（线性层）输出 t+1...t+k 的 logits，我们对这些偏移量（在 MTP 论文中，研究人员建议 k=4）求交叉熵损失。这个额外的信号可以加速训练，推理可能仍然可以一次生成一个 token。然而，额外的头部可以用于推测解码（speculative multi-token decoding），Qwen3-Next 似乎就是这样做的，但是细节仍然有些少：

> Qwen3-Next 引入了一种原生的多标记预测（MTP）机制，该机制不仅为推测解码提供了高接受率的 MTP 模块，还提升了整体性能。此外，Qwen3-Next 针对 MTP 的多步推理性能进行了专门优化，通过保持训练与推理之间的一致性进行多步训练，进一步提高了推测解码在实际场景中的接受率。来源：Qwen3-Next 博客文章
>

### 12.4 Qwen3-Coder-Next
2026 年 2 月初，Qwen3 团队分享了 80B Qwen3-Coder-Next 模型（3B 参数激活），该模型在编程任务上表现优异，大幅超越了 DeepSeek V3.2（37B 参数激活）、Kimi K2.5 和 GLM-4.5（均为 32B 参数激活）等更大规模的模型。

此外，Qwen3-Coder-Next 在 SWE-Bench Pro 性能测试中与 Claude-Sonnet-4.5 大致相当（且仅略低于 Claude-Opus-4.5），这对于一个开源权重模型来说令人印象深刻！

![](../img/a38cb723ab530962.png)

请注意，Qwen3-Coder-Next 的架构与 Qwen3-Next 80B 完全相同，正如我们之前讨论的那样（实际上，他们使用 Qwen3-Next 作为基础模型来训练 Qwen3-Coder-Next。由于这是一篇关于 LLM 架构的文章，训练细节不在讨论范围内。不过，感兴趣的读者可以在 [detailed technical report on GitHub](https://github.com/QwenLM/Qwen3-Coder/blob/main/qwen3_coder_next_tech_report.pdf) 上的详细技术报告中找到更多信息。

![](../img/95b174678c391ab8.png)

---

## MiniMax-M2
最近，很多开发者分享了针对效率优化的核心架构版本。一个例子是 Qwen3-Next（见上一节），它用快速门控 DeltaNet 模块替换了一些全注意力块。另一个例子是 DeepSeek V3.2，它使用稀疏注意力，这是一种线性注意力的变体，通过牺牲一些建模性能来换取计算性能的提升（我计划在即将发表的文章中更详细地介绍这种机制）。

现在，MiniMax-M1 与上述模型属于同一类优化，因为它使用线性注意力变体（lightning attention），这种注意力变体比常规（完整）注意力更高效。我原本没有涵盖 MiniMax M1，因为它不像这里讨论的其他模型那么流行。然而，他们最新的 MiniMax-M2 发布目前被认为是最好的开源权重模型（根据基准性能），这使得它变得无法忽视。

![图 37：MiniMax-M2 与其他流行的开源权重和专有 LLMs 的基准性能比较。图片来自官方模型中心发布说明文件。](../img/4ca2491c44947800.jpeg)

如下图所示，我将 MiniMax-M2 与其他解码器风格的 Transformer LLMs 分为一组，因为它没有使用 MiniMax-M1 中提出的lightning attention变体。相反，开发者回到了使用完整注意力，这可能是为了提高建模（和基准）性能。

![图 38：本文涵盖的主要 LLMs 的时间线，旁边是一些构成更高效替代方案的关注混合模型，它们在建模性能上有所牺牲，以换取更高的效率。](../img/ce1bea5992278315.jpeg)

总体而言，MiniMax-M2 与 Qwen3 惊人地相似。除了改变层数、大小等之外，它整体上使用了相同的组件。

### 13.1 Per-Layer QK-Norm
这里值得注意的一个亮点是，MiniMax-M2 使用了一种所谓的“per_layer” QK-Norm，而不是常规的 QK-Norm。仔细查看代码可以发现，它在注意力机制中是这样实现的：

```python
self.q_norm = MiniMaxText01RMSNormTP(self.head_dim * self.total_num_heads, eps=...)

self.k_norm = MiniMaxText01RMSNormTP(self.head_dim * self.total_num_kv_heads, eps=...)
```

在这里， `<font style="color:rgb(54, 55, 55);">hidden_size</font>` 等于连接的头部（ `<font style="color:rgb(54, 55, 55);">num_heads * head_dim</font>` ），因此 RMSNorm 具有一个具有每个头部（以及每个头部维度）的不同参数的缩放向量。

所以，“ `<font style="color:rgb(54, 55, 55);">per_layer</font>` ”表示 RMSNorm（如前文所述，用于 QK-Norm）在每个 Transformer 块中定义（与常规 QK-Norm 相同），但除此之外，它不是跨注意力头复用，而是每个注意力头都有一个独特的 QK-Norm。

模型配置文件还包括滑动窗口注意力设置（类似于第 3 节中的 Gemma 3），但与第 4 节讨论的 Mistral 3.1 一样，默认情况下是禁用的。

除此之外，除了每层的 QK-Norm 外，其架构与 Qwen3 非常相似，如下图所示。

![](../img/5a04f38061f68c4f.jpeg)

Figure 39: Comparison between Qwen3 and MiniMax-M2.  
图 39：Qwen3 与 MiniMax-M2 的比较。

### 13.2 更稀疏的 MoE
从下图可以看出，其他有趣的特点包括它们不使用共享专家（类似于 Qwen3，但不同于 Qwen3-Next）。如前所述，在我看来，共享专家是有用的，因为它们减少了其他专家之间的冗余。

此外，从上图可以看出，MiniMax-M2 的“稀疏性”是 Qwen3 的两倍。也就是说，在 Qwen3 235B-A22B 大致相同的大小下，MiniMax-M2 每个 token 只有 10B 的活跃专家，而不是 22B（即 MiniMax-M2 每次推理步骤中使用的参数为 4.37%，而 Qwen3 使用 9.36%的活跃 token）。

### 13.3 Partial RoPE
最后，与 MiniMax-M1 类似，MiniMax-M2 在注意力模块内部使用“Partial” RoPE 代替常规 RoPE 来编码位置信息。与常规 RoPE 类似，旋转操作在应用 QK-Norm 后应用于查询和键。

这里的“Partial” RoPE 意味着每个头的第一个 `<font style="color:rgb(54, 55, 55);">rotary_dim</font>` 通道获得旋转位置编码，而其余的 `<font style="color:rgb(54, 55, 55);">head_dim - rotary_dim</font>` 通道保持不变。

在官方的 M1 [README](https://github.com/MiniMax-AI/MiniMax-01) 文件中，开发者提到

> 旋转位置嵌入（RoPE）应用于注意力头维度的一半，基础频率为 10,000,000
>

我们可以这样想象：

```plain
Full RoPE:     [r r r r r r r r]
Partial RoPE:  [r r r r — — — —]
```

在上述概念图示中，“r”表示旋转（位置编码）的维度，而虚线表示未受影响的维度。

这样做有什么意义呢？在 M1 论文中，开发者们指出：

> …在 softmax 注意力维度的另一半上实现 RoPE，可以实现长度外推而不降低性能。  
我的推测是，这可以防止长序列“过度”旋转，尤其是那些比训练数据集中最长文档还要长的序列。也就是说，这里的理由可能是，不进行旋转比模型在训练中未曾见过的“糟糕”或“过于极端”的旋转要好。
>

---

## Kimi Linear
最近线性注意力机制的复兴，旨在提升大型语言模型的效率。

**线性注意力（Linear Attention）**是突破标准 Softmax 注意力  $O(L^2) \$ 计算复杂度与随序列长度线性膨胀的 KV Cache 显存瓶颈的核心路线。其核心思想是**去掉非线性的 ** $\exp(\cdot)$** 归一化，利用矩阵乘法结合律，将注意力机制重构成一种带有“隐藏状态矩阵（State Matrix）”的循环神经网络（RNN）**，从而在训练时保持并行计算，在推理时实现每步  $O(1)$** 复杂度与恒定显存**。

### 标准注意力与二次成本
标准缩放点积注意力的矩阵计算公式为：

$\text{Attention}(\boldsymbol{Q}, \boldsymbol{K}, \boldsymbol{V}) = \text{softmax}\left(\frac{\boldsymbol{Q}\boldsymbol{K}^T}{\sqrt{d} }\right)\boldsymbol{V}$

对于序列中的第 $t$ 个查询向量 $\boldsymbol{q}_t \in \mathbb{R}^{d}$，其自回归输出 $\boldsymbol{o}_t \in \mathbb{R}^{d}$ 的逐项求和形式为：

$\boldsymbol{o}_t = \frac{\sum_{i=1}^{t} \exp\left(\frac{\boldsymbol{q}_t^T \boldsymbol{k}_i}{\sqrt{d} }\right) \boldsymbol{v}_i}{\sum_{i=1}^{t} \exp\left(\frac{\boldsymbol{q}_t^T \boldsymbol{k}_i}{\sqrt{d} }\right)}$

**核心瓶颈： **由于非线性指数核 $\exp\left({\boldsymbol{q}_t^T \boldsymbol{k}_i}\right) \$ 无法拆分为独立关于 $\boldsymbol{q}_t$ 和 $\boldsymbol{k}_i$ 的乘积，无法提前聚合历史状态。自回归推理时必须缓存所有历史的 $\boldsymbol{k}_i$ 和 $\boldsymbol{v}_i$（即 KV Cache），导致全序列计算复杂度为 $\mathcal{O}(N^2 d)$，单步 Decode 的访存复杂度和显存占用随序列长度 $N$ 呈 $\mathcal{O}(N d)$ 线性增长。

### 线性注意力（Linear Attention）近似
最早的一篇是 2020 年的《[Transformers are RNNs: Fast Autoregressive Transformers with Linear Attention](https://arxiv.org/abs/2006.16236)》论文，研究人员在其中近似了注意力机制：

$\text{Attention}(\boldsymbol{Q}, \boldsymbol{K}, \boldsymbol{V}) = \text{softmax}\left(\frac{\boldsymbol{Q}\boldsymbol{K}^T}{\sqrt{d} }\right)\boldsymbol{V} \approx \phi(\boldsymbol{Q})\left(\phi(\boldsymbol{K})^T \boldsymbol{V}\right)$

这里，φ（·）是一个核特征函数，设置为  $\phi(x) =\text{elu}(x)+1$。

**复杂度降维：** 这种近似计算十分高效，因为它避免了显式计算  $n \times n$ 次注意力矩阵  $QK^T$，不再执行所有成对 Token 交互（这会消耗  $\mathcal{O}(N^2)$ 的时间和显存）。通过先计算  $\phi(\boldsymbol{K})^T \boldsymbol{V} \in \mathbb{R}^{d \times d}$，计算复杂度从  $\mathcal{O}(N^2 d)$ 骤降至  $\mathcal{O}(N d^2)$。当序列长度  $N \gg d$（例如  $N = 128\text{k}, d = 128$）时，带来了数量级的吞吐提升。

![](../img/762bba6484045e92.png)

然而，Linear attention 并未真正获得广泛支持，因为它们降低了模型的准确性，而且我也从未见过这些变体被应用到开放权重、最先进的大型语言模型中。

### 线性注意力复苏
25年下半年，线性注意力变体出现了小小的复兴。第一个值得关注的模型是带有** lightning attention **的 [MiniMax-M1](https://arxiv.org/abs/2506.13585)，这是一个 456B 参数混合专家（MoE）模型，活跃参数为 46B，于六月发布。

随后，在八月，Qwen3 团队推出了 Qwen3-Next；在九月，DeepSeek 团队宣布发布了 DeepSeek v3.2。这三种型号（MiniMax-M1、Qwen3-Next、DeepSeek V3.2）在大多数或全部层中用高效的线性变体取代了传统的二次注意力变体。

> 有趣的是，最近出现了一个剧情转折，MiniMax 团队发布了新的 230B 参数 M2 模型（见第 13 节讨论），without linear attention，恢复了常规关注。团队表示，线性注意力在生产型大型语言模型中非常棘手。它在常规提示下似乎工作得不错，但在推理和多回合任务方面准确度较低，而这些任务不仅对常规聊天会话重要，对代理应用同样重要。
>

10 月，Kimi 团队发布 了带有线性关注的新 [Kimi Linear](https://arxiv.org/abs/2510.26692) 模型。

![图41：线性注意力混合架构概述。](../img/aebcc23e9fe2e2ae.png)

### Kimi Delta Attention
Kimi Linear 通过 Kimi Delta Attention（KDA）机制修改了 Qwen3-Next 的线性注意力机制，该机制本质上是门控 DeltaNet 的精炼。Qwen3-Next 采用标量门（每个注意力中心一个值）来控制内存衰减速率，而 Kimi Linear 则用每个特征维度的逐通道门控来替代它。作者认为，这能更好地控制记忆，进而提升长上下文推理能力。

此外，对于全注意力层，Kimi Linear 用多头潜在注意力（MLA）取代了 Qwen3-Next 的门控注意力层（本质上是带有输出门控的标准多头注意力层）。这与我们之前在 DeepSeek V3/R1 部分讨论过的 MLA 机制相同，但多了一个门。

Kimi Linear 在长上下文和推理基准测试中优于 MLA 的表现，使得线性注意力变体再次为更大型的先进模型带来希望。话虽如此，Kimi Linear 的参数尺寸是 48B，但比 Kimi K2 小了 20 倍。很值得关注的是，Kimi 团队是否会在即将推出的 K3 上采用这种做法。

> **更新：**K3 架构设计的核心在于混合注意力（三层 Kimi Delta Attention 配一层 Gated MLA）。在深度方向上，通过注意力残差（AttnRes）跨层共享信息；宽度方向上，每层注意力后面接一个 Stable LatentMoE，从 **896** 个专家里每次只挑 **16** 个干活，并引入 SiTU-GLU 激活函数与 分位点平衡（Quantile Balancing, QB） 机制以确保极端稀疏条件下的训练稳定性。
>

---

## Olmo 3 Thinking
Allen AI 于 11 月 20 日发布了新的 Olmo 3 7B 和 32B 模型。（官方拼写已从 OLMo 更改为 Olmo，本节将采用这一拼写。）

如前所述，Olmo 模型总是引人注目，因为它们是完全开源的。在这里，这意味着团队还分享了详细的训练报告、多个检查点、训练数据信息等等。换句话说，Olmo 模型是完全透明的。

此次，Olmo 套件还新增了一种推理模型版本（除了基础模型和指令模型之外），Olmo 3 的技术报告中有很多关于训练的有趣细节。然而，由于这是一篇关于架构比较的文章，本节仅关注 Olmo 3 的架构。

与 Olmo 3 最接近进行比较的模型是 Qwen3，因为 Qwen3 系列有两个规模相似的模型，且 Qwen3 模型的性能也相似。

First, let’s take a look at the smaller of the two, Olmo 3 7B.

![图 44：Olmo 3 7B 和 Qwen3 8B 并排对比。](../img/8e80979384bc3b0e.jpeg)

如我们所见，Olmo 3 的架构与 Qwen3 相对相似。但值得注意的是，这很可能主要受 Olmo 2 前辈的启发，而不是 Qwen3。

与 Olmo 2 类似，Olmo 3 仍然使用post-norm而不是pre-norm，因为在 Olmo 2 的论文中他们发现后规范化可以稳定训练。

有趣的是，7B 模型仍然使用类似于 Olmo 2 的多头注意力机制。然而，为了提高效率并缩小 KV 缓存大小，他们现在使用滑动窗口注意力（例如，类似于 Gemma 3）。

Next, let’s look at the 32B model.

![图 45：Olmo 3 32B 和 Qwen3 32B 并排对比。](../img/fffc2f11b174b5f7.jpeg)

总体来说，这是相同的架构，只是规模更大。此外，比例（例如，从输入到前馈层中间大小的转换，等等）大致与 Qwen3 中的比例相匹配。

我的猜测是，由于词汇量较小，该架构最初比 Qwen3 要小一些，然后他们将 Qwen 3 中的中间大小扩展从 5 倍增加到 Olmo 3 中的 5.4 倍，以拥有一个 32B 模型进行直接比较。

另外，请注意 32B 模型使用了分组查询注意力。

也许一个小细节是，Olmo 3 使用 YaRN 进行上下文扩展，以支持 64k 的上下文长度，但仅用于全局（非滑动窗口注意力）层。（YaRN 本质上是一种仔细的 RoPE 重缩放技术，有助于在长上下文大小下更好地保持模型质量。）

在 Qwen3 中，YaRN 是可选的，用于将原生上下文从 32k 个 token 扩展到 131k 个 token。

如果您对额外的架构细节感兴趣，我在这里用独立笔记本从零实现了 Olmo 3。[here](https://github.com/rasbt/LLMs-from-scratch/blob/main/ch05/13_olmo3/standalone-olmo3.ipynb)

![](../img/70d2323680de4195.jpeg)

Figure 46: [Olmo 3 from-scratch implementation](https://github.com/rasbt/LLMs-from-scratch/blob/main/ch05/13_olmo3/standalone-olmo3.ipynb)

---

## DeepSeek V3.2
本文始于 DeepSeek V3，该模型于 2024 年 12 月发布。当时 DeepSeek 有多款发布，但我基本忽略了它们，因为它们不像 DeepSeek V3 和 DeepSeek R1 那样是大型旗舰模型发布。

不过，DeepSeek V3.2 发布非常重大，在某些基准测试中它与当前的 GPT-5.1 和 Gemini 3.0 Pro 型号相当。

![图 47：自 DeepSeek V3 以来 DeepSeek 模型的发布时间线。主要模型以红色显示。](../img/a534ffb600ae748f.jpeg)

架构总体上与 DeepSeek V3 相似，但他们增加了一种<u>稀疏注意力机制 DSA </u>来提高效率。

+ 在原有的 MoE 与多头潜在注意力（MLA）基础上，新增了由**闪电索引器（Lightning Indexer）和Token 选择器**组成的 DSA 机制。
+ **吸收 DeepSeekMath V2 的自我验证与自我精炼机制**：为解决传统强化学习（RLVR）“只看最终答案、无法保证中间推导严谨”的痛点，V3.2 融入了 DeepSeekMath V2 的方法。训练时利用证明验证器（LLM 2）和元验证器（LLM 3）以类似 GAN 的对抗方式监督推理过程，使模型在推理阶段无需挂载外部验证模型即可实现单模型“生成+自检+迭代修正”的闭环。
+ **混合奖励机制（RLVR + 生成式奖励模型）**：相比 R1 仅依赖可验证规则的纯 RLVR 路线，DeepSeek V3.2 采用了混合强化学习策略——在数学、代码和智能体（Agent）任务上使用基于规则的结果奖励、长度惩罚及语言一致性奖励；而在缺乏符号验证器的通用对话任务上，引入基于特定评分标准（Rubrics）的生成式奖励模型（LLM-as-a-judge）。
+ 针对稳定性与 Off-Policy 偏差的 GRPO 算法改进

![图 48：MLA + DSA](../img/338a77993b5fb68b.jpeg)

---

## Mistral 3
2025 年 12 月 2 日，DeepSeek V3.2 发布后一天，Mistral 团队发布了他们新的 Mistral 3 模型系列。这包括三个较小的密集模型（3B、8B 和 14B），其中包括三款以 Ministral 3 名义推出的小型密集模型（3B、8B 和 14B），以及他们新的 Mistral 3 大型旗舰模型，该型号参数为 675B，MoE 为激活状态为 41B。更具体地说，Mistral 3 大型模型包括

+ 一个 673B 参数的 MoE 语言模型和 39B 激活参数
+ 一个 2.5B 视觉编码器

<mark>Mistral 3 Large 的架构与 DeepSeek V3 和 V3.1 完全相同！</mark>唯一的区别是，专家人数增加了 2 倍，同时专家人数减少了同样的倍数。

![图 50：DeepSeek V3 和 Mistral 3 Large 并排展示。](../img/e999d4b86aa06caf.png)

然而，虽然它们在本质上具有相同的架构，但 Mistral 团队很可能从头开始训练 Mistral 3，而不是从 DeepSeek V3 初始化并进一步训练，因为 Mistral 使用自己的分词器。

继 Kimi K2 之后，Mistral 3 现已成为第二个采用 DeepSeek V3 架构的型号系列。然而，Kimi K2 团队将模型规模从 671B 放大到 1 万亿，而 Mistral 3 团队仅调整了专家尺寸比例，并增加了视觉编码器以支持多模态。不过，是的，为什么不呢？我觉得 DeepSeek V3 是一个相当扎实的架构设计，而且它还在 MoE 和 MLA 效率方面表现出色。那么，为什么要改变那些没坏的东西呢？如今很多秘诀都集中在培训流程和推理量度策略中。

---

## Nemotron 3
NVIDIA 刚刚于 2025 年 12 月 15 日发布了他们 Nemotron 系列的最新作品——Nemotron 3。Nemotron 的好处在于，它不仅仅附带开放权重和技术报告 ，NVIDIA 还共享类似 Olmo 3 的数据集和训练代码 。

根据发布文章的介绍，Nemotron 3 有三种尺寸：

1. Nano (30B-A3B)
2. Super (100B)
3. Ultra (500B)

从架构上看，这些模型采用了专家混合（MoE）Mamba-Transformer 混合架构。

![](../img/084f75ffb438a969.jpeg)

Figure 51: Outline of the Nemotron 3 Nano model, which is a Transformer-Mamba hybrid.  
图 51：Nemotron 3 Nano 模型的架构概述，其为 Transformer-Mamba 混合架构。

如上图所示，Nemotron 3 Nano（30B-A3B）是一个由 52 层混合 Mamba-Transformer 模型组成的架构，该模型交替嵌入 Mamba-2 序列建模模块和稀疏专家混合（MoE）前馈层，仅在少数层中使用自注意力机制。

上图内容繁多，但简而言之，该架构由 13 个宏模块组成，这些模块包含重复的 Mamba-2→MoE 子模块，以及几个 GQA 层。总共有 52 层，如果将宏模块和子模块相乘的话。

关于 MoE 模块，每个 MoE 层包含 128 个专家，但每个 token 仅激活 1 个共享专家和 6 个路由专家。

Gated DeltaNet 和 Mamba-2 层的相似之处在于，两者都用门控状态空间更新替换了标准注意力机制。这种状态空间风格模块背后的思路是，它维护一个运行中的隐藏状态，并通过学习到的门控混合新的输入。与注意力机制不同，它的扩展性是线性而非平方的，与输入序列长度成正比。

这种架构真正令人兴奋之处在于，与规模相似的纯 Transformer 架构相比，它的性能非常出色，同时实现了更高的每秒处理 token 数。

总的来说，这是一个有趣的方向，甚至比 Qwen3-Next 和 Kimi-Linear 在使用仅少数注意力层方面更为极端。然而，Transformer 架构的一个优势在于其在（真正）大规模下的性能。我很好奇 Nemotron 3 Super，尤其是 Ultra，会如何与 DeepSeek V3.2 相比。

---

## MiMo-V2-Flash
2025 年 12 月又有了一个令人印象深刻的作品。小米发布了最新款小米 MiMo-V2-Flash，其基准性能可与 DeepSeek V3.2 相当，但参数仅有一半，推理速度更快。这是一个 309B 专家混合（MoE）模型，每个token有 15 个激活参数。

有趣的是，它以 5:1 的比例使用滑动窗口注意力（SWA）和全局（常规）注意力，类似于 Gemma 3（见第 3 节）。然而，它采用了更具攻击性的滑动窗口尺寸（128），比 Gemma 3（1024）小了 8 倍。

![小米 MiMo-V2-Flash 与 DeepSeek V3.2](../img/909bff32558f0a03.png)

根据我的知识，这是迄今为止最大的滑动窗口注意力模型。

此外，小米模型使用多标记预测（MTP），如前文 12.3 节所述。

---

## Arcee AI Trinity Large
自上次 LLM 架构更新以来，已有一段时间了。1 月 27 日，我此前未曾关注过的 Arcee AI 开始在模型中心发布其开放权重的 400B Trinity 大型 LLM 版本，同时还发布了两个较小的变体。

他们的旗舰大型模型是一个 400B 参数的 MoE（13B 活跃参数）。两个较小的变体分别是 Trinity Mini（26B，3B 活跃参数）和 Trinity Nano（6B，1B 活跃参数）。

![图 53：Trinity 大型架构概述](../img/ad5da836a20f59ec.jpeg)

除了模型权重，Arcee AI 还发布了一份详细的技术报告，其中包含大量细节。

那么，让我们更仔细地看看 400B 旗舰模型。下图将其与之前讨论的 GLM 4.5（第 11 节）进行了比较，后者可能是最相似的，并且相对较小。此外，Trinity 技术报告显示，Trinity Large 和 GLM-4.5 基础模型的建模性能几乎相同（我猜他们没有拿它和更新的基础型号做比较，因为现在很多公司只分享他们经过微调的模型）。

![](../img/ace486574957e086.jpeg)

Figure 54: Arcee AI Trinity Large next to GLM 4.5 of a relatively similar size (400B vs 355B).  
图 54：Arcee AI 三体大型与尺寸相近的 GLM 4.5 并排（400B vs 355B）。

如上图 我们看到，Trinity 模型中添加了几个有趣的架构组件。

1. 首先，以 3:1 的比例使用交替的 local:global 注意力层，以及相对较大的滑动窗口大小 4096（也类似 Olmo 3）。
2. 使用 QK-Norm，这是一种将 RMSNorm 应用于键和查询以稳定训练的技术（如下图 4），并且在全局注意力层中不使用位置嵌入（NoPE），类似于 SmolLM3。
3. 使用一种门控注意力形式。它不是完整的 Gated DeltaNet， 但它采用了类似于 Qwen3-Next 中注意力机制的门控机制。通过在输出线性投影前的缩放点积添加元素级门控来修改标准注意力（如图所示），这减少了注意力陷阱并提高了长序列泛化能力。此外，它还有助于提高训练稳定性。

![图 55：Trinity Large 在注意力机制中使用的门控机制示意图。](../img/479541b51c348748.png)

您可能已经注意到，前面 Trinity Large 架构图中使用了四个（而不是两个）RMSNorm 层，乍一看它和 Gemma 3 很相似。

![](../img/09464dc472437b47.png)

总体来看，RMSNorm 的放置看起来像是类似 Gemma 3 的 RMSNorm，但这里的特殊之处在于第二个 RMSNorm（每个区块）的增益是深度缩放的，也就是说它初始化成大约是 1 / sqrt（L）（L 代表总层数）。因此，在训练初期，残余更新从小范围开始，随着模型学习合适的尺度而逐渐扩大。



最后，关于训练改进有一些有趣的细节（新的 MoE 负载均衡策略和另一种使用 MuOpt 优化器的改进），但由于这是一篇架构文章，这些内容不在讨论范围之内。

---

## Kimi K2.5（2026.01）
在 1 月 27 日发布，Kimi K2.5 是一个拥有 1 万亿参数的原生多模态智能体模型（总参数 1T，每 Token 激活 32B，61 层，384 专家 MoE）。

![架构与 Kimi K2 相似，而 Kimi K2 则是 DeepSeek V3 架构的放大版本。](../img/50ebba260591d3ea.png)

相比 K2 的核心更新：

1. 从纯文本跃迁至原生多模态（Native Multimodality）：引入自研视觉编码器（MoonViT-3D），在海量图文、视频与 UI Token 上进行联合预训练，而非外挂视觉模块。
2. 首创 Agent 集群（Agent Swarm）并行范式：突破单智能体串行执行的瓶颈，K2.5 可自我编排并调度多达 100 个子智能体并行工作（独立搜索、阅读、分析与汇总），在复杂深度研究与大规模检索任务中将端到端耗时缩短高达 4.5 倍。
3. **其他架构 的改动主要包含：**
    1. expert 数量，256vs384.
    2. 注意力头更少，128vs64
    3. 词汇量更多129K vs 160K
    4. 更少的dense FFN(稠密前馈神经网络), 3 block vs 1 block 
    5. 无分组的简化版 router

---

## GLM-5（2026.02）
2026 年 2 月 12，z.AI（智谱 AI）发布的 GLM-5 意义重大，因为在发布时，它似乎与主要旗舰 LLM 产品不相上下，包括 GPT-5.2 超高、Gemini Pro 3 和 Claude 4.6 Opus。

与我在本文早些时候介绍的 GLM-4.5 模型（参见第 11 节）相比，其继任者 GLM-5 的规模翻了一番：参数量从 355B 增加到 744B。这一尺寸的增加使 GLM-5 在规模上介于 DeepSeek V3.2（671B）和 Kimi K2.5（1T）之间。

![图 57：GLM 架构与基准测试的对比](../img/78f92373acc5cea6.png)

对比上一代，GLM-5 完成底座架构大换血（转向 MLA + DSA 稀疏注意力与大规模异步 RL）

+ **引入 MLA + DSA（DeepSeek 稀疏注意力）**：在多头潜在注意力（MLA，KV 潜在维度 512）基础上，集成了轻量级 Lightning Indexer（闪电索引器）驱动的动态稀疏注意力（DSA，每步动态筛选 Top-2048 Token），在大幅扩大参数规模（744B）的同时显著降低了处理长上下文时的显存与计算开销。
+ **多 Token 预测（MTP）原生集成**：在主干网络中内置 MTP 模块，兼顾预训练表征密度与推理阶段的投机解码（Speculative Decoding）吞吐

总规模较 GLM-4.7 增加主要来自专家数量的增加，从 160（GLM-4.7）扩展到 256（GLM-5），并略有增加图层尺寸（同时保持专家数量不变，8 expert + 1 名共享专家）。例如，嵌入维数和专家规模从 5,120 增加到 6,144，中间投影规模从 1,536 增加到 2,048。有趣的是，层数（Transformer 块）从 92x 减少到 78x。我猜测这是为了降低推理成本并使模型更快（因为层深度不能并行化）。

---

## MiniMax M2.5（2026.02）
随后发布的M2.5系列（2026年2月）在OpenRouter 平台爆火。M2.5 之所以受欢迎，部分原因在于它是一款更小、更便宜的型号，建模性能大致相近 GLM5（也就是说性价比不错）。

定位：延续 M2/M2.1 的高稀疏度轻量激活底座（每 Token 仅激活 10B 参数），主打极致推理速度（Lightning 版达 100 tok/s）与低成本生产级 Agent

![](../img/f03bcb912f5d0431.jpeg)

架构基本沿用，突破全在后训练与 RL 基础设施

+ **算法层**：继续演进自研的 **CISPO**（Clipped IS-weight Policy Optimization，裁剪重要性采样权重策略优化）算法，在多轮长程交互下保持极高的策略更新稳定性。
+ **系统工程层（Prefix Tree Merging）**：`Forge` 框架引入了前缀树合并（Prefix Tree Merging）策略，将多轮 Agent 采样中大量共享系统提示词（System Prompt）和历史工具调用前缀的线性轨迹，重构为前缀树结构进行联合前向与反向计算，消除了冗余前缀的重复计算，使大规模多步 RL 训练加速约 **40 倍**。

---

## Qwen 3.5（2026.02）
Qwen 团队在 <u>26 年 2 月</u>发布 Qwen3.5 系列模型，开源了从 `<font style="color:rgb(54, 55, 55);">0.8B</font>` 到 `<font style="color:rgb(54, 55, 55);">397B-A17B</font>`（MoE）的全尺寸矩阵。强制基准概述显示，Qwen3.5 在各个方面都超越了之前的 Qwen3-Max 模型，Qwen3.5 在纯粹的代理编码性能方面（例如 SWE-Bench 验证）似乎与 GLM-5 和 MiniMax M2.5 大致相当。

核心架构（相比 Qwen3 的重大重构）：

1. 混合线性注意力机制（Hybrid Attention）：全面引入 [Gated DeltaNet](/LLM/6.%E5%A4%A7%E6%A8%A1%E5%9E%8B%E6%9E%B6%E6%9E%84%E6%BC%94%E8%BF%9B/Attention%20in%20LLMs)（门控增量网络，线性注意力循环层） 与标准 Full Attention 交替堆叠的混合架构，大幅削减了长序列下的 KV Cache 显存占用与 Decode 延迟。
2. 极致的 MoE 稀疏性。激活率不到 5%，这比常见的 MoE 模型（通常激活 10%-15%）更加稀疏。这意味着模型拥有巨大的知识容量，但推理成本却被压缩到了中等尺寸模型的水平。
3. 原生多模态融合（Native VLM）：摒弃了以往 Qwen-VL“外挂独立视觉编码器再对齐”的方案，从预训练阶段即联合训练文本、图像、UI 截图与结构化数据，具备像素级 UI 元素对齐与跨应用操作能力。
4. 词表扩容与多 Token 预测（MTP）：词表扩大至 25 万，并集成 Multi-Token Prediction（单步预测多个后续 Token），在 201 种语言上实现了 10%～60% 的 Token 编码成本下降与推理加速。

---

## GLM-5.2（2026.06）
GLM-5 完成底座架构大换血（转向 MLA + DSA 稀疏注意力与大规模异步 RL）

GLM-5.1 在 GLM-5 架构底座上，进行了重度长程 RL 后训练缩放。

GLM-5.2 针对 **1M 超长上下文** 与 **DSA 索引计算瓶颈** 进行底层微架构手术的效率与长文旗舰。

核心架构与训练更新点：

1. **首创 IndexShare（跨层共享稀疏索引器）**：在 GLM-5 中，每一层 DSA 都需要独立计算一次 Token 重要性索引（Indexer），在 1M 上下文下带来了可观的计算与显存冗余。GLM-5.2 打破了逐层独立索引的设计，采用“前 3 层独立计算 + 后续每 4 层为一组（1 独立层 + 3 共享层）复用索引结果”的混合共享架构，直接将 1M 上下文的推理成本砍至原来的三分之一，同时保持无损检索精度。
2. **引入 Interleaved RoPE（交错旋转位置编码）**：配合长序列窗口进一步增强超长距离的相对位置外推与细节召回能力，原生上下文窗口正式拓展至 **1M（100 万 Token）**。
3. **多 Token 预测与后训练采样改进（MTP Reject Sampling / TV Loss）**：在后训练阶段结合基于 MTP 的拒绝采样（Rejection Sampling）与全变差损失（TV Loss）约束，提升长文输出的一致性与采样加速比。

---

## MiniMax-M3（2026.06）
代际架构大重构！参数规模翻倍（总参从 229B 扩至 428B，每 Token 激活从 10B 扩至 23B，60 层、128 专家），从纯文本基座正式跃迁为原生多模态 + `1M` 超长上下文旗舰。

+ 使用稀疏注意力算子：**MiniMax Sparse Attention（MSA）** 替代传统全注意力机制，专为 100 万（1M）Token 超长上下文设计。
+ **原生多模态融合**架构（Step 0 联合训练）：摒弃外挂对齐方案，内置 32 层 CLIP 风格 ViT 视觉编码器，从预训练第 0 步（Step 0）起即在海量文本、图像、视频混合数据上进行联合预训练，原生支持视觉理解与多模态对话输入。



---

## Qwen3.8 系列 & Qwen3.8-Flash-Next（2026.08）
**定位**：分为两条线——主力旗舰线（`Qwen3.8-Max` / `Qwen3.8-2.4T-A95B`）与新一代架构技术预览版（`Qwen3.8-Flash-Next`）。

+ Qwen3.8 主力线更新（相比 Qwen3.7）：
    - **超大稀疏 MoE 开源下放**：推出总参数达 **2.4 万亿**、单步激活 **950 亿**（`2.4T-A95B`）的开源旗舰模型，原生支持 1M 上下文，首次将 `Max` 级别体量的权重带入开源社区。
+ Qwen3.8-Flash-Next 的四大架构革新（属于 <u>Qwen4 预览版）</u>：
    1. **Attention 升级（GDN + QSA）**：在 Gated DeltaNet 线性层之上，用自研的 **Qwen Sparse Attention（QSA，稀疏注意力）** 取代了原有的部分 Full Attention 层，进一步打破长上下文的计算瓶颈。
    2. **Residual 升级（Gated Residual, GR）**：打破传统 Transformer 单一残差流的限制，将 Residual Stream 扩展为 **4 条并行路径**，并通过动态门控（Dynamic Gate）控制各层对多路特征流的读写（类似超连接 Hyper-Connections 思想的门控工程化）。
    3. **Embedding 升级（超大规模 N-gram Embedding）**：在主干网络（125B）之外，外挂了高达 **51B 参数的 N-gram Embedding 表**。通过显式的词组级哈希查表分担底层词法与静态知识记忆压力，让主干网络专注于深层逻辑推理。
    4. **Optimization 升级（引入 Muon 优化器）**：在预训练优化器层面引入了二阶矩正交化更新的 **Muon** 优化器，显著提升了大规模 MoE 与稀疏架构的收敛速度与 Token 效率。

---

## Kimi K3（2026.07）
首个开源 **3T 级别**原生多模态旗舰（总参数 **2.8T**，每 Token 激活 **104B**，93 层，原生支持 **1M** 上下文）。

核心架构：

1. **混合线性注意力机制（KDA + Gated MLA）**：摒弃纯标准注意力，采用 **3:1 比例混合自研 Kimi Delta Attention（KDA 通道级门控线性注意力）与 Gated MLA**（69 层 KDA + 24 层 Gated MLA/DSA）。在将上下文窗口推高至 **100 万 Token** 的同时，大幅削减了长序列 Decode 阶段的 KV Cache 显存占用与计算延迟。
2. **引入 Attention Residuals（AttnRes）**：打破传统 Transformer 固定的相邻层残差累加模式，引入块级注意力残差机制，让深层网络能够动态选择性聚合浅层表征，显著改善 93 层超深网络的跨层信息流动与梯度传播。
3. **极高稀疏度 Stable LatentMoE**：MoE 路由空间从每层 384 专家大幅扩容至 **896 个路由专家**，每次仅激活 **16 个**（配合潜在空间路由降维），在实现 2.8T 超大容量知识存储的同时保持了高吞吐的推理与专家并行（EP）负载均衡。
4. **视觉底座升级至 MoonViT-V2**：原生视觉理解与跨模态推理精度进一步提升。

![](../img/3368b73a6e49c76b.png)

---

## DeepSeek-V4 系列（2026.08）
2026 年 4 月预览，2026 年 8 月中旬正式上线，**分两个版本：** 

+ DeepSeek-V4-Pro：1.6T参数，稀疏激活49B，1M上下文
+ DeepSeek-V4-Flash：284B参数，稀疏激活13B，1M上下文

![](../img/34872f0943667c8e.png)

底层架构大换血，**把 1M context 变成日常可用**！从 V3.2 在 MLA 内部做“动态稀疏检索（DSA）”，到 V4 彻底推翻 MLA 转向“物理压缩 Token 的 CSA/HCA + 流形超连接 mHC + 条件记忆 Engram”

核心亮点速览：

1. **混合稀疏注意力重构（CSA + HCA，彻底告别 MLA）**：V4 不再在 MLA 上打补丁，而是从头设计混合注意力：CSA 负责压缩后 top-k 稀疏检索，HCA 负责重压缩后的全局 dense 记忆，SWA 补局部细节。
2. 引入流形约束超连接（mHC）：打破传统 Transformer 单一残差流的窄瓶颈，将残差流扩展为多路并行通道，提升深层稳定性。
3. 新增条件记忆模块（Engram）：将“静态知识存储”与“动态神经推理”解耦——在 MoE 主干之外引入基于 多头哈希 N-gram 查表 的海量外挂静态参数表（类似超大规模可微分字典），以 $O(1)$ 访存开销直接召回实体知识、固定搭配与代码模板，让 MoE 专家专注于复杂多步推理。
4. 引入 Muon 优化器：在预训练优化层面引入基于矩阵正交化更新的 Muon 优化器，显著提升大规模稀疏 MoE 与 mHC 架构的收敛效率。

**另外，使用 Specialist + OPD 替代了之前的 mixed RL**：先分别训练 math/code/agent/IF 专家，再用 full-vocabulary OPD 蒸馏回统一 student，降低多能力混训干扰。


