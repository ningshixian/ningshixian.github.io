# 5 DPO

> [https://iclr-blogposts.github.io/2024/blog/rlhf-without-rl/](https://iclr-blogposts.github.io/2024/blog/rlhf-without-rl/)
>
> [人人都能看懂的DPO数学原理 - 猛猿的文章](https://zhuanlan.zhihu.com/p/721073733)
>
> [RL 学习笔记 #13 直接偏好优化（DPO）理论](https://hwcoder.top/RL-Note-13#dpo-%E5%AE%9E%E7%8E%B0%E7%BB%86%E8%8A%82)
>

## 直接偏好优化 (DPO)：绕过奖励模型
DPO 的核心贡献在于其深刻的理论洞察：它巧妙地证明了，在 RLHF 框架下那个**带有 KL 散度约束的奖励最大化目标，可以被等价地转换成一个简单的、直接在偏好数据上进行优化的分类问题**。

这一转换的意义是颠覆性的。它意味着研究人员**可以完全绕过显式奖励模型的训练和复杂的强化学习循环**，这两个恰恰是 RLHF 中最昂贵和最不稳定的环节。DPO 将对齐问题重新定义为一个最大似然估计问题，其损失函数的形式类似于一个简单的二元交叉熵损失，直接对成对的偏好数据进行操作，<mark>把对齐问题转为监督/判别式优化</mark>。

![](../img/ecdf1583482428b8.png)

凭借其理论上的优雅和实践上的简洁，DPO 迅速获得了业界的广泛关注和采纳。它极大地降低了模型对齐的门槛，使得那些不具备大规模 RL 训练能力的研究团队也能够有效地进行偏好微调。**DPO 更稳定、更轻量，并且更容易实现**，成为了后 RLHF 时代第一个真正意义上的“爆款”算法。

> DPO 在训练的时候不再需要同时跑 4 个模型（reward model, ref model, critic, actor），而是只用跑 actor 和 ref 2 个模型，甚至由于不再在线采数据，ref model 的输出可以预先存下来，训练的时候重复使用。极大地节省了显存占用。
>

然而，DPO 的迅速崛起并非仅仅因为它在性能上超越了 RLHF，更深层次的原因在于它解决了当时业界最痛的工程问题。RLHF 复杂的系统架构和不稳定的训练过程带来了巨大的工程摩擦，而 DPO 的核心价值主张正是戏剧性地减少了这种摩擦。它提供了一个更接近“端到端”的解决方案，提高了研发效率和实验的可复现性。可以说，DPO 的成功首先是工程上的成功。它为业界提供了一个足够好、足够简单的工具，解决了燃眉之急。而正是这种广泛的应用，才使其内在的、更深层次的局限性逐渐暴露出来，从而催生了下一代算法的演进。



![](../img/11e98385ed98ce5a.png)



### 理论证明
> [DPO 是如何简化 RLHF 的](https://zhuanlan.zhihu.com/p/671780768) - 朱小霖的文章 - 知乎
>
> [人人都能看懂的DPO数学原理](https://zhuanlan.zhihu.com/p/721073733) - 猛猿
>
> [RL 学习笔记 #13 直接偏好优化（DPO）理论](https://hwcoder.top/RL-Note-13#dpo-%E7%90%86%E8%AE%BA%E6%8E%A8%E5%AF%BC)
>

:::warning
**DPO的推导过程完整总结**

1. 首先，定义一个 RL 优化目标。我们希望找到目标最大化的模型 $\pi_{\theta}$

**** $\max_{\pi_\theta} \mathbb{E}_{x \sim \mathcal{D}, y \sim \pi_\theta(y|x)}\left[r_{\phi}(x, y) - \beta \mathbb{D}_{\mathrm{KL} }(\pi_\theta(y | x) \parallel \pi_{\text{ref} }(y | x))\right]$

2. 然后，我们从这个目标函数出发，**找到** $\pi$ **的显式解（也就是在<u>任意固定</u>的奖励函数r的基础上最优的）**：

$\pi^*(y \mid x)=\frac{1}{Z(x)} \pi_{\mathrm{ref} }(y \mid x) e^{r_\phi(x,y)/\beta}$

3. 从最优策略 $\pi^*$中反推出隐式奖励函数 r∗ :

$r_{\phi}(x, y)=\beta \log \frac{\pi^*(y \mid x)}{\pi_{\mathrm{ref} }(y \mid x)}+\beta \log Z(x)$

4. 最后，把这个**重参数化的奖励**代入奖励模型的训练优化目标中，就可以一步到位训练对齐模型。

 $\max_{r_{\phi} }\left\{\mathbb{E}_{(x,y_{\mathrm{win} },y_{\mathrm{loss} })\sim\mathcal{D} }\left[\log\sigma\left(r_{\phi}(x,y_{\mathrm{win} })-r_{\phi}(x,y_{\mathrm{loss} })\right)\right]\right\}$

$\max_{π_{θ} } \mathbb{E}_{(x,y_{win},y_{loss}) \sim \mathcal{D} } \left[ \log \sigma (\beta (\log \frac{\pi_\theta(y_w|x)}{\pi_{ref}(y_w|x)} - \log \frac{\pi_\theta(y_l|x)}{\pi_{ref}(y_l|x)})) \right]$

:::



RLHF-PPO 一般会分 2 步:

+ 第一步是训练 reward model。训练数据是同一个 prompt 的 2 个回答，提供标注哪个回答更好，reward model 会去优化如下的 loss：  
 $\max_{r_{\phi} }\left\{\mathbb{E}_{(x,y_{\mathrm{win} },y_{\mathrm{loss} })\sim\mathcal{D} }\left[\log\sigma\left(r_{\phi}(x,y_{\mathrm{win} })-r_{\phi}(x,y_{\mathrm{loss} })\right)\right]\right\}$  
其中  $r_{\phi}$ 就是 reward model 用来给回答打分。 $\mathcal{D}$是训练数据集， $x$是 prompt， $y_{\mathrm{win} },y_{\mathrm{loss} }$分别是好的回答和不好的回答。也就是说，要尽可能让好的回答的得分比不好的回答高，拉大他们之间的差别。
+ 第二步是用 RL 算法来对齐偏好。优化目标（即KL约束下的奖励最大化）：**  
** $\max_{\pi_\theta} \mathbb{E}_{x \sim \mathcal{D}, y \sim \pi_\theta(y|x)}\left[r_{\phi}(x, y) - \beta \mathbb{D}_{\mathrm{KL} }(\pi_\theta(y | x) \parallel \pi_{\text{ref} }(y | x))\right]$  
即在与参考模型的 KL 散度约束下，最大化由奖励模型 $r_{\phi}$评定的期望奖励；  
其中 $\pi_{\theta}$ 是我们在训练的 LLM，$\pi_{ref}$是参考模型，$\beta$是控制 KL 散度$\mathbb{D}_{\mathrm{KL} }$惩罚强度的超参数（一般默认使用`β = 0.1`）。这个 loss 意思是希望 LLM 输出的回答的评分能尽可能高，同时不要偏离 ref 太多，保证它还能正常做回答，不要训成一个评分很高但是回答乱码的东西。



DPO 的作者们意识到，上述 RL 优化目标是有显式解的。因为：

![](../img/f6580d192d8e90e7.png)



根据这里的分母，我们人为定义一个**配分函数**（让分布的概率和等于 1）：

$Z(x) = \sum_{y} \pi_{\mathrm{ref} }(y \mid x) e^{r_\phi(x,y)/\beta}$

以及构造一个新的概率分布（最优策略分布）：

$\pi^*(y \mid x)=\frac{1}{Z(x)} \pi_{\mathrm{ref} }(y \mid x) e^{r_\phi(x,y)/\beta}$

那么上式变成了：

![](../img/c89ebe39a7f4013b.png)



> 配分函数 $Z(x)$中的 $∑y$ 表示在给定某个 Prompt x 的前提下，参考模型可能生成的所有 y，因此有 $\sum _{y} \pi_{\mathrm{ref} }(y \mid x)=1$。由这个定义可知， $Z(x)$是关于 x 的函数，且和我们准备优化的模型 $π$没有关系。
>
> 暂时可以理解这个式子是为了跟分母对齐而凑出来的归一化因子，但实际上这种配分函数在逆强化学习、离线强化学习中大量存在，涉及到比较麻烦的理论推导，这里就不展开解释了。
>



**建立策略到偏好的映射**

<mark>“由于 KL 散度只有在两个分布相等时才达到最小，这意味着 RLHF 训练的理论最优策略分布即为</mark> $\pi^*$<mark>。”</mark>

另一个角度来说，由 $\pi^*$的公式，我们相当于是得到了 $r_{\phi}$和 $\pi^*$的关系，那么是否可以把训练 $r_{\phi}$转化成直接去训练 $\pi^*$呢？

DPO的关键一步是**逆向操作**：它不再试图先学习一个奖励函数 ，然后再用它来优化策略 ，而是假设语言模型本身就可以隐式地定义一个奖励函数。这一理念后来被精炼地总结为“Your Language Model is Secretly a Reward Model”。通过重新整理上述公式，从最优策略 $\pi^*$中反推出隐式奖励函数 r∗ :

$r_{\phi}(x, y)=\beta \log \frac{\pi^*(y \mid x)}{\pi_{\mathrm{ref} }(y \mid x)}+\beta \log Z(x)$

这个**奖励函数的重参数化**是DPO理论的基石。它建立了一个从策略空间到奖励空间的直接映射。

既然有了 $r_{\phi}⟺\pi^*$这层映射关系，我们上面推导出的**重参数化的奖励** 代入奖励模型的训练优化目标中去，从而实现「**<mark>明面上训练奖励模型，实际上却一步到位训练出了对齐模型</mark>**」！

![](../img/b1aa84998c596225.png)

有了这个只依赖于策略的偏好概率表达式，DPO就可以直接为策略模型 $\pi_{\theta}$构建一个**最大似然目标**：

$\max_{π_{θ} } \mathbb{E}_{(x,y_{win},y_{loss}) \sim \mathcal{D} } \left[ \log \sigma (\beta (\log \frac{\pi_\theta(y_w|x)}{\pi_{ref}(y_w|x)} - \log \frac{\pi_\theta(y_l|x)}{\pi_{ref}(y_l|x)})) \right]$

这就是 DPO 的 loss。<mark>通过极大似然估计，</mark><mark>将</mark><mark> </mark><mark>PPO </mark><mark>优化目标转化为</mark><mark>一个二元交叉熵损失。</mark><mark>通过一个简单的分类目标来优化最能满足偏好的策略，拟合一个隐式奖励模型，避免显式奖励模型的偏差。</mark>



### 损失梯度推导
链式法则求<mark>梯度</mark>可以得到：

$\nabla_\theta \mathcal{L}= -\beta \mathbb{E}_{\left(x, y_w, y_l\right) \sim D}[\underbrace{\sigma\left(\hat{r}_\theta\left(x, y_l\right)-\hat{r}_\theta\left(x, y_w\right)\right)}_{\text {higher weight when reward estimate is wrong } }[\underbrace{\nabla_\theta \log \pi\left(y_w \mid x\right)}_{\text {increase likelihood of } y_w}-\underbrace{\nabla_\theta \log \pi\left(y_l \mid x\right)}_{\text {decrease likelihood of } y_l}]]$

隐式奖励差异对参数更新幅度的影响

+ DPO的梯度更新旨在**增加**优质回答的概率，同时**减少**劣质回答的概率。
+ 其中，梯度公式的第一项是一个**动态系数** $\sigma(l−w)$——> 表示优质和劣质回答的隐式奖励差异。
    - 当隐式奖励估计正确时，参数更新幅度较小
    - 当隐式奖励估计错误时，会用更大的幅度去纠正策略模型

![](../img/bc05c12e00eefd5c.png)

综上，DPO的更新机制本质上是在策略和人类偏好之间不断调整，使 $\pi_{\theta}$生成的结果逐渐接近人类期望。



### DPO训练流程
DPO 的训练流程在实践中非常直观，主要包含以下几个要素:

+ **数据要求**: DPO 的核心输入是一个静态的、离线的偏好数据集。数据集中的每一条样本都包含三个部分:一个提示(prompt)、一个被人类偏好的“获胜”回答(chosen response, )，以及一个不被偏好的“落败”回答(rejected response, )。
+ **需要加载2个模型（策略模型和参考模型 ），参考模型的作用**: 尽管 DPO 摆脱了奖励模型和评论家模型，但它仍然需要一个冻结的参考模型 。这个参考模型通常就是 SFT 阶段结束后的模型。它的作用是作为锚点，计算 KL 散度惩罚，确保优化后的策略  不会与一个安全、可靠的初始分布偏离太远，从而保持模型的通用语言能力和生成质量。

DPO的整体训练流程如图所示（**蓝色**色块代表偏好数据对中的“优质回答” 及其对应的中间计算结果；**粉色**色块代表偏好数据对中的“劣质回答” 及其对应的中间计算结果）。 

![](../img/3043fb92afd16a46.png)



### β参数对DPO的影响
DPO 的数学推导源自于带 KL 惩罚的强化学习目标。在最大化奖励的同时，不让模型偏离参考模型太远。其中，**超参数 Beta** 便是惩罚项的权重系数**，通常在 0.1 到 0.5 之间**。

该参数控制着训练激进/保守程度，在<u>满足偏好</u>和<u>保持模型不偏离原始状态</u>之间进行取舍。

+ $\beta$越小**（趋近于 0）：** KL 惩罚项变得微不足道。模型为了最大化奖励 r，可以随意偏离 $π_{ref}$。这就导致模型“忽略”参考模型，疯狂追求高奖励（甚至可能导致 Reward Hacking，即生成乱码但奖励很高）。
+ $\beta$越大，KL 惩罚项主导了整个公式。为了让总分最大，模型必须让 KL 散度尽可能小，也就是强迫 $π$紧贴着 $π_{ref}$。模型变得非常“保守”，不敢轻易改变概率分布。

![](../img/3d9468cd21252f72.png)



## DPO 的优势
1. **极简性**：省去了奖励模型的训练和 PPO 复杂的 Actor-Critic 架构。
2. **效率高**：由于不需要在线采样（Experience Replay），训练速度通常比 PPO 快数倍。
3. **确定性**：不再有 PPO 中常见的“奖励值震荡”或“策略崩溃”问题。

## DPO 局限性（作为工程师需要关注的坑）
### 问题一：对数据噪声极度敏感
**痛点：** DPO 是直接在偏好数据上计算 Loss。如果数据标注错了（例如标注员手滑，把差的标成了好的），DPO 会强迫模型去学这个错误，导致模型“三观尽碎”。 相比之下，PPO 有一个 Reward Model，它通常是一个拟合出来的分数，对个别错误样本有一定的平滑（鲁棒）作用。

**改进方案：**

1. Margin Filtering（剔除分差过小的数据），使用一个 sota 模型来给正/负样本打分 [-1,1]，计算二者的差值。过滤和保留差值大于设定阈值的样本对。

### 问题二：分布偏移与过拟合
痛点：由于训练数据是由模型 $\pi_{ref}$采样得到的，随着训练step的增加，和 $\pi_{ref}$的偏移也会越来越大，此时的训练数据可能已经不符合当前策略模型的分布了，而此时计算的reward可能也是有偏的。这可能也是 DPO 训练容易过拟合的原因。

**改进方案：**

1. Iterative DPO：从Offline→Online，每次都用模型生成一批数据，并交给 RM 打分后跑 DPO；

### 问题三：概率降低问题 (Likelihood Displacement)
痛点：

DPO 的目标是最大化 $\log \frac{\pi(y_w)}{\pi_{ref}(y_w)} - \log \frac{\pi(y_l)}{\pi_{ref}(y_l)}$。

为了拉大这个差值，模型可以有两种手段：

1. 提高 $y_w$的概率（我们想要的）。
2. **疯狂降低** $y_l$**的概率**，同时对 $y_w$的概率保持不变甚至稍微降低（只要 $y_l$降得更多，差值依然变大）。

**后果：** 模型可能为了避免犯错，变得不敢说话，或者破坏了语言模型的连贯性，导致输出变得支离破碎。

**改进方案：**

1. IPO：给目标添了一个正则化项 $\frac{1}{2\beta}$，直接约束 $y_w$和 $y_l$的差距不要无限拉大，而是接近某个预设值
2. 在 DPO Loss 之外，加一项标准的 SFT Loss（只针对 $y_w$）。

### 问题四：长度偏差**（Length Bias）**
痛点：当前很多工作都发现DPO后的模型输出会明显比DPO前更长，而且随着数据量增加或训练step/epoch/轮次的增加会越训越长。

原因分析：DPO 的隐式奖励为 $r = \beta \sum (\log \pi_{\theta}(y_t) - \log \pi_{ref}(y_t))$，奖励值是基于序列的**对数概率总和**计算的。由于长句子的对数概率累加项更多，累加得到的总分（即隐含奖励）就会更高，模型往往会发现一个“作弊”路径：只要把回答写得更长，就能获得更高的奖励分。

**改进方案：**

1. 一个简单的方法是在构造 DPO 数据对 $(y_w,y_l)$时，刻意避免 $y_w$显著长于 $y_l$的样本，或者在 Loss 中加入显式的长度惩罚项（Length Penalty term），而不是直接除以长度。
2. `SimPO` 的做法：Length Normalization：   
将隐含奖励除以序列长度 $L$，从“总分制”改为“平均分制”。模型必须通过提高回答的质量（即每个 Token 的准确性）而非堆砌字数来获取高分。这使得 SimPO 生成的回复更加简洁、高效。

$\bar{r}(x, y) = \frac{\beta}{|y|} \sum_{i=1}^{|y|} (\log \pi_\theta(y_i | x, y_{<i})-\log \pi_{ref}(y_i | x, y_{<i}))$

+ 由于从 `sum→mean`，等价于变相修改了$β→\frac{β}{L}$，会导致长文本的约束力失效，进而引发训练不稳定。模型会倾向于在长文本上大幅偏离 Reference Model 以“欺骗”出更高的 Reward，导致梯度爆炸或模型输出崩坏（输出乱码或重复）。所以必须大幅增加**超参数 **_**β**_** **`**0.1→2**`，抵消除以$L$带来的数值缩放，**保证在不同长度样本间的一致性。**



## RLHF与DPO的训练架构对比
核心区别：

![](../img/3a95f9622ad15367.png)



**适用范围受限 **对于需要复杂策略或长期规划的任务（如多步骤推理），DPO的效果可能弱于基于强化学习的RLHF，因为其偏好学习偏向「安全回答」。此外，其标注方式也注定其只能用于**偏好关系简单且静态**的任务（如文本风格迁移、简单对话生成）。



### DPO Loss 简易实现
> [RL 学习笔记 #13 直接偏好优化（DPO）理论 - DPO简易实现](https://hwcoder.top/RL-Note-13#dpo-loss-%E7%AE%80%E6%98%93%E5%AE%9E%E7%8E%B0)
>

在原论文实现过程中，一般默认使用`β = 0.1`，批次大小为`bs =  64`，并采用`RMSprop`优化器，学习率为`1e - 6`，同时学习率会在最初的150步内从0线性增加到1e - 6。对于总结任务，通常会使用`β = 0.5`，而其他参数保持不变。

$\max_{π_{θ} } \mathbb{E}_{(x,y_{win},y_{loss}) \sim \mathcal{D} } \left[ \log \sigma (\beta (\log \frac{\pi_\theta(y_w|x)}{\pi_{ref}(y_w|x)} - \log \frac{\pi_\theta(y_l|x)}{\pi_{ref}(y_l|x)})) \right]$

```python
import torch.nn.functional as F

def dpo_loss(pi_logps, ref_logps, yw_idxs, yl_idxs, beta):
    """
    计算DPO（Direct Preference Optimization）损失和奖励
    
    参数说明：
    pi_logps:   策略模型（待优化模型）的log概率，形状为 (B,)，B是批量大小
    ref_logps:  参考模型（固定模型）的log概率，形状为 (B,)
    yw_idxs:    偏好完成的索引（优选答案），形状为 (T,)，每个元素在 [0, B-1] 之间
    yl_idxs:    非偏好完成的索引（非优选答案），形状为 (T,)
    beta:       控制KL惩罚强度的温度参数
    
    每个 (yw_idxs[i], yl_idxs[i]) 对表示一个偏好对
    """
    
    # 从策略模型中提取优选和非优选的 log 概率
    # 结果形状均为 (T,)
    pi_yw_logps = pi_logps[yw_idxs]  # 策略模型对优选答案的 log 概率
    pi_yl_logps = pi_logps[yl_idxs]  # 策略模型对非优选答案的 log 概率
    
    # 从参考模型中提取对应的 log 概率
    ref_yw_logps = ref_logps[yw_idxs]  # 参考模型对优选答案的 log 概率
    ref_yl_logps = ref_logps[yl_idxs]  # 参考模型对非优选答案的 log 概率
    
    # 计算策略模型和参考模型的 log 概率比（logits 差）
    pi_logratios = pi_yw_logps - pi_yl_logps  # 策略模型的优选 vs 非优选概率比的对数
    ref_logratios = ref_yw_logps - ref_yl_logps  # 参考模型的对应概率比
    
    # 计算DPO损失（核心公式）
    # 公式等效于 -log σ(beta * (策略比值 - 参考比值))
    losses = -F.logsigmoid(beta * (pi_logratios - ref_logratios))
    
    # 计算奖励信号（用于监控训练过程，不影响梯度）
    # 奖励 = beta * (策略模型logp - 参考模型logp)
    # detach() 使参考模型的梯度不反向传播
    rewards = beta * (pi_logps - ref_logps).detach()
    
    return losses, rewards
```



## 补充：DPO变体（KTO/SimPO/ORPO）
### <mark>KTO</mark><mark>原理：免去偏好对数据</mark>
DPO 需要一个配对偏好对 （x,y_w,y_l）的数据集，其中注释者根据一组标准（如有用性或有害性）标记哪个响应更好。在实践中，创建这些数据集是一项耗时且成本高昂的工作。

ContextualAI 最近提出了一个有趣的替代方案，称为 [Kahneman-Tversky Optimisation （KTO），](https://github.com/ContextualAI/HALOs/blob/main/assets/report.pdf)它借鉴了心理学中的**前景理论**（Prospect Theory），该理论认为人类对损失比对收益更为敏感。KTO将这个理论应用到模型对齐中。它不直接最大化偏好(如和DPO)，而是直接最大化一个基于前景理论构建的"效用函数"(Utility Function)。

它只需要"好/坏"的二元反馈数据，无需成对偏好比较。KTO通过非对称地处理正面和负面反馈来优化策略，使其更能反映人类的这种非对称偏好 ([Preference Tuning LLMs with Direct Preference Optimization Methods](https://huggingface.co/blog/pref-tuning))。



**KTO 损失函数：**

$L_{KTO}=\mathbb{E}_{x\sim D}[\lambda_y-v(x,y)]$

+ 关键组件解析：
    - 隐含奖励:  $r(x,y)=log \frac{\pi_{\theta}(y|x)}{\pi_{ref}(y|x)}$，量化模型改进幅度；
    - 参考点： $z_0=\mathbb{E}_{x\sim D}{[D_{KL}(\pi_{\theta}(y|x)|| \pi_{ref}(y|x))]}$，模拟人类的基准对比；
        * 以模型与参考模型的KL散度为基准，模拟人类"对收益/损失"的判断习惯，避免绝对价值判断的偏差。若 $r_{\theta}>z_0$，则 y 的效用高于模型平均水平；反之则低于。
    - 价值函数 → 用sigmoid 函数替代了多项式函数，贴合人类的损失感知；

$v(x,y)=\begin{cases} \lambda_d\sigma(\beta(r(x,y)-z_0)) & if y\sim y_d|x \ \lambda_u\sigma(\beta(z_0-r(x,y)) & other \end{cases}$

        * 引入风险规避系数 $\beta$：控制模型对收益/损失的敏感程度，平衡模型探索与参考模型约束--β越大，价值函数饱和越快,模型对"收益"越保守、对"损失"越激进。
        * 分离损失规避系数 $\lambda$：用 $\lambda_d$(可取输出)和 $\lambda_u$(不可取输出) 处理数据不平衡，灵活调整正负样本的权重。



### <mark>SimPO</mark><mark>：进一步丢弃参考模型</mark>
尽管DPO极大简化了RLHF流程，但仍存在两个核心问题:

+ 隐式奖励在训练和推理时存在差异，以及**参考模型依赖性**：
    - 需维护一个冻结的参考模型(SFT checkpoint)，增加了计算和内存成本
    - 若SFT模型质量较差，会限制DPO上限("garbage in, garbage out")
    - 多阶段训练耦合性强，不利于迭代
+ **缺乏显式质量控制**：DPO仅要求  $\log\pi_\theta(y_w)>\log\pi_\theta(y_l)$，但不约束差距大小，可能导致模型"勉强选对"而非"显著更好"。

SimPO的设计动机正是为了解决上述两点:

+ 通过消去  $\pi_{ref}$，实现单模型端到端优化；
+ 通过引入 $\gamma>0$，强制拉开正负样本的 log-prob 差距，提升生成结果的绝对质量。



实验表明，在相同数据集上，SimPO可达到与DPO相当甚至更优的性能。它之所以能在不依赖参考模型的情况下表现优异，主要归功于以下三个核心机制：

![](../img/488461719f36f395.png)

**1. 长度归一化（Length Normalization）：根治“冗长偏见”**

在 DPO 中，奖励值是基于序列的**对数概率总和**计算的。由于长句子的对数概率累加项更多，模型往往会发现一个“作弊”路径：只要把回答写得更长，就能获得更高的奖励分。这就是所谓的 **Verbosity Bias（冗长偏见）**。

+ SimPO 的做法： 它将奖励函数(隐式) 定义为序列中每个 Token 的<u>平均对数似然</u>。 $r_{SimPO}(x, y) = \frac{\beta}{|y|} \sum_{i=1}^{|y|} \log \pi_\theta(y_i | x, y_{<i})$
+ **效果：** 这种长度归一化使得奖励值与序列长度解耦——**对长度偏见的控制**。模型必须通过提高回答的**质量**（即每个 Token 的准确性）而非堆砌字数来获取高分。这使得 SimPO 生成的回复更加简洁、高效。
+ 一般情况下β设置在 2.0 - 2.5 之间， $\gamma$设置在 0.5 - 1.5 之间，但在某些特定模型或数据集上可能需要进一步微调。

**2. 引入目标奖励边际（Target Reward Margin）：确保区分度**

DPO 依赖于参考模型（Reference Model）作为“锚点”，防止模型在优化过程中偏离预训练分布太远。如果直接去掉参考模型，训练很容易变得不稳定，或者导致模型对胜选（Winning）和败选（Losing）答案的区分度不够。

+ SimPO 的做法： 它引入了一个预设的边际参数 $\gamma$（Margin）。

$\mathcal{L}_{SimPO} = -\log \sigma \left( r_{SimPO}(x, y_w) - r_{SimPO}(x, y_l) - \gamma \right)$

+ **效果：** 这个 $\gamma$强制要求模型：不仅要让  $y_w$的得分高于 $y_l$，而且至少要高出 $\gamma$这么多。
    - 当两者差距小于 $\gamma$时，损失函数会持续施加压力，迫使模型拉大差距。
    - <mark>这种显式的边际约束替代了 DPO 中参考模型起到的正则化作用，保证了模型在没有参照物的情况下依然能学习到稳健的偏好边界。</mark>

**3. 训练与推理的目标一致性**

在传统的 DPO 中，训练优化的是对数比例（Log Ratio），但在推理阶段，我们通常使用模型生成的对数概率或平均对数概率进行解码。

+ **一致性：** SimPO 的奖励函数形式与推理阶段的解码指标（如长度归一化后的得分）在数学形式上是完全统一的。这种**训练即推理**的一致性，使得模型在对齐训练中习得的偏好能更直接地转化为主观评价中的胜率提升。



### [<mark>ORPO</mark>](https://arxiv.org/abs/2403.07691)<mark>：结合 SFT 和 DPO</mark>
简单来说，ORPO 将传统的 **“SFT（有监督微调）”** 和 **“偏好对齐（如 DPO/RLHF）”** 两个阶段**合二为一**，在一个步骤中同时完成指令遵循和偏好学习。ORPO 可以达到 DPO 的效果，且**不需要参考模型（Reference Model）。**

**ORPO 的创新在于：** 它认为 SFT 阶段虽然能提高生成概率，但无法区分“好回答”和“坏回答”（因为它只学习好回答）。ORPO 直接在 SFT 的过程中加入了一个惩罚项，让模型在学习说话的同时，学会拒绝错误的回答。

**技术原理：**ORPO 的损失函数（Loss Function）由两部分组成，直接相加：

$L_{ORPO}=L_{SFT}+λ⋅L_{OR}$

1. 第一部分：SFT Loss (保留生成能力)
    - 使用标准的 SFT 损失函数（Negative Log-Likelihood）。最大化“好回答”的生成概率。
2. 第二部分：Odds Ratio (OR) Loss (引入偏好区分)
    - 它计算生成“好回答”与“坏回答”的**赔率比（Odds Ratio）**。迫使模型在生成“好回答”时的概率（Odds）远远大于生成“坏回答”的概率。
    - 如果模型对“坏回答”的生成概率过高，LOR_LOR_ 就会变大，从而惩罚模型。这使得模型在学习 SFT 的同时，不仅知道什么是对的，还明确知道什么是错的。



## 参考
+ [RL 学习笔记 #13 直接偏好优化（DPO）理论](https://hwcoder.top/RL-Note-13) ✔
+ 猛猿老师的文章：[人人都能看懂的 DPO 数学原理](https://mp.weixin.qq.com/s/c_qkRj7cxzHGIR_3oqnkHA)


