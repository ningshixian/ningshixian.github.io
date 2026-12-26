# 激活函数→SwiGLU

> 激活函数总结 介绍了 DL 时代常用的激活函数，激活函数是神经网络中非线性的来源，需要具备【非线性】、【可维性】、【单调性】等性质。
>

当前主流大模型使用的激活函数主要有四类，分别是 **ReLU，GeLU、Swish**，本文依次介绍他们的异同。

![](../img/3bf6cce0d1dd6848.png)

## 背景
> 苏剑林. (Oct. 26, 2017). 《浅谈神经网络中激活函数的设计 》[Blog post]. Retrieved from [https://spaces.ac.cn/archives/4647](https://spaces.ac.cn/archives/4647)
>

标准的 FFN 一般有一个升维度和降维度的过程，一共有两个权重矩阵，用公式表示为

$FFN(W_1,W_2,x)=ReLU(xW_1) · W_2$

其中 x shape 是$(b,s,h)$，w1 shape 是$(h,4h)$，w2 shape 是$(4h,h)$ w1 是升维（up），w2 是降维(down)。`<font style="color:rgb(60, 60, 67);">ReLU</font>` 是一个激活函数（Transfromers原版）

$ReLU(x) = max(0, x)$

这是个分段线性函数，显然其导数在正半轴为1，负半轴为0，这样它在整个实数域上有一半的空间是不饱和的。相比之下，sigmoid函数几乎全部区域都是饱和的（饱和区间占比趋于1，饱和的定义是导数很接近0）。

ReLu是分段线性函数，它的非线性性很弱，因此网络一般要做得很深。但这正好迎合了我们的需求，因为在同样效果的前提下，往往深度比宽度更重要，更深的模型泛化能力更好。所以自从有了Relu激活函数，各种很深的模型都被提出来了，一个标志性的事件是应该是VGG模型和它在ImageNet上取得的成功，至于后来的发展就不详细说了。



## Relu变体1：GELU
论文[《Gaussian Error Linear Units (GELUs)》](https://arxiv.org/pdf/1606.08415.pdf)于 2016 年提出了GELU，这是ReLU的平滑版本。

GELU 引入了随机正则的思想，函数定义为：（BERT 用的比较多）

$GELU(x) = xP(X ≤ x) = xΦ(x)$



其中 $Φ(x)$是标准正态分布的累计分布函数，可通过以下两种形式近似计算：

$\begin{equation}x\Phi(x)\approx x\sigma(1.702 x)\end{equation}$

$\begin{equation}x\Phi(x)\approx \frac{1}{2} x \left[1 + \tanh\left(\sqrt{\frac{2}{\pi} }\left(x + 0.044715 x^3\right)\right)\right]\end{equation}$

近似计算分析详细可以参见苏神的文章，[GELU的两个初等函数近似是怎么来的](https://spaces.ac.cn/archives/7309)



这是一个处处可微的非线性函数，其图像如下：

![](../img/7c7fd94e1a9e8a0f.png)



## Relu变体2：Swish
> 苏剑林. (Oct. 26, 2017). 《浅谈神经网络中激活函数的设计 》[Blog post]. Retrieved from [https://spaces.ac.cn/archives/4647](https://spaces.ac.cn/archives/4647)
>

尽管ReLu的战绩很辉煌，但也有人觉得**ReLu函数还有一半区域饱和**是一个很大的不足......

Google 于 2017 年在论文《Swish: a Self-Gated Activation Function》提出了Swish，这也是对带有非零负值梯度的ReLU平滑版本。

$swish(x)=x⋅σ(\beta x)=\frac{x}{1+e^{−\beta x} }$

其中 $β$ 是一个超参数，当 $β=1$ 时，Swish 就变成了 SiLU (Sigmoid Linear Unit)，大多数框架的默认实现（如 PyTorch 的 `<font style="color:rgb(60, 60, 67);">nn.SiLU()</font>`）使用的是 β=1 的固定版本。

因此如果采用 swish 激活函数，FFN 的公式变成了

$FFN(W_1,W_2,x) = Swish(xW_1) \cdot W_2$

共有两个可学习的矩阵，其中  $w_1,(h,4h)$是升维矩阵， $w_2,(4h,h)$ 是降低维度的矩阵。



其图像如下：

![](../img/301ae08b5862fd94.png)

Swish函数曲线 (β=1)



团队的测试结果表明该函数在很多模型都优于ReLu。

**Swish在原点附近不是饱和的，只有负半轴远离原点区域才是饱和的，而ReLu在原点附近也有一半的空间是饱和的。而我们在训练模型时，一般采用的初始化参数是均匀初始化或者正态分布初始化，不管是哪种初始化，其均值一般都是0，也就是说，初始化的参数有一半处于ReLu的饱和区域，这使得刚开始时就有一半的参数没有利用上。特别是由于诸如BN之类的策略，输出都自动近似满足均值为0的正态分布，因此这些情况都有一半的参数位于ReLu的饱和区。相比之下，Swish好一点，因为它在负半轴也有一定的不饱和区，所以参数的利用率更大。**



## Relu变体3：GLU
> 苏剑林. (Oct. 26, 2017). 《浅谈神经网络中激活函数的设计 》[Blog post]. Retrieved from [https://spaces.ac.cn/archives/4647](https://spaces.ac.cn/archives/4647)
>

GLU（Gated Linear Units）其实不算是一种激活函数，而是一种神经网络层。它是一个线性变换后面接门控机制的结构。

$glu(x) = (W_1x+b_1)⊗σ(W_2x+b_2)$

其中 $\sigma$为sigmoid函数， $⊗$为逐元素乘。通过使用其他的激活函数我们就能够得到GLU的各种变体了。比如说现在LLM中常用的**SwiGLU其实就是采用Swish作为激活函数的GLU变体**

$swiGLU(x) = (W_1x+b_1)⊗swish(W_2x+b_2)$



GLU各个token之间没有进行交互，也就是矩阵_**U**_,_**V**_ 的每一行都是独立运算的。为了补充这点不足，加入Attention矩阵来融合token之间的信息，实现Attention和FFN的一个简单而自然的融合，也即 **GAU（Gated Attention Unit，门控注意力单元）。**GAU示意图及其伪代码：

![](../img/7b0cd88210bfcc5e.png)



## SwiGLU = Swish+GLU
SwiGLU 其实就是把GLU的门控函数变成了 Swish 激活函数，使门控更平滑、梯度更稳定，有助于加速训练收敛并提升下游任务表现。 

![](../img/476cfb8a5953232e.png)

![](../img/cb018d71f639d04f.png)



此时，采用 SwishGLU 的FFN层（去掉 bias 部分）可表示如下：

$FFN(W_1,W_2,W_3,x)=W_2\cdot(W_1x\otimes Swish(W_3x))$

而我们都知道 FFN 是一个升高维度，然后降低维度的过程，因此可以写成，W2 是一个降低维度的参数，W1 是升高维度的过程，而 W3 是一个 Gate 需要用到的参数矩阵。

$FFN(w_{up},w_{down},w_{gate})=w_{down}\cdot(w_{up}x\otimes\mathrm{Swish}(w_{gate}x))$

其中一共有三个可训练的参数矩阵，如果想要实现总参数  $8h^2$（标准FFN 的 $w_{up},w_{down}$分别是 $(h,4h),(4h,h)$），那么每一个参数矩阵的大小应该是 $\frac{8h^2}{3}$，因此 $w_{up},w_{gate}$的shape应该是 $(h,\frac{8h}{3})$， $w_{down}$的 shape 是 $(\frac{8h}{3}, h)$。



### [带有 swishGLU 的 FFN 代码实现](https://yuanchaofa.com/llms-zero-to-hero/activate-function-from-relu-gelu-to-swishglu.html#_3-%E5%B8%A6%E6%9C%89-swishglu-%E7%9A%84-ffn-%E4%BB%A3%E7%A0%81%E5%AE%9E%E7%8E%B0)
```python
import torch
import torch.nn.functional as F

class FeedForward(nn.Module):
    def __init__(self, dim: int, hidden_dim: int, multiple_of: int, dropout: float):
        super().__init__()
        
        mid_dim = int(8 * hidden_dim / 3)
        # multiple_of：make SwiGLU hidden layer size multiple of large power of 2
        mid_dim = multiple_of * ((mid_dim + multiple_of - 1) // multiple_of)
        # multiple_of 一般设置为 256， LLaMA 和 GPT等模型
        
        self.up = nn.Linear(hidden_dim, mid_dim, bias=False)
        self.down = nn.Linear(mid_dim, hidden_dim, bias=False)
        self.gate = nn.Linear(hidden_dim, mid_dim, bias=False)
        self.dropout = nn.Dropout(dropout)

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        # F.silu函数为β=1的Swish函数
        out = self.down(F.silu(self.gate(x)) * self.up(x))
        return self.dropout(out)
```

注意，在 LLM (大语言模型) 架构中，multiple_of 是一个用于优化计算效率的参数，通常设置为 256 或其他 2 的幂次方数（如 128、512 等），最终让 `<font style="color:rgb(60, 60, 67);">mid_dim</font>` 调整为 `<font style="color:rgb(60, 60, 67);">multiple_of</font>` 的整数倍。这样做有几个原因：

1. 硬件优化：现代 GPU/TPU 在处理 2 的幂次方大小的张量时效率最高
2. 内存对齐：确保内存对齐可以提高计算速度
3. 并行计算效率：某些并行计算操作在处理规整的数字时效率更高

  

