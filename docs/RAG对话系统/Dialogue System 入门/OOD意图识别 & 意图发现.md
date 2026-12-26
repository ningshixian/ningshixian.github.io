# OOD意图识别 & 意图发现

## Unknown Intent Detection
:::color3
基于域外检测 OOD 的未知意图检测

:::

:::color3
基于其他方法的未知意图检测（聚类、RL、对抗学习）

:::

### Intent Detection via RLVR
> + [Improving Generalization in Intent Detection: GRPO with Reward-Based Curriculum Sampling](https://link.zhihu.com/?target=https%3A//arxiv.org/abs/2504.13592)：结合了组相对策略优化（GRPO）和奖励驱动的课程采样（RCS），提升 OOD 意图识别效果
> + 解读 [https://zhuanlan.zhihu.com/p/1906664574524044064](https://zhuanlan.zhihu.com/p/1906664574524044064)
>



### LLM Performance on OOD Intent Detection
> + Beyond the Known: Investigating LLMs Performance on Out-of-Domain Intent Detection (meituan 2024) [https://www.themoonlight.io/zh/review/beyond-the-known-investigating-llms-performance-on-out-of-domain-intent-detection](https://www.themoonlight.io/zh/review/beyond-the-known-investigating-llms-performance-on-out-of-domain-intent-detection)
>

目标：研究 LLM 在 OOD 意图检测任务 zero-shot/few-shot 性能

传统方法：in-domain 微调 PLM，例如BERT，再提取最后一层表示作为意图特征，通过聚类发现 OOD 样本

本文方法：zero-shot/few-shot 

![](../img/1ce49dd9468b4055.png)

数据集：CLINC150 && Banking77

实验发现：与判别式模型相比，LLM的性能在一定程度上受到意图数量的影响。这主要表现为

+ 当IND意图较少时，few-shot 准确率略高于判别式；
+ <mark>当IND意图的数量增加时，其性能会显著下降</mark>。推测OOD指标较低的原因是ChatGPT将大量OOD样本错误分类为IND意图。

改进方向：1) 注入领域知识，2) 加强从In-Distribution (IND)到OOD的知识转移，以及3) 理解长指令？

![banking](../img/29860221c06c1c32.png)

![](../img/d2e8efe49d3f328d.png)



### Intent Detection using LLM’s representations 🔥
> **Intent Detection in the Age of LLMs (Amazon)**
>
> + EMNLP 2024 [https://arxiv.org/abs/2410.01627](https://arxiv.org/abs/2410.01627)
>

使用自适应 ICL + CoT执行意图检测任务，对比了 7 个 SOTA LLM 以及微调句子模型 (SetFit) 

+ 使用 BGE Embedding 作为检索器
+ 使用 <u>动态检索到的 ICL 示例、存储的意图描述和静态任务特定指令</u>为 LLM 构造提示

![](../img/0c3cb5b772cbd9e4.png)



还提出了一种新颖的两步方法，<mark>利用 LLM 隐层表示来帮助提高 LLM 的 OOD 检测能力</mark>

1. prompt the LLM to predict one of the in-scope labels without asking it to predict out of scope <u>by completely discarding out of scope from label space</u> given to LLM in the prompt.（**类似上图的做法**）
2. 根据上一步预测的意图标签构造 prompt，使用 LLM 解码器层对提示进行前向传递以进行编码，并将此表示与 in-domain 标签下的所有句子表示计算余弦相似度，取平均得分作为最终 score；

![](../img/c05c3014752880dc.png)



### Pseudo-Label + Contrastive Learning
> **Pseudo-Label Enhanced Prototypical Contrastive Learning for Uniformed Intent Discovery**
>
> + 2024 [https://arxiv.org/pdf/2410.20219](https://arxiv.org/pdf/2410.20219)
>

新意图发现是面向任务的对话系统中一项至关重要的能力。 现有方法侧重于通过预训练和聚类阶段将领域内 (IND) 先验知识迁移到领域外 (OOD) 数据。 它们要么以流水线的方式处理这两个过程，这在意图表示和聚类过程之间存在差距，要么使用典型的对比聚类，而忽略了来自整个数据的潜在监督信号。 此外，它们通常是分开处理 Open/ID/OOD 意图发现。 为此，我们提出了一种 **P**seudo-**L**abel **E**nhanced **P**rototypical **C**ontrastive **L**earning (**PLPCL**) 方法，用于统一意图发现。 我们**迭代地利用伪标签来探索对比学习的潜在正/负样本，并弥合表示和聚类之间的差距**。 为了实现更好的知识迁移，我们设计了一种原型学习方法，该方法**整合了来自 IND 和 OOD 样本的监督信号和伪信号**。 此外，我们的方法已被证明在两种不同的新意图发现设置中有效。 在三个基准数据集和两个任务设置上的实验结果证明了我们方法的有效性。

![](../img/0657595141c1b815.png)



## New Intent Discovery
意图发现 (Intent Discovery) 旨在识别和分类未标注的、超出已知领域（OOD）的意图。这一领域的主要挑战在于如何在没有对应标注数据的情况下准确分类OOD意图。现有的方法主要基于以下几种技术：

1、 聚类方法

+ K-means聚类：通过将OOD数据聚类来生成伪标签，然后与IND数据联合训练。
+ 深度对齐聚类（Deep Aligned Clustering）：改进了K-means方法，通过匈牙利算法对齐聚类中心，解决标签不一致的问题。

2、 对比学习

+ 对比学习：通过最大化同一数据的不同视图之间的相似度，最小化不同数据视图之间的相似度，从而学习有效的特征表示。

3、 端到端方法

+ 结合伪标签生成和表示学习进行联合优化



### LANID: LLM-assisted New Intent Discovery 🔥
:::warning
LANID: LLM-assisted New Intent Discovery 

+ coling 2024 [https://arxiv.org/abs/2503.23740](https://arxiv.org/abs/2503.23740)

:::

+ [https://github.com/floatSDSDS/LANID](https://github.com/floatSDSDS/LANID)

论文提出了一种名为LANID的新框架，利用对比学习从LLM中提取知识，从而促进轻量级编码器的新意图检测训练。旨在解决 TOD 场景下的新意图发现（New Intent Discovery, NID）问题。

LANID的关键在于<mark>利用LLMs增强轻量级NID编码器的语义表示能力</mark>。对比学习过程包括三个主要步骤：1）基于KNN/DBSCAN 聚类算法，从训练集中采样选择性话语对形成对比任务；2）使用LLM确定这些话语对之间的关系，提供伪标签；3）使用LLM产生的数据，以对比学习的方式微调编码器以从强大的LLM中提取知识。 这个三步训练过程被迭代重复，直到用户设置的预定义条件满足或达到收敛。

<mark>尽管训练集样本已存在标签，但仍采用聚类算法的核心原因：</mark>

1. **<mark>挖掘语义结构，而非依赖标签，从而</mark><mark>找出 outliers（异常值/离群点）</mark>**
2. 通过对比学习样本对提升模型对未知模式的敏感度。
3. <u>在推理阶段，新样本若被判定为离群点，可能触发新意图发现流程</u>

<mark>离群点查找流程</mark>

1. **<mark>特征提取</mark>**<mark>：使用 IntentBert 等模型获取样本的语义特征</mark>`<font style="background-color:rgb(249, 250, 251);">feats</font>`<mark>。</mark>
2. **<mark>DBSCAN 聚类</mark>**<mark>：通过</mark>`<font style="background-color:rgb(249, 250, 251);">eps</font>`<mark>和</mark>`<font style="background-color:rgb(249, 250, 251);">minpts</font>`<mark>参数划分核心点、边界点和离群点。</mark>
3. **<mark>离群点筛选</mark>**<mark>：根据</mark>`<font style="background-color:rgb(249, 250, 251);">strategy_input</font>`<mark>参数（比例或数量）选择离群点（cluster_labels == -1）</mark>
4. **<mark>样本对生成</mark>**<mark>：离群点与核心点配对，用于模型训练和新意图检测。</mark>

![编码→聚类→采样信息量丰富的 pair→LLM 打标→对比学习](../img/fe3d637eacded309.png)



数据集：Banking77 && StackOverflow && M-CID

评估指标：评估指标转向基于聚类的度量方法，包括：归一化互信息（NMI）、聚类准确率（ACC）和调整兰德指数（ARI）指标。

实验结果表明，该方法在三个不同的NID数据集上表现出色，在无监督和半监督设置下均超越了基准模型。

![](../img/778eebdb9feabd5d.png)



### IntentGPT 🔥
:::warning
IntentGPT: Few-shot Intent Discovery with Large Language Models 

+ ICLR 2024 Workshop [https://arxiv.org/abs/2411.10670](https://arxiv.org/abs/2411.10670)

:::

自动识别用户的目标以迅速解决他们的需求非常重要，这就需要集成能够执行意图检测的模型。 但是，用户的意图多种多样且动态变化，难以维护一组预定义的固定意图。 因此，更实际的方法是开发一个能够识别新出现的意图的模型。 

IntentGPT的创新在于，i) 提出一种新颖的免训练方法，利用 LLM 以最少的标注数据来发现新的意图。 ii) 展示了大型语言模型如何通过自动提示设计和自我改进（已知意图反馈）或语义小样本选择技术

![](../img/7835a4e0a2f5c545.png)

其架构包括三个主要部分：

+ **上下文提示生成器**（In-Context Prompt Generator）：无需人工干预，**提示生成器**会针对每个已知意图随机选择 x 个示例（在我们的实验中 x = 2），并将它们整合到提示中，并提供带有指导方针的中间推理过程，类似于思维链（CoT）。此阶段仅执行一次，并明确指示绝不应分配 “未知” 意图。
+ **Semantic Few-Shot Sampler (SFS)**：该模块用于选择相关的 few-shot 示例和一组已知意图注入提示中。采用<u>SBERT 嵌入以及 K 近邻（KNN）</u>语义采样，使用余弦距离来确定向量空间中相近的那些示例。
    - **已知意图反馈 known intent feedback：**使用测试集进行推理期间，系统将发现新的意图。这些新意图会被整合到已知意图数据库中，从而扩展模型今后考虑的意图列表。这样意图列表会很长，known intent feedback 要做的就是避免将整个已知意图列表注入提示中来优化语言模型上下文长度的使用。略...
+ **意图预测器**（Intent Predictor）：使用生成的提示，结合已知意图和 few-shot 示例，<mark>根据测试 utterances 对用户意图进行分类和发现。</mark>
    - 使用K-Means进行**<u>意图聚类</u>**。 我们计算预测和真实意图的SBERT嵌入，并执行K-Means聚类。 我们首先使用 DBSCAN(ϵ=0.5) 对预测的嵌入进行计算，从而自动计算K-Means中的K。



**上下文提示生成 & 意图预测**

![](../img/f5f671aab3ca8605.png)



数据集：CLINC150 && Banking77

实验设置：Known Intent Ratio (KIR)=10%；在意图发现的背景下，评估指标转向基于聚类的度量方法，这些方法评估模型将句子分配到相应意图的有效性，包括：归一化互信息（NMI）、聚类准确率（ACC）和调整兰德指数（ARI）指标。

在三种设置 KIR ∈ {0.25, 0.50, 0.75} 下，GPT-4 勉强可以打平....

![](../img/5846126458a736cc.png)



### Generalized Intent Discovery 2025 SOTA
:::warning
[Integration of Old andNewKnowledge for GeneralizedIntentDiscovery: A Consistency-driven Prototype-Prompting Framework](https://papers.cool/arxiv/2506.08490) [PDF] [Copy] [Kimi] [REL]

+ IJCAI 2025 [https://arxiv.org/abs/2506.08490](https://arxiv.org/abs/2506.08490)

:::

+ [https://github.com/smileix/cpp](https://github.com/smileix/cpp)

这篇论文试图解决的问题是**如何在对话系统中有效地进行 OOD 意图检测（Intent Detection）和意图发现（Intent Discovery）. **提出了一种**一致性驱动的原型提示框架（Consistency-driven Prototype-Prompting Framework, CPP）**，旨在通过整合旧知识和新知识，提高对话系统在处理未知意图时的性能。

通过在两个经典意图检测数据集（Banking和CLINC）上进行广泛的实验，验证了所提出方法的有效性和泛化能力。实验结果表明，CPP方法在所有设置中均显著优于基线方法，取得了最先进的性能。

![](../img/e262d6ecf1377a38.png)****



### 其他
:::warning
+ Learning Geometry-Aware Representations for New Intent Discovery [https://aclanthology.org/2024.acl-long.306.pdf](https://aclanthology.org/2024.acl-long.306.pdf)

:::

基于几何信息的表示学习框架（看不懂）

在本文中，我们提出了一种新颖的几何感知表示学习框架，用于自然语言处理中的意图检测任务（NID），命名为 GeoID。该框架旨在促使已知和未知意图在特征空间中保持等角分离，并最大化其判别性。具体而言，GeoID 将意图分类器中可学习的权重（隐式对应于类别中心）替换为固定的等角紧框架（ETF）权重。这意味着它会将样本特征拉向预定义的意图中心，而非仅仅依赖样本间的相似度进行聚类。  


![](../img/3764cc3a4087d011.png)



:::warning
RoNID: New Intent Discovery with Generated-Reliable Labels and Cluster-friendly Representations 

+ DASFAA 2024 [https://arxiv.org/abs/2404.08977](https://arxiv.org/abs/2404.08977)

:::

![](../img/057ae685251a3289.png)


