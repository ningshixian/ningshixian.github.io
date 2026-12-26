# SFT--ybq

SFT 与 Pre-train 的核心训练目标本质一致，都是基于**自回归**（Next Token Prediction）的因果语言建模（都需要因果掩码 **Causal Mask**），都使用 **<mark>CrossEntropy</mark>** 和 **<mark>Teacher Forcing</mark>**，主要区别在于数据的组织形式和监督方式： （有关 Teacher Forcing 可以查阅Seq2Seq文本生成）

1. sft 会引入 pretrain 阶段未见过的 `**<font style="color:rgb(25, 27, 31);">special_token</font>**`，来让它们学习全新的语义。  
例如 ChatML 中的 `<font style="color:rgb(25, 27, 31);"><|im_start|></font>`、`<font style="color:rgb(25, 27, 31);"><|im_end|></font>` 等，用于区分 system、user、assistant 等不同角色。此外，Qwen 系列模型除了采用 ChatML 风格的对话模板，还会使用 `<font style="color:rgb(25, 27, 31);"><think>...</think></font>` 等推理标记来表示显式思维链。
2. `**<font style="color:rgb(51, 51, 51);">loss mask</font>**`：主流 SFT 一般只对 Assistant/Response 部分计算 loss，而将 Prompt（如 System、User）部分 mask 掉（多轮对话亦可）。  
<mark>通常处理 prompt + padding 的 </mark>`<font style="color:rgb(1, 1, 1);background-color:#FBF5CB;">label 均为 -100</font>`<mark> 以及设置 </mark>`<font style="color:rgb(1, 1, 1);background-color:#FBF5CB;">ignore_index=-100,</font>`

:::info
**为啥要loss mask？**

这是因为 Prompt 属于条件输入，训练目标是学习生成回复；模型会把 prompt 里的废话（比如“请详细回答”）也学成自己的输出风格。遇到那种 prompt 巨长、response 极短的抽取任务，梯度全砸在 prompt 上，目标内容根本学不动。

:::

3. [**SFT packing Masking**](https://zhuanlan.zhihu.com/p/707329908)
    1. 在最简化的代码实现（单样本不拼包、不做 Prefix LM）中：底层都是 `<font style="color:rgb(51, 51, 51);">torch.triu(..., diagonal=1)</font>` 生成统一的下三角矩阵 作为 Causal Mask；
    2. 当为了提升训练效率采用 Packed Sequence（多样本拼包），把**完全无关的多个问答对**（样本 A、样本 B、样本 C）拼在同一个上下文窗口：必须使用**分块对角 因果掩码**（Block-diagonal Causal Mask，如 FlashAttention 的 `<font style="color:rgb(51, 51, 51);">cu_seqlens</font>` 机制），隔断样本之间的注意力。避免梯度被跨样本污染。

![SFT Packing：将多条数据拼接（Packing）到一个样本内进行训练](../img/6923e02baf495f88.png)

除此之外，训练目的也不一样。

**Pre-train 更像是“背书”，**通过海量无标注数据学习语言规律、世界知识以及通用表示能力，本质上是在构建模型的知识和能力底座；**SFT 则更像“做题”，**通过高质量指令数据让模型学习指令遵循和交互方式，主要作用是激活 Base 模型已有能力，而不是进行大规模知识注入。相比之下，**Continue Pre-train（增量预训练）**用于解决基础模型能力与实际应用领域不匹配的问题，通过领域数据学习新的领域知识和分布；

> LIMO、s1 等实验表明，对于已经具备较强能力的 Base 模型，少量但高质量、精心筛选的数据也可能显著提升推理表现，但这并不意味着 SFT 只需要几百条数据，更准确的理解是：随着 Base 模型能力增强，SFT 的作用逐渐从“能力注入”转向“能力激活与行为对齐”。
>



# 监督微调 SFT
> 原文：[LLM训练-sft](https://zhuanlan.zhihu.com/p/809229182) 非常经典，一定细读。
>

:::success
+ **数据：质大过量（精选少样），模版对齐（推训格式、特殊符严丝合缝），精确 Loss Masking（只算 Assistant 和 EOS，其余全设 **`**-100**`**）。**
+ **训练：轻量快收（小 LR、1~3 Epoch 防遗忘），高效打底（Pack 样本去 Padding + Doc-level Mask 防污染）。**
+ **评估：对齐看胜率（IFEval、MT-Bench、大模型当裁判），基座防退化（紧盯 MMLU/代码能力防对齐税），业务测金标。**

:::

## 数据篇
先分享下 sft 工作者的一天：晚上下班挂个精心准备的实验，早上起床看结果并随手挂个实验防止 gpu 资源浪费，白天做一天的 case 分析，晚上下班挂一个结合 case 分析结果优化完数据的新实验（完成闭环）。

因此，不用质疑，分析数据和清洗数据就是 sft 工作者的 90% 的工作量。

### 训练数据格式
目前被大家广泛使用的是两种微调数据格式为 **Alpaca** 和 **ShareGPT**，前者使用较多，后者更加关注多轮对话。

```python
{
  "instruction": "将下列中文翻译成英文",
  "input": "今天天气很好",
  "output": "The weather is very nice today."
}
```

```python
{
  "messages": [
    {"role": "user", "content": "你好"},
    {"role": "assistant", "content": "你好！很高兴见到你。"},
    {"role": "user", "content": "你能写一首诗吗？"},
    {"role": "assistant", "content": "当然可以……"}
  ]
}
```

```json
<|im_start|>system
你是一个助手
<|im_end|>

<|im_start|>user
什么是Transformer？
<|im_end|>

<|im_start|>assistant
Transformer是一种...
<|im_end|>

<|im_start|>user
它为什么不用RNN？
<|im_end|>

<|im_start|>assistant
因为...
<|im_end|>
```

### 数据多样性
即使到了今天，也没人能定义清楚说怎样的一份训练数据叫做数据多样性足够好。我们能做的只能是从先验的角度，把模型能遇到的各种任务类型都让它见一次。从个人经验来说，我认为数据多样性主要包含两个维度，“数据类型/用途”和“数据形式”。



#### 任务类型多样化
先说数据用途，也就是 task_type，可以结合这几个思路进行数据收集：

1. OpenAI 官网列出了 ChatGPT 擅长的所有任务项，诸如翻译、emoji 聊天……之类的。我们就每个任务项都想办法来一点数据，照着尖子生的作业抄；
2. 传统 NLP 任务，把什么 NER、机器阅读理解、意图识别等传统的 NLP 任务也给模型补充一点，如果已有类似任务就不补充了。训练数据也很好搞，传统 NLP 数据集质量都很高，直接拿来用就行；
3. 参考业务需求，下游业务需要某个特殊场景的任务，那就让 sft 阶段提前见一见，这种数据的典型代表就是过年前给模型灌一些对春联、猜灯谜的的数据。只要数据质量没问题，一般都不会破坏模型能力；
4. ……

**<u>重点来了，每一条 sft 训练数据必须要 task_type 类型</u>，**千万别搞大杂烩，否则对后续的 case 分析简直是灾难性的伤害。在实际工作中，双层 task_type 都很常见，比如“逻辑推理 - 常识推理”，“逻辑推理 - cot 多步骤推理” 这种。至于每种 task_type 的数据量，<u>别搞平均主义：难 task_type 就数据多点，简单 task_type 就数据少点，也要结合自己的 base 模型能力动态调整。</u>

task_type 的划分就是 sft 数据最重要的基建工作，没有之一。



#### 表达方式多样性
除了任务不同，数据表达方式也要多样！否则模型容易：记住训练模板，而不是理解任务。

1. **prompt 表达方式多样性**，不要千篇一律的“把中文句子 A 翻译成英文”，也要适当有一些“我在[英国](https://zhida.zhihu.com/search?content_id=248858827&content_type=Article&match_order=1&q=%E8%8B%B1%E5%9B%BD&zhida_source=entity)旅游，我现在需要向路人问路，我想表达 A 的意思，该怎么说”，这么做的目的是防止模型只认识 prompt 中的几个关键 token，进而导致训练过拟合或者泛化性变差；
2. **prompt 长度均衡**，既要有短数据，也要有长数据，避免模型的 attention 退化到无法聚焦长 prompt。长数据还不能是字面意思的长，要有那种关键信息藏在 开头 / 中间 / 结尾 的各种数据场景，避免模型在训练时偷懒，只对 prompt 的起始 token 或结束 token 有 attention；
3. **answer 长度均衡**，不能让模型没出输几个 token 就停止，适当的有一些语料让它学会输出尽量长的 answer，否则模型会很难 follow “不少于2000字” 这种指令；
4. 多轮聊天的切换 topic 能力，也就是说，有的数据当前 query 是和 session 有关系的，有的数据则是当前 query 和 session 毫无关系，要让模型自己学会判断 query 是否和 session 有关。类似的数据还要有 system 是否生效，有些数据 system 是个摆设，有些数据的 answer 则和 system 直接相关；
5. **answer 分布的多样性**，这最重要，千万别总共一万条训练数据，一千条数据的 answer 都说同一句话，answer 可是算 loss 的，太单一的话会严重让模型过拟合；
6. 可以加入少量、可控的噪声样本来增强鲁棒性，但噪声应接近真实线上输入，例如错别字、口语、省略表达和格式异常。加噪后必须重新验证答案。

<u>概括起来，所有的数据形式多样性都可以总结为一句话： </u>**<u>数据形式不能让模型找到规律，关键信息在 prompt 中的位置分布要足够随机</u>**<u>。目的是避免模型在训练时退化，只聚焦于某些或某些位置的 token，而不是聚焦于完整的 prompt。模型和人一样，骨子里都是有偷懒倾向的。</u>



#### 数据混合
指令构建后的**数据组织策略**也很重要：

+ 平衡数据分布：混合多源数据，样本<u>比例混合</u>策略。同时设置最大容量，防止某个大型数据源主导训练。
+ <u>多阶段指令数据微调</u>：对于能力差异较大的任务，可以尝试多阶段训练或课程学习，例如先建立基本指令遵循能力，再加入复杂推理和边界样本。但课程顺序是否有效，需要通过消融实验验证。
+ 谨慎混合预训练数据：在 SFT 阶段混入少量通用预训练数据，有时可以缓解通用能力退化

![来自贝壳](../img/eb09208e32fb06fe.png)



### 数据生产
> **怎么造高质量指令 SFT 数据。**
>

[**<mark>LIMA</mark>**](https://arxiv.org/abs/2305.11206)<mark> 和 s1</mark><mark> 的实验表明，“</mark><mark>当 Base 模型已经具有较强能力时，少量但经过精心筛选的数据，也可能显著改善推理表现”</mark><mark>。</mark>因此我们应该花更多的时间去提升样本质量，但这不意味着数据数量不重要（**2K～10W**），更合理的理解是：从小规模高质量数据开始，根据独立验证集上的学习曲线和失败类型逐步扩展。

![](../img/3a2d721f05ca19d2.png)

---

**第一部分：生产 Prompt**

一个是斯坦福的 self-Instruct 的工作，给每个 task_type 准备一些 seed prompt，然后随机采样 seed，喂给GPT让它基于这些 seed 问题再续写出一些问题。最终用175条高质多样种子数据输入GPT3生成52K指令，即Alpaca数据集。

另一个是已有数据集。想个办法到处搜刮一下，然后简单筛选下质量就行，反正我们只要 prompt，并不要 answer。最近讨论的比较热的“[合成数据](/LLM/10.%E5%A4%A7%E6%A8%A1%E5%9E%8B%E5%90%8E%E8%AE%AD%E7%BB%83%E9%93%BE%E8%B7%AF%EF%BC%88GLM-5%E4%B8%BA%E4%BE%8B%EF%BC%89/%E6%95%B0%E6%8D%AE%E5%90%88%E6%88%90-%E8%B0%83%E7%A0%94)”，基本也都是各种启发式规则造 prompt，可以重点留意一下。

**第二部分：生产 answer**

GPT4 is all you need，不在乎成本，就选 GPT / Claude 生产 answer，用过的人都说好；

这里需要注意，你一定要知道你的模型适合用什么 prompt，提前在 ChatGPT 的 playground 上多测一下，找到模型回复效果最好的 prompt，该加 few_shot 就加 few_shot （few shot 最好有一个种子池，不然模型的回复会比较单一）

+ 简单/普通任务以 Zero-Shot 为主，不需要生成推理过程；
+ 复杂格式或陌生任务该加 few_shot 就加 few_shot
+ 多步骤推理任务可加入经过验证的 CoT

值得一提的是，任何模型在预测的时候，有 `<font style="color:rgb(25, 27, 31);">cot</font>` 确实比没有 cot 效果好很多，尤其是分类任务。这很容易理解嘛，直接说答案肯定不如分析完每个选项再说答案靠谱。我前面提到过，实际工作中，出于耗时的考虑，可能不会用 `<font style="color:rgb(25, 27, 31);">cot</font>` 来训模型，但是数据生产的时候，为了保证回复质量还是应该让 GPT4 用 `<font style="color:rgb(25, 27, 31);">cot</font>` 的方式进行回复，我们在训自己的模型的时候，省去 `<font style="color:rgb(25, 27, 31);">cot</font>` 环节即可。

最后，苦力还是要做的，GPT4 也好，自己训模型也罢，还是会出现出现数据质量不可用的情况，这时候必须要写规则，或者通过肉眼看来做个校验。数据去重环节也得做，因为一个模型针对一种 task_type 生产出来的数据，同质化十分严重，一定要避免 answer 过于相似的情况发生，实在看不过来就大批量剔除生产的训练数据吧。还是那句话，sft 数据要的是质不是量。

**小结**

这段时间天天 sft，怎么整都提不了效果，最后老老实实用规则+人工把数据一条条洗一遍，模型才终于稳定了。特别是复杂推理任务，数据里 answer 有 conflict 的点的话，模型经常学疯。所以不要把事情复杂化，也不要排斥去做那些所谓的“脏活”。

<u>prompt 的表达方式，answer 的回复风格，训练者一定要烂熟于心。</u>



### 数据飞轮
**SFT（监督微调）不是一次性训练，而是需要通过线上用户反馈不断迭代的数据飞轮过程。**

前面说了，prompt 的生产是需要有 seed 种子的，也就是终归是有限的，但用户的脑洞是无限的啊，用户的 query 就是我们的候选 prompt 数据集。尤其是多轮聊天数据，自己生成的多轮对话数据，通常都默认模型回复的是正确的，用户会 follow 模型的回复。但线上可不是这种情况，你聊你的，我聊我的是时有发生的事情。

以代码任务为例，我让 GPT4 模型给我写个代码，它写了，我复制粘贴加执行，然后报错了，我把报错复制粘贴发给 GPT4，它修改了代码，我又执行还是报错 …… 重复了这个流程4、5 轮之后，它写的代码终于执行成功了。显然，我和模型的这 5 轮对话数据，就是最好的多轮理解 + 代码生成数据，但它几乎没有任何能标注出来的可能性，只能靠捞用户日志来获得。

不仅如此，用户日志往往还配了“点赞 / 点踩”的选项，甚至还能为 dpo / rlhf 生产数据呢（一定要清洗，这种数据很脏，我朋友说他每次都是反着点的，就是故意要污染 OpenAI 的训练数据）。

用户的 prompt 天然比我们自己准备的 prompt 复杂，我们自己的 sft 训练集可能就是让模型翻译一个句子，但是用户的需求可不这么简单，用户会让模型把翻译后句子的某个单词换一个表达方式，或者是提问这个句子中某个的单词是什么意思。因此，基于用户 log 生产的训练数据，是很适合培养模型的话题转移能力，自我纠错能力，坚持己见能力，结合新需求重新改写答案的能力，等等。

只有把“定期拉取用户日志，利用规则筛选有价值的 prompt，访问 GPT4 获取答案，加入新数据更新模型”这样的数据飞轮 run 起来了，我们的 sft 工作才进入到了一个良性循环状态。

这里再额外说一个东西，我们的训练数据最好有一些“**鲁棒性数据**”：也就是 answer 很正常，但 prompt 表达很差劲的训练语料 。prompt 差指的是，它或者是有错别字，或者是话没说完整，亦或者是中文英文拼音夹杂着表达。不用担心会破坏模型效果，毕竟 prompt 根本不算 loss，这么做的目的是适应线上用户的糟糕表达，没有一个用户会希望听到“不是我们的模型不行，而是你 prompt 写的不行”这种观点（我试了一圈，糟糕 prompt 的理解能力，感觉国内模型和 GPT4 的差距挺大的）。

鲁棒性数据可以直接从线上拉取，也可以手动修改原本的 prompt。切记给这类数据打上一个专属标签，千万别让新人看见之后直接给当成脏数据给清洗了

****

### 专项数据（RAG/AGENT）
所谓专项数据，也就是我们老生常谈的 RAG、长文本、Agent、复杂指令、function_call 等 sft 数据。这些 sft 的进阶任务，**在训练上几乎没有任何额外的技巧**（除了长文本训练要学会变 rope 基底和 sequence_parallel），**它们所有的工作难点一半在数据生产，另一半在工程开发**，而后者和算法同学也没啥太大关系。

既然这些专项都是数据工程，那就不要把它们想的那么高大上，大胆的尝试吧。这里我针对每个专项简单介绍两句它们是什么，如果想更深入的了解还需要去实操，遇到几次瓶颈也就会了。

**RAG**

rag 的核心工作在于建库，知识库检索的准确性决定了这个工作的上限。此外，rag 需要外挂两个模型：

+ 知识 / 聊天二分类模型，用于判别该不该做 rag。不要纠结说自己的模型知道世界最高山是什么，这个知识不用做 rag。你根本没办法测出来哪些知识是模型具备且正确的，所以是知识问题就必须做 rag；
+ 传统的 IR 模型，快速从库里面进行检索出候选候选文档，没太多说的，老 NLP 技能了。

rag 的训练 sft 数据构造主要有几个细节需要留意：

1. 检索内容为空的时候模型会怎么回复，别让它自由发挥出一些奇怪的结果；
2. 检索内容相互矛盾的情况，别让他只盯着第一条 / 最后一条的内容回复；
3. 检索内容和 query 完全无关的情况，也是需要让模型见过，防止出奇怪的结果；
4. 检索内容错了。那就让模型照着错的答案念，千万别想着让模型自己判断 rag 的知识和自己的知识谁更正确。我们做 rag 的大前提就是默认“**数据库知识准确率高于模型自己具备的知识**”。这种取巧心理很容易把模型搞迷糊，到时候模型不 follow rag 内容就麻烦了。

**Agent / function_call**

我个人喜欢把 agent 和 function_call 理解为同一个东西，后者是前者的主要实现形式。实现起来真的也没什么复杂的，就是在 system 里加上一句这样的表达：“遇见数值计算任务你就输出 &lt;special_token&gt; + 调计算机”，然后再构造类似的数据就行了。

也就是说，在我们的训练数据里，除了有system，user，assistant 之外，还要有“调计算机”，“计算机返回结果”这两个轮次。如果需要其他的 function，就在 system 里写，在训练数据里补充对应样本。

> 我们团队的 agent 主要技术负责人，绝大多数时间的工作就是在培训数据标注同学，不是在对标准就是在对 case。可以说，<mark>数据就是 agent 最核心的内容</mark>。
>

![如何合成 Agentic 事实性 SFT / Mid-train 数据？](../img/575b110743c620c1.png)

**长文本**

字面意思，模型能处理的 token 可长了，那怎么实现呢？略...

**复杂指令**

复杂指令通常指的是“prompt 里包含了非常多的限制”：既要不少于多少字，又要在什么什么场景下插入 emoji，说话还要押韵，时不时还要模型自己输出一些 special_token ……

具体怎么做，说实话我也不是特别知道，我就是一股脑的堆 sft 数据，但我之前的一个同事好像在用 rlhf 来解决这个问题。这个怎么说呢，目前的技术路线还不明晰....



## 训练篇
不讨论 lora 和各种 sft 的训练变种，我只聊最朴素的 sft。

我理解 lora 的出现就是为了省显存，在有算力做全参训练的情况下，似乎没啥优点，可能能防止过拟合？那我开 dropout ，调学习率也能防止过拟合呀，我在实际工作中几乎没用过 lora，身边同事也不怎么用。

### 训练框架
> **TRL 偏算法研究，LLaMA-Factory/MS-SWIFT 偏工程快速落地，Unsloth 偏单卡极致效率，DeepSpeed/Megatron 偏底层分布式训练基础设施。**
>

不管使用哪个框架，有几个参数是着重需要注意的，每次启动训练前都要看一遍怎么设置的：

+ epoch
+ gradient_accumulation_steps
+ learning_rate
+ lr_scheduler_type	<mark>学习率变化策略，常用cosine</mark>
+ dropout

有几个参数你需要需要知道为什么要打开或者设置成这个值，它们会直接影响训练速度：

+ zero_stage
+ max_seq_len
+ offload
+ gradient_checkpointing	<mark>基本必开，只保存部分节点，不保存激活，生显存</mark>
+ seq_parallel_size

有几个参数对模型的训练影响不是那么大，但必须知道它们是什么意义，对其他参数有什么影响：

+ [weight_decay](https://mengbaoliang.cn/archives/35144/)		<mark>在优化器的参数更新步骤中直接对权重进行衰减，防止更新幅度过大</mark>
+ per_device_train_batch_size
+ num_warmup_steps	<mark>学习率 warmup 步数，慢慢抬高</mark>
+ warmup_ratio



### 炼丹技巧 trick
:::info
**<u>炼丹技巧总结：</u>**

+ **学习率：**通常较小，一般设置为 pretrain 阶段的 0.1 倍（2e-5 左右）。  
**小模型大学习率，大模型小学习率**。
+ 起始训练适当做点 **warmup**，通常pre-train训练的warmup_ratio 0.01～0.015之间，warmup-steps在2000左右。在SFT的时候，建议使用更小的ratio
+ epoch 和数据量成反比（2k~10w），基本上就是 1～3 个。
+ 另采用 **“梯度累积”** 模拟“大 Batch”的稳定性和效率；[Gradient Accumulation | 梯度累积](/LLM/8.%E5%9F%BA%E7%A1%80%E8%AE%AD%E7%BB%83%E7%AF%87/%E6%A2%AF%E5%BA%A6%E7%B4%AF%E7%A7%AF%20_%20%E6%A2%AF%E5%BA%A6%E8%A3%81%E5%89%AA)
+ dropout：按需选择，这东西不开没啥大事，开了反倒容易训炸。

其他的好像真没更多东西了

:::

在SFT的时候，loss依然是你最重要的指标！loss 曲线是需要重点留意几个细节：

+ 不同 task_type 要有不同的 channel_loss，分别观察；
+ special_token 的 loss 一开始会有点高，但是下降也是很快；
+ 创作类任务的 loss 会比其他任务的 loss 更高一点，这个现象很 make sense，答案越固定，搜索结果越单一的语料，loss 越低，反之亦然；
+ 只要训练语料是通用数据，且数据进行了 sample，那么模型的初始 loss 就不会特别高，7B / 13B 可能在 **2** 左右，数据难了也有可能到 3，72B 则大多在 1 ～ 2 之间这个水平状态；最终 loss 则大概在 **0.5** 左右，根据语言模型定义，如果 loss 更低，那基本上模型只会说这一句话了，别的 token 都没概率了；
+ 如果 loss 持续升高，不要对自己的训练数据产生任何质疑，想着是不是数据太难了不好学之类，这就是训练代码有问题。**next_token_prediction 的训练方式就是在背书，它不存在学不会的情况，只存在学会了但不会泛化的情况**。你就算是一堆随机乱码，模型啥也学不到，它也应该是 loss 持平，而不是 loss 升高啊。

哦对，关于 loss 还有一个非常关键的地方：<mark>阶梯形 loss</mark>。很多文章都分析过这个现象，基本公认的结论就是这是模型<u>过拟合</u>的体现，我在这里不过多分析了。

我想说的点是：sft 过拟合真的就是坏事吗？我们都知道 sft 阶段就是让模型学会指令 follow 能力，而 **follow 指令的直观表现就是对问答格式过拟合，“模型开始回答 question，而不是续写 question”**。因此，我认为 sft 过拟合并不是一个坏现象，至少格式过拟合肯定不是，我们怕的是模型对 answer 内容过拟合，不管什么 question 都只会车轱辘的重复一个 answer。

这里我举个例子，question：“以 json 格式输出 XXXX”

```python
answer1: ```json……
answer2 : 好的，这就为你用 json 输出结果 ```json……
```

answer1 就是对格式过拟合，如果模型被训的失去了回复 answer2 的能力，这是坏事吗？显然不是。

所以，阶梯形 loss 毕竟只是过拟合的一种体现，可能是格式过拟合了，也可能是 answer 过拟合了，观察到这种现象是合理的，并不代表模型训得过火了。我们需要的是理解为什么有阶梯形 loss，而不是花精力去研究如何避免阶梯形 loss。

提到阶梯形 loss ，还涉及到一个话题是模型该训几个 epoch。我个人青睐 3 这个数字，很多技术报告（比如 llama 和 qwen）青睐 2 这个数字，还有很多人认为 1 个 epoch 学一下格式就够了。我的饭搭子更极端，他认为应该是 1.1 个 epoch 这种数字，因为训练初期，模型重点关注了对 special_token 语义和输出格式的学习，answer 反倒学的不充分，所以训练初期的 10% 语料应该再被训一次。

怎么说呢，多实践，think is easy，show me the experiment result。不同的 base 模型，不同的通用数据，可能适合不同的 epoch，多点实验，少点脑洞。有时间分析这么细就 1 / 2 / 3 都对比试一下，没时间分析这么细就认准一个喜欢的 epoch 去调整其他参数。



> 贴一下知乎大佬的经验总结：
>
> + [【知乎ybq】LLM训练-sft](https://zhuanlan.zhihu.com/p/809229182)
> + [LLM-SFT-trick - LAM的文章 - 知乎](https://zhuanlan.zhihu.com/p/682604566)
> + [大模型SFT 22条实践经验，干活效率翻倍！ - Datawhale的文章 - 知乎](https://zhuanlan.zhihu.com/p/1940559369059147812)
> + PEFT 学习笔记
>



### **SFT 有哪些风险？如何避免？**
> [sft 的局限性](https://zhuanlan.zhihu.com/p/717275921) 非常经典
>

SFT 最常见的风险不是“Loss 不下降”，而是模型在目标任务上变好、其他能力却退化：

+ **<mark>灾难性遗忘</mark>**：领域数据训练导致通用能力出现退化；
+ **过拟合模板**：模型只适应有限的指令格式，不会“举一反三”；
+ **幻觉问题**：“一本正经的胡说八道”

![](../img/1b6a4ac625f1bd28.png)

**<mark>灾难性遗忘 </mark><mark>🔥</mark>**

领域数据占比过高、学习率过大或训练轮数过多，可能导致通用能力下降。模型本身具备某个知识，但是经过 alignment 处理后就开始回答不对了。要根据实际场景判断，如果你只关注特殊领域的性能，通用能力下降你也不需要过度关注，如果想要不失去通用的生成能力，可以考虑以下几点：

**缓解方法：**

+ 混入高质量通用指令数据，并控制各类数据的采样比例；
+ 采用多阶段训练，在后续阶段重新混合通用与领域样本
+ 调参数：使用较小学习率、较少 Epoch；
+ 采用 **LoRA** 等 PEFT 方法控制参数更新范围，但仍需评测遗忘；
+ 如果主要目标是注入领域知识，优先考虑**继续预训练**（Continued Pre-Training），再进行 SFT。



**过拟合模板**

如果指令格式、任务类型和答案风格过于单一，模型可能记住模板，而没有真正学会任务。

**缓解方法：**（优化训练数据）

+ 增加任务、Prompt 表达和答案结构的多样性；
+ 清除重复及高度相似样本；
+ **使用早停、权重衰减和多任务训练；**
+ 降低学习率某种程度上可以缓解过拟合；
+ 设置模板外测试集；
+ 根据失败类型补充数据，而不是简单扩大数据量。

****

**幻觉与事实性退化**

标准 SFT 优化的是参考答案的 Token 概率，并不直接验证答案是否真实。<u>如果数据存在错误、冲突或虚构引用</u>，模型会学习这些问题；<u>如果所有样本都要求确定回答</u>，模型还可能学会“不知道也要回答”，（为了保持回答流畅，编造不存在的事实或引用）。

缓解方法：

+ 清理训练数据中的错误、冲突及过时数据；
+ 加入“信息不足”“无法确认”和合理拒答样本；
+ 对数学、代码等任务使用自动验证器；
+ 对动态或可追溯知识使用 <u>外挂 RAG、function_call 的方式来解决；</u>

幻觉并非完全由 SFT 产生，Base 模型本身也可能幻觉；SFT 既可能缓解，也可能放大这一问题。



### 拟合问题
我们讨论下“sft 欠拟合 / 过拟合”这两个常见问题。

**欠拟合**

欠拟合，字面意思，<u>模型没学好训练数据，做下游任务的能力很差</u>，**一般只表现在某个 task_type 上**。导致欠拟合的因素有很多：训练集里的相关 task_type 的数据量与数据质量，task_type 的难易程度，模型本身的 size 和能力，epoch、学习率、以及 gradient_accumulation_steps 的设置，甚至是和训练方式有关。

**欠拟合首先要确定一个问题，是真的连训练数据都没学会，还是说学会了训练数据但无法进行泛化。**测试方法也很简单，直接让模型回答训练集，如果这个都答不上来，那就是没学会，再多训 1 个 epoch，多补充一些 task_type 的训练数据，学习率适当调整等方法均可以解决这个问题（我问了 ChatGPT_o1 如何调整学习率，它的答案是数据欠拟合时，观察 loss 曲线和梯度，如果 loss 下降缓慢就增大学习率跳出局部最小值，如果 loss 比较震荡学习很困难就减小学习率提高训练稳定性）。要是反复训都学不会训练数据的话，请 review 训练代码。

接着，如果说训练集学会了，测试集完全不会（注意，是测试集完全不会，而不是测试集老输出训练集的 answer，后者大概率是过拟合了），那相对麻烦一些。因为我们需要确定模型能不能做好这个 task_type，还是说 answer 是否干净或 answer 的表达方式是否合理。

模型能不能做好这个 task_type 需要结合一些主观判断，我们需要知道什么任务是难任务，诸如复杂指令、逻辑推理、数学计算等任务，很可能**这个 size 的模型压根就不行**。这时候一个比较常用的方法是看别人的技术报告，下载同 size 的开源模型测能力，多和同行交流经验（这种经验大多都属于可以分享的话题）。此外，别人家的孩子成绩好可不代表自家孩子成绩好，很可能自己的模型就是在 **pretrain 阶段欠缺某 task_type 的基础知识**，还是那个例子，pretrain 阶段没学过唐诗宋词，sft 阶段训再多作诗数据也没用啊。如果不知道 pretrain 阶段模型的学习情况，那就多让它续写一下这个 task_type 相关的语料，看看掌握程度，最好也和开源的 base 模型对比一下。

假设模型具备这个 task_type 的基础知识，且该任务也不算很难，那大概率就是**数据的问题**了。抽样一些 answer 去 check 质量，不仅仅是回答的是否准确，还要看回答是否符合语言模型。这里一定要读慢一点，一个字一个字的读，看看 answer 里是不是每一句都有逻辑 —— 很多话只是读着通顺但表达很差劲，人能理解并不代表模型能理解。典型例子就是倒装句，根本不符合语言模型，模型很难学会。check 完之后，觉着数据质量也挺 OK 的话，那就只能再多造点训练数据了，或者上采样一下已有的训练数据（别的数据训 3 遍，这个数据训 6 遍）。

至此，如果还是解决不了欠拟合问题，那就只剩一个杀手锏了：**重写 prompt**。意思就是，把这个 task_type 里的 answer 的知识尽可能的削减，prompt 里的背景知识则尽可能的增加，甚至可以把 answer 中常用到的 token 都以某种表达方式写进 prompt 里，提高生成这些 token 的概率。也就是说，我们要想方设法的减少这个任务的复杂程度，把一道高考考题改成中考难度，模型总该会了吧。前文提到的拆解 prompt 也算是重写 prompt 的一种情况。



**过拟合**

过拟合也是字面意思，<u>模型训得太狠了，对训练集里面的 answer / pattern 记得太死了</u>。相比于欠拟合，过拟合则好解决很多，至少模型已经具备了这个 task_type 的能力，只不过是能力被限制在一些 token 或者一些 pattern 上了而已，想办法缓解即可。

:::success
sft 的过拟合并不像传统深度学习一样，通过调整训练 epoch、学习率、dropout、weight_decay 来解决。因为大概率模型只是某项能力局部过拟合了，大部分能力都是正常的，盲目调整超参数反倒会让模型整体上欠拟合。

:::

具体地，在确定模型并没有全局过拟合之后（如果是全局过拟合，模型整体的效果应该都很差劲，那就通过炼丹来解决，这里不赘述了），我们主要的解决方案是**通过优化训来数据来缓解过拟合，主要措施是删减对应 task_type 的数据，或是扩充该 task_type 的数据多样性**。

过拟合的难点是让模型暴露出来它到底对什么过拟合了，好让我们去 grep 对应的训练数据来做修改。通常，我们观察到模型过拟合是因为它回答错了某个知识，而且是非常蠢的错误：_比如“日本的首都是北京_”

+ 首先，通过让 base 模型续写，判断是不是 pretrain 阶段训错了（通常情况下都不是），如果是的话，那没辙了，强行在 sft 阶段做知识注入来扭转 pretrain 的错误知识吧，一两条语料影响应该不会很大；
+ 然后，判断 sft 模型对哪个 pattern 过拟合了，对 answer 里面的核心关键词进行测试，也就是“日本”，“首都”，“北京”。对着我们的模型发出一连串的提问，美国的首都是哪里？日本最大的城市是哪里？北京是谁的首都？日本的首都是北京吗？日本的首都是东京吗？……目的很简单，测试出来模型到底对哪个 token，哪个 pattern 过拟合了，到底是把日本的所有城市都回答成北京，还是把所有国家的首都都回答成北京。进而 grep，大概率类似 pattern 的语料都过多了。**这时候或删除该 pattern 的语料，或改造该 pattern 的语料，都无所谓了。**

****

**小结**

拟合问题应该是 sft 工作者遇见的最多的问题，每天都在过拟合和欠拟合上左右横跳，说再多 debug 技巧也总有查不出来问题的时候。

这时候没有更好的办法，唯有多尝试，让 pretrain 模型续写，让 sft 模型回复，观察模型从哪个 token 开始回答错误，观察模型是格式不 follow 还是内容错误，测试训练集中的 prompt，测试和训练集相似的 prompt ……

<u>多试 case，多 grep 训练数据</u>，少在 debug 的时候看可解释性论文，便能找到模型不拟合的原因。



### 实战思路
前面提到的拟合问题，就可以用**夹逼准则**来进行问题定位。

我们不知道模型没拟合是数据问题还是训练问题，那就只训目标 task_type 的数据，并且训 10 个 epoch，总该学会了吧。如果这个都学不会，说明“这个模型 + 这份数据”的上限就是学不会，那也就不要再为难模型了。

如果模型学会了，那就说明“能学会”这个上限是可触及的。把训练配置改成训 5 个 epoch，改成 task_type 数据只占比 50%，一点一点的往下采样，逐渐的去找到那个“[临界值](https://zhida.zhihu.com/search?content_id=248858827&content_type=Article&match_order=1&q=%E4%B8%B4%E7%95%8C%E5%80%BC&zhida_source=entity)”：训练量小于这临界值模型就学不会，大于这个临界值模型就能学会。当问题分析到这一步，基本也就能定位到不拟合的原因了。



## 评估篇
### 评估方式
首先，我们肯定要事先准备好一个高质量的评测集合，这个评测集合要和 sft 训练集合一样有明确的 task_type，在这份评测集合上的“模型可用性”就是模型能否上线的标准。

不同于 pretrain 的评估只需要看知识能力，sft 的评估是需要看经典的 3H 原则的：**Helpfulness、Honesty、Harmlessness**。当然，实际工作的评估中，倒也不必完全是按照这三个原则进行评估，可以按需求制定自己模型的指标：是否 follow 指令，是否 system 穿透，是否内容准确，是否产生幻觉，是否安全……等等等等。



至于评估方式的话，目前基本是两种：

**机评**：在利用 GPT4 进行评估的时候，prompt 一定要好好揣摩。大模型的评估是有明显偏好的，对比评估的时候，A 和 B 倾向于选 A，长句子和短句子倾向于选长的；打分评估的时候，一个正确的 answer 让模型打分三次，很可能就分别是 3、4、5分（假设是 1—5 分的候选区间）。

关于如何写机评 prompt，我这里也没太多可分享的，只能说多做尝试。Alignbench 的评估 prompt 就写的挺好的，可以进行仿照。对了，给模型一个参考答案很多时候能让模型的打分更准一些，毕竟模型会考虑“候选 answer”和 “gold answer”的相似度来进行打分。

**人评**：我估计人评是应该是各 LLM 公司所使用的主流方案，它并没有大多数人想象中的又贵又笨重（人评大概率是没 o1 评估贵的）。我们其实要明白一点，人是有长记忆的，人的 [kv_cache](https://zhida.zhihu.com/search?content_id=248858827&content_type=Article&match_order=1&q=kv_cache&zhida_source=entity) 可是能保存好多天的。sft 的评估环节最耗时的其实不是看 answer，而是看 prompt，如果我们对 prompt 非常熟悉，我们就知道模型的 answer 容易犯什么错，关注重点是什么，效率就会很高。

所以，只要不天天改评测集合，那么评估同学在做了两次评估之后，基本就把 prompt 记在心里了，这时候的评估效率就嘎嘎的高，基本上速度是不逊于机评的。



# 垂域微调SFT最佳实践
> + [SFT 最佳实践：从损失函数到三档配方](https://mp.weixin.qq.com/s/zvOhCvXd1g2cH8f4gcXhkA)
> + 后训练的词表扩充
>

## 二、该 SFT 什么，不该 SFT 什么
2023 年 LIMA 那篇论文早就把“1000 条精选干翻 5 万条合成垃圾”定性了。但在一线，还是有一堆人迷信“大力出奇迹，先把数据堆上去再说”。

定性：SFT 是激发，不是灌输。 回到“行为克隆”的概念。模型只能克隆它“本来就知道，只是缺乏表达范式”的东西。基座在预训练里没见过的世界知识，SFT 是绝对教不会的。你硬教，它就硬装懂——这就是幻觉的最直接来源。 DeepMind 和 LinkedIn 这两年的工程博客都反复锤死了这个结论：越是试图用 SFT 灌输新事实，模型的幻觉率崩得越快。事实记忆，乖乖走 RAG。 应该拿来 SFT 的 6 类数据：

1. 指令跟随格式： 抽 JSON、写固定报告。
2. 输出风格对齐： 客服语气、严谨法条口吻。
3. 推理链模板： CoT 结构化输出（先假设，再推演，给结论）。
4. 工具调用（Function Calling）： 格式和参数名约定。
5. 拒答与安全兜底： 遇到超纲问题的话术（几百条足矣）。
6. 多轮协作风格： 保持 session 记忆，听劝纠错。

绝对不要 SFT 的 4 类数据（投毒）：

1. 长尾事实记忆： 想让它死记硬背几万条 SKU 或者公司规章。纯浪费算力，还会带偏原有知识。
2. 和基座能力割裂的超纲样本： 把 GPT-5 那种几千字的长文喂给 7B 基座。小模型学不到背后的逻辑，只会学成一个“啰嗦的废话生成器”。
3. 带 Bug 的合成数据： 教师模型自己算错的数学题、写错的代码。行为克隆会原封不动地照单全收。
4. 和评估集重叠的样本： 数据流水线没做好去重，一上线直接见光死。训练集和评估集必须做 embedding 去重（相似度阈值卡在 0.85）。

数据量经验带与筛选

+ 垂直领域（医疗/法律/代码）： 1K ~ 10K 条高质量精选。再多就是边际效应递减。
+ 通用指令对齐： 50K ~ 200K 条。
+ 风格微调： 500 ~ 3000 条。要的是整齐划一，多了反而添乱。

怎么筛？ 别光用正则。

+ 用小模型跑 IFD（Instruction-Following Difficulty）打分；
+ 用 Token Cleaning 踢掉模板废话；
+ 最兜底也要用 Perplexity 砍掉最高和最低的 5%（太难学不会，太简单没意义）。记住：洗数据的价值远大于堆数据。

进入训练之前数据层面要满足的条件：

+ **硬指标四条**：数据和评估集的 embedding 相似度无超过 0.85 的重合；response 字段已经过人工抽检（至少 200 条，错误率 &lt; 5%）；数据覆盖了子任务清单里全部条目；数据量落在上面任务类型对应的经验带里。
+ **红灯信号三条**：数据里 80% 以上来自单一教师（容易把教师偏差克隆进去）；自动筛选后未过人工抽检就直接训（脏数据风险极高）；训练集里混入了评估集的 prompt 变体（一上线就暴露）。

满足前四条、没有后三条，才算真正可以开训。



## 三、二十个经典坑与解法
凌晨跑到 8000 step，loss 平滑无比，结果第二天测 MMLU 狂掉 6 个点。这种鬼故事我见得太多了，根因基本都在下面这 20 条里。

### Loss 相关：四个静默杀手
loss 曲线一条直线往下掉，看起来漂亮到让人想截图发群。等评测一跑分数不对，或者上线两天后用户反馈答非所问——坑早在 data collator 那一层就埋下了。这四条最难查，因为它们不会在 loss 上留下任何痕迹。

**1. Prompt loss 没 mask，或者全量 loss 和只算 response 混着用**

症状：训完的模型生成 response 的时候爱重复 prompt 里的套话，或者遇到 system prompt 里的格式要求时反而"照着念一遍"。复现一下排查：把一个样本的 `<font style="color:rgb(30, 107, 184);background-color:rgba(27, 31, 35, 0.05);">labels</font>` 打出来，确认 prompt 区段的 label 是 `<font style="color:rgb(30, 107, 184);background-color:rgba(27, 31, 35, 0.05);">-100</font>`，response 区段的 label 是真实 token id。TRL、LLaMA-Factory 在 `<font style="color:rgb(30, 107, 184);background-color:rgba(27, 31, 35, 0.05);">DataCollatorForCompletionOnlyLM</font>` / `<font style="color:rgb(30, 107, 184);background-color:rgba(27, 31, 35, 0.05);">train_on_response_only</font>` 这类配置下默认做对，但自己用 `<font style="color:rgb(30, 107, 184);background-color:rgba(27, 31, 35, 0.05);">DataCollatorForLanguageModeling</font>` 的话就是全量 loss，不要默认信 "开箱即用"。

**2. 多轮对话 loss 只落在最后一轮**

症状：多轮评测第一轮答得漂亮，第二轮开始就像没学过。这个坑的根源在 chat template 拼接代码——写成 `<font style="color:rgb(30, 107, 184);background-color:rgba(27, 31, 35, 0.05);">prompt = 除最后一轮外全部, response = 最后一轮的 assistant</font>` 的都中招了。正确写法是对每一段 assistant turn 的 token 区间都保留 label，其余一律 mask。LLaMA-Factory 的 `<font style="color:rgb(30, 107, 184);background-color:rgba(27, 31, 35, 0.05);">template.py</font>` 里有一个 `<font style="color:rgb(30, 107, 184);background-color:rgba(27, 31, 35, 0.05);">_get_mask</font>` 的函数专门干这事，自己写 collator 的时候照着抄。

**3. Packing 跨样本 attention 污染**

症状：开 packing 和关 packing 的下游分数差 1~4 个点，但 loss 曲线几乎一致。前一节讲过根因了，这里只补一句排查命令：`<font style="color:rgb(30, 107, 184);background-color:rgba(27, 31, 35, 0.05);">model.config.attn_implementation</font>` 是不是 `<font style="color:rgb(30, 107, 184);background-color:rgba(27, 31, 35, 0.05);">flash_attention_2</font>`，数据侧有没有正确传 `<font style="color:rgb(30, 107, 184);background-color:rgba(27, 31, 35, 0.05);">position_ids</font>` 而不是让模型按默认的 `<font style="color:rgb(30, 107, 184);background-color:rgba(27, 31, 35, 0.05);">[0, 1, 2, ..., L-1]</font>` 跑。两者缺一，mask 就没生效。

**4. 长样本从尾部截断，把 response 砍掉**

症状：某些样本模型输出会戛然而止。原因是 tokenizer 的默认 truncation 是从序列末尾截，而末尾往往正是 response。长度超 <mark>max_length</mark> 的样本正确处理应当是**从 prompt 中间截**（保留 system、保留 response 完整），或者干脆丢弃。一条铁规：**response 端一个 token 都不许被 truncate 掉。**

### 数据相关：四个拼接错位
训练跑得欢、推理全废——这一组的根因都在这句话里。训推两端的拼接方式悄悄错位，训练 log 干干净净，stack trace 一片空白，评测跑一半才觉得不对。

**5. Chat template 推训不一致**

症状：训练时用的是 `<font style="color:rgb(30, 107, 184);background-color:rgba(27, 31, 35, 0.05);"><|im_start|>user\n...\n<|im_end|></font>` 这套，推理时前端或者网关自己拼成 `<font style="color:rgb(30, 107, 184);background-color:rgba(27, 31, 35, 0.05);">User: ...\nAssistant:</font>`，模型自然不认。定位办法是把训练 batch 里的一条原始字符串打印出来，再把推理时发给模型的 prompt 字符串打印出来，字符级别对齐看一遍。主流 tokenizer 都支持 `<font style="color:rgb(30, 107, 184);background-color:rgba(27, 31, 35, 0.05);">tokenizer.apply_chat_template</font>`，训练和推理两端都走这个 API 是最稳的。

**6. BOS / EOS 处理错误**

症状分两种：生成停不下来，一直输出到 `max_new_tokens` 才收（EOS 没训进去或者没设对）；或者模型第一个 token 就不对（BOS 重复，或者反过来缺 BOS 导致 position 0 分布偏）。LLaMA 系和 Qwen 系的 `add_bos_token` 默认值不一样，从一个家族换到另一个家族时这一步必须重看。验证方法也简单：取训练数据里的一条，经过 `tokenizer(..., return_tensors="pt")` 之后把第一个和最后一个 token id 打出来，对照 `tokenizer.bos_token_id` / `tokenizer.eos_token_id` 核一遍。

**7. Padding side 反了**

症状：全参 SFT 情况下 loss 看似在降，但评测分数不涨甚至掉。训练时应该 right padding（padding 在右侧，左侧都是有效 token），推理时应该 left padding（padding 在左侧，KV cache 才对得上）。两者反掉会导致训练信号位置错位。Transformers 的 trainer 默认 right，推理 pipeline 默认 left，自己写训练循环时容易漏配。

**8. 训练集污染评估集**

症状：训练分数和评估分数都很漂亮，一上线就崩。合成数据最容易中招——教师在生成新 prompt 时有概率生成和评估集类似的 prompt。两道保险：训练前对评估集的 prompt 计算 embedding，和训练集做相似度扫描，≥ 0.85 的全删；上线前再做一次独立 holdout 评测集的测试。"数据绝不重叠"这条蒸馏文的铁规，放在 SFT 里同样适用。

### 超参相关：五个常见崩法
学习率差 3 倍，第一个 step 就能把 7B 模型训崩；epoch 多刷一轮，下游分数直接掉 5 个点。超参这件事最便宜，调错的代价却最贵——区别只在有没有翻过一次车。

**9. 学习率过大直接 loss spike**

7B 全参 SFT 的学习率安全区间是 `1e-5~3e-5`，超过 `5e-5` 遇到某些样本就炸。一个真实的例子：某团队直接把预训练常用的 `1e-4` 拿来 SFT 7B，第一个 step loss 从 1.8 冲到 15，从此再也下不来。HuggingFace 社区上这种案例几乎每周都有。学习率选错了，warmup 也救不了，直接重启。

**10. 没有 warmup 就上满学习率**

没有 warmup 的第一批 step，优化器的动量还没攒起来，梯度方向很容易把模型顶偏。SFT 的 warmup 比例一般落在 `3%~10%` 之间，数据量小时取上限。`cosine` 或 `linear` schedule 配 warmup 是主流开源框架的默认套路，别手贱关掉。

**11. Epoch 跑太多 → 阶梯状过拟合**

这一类曲线在 LLM 微调圈里被反复贴过：train loss 在每个 epoch 边界会出现阶梯式骤降，第二 epoch 一开始就明显低于第一 epoch 结尾。这不是模型"又学会了什么"，而是在背第一 epoch 见过的答案。所以 SFT 的 epoch 不能按 train loss 判断，下一节会把这件事讲透。

**12. Batch size 太小**

有效 batch size 低于 32，梯度方差大到会把小模型顶翻。尤其是 LoRA 场景下 per_device_batch 常被压得很小（因为显存有限），这时候一定要配 `gradient_accumulation_steps` 把 effective batch 顶到 64~256。

**13. Weight decay 设 0 或者设太大**

SFT 的 weight decay 常见值是 `0.0~0.1`。设 0 对大数据集没事，对 1K~10K 的垂直小数据极易过拟合；设到 `0.3` 以上会反过来拖慢收敛，基座原有能力也被正则掉。主流脚本默认 `0.01~0.05`，不用轻动。

### 训练稳定性：四个硬件与框架坑
这一组的共同症状是 nan、hang、silent fallback——花一整天查模型代码和超参，最后发现根因在硬件型号或框架版本。

**14. BF16 vs FP16 选错**

还在用 FP16 做 SFT 的项目基本都是历史遗留。Ampere（A100）及之后的卡一律 BF16——动态范围大、不需要 loss scaling，训练稳。只有 V100 这一代以前的卡才用 FP16，而且必须配 dynamic loss scaling。把 Volta 上那套 FP16 套路直接搬到 H100 上，遇上极端数值会看到一连串 nan，然后归咎于数据——其实是精度选错。

**15. Flash Attention 版本和模型架构不匹配**

Qwen 系列用的 SWA（Sliding Window Attention）、Mistral 的 Grouped-Query Attention、某些模型的 ALiBi 位置编码，都对 Flash Attention 的版本有硬要求。Flash Attention 2.3+ 之前不支持 SWA，直接跑会 silent fall-back 到标准 attention，速度慢一倍但不报错。升级前先看模型的 `config.json` 里的 attention 相关字段，再到 Flash Attention 的 release notes 里核一遍支持情况。

**16. Gradient Checkpointing 和 LoRA 的 **`**use_reentrant**`** 兼容性**

PyTorch 2.x 以后 `torch.utils.checkpoint.checkpoint` 的 `use_reentrant` 默认值从 True 变成 False，LoRA 场景下如果还传 `use_reentrant=True`，某些情况下梯度不会回流到 LoRA 权重，训了半天 A 矩阵没动过。症状是 LoRA SFT 跑了一整轮 train loss 根本不降。遇到这种情况，把 `gradient_checkpointing_kwargs={"use_reentrant": False}` 显式传进去。

**17. DeepSpeed ZeRO 等级选错**

7B 全参 SFT 用 ZeRO-2 就够了（optimizer states 和 gradients 切分，模型权重不切分），吞吐远比 ZeRO-3 高。14B 以上全参再上 ZeRO-3（权重也切分）。LoRA 场景下可训练参数就那么点，根本不需要 ZeRO-3，开了反而因为通信开销比单机慢。这个坑常见于"先按教程配一套能跑的，然后所有项目都用这套"。

### 通用能力退化：三个隐性损失
垂直指标涨 5 分，通用能力掉 10 分——这笔账要不要接，很多团队没想清楚就训完了。等基座能力一崩，回头再补就晚了，因为你手上的 checkpoint 已经回不去了。

**18. 全参 SFT 后基础能力崩**

经典症状：垂直指标涨 5 分，MMLU / GSM8K / HumanEval 这些通用基座能力掉 10 分。原因是 SFT 数据单一时，模型在新分布上过拟合，挤掉了原本通用能力在 feature space 里占的位置。三种解法，从便宜到贵：

+ **Rehearsal**（回放）：在 SFT 数据里混 10%~30% 的通用指令数据（比如 OpenHermes 之类），NAACL 2025 Findings 的《An Efficient Rehearsal Scheme》验证过这招，加回放后通用分数基本保住。
+ **LoRA 代替全参**：LoRA 因为只更新低秩子空间，对基座权重的扰动远小于全参，天然不容易退化。
+ **L2 正则往基座权重拉**：每一步 loss 里加一项 `‖θ - θ_base‖²`，强制权重不要漂太远。

这里有个反直觉的佐证。UIUC 和 Amazon 联合的论文《SFT Doesn't Always Hurt General Capabilities》（OpenReview ru93xpQFi1, 2025.10）做了大量实验反驳"SFT 一定会退化"这个朴素直觉：只要数据分布不是极端单一、loss mask 配对、epoch 控制在合理区间，全参 SFT 完全可以在涨垂直分的同时保住通用分。也就是说，**SFT 后退化不是宿命，是前面哪一步配错了。**

**19. 学到教师的"口头禅"**

这是蒸馏出来的 SFT 数据最常见的副作用：学生开头就是"作为一个大语言模型，我……"、"当然可以！让我为您详细讲解……"、"希望这些信息对您有所帮助！"这种套话。原因是教师（尤其闭源教师如 Gemini / Claude）自己就爱说这些，SFT 逐 token 克隆之下，学生一并继承。解决办法只有一个：**数据侧做规则过滤**，上训练前跑一遍"套话黑名单"的正则，命中的样本要么删掉要么改写。

**20. NEFTune 不看场景就开**

NEFTune（arXiv:2310.05914）的做法是往 embedding 上加可控的高斯噪声，论文宣称能在若干指令跟随任务上涨 10 个点。但这个涨点效果高度依赖场景：

+ **适用场景：小**数据集（&lt; 10K）、response 以自然语言为主、评测以开放生成质量为主。
+ **不适用场景：**大数据集（>100K，收益接近 0）、代码/数学等对 token 精确度极敏感的任务（加噪反而掉分）、response 是 JSON / SQL / 严格格式的场景（加噪把结构弄坏）。

这一类"论文里涨点的 trick"最忌默认开。别看到 NEFTune 在 LLaMA-Factory 里有个开关就顺手打开，先判断自己的任务属不属于它的适用区。

### 一句话记住
一共二十条，归结成三句话：**<mark>loss mask 配对、chat template 推训一致、超参用社区主流区间</mark>**——这三件事占掉了 SFT 翻车原因的八成以上。剩下两成是硬件和数据特异性的坑，遇到再查。别在调 NEFTune 之前先把 padding side 配对。

## 四、SFT 什么时候可以停
你训练时盯着的那条 val loss 曲线，真的能告诉你该停了吗？在 SFT 里，答案是不能。下一个最容易翻车的决策就是停手——训几个 epoch、什么时候保 checkpoint、哪个 checkpoint 能上线。大多数项目在这一步拍脑袋，拍对了是运气。

### 第一条直觉要拆掉：validation loss 不是指挥棒
熟悉分类任务的人上来就会问："val loss 最低那个点不就是最优 checkpoint 吗？" 在 SFT 里这是错的。

**SFT 的 val loss 和下游任务表现已经脱钩了。**原因不复杂：val loss 算的是 next-token 预测准确度，下游任务要的是整段回答的质量——推理链对不对、事实有无幻觉、格式合不合要求。这三件事都不直接反映在 token 级 perplexity 上。这件事在各家微调日志里都能看到同样的观察：val loss 从 epoch 2 开始反弹，但 downstream 分数一直涨到 epoch 4 才见顶。社区共识是，**SFT 的 eval loss 反弹不可怕，要以下游任务为准。**

所以别指望一个 `<font style="color:#601BDE;">early_stopping_callback</font>` 自动帮你挑最优 checkpoint——它只会挑出 val loss 最低那个点，那通常不是你要的点。

### 第二条直觉要拆掉：第二 epoch 的 loss 骤降不是"学得更好"
这是一个在社区复现过很多次的现象：train loss 在每个 epoch 的开始都会出现一次**阶梯式骤降**。第二 epoch 一开始，loss 从 1.2 跳到 0.7，第三 epoch 再从 0.7 跳到 0.3。

这个形态的根因是：LLM 在第二遍看数据时，**不是又学会了什么新东西，而是把第一遍的答案背下来了。**模型容量足够大时，它会直接记住训练样本的 token 序列，在 loss 上反映为一次性骤降。但在测试集上，这个阶段的模型已经开始过拟合——它学到的是训练集的表面形式，不是背后的模式。

一个实操结论：**<mark>看到第二 epoch loss 骤降别兴奋</mark>**。如果此时 downstream 分数还在涨，继续训；如果已经横或开始掉，停。

### 三重门判据：下游 + 通用 + 风格
对的做法是每隔 N 步（比如 200~500 step）存一个 checkpoint，然后在三件事上同时看：

+ **下游任务自动指标**：领域评测集上的准确率 / F1 / pass@k，这是主轴。
+ **通用能力回归**：MMLU / GSM8K / HumanEval 各取一个 100~200 条的子集，作为 smoke test。垂直指标每涨 3 分、通用分数最多掉 1 分，可以接受；垂直涨 3 通用掉 5 就不值。
+ **输出风格和长度漂移**：随机抽 30~50 条测试 prompt 跑生成，人工快速扫——有没有奇怪的口头禅、平均长度有没有爆炸性增长、格式符合度如何。很多上线事故是自动指标看着没事，人工一看输出全是"作为一个 AI 助手……"。

三道门都过，这个 checkpoint 才能进候选池。Gemini 3.1 Pro / Claude Opus 在这里可以兼第二道和第三道门的打分器：批量跑 head-to-head，给同一批 prompt 的两个 checkpoint 输出做 A/B 投票，胜率超过 55% 才算有显著改进。

### 不同数据量的 epoch 经验带
常见经验带就三档，拿过去当范围上限和下限用——往上碰了就准备观察过拟合：

+ **小数据（&lt; 1K 条）**：3~5 epoch，必须配强正则（weight decay 0.05、LoRA 代替全参、或 Rehearsal 回放）。数据太少单次 epoch 梯度信号不够，需要多刷几遍；同时过拟合风险天然高，要精细盯 downstream 曲线。
+ **中等数据（1K~100K 条）：**2~3 epoch。这是最主流区间，几乎所有垂直领域 SFT 项目都落在这里。超过 3 epoch 基本稳过拟合。
+ **大数据（> 100K 条）：**1~2 epoch 就够。像 Tülu 系列这种百万量级的，1 epoch 刷完即收。再加一轮，train loss 还会降但 downstream 已开始退化。

一句话记住：<mark>数据越多、epoch 越少；数据越少、epoch 越多</mark>——正好和预训练的直觉相反，因为 SFT 样本质量和信息密度都远高于预训练。

### 什么时候可以收工
+ **硬指标**三条：下游任务分数连续 2~3 个评测点不再上升（plateau）；通用能力回归 smoke test 相对基座退化不超过 3%；人工抽检 30~50 条输出风格稳定、无明显口头禅污染。
+ **红灯信号**两条：下游任务已经开始下降，却被"train loss 还在降"的假象骗得继续训；val loss 一反弹就立刻停训，错过后面 downstream 还在涨的 epoch。

达成硬指标、没触发红灯，这一轮 SFT 收工。再想要分数，往 DPO / GRPO 方向投，比继续加 SFT epoch 划算得多。

## 五、三档参数规模的 SFT 配方
学习率 `<font style="color:#601BDE;">5e-5</font>` 和 `<font style="color:#601BDE;">1e-5</font>`，差的不是五倍，是上线和回滚。7B 全参选前者，第一个 step 就能把 loss 从 1.8 顶到 15 再也回不来；选后者稳稳收敛到 0.5。超参这件事，区间搞错一档就是一场事故。这一节把上面所有判断压到三档主流规模——**1.5B~4B（端侧/小成本）、7B~8B（性价比主流）、14B~32B（上限追求）**——给出直接能抄的参数区间。所有数字都是经验带，不是死数字；真正的取值看数据规模、任务难度、硬件配置三件事联动。

### 主表：三档通用超参🔥
| 维度 | 1.5B~4B | 7B~8B | 14B~32B |
| --- | --- | --- | --- |
| 学习率（全参） | `2e-5 ~ 5e-5` | `1e-5 ~ 3e-5` | `5e-6 ~ 1e-5` |
| 学习率（LoRA） | `1e-4 ~ 3e-4` | `1e-4 ~ 2e-4` | `5e-5 ~ 1e-4` |
| Warmup 比例 | `3% ~ 10%` | `3% ~ 5%` | `1% ~ 3%` |
| Epoch | 2~3（小数据可到 5） | 2~3 | 1~2 |
| Effective batch | 64 ~ 128 | 128 ~ 256 | 256 ~ 512 |
| 训练精度 | BF16 | BF16 | BF16 |
| 默认路线 | 全参优先 | 全参 / LoRA 都常见 | LoRA / QLoRA 主流 |
| LoRA rank（若用） | 32 ~ 64 | 64 | 128+ |
| 推荐硬件（全参） | 单卡 A100-40G | 4 × A100-80G | 8 × A100-80G |
| 推荐硬件（QLoRA） | 消费级 24G | 单卡 A100 或 4090 | 单卡 A100-80G |
| 推荐 ZeRO 等级 | 不需要（单卡） | ZeRO-2 | ZeRO-2 或 ZeRO-3 |


这张表里有三件事最容易配错，单独拎出来讲：

+ **学习率全参和 LoRA 不是一档。**LoRA 更新的是低秩 adapter 矩阵，实际可训参数量远少于全参，需要更高的学习率来让梯度推动得动。全参的 `1e-5 ~ 3e-5` 和 LoRA 的 `1e-4 ~ 2e-4` 不要互换。
+ **Effective batch size 是指梯度累积之后的等效 batch。**显存不够时 per-device 可以压到 1~2，用 `gradient_accumulation_steps` 把总数堆到目标区间。业界开源微调社区的共识是 effective batch 不低于 64，否则梯度方差大到影响收敛。
+ **BF16 是 的默认答案**。除非你手上只有 V100 之前的卡，否则不要回去碰 FP16——稳定性差一大截。

### 加餐 1：LoRA 的几个细节
LoRA 是 SFT 的主流路线，细节上几处容易踩：

+ **α 通常取 **`**<font style="color:#601BDE;">2*r</font>**`（LoRA 论文和各家开源实证里反复出现的配置）。`<font style="color:#601BDE;">rank=64, alpha=128</font>` 是很稳的配置。`<font style="color:#601BDE;">alpha/r</font>` 比值实际上控制了 LoRA 更新对原模型的影响强度，这个比值比 rank 数值更关键。
+ **target_modules 不要只选 Q/V**。早期 PEFT 教程里常见的"只改 Q 和 V 省显存"在 2024 年之后已经被证实是劣选。《LoRA vs Full Fine-tuning: An Illusion of Equivalence》（arXiv:2410.21228）的实证：LoRA 全连接（Q/K/V/O + gate/up/down）更新出来的参数空间和全参更新更接近，性能差距显著小于只改 Q/V 的配置。显存多一点无所谓，参数空间不能省。
+ **LoRA dropout 一般 0.05**。数据多时可以 0.0，数据少（&lt; 5K）时拉到 0.1 帮助正则。
+ **保存时记得 merge**。LoRA 权重和基座权重分开存对研究方便，但对部署不方便——推理时合并成单份权重，速度和 VRAM 都更友好，只损失极少的数值精度。

### 加餐 2：QLoRA 的标准配置
14B 以上单卡 SFT 的默认路线就是 QLoRA（基座 4-bit 量化 + LoRA 适配）。标准套路：

+ **NF4 量化**：bitsandbytes 里的 `bnb_4bit_quant_type="nf4"`，比 FP4 更稳。
+ **双量化（double quantization）**：`bnb_4bit_use_double_quant=True`，再压一遍量化常数，单卡能再省 0.5GB 以上。
+ **Paged optimizer**：`optim="paged_adamw_8bit"`，防止显存峰值打爆时整个训练崩。
+ 计算精度用 **BF16**：`bnb_4bit_compute_dtype=torch.bfloat16`。

这一套组合在 已经是默认配置，LLaMA-Factory、TRL、Axolotl 都直接支持。QLoRA 的代价是训练速度比 LoRA 慢 20%~30%（dequant 有开销），但显存能省到上原本装不下的规模档位，是非常划算的交换。

### 加餐 3：ZeRO 选型
DeepSpeed 的 ZeRO 等级这件事被说了很多年，落到的实操判断：

+ **1.5B~4B 全参**：单卡能装下，不用 ZeRO。上 ZeRO 反而因为通信开销变慢。
+ 7**B~8B 全参**：ZeRO-2 足够。切分 optimizer states + gradients，权重不切分，单机 4 卡 A100-80G 跑得很稳。
+ **14B~32B 全参**：ZeRO-3 才上。权重也切分，但通信成本显著上升，跑起来会觉得"慢得不合常理"——这是正常的。
+ **LoRA 场景**：可训参数就那么点 MB 级，**根本不需要 ZeRO-3**。开了反而因为 all-gather 频繁比单机更慢。这个反直觉的坑在蒸馏文阶段 3 里也提过，属于配错了基本跑不动的那一类。

一个判断口诀：<mark>全参才考虑 ZeRO，LoRA 别乱开。</mark>

### 加餐 4：显存快速估算🔥
给一个实操里常用的粗估公式，方便在下卡单之前判断能不能跑：

+ **全参 BF16 训练**：权重占 2 × 参数量 Byte；梯度占 2 × 参数量 Byte；AdamW 优化器 states 占 8 × 参数量 Byte（m + v，各 FP32）。合计约 <mark>12 × 参数量 Byte</mark>。7B 模型就是约 84 GB，4 × A100-80G 刚够。
+ **LoRA BF16 训练**：基座权重 2 × 参数量 Byte（冻结不占梯度）；LoRA 部分可训参数 &lt; 0.5%，自己的梯度+优化器几乎可忽略。合计约 <mark>2 × 参数量</mark> + 小头。7B 约 14 GB，单卡 A100-40G 轻松。
+ **QLoRA（4-bit 基座 + LoRA）**：基座权重 0.5 × 参数量 Byte；LoRA 同上。合计 约 <mark>0.5 × 参数</mark>量 + 激活。32B 模型能压进单卡 A100-80G。

加上 activation 和 batch 占用，实际显存比上面估值再多 20%~40% 是常态。**显存拉满接近 OOM 的配置不要上生产环境**——一个长样本就能把训练打挂。留 15% 以上的余量。



## 六、收尾：SFT备忘录
**该做的十条**：

+ loss mask 默认只算 response；多轮对话 assistant 掩码规则：

$\text{Labels} = [\underbrace{-100}_{\text{Sys} }, \underbrace{-100}_{\text{User}_1}, \underbrace{\text{Tokens} }_{\text{Asst}_1}, \underbrace{-100}_{\text{User}_2}, \underbrace{\text{Tokens} }_{\text{Asst}_2}]$

+ [SFT packing](https://zhuanlan.zhihu.com/p/707329908) 要配 document-level attention mask（分块下三角因果掩码）
+ Chat template 训推一致，两端都走 `<font style="color:rgb(30, 107, 184);background-color:rgba(27, 31, 35, 0.05);">tokenizer.apply_chat_template</font>`
+ BF16 是 Ampere 以后的默认，FP16 别碰
+ 7B 全参学习率落在 `<font style="color:rgb(30, 107, 184);background-color:rgba(27, 31, 35, 0.05);">1e-5 ~ 3e-5</font>`，warmup 3%
+ 数据少的时候先清脏数据再加量，不要反过来
+ 用 IFD / Perplexity 分位 + embedding 去重做数据筛选的起手式
+ 回放 10%~30% 的通用指令数据来防通用能力退化
+ 三重门判据挑 checkpoint：下游分数 + 通用回归 + 风格漂移，三者缺一不可
+ 显存留 15% 以上余量，别卡着 OOM 跑

**别做的十条：**

+ ~~别默认信"开箱即用"，~~`~~DataCollatorForLanguageModeling~~`~~ 是全量 loss~~
+ 别只让最后一轮 assistant 算 loss，前几轮全废
+ 别拿 val loss 最低点当最优 checkpoint
+ 别把 truncation 留在序列尾部，response 一个 token 都不许被砍
+ ~~别默认开 NEFTune，先看数据规模和任务类型~~
+ 别用 prompt 学习率去压 LoRA，LoRA 需要高一档
+ 别让 SFT 去灌长尾事实，那是 RAG 的活
+ 别把评估集的 prompt 变体悄悄混进训练集
+ 别在 LoRA 场景下强开 ZeRO-3
+ 别把 truncation、padding side、Chat Template、EOS/结束符对齐 "小细节"留到上线前才排查，推训拼接对齐是 SFT 的地基

——SFT 没做好，后面任何 RL 做法最多只是在噪声上调参。
