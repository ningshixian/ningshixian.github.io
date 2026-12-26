# Normalization

## 斜变量偏移问题
在机器学习领域中，有一个重要的假设：独立同分布假设，也就是假设训练数据和测试数据是满足相同分布的，否则在训练集上学习到的模型在测试集上的表现会比较差。而在深层神经网络的训练中，当中间神经层的前一层参数发生改变时，该层的输入分布也会发生改变，也就是存在[**内部协变量偏移问题（Internal Covariate Shift）**](https://blog.csdn.net/hxxjxw/article/details/124071106)，从而造成神经层的梯度消失，模型收敛过慢的问题。



## Normalization为什么有效？
说到底还是**为了防止“**[梯度弥散](https://www.zhihu.com/search?q=%E6%A2%AF%E5%BA%A6%E5%BC%A5%E6%95%A3&search_source=Entity&hybrid_search_source=Entity&hybrid_search_extra=%7B%22sourceType%22%3A%22answer%22%2C%22sourceId%22%3A85238569%7D)**”**，举一个简单的栗子： $0.9^{30}≈0.04$

Normalization 目标是解决 ICS 问题，做法就是“<u>减均值，除标准差</u>”，将数据 x 转换为标准正态分布。

$h=f(g⋅\frac{x−μ}{σ}+b)$

注意，为了尊重底层神经网络的学习结果，我们将标准化后的数据进行再平移和再缩放，使得每个神经元对应的输入范围是针对该神经元量身定制的一个确定范围（均值为 b 、方差为 $g^2$）。rescale 和 reshift 的参数都是可学习的，除了充分利用底层学习的能力，另一方面的重要意义在于保证获得非线性的表达能力。



## 主流 Normalization
![](../img/5610bdefbe333b19.png)

### Layer Normalization
层规范化 LN 是一种横向的规范化，**不是按维度应用，而是按数据点应用**。换句话说，LayerNorm 是分别对每个数据点进行归一化。此外，每个数据点的均值和方差在该层的所有隐藏单元（即神经元）上共享。

下面是计算一个数据点的均值和标准差的公式：

![](../img/4bc94d8f3386b432.png)

其中， $l$表示当前层， $H$为该层神经元个数， $i$枚举了该层所有的输入神经元。



**<mark>BatchNorm vs. LayerNorm</mark>**

<mark>BatchNorm认为相同维的特征具有相同分布，因此在特征维度上开展归一化操作，归一化的结果保持样本之间的可比较性。而LayerNorm认为每个样本内的特征具有相同分布，因此针对每一个样本进行归一化处理，保持相同样本内部不同对象的可比较性。</mark>

![](../img/675118b40b240b9f.png)



### [RMSNorm](https://link.zhihu.com/?target=https%3A//github.com/huggingface/transformers/blob/main/src/transformers/models/llama/modeling_llama.py%23L74)
RMSNorm（Root Mean Square Layer Normalization）仅基于输入特征的均方根值（RMS）进行规范化，**不计算均值偏移**。

对每个样本的特征向量 (x)，先计算均方根值（RMS），再做缩放：

$\text{RMSNorm}(x) = \frac{x}{\text{RMS}(x)} \odot \gamma, \quad \text{其中 } \text{RMS}(x) = \sqrt{\frac{1}{d}\sum_{i=1}^d x_i^2 + \epsilon}$

相较于 LayerNorm，它省略了减均值步骤，计算更高效且在多种 Transformer 架构中表现相近或更优。 

![](../img/289049cbd8761176.png)



## **Pre-Norm 更加稳定**
+ PostNorm → 将 Norm 放在 Attention/FFN 之<u>后</u> (原始 Transformer)
    - 公式： $x_{t+1} = \text{LayerNorm}(x_t + \text{SubLayer}(x_t))$
    - 每层梯度没有裸的保底项，都会被重新缩放和耦合，当层数很深时差异会被放大，导致训练不稳定
+ PreNorm → 将 Norm 放在 Attention/FFN 之<u>前 </u>(现代大模型)
    - 公式： $x_{t+1} = x_t + \text{SubLayer}(\text{RMSNorm}(x_t))$
    - <mark>可以保护主干通路不受影响，梯度至少都有一条直接通路可以往前传，避免梯度消失</mark>



![](../img/d0c74a1d548df677.png)



## Q&A
<details class="lake-collapse"><summary id="ub33f5ebc"><span class="ne-text" style="color: rgb(63, 63, 63); font-size: 16px">Transformer 为什么用 LayerNorm 不使用 BatchNorm？</span></summary><div class="ne-quote"><p id="ueb65eb7c" class="ne-p"><span class="ne-text" style="color: rgb(18, 18, 18); background-color: rgb(246, 246, 246); font-size: 16px">transformer 为什么使用 layer normalization，而不是其他的归一化方法？ - 佳雨的回答 - 知乎 https://www.zhihu.com/question/395811291/answer/1251829041</span></p></div><p id="ua9cd2b74" class="ne-p"><strong><span class="ne-text" style="color: rgb(63, 63, 63); font-size: 16px">为什么要归一化？</span></strong></p><p id="u28a3c45b" class="ne-p" style="text-align: justify"><span class="ne-text" style="color: rgb(63, 63, 63); font-size: 16px">使数据的分布稳定，降低数据的方差。将数据化成均值为0方差为1，防止落入激活函数饱和区，训练过程平稳</span></p><p id="u511be9e0" class="ne-p" style="text-align: justify"><span class="ne-text" style="color: rgb(63, 63, 63); font-size: 16px"></span></p><p id="u6adb784f" class="ne-p"><strong><span class="ne-text" style="font-size: 16px">为什么通常</span></strong><strong><span class="ne-text" style="color: #DF2A3F; font-size: 16px">“CV用BN，NLP用LN“</span></strong><strong><span class="ne-text" style="font-size: 16px">？</span></strong></p><p id="u6d2f2a41" class="ne-p"><span class="ne-text" style="font-size: 16px">简单点，其实深度学习里的正则化方法就是&quot;通过把一部分不重要的复杂信息损长掉，以此来降低拟合难度以及过拟合的风险，从而力速了模型的收敛&quot;。Normalization目的就是让分布稳定下来 (降低各维度数据的方差）。</span></p><p id="u6e7f767c" class="ne-p" style="text-align: center"><img src="../img/2b5d5e33cfb69323.png" width="443" title="" crop="0,0,1,1" id="sewdo" class="ne-image" style="font-size: 16px"></p><p id="u83ad4a29" class="ne-p" style="text-align: left"><span class="ne-text" style="color: rgb(63, 63, 63); font-size: 16px">针对 CV 和 NLP 两种问题，这里的三个维度表示的信息不同：</span></p><p id="ua63585f6" class="ne-p" style="text-align: center"><img src="../img/ab427a01334d6d28.png" width="1080" title="" crop="0,0,1,1" id="AhTDo" class="ne-image" style="font-size: 16px"></p><p id="u2de9ea58" class="ne-p"><strong><span class="ne-text" style="font-size: 16px">不同正则化方法的区别只是操作的信息维度不同，即选择损失信息的维度不同。 </span></strong></p><ul class="ne-ul"><li id="ue2f02351" data-lake-index-type="0"><span class="ne-text" style="font-size: 16px">在CV中常常使用BN，它是在 </span><span class="ne-text" style="color: rgb(1, 1, 1); font-size: 16px">C 维度上，对 (N, H, W) </span><span class="ne-text" style="font-size: 16px">维度进行了归一化，而Channel维度的信息原封不动。因为在CV应用场景中，</span><strong><span class="ne-text" style="color: #E8323C; font-size: 16px">图像数据一个 Channel 内的关联性比较大，不同 Channel 的信息需要保持差异性</span></strong><span class="ne-text" style="font-size: 16px">，如果对其进行归一化将会损失不同 channel 的差异信息。 </span></li><li id="uf02a2e68" data-lake-index-type="0"><span class="ne-text" style="font-size: 16px">而NLP是</span><span class="ne-text" style="color: rgb(1, 1, 1); font-size: 16px">在 N 维度上，对 (C, H, W) </span><span class="ne-text" style="font-size: 16px">维度进行了归一化。在 NLP 场景中，</span><strong><span class="ne-text" style="color: #E8323C; font-size: 16px">对于文本数据的一个 Batch ，样本自身的关联性比较大，而不同样本间关联性不大，需保持差异性</span></strong><span class="ne-text" style="font-size: 16px">，如果強行归一化会损失不同样本间的差异信息，所以就没在batch维度进行归一化，而是选择LN，只考虑句子内部维度的归一化。</span></li></ul><p id="u4844a789" class="ne-p"><span class="ne-text" style="font-size: 16px">总结一下：</span><strong><span class="ne-text" style="font-size: 16px">选择什么样的归一化方式，取决于你关注数据的哪部分信息。如果某个维度信息的差异性很重要，需要被拟合，那就别在那个维度进行归一化。</span></strong></p></details>
<details class="lake-collapse"><summary id="u33f5e1a9"><span class="ne-text" style="color: #DF2A3F; font-size: 16px">LLM 为何使用 PreNorm 代替 PostNorm？</span></summary><p id="ucb035932" class="ne-p"><strong><span class="ne-text" style="font-size: 16px">A：核心原因：Pre-Norm 极大地提升了训练的稳定性，让“深层模型”能够练得动。</span></strong></p><p id="ub70f07f0" class="ne-p"><span class="ne-text" style="font-size: 16px">为了保证千亿级参数模型训练不崩溃（挂一次就是几十万美金的算力浪费），业界几乎一致选择了牺牲一点点性能上限，去换取 </span><strong><span class="ne-text" style="font-size: 16px">PreNorm</span></strong><span class="ne-text" style="font-size: 16px"> 极高的训练稳定性。</span></p><h3 id="qZLlT"><span class="ne-text">为什么 Pre-Norm 更有优势？</span></h3><h4 id="SPFfO"><span class="ne-text">① 缓解梯度消失与爆炸（核心优势）</span></h4><ul class="ne-ul"><li id="ud0d12666" data-lake-index-type="0"><strong><span class="ne-text" style="font-size: 16px">Pre-Norm</span></strong></li></ul><pre data-language="python" id="E1kKa" class="ne-codeblock language-python"><code>x_{l+1} = x_l + F(LN(x_l))
∂x_{l+1} / ∂x_l = I + ∂F(LN(x_l)) / ∂x_l
# I → 梯度至少都有一条直接通路可以往前传，避免梯度消失</code></pre><ul class="ne-ul"><li id="u244ef9f4" data-lake-index-type="0"><strong><span class="ne-text" style="font-size: 16px">Post-Norm</span></strong></li></ul><pre data-language="python" id="BUk5y" class="ne-codeblock language-python"><code>x_{l+1} = LN(x_l + F(x_l))
∂x_{l+1} / ∂x_l = ∂LN(·(I + ∂F)
# 每层梯度没有裸的保底项，都会被重新缩放和耦合，当层数很深时差异会被放大</code></pre><h4 id="vn3rs"><span class="ne-text">② 允许更大的学习率 (LR)</span></h4><ul class="ne-ul"><li id="u84584039" data-lake-index-type="0"><strong><span class="ne-text" style="font-size: 16px">Post-Norm</span></strong><span class="ne-text" style="font-size: 16px"> 非常脆弱，训练初期如果学习率稍大，参数更新量过大会导致输出分布剧烈震荡，模型迅速崩盘（Output Divergence）。这也是为什么原始 Transformer 必须配合极其小心的 </span><code class="ne-code"><span class="ne-text" style="font-size: 16px">Warm-up</span></code><span class="ne-text" style="font-size: 16px"> 策略。</span></li><li id="uc8f7302d" data-lake-index-type="0"><strong><span class="ne-text" style="font-size: 16px">Pre-Norm</span></strong><span class="ne-text" style="font-size: 16px"> 对学习率不那么敏感，收敛更稳健，可以减少甚至在某些情况下取消复杂的 Warm-up 阶段。</span></li></ul></details>
<details class="lake-collapse"><summary id="u6d635abe"><span class="ne-text" style="color: #DF2A3F; font-size: 16px">为什么很多现代 LLM 是“Pre-Norm + RMSNorm”组合？</span></summary><p id="u3ab6c1a1" class="ne-p"><span class="ne-text" style="font-size: 16px">因为这俩组合起来正好满足大模型训练最核心的诉求：</span></p><ul class="ne-ul"><li id="ub0e9fec0" data-lake-index-type="0"><strong><span class="ne-text" style="font-size: 16px">Pre-Norm</span></strong><span class="ne-text" style="font-size: 16px">：保证深层训练稳定，梯度好传 </span></li><li id="uc65fa8f1" data-lake-index-type="0"><strong><span class="ne-text" style="font-size: 16px">RMSNorm</span></strong><span class="ne-text" style="font-size: 16px">：降低归一化开销，同时维持足够稳定的尺度控制 </span></li></ul><p id="uf374774d" class="ne-p"><span class="ne-text" style="font-size: 16px">所以现代配方就常见成这样：</span></p><pre data-language="python" id="sS5ym" class="ne-codeblock language-python"><code>x = x + Attention(RMSNorm(x))
x = x + MLP(RMSNorm(x))</code></pre></details>
<details class="lake-collapse"><summary id="u4867c2e1"><strong><span class="ne-text" style="color: #DF2A3F; font-size: 16px">为什么RMSNorm 不减均值效果反而好？</span></strong></summary><p id="u31700313" class="ne-p"><span class="ne-text" style="font-size: 16px">RMSNorm 更简单，只保留“尺度归一化”，</span><strong><span class="ne-text" style="font-size: 16px">不减均值</span></strong><span class="ne-text" style="font-size: 16px">。</span></p><p id="ubadfa818" class="ne-p"><span id="lRHx7" class="ne-math"><img src="../img/a3bbef7f968877cc.svg"></span></p><p id="ub6759e37" class="ne-p"><span class="ne-text">解释：</span></p><ol class="ne-ol"><li id="ud5e72a25" data-lake-index-type="0"><span class="ne-text">高维空间中，语义主要编码在向量方向上，RMSNorm 完整保留了原始特征向量的方向信息。</span></li><li id="u82d592a3" data-lake-index-type="0"><span class="ne-text">在 Pre-Norm 架构下，</span><strong><span class="ne-text">控制激活值的幅值（缩放不变性）才是稳定深层网络训练的真正核心</span></strong></li></ol><p id="ude03ad8c" class="ne-p"><span class="ne-text" style="font-size: 16px">于是 RMSNorm 就显得很香。</span></p></details>
