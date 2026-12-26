# LLM padding 细节

[LLM padding 细节](https://zhuanlan.zhihu.com/p/675273498?utm_psn=1751559938508574720)



## 背景
当我们使用 LLM 进行 batch 推理时，如果有些句子的输出不符合预期（输出和输入没有关系）但又有些句子符合预期，这个时候很可能是 padding 的设置不正确。如果你使用的是 transformers 库，可以检查 tokenizer 的 padding_side 参数是否被正确设置。

## padding_side 是什么
当我们需要进行 batch 推理时，我们会涉及 padding 操作，这是因为 batch 中的句子长度不一，我们需要将句子 padding 到同样的长度以保证 LLM 可以并行处理。padding 操作涉及两个问题，一个是 padding 的策略，另一个是 padding 的位置（也就是 padding_side）。  
假设有两个句子，"hello llama" 和 "who are you"。  
padding 通常有两个策略：

+ padding 到和句子中最长的句子一样长

![](../img/89d5bc56221731bc.png)

图 1

句子 1 原本有 3 个 token，句子 2 有 5 个 token，经 padding 后，句子 1 也有 5 个 token，其中最后两个是 pad token，它的值在这里是 2。

+ padding 到指定的长度

假设 padding 到长度 6，则 padding 后的结果如图 2

![](../img/ab5f272b2195a844.png)

图 2

通常是使用第一种策略，初始化 tokenizer 时设置 padding=True 或者 padding='longest' 即可。  
关于 padding 策略的更多细节可以阅读 [https://huggingface.co/docs/transformers/v4.36.1/en/pad_truncation#padding-and-truncation](https://link.zhihu.com/?target=https%3A//huggingface.co/docs/transformers/v4.36.1/en/pad_truncation%23padding-and-truncation)。  
那么 padding_side 是什么，它用于指定 padding 左边还是右边。transformers 的 [Tokenizer 默认是 padding 右边](https://link.zhihu.com/?target=https%3A//github.com/huggingface/transformers/blob/a7cab3c283312b8d4de5df3bbe719971e24f4281/src/transformers/tokenization_utils_base.py%23L1559)，LlamaTokenizer 没有对此进行修改，所以它同样默认是 padding 右边，效果如图 1 所示。而 padding 左边则图 3 所示：

![](../img/bac39bbf5bf16ac0.png)

图 3

那么，为什么 transformers 中的 LLama 或者大多数的 LLM 中，padding_side='right' 会导致结果不符合期望呢，接下来会具体介绍。

注意，LLama 官方仓库（[https://github.com/facebookresearch/llama](https://link.zhihu.com/?target=https%3A//github.com/facebookresearch/llama)）采用的方式是 padding 右边，这种方式是可以正确推理的，文章的最后我们会简单介绍。本文主要探讨的是 transformers 中的 LlamaForCausalLM。

## padding_side 的影响
谈到 padding，我们自然要考虑 attention_mask，借助 attention_mask 可以在计算 attention weight 时将 padding 带来的影响屏蔽掉。下面是设置不同的 padding_side，tokenizer 的输出：

没有设置 padding_side 或者 padding_side='right'：

```plain
>>> from transformers import LlamaForCausalLM, LlamaTokenizer
>>> tokenizer = LlamaTokenizer.from_pretrained("meta-llama/Llama-2-7b-hf")
>>> tokenizer.pad_token = tokenizer.eos_token
>>> prompts = ["hello llama", "who are you?"]
>>> tokenizer(prompts, return_tensors="pt", padding=True)
{
    'input_ids': tensor([[    1, 22172, 11148,  3304,     2],                                                                                                                                                                                                                         │············
                         [    1,  1058,   526,   366, 29973]]),
    'attention_mask': tensor([[1, 1, 1, 1, 0],  [1, 1, 1, 1, 1]])
}
```

tokenization 后：

+ "hello llama" 的 input_ids 为 [1, 22172, 11148, 3304, 2]，attention_mask 为 [1, 1, 1, 1, 0]，attention_mask 中的 0 表示 padding
+ "who are you" 的 input_ids 为 [1, 1058, 526, 366, 29973]，attention_mask 为 [1, 1, 1, 1, 1]

设置 padding_side='left'：

```plain
>>> from transformers import LlamaForCausalLM, LlamaTokenizer
>>> tokenizer = LlamaTokenizer.from_pretrained("meta-llama/Llama-2-7b-hf", padding_side="left")
>>> tokenizer.pad_token = tokenizer.eos_token
>>> prompts = ["hello llama", "who are you?"]
>>> tokenizer(prompts, return_tensors="pt", padding=True)
{
    'input_ids': tensor([[    2,     1, 22172, 11148,  3304],                                                                                                                                                                                                                         │············
                         [    1,  1058,   526,   366, 29973]]),
    'attention_mask': tensor([[0, 1, 1, 1, 1],  [1, 1, 1, 1, 1]])
}
```

tokenization 后：

+ "hello llama" 的 input_ids 为 [2, 1, 22172, 11148, 3304]，attention_mask 为 [0, 1, 1, 1, 1]，attention_mask 中的 0 表示 padding
+ "who are you" 的 input_ids 为 [1, 1058, 526, 366, 29973]，attention_mask 为 [1, 1, 1, 1, 1]

要理解 padding_side='right' 为什么会导致结果不正确，关键的点是 **next token 的预测**是使用句子的最后一个 token 经过 transformer 层之后输出的 logit 来得到 next token 的。下面是 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">model.generate</font>`通过多次跳转后来到 next token 的处理逻辑：

```plain
# https://github.com/huggingface/transformers/blob/a7cab3c283312b8d4de5df3bbe719971e24f4281/src/transformers/generation/utils.py#L2411
        
model_inputs = self.prepare_inputs_for_generation(input_ids, **model_kwargs)

# forward pass to get next token
outputs = self(
    **model_inputs,
    return_dict=True,
    output_attentions=output_attentions,
    output_hidden_states=output_hidden_states,
)

next_token_logits = outputs.logits[:, -1, :]
# argmax
next_tokens = torch.argmax(next_tokens_scores, dim=-1)
```

从上面的代码可以看到，句子最后一个 token 所对应的 logit 会被用来计算 next token，因此，最后一个 token logit 的计算是否正确决定了推理的结果是否正确。  
接下来，我们来看一下 padding_side='left' 和 padding_side='right'，最后一个 token 所对应的 logit 是否是正确计算的。

  
我们先来看 padding_side='left' 的最后一个 logit 的计算过程，省略中间的具体细节，只给出关键的过程），这里只关注句子 "hello llama"：

![](../img/e3924e351451c4f7.png)

图 4

从图 4 的计算过程可以看到，使用 padding_side='left' 的方式，attention score after masked 矩阵的最后一行和 V 的第一列进行内积后得到的值为正确且符合期望的值，即最后一个 token 所对应的 logit 的计算没有受 padding 的影响，该 logit 的计算过程正确。

  
我们接下来看一下 padding_side='right' 的最后一个 logit 的计算过程：

![](../img/42ce255aaa89ab20.png)

图 5

从图 5 的计算过程可以看到，attention score after masked 矩阵的最后一行和 V 的第一列进行内积后得到的值是不符合期望的，即最后一个 token（pad token）所对应的 logit 的计算不正确，因为 pad token 也参与了计算，而正确预测 next token 的时候 pad token 是不应该参与计算的。

至此，我们弄清楚了为什么 padding_side='right' 会产生不正确的结果。

## 参考
+ 大部分的大模型(LLM)采用左填充(left-padding)的原因
+ [https://huggingface.co/docs/tra](https://link.zhihu.com/?target=https%3A//huggingface.co/docs/transformers/llm_tutorial%23wrong-padding-side)




