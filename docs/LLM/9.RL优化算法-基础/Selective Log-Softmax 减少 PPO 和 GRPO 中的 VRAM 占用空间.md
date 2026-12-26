# Selective Log-Softmax 减少 PPO 和 GRPO 中的 VRAM 占用空间

> 使用 Selective Log-Softmax 减少 PPO 和 GRPO 中的 VRAM 占用空间
>
> [https://www.tylerromero.com/posts/2025-02-selective-log-softmax/](https://www.tylerromero.com/posts/2025-02-selective-log-softmax/)
>



<mark>在训练语言模型时，我们经常需要将对数（原始模型输出）转换为对数概率。标准方法</mark>`<font style="color:rgb(17, 17, 17);background-color:rgb(255, 255, 240);">log_softmax</font>`<mark>要求计算词汇表中每个标记在序列中每个位置的概率。对于较大的词汇量，这会消耗大量的显存 (VRAM)。</mark>

> <mark>VRAM 是 GPU 的快速板载内存。VRAM 是在固定数量的 GPU 上训练较大模型的主要瓶颈。它也是批次大小的瓶颈，会影响训练吞吐量和稳定性。。您可能会看到以下代码：</mark>
>

```python
def naive_selective_log_softmax(logits, index):
    logprobs = logits.log_softmax(dim=-1)  # shape: (batch_size, seq_len, vocab_size)
    return torch.gather(logprobs, dim=-1, index=index.unsqueeze(-1)).squeeze(-1)
```

<mark>例如，假设词汇量为 32768，序列长度为 1024，批处理大小为 16，</mark>`<font style="color:rgb(17, 17, 17);background-color:rgb(255, 255, 240);">log_softmax</font>`<mark>单纯计算就会消耗</mark>**<mark>2.1GB</mark>**<mark>的显存！这还不包括存储对数向量所需的 2.1GB 内存。</mark>**<mark>然而，在很多情况下，我们只需要特定词条的对数概率</mark>**<mark>——通常是那些实际生成或出现在训练数据中的词条。</mark>

<mark>这种优化对于像 PPO 和 GRPO 这样微调语言模型的强化学习算法尤其有价值。这些方法只需要模型输出中实际生成的 token 的对数概率，而不是词汇表中所有可能的 token 的对数概率。此外，对于这些算法的典型实现，</mark>**<mark>VRAM 的峰值消耗发生在实现这些对数概率的过程中！</mark>**<mark>因此，优化这个操作可以直接让我们用更大的批量大小进行训练。</mark>

> [<mark>要跳转到优化解决方案，请单击此处</mark>](https://www.tylerromero.com/posts/2025-02-selective-log-softmax/#efficient-solution)<mark></mark>
>

<mark>让我们回顾一下，</mark>`<font style="color:rgb(17, 17, 17);background-color:rgb(255, 255, 240);">log_softmax</font>`<mark>对于每个输入 logit </mark>$X_i$<mark> 实际计算：</mark>

<mark></mark>![](../img/2a46c56eedb5e97e.png)

<mark>本质上，它只是取每个单独的 logit 并</mark>[<mark>logsumexp</mark>](https://pytorch.org/docs/stable/generated/torch.logsumexp.html#torch-logsumexp)<mark>从整个 logit 分布中减去。</mark>

<mark>我们可以通过以下方式进行优化：</mark>

1. <mark>Computing the</mark><mark> </mark>`<font style="color:rgb(17, 17, 17);background-color:rgb(255, 255, 240);">logsumexp</font>`<mark> </mark><mark>values over the full logit distribution</mark>
2. <mark>Gathering just the logits for the tokens we care about</mark>
3. <mark>Subtracting the </mark>`<font style="color:rgb(17, 17, 17);background-color:rgb(255, 255, 240);">logsumexp</font>`<mark> values from our gathered logits to get the final log probabilities</mark>

<mark>代码如下：</mark>

```python
def selective_log_softmax_take1(logits, index):
    logsumexp_values = torch.logsumexp(logits, dim=-1)  # shape: (batch_size, seq_len)
    token_logits = torch.gather(logits, dim=-1, index=index.unsqueeze(-1)).squeeze(-1)  # shape: (batch_size, seq_len)
    token_logprobs = token_logits - logsumexp_values  # shape: (batch_size, seq_len)
    return token_logprobs
```

<mark>表面上看，这似乎应该会降低选择性 log-softmax 运算的内存需求——我们现在只输出大小为</mark>`<font style="color:rgb(17, 17, 17);background-color:rgb(255, 255, 240);">batch_size * sequence_length</font>`<mark>的张量，而不是</mark>`<font style="color:rgb(17, 17, 17);background-color:rgb(255, 255, 240);">batch_size * sequence_length * vocab_size</font>`<mark>。然而，有一个问题。在内部，</mark>`<font style="color:rgb(17, 17, 17);background-color:rgb(255, 255, 240);">torch.logsumexp()</font>`<mark>会分配一个大小为</mark>`<font style="color:rgb(17, 17, 17);background-color:rgb(255, 255, 240);">batch_size * sequence_length * vocab_size</font>`<mark> 的张量来对 logits 进行指数运算。因此，不幸的是，我们的峰值内存消耗根本没有减少。</mark>

<mark>我们能做些什么来改善这种情况？</mark>

<mark>Well，我们可以逐个计算批次中每个序列的 logsumexp 值。这意味着它只在内部</mark>`<font style="color:rgb(17, 17, 17);background-color:rgb(255, 255, 240);">torch.logsumexp()</font>`<mark>实现一个</mark>`<font style="color:rgb(17, 17, 17);background-color:rgb(255, 255, 240);">sequence_length * vocab_size</font>`<mark>张量。</mark>

```python
def selective_log_softmax_take2(logits, index):
    logsumexp_values = torch.stack([torch.logsumexp(l, dim=-1) for l in logits])
    token_logits = torch.gather(logits, dim=-1, index=index.unsqueeze(-1)).squeeze(-1)
    token_logprobs = token_logits - logsumexp_values
    return token_logprobs
```

<mark>这种方法通过仅分配与</mark>`<font style="color:rgb(17, 17, 17);background-color:rgb(255, 255, 240);">batch_size * sequence_length</font>`<mark>和</mark>`<font style="color:rgb(17, 17, 17);background-color:rgb(255, 255, 240);">sequence_length * vocab_size</font>`<mark>而不是</mark>`<font style="color:rgb(17, 17, 17);background-color:rgb(255, 255, 240);">batch_size * sequence_length * vocab_size</font>`<mark>成比例的张量，可以有效减少峰值内存使用量。</mark>

<mark>让我们运行一个基准测试来验证我们是否正确。我们还将包含以下消融操作，它只是</mark>`<font style="color:rgb(17, 17, 17);background-color:rgb(255, 255, 240);">log_softmax</font>`<mark>在批次维度上循环计算。</mark>

```python
def selective_log_softmax_ablation1(logits, index):
    token_logprobs = []
    for logits_row, index_row in zip(logits, index):
        logprobs_row = logits_row.log_softmax(dim=-1)  # (seq_len, vocab_size)
        token_logprobs_row = torch.gather(logprobs_row, dim=-1, index=index_row.unsqueeze(-1)).squeeze(-1)
        token_logprobs.append(token_logprobs_row)
    return torch.stack(token_logprobs)
```

<mark>以下是基准测试脚本：</mark>

```python
import time
import torch

def measure_memory_and_time(func, logits, index, n_runs=100):
    torch.cuda.reset_peak_memory_stats()
    result = func(logits, index)
    mem_peak = torch.cuda.max_memory_allocated()
    start_time = time.perf_counter()
    for _ in range(n_runs):
        func(logits, index)
    avg_time = (time.perf_counter() - start_time) / n_runs
    return result, avg_time, mem_peak

# Simulated data
torch.manual_seed(42)
vocab_size = 32768
seq_len = 1024
batch_size = 16

device = "cuda" if torch.cuda.is_available() else "cpu"
logits = torch.randn(batch_size, seq_len, vocab_size, device=device, dtype=torch.float32)
index = torch.randint(0, vocab_size, (batch_size, seq_len), device=device)
logit_mem = torch.cuda.max_memory_allocated()

# Run all methods
naive_result, naive_time, naive_mem = measure_memory_and_time(naive_selective_log_softmax, logits, index)
take1_result, take1_time, take1_mem = measure_memory_and_time(selective_log_softmax_take1, logits, index)
take2_result, take2_time, take2_mem = measure_memory_and_time(selective_log_softmax_take2, logits, index)
ablation1_result, ablation1_time, ablation1_mem = measure_memory_and_time(selective_log_softmax_ablation1, logits, index)

# Check equivalence
print("Logits Dtype:", logits.dtype)
print("Max absolute difference (naive and take1):", (naive_result - take1_result).abs().max().item())
print("Max absolute difference (naive and take2):", (naive_result - take2_result).abs().max().item())
print("Max absolute difference (naive and ablation1):", (naive_result - ablation1_result).abs().max().item())
print("Memory consumed by logits: {:.2f} MB".format(logit_mem / 1e6))
print("Naive method time:      {:.6f} sec, Memory peak: {:.2f} MB".format(naive_time, naive_mem / 1e6))
print("Take1 method time:      {:.6f} sec, Memory peak: {:.2f} MB".format(take1_time, take1_mem / 1e6))
print("Take2 method time:      {:.6f} sec, Memory peak: {:.2f} MB".format(take2_time, take2_mem / 1e6))
print("Ablation1 method time:  {:.6f} sec, Memory peak: {:.2f} MB".format(ablation1_time, ablation1_mem / 1e6))
```

运行此基准测试 “内存使用与词汇量的关系。take1 被朴素方法掩盖了，因为它们有相同的内存需求。” 将 logits 存储为 float32 格式来运行此脚本会得到以下输出：

```plain
Logits Dtype: torch.float32
Max absolute difference (naive and take1): 1.9073486328125e-06
Max absolute difference (naive and take2): 1.9073486328125e-06
Max absolute difference (naive and ablation1): 0.0
Memory consumed by logits: 2147.61 MB
Naive method time:      0.000018 sec, Memory peak: 4295.16 MB
Take1 method time:      0.000965 sec, Memory peak: 4295.29 MB
Take2 method time:      0.012608 sec, Memory peak: 2282.03 MB
Ablation1 method time:  0.004153 sec, Memory peak: 2416.31 MB
```

<mark>在此基准测试设置下，</mark>**<mark>此操作的峰值 VRAM 使用量减少了 47%（从 4295MB 降至 2282MB）</mark>**<mark>，同时保持了数值稳定性。</mark>**<mark>现在大部分内存消耗是由于输入 logits 的大小（2147MB）造成的</mark>**<mark>。虽然在实践中（对于 LLM 后训练），此操作的速度影响并不大，但所提出的方法明显比朴素方法慢。</mark>

### _<mark>消融分析</mark>_
<mark>有人可能会注意到，消融方法也只分配与</mark>`<font style="color:rgb(17, 17, 17);background-color:rgb(255, 255, 240);">sequence_length * vocab_size</font>`<mark>成比例的张量，那么为什么它比</mark>`<font style="color:rgb(17, 17, 17);background-color:rgb(255, 255, 240);">selective_log_softmax_take2</font>`<mark>消耗更多的内存呢？这是因为</mark>`<font style="color:rgb(17, 17, 17);background-color:rgb(255, 255, 240);">logsumexp()</font>`<mark>和</mark>`<font style="color:rgb(17, 17, 17);background-color:rgb(255, 255, 240);">log_softmax()</font>`<mark>的梯度公式需要存储不同的中间值以进行后向计算。</mark>

<mark>对于</mark>`<font style="color:rgb(17, 17, 17);background-color:rgb(255, 255, 240);">log_softmax</font>`<mark>，梯度公式为：</mark>

![](../img/934b0848ba50afed.png)

<mark>对于</mark>`<font style="color:rgb(17, 17, 17);background-color:rgb(255, 255, 240);">logsumexp</font>`<mark>，梯度公式为：</mark>

![](../img/220cf83e453f9757.png)

<mark>对于向后传递</mark>`<font style="color:rgb(17, 17, 17);background-color:rgb(255, 255, 240);">logsumexp</font>`<mark>，我们需要：</mark>

+ <mark>输入的Softmax：</mark>`<font style="color:rgb(17, 17, 17);background-color:rgb(255, 255, 240);">(sequence_length, vocab_size)</font>`

<mark>对于向后传递</mark>`<font style="color:rgb(17, 17, 17);background-color:rgb(255, 255, 240);">log_softmax</font>`<mark>，我们需要：</mark>

+ <mark>输入的Softmax：</mark>`<font style="color:rgb(17, 17, 17);background-color:rgb(255, 255, 240);">(sequence_length, vocab_size)</font>`
+ <mark>原始</mark>`<font style="color:rgb(17, 17, 17);background-color:rgb(255, 255, 240);">log_softmax</font>`<mark>输出：</mark>`<font style="color:rgb(17, 17, 17);background-color:rgb(255, 255, 240);">(sequence_length, vocab_size)</font>`

<mark>因此，虽然这两种方法都避免在前向传递过程中分配额外的 vocab_size 尺度张量，但</mark>`<font style="color:rgb(17, 17, 17);background-color:rgb(255, 255, 240);">selective_log_softmax_ablation1</font>`<mark>需要存储</mark>`<font style="color:rgb(17, 17, 17);background-color:rgb(255, 255, 240);">log_softmax</font>`<mark>后向传递的完整输出，从而导致更高的内存使用率。</mark>

### _<mark>数值稳定性</mark>_
<mark>值得注意的是，当对数函数被转换为</mark>`<font style="color:rgb(17, 17, 17);background-color:rgb(255, 255, 240);">bfloat16</font>`<mark>或</mark>`<font style="color:rgb(17, 17, 17);background-color:rgb(255, 255, 240);">float16</font>`<mark>时，</mark>`<font style="color:rgb(17, 17, 17);background-color:rgb(255, 255, 240);">selective_log_softmax_take2</font>`<mark>在数值上是不稳定的：</mark>

```plain
Logits Dtype: torch.bfloat16
Max absolute difference (naive and take1): 0.0625
Max absolute difference (naive and take2): 0.0625  # <- this is the issue
Max absolute difference (naive and ablation1): 0.0
Memory consumed by logits: 1073.87 MB
Naive method time:      0.000018 sec, Memory peak: 2147.65 MB
Take1 method time:      0.000474 sec, Memory peak: 2147.75 MB
Take2 method time:      0.005142 sec, Memory peak: 1141.11 MB
Ablation1 method time:  0.002016 sec, Memory peak: 1208.22 MB
```

因此，在处理全精度（torch.float32和torch.float64）张量时，我们应该使用selective_log_softmax_take2；而在使用降低精度（torch.bfloat16和torch.float16）张量时，应回退到selective_log_softmax_ablation1以保持准确性。

### _<mark>高效的解决方案</mark>_
<mark>完整的代码片段如下：</mark>

```python
def selective_log_softmax(logits, index):
    """Compute log softmax probabilities for selected tokens.

    Args:
        logits (`torch.Tensor`):
            Logits tensor of shape `(..., num_classes)`.
        index (`torch.Tensor`):
            Index tensor of shape `(...)`, specifying the positions to gather from the log-softmax output.
    Returns:
        `torch.Tensor`:
            Gathered log probabilities with the same shape as `index`.
    """
    if logits.dtype in [torch.float32, torch.float64]:
        logsumexp_values = torch.stack([torch.logsumexp(lg, dim=-1) for lg in logits])  # loop to reduce peak mem consumption
        selected_logits = torch.gather(logits, dim=-1, index=index.unsqueeze(-1)).squeeze(-1)
        token_logprobs = selected_logits - logsumexp_values  # log_softmax(x_i) = x_i - logsumexp(x)
    else:
        # logsumexp approach is unstable with bfloat16, fall back to slightly less efficent approach
        token_logprobs = []
        for logits_row, index_row in zip(logits, index):  # loop to reduce peak mem consumption
            logprobs_row = logits_row.log_softmax(dim=-1)
            token_logprobs_row = torch.gather(logprobs_row, dim=-1, index=index_row.unsqueeze(-1)).squeeze(-1)
            token_logprobs.append(token_logprobs_row)
        token_logprobs = torch.stack(token_logprobs)
    return token_logprobs
```

<mark>我已将此优化贡献给多个流行的开源 RLHF 库，包括</mark>[<mark>huggingface/TRL</mark>](https://github.com/huggingface/trl)<mark> </mark>[<mark> </mark>[<mark>PR 1</mark>](https://github.com/huggingface/trl/pull/2773)<mark>、</mark>[<mark>PR 2</mark>](https://github.com/huggingface/trl/pull/2799)<mark> </mark>]、[<mark>OpenRLHF</mark>](https://github.com/OpenRLHF/OpenRLHF)<mark> </mark>[<mark> </mark>[<mark>PR 3</mark>](https://github.com/OpenRLHF/OpenRLHF/pull/718)<mark> </mark>]、[<mark>Verl</mark>](https://github.com/volcengine/verl)<mark> </mark>[<mark> </mark>[<mark>PR 4</mark>](https://github.com/volcengine/verl/pull/220)<mark> </mark>] 和[<mark>allenai/open-instruct</mark>](https://github.com/allenai/open-instruct)<mark> </mark>[<mark> </mark>[<mark>PR 5</mark>](https://github.com/allenai/open-instruct/pull/584)<mark> </mark>]。此实现也被纳入[<mark>PrimeIntellect-ai/prime-rl</mark>](https://github.com/PrimeIntellect-ai/prime-rl)<mark> </mark>[[此处]，用于](https://github.com/PrimeIntellect-ai/prime-rl/blob/a092a54029549d600d32d3b3f123ea3607498604/src/zeroband/training/loss.py#L47)[<mark>INTELLECT-2</mark>](https://storage.googleapis.com/public-technical-paper/INTELLECT_2_Technical_Report.pdf)<mark>模型的训练</mark><mark>。</mark>

<mark>以下是在 TRL </mark>`<font style="color:rgb(17, 17, 17);background-color:rgb(255, 255, 240);">GRPOTrainer</font>`<mark>中实现选择性 log-softmax 之前和之后 RTX 4090（24GB VRAM）上的实际 GPU 内存使用情况：</mark>

![](../img/91e2442f9f3d6b39.png)

<mark>对于如此简单的改变来说，峰值 VRAM 需求减少 10% 是一个很大的改进！</mark>

<mark></mark>
