# Optimizer（Adam）

## **随机梯度下降 SGD**
Gradient Descent 每次计算梯度时利用所有的数据样本，其优点是这样计算的梯度较为准确，但缺点是计算量较大。随机梯度下降法（stochastic gradient descent，SGD）则是在每次迭代更新时，仅选择一个训练样本 $x^{(j)}$和标签 $y^{(j)}$去计算代价函数的梯度，然后更新参数：

![](../img/a38e86f16e22427e.png)

随机梯度下降法放弃了对梯度准确性的追求，每步仅随机采样一个样本来估计梯度，优点是**计算速度快，内存开销小**。但是由于每一步接收的信息量有限，随机梯度下降法对梯度的估计常常出现偏差，造成目标函数的**收敛不稳定（迭代方向变化很大），伴有剧烈波动，甚至出现不收敛的情况。**

在优化算法里，我们通常所说的 **stochastic gradient descent** 指的是**minibatch stochastic methods**，即每次计算梯度时利用一部分样本，其样本量是新引入的超参数batch size。



> 对于SGD，常常会遇到两个问题，一种情况是当遇到**局域极小值**或是**鞍点**时，梯度为零，SGD无法继续更新而卡在这一局域，如下图所示。
>
> ![](../img/c6bf1e900b13ed25.png)
>
> 还有一种是在不同的方向上曲率不同，而SGD过程会在曲率较高的方向上来回震荡，而在曲率较低的方向上进展缓慢（**山谷震荡**），如下图所示，不能选取最优路径达到极值点。
>
> ![](../img/8c6bb81e1d1212b3.png)
>
> 为了解决这些问题，不同的基于SGD的修正算法被提出，如以下常用的几种。
>



## 引入动量（Momentum）
为了解决 SGD 的震荡问题，我们可以为梯度引入一个“惯性”。 

Momentum 的优化公式如下：具体做法是<mark>给当前梯度加上一个比例因子为</mark> $\rho$<mark>的历史梯度向量</mark> $v$<mark>，使得</mark><mark>每一次的参数更新方向不仅取决于当前位置的梯度，还受到上一次参数更新方向的影响。</mark>Momentum 的优化公式如下：

![](../img/da6076471fd99c8a.png)

其中， $v_{t+1} \leftarrow \rho v_{t}+\nabla_{\theta} \mathcal{L}(\theta)$是动量项，它累积了过去所有梯度的指数加权平均值。  $\rho$是动量系数，通常设为 0.9。 原理：

+ 在梯度方向一致时， $v_t$会逐渐增大，加速收敛。
+ 在梯度方向反复变化（震荡）时，正负梯度会相互抵消，使得  减小，从而抑制震荡。



> 前面提到SGD算法存在<u>山谷震荡</u>和<u>鞍点停滞</u>的问题，在解决这两个问题之前。先做一个思维实验。我们分别想象一个纸团和铁球从山顶往下滚。
>
> + 假如遇到的是山谷地形。纸团由于质量小，在山谷中滚动过程中极易受到山壁弹力的影响，从而来回震荡，这有点类似于随机梯度下降法在梯度更新时的不稳定。而铁球由于自身质量大，在下降过程中受到山壁弹力的干扰小，从而平稳地滚到山底。
> + 假如遇到的是鞍点地形。纸团在进入平原时，由于质量小导致惯性也较小，容易停滞不前。而铁球由于自身惯性较大，在来到鞍点中心时，也有一定机会冲出去平坦的陷阱。
>
> 从上述情况综合看来，铁球由于自身质量较大，在下降过程中即便有受到其它方向的力，但是**惯性**却使得它的运动轨迹不易出现山谷震荡和鞍点停滞的情况。
>
> 
>
> 由此引入 **Momentum**，顾名思义，来自物理学中的动量概念，即我们用一个新的变量  $v$ 来记录之前的梯度变化的速度（**保留惯性**），其优势在于对于局域极小值或鞍点的情况，由于保持了原有的速度，模型可以继续更新。
>
> ![](../img/6ba2261fa1c1a512.png)
>
> 而对于不同方向的曲率不同的问题，由于其保持一定原有方向的速度，不会在曲率较大的山峰间进行剧烈波动，如下图蓝线所示：
>
> ![](../img/d885945fec62364b.png)
>
> 
>
> 回到前面介绍的铁球实验。沿着山谷向下的铁球，会同时受到沿坡道向下的力和左右山谷碰撞的力。由于<u>向下的力稳定不变，产生的动量不断累加，左右的弹力来回摇摆，动量在累积后相互抵消，从而减弱了铁球来回的震荡。</u>
>
> 
>
> 这里的动量法由于引入了惯性，所以它的参数轨迹类似铁球下山的轨迹。而随机梯度下降法则与纸团下山的轨迹类似，震荡不稳定。因此，相比较于随机梯度下降法，动量法收敛速度更快，收敛曲线也更稳定。
>



### 动量变体：Nestrov Momentum
+ **标准动量**：先计算当前位置的梯度，然后加上历史动量的“惯性”来共同决定更新方向。
+ **Nesterov 动量**：它有一个“向前看”的步骤。它首先按照历史动量的方向“预估”一下参数下一步会到达的位置，然后计算**那个未来位置**的梯度。最后用这个“未来梯度”来修正最终的更新方向。



**直观理解**：想象一下你从山坡上滚下一个球。

+ **标准动量**：球在当前位置感受坡度，然后结合自身速度决定下一步怎么滚。
+ **Nesterov 动量**：球先根据自身速度预判一下自己下一瞬间会滚到哪里，然后去感受那个“预判点”的坡度，再结合自身速度来修正方向。这使得它能更早地“察觉”到前方的坡度变化（比如上坡），从而提前减速，避免冲过头。



> [Nesterov, Y. 1983](http://mpawankumar.info/teaching/cdt-big-data/nesterov83.pdf) 提出的 NAG (Nesterov Accelerated Gradient) 就是这样一种赋予动量项前瞻能力的方法。Momentum 在时刻 t 的主要下降方向是由历史梯度（惯性）决定的，当前时刻的梯度权重较小，那不如先看看如果跟着惯性先走一步，那个时候外面的世界是怎祥的。也即在 Momentum 的基础上将当前时刻的梯度 $\nabla L(\theta_t)$换成下一时刻梯度 $\nabla L(\theta_t-\beta\nabla_{t-1})$，不用当前参数 θ 计算梯度而是用参数在未来大概率所处的位置来计算，我们就有了很强的预见能力：
>
> ![](../img/48adaccdeed0e96b.png)
>
> 以下图做示例进行图解。Momentum 方法会先计算当前梯度（图 4 中的小蓝色向量）然后跨一大步迈向更新后的累积梯度方向（大蓝色向量），而 NAG 会先往之前累积梯度的方向迈一大步（棕色向量），算下梯度然后做些修正（红色向量），二者结合实现完整的 NAG 更新（绿色向量）。这种有预见性的更新可以防止我们走得太快，加快了响应速度，[Bengio 等人，2012](https://arxiv.org/abs/1212.0901) 证实该方法可以显著增强 RNN 在许多任务上的性能。
>
> ![NAG 与 Momentum 更新](../img/6eada8fcf36c7339.png)
>



## 引入自适应学习率
当我们在对模型进行参数优化时，学习率的设定也是很重要的。如果学习率过小，训练时会耗费大量时间，过大会导致训练无法收敛。为了加快收敛速度，同时又提高求解精度，通常会采用衰减学习率的方案：一开始算法采用较大的学习率，在误差曲线平缓以后，减小学习率做出更精细的调整。

不同的参数可能需要不同的学习率。例如，出现频率低的特征对应的参数需要更大的学习率。Adagrad 和 RMSprop 就是这种思想的代表。

### Adagrad
AdaGrad 引入<mark>二阶动量</mark>来自适应地确定参数的学习率。

AdaGrad 会结合<mark>历史累计梯度的平方和</mark>（均方根）调整 $\theta$在时间步 $t$的通用学习率 $\alpha$。**原理：**累积的梯度越大（即参数变化越频繁），学习率 $\hat{\alpha}=\frac{\alpha}{\sqrt{r}+\delta}$ 就越小。这使得不频繁更新的参数获得更大的学习率，而频繁更新的参数学习率逐渐衰减。

![](../img/485b2148eb714a90.png)

这里 `r` 是一个对角矩阵，每个对角元素都是$\theta_i$截至时间步 t 时梯度的平方和，而$\delta$是防止除零的平滑项（一般量级在 $1e-8$）。有意思的地方在于，不取平方根算法性能会早好很多。



> + Adagrad 一大优点在于省去了手工调整学习率的麻烦，绝大多数实现都是选了默认值 0.01 后就扔那了。
> + Adagrad 的主要缺陷出在分母上的梯度平方和：随着时间步长“t”的增加，平方梯度的总和“r”会一直增加，这导致学习率“α”萎缩并最终变得微乎其微，最后可能会导致参数无法更新。
>
> ![](../img/4401f458c14cbee4.png)
>



### RMSprop
为了解决 Adagrad 学习率持续衰减导致后期训练困难的问题，RMSprop 引入了**指数移动加权平均**来代替简单的累积。

**原理： **RMSprop** **不累积全部历史梯度，只关心最近一段时间内的梯度平方，使得学习率不会无限衰减，更适合处理非凸优化问题。

![](../img/753b46fced0b3690.png)

这里$\rho$ 是一个衰减系数，让`r`每次都以一定的比例衰



> 为什么使用指数加权移动平均？
>
> ![](../img/8ecd715323ab930f.png)
>
> ![](../img/51fa109688d956f5.png)
>



### Adadelta
[Zeiler，2012](https://arxiv.org/abs/1212.5701) 提出的 Adadelta 是对 Adagrad 的拓展，希望“拯救”一下它那迅速单边减小的学习率。AdaDelta 除了<u>对二阶动量计算指数加权移动平均</u>以外（同上），还对当前时刻的梯度平方也计算一个指数加权移动平均 m，并用此值替换我们预先设置的学习率 𝛼，这样我们不再需要人工设置默认学习率了！

![](../img/8d305b47361dc9f1.png)



## Adam🔥（结合动量 + 自适应学习率）
<mark>Adam (Adaptive Moment Estimation) 结合了动量和自适应学习率的优点，是目前最常用的优化器。</mark>

Adam 涉及两个动量项：**一阶矩** $m_t$**（Momentum / 动量）和 二阶矩** $v_t$**（RMSProp / 自适应学习率）**



**核心更新公式**

设第 $t$ 步的纯任务梯度为 $g_t = \nabla_\theta \mathcal{L}$，学习率为 $\eta$：（超参数： $α$、 $β_1=0.9$、 $β_2=0.999$、 $ϵ=10^{-8}$）

1. 一阶动量（梯度的指数移动平均，管**动量/**方向，利用惯性球下山）：

$m_t=β_1⋅m_{t−1}+(1−β_1)⋅g_t$

2. 二阶动量（梯度平方的指数移动平均，管自适应步长/**学习率**）：

$v_t=β_2⋅v_{t−1}+(1−β_2)⋅g_{t}^2$

3. <mark>偏差修正</mark>（由于初始化阶段 $m_0=0、v_0=0 \$，防止训练初期向 0 偏置）：
    - 一阶动量偏差校正： $\hat{m}_t = \frac{m_t}{1 - \beta_1^t} \$
    - 二阶动量偏差校正： $\hat{v}_t = \frac{v_t}{1 - \beta_2^t} \$
4. <mark>参数更新</mark>：

$\theta_t = \theta_{t-1} - \eta \frac{\hat{m}_t}{\sqrt{\hat{v}_t} + \epsilon}$

_(注：若在更新末尾直接减去 _ $\eta \lambda \theta_{t-1}$_，即解耦权重衰减，便是大模型标配的 __**AdamW**__。)_

__

| ![Parameter update rule for Adam Optimizer](../img/41830d4de1a52c0f.png) | ![Bias Correction for Adam Optimizer](../img/62c04861c945c142.png) |
| :---: | --- |




### Rectified Adam
Rectified Adam 是一種改進Adam的方法，更精確來說，就是自動warmup版的Adam。

![](../img/47ea8dc8127575b5.png)



### 代码实现
```python
class AdamW:

    def __init__(
        self, params, lr=3e-4, betas=(0.9, 0.999), eps=1e-8, weight_decay=0.01
    ):
        self.params = params  # 参数字典列表: [{'param': W, 'grad': dW}, ...]
        self.lr = lr
        self.beta1, self.beta2 = betas
        self.eps = eps
        self.weight_decay = weight_decay
        self.t = 0
        self.m = [np.zeros_like(p['param']) for p in params]
        self.v = [np.zeros_like(p['param']) for p in params]

    def step(self):
        self.t += 1
        for i, p in enumerate(self.params):
            g = p['grad']
            # 1. 解耦权重衰减 (AdamW 核心)
            p['param'] -= self.lr * self.weight_decay * p['param']

            # 2. 更新一阶和二阶矩估计
            self.m[i] = self.beta1 * self.m[i] + (1 - self.beta1) * g
            self.v[i] = self.beta2 * self.v[i] + (1 - self.beta2) * (g**2)

            # 3. 偏差修正
            m_hat = self.m[i] / (1 - self.beta1**self.t)
            v_hat = self.v[i] / (1 - self.beta2**self.t)

            # 4. 更新参数
            p['param'] -= self.lr * m_hat / (np.sqrt(v_hat) + self.eps)

```



## AdamW🔥
AdamW（Adam with Decoupled Weight Decay，解耦权重衰减的 Adam）是目前大语言模型预训练与后训练（SFT/RLHF）中最标准的优化器。

它的核心贡献极其简单却致命关键：**修正了传统 Adam 中 L2 正则化与权重衰减（Weight Decay）混为一谈的数学错误，将权重衰减从自适应学习率缩放中“解耦”出来。**



**为什么 Adam 需要改成 AdamW？**

+ **普通 Adam 的问题（L2 正则混入梯度）：  
**在传统 SGD 里，“给 Loss 加 L2 惩罚项（ $\frac{\lambda}{2}\Vert{}\theta\Vert{}^2$）”和“每次更新直接把权重按比例缩小一点（ $\theta \leftarrow \theta - \eta \lambda \theta$）”在数学上是等价的。  
但在 Adam 里，梯度会被除以历史梯度平方根（ $\sqrt{v_t}$）。如果把 L2 正则项 $\lambda \theta$ 混进梯度里，梯度越大的参数（ $\sqrt{v_t}$ 大），其权重衰减反而被除得越小！这导致高频更新的大权重得不到有效约束，模型泛化能力变差。
+ **AdamW 的解法（彻底解耦）：  
**梯度归梯度（只算纯任务 Loss 的梯度，用来更新动量 $m_t$ 和自适应方差 $v_t$），衰减归衰减（在更新参数的最后一步，直接让参数 $\theta$ 乘以一个固定的衰减比例 $1 - \eta \lambda$），完全不经过 $\sqrt{v_t}$ 的缩放。



**核心更新公式对比**

设第 $t$ 步的纯任务梯度为 $g_t = \nabla_\theta \mathcal{L}_{\text{task} }(\theta_{t-1})$，学习率为 $\eta$，<u>权重衰减系数</u>为 $\lambda$：

> 常用设置：  $\lambda = 0.01$或  $0.001$， $\beta_1 = 0.9$， $\beta_2 = 0.999$
>

1. 一阶动量（梯度的指数移动平均，管方向）：

$m_t = \beta_1 m_{t-1} + (1 - \beta_1) g_t$

2. 二阶动量（梯度平方的指数移动平均，管自适应步长）：

$v_t = \beta_2 v_{t-1} + (1 - \beta_2) g_t^2$

3. 偏差修正（防止初期向 0 偏置）：

$\hat{m}_t = \frac{m_t}{1 - \beta_1^t}, \quad \hat{v}_t = \frac{v_t}{1 - \beta_2^t}$

4. <mark>参数更新（核心差异所在，</mark><mark>单独对权重进行衰减</mark><mark>）：</mark>

$\theta_t = \theta_{t-1} - \eta \left( \frac{\hat{m}_t}{\sqrt{\hat{v}_t} + \epsilon} + \underbrace{\lambda \theta_{t-1} }_{\text{独立于 }\sqrt{\hat{v}_t}\text{ 直接衰减} } \right)$

简单来说，AdamW 让权重衰减变得更纯粹、更有效，不会受到梯度历史（二阶矩 ）的影响。这在训练大型模型（如 Transformers）时，被证明能够带来更好的泛化性能和更稳定的训练过程。



![](../img/0bf31c86e15abedd.png)

[Adam优化器的最优超参数是β1=β2 ？](https://kexue.fm/archives/11593)

## Muon
Muon（基于牛顿-舒尔茨正交化的动量优化器）是近年来在大语言模型预训练中极具突破性的二阶近似优化器（由 Keller Jordan 等人提出，并在 Moonlight / Kimi K2 等模型中验证了显著的样本效率提升）。

它的核心洞察是：**神经网络中隐藏层的权重本质上是二维矩阵（线性变换算子），把矩阵拍扁成一维向量做逐元素（Element-wise）自适应缩放（如 AdamW）会破坏矩阵的几何结构；对梯度动量矩阵做“正交化”，才能让所有特征方向均衡学习。**



**Muon 到底做了什么？**

+ 传统优化器（SGD / AdamW）的局限： 梯度矩阵 $G$ 往往是“病态”的（少数几个主奇异值极大，绝大多数奇异值接近 0）。如果直接按梯度更新，权重只会在少数几个主导方向上疯狂移动，其余大量正交方向几乎学不到东西。
+ Muon 的做法： 先像普通动量 SGD 一样累积一阶动量矩阵 $M_t$，然后把 $M_t$ 强行投影成离它最近的半正交矩阵（Semi-Orthogonal Matrix）。
    - 在奇异值分解（SVD）视角下， $M_t = U \Sigma V^\top$，正交化就是把所有非零奇异值 $\Sigma$ 全部拉平为 $1$，只保留纯粹的旋转/映射方向 $U V^\top$！
    - 这样既抑制了梯度爆炸的主导方向，又放大了原本微弱的稀有特征方向，训练收敛速度（Token 效率）通常比 AdamW 快 1.5 倍 ~ 2 倍。



**核心更新公式与 Newton-Schulz 迭代**

设二维权重矩阵 $W \in \mathbb{R}^{m \times n}$，学习率为 $\eta$，动量系数为 $\mu$（常用 $0.95$）：

1. 计算 Nesterov 动量矩阵（1D 状态，省显存）：

$M_t = \mu M_{t-1} + G_t, \quad \tilde{M}_t = \mu M_t + G_t$

2. 用 Newton-Schulz 迭代近似求正交矩阵（无需昂贵的 SVD 分解）：  
先做 Frobenius 范数归一化保证收敛：

$X_{k+1} = a X_k + b (X_k X_k^\top) X_k + c (X_k X_k^\top)^2 X_k$

(其中系数如 (a, b, c) = (3.4445, -4.7750, 2.0315)经过专门优化，能以五次多项式极快地把[0, 1]区间内的奇异值全部推向 $1$)

3. 权重更新（含解耦权重衰减与尺度对齐）：

$W_t = W_{t-1} - \eta \left( \alpha \cdot X_K + \lambda W_{t-1} \right)$

(注：为兼容 AdamW 的超参习惯，工程上常引入维度缩放因子 $\alpha \propto \sqrt{\max(m, n)}$ 来匹配更新步长的 RMS 量级)



**为什么实战中必须“Muon + AdamW”混合使用？**

Muon 用一半的算力（FLOPs 只要 AdamW 的 52%），就能达到差不多的效果。规模法则实验里，不管模型多大，Muon 的损失曲线都压着 AdamW 走，尤其算力少时更明显。

一些实现，包括 Arcee 的 Trinity Large，选择混合方法：对隐藏层使用 muon，而对嵌入和输出层保留 AdamW。这个决定源于这些层表现出的不同优化动态——嵌入和输出投影受益于按参数的自适应学习率，而隐藏层从 muon 的矩阵级结构感知中获益更多。



**Muon 的缺陷**

但由于 muon 在矩阵级别操作，应用 NewtonSchulz 需要访问完整的梯度张量。一种方法使用**重叠轮询方案**，其中每个 rank 负责收集对应其索引的所有梯度矩阵并在本地应用 muon。由于 FSDP 期望分片的梯度/更新，每个 rank 都有其 muon 更新梯度的分片，然后优化器步骤可以正常进行。然而，这会在许多矩阵上发出大量重叠的集合通信，在大规模时会崩溃。

Prime 采用的替代方案基于**全对全集合通信**，它进行批量置换，以便每个 rank 暂时拥有其矩阵的完整梯度，运行 muon，然后批量置换回来。这可能需要填充，因为许多张量被打包到连续缓冲区中，这可能会改变预期的大小。然而，这需要更少的集合通信，扩展性更好。

基于 Muon，Kimi K2 引入了 _**MuonClip**_，一种防止注意力 logits 爆炸的稳定化技术，这是大规模训练中常见的失败模式。其他策略包括 [logit soft-cap](https://arxiv.org/abs/2408.00118)，它对 softmax 前的 logits 应用 $\tanh$ 裁剪，或 QK-norm，它对 QK 矩阵应用 LayerNorm。然而，这些会导致缩放点积爆炸（使边界太晚）和 logit soft-cap 中模型不稳定区域周围梯度扭曲的问题，以及 key 矩阵在推理期间不被物化（从潜在变量投影）。

对于每个注意力头 $h$，考虑 $\mathbf{Q}^h$、 $\mathbf{K}^h$ 和 $\mathbf{V}^h$（头 $h$ 的 query、key 和 value 矩阵）。对于批次 $B$ 和输入表示 $\mathbf{X}$，将**最大 logit** 定义为每个头的标量，作为 softmax 的最大输入：

$S_\text{max}^h = \frac1{\sqrt{d} } \max_{\mathbf{X} \in B} \max_{i, j} \mathbf{Q}_i^h \mathbf{K}_j^{h\top}$

其中 $d$ 是 query/key 向量的维度， $i$ 和 $j$ 索引序列中的位置， $\frac1{\sqrt{d} }$ 缩放因子匹配标准注意力缩放。设置 $S_\text{max} = \max_h S_\text{max}^h$（所有头的最大值）和目标阈值 $\tau$（控制裁剪何时激活的超参数）。想法是每当 $S_\text{max}^h$ 超过 $\tau$ 时重新缩放 $\mathbf{W}_k^h$ 和 $\mathbf{W}_q^h$（头 $h$ 的 key 和 query 投影权重矩阵）。此外， $\gamma=\min(1, \frac{\tau}{S_\text{max} })$（全局裁剪因子），一种方法是同时裁剪所有头：

$\mathbf{W}_q^h \leftarrow \gamma^\alpha \mathbf{W}_q^h \quad \mathbf{W}_k^h \leftarrow \gamma^{1-\alpha} \mathbf{W}_k^h$

其中 $\gamma$ 指数对 $\mathbf{Q}^h \mathbf{K}^{h\top}$ 强制乘法权重衰减；通常， $\alpha=0.5$ 以确保对 query 和 key 的等比例缩放。然而，并非所有头都表现出爆炸 logits，这促使基于 $\gamma_h = \min(1, \frac{\tau}{S_\text{max}^h})$ 的每头裁剪，这对 MHA 更直接但对 MLA 不太直接。MLA 的挑战是 key 从潜在变量投影而不是直接物化，因此裁剪必须应用于潜在到 key 的投影权重和潜在变量本身。他们仅在 $\mathbf{q}^C$ 和 $\mathbf{k}^C$（头特定组件）上应用裁剪，按 $\sqrt{\gamma_h}$ 缩放， $\mathbf{q}^R$（头特定旋转）按 $\gamma_h$ 缩放，以及 $\mathbf{Q}^R$（共享旋转）。除此之外，主 muon 算法被修改以匹配 Adam RMS 并启用权重衰减。对于每个权重 $\mathbf{W} \in \mathbb{R}^{n \times m}$：

$ \begin{align*}
g_t &\leftarrow \nabla_\theta \mathcal{L}_t(\theta_{t-1}) \\
B_t &\leftarrow \mu B_{t-1} + G_t \\
O_t &\leftarrow \text{NewtonSchulz5}(B_t) \cdot \sqrt{\max(n,m)} \cdot 0.2 \\
\theta_t &\leftarrow (1-\eta \lambda)\theta_{t-1} - \eta O_t
\end{align*} $

其中 $n$ 和 $m$ 是权重矩阵 $\mathbf{W}$ 的维度， $\sqrt{\max(n,m)} \cdot 0.2$ 是适应矩阵大小的更新幅度的缩放因子（匹配 Adam 的 RMS 缩放行为），其他符号遵循标准 Muon 算法中的相同定义。权重衰减项 $(1-\eta \lambda)$ 在梯度更新之前乘法应用。

![](../img/e18e5f958d3d8ecb.png)

**图 6**：左：9B 激活、53B 总计 MoE 的中等规模训练运行，注意力 logits 快速发散。右：KimiK2 使用 MuonClip 和  $\tau=100$ 的最大 logits，最大 logits 最终在约 30% 的训练步骤后衰减到稳定范围。来自 [Kimi K2](https://arxiv.org/pdf/2507.20534)。


