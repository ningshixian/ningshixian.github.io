# 推理优化のKV Cache

Decode 阶段和 **KV Cache** 基本是绑定在一起的：Prefill 会先把整段 Prompt 各层 Attention 产生的 **K、V 缓存下来**；进入 Decode 后，每生成一个新 token，只需要计算这个 token 自己的 **Q、K、V**，其中 Q 去和 KV Cache 里所有历史 K 做 Attention，再用权重聚合历史 V，得到当前输出；随后把这个新 token 的 K、V 继续追加进 KV Cache，供下一步复用。这样就避免了每生成一个 token 都把之前所有 token 的 K/V 重新计算一遍，把重复计算大幅降下来。

## 第一性原理：模型为什么需要缓存
+ 大模型是「一个字一个字往外蹦」的

当前主流大模型都是自回归（auto-regressive）生成：每次只预测下一个 token，把它接到已有文本后面，再预测再下一个。问题在于，Transformer 的注意力机制要求——预测每一个新 token，都要「回看」前面所有 token。

如果什么都不缓存，那就是一场灾难：生成第 100 个字时，要把前 99 个字重新计算一遍注意力；生成第 1000 个字时，把前 999 个字再算一遍……计算量随长度平方级膨胀。

+ KV Cache：把「回看」的中间结果存下来

关键洞察是：历史 token 的 Key/Value 一旦算出来就不再变了。因此，<u>KV Cache 直接把过去已经算好的 K/V 缓存在显存中</u>，后续每一步只计算当前 Token 的 Q/K/V，并用当前 Q 去和缓存的历史 K/V 做 Attention，从而避免了大量**<mark>冗余计算</mark>**，把单步 Decode 的 Attention 计算从近似 $O(n^2)$降到 $O(n)$。



> 一句话：缓存历史 token 的 `<font style="color:rgb(244, 116, 102);background-color:rgba(27, 31, 35, 0.05);">K</font>` 和 `<font style="color:rgb(244, 116, 102);background-color:rgba(27, 31, 35, 0.05);">V</font>`，次生成新 token 时直接复用，极大地减少了生成过程中的冗余计算，显著提高了模型的推理（生成）效率。
>

:::info
缓存历史 Token 的  $K,V$：

$K_{\text{cache} }=[K_1,K_2,\dots,K_t]$

$V_{\text{cache} }=[V_1,V_2,\dots,V_t]$

只需要针对新 Token 计算：

$q_{t+1}=x_{t+1}W_Q \ k_{t+1}=x_{t+1}W_K \ v_{t+1}=x_{t+1}W_V$

然后追加到 Cache：

$K_{\text{cache} }\leftarrow[K_{\text{cache} },k_{t+1}] \V_{\text{cache} }\leftarrow[V_{\text{cache} },v_{t+1}]$

Attention 变成：

$\text{Attention} = \text{softmax} \left( \frac{q_{t+1}K_{\text{cache} }^T}{\sqrt d} \right) V_{\text{cache} }$

其中：

$q_{t+1}\in\mathbb R^{1\times d}, \quad K/V_{\text{cache} }\in\mathbb R^{t\times d}$

:::



**<u><mark>所谓Decode冗余计算（图解）</mark></u>**

在实际的 NTP 逐词生成阶段，因为之前的 tokens 在各次迭代中都是相同的，所以对于该特定 tokens 的输出表征在随后的所有迭代中也都是相同的，这就意味着存在冗余计算。我们通过下面的图示来更好的理解冗余计算：[知乎 1](https://zhuanlan.zhihu.com/p/689870031)、[知乎 2](https://zhuanlan.zhihu.com/p/717581669)

![](../img/21bfc6b6dd1511f4.png)

![](../img/4e18379b4cdef568.png)

![](../img/f6a4de591b607801.png)

## 为什么不需要 Q Cache？
在自回归 Decode 阶段，每一步只需要为“当前新生成的 Token”计算一个新的 Query $Q_t$，并用它去和所有历史 Token 的 Key 做匹配，因此历史 Query 在后续步骤中不会再被使用，缓存下来没有意义；而历史 Key/Value 会被未来每一个新 Token 的 Query 反复访问，所以必须缓存。也就是说，Attention 在第 $t$步实际计算的是 $(Q_t K_{1:t}^T)$ 和对应的 $(V_{1:t})$： $Q_t$是一次性消费品， $K/V$才是会被持续复用的历史状态，因此需要 KV Cache，而不需要 Q Cache。

+ **Q 的动态性**：每个新 token 的 `<font style="color:rgb(244, 116, 102);background-color:rgba(27, 31, 35, 0.05);">Q</font>` 是**动态生成**的，仅用于当前步的查询，无法被后续步骤复用，临时计算后立即释放。如生成第 `<font style="color:rgb(244, 116, 102);background-color:rgba(27, 31, 35, 0.05);">t</font>` 个 token 时，`<font style="color:rgb(244, 116, 102);background-color:rgba(27, 31, 35, 0.05);">Q</font>` 由当前 token 的隐状态计算得到；生成第 `<font style="color:rgb(244, 116, 102);background-color:rgba(27, 31, 35, 0.05);">t+1</font>` 个 token 时，新的 `<font style="color:rgb(244, 116, 102);background-color:rgba(27, 31, 35, 0.05);">Q</font>` 与前一步无关。
+ **Q 的单次性**：在自注意力中，`<font style="color:rgb(244, 116, 102);background-color:rgba(27, 31, 35, 0.05);">Q</font>` 仅参与当前 token 的注意力计算，无需跨步传递。

这解释了 **KV cache** 这个名字：K/V 继续供后续位置读取；Q 随新位置重新产生。



## 省下重复计算，但增加了显存开销？
KV Cache 的内存消耗在推理过程中是动态增长的，随着<mark>总序列长度 L 成正比增长</mark>

可以按维度数一遍：多少条序列、多少层、每层保留多少位置、多少个 KV heads、每个 head 多宽、每个元素占多少 bytes。

假设 K/V 分开存储、宽度相同、各层结构一致，乘起来就是：

![](../img/3694fd6b3639ec25.png)

给这份文档安排一个假设配置：24 层、1 条序列、8 个 KV heads、head width 为 64，每个元素占 2 bytes。

+ 保留 4,096 个位置：KV tensor 共 192 MiB。
+ 保留 8,192 个位置：增加到 384 MiB。

随着KV Cache（越来越大），我们最终花费在加载数据上的时间要多于实际运算的时间，这显然会导致 GPU 的计算能力得不到充分利用。换句话说，我们的 GPU 利用率很低，因此成本效益比也很低。

![](../img/d6469184c17f6394.gif)

## KV Cache 代码实现
:::color1
KV Cache 的本质是在每一层缓存历史 token 的 Key 和 Value，在 decode 阶段仅对新 token 计算 Q/K/V，并与缓存拼接，从而避免重复计算，实现从 O(n²) 到 O(n) 的推理加速。[github](https://github.com/ningshixian/llm_from_scratch/blob/main/A3_inference/kvcache_%E9%9D%A2%E8%AF%95%E6%89%8B%E5%86%99_%E8%A3%B8%E4%BB%A3%E7%A0%81.py)

:::

```python
# ============================================================
# 1️⃣ MHA + KV Cache（最基础版本，先背这个）
# ============================================================
class MHAWithKVCache(nn.Module):
    def __init__(self, d_model: int, num_heads: int):
        super().__init__()
        self.num_heads = num_heads
        self.d_k = d_model // num_heads
        self.W_q = nn.Linear(d_model, d_model)
        self.W_k = nn.Linear(d_model, d_model)
        self.W_v = nn.Linear(d_model, d_model)
        self.W_o = nn.Linear(d_model, d_model)
        # 缓存不进 state_dict，不参与训练
        self.register_buffer("k_cache", None, persistent=False)
        self.register_buffer("v_cache", None, persistent=False)

    def forward(self, x):
        B, T, _ = x.shape

        # ① 投影 + 拆头: (B, T, d) -> (B, H, T, d_k)
        q = self.W_q(x).view(B, T, self.num_heads, self.d_k).transpose(1, 2)
        k = self.W_k(x).view(B, T, self.num_heads, self.d_k).transpose(1, 2)
        v = self.W_v(x).view(B, T, self.num_heads, self.d_k).transpose(1, 2)

        # ② 拼缓存（decode 核心：只算新 token 的 Q，K/V 用 历史+当前）
        if self.k_cache is not None:
            k = torch.cat([self.k_cache, k], dim=2)   # (B, H, S, d_k)
            v = torch.cat([self.v_cache, v], dim=2)
        self.k_cache, self.v_cache = k, v

        # ③ 注意力分数: (B, H, T, S)
        scores = q @ k.transpose(-2, -1) / math.sqrt(self.d_k)

        # ④ causal mask：只有 prefill (T>1) 需要；decode (T=1) 天然可见全部历史
        if T > 1:
            S = k.shape[2]
            mask = torch.tril(torch.ones(T, S, dtype=torch.bool, device=x.device))
            # 通用写法（应对 prefill 之后还有 chunked prefill）：
            # mask = q_pos[:, None] >= k_pos[None, :]
            scores = scores.masked_fill(~mask, float("-inf"))

        attn = F.softmax(scores, dim=-1) @ v          # (B, H, T, d_k)
        out = attn.transpose(1, 2).contiguous().view(B, T, -1)  # 合并 heads
        return self.W_o(out)

    def reset_cache(self):
        self.k_cache = self.v_cache = None


# ============================================================
# 2️⃣ 增量生成：prefill 一次 + decode 逐 token
# ============================================================
@torch.no_grad()
def generate(model, x, max_new_tokens):
    """x: (B, T_prompt)。prefill 填满缓存，之后每次只喂 1 个 token。"""
    model.reset_cache()
    out = model(x)                      # prefill：整段 prompt 一次算完，缓存 K/V
    for _ in range(max_new_tokens):
        next_tok = out[:, -1:].argmax(-1, keepdim=True)   # (B, 1)
        x = torch.cat([x, next_tok], dim=1)
        out = model(next_tok)           # decode：只喂新 token，K/V 从缓存取
    return x
```

进阶：

+ [GQA + KV Cache](https://github.com/ningshixian/llm_from_scratch/blob/main/A3_inference/kvcache_%E9%9D%A2%E8%AF%95%E6%89%8B%E5%86%99_%E8%A3%B8%E4%BB%A3%E7%A0%81.py)：K/V 只有 G 个头，缓存量 = MHA 的 G/H（**常考！**）
+ [MLA + KV Cache](https://github.com/ningshixian/llm_from_scratch/blob/main/A3_inference/kvcache_%E9%9D%A2%E8%AF%95%E6%89%8B%E5%86%99_%E8%A3%B8%E4%BB%A3%E7%A0%81.py)：不缓存 K/V，只缓存低秩 latent c (latent_dim <&lt; d_model)

## 小结
KV Cache 是 Transformer 在**自回归推理的 Decode 阶段**用于<u>加速 Attention </u>的缓存机制：将历史 Token 已计算出的 **Key/Value 缓存在显存中**，生成新 Token 时只需计算当前 Token 的 Q/K/V，并让新的 Q 与缓存的历史 K/V 做 Attention，从而避免对历史 Token 重复计算，使逐步生成的整体计算复杂度从约 **O(n²) 降至 O(n)**，显著提升推理速度；其本质是**以空间换时间**，代价是随着序列长度和并发量增加会占用大量显存，并可能带来 Memory IO/带宽瓶颈。
