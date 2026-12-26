# 多轮Query改写

> [https://www.zhihu.com/pin/1674913544847077376](https://www.zhihu.com/pin/1674913544847077376)
>

## 概述
背景：在多轮对话中，用户在进行回复时通常会存在**指代和省略**的情况：

+ **指代 **是指使用指示代词或者抽象的概念，来替换历史对话中的一些实体或者对象。比如`<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">A: 我喜欢周杰伦 <> B: 我也喜欢他！</font>`，这里的`<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">他</font>`就指代上文出现的`<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">周杰伦</font>`。
+ **省略 **则是为了在不影响理解的前提下，尽量简化回复的内容。比如`<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">A: 我喜欢玩LOL <> B: 我也喜欢！</font>`，显然，这里`<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">B</font>`回复的意思是`<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">我也喜欢玩LOL！</font>`。

这会导致单轮 Utterance 语义不完整。图示如下：

![](../img/7390e70eed9517e6.png)

最简单的解法是基于上下文拼接，将 context+query 全部拿去编码检索，但这会引入很多无效信息，增加模型处理的难度和时间，通常效果都不好，尤其是dialogue的轮数多的情况.......

解决这一问题的核心在于「**上下文建模」**，即如何利用历史对话信息来改写/补全当前语句，从而得到一个完整的、上下文自洽的查询。<u>通过多轮对话改写，将多轮问题转化为单轮问题，提升检索召回。</u>



## 多轮查询改写
面对多轮对话中上下文依赖的问题，业界普遍采用且行之有效的核心策略是**查询改写（Query Rewriting），也叫上下文查询改写（Contextual Query Rewriting, CQR）**。其基本思想非常直观：在进行检索之前，利用LLM的理解能力，将当前用户的问题与之前的对话历史相结合，生成一个全新的、独立的、包含完整上下文信息的问题。



**如何实现 CQA？**

1. 方案 A：LLM蒸馏→微调SLM，迁移到小模型中，在损失少量效果的前提下大幅提升推理速度。
2. 方案 B：基于 LLM + Prompt 改写（零/少样本）



### 方案 A：LLM蒸馏→微调SLM
1. **base model**：mT5 (Multilingual T5) 或 BART (Chinese)
2. **数据准备**：采用 **“LLM 蒸馏 + 规则构造”** 的混合策略来构造数据，包含“<mark>信息摘要补全</mark>”和“<mark>指代消解</mark>”的改写对 `<font style="color:rgb(36, 41, 46);">(History, Query) -> Rewritten_Query</font>`，并混合同比例无需改写的负样本。
3. 用这些数据去 Fine-tune base model，微调的范式包括：
    1. **生成式（Generative）**：使用 Seq2Seq 模型（如 BART, mT5）。将历史和当前句拼接作为输入，直接生成改写句。参考通义中文多轮对话改写模型：[iic/nlp_mt5_dialogue-rewriting_chinese-base](https://www.modelscope.cn/models/iic/nlp_mt5_dialogue-rewriting_chinese-base)
        * _优点_：灵活性高，能处理复杂的句法重组。
        * _缺点_：存在“幻觉”风险（生成原句没有的词），推理延时较高。
    2. **<mark>基于编辑的改写（Edit-based CQR）</mark>**：基于 CopyNet 或 Pointer Network。首先识别出当前句中缺失成分的位置（插入占位符 `<font style="color:rgb(36, 41, 46);">[MASK]</font>`），然后从历史对话（Context）中“复制”对应的实体或关键词填充到 `<font style="color:rgb(36, 41, 46);">[MASK]</font>` 位置。
        * _优点_：可控性强，极少出现生造词，推理速度快。

![指针式 query 改写](../img/4e6a79559a2d2995.png)

    3. **强化学习（RL）**：将改写后的句子输入下游 NLU，以 NLU 的识别准确率或检索相关性作为 Reward 来训练改写模型。



其中，数据构建是最关键的一步！

模型效果好坏 80% 取决于数据。采用 **“LLM 蒸馏 + 规则构造”** 的混合策略来构造 $(Context, Query) \rightarrow Target$ 的数据对。

+ **策略 A：利用 LLM (GPT-4) 生成高质量“摘要型”数据**
    - 针对您的“信息缺失/摘要”需求，这是最有效的。
    - **Prompt 示例**：

```latex
我需要你帮我构造对话改写数据。
场景：[您的业务场景，如订票助手]
要求：
1. 构造一个多轮对话历史（3-5轮），包含分散的约束条件（如时间、地点、价格）。
2. 构造最后一句用户Query，该Query存在指代（"它"）或信息缺失（"那上海呢"）。
3. 给出改写后的完整句子，必须包含历史中的关键约束。

输出格式 JSON：
{"history": "...", "current": "...", "target": "..."}
```

+ **策略 B：规则构造“指代缺失型”数据**
    - 拿现有的单轮完整语料，随机把实体替换为“这个”、“那个”、“它”。
    - _原句_：“我想听周杰伦的七里香” $\rightarrow$ _构造_：(H: “我想听周杰伦的歌”, U: “放首七里香”) $\rightarrow$ _Target_: “我想听周杰伦的七里香”。
+ **策略 C：负采样 (Negative Sampling) —— 防止过度改写**
    - **非常重要！** 很多时候用户是开启新话题，不需要改写。
    - 构造数据：(H: “北京天气”, U: “帮我定个闹钟”) $\rightarrow$ _Target_: “帮我定个闹钟”。
    - **比例**：正样本（需改写）: 负样本（无需改写）建议 **1:1**。第三步：模型训练细节 (Training Implementation)



### **方案 B：基于大模型提示工程 (LLM-based Prompting)**
> [Enhancing Conversational Search: Large Language Model-Aided Informative Query Rewriting](https://github.com/smartyfh/InfoCQR?tab=readme-ov-file) 通过清晰且精心设计的指令以及适当的 example，引导 LLM 成为查询重写器和重写编辑器。
>

该方案要实现线上实时推理，鉴于推理延时和部署成本的升高，必须进行工程优化：

+ 模型选择：使用 Qwen2-7B-Int4 或 Llama-3-8B-Int4（量化版）。
+ 推理加速：必须使用 vLLM 或 TensorRT-LLM 框架，配合 Continuous Batching 技术。
+ Prompt 约束：
    - 使用 Few-shot（少样本）Prompt，给它 3 个例子，强制它只输出改写后的句子，不要输出“Sure/Here is...”。
    - 设置 `<font style="color:rgb(36, 41, 46);">Stop Token</font>`，防止它废话连篇。
    - Prompt 可参考资源：QAnything [condense_q_system_prompt.py](https://github.com/netease-youdao/QAnything/blob/qanything-v2/qanything_kernel/core/chains/condense_q_chain.py)、[LLM4CS](https://arxiv.org/pdf/2303.06573) prompt
+ 延时预期：在 A10 显卡上，7B 模型处理改写任务大约需要 100ms-200ms，勉强可接受。



### 小结：Query Rewriting based on LLM
1. 通过大模型生成改写样本，微调一个小模型(mT5、BART)来做query rewrite
    1. 通义中文多轮对话改写模型：[iic/nlp_mt5_dialogue-rewriting_chinese-base](https://www.modelscope.cn/models/iic/nlp_mt5_dialogue-rewriting_chinese-base)
2. LLM + Prompt 改写（零/少样本）  
构造 Prompt，将历史对话作为上下文，当前 Query 作为最终要改写的目标
    1. QAnything中的多轮改写代码：[condense_q_chain.py](https://github.com/netease-youdao/QAnything/blob/qanything-v2/qanything_kernel/core/chains/condense_q_chain.py)
    2. [LLM4r Conversational Search](https://arxiv.org/pdf/2303.06573) 提供的 prompt



如果是构建企业级客服或语音助手，“<mark>蒸馏微调 </mark>**<mark>Query Rewriting</mark>**” 通常是性价比最高、维护最容易的方案，因为它不破坏现有的 NLU 体系，且改写错误容易排查。

另外，可能存在强行改写的错误情况（意图切换）。**对策**：引入一个二分类器（Context Dependency Classifier），先判断 `(Context, Query)` 是否需要改写。如果不需要（认为是新话题或语句完整），直接跳过改写模型，走单轮 NLU；否则（存在指代或缺失），才调用模型进行改写。

![部署流水线 (Pipeline)](../img/0be8e9343360abb5.png)



---

## HF 开源改写模型
+ [ibm-granite/granite-3.2-8b-alora-rag-query-rewrite](https://huggingface.co/ibm-granite/granite-3.2-8b-alora-rag-query-rewrite) 2025
    - 基于 **Granite-3.2-8B-Instruct + aLoRA** 微调，利用多轮对话上下文，将最后一句中的**指代、省略等隐式信息补全为独立 Query**，主要面向 RAG 检索。
+ [https://huggingface.co/r1ck/gemma-3-4b-it-rw](https://huggingface.co/r1ck/gemma-3-4b-it-rw) 2025
    - 基于 **Gemma-3-4B-IT + SFT** 微调，输入对话历史和 follow-up Query，学习将其**改写成包含完整上下文的 standalone Query**，用于提升对话检索/问答效果。
+ [zstanjj/SlimPLM-Query-Rewriting](https://huggingface.co/zstanjj/SlimPLM-Query-Rewriting) 2024
    - 基于 Llama 系 7B 模型 + SFT，结合 LLM 的 heuristic answer/已有知识辅助改写 Query，核心是让 Query 更明确、更适合后续检索。
+ [axisvictory/Query-rewriter](https://huggingface.co/spaces/raxisvictory/Query-rewriter/blob/main/app.py) 2024
    - **不是独立的 Query Rewrite 模型**，而是通过 Prompt 调用 **Llama-3.3-70B-Instruct**，根据 Chat History + 当前问题生成更具体的检索 Query，再送入 Qdrant RAG。
+ [csdc-atl / dialogue-rewriter - HF](https://huggingface.co/csdc-atl/dialogue-rewriter) 2023
    - 基于 **T5 Seq2Seq** 微调的对话改写模型，将历史对话和当前问题编码后，重点解决**指代、省略**，生成语义完整的独立问题。
+ [**<mark>通义 MT5 中文多轮对话改写模型</mark>**](iic/nlp_mt5_dialogue-rewriting_chinese-base)**<mark> 2023</mark>**
    - 基于 **mT5-base + 公开/业务数据 Fine-tuning**，输入多轮中文对话，主要通过解决**指代和省略问题**生成上下文完整的改写 Query。
+ [stella-dialog 对话编码模型](https://huggingface.co/infgrad/stella-dialogue-large-zh-v3-1792d) 2024
    - stella-dialog 在多轮对话query省略或消解的场景下，端到端的直接对整个dialogue编码检索，且embedding重点关照最后一个utterance，同时开源全量160万对话重写数据集和20万的难负例的检索数据集。具体参见[model card](https://huggingface.co/infgrad/stella-dialogue-large-zh-v3-1792d)和[为什么需要一个dialogue编码模型？-知乎](https://www.zhihu.com/pin/1674913544847077376)
    - [infgrad](https://huggingface.co/infgrad) 开源[全量对话重写数据集](https://huggingface.co/datasets/infgrad/dialogue_rewrite_llm) 约160万（LLM 构造）



:::info
如果用于「中文多轮客服 Query Rewrite」

① 通义 MT5 中文模型 > ② csdc-atl T5 > ③ Gemma-3-4B-RW ≈ ④ Granite-3.2-8B-aLoRA > ⑤ Llama/SlimPLM

:::



## LLM-based **Query Rewriting **- 技术调研
### DeepRetrieval
DeepRetrieval的核心思想并非训练新的检索器或直接生成答案，而是在不改变现有搜索系统的前提下，通过优化原始查询，使“提问方式”更加智能化，从而获得更优质的检索结果。

<mark>用强化学习来训练query改写，奖励函数设计值得一看。</mark>该方案仅需3B参数的LLM，即可实现高达50个百分点的提升，甚至在特定场景下达到十倍的检索效果提升。

DeepRetrieval的突出之处在于它能够通过"试错"方式直接学习，使用检索指标作为奖励，无需昂贵的监督数据。这种方法使模型能够针对实际性能指标进行优化，而不仅仅是模仿人工编写的查询。

2025.04 （UIUC）韩家炜，相关论文已发布在arXiv预印本平台，并开源了代码和模型。

+ **论文地址：** [DeepRetrieval: Hacking Real Search Engines and Retrievers with Large Language Models via Reinforcement Learning](https://arxiv.org/abs/2503.00223)
+ **开源代码：** [https://github.com/pat-jj/DeepRetrieval](https://github.com/pat-jj/DeepRetrieval)
+ **开源模型：** [https://huggingface.co/DeepRetrieval](https://huggingface.co/DeepRetrieval)

****

**技术细节**

DeepRetrieval的工作流程如下：

1. **输入：** 原始查询 q
2. **输出：** 改写后的查询 q′（自然语言、布尔表达式或 SQL）
3. **环境反馈：** 使用 q′ 在检索系统中查询 → 返回结果 → 与 groundtruth 对比，计算奖励（reward）。奖励基于特定任务的检索表现，例如Recall@K、NDCG@K、SQL accuracy。
4. **训练：** 使用近端策略优化（PPO）算法进行训练，并加入格式奖励（format correctness）与 KL散度正则化，以保证训练的稳定性。

****

**实验结果：多场景下的显著提升**

DeepRetrieval在多个场景下进行了实验，结果表明其具有强大的性能提升潜力：

+ **真实搜索引擎的文献搜索：** 在PubMed和ClinicalTrials.gov等专业搜索引擎上，DeepRetrieval无需改动搜索引擎或检索器，仅通过端到端地优化query表达，即可实现高达10倍的检索效果提升，远超商业大模型和之前的SOTA方法LEADS。
+ **Evidence-Seeking检索：** 在SQuAD、TriviaQA和NQ数据集上，结合简单的BM25算法，DeepRetrieval (3B参数)超越了GPT-4o和Claude-3.5等大型商业模型。Evidence-Seeking任务旨在找到支持特定事实性问题答案的确切文档证据，DeepRetrieval在此任务上的优异表现预示着其在通用搜索引擎领域具有巨大的革新潜力。
+ **Classic IR（Sparse / Dense）：** 在BM25和dense retriever下，DeepRetrieval提供了平均5~10个百分点的NDCG提升。BM25 + DeepRetrieval的组合在检索速度上优势明显，展示了一个现实可部署、性能不俗的高效方案。
+ **SQL检索任务：** DeepRetrieval摆脱了对groundtruth SQL的依赖，直接利用生成SQL的执行成功率优化模型，通过生成更精准的SQL查询语句，提升检索效果。



### multi-query-rewriting
通常的一个解法是根据会话历史，通过Query改写，获取一个非情景化（de-contextualized）的Query用于下游检索。但是这种解法在部分场景下可能捕捉到不正确的意图，从而导致无法检索出正确的答案，根本原因在于Query改写是一个离散生成过程，可能无法准确的捕捉到潜在概率分布和词权重。

在一些工作中已经表明，对于相同的Query，通过<u>整合多个改写后的Query能够进一步提升检索的效果</u>，而beam search可以在没有任何附加成本的条件下，通过在每个生成步骤中考虑最佳的K个句子，而不是用贪心的模式选择最高概率的句子，天然生成多个改写后的Query且同时建模了词权重，方法简单有效且没有过多的计算成本。

**该工作的主要贡献如下：**

（1）通过微调一个t5-base模型，在每个轮次根据beam search的得分生成TopN个改写Query，每个改写的Query有一个改写得分

（2）怎么利用这些扩展出的query？（对每个query进行embedding之后，做sum&norm即可检索，no additional cost！）

（3）提出的方法在QReCC数据集中拿到了SOTA的结果

**资源**：

+ paper [A Surprisingly Simple yet Effective Multiery Rewriting Method for Conversational Passage Retrieval](https://arxiv.org/pdf/2406.18960v1) SIGIR2024 🔥
+ github [https://github.com/iai-group/sigir2024-multi-query-rewriting](https://github.com/iai-group/sigir2024-multi-query-rewriting)
+ blog [https://zhpmatrix.github.io/2024/08/26/query-rewrite/](https://zhpmatrix.github.io/2024/08/26/query-rewrite/)



### [Context Aware Query Rewriting ](https://arxiv.org/abs/2308.16753)Arxiv 2023
解决问题：该论文旨在解决文档排名中的词汇不匹配问题，通过使用大型语言模型（LLMs）进行查询重写来提高查询建模的效果。同时，该论文还试图解决使用LLMs进行查询重写时的概念漂移和查询处理中的大量推理成本等问题。

**关键思路：**该论文采用了一种称为上下文感知查询重写（CAR）的简单而有效的方法，利用LLMs的优势来进行查询理解。具体而言，作者通过上下文感知提示LLMs来重写模糊的训练查询，其中仅使用相关文档作为上下文。<u>用llm基于query+doc生成data pair，再去finetuned一个小的模型做ranking->小的模型做线上的infer</u>（这是妥妥的将大模型作为数据打标的工具了啊。）

其他亮点：该论文的实验结果表明，使用LLMs进行查询重写可以有效地提高文档排名的性能。此外，该论文还提出了一种新颖的上下文感知查询重写方法，该方法可以用于其他文本排名任务中。然而，该论文并未开源代码，因此需要进一步的研究才能将该方法应用于其他任务中。

相关研究：近期的相关研究包括：“BERT for Joint Intent Classification and Slot Filling”，作者为Chen et al.，机构为华为；“Exploiting BERT for End-to-End Aspect-based Sentiment Analysis”，作者为Xu et al.，机构为南京大学等。这些研究都探索了如何使用大型语言模型来提高文本处理任务的性能。



### [A Prompting Framework for Conversational Search](https://arxiv.org/pdf/2303.06573) EMNLP 2023. 
:::warning
人大的论文中提出了一个简单而有效的提示框架，称为**LLM4CS**，其让LLMs作为基于文本的搜索意图解释器，以帮助会话型搜索。简单来说，LLM4CS采用了三个步骤来做这件事情：1）多轮问题重写：结合上下文将当前句子改写成语义完整的句子。2）回复生成：利用LLM生成回复，同时结合回复信息可以辅助提高检索效果。3）语义信息聚合：尝试了不同的语义信息聚合方法提升检索效果。在包括CAsT-19、CAsT-20和CAsT-21在内的三个广泛使用的会话型搜索基准上进行的广泛自动评估和人工评估，都展现出了显著的性能。

:::

主要解决的是从上下文的会话信息中，提取信息，已补充和改写最新的query，解决上下文的关联问题. Prompt指令如下，让LLM知道是从上下文中，获取信息。

```plain
For an information-seeking dialog, please help reformulate the question into rewrite that 
can fully express the user‘s information needs without the need of context, but also 
generate an informative response to answer the question
```

给LLM几个重写的示例  
示例中包含了query，和重写的原因，以及重写后的query，最后是LLM针对query的一个简短的回答。

```plain
I will give you several example multi-turn dialogs, where each turn contains a question, a
response, and a rewrite. The rewrite part begins with a sentence explaining the reason for 
the rewrite.
Example #1:
Question: What should I consider when buying a phone?
Rewrite: This is the first turn. So the question should be rewritten as: What should I 
consider when buying a phone?
Response: The design of the phone and the overall …
Question: Cool. Which one would you recommend?
Rewrite: Based on Turn 1, you are inquiring about what should be considered when 
buying a phone. So the question should be rewritten as: Cool. Which smartphone would 
you recommend for me?
Response: Just because a phone has everything…
…
Example #2:
```

 输入如下：

```plain
Your Task (only questions and responses are given):
Context:
Question: What was the basis of the Watergate scandal?
Response: ...
Question: …
Response: …
…
Current Question: So what happened to Nixon?
Rewrite: So what happened to Nixon after the events of the Watergate scandal?
(Now, you should give me the rewrite and an informative response of the **Current 
Question** based on the **Context**. The output format should always be: Rewrite: 
$Reason. So the question should be rewritten as: $Rewrite\nResponse: $Response. Go 
ahead!)
```



### 微软query2doc
+ [Query2doc: Query Expansion with Large Language Models ](https://arxiv.org/abs/2303.07678)(EMNLP 2023) 
+ [blog](https://mp.weixin.qq.com/s/oZ2a5Sf2N8t_omM6ZK_qgA)

文章的思想非常简单，就是在开始检索之前，先用query让模型生成一次答案，然后把query和答案合并送给模型。

举个例子，例如用户输入的是“儿童防沉迷”，原来是直接把“儿童防沉迷”直接用于检索，输入检索库中进行召回，然而现在，我们会结合prompt，先输入给大模型，并得到大模型的结果：

```plain
输入：
什么是儿童防沉迷。
要求，用大约100字回复。
------------------
输出：（结果来自chatglm2-int8）
儿童防沉迷是指避免儿童沉迷于网络、游戏、电子书等电子娱乐活动,保护儿童身心健康和防止未成年人受到网络游戏沉迷、网络信息诈骗等问题的影响。为了实现这一目标,家长和社会应该共同努力,对儿童进行网络安全教育,限制儿童使用电子产品的时间和内容,并营造良好的家庭氛围,鼓励儿童积极参与有益身心的活动,如运动、阅读、艺术等。
```

可以看到，相比原始query儿童防沉迷，还拓展了大量的相关信息，例如游戏、网络、未成年人等，这些词汇很直观地，能扩展更多概念解释，对提升召回肯定是有好处的。

改写是改写玩了，但是要放进去检索，更好地进行召回，还是有些技巧的，按照论文，对字面检索和向量检索，都有一些特定的设计。

首先是字面检索，因为模型的生成多半会很长，所以在相似度计算的过程中，会稀释，所以在拼接过程中，需要对原始query复制几份再来拼接，用公式来描述，就是这样，其中d‘是大模型生成的内容，n是复制的次数：

![](../img/ec85d5521e2a3844.png)

然后是向量检索，因为向量召回的泛化能力是比较强的，因此不需要复制，直接拼接起来就好了：

![](../img/ba471471e90593bb.png)

然而相比字面检索，最大的困难并不在拼接，而在于训练，因为输入和文档仍旧不是一个分布（两者语义并不相同甚至完全不相同，只是匹配），所以仍旧离不开训练，不过为了体现拓展的部分的效果，此处还是使用比较朴素的训练方案，即根据用户点击之类的行为构造数据集，并使用BM25等的方式获得难负例。



### TongSearch-QR: Reinforced Query Reasoning for Retrieval
> 用于推理式检索的查询改写模型
>

TongSearch QR（原名TongSearch Reasoner），首个用于推理式检索的查询理解开源模型！

💫对于推理密集型检索（Reasoning-intensive Retrieval）任务，我们发布了业界首个专门训练的推理式查询理解（Query Reasoning）模型家族：TongSearch-QR-7B和1.5B。通过专门设计的半规则奖励函数，我们使用GRPO强化学习方法对模型进行了训练，让模型具备了优秀的推理和泛化能力，可以通过推理，将查询与文档之间因果层面相关性降维成简单的文本或语义相关性，搭配已有的BM25或向量检索器既可完成检索，无需专门训练的LLM检索模型即可取得优异的性能。

🔥 对于BRIGHT Benchmark评测任务，TongSearch-QR-7B+BM25检索器即可取得nDCG@10 27.9的优异成绩，优于GPT-4o+BM25，也优于ReasonIR-8B，Seed-1.5-Embedding等专门为推理密集检索任务训练的LLM向量模型。此外，TongSearch-QR也可以与ReasonIR搭配使用，通过改写后的查询进一步提升检索性能。目前我们提交的结果在BRIGHT Benchmark榜单上排名第四（截止到6月16日，见图3）。

求赞求GitHub Star～～

Arxiv Technical Report：[https://arxiv.org/abs/2506.11603](https://arxiv.org/abs/2506.11603)

GitHub项目仓库：[https://github.com/bigai-nlco/TongSearch-QR](https://github.com/bigai-nlco/TongSearch-QR)



### QAnything中的多轮改写
主要是解决 RAG 的多轮对话环节，通过LLM大模型把历史对话和当前问题改写成一个独立问题，再拿这个condense query去做检索。因为LLM大模型有幻觉，这个condense query会被改错，所以最终回答的时候还得用history+原问题+检索片段来输出答案。而condense query只作用在检索这个过程。

    - [github 代码](https://github.com/netease-youdao/QAnything/blob/qanything-v2/qanything_kernel/core/chains/condense_q_chain.py) 提供了示例 promtp



### Contextualizing Search Queries
> [Contextualizing Search Queries In-Context Learning for Conversational Rewriting with LLMs](https://arxiv.org/abs/2502.15009v1)
>

传统 Query Rewriting 方法通常需要大量人工标注数据进行监督微调，但在很多实际场景中，高质量的对话 Query Rewrite 标注数据非常稀缺。

本文研究**低资源场景下的 Conversational Query Rewriting**。不训练 Rewriter，直接通过 Prompt + 少量 Few-shot Examples，让 LLM 学会把多轮对话中的“省略/指代问题”改写成独立完整的搜索 Query。

核心思路是设计一个结构化 Prompt，将以下信息提供给 LLM：

+  任务描述； 
+  输入/输出格式； 
+  少量高质量的 Query Rewriting 示例（few-shot examples）。 

LLM 根据这些 In-Context Examples 学习任务模式，将依赖上下文的用户问题转换成**context-independent query（脱离对话上下文也能够独立理解的 Query）**。



### Query Rewriting for RAG LLMs
> + [Query Rewriting in Retrieval-Augmented Large Language Models](https://arxiv.org/abs/2305.14283) 🔥
> + github：[https://github.com/xbmxb/RAG-query-rewriting](https://github.com/xbmxb/RAG-query-rewriting)
>

一句话总结：**把 Query Rewriting 从“文本生成问题”变成“面向最终 RAG Answer 的优化问题”，直接用 Reader 的最终反馈/RL 来训练 Rewriter。**



## 参考
浅谈多轮对话改写 - 莫冉的文章 - 知乎 [https://zhuanlan.zhihu.com/p/145057649](https://zhuanlan.zhihu.com/p/145057649)

[论文]多轮对话改写模型-RUN - 莫冉的文章 - 知乎

[https://zhuanlan.zhihu.com/p/337170154](https://zhuanlan.zhihu.com/p/337170154)

infgrad的想法 - 知乎 [https://www.zhihu.com/pin/1674913544847077376](https://www.zhihu.com/pin/1674913544847077376)

[多轮query改写API - 阿里云文档](https://help.aliyun.com/document_detail/2714222.html)
