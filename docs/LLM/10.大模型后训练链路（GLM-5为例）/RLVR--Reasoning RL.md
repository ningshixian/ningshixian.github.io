# 推理模型综述
> [推理模型的一些科普 - ybq的文章 - 知乎 https://zhuanlan.zhihu.com/p/1943048398333780944](https://zhuanlan.zhihu.com/p/1943048398333780944)
>

## 推理模型训练
推理模型的训练和普通模型的训练并无什么区别，仅仅是 [sft](https://zhida.zhihu.com/search?content_id=262191452&content_type=Article&match_order=1&q=sft&zhida_source=entity) 语料多了一些特殊的 token 而已。具体来说，就是用 "&lt;think&gt;" 和 "&lt;/think&gt;" 把模型的 cot 过程包裹起来。sft 之后，模型 rl 时的每一条 response 都已经会稳定输出 &lt;think&gt; 和 &lt;/think&gt; 了，和常规 rl 的流程是一致的。

需要注意的是，在 vllm 中是可以通过 &lt;/think&gt; 这个 token 来切分出模型的 reasoning_content 和 content 的。所以 &lt;/think&gt; 最好事先设置成一个单独的 token，而不是多个 token，不然后续会有很多开源适配的麻烦事项。

推理模型训练时一个比较容易疏忽的点是：**历史轮的 think 过程是不放置在模型的训练语料中的。**具体可以去查看 deepseek 和 qwen 的 tokenizer_config.json，都有一个逻辑是 content=content.split('&lt;/think&gt;')[-1]。tokenizer_config.json 是每个开源模型除了 modeling_XX.py 外信息量最大的的文件了，里面的 chat_template 会明确指出模型推理时该如何拼接 prompt，知道推理时怎么做的，那自然就知道训练时怎么做的了。

> 注意：推理模型的思维链涉及较多枚举法，所以复读机的概率会远大于非推理模型。因此，无论是推理服务还是做 rl 训练的时候，最好都引入一个 N_gram_repeat 提前截断的机制。
>

至于所谓的混合推理模型（模型同时具有推理能力和直接回复的能力），则是一个调整训练分布的问题：既在训练数据里放一些长思维链数据，又在训练数据里放一些短思维链数据，就是混合模型。训练时通过评测指标调整一下 prompt 的分布和长短思维链各自的比例即可，并没有特别高深的技术。

以 qwen 为例，在 prompt 里加上 /no_think 便是没有思维链，其实就是让模型学会见到 "/no_think" 就直接生成 "&lt;think&gt;\n\n&lt;/think&gt;\n\n"，这种固定 pattern 的学习几乎没任何难度。而在 tokenizer 里提供的 enable_thinking=False，是在模型生成的时候提前放置 "&lt;think&gt;\n\n&lt;/think&gt;\n\n" 这些 token，原本输出思维链的位置被抢了，自然只能直接生成答案了，这属于一种 trick 吧。

特别注意，**混合模型的续训在任何场景下都需要 "&lt;think&gt;\n\n&lt;/think&gt;\n\n" 这个 pattern**，不要以为你对模型进行的是短链能力微调，就可以直接让模型输出 answer 了。短链微调也要乖乖的给模型拼一个空思维链，否则和事先已经训过的数据分布不一致，很影响进一步微调后的效果。

混合模型效果一定没有拆成两个模型的效果好，这个基本不需要质疑，长思维链和短思维链的分布差距那么大，八竿子打不着，肯定不存在相互促进的情况。qwen 最近拆成两个模型，应该是在追求极致的指标，deepseek 最近合并成一个模型应该是为了降低成本（API 端以后便可以只部署一个模型）。

与混合推理类似的：gpt-oss 的 low、medium、high 三层推理模式，seed-oss 的附带推理已消耗多少 token …… 这些大概率都是 sft 训练阶段调整数据的分布得到的特殊能力。

## 推理轨迹数据 / CoT思维链数据
时间和实践会改变一些认知的 —— 年初 deepseek_r1 论文里提出的 zero 路线的确惊艳到了我，但此时，我相信模型的 long cot 能力是靠 sft 学到的，强化只是进一步提高模型性能的手段而已。

具体来说，只训过 pretrain 知识和短链 sft 数据的模型，几乎不可能 explore 到有价值的思维链，必须事先通过 sft 来让模型学一些现成的长思维链。然而，完全凭空标注出思维链这件事实在是太难了，所以蒸馏更强力模型的思维链数据便成为了大家的默认选项。

**推理模型的训练要在 cold start 阶段大量蒸馏一些现成的思维链数据**，具体过程大概分为两阶段：

1. 虽然我们仍不知道 OpenAI 的第一版 o1 模型到底是怎么标注出来的思维链数据，但据传是靠着在 prompt 中注入 special_token 去 hack o1 的思维链，让各家公司陆续都拥有了自己的 long cot 模型。起步更晚的公司，则可以直接蒸馏那些开放思维链的公司的数据；
2. 对自家已经具备 long cot 能力的模型做强化学习，并结合人工标注来修缮模型的思维链，可以有效提高模型的思维链质量。至此，自家的模型便可以为下一版本模型的生产积累新的“cold start 蒸馏数据”，左脚踩右脚的良性循环就开始啦。

> 认为 long cot 必须靠蒸馏来启动属于当下的个人理解，未必正确，年初我还在爆吹 zero 路线哈！
>

概括一下过去半年的发展：国内都做出来了自家的推理模型，是 deepseek r1 开源后的那段时间；国内推理模型效果进步飞快，是 GeminiPro 放出思维链的那段时间。

蒸馏不丢人，蒸不到优质数据那是真着急，如果此时谁能通过某种方法稳定 hack 出 GeminiPro 或 GPT5 的思维链，哪怕仅仅是一个prompt，在被封之前卖大模型厂商个几万块钱不在话下。

+ [synthetic-2](https://www.primeintellect.ai/blog/synthetic-2-release)：包含四百万条经过验证的推理轨迹的开放数据集，涵盖了迄今为止最全面的复杂强化学习任务和验证器。
+ [BAAI/TACO](https://huggingface.co/datasets/BAAI/TACO)：一个包含 26443 个coding problems，以及 1.55M verified solutions



## 推理模型的 test time scaling law
test time scaling law 是一个 o1 出来后就一直被讨论的话题了，但是很多初入门者的理解还停留在“模型输出越长，效果越好” ，也就是所谓的推理模型。这种理解不能说有错，只能说不全面。** test time scaling law 指的不仅是模型单次的输出更长，更是模型的多次调用，以及模型的多路调用。**

先说下多次调用，有时候模型的 long cot 不仅是一种辅助信息，也是一种 noise。相信大家都看过 deepseek 的思维链，很可爱，也很多废话。大模型天然存在 rope 的衰减机制和 attention 能看见所有 token 的机制，所以你觉着是那些废话的 token 一定在影响后续的输出，即使完全没有废话 token，那几万个 token 之后的模型效果也会衰减。回想下，大家发现 ChatGPT 或 DeepSeeK 的回答走偏了的时候，往往都会新开启一个对话框，这就说明我们都知道有些 token 不滤掉是会影响模型效果的。

所以一种很自然的想法就是：**一边 think，一边做 summary**，把之前的的所有思考过程凝缩成少量 token，和 prompt 组合在一起重新生成，这就是多次调用的思想。一边 think 一边 summary，一边 answer 一边 function_call，一边 solve 一边 verify …… 这些都是 test time scaling law，也是 agent 的基本思想和实现框架。如果对这个过程做 RL，那单条 trajectory 就包括多次 response 了，这时候只看最终结果给 reward 就未必合理了，可以考虑给每个 response 具有单独的 reward shaping。

至于多路调用就更好理解啦，vote 就是最简单的实现方案。除此之外，一些 deep think 的思想，并不会让多路调用都输出结果，而是让多路思维链一边生成，一边相互校验、或者是计算置信度，把控模型的思维链一直处于相对正确的路线上，来提高准确率。

总结下来，test time scaling law 的核心思想就是：**不计时间，不计成本，把一个模型的潜力充分挖掘。**只要没借助其他模型，那就是该模型的能力。如果觉得有些任务必须借助其他模型，就把所需要的其他模型的能力训到目标模型中，让目标模型同时扮演多个角色来解决该任务。

目前，模型的单 response 的极限是把 AIME 做到满分，但充分发挥 test time scaling law 的单模型，极限是 IMO 的金牌水平。这种效果的巨大提升，就是 Agent RL 爆火的根因。



# LLM推理技术全景图
![大型语言模型（LLMs）推理方法的概述，展示了通过链式思维（Chain-of-Thought, CoT）提示、自我反馈和情景记忆等方法增强推理能力的途径。该图表突出了多种基于强化学习的优化技术，包括 GRPO、RLHF、DPO 和 RLAIF，用于通过奖励机制和偏好学习对推理模型进行微调。](../img/778f4758f9102016.png)



# 如何定义“reasoning model”
:::info
定义：基于LLM的推理模型是一种旨在通过生成中间步骤或结构化的“思维”过程来解决多步骤问题的LLM，例如解决谜题、谜语和数学证明。

:::

这主要归功于它们能够运用**长链式思考（Long Chain-of-Thoughts, Long CoT）**，通过反思、回溯和自我验证来逐步解决难题。然而，如何有效地训练LLM，使其具备Long CoT推理能力，一直是研究者们关注的焦点。

![LLM 只提供简短的答案（如左图所示），而推理模型通常包含揭示部分思维过程的中间步骤。](../img/4239bdfbfd2e85af.png)



# 建立和改进推理模型的四种主要方法
在本节中，我将概述当前用于增强 LLM 推理能力和构建专门推理模型（如 DeepSeek-R1、OpenAI 的 o1 和 o3 等）的关键技术。

![https://sebastianraschka.com/blog/2025/state-of-llm-reasoning-and-inference-scaling.html](../img/c6640c9f6a535c9c.png)

## 1）推理时计算 (Test Time Scaling)
> 参考：《A Visual Guide to Reasoning LLMs: Exploring Test-Time Compute Techniques and DeepSeek-R1》[英文原版](https://newsletter.maartengrootendorst.com/p/a-visual-guide-to-reasoning-llms)、 [中文解读](https://mp.weixin.qq.com/s?__biz=MzAxMjc3MjkyMg==&mid=2648417908&idx=1&sn=b7318482b7195500c78a531a16162658&chksm=82bfab357e2957d14502ec9c02d25188902c9080bf0fc198d6d25323e76778bae0f1045e1a3f&mpshare=1&scene=24&srcid=0207XCgpJfHqmIuPKyI2uvnx&sharer_shareinfo=46019f6a5296311c8a4dfcb382ac6a82&sharer_shareinfo_first=46019f6a5296311c8a4dfcb382ac6a82#rd)
>

<mark>提升 LLM 推理能力的一种方法是</mark><mark>更多推理时间计算（即推理时间扩展）</mark><mark>，无需训练或修改底层模型权重，其核心思想是在inference过程中增加计算资源以换取性能提升。</mark>

这可以提升推理能力的原因可以用一个简单的类比来解释：当给予人类更多思考时间时，他们会给出更准确的答案；同样，LLM 也可以通过鼓励在生成过程中进行更多“思考”的技术来提升其推理能力。（不过，LLM 是否真的会“思考”则是另一个话题。）



除了简单地“更长远”的思考之外，还有更多的技术，例如**思维链、自我优化、回溯、采样等等**。**test time scaling law 指的不仅是模型单次的输出更长，更是模型的多次调用，以及模型的多路调用。**

![](../img/a896bcfd4ab00f5c.png)

****

**这些方法大致可分为两类：**思维链和解码。

1. 引入长思维链（以**输入**为中心）；
    - 思路链 (CoT) 提示：比如“Let’s think step-by-step”或是加入示例，来鼓励模型生成中间推理步骤，而不是直接跳到最终答案，这通常（但并非总是）能够在更复杂的问题上产生更准确的结果。但这是一个静态的线性过程，会阻碍自我完善。如果模型以错误的推理过程开始，它往往会保留它，而不是修改它。
    - Tree-of-Thoughts（ToT）通过允许模型分支出多个可能的思考序列，而不是遵循单一的线性链。ToT 将中间推理步骤视为搜索树中的“节点”，并可以执行前瞻和回溯。
    - Graph of Thoughts（GoT）通过基于图的结构而不是严格的层次树，扩展了 ToT，从而实现了更灵活、高效的推理过程。
    - [Self-Refinement](https://arxiv.org/abs/2303.17651)：LLM 通过** 自我评估和迭代修正 让模型学会“推理”。**LLM会生成初始响应，批评它，然后根据其自我生成的反馈来完善输出。这个迭代过程一直持续到该模型取得令人满意的结果为止。
2. 结合并行解码，通过抽样生成并选择最佳答案（以**输出**为中心）
    - **Voting：**最直接的方法其实不是使用奖励模型或验证器，而是进行多数投票。让模型生成多个答案，<u>生成次数最多的答案将作为最终答案。这种方法也称为</u>**<u>自洽（Self-consistent）</u>**，以强调生成多个答案和推理步骤的必要性。
    - **Best-of-N (Rejection Sampling) ：**LLM 高温采样生成 N 个答案，然后使用验证器来判断每个答案，得分最高的答案将被选中。BoN 是拒绝采样 (rejection sampling) 的一种应用：从多个候选样本中拒绝除最高评分结果之外的所有结果
    - **Beam Search with prm：**束搜索的过程会跟踪 topN 的“beams”（得分最高的路径），丢弃其他结果差的“推理”路径（PRM 得分较低）。
    - **蒙特卡洛树搜索：**首先选择一个节点（thought），然后通过生成多个新的推理步骤来扩展它。选择其中一个扩展推理步骤，重复进行多次。

![Test-Time Scaling 推理策略](../img/e91d84632d4d37c6.png)

**LLM 推理时计算策略的发展路线**，从最简单的 **Direct** 到目前比较先进的 **GoT（Graph of Thoughts）**。核心区别在于：

+ ** **推理路径是不是只有一条？ 
+  会不会探索多个可能？ 
+  会不会给中间过程打分？ 
+  会不会回退、修正？ 
+  最终答案是不是多个推理融合得到？

**与当前大模型推理技术的关系：**

+ **GPT-3.5 时代**主要依赖 **CoT** 和 **Self-consistency**。
+ **GPT-4、Claude、Gemini** 等模型广泛结合了**Test-Time Search**思想，在复杂任务中会使用多路径探索、评估和修正，而不仅仅是一条 CoT。 
+  在 **Agent** 系统中，**ToT** 和 **GoT** 的思想尤其常见：每个节点可以对应一次工具调用、一次规划、一次代码执行或一次环境交互，通过评估、回溯和信息聚合完成复杂任务。这些方法也是近年来 **Test-Time Scaling** 和 **RLVR **研究的重要组成部分。 



不管是哪种方法，都是需要打分奖励的，<mark>有两种类型的验证器</mark>，

1. **结果奖励模型（ORM）**：仅判断最终答案（例如，数学解的正确性）。
2. **过程奖励模型（PRM）**：评估推理步骤（例如，思考链中的逻辑连贯性），提供详细的反馈以修剪无效路径。



## 2）RLVR
可验证奖励的强化学习（RLVR）起源于DeepSeek 团队的 R1-Zero。他们使用基于 GRPO 的 RLVR 实现了长文本推理思维链（CoT），消除了训练过程中的两个昂贵的模型：奖励模型和价值模型（评论家），如下图所示。且保证了奖励没有噪声。

![](../img/a8ac14c9ab7ecaac.png)



相比 RLHF，RLVR 不必先训练一个模仿人类偏好的奖励模型，而是直接使用确定性或规则化反馈作为奖励信号。比如：

+ 数学题：最终答案是否正确。
+ 编程：测试用例是否全部通过。
+ 结构化任务可以用规则或解析器验证格式与约束，如SQL；
+ 某些逻辑题：标准答案是否一致。

而后一系列通过<mark>可验证奖励提升推理能力</mark>而设计的无评论家（critic-free）、基于组（group-based）的算法，包括**GRPO** 的改进算法，如雨后春笋般涌出；[PO算法综述&GRPO进阶](/LLM/9.RL%E4%BC%98%E5%8C%96%E7%AE%97%E6%B3%95-GRPO%E8%BF%9B%E9%98%B6)



> Reasoning LLM 的实现思路
>

实现长文本推理思维链（CoT）的两种不同流派。一个靠**规则与内在 prompt 驱动**，一个靠**环境反馈与确定性对齐驱动**。

1. Self-Refine for Reasoning
    - **如何理解**：这是通过 Prompt 工程或 Long-CoT SFT（监督微调）让模型具备“反思、纠错、迭代”的能力。模型在生成答案的过程中，会自己调用一个“批判者（Critic）”视角（通常是同一个模型的不同 prompt 触发），检查中间步骤是否有错。
2. RL for Reasoning
    - **如何理解**：不教模型具体的“反思套路”，而是通过**奖励机制（Reward）去“悬赏”正确的最终答案。模型为了拿到高分，在海量的试错中自发学会**了反思、比较、回溯等高阶推理行为。
    - DeepSeek-R1-Zero 证明了，纯 RL 可以在不进行任何人类 SFT 的情况下，让模型**自发涌现**出长文本 CoT 和自我修正（Self-Refine）能力。



**RL for Reasoning**

要把 RL 成功应用在复杂的长文本推理上，必须解决四个硬核的工程与数学问题：

+ Formulating Reasoning as an MDP (把推理过程拆解为状态、动作和转移动作)
+ Reward Design for Reasoning (PRM、ORM、rule-based、model-based...)
+ Large-Scale RL on Base Model（R1-Zero、Pure RL、RLVR）
+ RL for Reasoning with Cold Start （R1、Long-CoT SFT➔Reasoning RL）



![RLVR 的整体训练流程：用“程序自动判题”代替“人类偏好打分”，再用 PPO 等强化学习算法不断优化策略，因此特别适合数学、代码、SQL 等具有客观标准答案的任务。](../img/d60282945af7a8aa.jpeg)



> 要全面了解可用于通过 RL 从可验证奖励中学习的方法，请观看下面[Sasha Rush制作的精彩视频。](https://rush-nlp.com/)
>
> [Post training an LLM for reasoning with GRPO in TRL](https://huggingface.co/learn/cookbook/en/fine_tuning_llm_grpo_trl)
>

虽然 RL 能够帮助模型发展更具战略性的思维和自我提升能力，但它也面临着诸如奖励黑客攻击、不稳定性和高计算成本等挑战。



## 3）监督微调和强化学习（SFT + RL） 
这种混合方法将强化学习与监督微调 (SFT) 相结合，以实现比纯强化学习更稳定、更通用的改进。通常，模型首先使用 SFT 在高质量指令数据上进行训练，然后使用强化学习进一步优化特定行为。



DeepSeek 团队使用 DeepSeek-R1-Zero 生成了所谓的“冷启动”SFT 数据。使用这些冷启动 SFT 数据先通过指令微调训练模型，然后进行另一个强化学习 (RL) 阶段。强化学习阶段之后，又进行了一轮 SFT 数据训练（cot + norm data）。最后再进行一次 RL。总而言之，这与常规的 RLHF 非常相似，只是 SFT 数据包含（更多）CoT 示例。而且，除了基于人类偏好的奖励之外，强化学习还具有可验证的奖励。

![OpenAI A1 与 DeepSeek R1 模型的基准测试对比。注释图来自 DeepSeek-R1 技术报告 (https://arxiv.org/abs/2501.12948)。](../img/fcd678f7e73b562e.png)

DeepSeek-R1 论文清楚地证明了监督微调 (SFT) 加上强化学习 (RL) 的效果优于单独的 RL。

具体介绍参见《[Deepseek R1 笔记 🔥]( [已移除外部语雀链接])》

+ Cold-Start RL Phase
+ Rejection Sampling and Fine-tuning
+ Reasoning-Oriented RL
+ Second RL Stage for Human Alignment
+ Distillation for Smaller Models



## 4）**监督微调和模型蒸馏**
到目前为止，我们已经介绍了构建和改进推理模型的三种主要方法：

1. 推理时间缩放是一种无需训练或修改底层模型即可提高推理能力的技术。
2. 纯强化学习 (RL)，如 DeepSeek-R1-Zero，它表明推理可以作为一种学习行为出现，而无需监督微调。
3. 监督微调 (SFT) 加上 RL，从而产生了 DeepSeek-R1，即 DeepSeek 的旗舰推理模型。

那么，还剩下什么？<u>模型“蒸馏”</u>。

:::warning
该方法通过在高质量标记数据集 (SFT) 上进行指令微调来提升模型的推理能力。如果该高质量数据集是由更大规模的 LLM 生成的，则该方法也称为“知识蒸馏”，在 LLM 语境中简称为“蒸馏”。然而，需要注意的是，这与深度学习中的传统知识蒸馏略有不同，后者通常不仅使用输出（标签），还会使用更大规模教师模型的逻辑回归 (logits) 来训练一个较小的模型。

:::

有趣的是，DeepSeek 实验结果表明，对于较小的模型，蒸馏比纯强化学习更有效。这与以下观点相符：单靠强化学习可能不足以在这种规模的模型中诱导出强大的推理能力，而使用高质量推理数据进行随机场推理 (SFT) 则可能在处理小型模型时成为一种更有效的策略。



最近的一些论文发现，额外的 RL 可以进一步改善蒸馏模型

+ [[强化学习在小型 LLM中的推理](https://arxiv.org/abs/2503.16219)] 研究人员使用 1.5B 的 DeepSeek-R1-Distill-Qwen 模型，仅用 7,000 个示例和 42 美元的适度计算预算，就通过强化学习微调实现了显著的性能提升。令人印象深刻的是，这个小型模型 (OpenRS) 在 AIME24 数学基准测试中超越了 OpenAI 的 o1-preview。
+ [[https://arxiv.org/abs/2504.07086](https://arxiv.org/abs/2504.07086)] 然而，另一个团队警告称，这些改进可能并不总是具有统计学意义。这表明，尽管强化学习可以改进较小的蒸馏模型，但基准测试结果有时可能夸大了这些改进。



# 一些关于训练 Reasoning 模型的经验教训
## RL 可以进一步改善蒸馏模型
原始的 DeepSeek-R1 论文清楚地证明了监督微调 (SFT) 加上强化学习 (RL) 的效果优于单独的 RL。

鉴于这一观察结果，直观地看，额外的 RL 应该可以进一步改善蒸馏模型（因为蒸馏模型本质上代表使用由更大模型生成的推理示例通过 SFT 训练的模型。）

多个团队独立验证了这些观察结果：

+ [[强化学习在小型 LLM中的推理](https://arxiv.org/abs/2503.16219)] 研究人员使用 1.5B 的 DeepSeek-R1-Distill-Qwen 模型，仅用 7,000 个示例和 42 美元的适度计算预算，就通过强化学习微调实现了显著的性能提升。令人印象深刻的是，这个小型模型 (OpenRS) 在 AIME24 数学基准测试中超越了 OpenAI 的 o1-preview。
+ [[https://arxiv.org/abs/2504.07086](https://arxiv.org/abs/2504.07086)] 然而，另一个团队警告称，这些改进可能并不总是具有统计学意义。这表明，尽管强化学习可以改进较小的蒸馏模型，但基准测试结果有时可能夸大了这些改进。



## 超越特定领域的泛化
迄今为止，大多数研究工作都集中在数学或编码情境中的推理任务上。然而，[[Logic-RL](https://arxiv.org/abs/2502.14768)] 通过在逻辑谜题上训练模型，证明了其成功的泛化能力。而且，在逻辑谜题上训练的模型在数学推理任务中也取得了优异的表现。<mark>这证明了强化学习能够独立于特定领域知识诱导出普遍的推理行为。</mark>

> [Logic-RL](https://arxiv.org/abs/2502.14768) 这个项目基于[verl](https://github.com/volcengine/verl)<sup>[2]</sup>和[TinyZero](https://github.com/Jiayi-Pan/TinyZero)<sup>[3]</sup>，仅做了很少的改动
>



另一个有趣的见解[[Crossing the Reward Bridge](https://arxiv.org/abs/2503.23829)]是，推理能力可以自然地扩展到数学、代码和逻辑等结构化领域之外。作者 成功地将推理应用于医学、化学、心理学、经济学和教育等领域。这些领域的答案通常形式自由，且更难验证（不仅仅是简单的正确/错误）。他们引入了一种生成式软评分方法，无需繁琐的领域特定注释，有效地处理自由形式的答案。

![](../img/c4a22228bc2787d5.png)



## 推理仅仅归功于 RL 吗？
DeepSeek-R1（以及 R1-Zero）背后的根本主张是，RLVR 明确地诱导了推理能力。然而，最近的研究 [[Understanding R1-Zero-Like Training](https://arxiv.org/abs/2503.20783)] 表明，由于对大量思路链数据进行了预训练，基础模型中可能已经存在推理行为，包括“顿悟时刻”。

此外，[[重新思考预训练中的反射](https://arxiv.org/abs/2504.04022)] 发现，在不同领域和不同规模的模型中进行预训练时，自我反思和自我纠正行为会逐渐显现。这进一步增加了将推理能力仅归因于强化学习方法的复杂性。

或许结论是，强化学习确实能将简单的基础模型转化为推理模型。然而，这并非诱导或提升推理能力的唯一途径。正如 DeepSeek-R1 团队所展示的，数据蒸馏也能提升推理能力。由于本文中的蒸馏指的是对思路链数据进行指令微调，因此对包含思路链数据的数据进行预训练很可能也能诱导这些能力。（正如我在书中通过代码实践所解释的那样，预训练和指令微调毕竟基于相同的下一个标记预测任务和损失函数。）

![](../img/a76109456ff3e198.png)



## Over-Thinking 长度偏差问题
> + [LLM过度思考-如何进行高效推理](/LLM/LLM%E7%96%91%E9%9A%BE%E6%9D%82%E7%97%87/LLM%E8%BF%87%E5%BA%A6%E6%80%9D%E8%80%83%F0%9F%A4%94%E5%A6%82%E4%BD%95%E8%BF%9B%E8%A1%8C%E9%AB%98%E6%95%88%E6%8E%A8%E7%90%86)
> + [PENCIL: Long thoughts with short memory](/LLM/LLM%E7%96%91%E9%9A%BE%E6%9D%82%E7%97%87/LLM%E8%BF%87%E5%BA%A6%E6%80%9D%E8%80%83%F0%9F%A4%94%E5%A6%82%E4%BD%95%E8%BF%9B%E8%A1%8C%E9%AB%98%E6%95%88%E6%8E%A8%E7%90%86/PENCIL_%20Long%20thoughts%20with%20short%20memory)
>

**长思考不是最终目标**

推理模型经常随着 RL 训练产生更长的回复，但“更长”不等于“更会推理”。资料中反复出现一个容易忽略的现象：错误答案可能比正确答案更长，PPO 和 GRPO 也可能存在<u>长度偏差</u>。

[[Concise Reasoning via Reinforcement Learning](https://arxiv.org/abs/2504.05185)] 提供了一项分析，说明由于损失计算中的数学偏差，PPO 如何无意中偏向于较长的响应；GRPO 可能也会遇到同样的问题。

![](../img/e6f3aa2346ae663d.jpeg)

_注释图来自《通过强化学习进行简明推理》，https://arxiv.org/abs/2504.05185_

如果奖励只看最终正确率，模型可能通过不断展开、重复检查或堆叠格式来增加获得奖励的机会。结果是：

+ 训练 Token 和推理延迟上升；
+ 错误答案变得又长又自信；
+ 简单问题也触发过度思考（Over-Thinking）；
+ Benchmark 提升未必转化为真实产品收益。

因此，推理后训练不仅要优化正确率，还要处理计算效率。[[Understanding R1-Zero-Like Training](https://arxiv.org/abs/2503.20783)] 和 [[_**DAPO**_](https://arxiv.org/abs/2503.14476)] 特别指出了 GRPO 中的长度和难度偏差。修改后的变体“Dr. GRPO”通过移除长度和标准差的归一化简化了优势计算，从而提供了更清晰的训练信号；[[_**Kimi k1.5**_](https://arxiv.org/abs/2501.12599)] 在 GRPO 中，明确惩罚冗长的错误答案，同时奖励简洁、正确的答案；[[探索结果奖励的极限](https://arxiv.org/abs/2502.06781)] [[_**R1-Searcher**_](https://arxiv.org/abs/2503.05592)] 没有直接控制 GRPO 中的响应长度，但发现令牌级奖励是有益的，使得模型能够更好地专注于关键推理步骤；[[L1：通过强化学习控制推理模型的思考时间](https://arxiv.org/abs/2503.04697)] 在 GRPO 中引入了对超过特定长度的响应的明确惩罚，从而能够在推理过程中精确控制长度。解决方法大致总结如下：

+ 对冗长错误答案施加惩罚；
+ 奖励简洁且正确的答案；
+ 分阶段扩展上下文长度，而不是一开始就训练超长回复；
+ 使用 Token 级或过程级反馈聚焦关键步骤；
+ 在推理时设置思考预算，必要时提前停止或继续思考。

真正成熟的推理模型，不是所有问题都输出长 CoT，而是能判断什么时候值得“慢思考”。



![注释图来自 DAPO](../img/265c4657016d8ad6.png)

## 重新审视 RLVR 中的熵变
> [https://zhuanlan.zhihu.com/p/2060874877343625350](https://zhuanlan.zhihu.com/p/2060874877343625350)
>

在基于可验证奖励的强化学习（RLVR）范式下，大语言模型（LLM）的数学和代码推理能力得到了显著提升（例如近期的 DeepSeek-R1）。然而，RLVR 训练中普遍存在一个阻碍模型持续探索的核心问题：熵崩溃（Entropy Collapse），即策略的输出熵在训练初期或中期迅速下降，导致模型生成的推理轨迹趋于同质化，进而使得组内优势值（Advantage）丧失区分度，训练陷入停滞。

> ps：这也是为啥去掉 KL 约束后，部分任务的效果反而更好。强制新策略不要偏离参考策略太远。但对于长思维链推理等探索性任务而言，限制偏离往往意味着扼杀了突破既有模式的机会（即所谓的“隐形狗链”）。
>

为了应对这一问题，近期的研究提出了三类启发式干预手段：

+ 提高重要性采样比率的上限裁剪阈值（Clip-Higher）。
+ 对高生成概率的正样本进行降权（Positive-Reweighting）。
+ 赋予高熵 Token 更大的优势值（Entropy-Aware Advantage）。

尽管这些方法在一定程度上延缓了熵崩溃，但它们的作用机制仍是一个黑盒，其调节往往是粗粒度且缺乏严谨指导的。



# 参考
+ Netflix 资深研究科学家 Cameron R. Wolfe 发表了“[demystifying-reasoning-models](https://cameronrwolfe.substack.com/p/)”深度长文，深入解析推理模型的核心技术、行业影响与未来挑战，揭示AI如何通过“慢思考”开启智能新纪元。
+ [Understanding Reasoning LLMs by Sebastian Raschka](https://sebastianraschka.com/blog/2025/understanding-reasoning-llms.html)
+ [the-state-of-llm-reasoning-model-training by Sebastian Raschka](https://magazine.sebastianraschka.com/p/the-state-of-llm-reasoning-model-training) ✔
+ 《A Visual Guide to Reasoning LLMs: Exploring Test-Time Compute Techniques and DeepSeek-R1》[英文原版](https://newsletter.maartengrootendorst.com/p/a-visual-guide-to-reasoning-llms)、 [中文解读](https://mp.weixin.qq.com/s?__biz=MzAxMjc3MjkyMg==&mid=2648417908&idx=1&sn=b7318482b7195500c78a531a16162658&chksm=82bfab357e2957d14502ec9c02d25188902c9080bf0fc198d6d25323e76778bae0f1045e1a3f&mpshare=1&scene=24&srcid=0207XCgpJfHqmIuPKyI2uvnx&sharer_shareinfo=46019f6a5296311c8a4dfcb382ac6a82&sharer_shareinfo_first=46019f6a5296311c8a4dfcb382ac6a82#rd) ✔
+ 知乎@tomsheep 对《LLM Post-Training: A Deep Dive into Reasoning Large Language Models》论文的解读 [全景解读 LLM 后训练技术 - 知乎](https://zhuanlan.zhihu.com/p/30201040247) ✔


