# grokking“顿悟”

## 介绍
> [https://x.com/dongxi_nlp/status/1938686764014879148](https://x.com/dongxi_nlp/status/1938686764014879148)
>

在 LLM 训练的语境中，有一种现象叫 grokking。 

模型在训练早期就完全记住训练集，却在很长一段时间里，测试准确率低；但再持续优化，测试准确率突然飙升，显示出 “迟到的泛化”。 

Grokking，不是瞬间gotcha，而是一个过程，如同 “顿悟”，往往意为着 “求索 -> 不得 -> 顿悟”。 

LLM 随时响应着我们的回答，似乎每秒都是gotcha瞬间，但 grokking 时刻，可能只会被更少的人拥有。



## Grokked Transformers
:::color3
Grokked Transformers are Implicit Reasoners: A Mechanistic Journey to the Edge of Generalization

本文发现 GPT2 可以通过长时间训练--即所谓的"顿悟(grokking)"现象-->学会进行隐式推理，1️⃣但这种能力只有在<u>经过远超过度拟合的扩展训练后才能稳健获得(grokking)</u>；2️⃣模型在「组合推理」中未能展现出系统性泛化，但在「比较推理」中成功实现了系统性泛化，文章指出，Transformer的非递归设计禁止了不同层之间的记忆共享，也即缺乏显式的跨层记忆共享机制可能是导致组合任务中OOD泛化失败的原因。3️⃣通过logit lens和因果追踪分析，深入分析了transformer在训练过程中的内部机制变化，揭示了模型在<u>grokking过程中逐渐形成了泛化回路</u>，这些回路本质上是信息流的路径，突出了模型如何学习表示和操纵知识以进行推理。

除了展示 grokking 进行隐性推理的可能性之外，本文还提供了有价值的**实用建议：数据分布是关键**：**训练数据中推断事实（使用规则得出）与原子事实的比例显著影响 grokking 的速度。**这表明精心设计训练数据可以加速并可能增强隐性推理。

:::

## 背景
CoT 可以提升大模型推理任务的表现，但是模型显式的推理步骤在大规模预训练的过程中，即模型形成核心能力的过程中，是得不到的（即使你可以构造多步推理的数据，但是这不是模型自己生成的推理思路）

作者因此发问：<mark>transformers是否能够学会隐式地推理参数化知识（Implicit Reasoning）</mark>

**与步骤清晰的显式推理不同，隐式推理需要结合已知事实和规则来推断新结论，这是**一项对类人智能至关重要的技能。论文“Grokked Transformers 是隐式推理者”研究了这一挑战，探索 LLM 背后的架构 Transformers 是否真的可以掌握这项技能。该论文的核心发现很有希望：**Transformers 可以学习隐式推理，但只能通过“Grokking”，这是一种涉及超出过度拟合点的扩展训练的现象。**这一发现挑战了隐式推理本质上超出当前模型的理解范围的观点。相反，它表明**解锁这种能力可能取决于重新思考我们的训练方法。**

## 前置知识
### 什么是Grokking
<mark>Grokking指的是，对于一个</mark>**<mark>训练数据较少</mark>**<mark>的任务，即使模型在训练集上已经表现出过拟合的迹象，只要我们继续使用远远超出</mark><mark>过拟合</mark><mark>的训练步数，模型有可能突破一个临界点，从而获得更高的泛化性能（</mark>在测试集上泛化的突然提升）

![](./img/d55f5577ddf84bc0.png)

OpenAI在ICLR2021数学推理workshop中发布的论文《Grokking: Generalization beyond overfitting on small algorithmic datasets》首次引入了神经网络中的Grokking概念。他们发现Grokking 本质上是在学习输入数字的一个好的表征。如图所示，可以看到由初始化向记忆期再到顿悟现象出现的过程，数字的表征逐步开始体现当前学习任务的任务结构。

![](./img/dceb129cb132bf20.png)

### 组合推理和比较推理
+ 组合推理：模型需要将不同的事实片段“串联”起来
+ 比较推理：对不同的实体属性进行比较分析，识别相似性、差异性

![](./img/b8a911aaa981bb34.png)

### 原子事实 vs. 推论事实
+ 两个原子事实：（1）Barack’s wife is Michelle，（2）Michelle is born in 1964。
+ 两个原子事实推导出的推论事实：Barack’s wife is born in 1964

### 神经网络内部机制-分析方法
具体的分析方法涉及到 causal tracing [63, 35, 19, 65, 12] 和 logit lens [40, 15, 71]等，解读：[语言模型完成事实回忆任务使用到的若干重要机制](https://zhuanlan.zhihu.com/p/689749415)。

+ <mark>Logit Lens </mark>将模型的隐藏状态通过unembedding过程映射到logits（对应词表中每个词元的对数几率），观察每一层的隐藏状态对最终预测的贡献。不改变模型的内部状态，只是观察和分析隐藏状态与logits之间的关系。
+ <mark>Causal Tracing</mark> 旨在通过<u>干预</u>模型的某些部分（例如，某些神经元或层的激活值），观察这些干预如何影响模型的最终输出，从而理解这些部分在决策中的作用（因果影响/因果强度）。
    - Causal Tracing 关注的是因果性，而不是相关性。它试图回答“如果某个特征或神经元的值发生变化，模型的输出会如何变化？”这样的问题。
    - Causal Tracing 的步骤：选择关键节点作为干预点 -> 执行干预(屏蔽、替换) -> 观察干预前后的输出变化 -> 追踪信息在模型中的流动路径

## 实验设置
作者专注于两种代表性的推理类型：<u>“组合”和“比较”</u>，探索transformers是否能够以一种泛化的方式，隐式地从知识中归纳并应用潜在的规则。

作者发现transformers可以学习隐式的推理（但是只能通过grokking，即，通过远远超出过拟合的训练步数）。

作者在整个训练过程中深入研究了模型的内部结构，进行分析实验，揭示了：1）grokking背后的机制，例如“泛化回路”（generalizing circuit）的形成，以及2）泛化回路的“系统性”与“构造”之间的联系。作者的发现指导了数据和训练设定，以更好地诱导隐式推理，并建议对transformers结构进行潜在改进，例如鼓励跨层知识共享。

![](./img/30ca8194c041e16e.png)

## 组合推理分析
1. **<mark>grokking可以在“ID泛化”中观察到，但是在“OOD泛化”中观察不到</mark>**

对于组合推理任务（上图 1 左），在训练集准确率拉满的时候（14k steps左右），测试集准确率最高也只达到了9.2%。然而，仅仅是训练地更久，泛化程度会持续增长，并且花了拟合训练集所需步数50倍的时间之后，在模型测试集上也达到了几乎完美的准确率（即grokking）。另一方面，在OOD泛化测试上，即使延长训练到2M步，也未能观察到泛化。

对于人类来说，一旦你知道 A 的妈妈是 B，B 的年龄是 C，你就可以推断出 A 妈妈的年龄。但对于 transformer 来说，情况并非如此，如果它从未在训练中将 B 的年龄是 C（这个特定事实）视为第二跳事实（这是我们的 OOD 设置，其中底层原子事实在训练期间从未与任何东西组合，尽管所有原子事实本身都包含在训练中）

![](./img/386f04ee8f54421b.png)

1. **<mark>训练数据分布（而不是训练数据的大小）定性地影响泛化行为</mark>**

作者发现，决定grokking和泛化的关键因素，**与训练中推断事实与原子事实之间的比率（关键数据分布 ϕ）相关，而与训练数据的绝对大小（entities｜ε｜）关系不大。**这似乎与先前工作中关于关键数据大小的假设相矛盾，例如 Varma 等人的[https://arxiv.org/abs/2309.02390](https://t.co/FXeOqpPFIM) 。之前的工作认为，训练集大小对grokking的发生起到重要作用。然而，当作者通过更改｜ε｜并始终控制ϕ =9时，训练数据大小并没有定性地影响模ϕ型的泛化。实际上，增大或者减小训练数据既没有影响ID泛化的速度，也没有影响OOD泛化的能力（即之前提到的“系统性”，systematicity）。

![](./img/83da2d18ba2d01a5.png)

**小结**

transformer能够通过grokking来掌握组合规则，控制实验表面数据分布（例如，推论/原子比率φ）是表征模型泛化的关键因素。然而，一些重要的问题仍然存在：在grokking过程中发生了什么，为什么会发生，以及为什么transformers在处理分布外（OOD）的例子时会遇到困难？回答这些问题需要更深入地理解（模型内部工作的变化），作者将在接下来进行调查。

### 分析模型在grokking时的内部机制
<mark>在 grokking 过程中发生了什么？为什么会发生 grokking？为什么模型在组合的 OOD 泛化中失败，但在比较中却成功了？</mark>

用 $$S[i,a],a∈\{h,r1,r2\}$$ 表示在「第i层, a位置」的hidden states。作者通过将一个组合任务的输入（h, r1, r2）交给语言模型，并在某个hidden states处，**使用由（h, r1‘, r2）产生的hidden states进行替换。通过分析最后模型的输出变化，即可反应出被修改的hidden states的作用。**

![](./img/1f824e374caec19e.png)

**泛化回路（generalizing circuit）**

作者在训练过程中的不同模型checkpoint上运行了一系列 logit lens和causal tracing 实验。在图4中展示了<mark>发现的泛化回路（即发生grokking后的因果计算路径）</mark>。具体来说，作者定位了一个高度可解释的因果图，它由第0层、第5层和第8层的状态组成，作者剔除了弱节点/连接（详见附录D）。第5层将回路分成了较低层和较高层，其中 1）较低层从输入h, r1中检索第一跳事实(h, r1, b)，将桥接实体b存储在S[5, r1]中，并将r2的处理“延迟”到S[5, r2]；2）较高层从S[5, r1]和S[5, r2]中检索第二跳事实(b, r2, t)，并将尾部t存储到输出状态S[8, r2]。

![](./img/54ea0b38f536a733.png)

**grokking阶段发生了什么**

为了理解grokking背后的机制，作者追踪了在grokking过程中（grokking的“开始点”是训练性能饱和的点）不同checkpoint的causal tracing强度和logit lens的结果。作者观察到在grokking过程中发生了两个显著的增强（在已识别的计算子图中）。第一个是S[5, r1]和最终预测t之间的因果连接，在grokking之前非常弱（附录D），在grokking过程中显著增长（图4(b)）。第二个是S[5, r2]中r2的成分，作者绘制了其平均倒数排名（MRR）（图4(c)）。此外，我们发现状态S[5, r1]在整个grokking过程中有很大的桥接实体b的成分（图4(c)）。这些观察强烈表明，<mark>模型在grokking期间逐渐在上层（5-8层）形成第二跳</mark>。这也表明，在grokking之前，模型很可能主要是通过直接将(h, r1, r2)与t关联起来，而不是通过第一跳，来记忆train_inferredID中的例子。

**为什么grokking会发生？**

<mark>Grokking的发生是因为模型在训练过程中从低效的记忆回路（Cmem）逐渐过渡到高效的泛化回路（Cgen）。</mark>

+ 记忆回路（Cmem）：模型通过记忆训练数据中的具体样本来拟合数据。这种回路在训练初期被快速学习，导致训练性能迅速饱和，但泛化能力较差。
+ 泛化回路（Cgen）：模型通过学习更高效的表示和推理规则来拟合数据。这种回路相对更有效，能以更低的复杂度拟合数据，但需要更长的时间才能被学习。

这一过渡受到显式正则化（如权重衰减）的驱动，并且随着推论/原子比率（φ）的增加而加速。训练数据的大小不影响Grokking的速度，而更大的正则化因子会加速这一现象。

**解释并弥补OOD泛化的不足**

虽然通过Grokking现象获得了组合推理能力（即Cgen回路），但模型在分布外（OOD）泛化方面仍然存在不足。

这种不足主要源于Cgen回路对原子事实的存储限制以及Transformer的非递归设计。为了弥补这一不足，需要<mark>引入跨层记忆共享机制</mark>，允许原子事实在不同层之间共享和访问。<mark>取消Transformer层的顺序调用</mark>也是一种有效的改进方向，可以提升模型的灵活性和效率。这些改进措施将有助于显著提升模型在OOD设定中的泛化能力。

+ Cgen仅在高层存储那些在训练期间作为组合推理的一部分出现的原子事实，因此OOD原子事实可能根本没有被存储在上层。
+ [（再次做个宣传, 我们最近的文章已经做了类似的事情，当我们取消掉transformer layer的顺序调用，模型的能力和效率都可以得到提升）](https://link.zhihu.com/?target=https%3A//www.arxiv.org/abs/2407.06677)

## 比较推理分析
1. **<mark>grokking可以在“ID泛化”以及“OOD泛化”中均被观察到</mark>**

![](./img/9a0e2778bcf07fe7.png)

### 分析模型在grokking时的内部机制
1. 模型通过grokking，在比较任务上获得了系统性的泛化，这与组合任务是不同的。按照与前面相似的解释性技术，作者在图5a中绘制了比较任务的泛化回路。模型“<mark>并行地</mark>” （1）把label （a<, a=, a>）从a位置送到S[7,a]处；（2）在浅层(0-5)，模型接受两个原子事实，并且把attribute value存在S[5,e1], S[5, e2]中；（3）上层(5-8)比较v1和v2，并且从S[7,a]取出label。
2. <u>与组成的电路相比，有主要差异</u>：1、两个原子事实并行检索，这表明原子事实仅存储在较低层中，而没有在不同区域中具有单独的副本。跟踪整个Grokking模型的变化，我们观察到从S [7，A]和S [5，E1]到最终预测的因果关系显着加强了（图5（b））。2、我们还发现，在整个Grokking中，S [7，A]始终编码标签空间，S [5，E1]，S [5，E2]逐渐编码两个属性值（图5（c））。这证实了从CMEM到CGEN的类似过渡在Grokking期间发生。

![](./img/8341e7276cb38fe4.png)

## 参数化记忆对于复杂推理的重要性
最令人兴奋的发现来自于对涉及更大搜索空间的复杂推理任务进行实验。这里的任务是一个非常标准的搜索问题，其中要求模型从大量（~5000）描述已知属性或一组实体之间的关系的事实中推断出两个查询实体之间的比较关系（例如，更年轻，更高）。

![](./img/05f393bbbe1a228f.png)

在这里，**完全grokked Transformer 的表现优于 GPT-4-Turbo 和 Gemini-1.5-Pro 等最先进的 LLM，**它们依赖于从大量外部数据库（非参数内存）中检索信息。这表明，<mark>学习和存储模型参数（参数内存）中的知识可能是解决更复杂推理挑战的关键。</mark>

![](./img/d551b0553e07e115.png)

![](./img/51ca030590e25ccf.png)

## **论文总结**
1. **Grokking与数据分布**：Transformer模型能够通过grokking学习隐式推理，但这种能力只有在经过远超过度拟合的扩展训练后才能稳健获得。另外，数据分布（如推断事实与原子事实的比例）而非数据大小，是决定grokking和泛化的关键因素。
2. **泛化能力**：模型在组合任务中未能展现出系统性泛化，但在比较任务中成功实现了系统性泛化。文章指出，Transformer的非递归设计禁止了不同层之间的记忆共享，也即缺乏显式的跨层记忆共享机制可能是导致组合任务中OOD泛化失败的原因。**所以....适当的跨层记忆共享机制，可以改善transformers的泛化能力**
3. **悟过程的内部机理探索**：通过logit lens和因果追踪分析，深入分析了transformer模型在训练过程中的内部机制变化，揭示了模型在“悟”（grokking）过程中逐渐形成了泛化回路，这些回路本质上是信息流的路径，可以帮助了解和推进模型如何学习表示和操纵知识以进行推理。
4. **参数化记忆的力量**：在具有大搜索空间的复杂推理任务中，完全grokking的Transformer能够实现近乎完美的准确率，而基于<u>非参数化记忆（如扩展上下文、CoT、检索增强）</u>的SOTA LLMs表现不佳（例如GPT-4-Turbo [43]和Gemini-Pro-1.5 [16]）。突显了<u>参数化记忆</u>在对复杂推理进行压缩和整合信息方面的能力！

两种类型的记忆在很大程度上是彼此互补的 - 参数内存具有压缩和集成信息的独特能力，但也不可避免地会损失且遭受幻觉，而非参数存储器则是无损的，也可以提供归因。如何决定参数和非参数记忆（或如何定义这种权衡的目标）之间的权衡是未来工作的另一个有趣的开放问题。

## **未来研究方向**
+ <mark>跨层记忆共享机制</mark>：建议在未来的模型设计中引入更高效的跨层记忆共享机制，以提升系统性泛化能力
    - （[HelloMonica 最近的文章Mixture-of-Modules已经做了类似的事情](https://x.com/shao__meng/status/1811187309116895402)，重新设计 Transformer 模型为动态模块集合，从而打破传统的深度有序计算范式。MoM 的核心理念是任何层都可以根据其处理能力来计算一个 token，而不仅仅是遵循从浅到深的顺序。在 MoM 中，两个路由会迭代选择注意力模块和前馈网络模块，动态构建 token 的前向传递中的计算图。MoM 在 GLUE 和 XSUM 基准测试中，不论参数数量如何，始终超越了标准的 Transformer 模型。）
+ <mark>优化数据分布</mark>：进一步研究如何优化训练数据的分布，特别是推断事实与原子事实的比例，以加快模型的泛化速度和提高泛化性能。
+ <mark>结合显式推理和隐式推理</mark>：探索如何有效结合显式推理步骤（如chain-of-thought prompting）和隐式推理能力，以提升模型在复杂推理任务中的表现。
+ -- 探索 Transformer 在「因果推理/长链推理」的内部工作机制，发现模型在推理过程中依赖的关键计算单元
    - （[The Super Weight in Large Language Models](https://openreview.net/forum?id=0Ag8FQ5Rr3) 论文已被拒稿）

## 参考资料
+ 论文：[Grokked Transformers are Implicit Reasoners NeurIPS'24](https://arxiv.org/abs/2405.15071)
+ **项目：**[**OSU-NLP-Group**](https://github.com/OSU-NLP-Group)**/**[**GrokkedTransformer**](https://github.com/OSU-NLP-Group/GrokkedTransformer)
+ [知乎解读 1：过拟合的Transformers会获得更强的推理能力](https://zhuanlan.zhihu.com/p/710298941) ✔
+ [知乎解读 2：顿悟后的transformer是隐式推理者](https://zhuanlan.zhihu.com/p/710660114)
+ Twitter 解读 1：https://x.com/hhsun1/status/1794947958091227646 ✔
+ Twitter 解读 2：https://x.com/IntuitMachine/status/1799387211869139208
+ 补充 AAAI2025 [探究组合推理的黑盒，窥探 Transformer 脑回路](https://mp.weixin.qq.com/s/0t9MCfUI8mG9HIicl9iBaw)

---

## Grokked 代码实践
项目：[OSU-NLP-Group](https://github.com/OSU-NLP-Group)/[GrokkedTransformer](https://github.com/OSU-NLP-Group/GrokkedTransformer)

**前置准备工作**

```plain
git clone https://github.com/OSU-NLP-Group/GrokkedTransformer.git
```

**Environmental Setup**

```plain
conda create --name grok python=3.10 ipykernel -y
source activate grok

pip install --upgrade pip
pip install torch==1.13.1 torchvision==0.14.1 torchaudio==0.13.1
!Downgrading numpy from 2.0.0 to 1.26.4 works, python 3.11
# pip install tokenizers==0.15.0

## 针对 cu121 环境 - faq
# pip install torch==2.2.2 torchvision==0.17.2 torchaudio==2.2.2 --index-url https://download.pytorch.org/whl/cu121
# pip uninstall transformer-engine # 否则cu121环境下transformers会报错!

# 比较耗时，耐心等待
cd transformers && pip install --no-cache-dir --verbose -e . && cd ..
cd simpletransformers && pip install --no-cache-dir --verbose -e . && cd ..
```

**Data Preparation**

+ 从 [<u>link</u>](https://buckeyemailosu-my.sharepoint.com/:f:/g/personal/wang_13930_buckeyemail_osu_edu/EghpRAb3V71FnQsi44nuAfsB47HZSmmWuxt5DML2hqtM7w?e=TWeYkW) 下载并解压缩到`<font style="color:rgb(15, 20, 25);">data/</font>`，或者运行 `{composition/comparison/complex_reasoning}.ipynb` 生成数据✔
+ 从 [<u>link</u>](https://buckeyemailosu-my.sharepoint.com/:f:/g/personal/wang_13930_buckeyemail_osu_edu/EiTbt6SLSLhLrJd_kgJJBtIBPerEzHziFVsmn98pP8sSZQ?e=KUaI0d) 下载并解压缩到`<font style="color:rgb(15, 20, 25);">LLM/</font>` ✔

### **Model Training**
+ run_with_exp.sh
+ 当前基于 GPT2，实验了组合推理数据，跑了 50w steps

```plain
# # 使用示例
# # 假设输入参数为：数据集名=composition，权重衰减=0.1，层数=8，GPU=7
# bash run.sh composition.2000.200.18.0 0.1 8 7
# bash run.sh comparison.1000.12.6 0.1 8 7

MODEL_PATH=gpt2             # 使用的基础模型是GPT-2
#MODEL_PATH=gpt2-large

DATASET=data/\$1/           # 数据集路径，\$1是第一个输入参数（如数据集名称）
WEIGHT_DECAY=\$2            # 权重衰减系数，\$2是第二个输入参数（正则化超参）
N_LAYERS=\$3                 # 模型层数，\$3是第三个输入参数（调整模型深度）
GPU=\$4                     # 指定使用的GPU编号，\$4是第四个输入参数

OUTPUT_DIR=output/\$1_\$2_\$3  # 输出目录（需替换为实际路径）

# 多GPU训练（已注释，备用）
# CUDA_VISIBLE_DEVICES=0,1,2,3 python -m torch.distributed.launch --nproc_per_node=4 --master_port 12345 main.py \

# 单GPU训练
CUDA_VISIBLE_DEVICES=$GPU python main.py \
  --data_dir $DATASET \               # 数据集路径
  --model_name_or_path ${MODEL_PATH} \ # 加载预训练模型（GPT-2）
  --weight_decay $WEIGHT_DECAY \      # 权重衰减系数（防止过拟合）
  --output_dir $OUTPUT_DIR \          # 模型和日志输出目录
  --max_seq_length 10 \               # 输入序列最大长度（截断/填充到10）
  --max_length 10 \                   # 生成文本的最大长度
  --block_size 10 \                   # 分块处理数据的块大小
  --train_batch_size 512 \            # 训练批次大小
  --eval_batch_size 512 \             # 评估批次大小
  --learning_rate 1e-4 \              # 学习率
  --gradient_accumulation_steps 1 \   # 梯度累积步数（1表示不累积）
  --save_step 50000 \                 # 每5万步保存一次模型
  --save_step_dense 40000 \           # 可能特定层或密集部分的保存间隔
  --max_steps 1500000 \               # 最大训练步数（1.5M次迭代）
  --do_train \                        # 执行训练模式
  --scheduler constant_schedule_with_warmup \ # 带预热的恒定学习率调度器
  --fp16 \                            # 使用混合精度训练（节省显存）
  --evaluate_during_training \        # 训练时进行评估
  --predict_during_training \         # 训练时进行预测
  --init_weights \                    # 初始化模型权重（可能用于从头训练）
  --add_tokens \                      # 添加自定义Token（如特殊标记）
  --n_layer $N_LAYERS                 # 设置模型层数（调整模型复杂度）
```

+ 对于附录 E.2 节中的参数共享方案，使用`<font style="color:rgb(216,57,49);">--n_layer 4</font>`和`<font style="color:rgb(216,57,49);">--add_recurrence</font>` flag 运行上述命令。
+ [<u>预训练模型检查点可以从这里</u>](https://buckeyemailosu-my.sharepoint.com/:f:/g/personal/wang_13930_buckeyemail_osu_edu/EtXABU00W65KvWZ4hqKaq6kB7cag7Gi5UUoXH5qMb9AdTg?e=o73sqm)下载，其中目录以`<font style="color:rgb(15, 20, 25);"><dataset_name>_<weight_decay>_<num_layers></font>`命名，包含训练期间的下采样检查点（完整检查点太大而无法上传），标记为`<font style="color:rgb(15, 20, 25);">checkpoint-<training_step>/</font>`

### **Evaluation**
对于基于非参数记忆的 LLM，缓存的评估脚本和结果包含在中`<font style="color:rgb(15, 20, 25);">LLM.ipynb</font>`

+ 当前基于 GPT2，实验了组合推理数据，跑了 50w steps
+ 每隔 2000 steps 存下 ckpt，分别计算 train/test(ID)/test(OOD)的 Accuracy 

```plain
python eval_qa.py --dir <path_to_saved_checkpoints>
#python eval_qa.py --dir  output/composition.2000.200.18.0_0.1_8/
#python eval_qa.py --dir  output/comparison.1000.12.6_0.1_8/
```

```python
checkpoint-2000 | id_atomic: 0.007; ood_atomic: 0.001; train_inferred: 0.008; test_inferred_iid: 0.01; test_inferred_ood: 0.001
checkpoint-10000 | id_atomic: 0.553; ood_atomic: 0.005; train_inferred: 0.196; test_inferred_iid: 0.035; test_inferred_ood: 0.0
checkpoint-12000 | id_atomic: 0.965; ood_atomic: 0.017; train_inferred: 0.632; test_inferred_iid: 0.238; test_inferred_ood: 0.0
checkpoint-14000 | id_atomic: 0.999; ood_atomic: 0.075; train_inferred: 0.971; test_inferred_iid: 0.786; test_inferred_ood: 0.0
```

输出

![](./img/fa95b8c5ccf08ea2.png)

![](./img/b720cb837b900ebb.png)



### **Logit lens & Causal tracing**
```powershell
python causal_tracing_{comparison/composition}.py \
    --dataset <dataset_name> \
    --model_dir <your_dir> \
    --save_path <your_save_path> \
    --num_layer <number_layer_of_model> \
    --wd <weight_decay_used>

# Logit lens & Causal tracing
# device = torch.device('cuda:5')
python causal_tracing_composition.py \
    --dataset composition.2000.200.18.0 \
    --model_dir output \
    --save_path output/tracing.json \
    --num_layer 8 \
    --wd 0.1

python causal_tracing_comparison.py \
    --dataset comparison.1000.12.6 \
    --model_dir output \
    --save_path output/tracing.json \  # 改名
    --num_layer 8 \
    --wd 0.1
```

执行完毕会得到 tracing.json，存储了模型每层的 logit 结果以及跟 prediction 的因果强度 MMR

```yaml
['rank_before', 
'b_rank_pos1_1', 'r2_rank_pos2_1', 'b_rank_pos1_2', 'r2_rank_pos2_2', 'b_rank_pos1_3', 'r2_rank_pos2_3', 'b_rank_pos1_4', 'r2_rank_pos2_4', 'b_rank_pos1_5', 'r2_rank_pos2_5', 'b_rank_pos1_6', 'r2_rank_pos2_6', 'b_rank_pos1_7', 'r2_rank_pos2_7', 
'h_1', 'h_2', 'h_3', 'h_4', 'h_5', 'h_6', 'h_7', 
'r1_1', 'r1_2', 'r1_3', 'r1_4', 'r1_5', 'r1_6', 'r1_7', 
'r2_1', 'r2_2', 'r2_3', 'r2_4', 'r2_5', 'r2_6', 'r2_7']
```



最后跑下可视化 `<font style="color:rgb(15, 20, 25);">visualization.ipynb</font>` 获取**「内部因果结构 热力图」和「grokking 折线图」**

> 基于扰动实验来计算排名
>



组合推理实验-复现情况

![](./img/fd364c1732ca0a66.png)

![](./img/cb17bc496ae7c8ce.png)

比较推理实验-复现情况

![](./img/2fbcc0c7d80a9f9a.png)

![](./img/3a482937ae10810c.png)


