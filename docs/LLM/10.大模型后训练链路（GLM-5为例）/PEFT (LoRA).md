# PEFT (LoRA)

全参数微调更新模型的全部权重，能力上限高，但显存、优化器状态和训练吞吐成本都很大。参数高效微调（Parameter-Efficient Fine-Tuning，PEFT）冻结大部分预训练权重，只训练少量新增参数或选定参数，是资源受限场景中的常见选择。

:::info
## PEFT 方法总结
+ <mark>Additive类：在预训练模型基础上增加额外的参数或者网络层，微调训练的时候只训练这些新增的参数或层：</mark>
    1. **Adapter-Tuning**：在Transformer子层后加入小的全连接层，称为 adapter（适配器），微调只学习新加的全连接层参数。
    2. Prefix-Tuning：在输入或隐层构造一段任务相关的虚拟 tokens 作为 Prefix，训练的时候只更新 Prefix 部分对应的上游layer全部参数
    3. **prompt-tuning：**Prefix-Tuning 的精简版，只针对 Prefix 部分对应的输入层（embedding参数）进行微调，通过更大的模型 scale 和多任务构造的前缀 Prompt 实现更优的效果；微调参数量级要更小，且不需要修改原始模型结构，这是“简化”的来源。
    4. **P-tuning：**P-Tuning 把传统人工设计模板中的真实 token 替换成可微的 [unused1] token，将模版的构建转化为连续参数优化问题，虽然简单，但却有效。同时采用 MLM 任务训练，使 GPT 更好的应用于 NLU 任务；
    5. **P-tuning v2**：V2更接近于prefix-tuning，微调了每一层transformer的输入embedding，v2在大小模型都有效；
+ <mark>Selective类：选择模型中的部分层比如最后几层、或偏置项进行微调。</mark>
    1. BitFit 《BitFit: Simple Parameter-efficient Fine-tuning for Transformer-based Masked Language-models》
+ <mark>Reparametrization-based类(再参数化类)：利用低秩表征(low-rank representations)来最小化可训练的参数，本质上就是认为大量的参数中，仅仅一部分起到关键作用，在这个起关键作用的子空间中去寻找参数进行微调。</mark>
    1. **LoRA（Low-Rank Adaptation）**：通过向模型权重矩阵添加低秩矩阵来进行微调，既允许模型学习新的任务特定模式，又能够保留大部分预训练知识，从而降低过拟合风险并提高训练效率。
    2. **AdaLoRA：**是对LoRA的一种改进，它根据重要性评分动态分配参数预算给权重矩阵；****AdaLoRA 通过一些指标（例如，梯度范数）来评估不同层的重要性，并根据重要性动态地调整 LoRA 的秩。<mark>更重要的层分配更高的秩，从而获得更好的性能。</mark>
    3. **QLoRA**：使用一种新颖的高精度技术将预训练模型量化为 4 bit，然后添加一小组可学习的低秩适配器权重，这些权重通过量化权重的反向传播梯度进行微调。

:::



##  回顾<mark>Transformer</mark>
> [[已移除外部语雀链接]) 《手撕Transformer❗》
>

<mark>目前使用的大部分预训练语言模型都基于 Transformer 网络（</mark>[<mark>Vaswani 等人，2017</mark>](https://ljvmiranda921.github.io/notebook/2023/05/01/peft/#vaswani2017attention)<mark>）。让我们回顾一下它的架构，这将有助于我们理解后续的 PEFT 技术。回想一下，大多数 Transformer 网络由一堆编码器和解码器层组成：</mark>

![](../img/64d2c118e75484f5.png)

<mark></mark>

<mark>对于像 BERT 这样的 Transformer，它只包含编码器。典型的编码器层如下所示：</mark>

![](../img/c05f6164d16df993.png)

```python
# Pseudocode of a typical encoder layer
class Encoder:
    def __call__(self, x: Tensor) -> Tensor:
        residual = x
        x = MultiHeadAttention(x)
        x = LayerNorm(x + residual)
        residual = x
        x = FeedForwardLayers(x)
        x = LayerNorm(x + residual)
        return x
```

<mark>这个仅编码器的 Transformer 使用多头注意力机制，以及由 2 个线性层和 1 个ReLU 激活函数组成的 FFN 。</mark>

<mark>一种常见的微调方法是在预训练语言模型的末尾添加一个特定任务的头部，然后用我们标注的数据训练整个网络。 虽然这些语言模型是针对不同的任务训练的（例如，BERT 是针对掩码语言建模和下一句预测训练的），但可以针对其他自然语言处理问题（例如，句子标注、序列分类等）优化其权重。</mark>

![](../img/927024bea22fb3e2.png)



## **Adapter Tuning**
> <mark>Adapters: attach small, trainable modules between transformer layers</mark>
>

背景：在面对特定的下游任务时，如果进行 Full-fintuning（即预训练模型中的所有参数都进行微调），太过低效；而如果采用固定预训练模型的某些层，只微调接近下游任务的那几层参数，又难以达到较好的效果。

[Houlsby 等人（2019）](https://ljvmiranda921.github.io/notebook/2023/05/01/peft/#houlsby2019peft)首次提出针对 BERT 的 PEFT 微调方式，拉开了 PEFT 研究的序幕。其思路是在每个 Transformer 子层之后附加一个<mark>小型前馈网络</mark>，固定住原来预训练模型参数的情况下对其进行调优。

![](../img/467cfd5968cf9b30.png)

```python
# Pseudocode of a typical encoder layer with adapter
class EncoderWithAdapter:
    def __call__(self, x: Tensor) -> Tensor:
        residual = x
        x = MultiHeadAttention(x)
        x = AdapterNetwork(x)  # Usually another feedforward layer
        x = LayerNorm(x + residual)
        residual = x
        x = FeedForwardLayers(x)
        x = AdapterNetwork(x)  # Usually another feedforward layer
        x = LayerNorm(x + residual)
        return x
```

<mark>该适配器由一个 bottleneck 结构组成，该结构具有向下和向上投影，类似于自动编码器（autoencoders）。它还包含一个内部skip-connection。根据</mark>[<mark>Houlsby 等人 (2019)</mark>](https://ljvmiranda921.github.io/notebook/2023/05/01/peft/#houlsby2019peft)<mark>的研究，他们能够将可训练参数的数量限制为原始模型的 </mark><mark>0.5−8％</mark><mark>。</mark>

```python
# Pseudocode of an adapter network
class AdapterNetwork:
    def __call__(self, x: Tensor, m: int) -> Tensor:
        residual = x
        d = get_dims(x)
        x = DownProjection(input_dim=d, output_dim=m)
        x = NonLinearity(x)
        x = UpProjection(input_dim=m, output_dim=d)
        return x + residual
```



## **Prompt and prefix tuning**
通过静态提示词 (hard prompt) 来进行上下文学习，但这需要所谓的提示词工程“咒语”来达到最佳性能，费时费力！Prompt and **prefix tuning** 通过利用软提示（soft prompts）解决了这个问题——它不直接修改预训练模型的参数（注意不是完全不修改参数），而是通过优化额外添加的“k 个 prompt token”相关的向量来调整模型的行为

<mark>prompt tuning 仅在输入层添加张量，而 prefix tuning 则在每层都添加张量！</mark>

如图所示，prefix tuning 方法在输入的起始位置插入一段连续的、可训练的向量（Embedding），称为前缀（Prefix）。在处理后续的Token时，Transformer将这些向量视为 **虚拟Token**，并参与Attention计算。

![](../img/e0cd86855704fed8.png)

```python
# Pseudocode of a typical encoder layer with soft prompts
class EncoderWithSoftPrompts:
    def __call__(self, x: Tensor, soft_prompt: Tensor) -> Tensor:
        soft_prompt = FeedForwardLayer(soft_prompt)
        x = concatenate([soft_prompt, x])
        residual = x
        x = MultiHeadAttention(x)
        x = LayerNorm(x + residual)
        residual = x
        x = FeedForwardLayers(x)
        x = LayerNorm(x + residual)
        return x
```

<mark></mark>

<mark>目前流行的prefix tuning实现之一是</mark>**<mark> </mark>**`**<font style="color:rgb(17, 17, 17);background-color:rgb(255, 255, 248);">LLaMa-Adapter</font>**`**<mark> </mark>**<mark>( </mark>[<mark>Zhang et al. 2023</mark>](https://ljvmiranda921.github.io/notebook/2023/05/01/peft/#zhang2023llamaadapter)<mark> )。其机制与prefix tuning类似，但也有一些细微的差别：</mark>

+ **<mark>仅在最顶层添加前缀向量</mark>**<mark>：与prefix tuning类似，LLaMa-Adapter将“自适应提示”（adaption prompts）作为前缀添加到输入指令标记中。但是，这些提示仅在最顶层的 Transformer 层与</mark>[<mark>Li 和 Liang (2021)</mark>](https://ljvmiranda921.github.io/notebook/2023/05/01/peft/#li2021prefix)<mark>中的不同（最顶层：受反向传播影响的第一层）。</mark>
+ **<mark>带门控的零初始化注意力机制</mark>**<mark>：此处，注意力机制附近的参数被初始化为零，而不是随机初始化。此过程避免了不稳定的微调以及 LLaMa 原始知识的“损坏”。</mark>

![](../img/6604135e6bb98c1f.png)<mark></mark>

<mark>这些技术（统称为 </mark>**<mark>p*-tuning</mark>**<mark>）非常令人兴奋，因为它们开辟了更新 Transformer 输入的不同方式。我感兴趣的是事后检验 (post-hoc) 这些软提示权重对数据或域的依赖性。例如，我们可以探测这些软提示，以确定输入中哪些部分对生成输出的影响最大（对于自回归网络和编码器-解码器网络而言）。</mark>

<mark></mark>

**技术演进趋势：**

![](../img/f75525a0a763c736.png)

_**<u>关键差异对比表：</u>**_

![](../img/2fbe8d88655e3e3b.png)



:::info
**为什么上面 prefix-tuning 只微调embedding层效果就不好，放在prompt-tuning这里效果就好了呢？**

原因大概率跟模型 Scale 有关，似乎只要预训练模型足够强大，其他的一切都不是问题。T5 作者也做实验说明随着预训练模型参数量的增加，Prompt Tuning 的方法会逼近 Fine-tune 的结果。

:::



## **LoRA**（Low-Rank Adaptation）
> [梯度视角下的LoRA：简介、分析、猜测及推广](https://kexue.fm/archives/9590)
>
> [《LoRA: Low-Rank Adaptation of Large Language Models》](https://arxiv.org/abs/2106.09685)
>

微软和 CMU 的研究者指出，现有的 PEFT 的方法还存在一些问题：

+ 由于增加了模型的深度从而额外增加了模型推理的延时，如 Adapter 方法
+ Prompt 较难训练，同时减少了模型的可用序列长度，如 Prompt Tuning、Prefix Tuning、P-Tuning 方法
+ 往往效率和质量不可兼得，效果差于 full-finetuning

### （1）低秩参数化更新矩阵
Microsoft 于 2021 年提出了低秩适配 Low-Rank Adaption（LoRA），<mark>核心思想是通过低秩分解来模拟参数的改变量，从而以极小的参数量实现大模型的间接训练。</mark>

LoRA 假设：微调权重变化 $\Delta W$表面是一个巨大的矩阵，其实"自由度很低"，信息集中在一个低维的子空间里。具有低秩性。

> 所谓**低秩性**，意味着它包含较多的冗余信息，将其分解为多个低维矩阵后，不会损失过多有用信息。
>

例如，如图所示，一个1024×1024的矩阵可以被近似分解为一个1024×2矩阵与一个2×1024矩阵的乘积，从而将参数量约减少至原来的0.4%。

![](../img/ef6d5e4eb5f4a5d5.png)

**LoRA 公式化表达：**

对于预训练的参数矩阵 $W_0∈ℝ^{d×k}$（冻结不更新），LoRA 使用两个可训练的低秩矩阵 $A、B$来近似权重更新量 $\Delta W$：

  $W_0+ΔW ≈ W_0+BA$

其中：

+ $A\in\mathbb{R}^{r\times k}$；
+ $B\in\mathbb{R}^{d\times r}$；
+ $r\ll\min(d,k)$，常见取 8、16、64

![](../img/9f320168b29547fd.png)

注意 A 和 B 两个矩阵中，一个使用<u>随机高斯</u>初始化，一个使用<u>全零</u>初始化。**目的**在于——确保在训练初期，插入的LoRA模块不会对模型整体输出造成过大的扰动。 



**lora的优点：1️⃣需训练参数量大大减少，微调效率提升；2️⃣权重可插拔，有助于创建多个轻量级和便携式的lora模型；3️⃣可以与许多其他PEFT方法无缝组合；4️⃣性能对等：通过lora微调的模型显示出的性能指标与完全微调的模型相当；5️⃣无推理延迟**

（拓展）QLoRA 进一步把冻结的 Base 权重量化到 4-bit，再训练 LoRA 参数，从而降低显存门槛。代价是训练链路更复杂，量化误差与算子支持也需要验证。



> **思考：**
>
> **1、为什么LoRA能从整体上降低显存使用呢？**因为：
>
> + LoRA并不是作用在模型的每一层，例如论文里的LoRA只作用在QKV attention部分
> + LoRA虽然会导致某一层的峰值显存高于全量微调，但计算完梯度后，这个中间结果就可以被清掉了，不会一直保存
> + 当待训练权重从d*d降为2*r*d时，需要保存的optimizer states也减少了
>
> **2、lora的推理过程？**
>
> 在推理过程中，我们按照 $w=w+\frac{\alpha}{r}BA$的方式，合并低秩矩阵和预训练权重，然后正常做forward推理。这样我们完全不会更改模型的架构，因此不会像adapter tuning一样产生推理上的延时。
>



### （2）应用于 Transformer
在 Transformer 结构中，LoRA 技术主要应用在注意力模块的四个权重矩阵： $W_q$、 $W_k$、 $W_v$、 $W_o$，而冻结 MLP 的权重矩阵。

+ 训练时， $W_0$固定不变，优化器只优化 $B,A$
+ 推理时，可将 $BA$加到原参数上，不引入额外的推理延迟；
+ 可插拔式的切换任务，当前任务 $ W_0+B_1A_1
 $，将lora部分减掉，换成$ W_0+B_2A_2 $，即可实现任务切换
+ 秩的选取：对于一般的任务，rank=1,2,4,8 足矣，而对于一些领域差距比较大的任务可能需要更大的rank

![](../img/90d4f46efa262e64.png)



### （3）LoRA核心代码
> [https://lightning.ai/Code LoRA from Scratch](https://lightning.ai/lightning-ai/studios/code-lora-from-scratch?continueFlag=a66f23f15b2201caee6dde64e4c6af39)，[译文](https://zoe.red/2024/470.html)
>

1. LoRA层的实现

```python
class LoRALayer(torch.nn.Module):
    def __init__(self, in_dim, out_dim, rank, alpha):
        super().__init__()
        std_dev = 1 / torch.sqrt(torch.tensor(rank).float())
        self.A = torch.nn.Parameter(torch.randn(in_dim, rank) * std_dev)
        self.B = torch.nn.Parameter(torch.zeros(rank, out_dim))
        self.alpha = alpha

    def forward(self, x):
        x = self.alpha * (x @ self.A @ self.B)
        return x
```

2. 将LoRA集成到现有模型：

![](../img/b1b2c5adfb8953e6.png)

3. **用Hugging Face的PEFT库快速配置LoRA**

```python
from peft import LoraConfig, get_peft_model, prepare_model_for_kbit_training, TaskType

# 配置 LoRA 参数
lora_config = LoraConfig(
    r=16,                          # 低秩矩阵的秩(平衡参数量和效果)
    lora_alpha=32,                 # 缩放系数(通常设为2*r,控制新知识权重)
    target_modules=["q_proj", "k_proj", "v_proj"],  # 应用LoRA的模块(注意力机制的Q/K/V)
    layers_to_transform=[i for i in range(42) if i >= 8],  # 仅对第8层及以后应用LoRA(前8层冻结保留基础能力)
    lora_dropout=0.0,              # LoRA层的Dropout率(0表示不使用dropout)
    bias="none",                   # 偏置项配置(none表示不训练bias)
    task_type=TaskType.SEQ_CLS,    # 任务类型(序列分类)
)

# 准备模型（4-bit 量化 + LoRA）
model.config.use_cache = False   # 禁用KV缓存(训练时不需要)
model = prepare_model_for_kbit_training(model)  # 准备4-bit量化训练(QLoRA核心)
model = get_peft_model(model, lora_config)       # 应用LoRA适配器到模型

# 查看可训练参数量(通常会显示类似"trainable params: 4.2M || all params: 7B || trainable%: 0.06%")
model.print_trainable_parameters()
```

```python
trainable params: 4,194,304 || all params: 6,738,415,616 || trainable%: 0.0622
```



### （4）LoRA 改进方法
![](../img/788506faf51ee777.png)

+ **AdaLoRA**：
    - **核心思想**：AdaLoRA（Adaptive LoRA）旨在**动态调整各层的秩分配**。
    - **实现方式**：AdaLoRA 通过一些指标（例如，梯度范数）来评估不同层的重要性，并根据重要性动态地调整 LoRA 的秩。<mark>更重要的层分配更高的秩，从而获得更好的性能。</mark>
+ **QLoRA**：
    - **核心思想**：[QLORA](https://arxiv.org/pdf/2305.14314.pdf)（Quantized LoRA）将**4-bit 量化**与 LoRA 相结合，以进一步降低显存占用。
    - **实现方式**：QLoRA 首先将预训练模型的权重**量化**为 4-bit 精度，然后在此基础上应用 LoRA。由于 4-bit 量化可以显著降低显存占用，因此 QLoRA 可以在有限的 GPU 资源上微调更大的模型。
    - **显存节省**：QLoRA 可以节省高达 70% 的显存。

![](../img/c3ef4f3824c1aa1d.png)

+ **Delta-LoRA**：
    - **核心思想**：Delta-LoRA 引入**参数更新量的动量机制**。
    - **实现方式**：Delta-LoRA 在更新 LoRA 参数时，考虑之前的更新方向和幅度，从而更稳定地进行微调。



## **Towards a Unified View of PETL**
这篇 ICLR2022 的文章研究了典型的 PEFT 方法，试图将 PEFT 统一到一个框架下，找出它们起作用的具体原因，并进行改进。主要研究了三个问题：

+ 典型的PEFT方法有什么联系？
+ 典型的PEFT方法中是哪些关键模块在起作用？
+ 能否对这些关键模块进行排列组合，找出更有用的 PEFT 方法？



**通用形式**

![](../img/c4dc9f41e6bb4aa9.png)

通过对 Prefix Tuning 的推导，得出了和 Adapter Tuning 以及 LoRA 形式一致的形式。



更近一步地，可以将这些 Tuning 的方法统一在同一套框架下，

![](../img/e9604ed4cb0d6ce9.png)



## 不同方法总结
+ <mark>Additive类：在预训练模型基础上增加额外的参数或者网络层，微调训练的时候只训练这些新增的参数或层：</mark>
    1. **Adapter-Tuning**：在Transformer子层后加入小的全连接层，称为 adapter（适配器），微调只学习新加的全连接层参数。
    2. Prefix-Tuning：在输入或隐层构造一段任务相关的虚拟 tokens 作为 Prefix，训练的时候只更新 Prefix 部分对应的上游layer全部参数
    3. **prompt-tuning：**Prefix-Tuning 的精简版，只针对 Prefix 部分对应的输入层（embedding参数）进行微调，通过更大的模型 scale 和多任务构造的前缀 Prompt 实现更优的效果；微调参数量级要更小，且不需要修改原始模型结构，这是“简化”的来源。
    4. **P-tuning：**P-Tuning 把传统人工设计模板中的真实 token 替换成可微的 [unused1] token，将模版的构建转化为连续参数优化问题，虽然简单，但却有效。同时采用 MLM 任务训练，使 GPT 更好的应用于 NLU 任务；
    5. **P-tuning v2**：V2更接近于prefix-tuning，微调了每一层transformer的输入embedding，v2在大小模型都有效；
+ <mark>Selective类：选择模型中的部分层比如最后几层、或偏置项进行微调。</mark>
    1. BitFit 《BitFit: Simple Parameter-efficient Fine-tuning for Transformer-based Masked Language-models》
+ <mark>Reparametrization-based类(再参数化类)：利用低秩表征(low-rank representations)来最小化可训练的参数，本质上就是认为大量的参数中，仅仅一部分起到关键作用，在这个起关键作用的子空间中去寻找参数进行微调。</mark>
    1. **LoRA（Low-Rank Adaptation）**：通过向模型权重矩阵添加低秩矩阵来进行微调，既允许模型学习新的任务特定模式，又能够保留大部分预训练知识，从而降低过拟合风险并提高训练效率。
    2. **AdaLoRA：**是对LoRA的一种改进，它根据重要性评分动态分配参数预算给权重矩阵；****AdaLoRA 通过一些指标（例如，梯度范数）来评估不同层的重要性，并根据重要性动态地调整 LoRA 的秩。<mark>更重要的层分配更高的秩，从而获得更好的性能。</mark>
    3. **QLoRA**：使用一种新颖的高精度技术将预训练模型量化为 4 bit，然后添加一小组可学习的低秩适配器权重，这些权重通过量化权重的反向传播梯度进行微调。



## 参考
+ [https://ljvmiranda921.github.io/notebook/2023/05/01/peft/](https://ljvmiranda921.github.io/notebook/2023/05/01/peft/) ✔
+ [Parameter-Efficient LLM Finetuning With Low-Rank Adaptation (LoRA)](https://lightning.ai/pages/community/tutorial/lora-llm/)
+ [让天下没有难Tuning的大模型：PEFT技术简介](https://mp.weixin.qq.com/s/E_0-skD3__w5jLGEJlDpoA)


