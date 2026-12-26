# GSPO

Qwen团队刚刚发布的除了升级版的思考模型 Qwen3-235B-A22B，还发了一篇有关其模型后训练算法的论文，提出了GRPO 的升级版算法：GSPO （已被合并到huggingface的TRL库里）

+ 论文地址：[https://arxiv.org/abs/2507.18071](https://arxiv.org/abs/2507.18071)
+ NVIDIA 的研究员Xin Dong的一篇对GRPO/GSPO介绍的博文：[网页链接](https://simonxin.com/blogs/llm_reasoning_materials/index.html)
+ NetMind.AI Qwen3 模型提出的 GSPO 算法进行了详尽的介绍与分析：[博客](https://blog.netmind.ai/article/Qwen_Team_Proposes_GSPO_for_Qwen3%2C_Claims_DeepSeek's_GRPO_is_Ill-Posed)



最近 Qwen 的研究表明，使用 GRPO 训练大语言模型时存在严重的稳定性问题，往往会导致模型不可逆地崩溃。他们认为 DeepSeek 的 GPRO 方法存在一些严重问题：

+ 在每个 token 级别应用重要性采样，会在长序列中**积累高方差，导致训练不稳定**。
+ 这一问题在 专家混合模型（Mixture-of-Experts, MoE） 中尤为严重，因为** token 级别的路由变化会加剧不稳定性**。

为了解决这些问题并训练其最新的 Qwen3 系列模型，Qwen 团队提出了一种新的强化学习算法 —— **<mark>组序列策略优化（Group Sequence Policy Optimization, GSPO）</mark>**<mark>。</mark>



---



## GRPO 的根本问题：「逐 token 重要性采样」的不稳定性
Qwen 团队指出，GRPO 的不稳定性源于其对 token 级重要性采样权重的错误使用。在强化学习中，重要性采样（Importance Sampling）用于校正行为策略（即用于收集训练数据的策略）与目标策略（当前正在优化的策略）之间的差异。

当两者不一致时，重要性采样通过为已有数据样本赋予权重，使其更能代表当前希望优化的目标策略，从而提高训练的稳定性与有效性。

在大语言模型（LLMs）的训练中，强化学习常常会复用旧策略生成的响应，以节省计算资源，这属于典型的**「离策略」（off-policy）**训练场景。重要性采样正是用于缓解这种策略不匹配带来的影响，并帮助稳定训练过程。

然而，GRPO 将重要性采样的权重应用在每一个 token 上，而非整个生成的序列。这种做法会带来显著的方差，并在生成较长序列时造成「误差积累」与「训练不稳定性」。

从形式上讲，GRPO 是在每一个 token 的生成步骤上单独计算重要性权重的：

![](../img/3b34a0bc7e2195df.png)

Qwen 团队指出，当在训练目标中应用此类重要性权重时，<mark>由于每个 token 的比值是独立计算的，会导致</mark>**<mark>高方差的累积</mark>**<mark>，从而破坏梯度稳定性，最终引发模型崩溃。</mark>

同时，这种做法会将高方差噪声引入训练梯度中，尤其在长序列上呈现累积效应，并且在存在「裁剪机制」时，这种不稳定性问题会进一步加剧。



---

## GSPO 改进**：「序列级重要性采样」**
那么，GSPO 是如何解决上述问题的呢？

正如其名称所暗示的，GSPO 的核心在于将重要性采样从** token 级转移至序列级**，其重要性比值基于整个序列的似然度计算：

![](../img/71b15d140f556828.png)

这种采样权重的设计自然地缓解了逐 token 方差的累积问题，从而显著提升了训练过程的稳定性。  




:::warning
NVIDIA 的研究员Xin Dong的一篇对GRPO/GSPO介绍的博文：[网页链接](https://simonxin.com/blogs/llm_reasoning_materials/index.html)

:::

下面，具体看看 **token→sequence** 的细节！

在 GRPO 中，我们通过以下方式缩放每个 token 的梯度： $\frac{1}{\pi_{\theta_\text{old} }(y_{i,t}|x,y_{i,<t})}$，根据上述分析，这可能会有问题。一个简单的解决方法是使用平均 $\frac{1}{\pi_{\theta_\text{old} }(y_{i,t}|x,y_{i,<t})}$遍历该序列中的所有标记。（我们不要假设平均值一定是算术平均值。）



如果我们忽略优势和裁剪函数，GRPO 的损失是：

$\mathcal{J}_{\text{GRPO} } = \frac{1}{|y_i|}\sum_{t=1}^{|y_i|} \frac{\pi_\theta(y_{i,t}|x,y_{i,<t})}{\pi_{\theta_\text{old} }(y_{i,t}|x,y_{i,<t})}$

GSPO [ [Zheng et al., 2025](https://arxiv.org/pdf/2507.18071) ] 将其修改为：

$\begin{aligned}     \mathcal{J}_{\text{GSPO} } &= \left(\frac{\pi_\theta(y_i|x)}{\pi_{\theta_\text{old} }(y_i|x)}\right)^{\frac{1}{|y_i|} } \     & = \left(\frac{\Pi_{t=1}^{|y_i|} \pi_\theta(y_{i,t}|x,y_{i,<t})}{\Pi_{t=1}^{|y_i|} \pi_{\theta_\text{old} }(y_{i,t}|x,y_{i,<t})}\right)^{\frac{1}{|y_i|} } \     & = \exp\left(\frac{1}{|y_i|}\log\left(     \frac{\Pi_{t=1}^{|y_i|} \pi_\theta(y_{i,t}|x,y_{i,<t})}{\Pi_{t=1}^{|y_i|} \pi_{\theta_\text{old} }(y_{i,t}|x,y_{i,<t})}     \right)\right) \     & = \exp\left(\frac{1}{|y_i|} \sum_{t=1}^{|y_i|} \log\left(     \frac{ \pi_\theta(y_{i,t}|x,y_{i,<t})}{ \pi_{\theta_\text{old} }(y_{i,t}|x,y_{i,<t})}     \right)\right)     \end{aligned}$

通过比较GRPO和GSPO的损失，我们可以看出：

+ GRPO正在**计算** $\frac{\pi_\theta(y_{i,t}|x,y_{i,<t})}{\pi_{\theta_\text{old} }(y_{i,t}|x,y_{i,<t})}$的**算数平均。**
+ GSPO正在**计算** $\frac{\pi_\theta(y_{i,t}|x,y_{i,<t})}{\pi_{\theta_\text{old} }(y_{i,t}|x,y_{i,<t})}$的**几何平均。**

与算术平均值相比，<mark>几何平均值对极端异常值的敏感度较低。</mark>



> 为了理解这一点，我们来看一个更简单的例子，并练习一些高中数学知识！
>
> 假设我们有算术平均损失和几何平均损失 $\frac{f_\theta(x_i)}{a_i}$在哪里 ai 是一个正标量：
>
> $\begin{aligned} \mathcal{L}_\text{ari} &= \frac{1}{N} \sum_{i=1}^N \frac{f_\theta(x_i)}{a_i} \ \mathcal{L}_\text{geo} &= \exp\left(\frac{1}{N} \sum_{i=1}^N \log\left(\frac{f_\theta(x_i)}{a_i}\right)\right) = \frac{\left({\Pi_{i=1}^N f_\theta(x_i)}\right)^{1/N} }{\left({\Pi_{i=1}^N a_i}\right)^{1/N} }  \end{aligned}$
>
> 两个损失的梯度为：
>
> $\begin{aligned} \nabla \mathcal{L}_\text{ari} &= \frac{1}{N} \sum_{i=1}^N \left( \frac{\nabla_\theta f_\theta(x_i)}{a_i} \right) \ \nabla \mathcal{L}_\text{geo} &= \mathcal{L}_\text{geo} \cdot \frac{1}{N} \sum_{i=1}^N  \left(\frac{\nabla_\theta f_\theta(x_i)}{f_\theta(x_i)}\right) \ &= \frac{\left({\Pi_{i=1}^N f_\theta(x_i)}\right)^{1/N} }{\left({\Pi_{i=1}^N a_i}\right)^{1/N} } \cdot \frac{1}{N} \sum_{i=1}^N  \left(\frac{\nabla_\theta f_\theta(x_i)}{f_\theta(x_i)}\right) \ \end{aligned}$
>
> 我们可以清楚地看到：
>
> + 在**算术平均**损失中，梯度是各个梯度的加权平均值，其中权重为 $\frac{1}{a_i}$。
> + 在**几何平均**损失中，梯度是各个梯度的加权平均值，其中权重为 $\frac{\left({\Pi_{i=1}^N f_\theta(x_i)}\right)^{1/N} }{\left({\Pi_{i=1}^N a_i}\right)^{1/N} } \cdot \frac{1}{f_\theta(x_i)}$。
>
> 或者
>
> $\begin{aligned} \nabla \mathcal{L}_\text{ari} &=  \frac{1}{N} \sum_{i=1}^N \left( \frac{f_\theta(x_i)}{a_i} \cdot \nabla_\theta \log f_\theta(x_i) \right) \ \nabla \mathcal{L}_\text{geo}  &= \frac{\left({\Pi_{i=1}^N f_\theta(x_i)}\right)^{1/N} }{\left({\Pi_{i=1}^N a_i}\right)^{1/N} } \cdot \frac{1}{N} \sum_{i=1}^N  \left(\nabla_\theta \log f_\theta(x_i)\right) \end{aligned}$
>
> 我们可以清楚地看到：
>
> + 在**算术平均**损失中，梯度是各个对**数**梯度的加权平均值，其中权重为 $\frac{f_\theta(x_i)}{a_i}$。
> + **在几何平均**损失中，梯度是各个对**数**梯度的加权平均值，其中权重全部相同： $\frac{\left({\Pi_{i=1}^N f_\theta(x_i)}\right)^{1/N} }{\left({\Pi_{i=1}^N a_i}\right)^{1/N} }$。
>



<mark>GSPO 的真正损失是：</mark>

![](../img/7d96713a2ba88a48.png)

群序列策略优化，Zheng 等人，2025



当我们将 GRPO 和 GSPO 的梯度放在一起时，我们可以看到：

![](../img/c2676acc2e9c2c70.png)

群序列策略优化，Zheng 等人，2025

![](../img/4a051b9adef2427e.png)

群序列策略优化，Zheng 等人，2025

在 GSPO 中，序列中的所有 token 共享相同的缩放因子 $\left(\frac{\pi_\theta(y_i|x)}{\pi_{\theta_\text{old} }(y_i|x)}\right)^{\frac{1}{|y_i|} }$。



## 总结
1. 作者发现GRPO的 Token 级重要性权重在大 batch 下可能会失效，无法发挥预期的分布校正作用。相反，它会给训练引入高方差噪声梯度，这种梯度会在长序列中累积，且会因裁剪机制而加剧。最终导致模型训崩....
2. 作者认为GRPO 的目标设定不合理，其优化目标单元应与奖励的计算单元相匹配。由于奖励是给予整个序列的，但在Token级别应用off-policy校正似乎存在问题。
3. 因此，<u>GSPO 将 GRPO 的 Token 级重要性采样改为序列级 Sequence likelihood</u>  
（这里我一开始以为解决了Dr.GRPO提到的**响应级别长度偏差**问题，读了原 paper 发现不是😂）


