# RL for Alignment
<mark>引导模型的输出符合人类的期望和偏好</mark>，主要有以下 3 种范式：

+ Reinforcement Learning with Human Feedback 使用人类标注的数据作为奖励信号
+ Reinforcement Learning with AI Feedback 利用人工智能生成的反馈来解决可扩展性问题
+ Direct Preference Optimization. DPO 作为一种更稳定和计算效率更高的替代方案，它将奖励最大化问题视为基于人类偏好数据单阶段策略训练问题，从而避免了奖励模型拟合的复杂性和 Bradley-Terry 模型的依赖性



## RLHF
![](../img/4b6d48aac1e23c96.png)

基于人类反馈的强化学习（Reinforcement Learning from Human Feedback，RLHF）利用人类的直接反馈来训练“奖励模型”，然后利用该模型通过强化学习来优化 LLM 的性能。

2022 年初OpenAI发布了经过 RLHF 训练的 _**InstructGPT**_**  (**[**译文**](https://arthurchiao.art/blog/instructgpt-paper-zh/)**) **模型，RLHF 增强的 InstructGPT 模型明显优于其前身 GPT-3，特别是在遵循指令、保证事实准确性和避免模型幻觉方面。此后，RLHF 便被用于 OpenAI、DeepMind、Google 和 Anthropic 的先进 LLM 的训练，开启了RLHF 在 NLP/LLM 的大规模应用。

**RLHF 通常包含三步：**

1. 收集人类对候选答案的偏好比较，形式包括成对偏好以及排名；
2. 训练奖励模型（Reward Model，RM）；
3. 使用 PPO 等策略优化算法更新语言模型，同时约束它不要偏离参考模型过远。

可以将优化目标抽象为：

$ \max_{\pi_\theta}
\mathbb{E}_{y\sim\pi_\theta(\cdot\mid x)}
[r_\phi(x,y)]
-
\beta D_{\mathrm{KL&#125;&#125;
(\pi_\theta\Vert\pi_{\mathrm{ref&#125;&#125;) $

其中：

+ $r_\phi(x,y)$：奖励模型对回复的评分；
+ $\pi_\theta$：正在训练的策略模型；
+ $\pi_{\mathrm{ref} }$：参考模型；
+ $D_{\mathrm{KL} }$：限制策略过度偏离参考模型；
+ $\beta$：控制奖励优化与行为稳定性的权重。



**a.1 人类反馈数据的收集**

标注人员需具备高教育背景和语言能力。比如Sparrow要求标注者为英国本土英语母语者，且至少拥有本科学历。InstructGPT通过评估标注者与研究人员之间的一致性来筛选标注者，确保反馈数据的可靠性。反馈数据的形式通常有2种：1种是基于评分的，标注者根据预设标准对输出打分，比如对无害性标准，违反规则扣分，遵守规则加分，也可使用已对齐的LLM比如GPT4进行自动化评分。第2种是基于排序的：标注者对多个输出进行排序，常用的是Elo评分系统，通过两两比较计算每个输出的相对得分，最终形成排序。



**a.2 奖励模型的训练**

![](../img/822564a55897f8a4.png)



**Reward Model 结构**

在进行RLHF时，需要一个奖励模型来评估语言大模型（actor model）回答的是好是坏，这个奖励模型通常比被评估的语言大模型小一些（deepspeed的示例中，语言大模型66B，奖励模型只有350M）。奖励模型的输入是prompt+answer的形式，让模型学会对prompt+answer进行打分。奖励模型最后一层隐藏层的输出维度为(B,L,D)，通过一个D✖️1的全连接层将维度变为(B, L)，在L这个维度上，第i个位置的数据表示：从第i个位置到最后一个位置输出所能获得的奖励分值的累加和（和DQN里边的Q值一个意义），这种形式的输出满足了critic model的输出要求。对应代码如下：

```python
#huggingface模型返回值是个list，第0位是模型最后输出的hideen state
hidden_states = transformer_outputs[0]
# v_head为Dx1的全连接网络对最后一维压缩
rewards = self.v_head(hidden_states).squeeze(-1)
```

对于一个奖励模型来说，目标是给一个句子进行打分，按理说每个句子对应一个分值就行了，但是目前对于长度为L的句子，奖励模型输出了L个值。DeepSpeed-Chat中使用L维度上的最后一个字符的得分作为本句话的奖励得分（当然也可以使用整个句子中每个字符的平均分作为整体的得分）。

![](../img/cf970d94369ce5e6.png)



**a.3 强化学习训练**

强化学习训练是一个策略梯度（Policy Gradient）优化的问题，训练策略模型在与外部环境交互的过程中学习到较好的更新策略。因为决策空间很大，通常采样算法会选取多条决策轨迹，通过计算这些决策轨迹的平均奖励来近似所有决策轨迹的期望奖励。传统的策略梯度方法（如REINFORCE）存在两个主要问题：1是样本效率低：它们是on-policy的，为了保证采样得到的策略轨迹能够近似策略模型做出的决策的期望，需要每次策略更新后用新策略重新采样数据，旧数据被丢弃；2是训练不稳定：策略的更新步长很难控制，步长太小学习缓慢，步长太大，一次糟糕的更新就可能摧毁策略性能，而且难以恢复。

PPO算法作为一种策略梯度算法，整体分为离线数据收集和利用PPO算法对模型梯度进行更新两个部分。两部分交替迭代进行，即收集一批新数据以后，立即利用这批数据进行训练；在利用这部分数据更新完模型参数以后，再利用新模型去收集新一批数据。即，先make experience，把replay buffer填满，然后再训练，直到replay buffer清空，再继续make experience，直到满足迭代停止条件。

```python
policy_model = load_model()

for k in range(20000):
    # 采样（生成答案）
    prompts = sample_prompt()
    data = respond(policy_model, prompts)
    
    # 反馈（计算奖励）
    rewards = reward_func(reward_model, data)
    
    # 学习（更新参数）
    for epoch in range(4):
        policy_model = train(policy_model, prompts, data, rewards)
```



**RLHF 的缺陷？**

RLHF 的价值在于可以直接优化序列级目标，避免了SFT的token级短视优化。但它需要维护策略模型、参考模型、奖励模型，PPO 通常还需要价值模型。采样、奖励计算、优势估计和策略更新彼此耦合，训练成本和不稳定性都较高。

更棘手的是，模型最终优化的是奖励模型（最大化累计奖励），而不是真实的人类意图/偏好。当奖励存在漏洞时，模型可能通过冗长、讨好、格式投机等方式提高分数，这就是奖励投机（Reward Hacking）。



## RLAIF：RLHF的有效替代方案
RLHF 获取人类偏好数据集的成本不低，因此基于 AI 反馈的为强化学习(RLAIF)诞生了。<mark>RLAIF不依赖于人体标记的偏好</mark>，而是采用<u>次高阶</u>语言模型来生成偏好标签，然后将其用于训练奖励模型，并作为 target 模型的指导进行 RL-based 微调。

:::info
RLAIF vs. RLHF 的区别？

主要是在**奖励建模阶段的数据收集**：RLHF 需要人工标注的偏好数据集，而RLAIF使用了现有的LLM对(x,y1,y2)进行评价。

:::



[**RLAIF: Scaling Reinforcement Learning from Human Feedback with AI Feedback**](https://link.zhihu.com/?target=https%3A//arxiv.org/pdf/2309.00267.pdf)这篇文章是谷歌提出的一种新的思路，收集偏好数据这一步骤，不仅可以从人类身上获取，也可以从已有的强大的语言模型获取，因为他们本身已经在一定程度上对齐了人类的偏好。通过从现有LLM进行数据采集，极大地降低了相关成本，并且本文通过一些技巧，使得其最终表现也不弱于从人类本身获取偏好数据进行训练的模型。

![](../img/b72647e5f1050688.png)

> 更多详情请参阅论文 [RLHF vs RL「AI」F，谷歌实证：大模型训练中人类反馈可被AI替代](https://mp.weixin.qq.com/s?__biz=MzA3MzI4MjgzMw==&mid=2650889640&idx=4&sn=e8f7c8568b72fa7f3a70a3eed7117fc0&chksm=84e499d6b39310c03c174936c6c8e819583bb4514863f94171280fd6dfd5471cd3ac0ceeecf1&scene=21#wechat_redirect)
>



## DPO：绕开奖励模型的直接偏好优化
直接偏好优化（Direct Preference Optimization，[5 DPO](/LLM/9.RL%E4%BC%98%E5%8C%96%E7%AE%97%E6%B3%95-%E5%9F%BA%E7%A1%80/5%20DPO)）不显式训练奖励模型，也不运行完整的在线强化学习循环。它直接使用偏好对儿数据，优化策略相对于参考模型的偏好间隔。

常见形式为：

$ \mathcal{L}_{\mathrm{DPO&#125;&#125;
=
-\log\sigma\left(
\beta\left[
\log\frac{\pi_\theta(y_w\mid x)}{\pi_{\mathrm{ref&#125;&#125;(y_w\mid x)}
-
\log\frac{\pi_\theta(y_l\mid x)}{\pi_{\mathrm{ref&#125;&#125;(y_l\mid x)}
\right]
\right) $

其中：

+ $y_w$：chosen 回复；
+ $y_l$：rejected 回复；
+ $\sigma$：Sigmoid 函数；
+ $\beta$：偏好强度与参考约束的缩放系数。



DPO 本质上是一种隐式奖励建模方法，通过策略比率 $\frac{\pi_{\theta} }{\pi_{\theta_{ref} } }$间接表示奖励，避免了显式奖励模型的不稳定性。

DPO的训练稳定，超参数少，易于调优；无需采样解码，训练效率高；仅需策略模型和参考模型，资源占用低。但 DPO 依赖高质量的偏好数据，数据选择依然决定上限。



近年来，很多新方法也基于类似思想，进一步优化了 DPO 对比对齐的稳定性和效率：

+ KTO：Kahneman-Tversky优化 + KTO/IPO (DPO变种)。**不基于偏好数据集**，只需要知道[x，y，is_acceptable]就可以实现媲美DPO的对齐效果，而且能比较好的处理样本不平衡性。
+ ORPO：融合 SFT 和对齐 + ORPO (DPO变种) 之前的研究主要还是按顺序执行SFT和对齐，但事实证明这种方法很费力，并会导致灾难性遗忘。ORPO 将这两个过程整合成单一步骤
+ SimPO：简单偏好优化 + SimPO (DPO变种) ，在不影响 LLM效果的情况下消除对参考模型的需求，并实现对响应长度的控制，避免 LLM 的输出变得过于冗长。



## 第三阶段：推理优化 RLVR


# RL for Reasoning


# RL 杂谈
这篇（[RL 杂谈 - ybq - 知乎](https://zhuanlan.zhihu.com/p/1966609550032475890)）的作者认为，LLM 的 RL 训练不是“多加几个 trick 就能稳定”的问题。优先级应当是：保证训推一致、清洗高质量数据、提高 reward 判断准确率、分析 rollout 分布；只有明确知道某个技巧会带来什么分布变化时，才值得加入。

<u>核心立场包括：</u>

+ **SFT 与 RL 的 loss 形式相近，SFT是RL的特例**
    - SFT 的单 token loss 是 `-log π(a_t)`。
    - REINFORCE 的 loss 是 `-A_t log π(a_t)`。
    - 从梯度形式看，SFT 可以近似理解为只训练正例、advantage 固定为 1 的特殊 RL情况。
    - 但作者后来补充：RL 中的 advantage 实际是随策略变化的 `A_t(π)`，通常只能通过采样估计，存在噪声；SFT 的 advantage 则是确定的常数，因此二者训练稳定性不能简单等同。
+ **分析RL不稳定的原因，包括infra难度高、数据清洗不足、负样本的“毒性”**
    1. **工程复杂度更高**：训推不一致、logprob 计算错误、temperature/top-p/top-k 处理、reward shaping、rollout 异常等，都可能造成训练崩溃。
    2. **RL 数据更脏**：SFT 数据通常经过规则、模型甚至人工筛选；RL 往往依赖 reward model 判断对错，而复杂题目中 reward 判断很容易误判。
    3. **正负样本都有风险**：
        * 正样本可能让模型进一步过拟合已有高概率模式。
        * 负样本会把概率从某个 token 分配给其他 token，但这种“被迫降低概率”究竟会让模型学到什么，并不总是清楚。
    4. **RL 样本具有累积风险**：如果探索没有发现有价值的信息，每次更新都可能让模型离稳定状态更远。
+ **常见 RL 技巧**
    - entropy loss，防止 entropy collapse；
    - PPO/CISPO 一类的 clipping；
    - Token Mask，对高熵或低熵 token 特殊处理；
    - reward shaping，例如控制 0/1 reward 比例、使用 pass@K、测试用例通过率、长度惩罚；
    - 训推一致性修复。

作者对这些技巧持谨慎态度：很多技巧只是让训练曲线更好看，却不一定解决根因，甚至会掩盖真正的问题。

<mark>建议优先分析数据分布而非依赖技巧，强调洗数据和优质reward model的重要性。</mark>

+ **分析数据分布比加技巧更重要**
    - 熵增可能意味着高概率 token 经常被当作负例，或低概率 token 经常被当作正例。
    - 熵减过快可能意味着 rollout 缺乏多样性，此时调整采样温度或 prompt 可能比增加 entropy loss 更合理。
    - 任何训练技巧都会改变 token 的分布，因此使用前应明确：它会促进哪些 token、抑制哪些 token。
+ **最可靠的“技巧”：洗数据和训练更强的 reward model**
    - 难题和错题需要区分：
        * 难题：模型多数答错，偶尔答对；
        * 错题：模型多数答案其实合理，却因 ground truth 或判分器问题被判错。
    - 许多错误样本并不明显，可能只是答案格式、等价表达或复数解等问题。
    - 简单 rule-based reward 往往不够，应使用更强的生成式 reward model，能够理解题意、答案等价变换和输出格式。



---

# RL 最佳实践/常见面试
> [RL 最佳实践：SFT 之后那一步怎么走](https://mp.weixin.qq.com/s/2KcIyrRcGnxvju1Ir2bEKQ)
>

做过一轮 RL 的都知道一件事：**这一步的坑比 SFT 多一个数量级**。SFT 翻车八成是 loss mask 和 chat template，改对了就能复活；RL 翻车可能是 reward hacking、可能是 entropy collapse、可能是 KL 爆炸，每一种都要换一套排查工具。这篇就是给这套工具的。

## 一、什么时候该上 RL
这一章接着往下回答一个更实战的问题：**你手里这个任务，到了什么节点该启动 RL、走哪条路、做到多深才算够**。不涉及任何算法数学，只讲场景和判据。

![图 1：从 SFT 过渡到 RL 的节点判断流程](../img/2002212afe53b5a0.png)

_图 1：先看 SFT baseline 是不是真跑完了；再对着三个信号自查（SFT 天花板、任务有没有"挑"的成分、能不能搭判分器）任一命中就启动；然后按你做的是垂类 B 端、通用对话还是推理分到不同路线，每条路线上该走哪个算法、该不该躲 GRPO 都标在图里，具体资源投多少结合本章后面的档位判断。_



### 按场景分：三类任务怎么选路
#### 场景 1：垂类专家（法律 / 医疗 / 金融 / B 端客服）
做这类场景最典型的过渡场面是这样的：SFT 在专业语料上 val loss 已经降到 0.4 以下、MMLU/C-Eval 也没掉，但领域专家拿来一批题盲评，只给到 70 分。专家给的反馈听起来都差不多——"**专业术语都用对了，但判断力像刚入行的实习生**"——术语对了不等于会判断，这件事 SFT 补不上来。

这时候该走的路就一条：**DPO 起步档**。领域专家一小时能标 30~50 对偏好（A 答得比 B 好 / 比 B 坏，这种标法），2 周能拉出 5k~2w 条高质量 pair，训一轮 DPO 盲评通常能从 70 上到 80+。**千万别反方向硬上 GRPO 或 RLHF**——这类场景没有规则判分器（一个法律结论对错很难用代码判），硬训 RM 会直接撞上 RM 四大坑（长度/谄媚/首词/因果缺失，见第四章坑 1~4）。

#### 场景 2：通用对话助手（开放式，没明确判分）
通用对话的过渡时机，盘面上的样子是：SFT 后盲评通过率停在 40~50%，剩下那一半问题模型回得**不出错但也不讨人喜欢**——要么"正确但无聊"、要么过于保守把正常问题也拒了。

这时候走 **DPO 或 KTO**，看你手上有什么数据——成对偏好（A 优于 B）用 DPO，只能给单条打 good/bad 的用 KTO。**最危险的选择是硬上 GRPO**——开放式对话没判分器，硬用 LLM-as-Judge 当 reward，模型会被训成"写得长 + 讨好开头 + 三段排比"的套话机器，训练曲线好看、上线口碑翻车（坑 1/2/3 三连踩）。节奏上别追求"一次训到位"：**先拉通一轮半周版**——5w 条 pair、β=0.05、1 epoch，2~3 天出第一个可评估 checkpoint。涨了再加数据再来一轮，没涨别堆数据硬试，大概率是偏好数据本身有问题（标注冲突、或 chosen 比 rejected 平均长 40%，典型的 likelihood displacement 前兆，见第四章坑 10~11）。

#### 场景 3：推理模型（数学 / 代码 / 逻辑，有判分器）
推理模型的过渡信号最硬也最容易被误读——SFT 之后 pass@1 涨了几个点，但 **pass@8 没涨甚至微跌**。这个组合几乎是铁证：模型只是把"示范解法的那一条路"概率推高了，没真学会多条路。这不是 SFT 能补的，RL 就是为此存在的。

走哪条路这两年已经收敛得很清楚——**能用代码或规则直接判对错的任务，都不再训 RM、直接走 RLVR**（数学答对、代码编译过、SQL 执行结果对、格式合规），这是过去两年最大的一次范式切换。具体算法看稳定性：稠密模型默认 **GRPO + DAPO 三件套**，token 级不稳（reward 中途崩、entropy 塌）就是靠 DAPO 那三件套在补；真撞上 MoE 或 8k+ 长序列、token 级怎么补都不稳，才切 GSPO 到序列级。顺序是硬的——**DPO 先试水 → GRPO+DAPO 站住 → 实在不稳再 GSPO**，别跳步。节奏上 7B 模型 2 周能出结果、32B 级 4~6 周，**开训前务必跑一遍判分器的准确率测试**，低于 0.95 一律别开（见原理章 RLVR 段的 3% 误判事故）。



## 二、RL 原理：三件套和两条路
实战手册不讲理论，但有四个概念后面二十坑和三档配方会反复用到——三件套、KL、k3、RM/RLVR。压到最短，看完直接翻下一章。

### RLHF 三件套：Actor / Reference / Reward（+ Value 第四件）
**Actor**（π_θ）在学、**Reference**（π_ref，冻结的 SFT 起点）在拉绳、**Reward**（RM 或判分器）在打分，Loss 大致 `<font style="color:rgb(30, 107, 184);background-color:rgba(27, 31, 35, 0.05);">r - β·KL(π_θ‖π_ref)</font>`。PPO/VAPO 加第四件 **Value** 估 advantage，GRPO 和 DPO 把 Value 砍掉靠组内比较或 pair 偏好顶。算法差异几乎全集中在 **advantage 怎么估**——PPO 用 Value+GAE、GRPO 用组内 z-score、DPO 用 pair-wise 对数比率，记住这点族谱章就只剩细节。

### KL 约束：k3 是一线默认
RL 放开让模型自己探索，它会往 reward 高但语义塌掉的方向狂奔。KL 就是拴住它的绳，`<font style="color:rgb(30, 107, 184);background-color:rgba(27, 31, 35, 0.05);">r - β·KL(π_θ‖π_ref)</font>` 里那一项。**工程上 loss 和监控都用 k3 估计器**（TRL / veRL 默认），别碰 k1——k1 方差大可能为负，小 batch 下经常把新手吓到。经验区间 `<font style="color:rgb(30, 107, 184);background-color:rgba(27, 31, 35, 0.05);">[0.01, 0.3]</font>`：跌破 0.01 模型在抄 SFT 没动，涨破 0.3 策略已脱缰、下游评测一两轮内必掉。**KL 只在 response token 上算、prompt token 要 mask 掉**（和 SFT 那篇讲的 loss mask 是同一类坑），算错曲线会大一个数量级。

### RM 还是 RLVR：任务能判分就别训 RM
| **维度** | **Reward Model（可训练 RM）** | **RLVR（规则判分器）** |
| :--- | :--- | :--- |
| 奖励来源 | 人工偏好标注 → 训 RM | 规则 / 单元测试 / 执行结果 |
| 适合任务 | 开放式对话、价值观、创作 | 数学、代码、SQL、推理 |
| 工程成本 | 高 | 低 |
| 典型失效 | 长度 / 谄媚 / reward hacking | 判分器覆盖漏 / 边界判错 |
| 代表工作 | InstructGPT / Claude | DeepSeek-R1 / Qwen3 / Kimi K2 |


一线规则就一句：**任务能写判分器就别训 RM**。**但判分器本身也要测**——踩过一次坑：数学判分器对带分数答案判错了 3%，RL 训完模型绕开分数输出小数，reward 曲线漂亮到不行，下游评测反而掉。判分器准确率 **&lt; 0.95 一律不上线**（后面选型和配方章还会引这条）。**RL 的天花板是 reward 规则的天花板**——规则有多准，模型最终就有多好；后面二十坑本质都在回答两件事：**advantage 估得准不准、KL 拴得住拴不住**。



## 三、RL 算法族谱：一张图看完主流六个
从 2017 PPO 到 2025 GSPO，偏好对齐主干共六个主流算法 + 一条 DPO 支线，2025 下半年甚至半年换一个新算法（DAPO 3 月、VAPO 4 月、GSPO 7 月）。一线不用追每篇新论文——**搞清楚每个新算法解决了前一个什么坑**，比追 SOTA 有用得多。

### 主干演进：PPO → DPO → GRPO → DAPO → VAPO → GSPO
![图 2：RL 主干算法演进（2017~2026.04）](../img/3620874afcff5f8a.png)

_图 2：PPO 起点也最贵；DPO 走捷径（去 RM/Value）；GRPO 去 Value 改组内 z-score；DAPO 三件套修 GRPO token 级不稳；VAPO 把 Value 加回抠细节；GSPO 换到 sequence 级治 MoE 和长序列。2025.08 到 2026.04 这 9 个月没再出新主干算法，大厂的动作都在规模化、更大 MoE、Agent 多轮这三个方向上。_

**PPO（2017 / InstructGPT 2022）**：RLHF 起点，4 模型 + clip + GAE，上限最高也最贵，工程成本是 DPO 的 10 倍以上。留下的坑（reward hacking / KL 爆炸 / actor-critic 不同步）是后面每一个新算法都在修的主线剧情。

**DPO（arXiv:2305.18290）**：不走 RL 的捷径，偏好对 + β 系数直接解 loss——不要 RM、不要 Value、不要 rollout，成本 PPO 的 **1/10 ~ 1/20**。代价：**没 online 信号、上限低于 PPO**，对偏好数据质量极度敏感（likelihood displacement 就是在这冒出来的）。

**GRPO（DeepSeek-Math / R1 同款）**：PPO 去 Value 简化版，同 prompt 采 G 条答案、组内 z-score 当 advantage，显存**省三到五成**。2025 年后推理/代码/数学类几乎全部转到这条线。留下的坑：组内同奖励 advantage=0、reward 中途崩塌、entropy collapse。

**DAPO（arXiv:2503.14476，字节开源）**：GRPO 稳定性补丁三件套——**Clip-Higher**（解 entropy collapse）、**Dynamic Sampling**（解 advantage=0）、**Token-Level Loss**（解长回答被稀释），再加 Overlong Reward Shaping 的长度软惩罚。字节实测 Qwen2.5-32B 上超 R1-Zero 10+ 点，是 2025 年开源 RL 新基线。

**VAPO（arXiv:2504.05118，字节 Seed）**：DAPO 基础上**把 Value 加回来**（length-aware GAE + positive-example augmentation），Value 只管 variance reduction。AIME24 从 Qwen2.5-32B 做到 60.4（DAPO 50.0），工程细节最密。蒸馏演进那篇讲的 R1 多阶段 pipeline，VAPO 相当于每环再精调一遍。

**GSPO（arXiv:2507.18071，Qwen3 官方）**：换赛道——**把重要性采样从 token 级改成 sequence 级**。GRPO 家族按 token 算 IS ratio，MoE 模型因专家路由波动训练剧烈不稳；GSPO 整条 response 算一次 IS ratio，直接解决 Qwen3 MoE 版本收不了敛的问题。**关键启示**：DAPO/VAPO 是 token 级补 trick，GSPO 是直接换到 sequence 级——MoE 或长序列扛不住 token 级 trick 时切 GSPO。

一句话串起来：**<mark>PPO 求上限 → DPO 求便宜 → GRPO 两边兼顾 → DAPO 补 GRPO 的 token 级不稳 → VAPO 重新抠 Value → GSPO 换到 sequence 级</mark>**<mark>。</mark>

<mark></mark>

### 2025.08 到 2026.04：大厂的几个新动作
GSPO 到现在已经 9 个月，期间大厂新放出的 RL 相关工作都绕开了"再起一个新算法名"，动作集中在三个方向上，几乎都有 GitHub 仓可以翻代码。

**规模化和工程扩展**。DeepSeek-V3.2（arXiv:2512.02556，2025.12，权重和推理代码开源在 github.com/deepseek-ai/DeepSeek-V3.2）技术报告里明确写重心是 "Scalable RL Framework + 扩大 post-training 算力"，算法主干仍在 GRPO 这条线上；DeepSeek-V3.2-Speciale 在 IMO 2025 和 IOI 2025 拿到金牌级水平。字节 Seed 的 veRL 仓库（github.com/volcengine/verl）几乎每月一版，补的是 DAPO / VAPO 的大规模工程细节——rollout engine、KV cache、多机 MoE 通信。

**把 GSPO / DAPO 组合推到更大 MoE 和更长序列**。Qwen3 官方仓（github.com/QwenLM/Qwen3）从 2025 下半年到 2026 初把 GSPO 用到几百 B 参数的 MoE 规模上，算法没变，调的是参数档位和数据配比，开放的是训练配方。

**从单轮 RL 扩到 Agent / 多轮 RL**。Kimi K2 系列（arXiv:2507.21848，github.com/MoonshotAI/Kimi-K2）延续到 2026 年的 K2.5，把"在线 rollout + 规则奖励 + 不训 RM"的组合扩到多轮工具调用和 agentic 场景；字节 Seed 也陆续放出一系列 Agent RL 技术报告——奖励稀疏、轨迹展开、多步 advantage 估计这三件事在这条线上一起压下来，现有算法会先崩一轮、再出新东西，但到 2026.04 还没看到公认的定名。

### DPO 家族支线（IPO / KTO / SimPO / ORPO）
DPO 一被广泛用就暴露数据形态 / 过拟合 / reference 依赖三类子问题，各有修法：

| **变体** | **核心改动** | **适合场景** |
| :--- | :--- | :--- |
| **IPO**<br/>（arXiv:2310.12036） | log-sigmoid → 平方损失，限制过拟合 | 偏好数据量小、chosen/rejected 差距不大 |
| **KTO**<br/>（arXiv:2402.01306） | pair 数据 → point 数据（单条 good/bad） | 只能打单点标签 |
| **SimPO**<br/>（arXiv:2405.14734） | 去掉 reference model | 资源极紧，没法跑两个模型 |
| **ORPO**<br/>（arXiv:2403.07691） | SFT loss + preference loss 一步合并 | 想跳过独立 SFT 阶段 |


一线选法：**数据少 → KTO、资源极紧 → SimPO、想一步到位 → ORPO**，其他默认原版 DPO。IPO 2025 年之后用得少——过拟合问题被 DAPO/GRPO 的 online 机制绕过去了。

### 一句话记住
**2026 年大部分团队最后都会停在 <mark>GRPO + DAPO 三件套</mark>**（上限追 VAPO，MoE/长序列走 GSPO，成本卡死退 DPO）；支线看数据形态。别迷信新算法——**DAPO 的 Clip-Higher / Dynamic Sampling 套到任何主干上都有效**，trick 比名字重要。



## 四、RL 实践遇到的坑与解法
下面按失效部位分组：reward 模型自己的病、GRPO 特有的坑、DPO 数据层的坑、PPO 经典工程事故、还有一组不报错但能把结果吃掉的工程稳定性问题。每条给**症状 / 根因 / 修法**三段式，症状都是监控盘面上能直接看到的现象，不是事后复盘。

### Reward Model：四个静默杀手
这组坑的共同点是——**reward 曲线看着在涨，模型其实在学规律而不是学能力**。RM 越精、这类坑越隐蔽，一线排查顺序永远是先怀疑 RM、再怀疑算法。

**1. 长度偏置（Length Bias）**

_症状_：train reward 一路上涨、response 平均 length 从 200 token 涨到 800+、下游评测不变甚至下降。 _根因_：RM 训练数据里"好答案通常更长"这条分布规律被学进去了——PairRM 原始论文（Jiang 2023）和 2024 年多个复现都验证过，长度相关系数可以到 0.5 以上。 _修法_：三件套——训 RM 时加长度归一化（同长度组内比较）、RL 阶段加 length penalty（DAPO 的 overlong reward shaping 是现成方案）、监控 response length 中位数，超过 SFT 阶段 1.5 倍直接告警。

**2. 首词/前缀偏置（Prefix Bias）**

_症状_：模型学会用"当然可以！"、"好的，让我……"、"这是一个很好的问题" 这类套话开头，整体 reward 涨、内容变化不大。 _根因_：RM 在 prompt+response 的前几十个 token 就能判定分数——首词承担了过多权重。2024 年 Anthropic 的 reward hacking 研究里把这归为"shortcut learning"。 _修法_：RM 数据里故意混进首词相同但内容不同的对比对（hard negatives），让 RM 学不到"首词即判分"；RL 阶段对首词做 token-level 长度惩罚；监控训练过程中最高频首词的概率，超过 15% 就停。

**3. 谄媚偏置（Sycophancy）**

_症状_：模型开始迎合用户——用户说"我觉得 A 对"，模型就说 A 对；用户问事实性问题带倾向，模型往倾向方向答。 _根因_：人工标注偏好时，和用户立场一致的回答天然得高分，这条偏置被 RM 学到。Anthropic 2023 的 arXiv:2310.13548 把这个现象量化了，几乎所有主流 RM 都有。 _修法_：标注指南里明确写"正确性优先于迎合"；RM 训练数据里加反谄媚对比对（用户错了，模型坚持正确观点）；评测集里加 adversarial sycophancy 测试。

**4. Reward Hacking：因果链缺失**

_症状_：reward 曲线漂亮，但**任意一个无关 token 的增加/删除都能显著改变 RM 打分**——模型其实在刷的是一个和真实质量脱钩的 proxy。 _根因_：RM 没学到"因果奖励"，只学到了相关性。arXiv:2501.09620 给出了 Proxy Compression Hypothesis 的系统分析：RM 的打分函数和人类真实偏好函数之间有一个不可消除的 gap，RL 阶段就是在 exploit 这个 gap。 _修法_：训因果 RM（CARMs，论文里的方法）；RL 阶段定期做"RM 稳健性测试"——同一条 response 做微小扰动，打分方差超过 0.1 就说明 RM 不可信；混合 RLVR 信号兜底（能用规则判的部分别让 RM 判）。

### GRPO：五个踩得最多的坑
GRPO 是 2026 年的主流，坑也最密。这组坑的共同特征——**advantage 估出问题时，loss 本身看起来一切正常**。

**5. 组内同奖励导致 advantage=0**

_症状_：rollout 日志里大量组的 G 条答案 reward 完全相同，组内 z-score 全 0，梯度几乎为 0，loss 曲线光滑但模型没动。 _根因_：sparse reward（要么全对、要么全错）下，同 prompt 采 8~16 条答案很容易全组一样。数学题里 prompt 太难或太简单都会触发。 _修法_：DAPO 的 **Dynamic Sampling** 直接过滤这类 prompt（训练集里剔除全对/全错的）；增大 rollout 温度（从 0.7 到 1.0）拉开组内差异；难度分档调度，别让一个 batch 全是难题或全是易题。

**6. Reward 训到一半突然崩塌**

_症状_：train reward 训到某个 step 突然从 0.6 跳水到 0.1，再也拉不回来。 _根因_：策略往某条 reward 高但语义塌掉的路径滑下去（通常是重复某个高分短语），一旦过某个 entropy 阈值就不可逆。GRPO 原作就提到过这个现象，DeepSeek 靠海量数据稀释掉了。 _修法_：KL 约束系数从 1e-3 提到 5e-3 直到 1e-2 阶梯式加；rollout 温度别压太低（≥0.7）；每 500 step 存一份 checkpoint，崩了回滚；监控 entropy，跌破 0.5 立刻加 KL。

**7. Entropy Collapse：多样性塌掉**

_症状_：entropy 从 1.2 一路跌到 0.3 以下，模型对任意 prompt 都只输出一两种固定模式。 _根因_：positive advantage token 的梯度一直把概率质量往几个高分 token 上压，naive GRPO 的 clip 上界太紧不给 exploration 机会。 _修法_：DAPO 的 **Clip-Higher**（把 PPO clip 的上界从 0.2 放大到 0.28）是标准解法；加 entropy bonus（系数 1e-3~1e-2）；rollout 里保留 temperature 采样、别改贪心解码。

**8. 小模型 length 暴增**

_症状_：1B~7B 小模型 GRPO 训练中 response length 非正常暴增，从 500 token 一路涨到 8192 撞上下文窗。 _根因_：R1-Zero 复现里很多人遇到过——小模型为了在有限能力下凑出"长 = 像推理"的 reward 信号，开始输出"让我再想想、这一步我需要验证一下、等等我再检查一遍"这类占位短语。 _修法_：length penalty 必上（DAPO 的 overlong reward shaping）；训练前先做一个 length 分布的 reference，超过 P95 × 1.5 的样本 reward 减半；实在不行就换更大基座——小模型 GRPO 本来就吃力。

**9. KL 估计器用错**

_症状_：监控盘上 KL 曲线突然跳到负值或震荡剧烈，不知道该信还是不该信。 _根因_：k1 估计器（`<font style="color:rgb(30, 107, 184);background-color:rgba(27, 31, 35, 0.05);">log π_θ − log π_ref</font>`）无偏但方差大，小 batch 下经常出现负值；k2 有偏；没切到 k3 就容易看错。 _修法_：loss 里 **一律用 k3**（见原理章 KL 段）；监控盘可以多画几条对比一下；出现 KL &lt; 0 时别惊慌，先看 batch size 够不够大。

### DPO：四个数据脏出来的幻觉
DPO 的好处是便宜、坏处是**所有的坑都来自数据**——算法本身没问题，偏好对里混一条脏的就能带崩整个 batch。

**10. Likelihood Displacement：想要的答案反而概率下降**

_症状_：训完发现 chosen 答案的 log-likelihood **下降了**，模型对"你想要的输出"更不喜欢了，但评测反而不一定难看。 _根因_：DPO 的损失函数只管 chosen 和 rejected 的**相对**差距——如果同时把两边概率都压低、只要差距拉大就 loss 降。arXiv:2404.04626（Razin 等 2024）系统分析过这个现象。 _修法_：监控训练中 chosen log-prob 的绝对值，跌破初始值 0.7 倍告警；加 SFT regularization（α=0.1~0.5）把 SFT loss 混进来；或直接换 ORPO（SFT + DPO 一步走）。

**11. 偏好数据脏：两人标反、标注冲突**

_症状_：DPO 训完评测分数倒退、样本里出现自相矛盾的风格。 _根因_：标注规范不严时，同一条 prompt 两个标注员给出相反偏好；或者 rejected 答案里有一部分实际质量比 chosen 高（标注员疲劳）。 _修法_：**一致性校验必做**——每条 pair 至少两人标，一致率低于 0.85 的子集丢弃；用 LLM-as-Judge 做二次过滤（Claude/GPT-4 过一遍标注，不同意的踢出去）；监控训练前先跑 50 条 pair 做 sanity check。

**12. 过拟合偏好集：IPO 动机**

_症状_：DPO 训练 loss 降到很低、train acc 100%，但泛化崩塌——在偏好训练集外的样本上表现比 SFT 还差。 _根因_：Bradley-Terry 模型对小数据 + 强偏好差距（chosen 和 rejected 差距大）会剧烈过拟合；原版 DPO 对此没有约束。 _修法_：换 IPO（arXiv:2310.12036）的平方损失代替 log-sigmoid；β 系数从 0.1 降到 0.01 试试；epoch 严格控在 1~2 之间、别训到 loss 贴底。

**13. 没有 online 信号上限低**

_症状_：DPO 训完效果确实比 SFT 好、但和 GRPO/PPO 比上限差 5~10 个点。 _根因_：DPO 是纯离线算法，模型在训练时接触不到自己 rollout 的分布——只能在标注者给定的 pair 之间插值，学不到"自己会错但 RM 能纠正"的细节。 _修法_：Iterative DPO（训完一轮用当前模型采样新 pair 再训）；上 online DPO 变体（比如 2024 年 Google 的 Online DPO）；或者直接升级到 GRPO——从 DPO 迁到 GRPO 本来就是一线团队成熟后的自然路径。



### PPO：四个经典工程事故
PPO 的坑 2022 年就被 InstructGPT 论文列过、2025 年还在重演。共同特征——**看上去是数值问题，根因都在分布不一致**。

**14. KL 爆炸**

_症状_：KL(π_θ || π_ref) 从 0.1 一路飙到 10+，reward 还在涨，下游评测大幅下跌。 _根因_：KL 系数 β 太小或没有自适应调节，策略早已脱缰、只是 reward 还没暴露问题。 _修法_：β 用自适应版本（目标 KL=0.05，实际 KL 偏高就乘 2、偏低就除 2）；KL > 0.3 强制停训、回滚；监控盘必加 KL 曲线。

**15. Actor-Critic 不同步让 reward 曲线掉头**

_症状_：reward 曲线训到 10k step 左右开始下降、actor loss 和 value loss 一升一降。 _根因_：Value 模型收敛慢于 Actor，advantage 估出现系统偏差。PPO 的脆弱点之一。 _修法_：Critic 预热（前 500 step 只更新 Value 不更新 Actor）；Value 用更小学习率（Actor 的 0.5~1 倍）；GAE λ 从 0.95 降到 0.9；实在不行上 VAPO 的 positive-example augmentation。

**16. Value 模型训不稳**

_症状_：Value loss 震荡、偶尔跳到几百、然后再慢慢回来。 _根因_：reward scale 漂移（RM 打分范围训练中逐渐变化）、或者 rollout 有少量极端长 response 导致 return 计算炸。 _修法_：reward normalization（running mean/std 归一化）；value clip（±10 绝对值上限）；检查 max response length、超限 response 按 max 截断处理 return。

**17. Rollout 样本分布偏移**

_症状_：重要性采样 ratio `<font style="color:rgb(30, 107, 184);background-color:rgba(27, 31, 35, 0.05);">π_θ / π_old</font>` 经常超过 clip 边界 [0.8, 1.2]，有效样本利用率跌破 50%。 _根因_：on-policy 假设被破坏——rollout buffer 里的样本和当前策略差得太远，或者 rollout 温度和 inference 温度不一致。 _修法_：每次优化跑够 rollout 的样本轮数（PPO 论文里 epoch=4），别贪；rollout 温度和 inference 温度设一致（都 0.7 或都 1.0）；监控 clip rate，超过 30% 就减小每次 update 的 epoch 数。

### 工程稳定性：三个不报错的杀手
不报错、不崩盘、训练曲线全绿，但出来的模型就是废的——这组坑最容易被忽视。

**18. 冷启动崩：没 SFT 直接 RL**

_症状_：直接拿 base 模型做 RL，前 1000 step 模型输出全是乱码或重复，reward 一直在 0 附近震荡。 _根因_：RL 需要模型已经能产出"合理"分布的样本才能优化——base 模型还在预训练分布里、没学过 instruction following，rollout 出来的东西 RM 都打不出合理分数。 _修法_：**SFT 永远要做**——哪怕只用几千条冷启动数据也比跳过强（DeepSeek-R1 的 Stage 1 就是这个作用，蒸馏演进那篇有专门章节展开）；R1-Zero 这种直接 base + RL 的路线是论文 flex，不是工业落地推荐。

**19. 训练-推理分布不一致**

_症状_：训练时 reward 涨得漂亮，上线后模型表现比训练时差一截。 _根因_：训练时用 BF16 rollout、推理时 INT8 量化；训练时 temperature=0.7、推理时 temperature=1.0；训练用 TRL 的 generate、推理用 vLLM——任何一处不一致都会让训练阶段优化的分布和实际部署分布错位。蒸馏那篇讲 on-policy 蒸馏时其实是同一个问题——训练分布和采样分布一旦脱钩，学的全是错的。 _修法_：**推训一致性清单**——精度、温度、top-p、top-k、chat template、stop tokens 逐项核对；rollout 阶段用推理框架（vLLM）而不是训练框架自带的 generate 提速又一致；上线前跑一次"训练超参 = 推理超参"的 A/B 验证。

**20. 显存规划错：OOM 或过度浪费**

_症状_：训练中 OOM 或者长期只用了 40% 显存——要么崩、要么烧钱。 _根因_：不同算法显存占用差异极大——PPO 要 4 份模型权重（Actor/Reference/RM/Value）+ KV cache；GRPO 去掉 Value 省一份但 rollout 并发提升又吃显存；DPO 只要 2 份但 sequence 长。 _修法_：显存预估公式——PPO ≈ 4×SFT、GRPO ≈ 2.5~3×SFT、DPO ≈ 2×SFT（都是粗略值，按 7B 模型推）；用 ZeRO-3 offload + gradient checkpointing；Actor 和 Reference 共用冻结层（PEFT 场景显存可再省一半）；跑训练前先 dry-run 一个 step 看峰值显存。

### 一句话记住
<mark>reward 曲线漂亮不一定是好事，</mark>**<mark>真相在四把尺子上</mark>**<mark>——KL、熵、length、下游评测，合着看才不会被骗。</mark>这些坑九成可以归结成两句话：**advantage 估得不准（1~13、17）或者分布脱了参考（14~16、18~20）**，排查时先分清楚自己踩的是哪一类。



## 五、什么时候先收手：RL 训练停不下来是病
SFT 老手转 RL 最容易栽的一件事，是**不会停**。SFT 盯 val loss 降到哪算哪；RL 是反过来的——**train reward 曲线最漂亮的时候，往往是模型在偷偷刷分**。这章不讲"验收指标是什么"，只讲一线做几轮下来，什么盘面会让人决定先收手、什么盘面会让人硬着头皮再跑一轮、什么盘面看一眼就该连夜停训回滚。

### 先学会看四条曲线：它们会比评测先说实话
训练跑稳的时候有四条曲线是"沉默"的——KL(π_θ‖π_ref)、entropy、response length P50、下游 smoke eval。稳的时候它们各自在区间里慢慢飘；一旦戏剧性地变化，十有八九是坏事。

KL 舒服区间 `<font style="color:rgb(30, 107, 184);background-color:rgba(27, 31, 35, 0.05);">0.01~0.3</font>`：跌破 0.01 模型其实没动白训，涨过 0.3 基本脱缰，**这时候 train reward 往往正在漂亮上涨**、但下游评测一两轮内必掉。entropy 在 1000 step 内从 1.0 砸到 0.5 以下，是多样性在死（坑 7 的 entropy collapse）。length P50 越过 SFT 的 1.5 倍还在涨，几乎可以直接认定在刷长度（坑 1/8）。**train reward 涨 + smoke eval 持平** 这个组合，见到一次就停一次、查一次 reward hacking，从来没有例外。一条变红可以忍、两条同时变红要动手、三条一起变红直接停训回滚——这不是验收规则，是几次半夜被 reward 曲线骗了之后留下的肌肉记忆。

### 看着像成了、其实没成的几种状态
坏掉的 RL 有个讨厌的特点——**盘面上看不出来、都是绿的**。几种值得记住长相的假绿灯：

**train reward 单调涨 + smoke eval 持平**。经典 reward hacking，模型在判分器上找到了捷径。判分器越"窄"（只看字符串匹配、不看过程）出现得越早。解法不是调超参，是回去给判分器加健壮性测试——拿 100 条已知对错的样本跑一遍，看它有没有判错的 pattern。

**四把曲线都绿、所有指标都达标、盲评就是掉**。一般是训练分布和评测分布同源——RL prompt 和 eval prompt 从同一批数据分的。训练时学到的"刷这批分布"的窍门在 eval 上恰好覆盖不到，换一批完全分布外的 prompt 立刻现形。

**length 被盯死在 SFT 的 1.2 倍、看起来没刷长度、但首词越来越集中**。刷长度被堵死之后模型换了条路刷首词——"当然！"、"让我来"、"好的，"的占比从 SFT 的 10% 涨到 30%+。监控**最高频首词占比**，超 15% 就是信号。一次从这里查到一个很隐蔽的 RM 偏置：对"'当然'开头 + 短答案"打分偏高。

**下游评测涨 + SFT 回归跌**。推理涨了对话生硬了；数学涨了格式遵循掉了。退化超 2 个点就不该当 OK——**这次训练的净涨可能是零甚至负的**，只是你没同时看两条线。

### 一句话：训练多跑不是好事
DPO 1~2 epoch 就是见顶窗口，多跑必然往 likelihood displacement 撞；GRPO 在 3000~10000 step 之间见顶，往后基本是 reward hacking 在接管；PPO/VAPO 5000~20000 step 是常见见顶窗口。**见顶就停**，回滚到最近一个"四条曲线 + 场景硬指标 + 没踩任何假绿灯"的 checkpoint——这是我们在 RL 上省下最多时间的一条规则。



## 六、三档实战配方
DPO 档、GRPO 档、VAPO/PPO 档这三档，成本差一个数量级——DPO 一台 8 卡机一两天、GRPO 需要 2~4 机一周、VAPO/PPO 基本是 4~8 机两到四周。选档的出发点不是"哪个算法新"，是"你的任务能提供什么样的奖励信号 + 你的团队能撑住什么样的工程复杂度"。下面三档都给**一套能直接抄的超参区间**（基于 7B~32B 基座的经验值，更大/更小规模按比例缩放）。

### 档一：DPO 
**适用场景**：团队第一次做 RL / 只有成对偏好数据 / 资源紧（1~2 台 8 卡机）/ 任务偏开放式对话或风格对齐。

**核心超参**：

| **参数** | **区间** | **备注** |
| :--- | :--- | :--- |
| learning rate | `<font style="color:rgb(0, 0, 0);">5e-7 ~ 1e-6</font>` | 比 SFT 低一个数量级 |
| batch size | `<font style="color:rgb(0, 0, 0);">32 ~ 128</font>` | pair 数，显存紧就开梯度累积 |
| β（KL 强度） | `<font style="color:rgb(0, 0, 0);">0.1</font>`<br/>（默认）`<font style="color:rgb(0, 0, 0);">0.01~0.5</font>`（调节区间） | β 越小越激进、越容易 likelihood displacement |
| epoch | `<font style="color:rgb(0, 0, 0);">1 ~ 2</font>` | 严格别超 2 epoch |
| max length | `<font style="color:rgb(0, 0, 0);">2048 ~ 4096</font>` | 和 SFT 保持一致 |
| 优化器 | AdamW，`<font style="color:rgb(0, 0, 0);">β=(0.9, 0.95)</font>`，wd=0.01 | 和 SFT 同 |


**显存估算**：大约 `<font style="color:rgb(30, 107, 184);background-color:rgba(27, 31, 35, 0.05);">2× SFT</font>` 显存（Actor + Reference 两份权重，Reference 可冻结 offload）。7B 模型用 ZeRO-3 + bf16，一台 8×A100-80G 够跑。

**时间成本**：5 万条 pair 的训练集，一台 8 卡机跑 1 epoch 大约 8~24 小时，两天内能拿到第一个可评测的 checkpoint。

**收工判据**：train loss 降到 0.1~0.3 区间且 chosen log-prob 没跌破初始 0.7 倍，下游评测比 SFT baseline 高 3~5 个点。超过这个范围大概率是坑 10（likelihood displacement）或坑 12（过拟合偏好集）——立刻停训，加 SFT regularization 或换 IPO。

**什么时候该升级**：DPO 榨不出东西（评测比 GRPO 同数据训的模型差 5+ 个点），且任务有可验证奖励信号——升级到档二。

**一线常见翻车情景**：β=0.1 直接开干、epoch 跑到 3 以上、chosen/rejected 里 chosen 平均比 rejected 长 40%——这三条凑齐基本必然 likelihood displacement + 长度刷分。解法就是先做偏好数据质量审计（至少 50 条人工抽查）、β 小一档试（0.05）、epoch 锁 1。

### 档二：GRPO 
**适用场景**：推理/代码/数学/SQL/结构化输出等**能写判分器**的任务 / 有 2~4 台 8 卡机 / 团队已经能独立跑通 DPO pipeline——2026 年国内一线的默认起手位。

**核心超参**：

| **参数** | **区间** | **备注** |
| :--- | :--- | :--- |
| learning rate | `<font style="color:rgb(0, 0, 0);">5e-7 ~ 1e-6</font>` | 和 DPO 同量级 |
| rollout batch（prompt 数） | `<font style="color:rgb(0, 0, 0);">512 ~ 1024</font>` | 太少会让 advantage 方差大 |
| group size G | `<font style="color:rgb(0, 0, 0);">8 ~ 16</font>` | 小模型 G=16 更稳、大模型 G=8 省显存 |
| rollout temperature | `<font style="color:rgb(0, 0, 0);">0.7 ~ 1.0</font>` | 太低会 entropy collapse，详见坑 7 |
| KL coef β | `<font style="color:rgb(0, 0, 0);">1e-3 ~ 5e-3</font>` | 默认 1e-3，坍缩时往上提 |
| Clip range | `<font style="color:rgb(0, 0, 0);">[0.2, 0.28]</font>`<br/>（DAPO Clip-Higher） | 上界放大是抗 collapse 标配 |
| max response length | `<font style="color:rgb(0, 0, 0);">4096 ~ 8192</font>` | 推理任务要给足 |
| Dynamic sampling | 开 | 过滤全对/全错的 prompt |
| Token-level loss | 开 | 别用 sequence-level |


**显存估算**：约 `<font style="color:rgb(30, 107, 184);background-color:rgba(27, 31, 35, 0.05);">2.5× ~ 3× SFT</font>` 显存（Actor + Reference + rollout KV cache，无 Value）。7B 模型 2 台 8×A100-80G 跑得动，32B 需要 4 台 + ZeRO-3 offload。

**时间成本**：10 万 prompt、每 prompt G=8 rollout、3000~10000 step 训练，3~7 天能见顶。

**收工判据**：四把尺子同时绿 + 下游评测连续两次持平或微涨。R1-Zero 风格的推理任务上，AIME 典型从 SFT 的 30~40 提到 60~75 分。

**升级信号**：GRPO 到顶但评测还差顶尖基线 3~5 个点，且团队能撑 4+ 机的复杂工程——升级到档三。

**一线踩点清单**：判分器先跑一遍准确率测试（见原理章 RLVR 段的 3% 误判事故），低于 0.95 一律不上线；Clip-Higher 必开、rollout 温度别低于 0.7、KL 系数开训前用 0.001 默认、看曲线动；每 500 step 存 checkpoint（崩了能回滚）；entropy 和 length 两条曲线放到 TensorBoard 置顶，比 reward 曲线更早暴露问题。这几条做齐，GRPO 基本上能跑稳 —— 跑不稳九成是没做其中某一条。

### 档三：VAPO / PPO 
**适用场景**：旗舰模型追上限 / 有 4+ 台 8 卡机 / 团队能独立维护 Value 模型训练——这档的门槛从来不是算力，是 **Value 要会调、rollout 要稳、reward 要持续监控、checkpoint 要能秒级回滚**，这四件事任意一件掉链子训练都会反复卡住，所以实际能稳跑这档的团队很少。

**核心超参**：

| **参数** | **区间** | **备注** |
| :--- | :--- | :--- |
| learning rate（Actor） | `<font style="color:rgb(0, 0, 0);">5e-8 ~ 1e-7</font>` | 比档二再低一档 |
| learning rate（Value/Critic） | `<font style="color:rgb(0, 0, 0);">(0.5 ~ 1.0) × Actor</font>` | Value 稍低是标配 |
| rollout batch（prompt 数） | `<font style="color:rgb(0, 0, 0);">2048 +</font>` | 越大越稳 |
| PPO epoch | `<font style="color:rgb(0, 0, 0);">2 ~ 4</font>` | 超过会分布偏移（坑 17） |
| KL coef β | 自适应（目标 KL=0.05） | 实际 KL 偏高乘 2、偏低除 2 |
| GAE λ | `<font style="color:rgb(0, 0, 0);">0.90 ~ 0.95</font>` | 不稳就降到 0.9 |
| Clip range | `<font style="color:rgb(0, 0, 0);">[0.2, 0.28]</font>`<br/>（Clip-Higher） | VAPO 的标配 |
| Value clip | `<font style="color:rgb(0, 0, 0);">±10</font>` | 防 value loss 跳炸 |
| Critic warmup | `<font style="color:rgb(0, 0, 0);">500 step</font>` | 前 500 只更 Value 不更 Actor |


**显存估算**：约 `<font style="color:rgb(30, 107, 184);background-color:rgba(27, 31, 35, 0.05);">4× SFT</font>` 显存（Actor + Reference + RM + Value 四份权重）。32B 模型至少 4 台 8×A100-80G，有条件用 H100。

**时间成本**：两到四周是常态，中间带多次检查点回滚、reward model 轮替、数据混配调整。VAPO 原论文里也承认过这一档工程复杂度"比 GRPO 重一个量级"——不是夸张，一线做过都知道。

**什么时候别选这一档**：数据量小于 10 万 / 只有 1~2 台 8 卡机 / 团队第一次做 RL——别碰，先把档二跑稳两轮再说。

**真实故事佐证**：某中厂 2025 年追风上 PPO 复现 InstructGPT，配了 8 卡 A100 × 2，团队第一次做 RL。跑了 3 周：Value 和 Actor 一直不同步 reward 曲线掉头三次、KL 爆过两次、显存 OOM 六次、最后 eval 还不如他们自己之前用 DPO 训的版本。复盘下来就一句话：**资源和团队支撑不了档三的工程复杂度，档二都没跑熟就跳档三**。档位错配是 RL 项目最常见的管理层级翻车。

### 一句话记住
**档一求快、档二求稳、档三求高**。99% 的团队最后都会停在档二——GRPO + RLVR + DAPO 三件套（Clip-Higher / Dynamic Sampling / Token-Level Loss）是 2026 年一线开源的默认基线。档一适合第一次摸 RL 或资源卡死，档三适合旗舰级团队、不是正常创业公司该碰的东西。



## 七、一般性选型准则
上面五章分别讲了原理、族谱、二十坑、停止判据、三档配方——每一章都是一个独立决策维度。这一章把所有决策压成一张决策树 + 一份反模式清单，供一线直接抄。

### 选型决策树
![](../img/36ec9a0e564744df.png)

图 3：RL 选型决策树

_图 3：四个岔口——能写判分器吗、资源够吗、是不是 MoE 或长序列、数据是什么形态。绝大多数团队会落到档二走 GRPO + DAPO 三件套；档三的门槛不在算力而在能不能同时把 Value、rollout、reward、checkpoint 四条工程链养稳。_

这棵树的核心就四个岔口：**有判分器吗、资源够吗、是不是 MoE 或长序列、数据是什么形态**。回答完前三个问题，90% 的团队会落到档二——稠密模型走 GRPO + DAPO 三件套，MoE 模型走 GSPO 的序列级赛道。剩下的 10% 要么回 DPO 求快、要么上 VAPO 求上限。**没有第五条路**——2026 年之前流行的"自研 RL 算法"已经基本没必要，DAPO/VAPO/GSPO 的核心 trick 直接套到任何主干算法上都有效，造轮子的性价比低于在 trick 上抠细节。

### 反模式清单：这些组合千万别碰
| **#** | **反模式** | **为什么危险** | **正确做法** |
| :--- | :--- | :--- | :--- |
| **1** | 没做 SFT 直接拿 base 模型上 RL | base 模型没学过 instruction following，rollout 全是乱码、RM 都打不出分；R1-Zero 能做是因为 DeepSeek 有海量数据、不是推广路径 | 哪怕只用几千条冷启动数据都要做 SFT（见坑 18 / 蒸馏演进第七节 DeepSeek-R1 冷启动 Stage） |
| **2** | 开训前没跑冷启动下游评测 | 没有 baseline，RL 训完没法判断是涨了还是掉了 | 开训前必跑一次完整下游评测、存成 baseline，每个 checkpoint 都和它比 |
| **3** | 只看 train reward 决定继续/停训 | reward 曲线几乎必然会涨、但大概率在 hack | 四把尺子（KL / 熵 / length / 下游评测）合着看，见第五章 |
| **4** | 把 RM 打分当真相来用 | RM 只是偏好的 proxy，有因果缺失、长度/首词/谄媚三件套偏置 | 定期做 RM 稳健性测试、混入 RLVR 规则信号兜底、规则能判的部分别让 RM 判 |
| **5** | RL 阶段数据和 SFT 阶段 100% 重叠 | 分布没变、模型学不到新东西；蒸馏演进那篇里也给了同源结论——阶段过渡必须换分布 | RL 阶段至少 50% 新数据或更难分布的数据，最好加入 on-policy rollout 的 hard case |


五条反模式里，**第 1 条和第 3 条是翻车率最高的两条**——一线复盘时"没做 SFT"和"只盯 train reward"占踩坑案例的一半以上。剩下三条更隐蔽但代价同样大：第 2 条让你失去判断基准、第 4 条让你被 proxy 骗、第 5 条让你白训一个月。开训前对着这张表过一遍、能少踩 70% 的坑。

## 收尾：一线清单
### 开训前自检 10 问
把这 10 个问题先问自己一遍，都能答上再开训——答不上的就是你这次 RL 最可能翻车的地方。

| **#** | **问题** | **为什么重要** |
| :--- | :--- | :--- |
| 1 | SFT 做了吗？baseline 评测存下来了吗？ | 反模式 #1 + #2，一半翻车的根因 |
| 2 | 任务能写判分器吗？判分器准确率 ≥ 0.95 吗？ | 决定走 RM 还是 RLVR，决定档位 |
| 3 | 偏好/rollout 数据和 SFT 数据重叠多少？ | 反模式 #5，重叠超 50% 等于白训 |
| 4 | Reference 模型在 GPU 上的部署/offload 策略定了吗？ | 显存是否够、训推一致性是否有保障 |
| 5 | KL 用 k1 / k2 / k3 哪个？loss 和监控是否都是 k3？ | 坑 9，一线标配是 k3 |
| 6 | Clip range、Clip-Higher、entropy bonus 三件套默认值设好了吗？ | 坑 7 entropy collapse 的三道防线 |
| 7 | Length penalty 或归一化加了吗？阈值是多少？ | 坑 1 / 坑 8，length hacking 必堵 |
| 8 | 下游 smoke eval（50 题）和全量 eval 的脚本能跑吗？ | 停止判据的唯一真话 |
| 9 | Checkpoint 存档策略是什么？能秒级回滚吗？ | 崩了要能退回最近一个绿灯 checkpoint |
| 10 | 如果一周后效果不如 DPO 起步档，停训计划是什么？ | 最容易被忽视的一条：退路 |


### 翻车前 5 征兆（盘面巡检）
RL 训练翻车几乎从来不是突然的——下面 5 个征兆至少会有 1~2 个提前 500~2000 step 亮红，盯住它们就能在真崩之前停手。

1. **entropy 连续 1000 step 单调下降 —— collapse 正在启动，立刻加 entropy bonus 或调 Clip-Higher**
2. **response length P50 单调上涨且超 SFT 的 1.5× —— reward hacking 的典型轨迹，立刻启动 length penalty**
3. **train reward 涨、smoke eval 不涨甚至掉 —— RM/判分器被 hack 的铁证，停训换 reward 信号**
4. **KL 曲线向 0.3 爬升的同时 entropy 在跌 —— 脱缰 + 坍缩同时发生，最危险组合，立刻停训**
5. **Actor loss 和 Value loss 曲线长相越来越像 —— PPO/VAPO 档特有，Value 在抄 Actor、GAE 已经废了，回滚调 GAE λ**

这 5 条之间还有一层关系：**2 和 3 几乎总是同时出现**（长度刷分 = reward hacking 的最常见形态），**1 和 4 也经常结伴**（坍缩是脱缰的前兆）。一条报警可以忍、两条同时报警必须动手、三条一起报警必须停训。 

结束。




