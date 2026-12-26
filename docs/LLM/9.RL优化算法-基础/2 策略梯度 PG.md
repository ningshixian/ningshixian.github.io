# 2 策略梯度 PG

:::warning
“强化学习的目标是找到一种最优的行为策略，使智能体获得最优的奖励。**策略梯度**方法直接针对策略进行建模和优化。” - Lilian Weng

:::

:::warning
**策略梯度**是强化学习众多算法的理论**基石**。例如，PPO算法、GRPO算法、DPG算法以及基于Actor-Critic架构的众多算法都建立于策略梯度之上。

:::



## 一、RL 核心矛盾：不可导的奖励信号
RL 的目标是“期望累计奖励”最大化，

$\max_\theta \mathbb{E}_{\tau \sim \pi_\theta} [R(\tau)]$

$\max_\theta \sum_\tau P(\tau|\pi_\theta)R(\tau)$

但这个奖励 R 通常是不可导的，**根据链式法则：**

$\frac{\partial R}{\partial\theta}=\underbrace{\frac{\partial R}{\partial a} }_{\text{断点}1}\cdot\underbrace{\frac{\partial a}{\partial P} }_{\text{断点}2}\cdot\frac{\partial P}{\partial\mathrm{Logits} }\cdot\frac{\partial\mathrm{Logits} }{\partial\theta}$

**<mark>问题：</mark>**<mark>动作的采样是一个离散的过程，切断了从 Reward 回传到神经网络参数的梯度通路。我们无法计算“如果概率微调一点点，奖励会变多少”。</mark>



## 二、破局方案：策略梯度 (Policy Gradient)
策略梯度（Policy Gradient）算法巧妙地绕过了这个断点。<mark>它不再试图计算“动作对奖励的导数”，而是利用</mark>**<mark>对数导数技巧（Log-Derivative Trick）</mark>**<mark>改变了优化目标：“对产生动作的概率求导，并用奖励的大小来加权”。</mark>

> 虽然奖励 _R_ 对参数 _θ_ 不可导，但模型生成某个动作的概率 $P(action∣θ)$ 是可导的！
>

+ **核心逻辑**：我们不再计算$\frac{∂_R}{∂_θ}$（这是做不到的），而是计算**期望奖励的梯度，**最简单的形式（策略梯度 Policy Gradient）如下：我们尝试计算$J(θ)$这个目标相对于策略参数 `<font style="color:rgb(54, 55, 55);">θ</font>` 的梯度，我们可以推导出以下公式：

![](../img/3bcc360c742a5653.jpeg)

+ 请注意这个公式发生了什么神奇的变化：
    1. $R(a)$**变成了系数**：奖励 R 不再是被求导的对象，它变成了一个**标量权重**。我们不需要知道 R 对 a 的导数，只需要知道 R 的数值大小。
    2. **求导对象变成了 ** $log⁡P(a∣θ)$ 是神经网络直接输出的概率（经过 Log），这是**完全连续、可导**的！
    3. **采样变成了数据源**：采样操作不再阻断梯度，而是变成了**提供数据 (a,R) 的手段**。
+ **直觉**：
    - **被阻断的思路（Model-Based / Pathwise Derivative）**：
        * 我想微调参数 _θ_ → 导致动作 _a_ 发生微小位移 → 导致奖励 _R_ 增加。
        * **失败原因**：动作 _a_ 是离散的，不能发生“微小位移”。
    - **策略梯度的思路（REINFORCE）**：
        * 我观察到动作 _a_ 拿到了高分 _R_。
        * 我不关心动作 _a_ 怎么变，我只关心**产生动作 **_**a**_** 的概率** $P(a)$。
        * **成功原因**：概率 _P_(_a_) 是连续的浮点数，可以随意微调。



## 三、<mark>对数导数技巧（Log-derivative Trick）</mark>
> 深入基本策略梯度（Vanilla Policy Gradient）的推导细节。
>

$\nabla_\theta J(\pi_\theta)$这个梯度可以用来更新策略。需要注意的是，因为上式中期望 $\mathbb{E}$的下标是 $\pi_{\theta}$，所以策略梯度算法为在线策略（on-policy）算法，即必须使用当前策略采样得到的数据来计算梯度。

另外，推导过程中唯一复杂的步骤是「**对数导数技巧（Log-derivative Trick）**」的妙用：<mark>将期望的梯度转化为梯度的期望。</mark>

![](../img/7727e5ae081263f7.png)



## 四、PG 用于策略更新的过程
Policy Gradient 优化的流程如下：（也就是数据收集和模型更新的循环）

![](../img/939e750f50c972bb.png)

**<mark>1 数据收集：</mark>**actor $\pi(\theta)$在进行训练之前，会先与环境进行交互，采集多组完整的状态序列用于训练。

+ $\text{train data}:\{\tau^1,\tau^2,...,\tau^N\}, \; \tau_i=\{s_1,a_1,...,s_T,a_T\}$
+ 某一回合Trajectory中， $\tau_i=\{s_1,a_1,...,s_T,a_T\}$发生的几率为：

$p_{\theta}(\tau)=p(s_1)·p_{\theta}(a_1|s_1)p(a_2|s_1,a_1)·p_{\theta}(a_2|s_2)p(s_3|s_2,a_2)...$

**<mark>2 模型更新：</mark>通过调整参数** $\theta$**，使得预期奖励收益** $J(\theta)$**最大化。** 具体的更新步骤如下：

第一步：计算策略梯度 (Calculate Gradient)

由于无法直接对奖励求导，我们直接通过采样轨迹来估算梯度：

$\nabla_\theta J(\theta) \approx \frac{1}{N} \sum_{i=1}^N \left( \sum_{t=0}^T \nabla_\theta \log \pi_\theta(a_{i,t}|s_{i,t}) \right) R(\tau_i)$

    - $N$：采集的轨迹数量（Batch Size）。
    - $R(\tau_i)$：第 $i$条轨迹的总奖励。
    - $\nabla_\theta \log \pi_\theta(a_{i,t}|s_{i,t})$：在时刻 $t$，模型预测该动作的对数概率关于参数的梯度。

第二步：梯度上升 (Gradient Ascent)

由于我们要**最大化**奖励，因此使用梯度上升法更新模型参数： $\theta \leftarrow \theta + \alpha \nabla_\theta J(\theta)$

第三步：更新逻辑

    - 如果轨迹 $\tau$的总奖励 $R(\tau)$为**正**，梯度更新会**增大**该轨迹中所有动作发生的概率。
    - 如果 $R(\tau)$为**负**或较低，更新则会**抑制**这些动作。



## 五、VPG 算法的局限：高方差
> 理解为什么 VPG 在大语言模型（LLM）等复杂场景中表现不佳。
>

<mark>VPG 表达式很直接，但它存在几个显著问题：</mark>

+ **高方差**：虽然我们计算出的梯度在数学期望上是正确的（无偏估计），但在实际训练中，单次采样得到的梯度值波动巨大，极不稳定。
+ 没有机制来防止对策略进行大规模、可能造成不稳定的更新。



`**高方差的原因分析**`

在 VPG 中，我们通常使用 REINFORCE 算法来估计策略梯度。其梯度的估计公式为：

$\nabla_{\theta} J(\theta) = \mathbb{E}_{\tau \sim \pi_{\theta} } \left[ \sum_{t=0}^{T} \nabla_{\theta} \log \pi_{\theta}(a_t|s_t) G_t \right]$

其中 $G_t = \sum_{k=t}^{T} \gamma^{k-t} r_k$ 是从时间步 $t$开始的**累积回报（Return）**。

高方差主要源于以下几个方面：

1. **动作选择的随机性**，以及**累积效应**：随着轨迹 $\tau$长度的增加，每一步的随机性都会通过乘积或累加形式复合，导致最终的 $G_t$差异极大。
2. **信用分配问题**：如果一条轨迹$\tau$的奖励总分 `<font style="color:rgb(54, 55, 55);">R(𝜏)</font>` 高，就按 `<font style="color:rgb(54, 55, 55);">R(𝜏)</font>` 的比例提升轨迹中每个动作的对数概率。由于无法区分到底是哪个动作导致了高/低回报，梯度会在不同的更新步中反复横跳。



`**高方差导致的实际后果**`

+ 收敛缓慢：如果方差高，意味着需要采样海量的样本（Trajectories）来通过平均化抵消噪声，获得稳定的更新方向，这非常耗费计算资源。
+ 训练不稳定：一个具有极端回报的“坏样本”可能瞬间破坏掉已经训练好的策略网络。
+ 步长敏感：学习率（Learning Rate）极难调节。步长稍大，高方差梯度就会将模型推向崩溃。



`**如何克服 VPG 的高方差**`

**<mark>为了解决这些问题，大多数策略梯度算法专注于减少策略梯度估计的方差，并在策略更新上实施信任区域</mark>**（即，限制策略在一次更新中可以改变的程度）。这样，可以用更少的采样样本实现收敛。

这篇论文 [High-dimensional continuous control using generalized advantage estimation](https://arxiv.org/abs/1506.02438) 里就汇总了若干种**<mark>方差削减技术 (Variance Reduction)</mark>**，不再是「根据回合的输赢来判断这个回合中的每1步好坏」的糙方式，而是在每个时间步 t 都能够获取到这一步的具体评价。

![](../img/c9aff00a30bfda1c.png)

首先，策略梯度的计算被总结为一个更通用的表达式：

$g=\nabla_\theta J(\theta)=  \mathbb{E}\left[\sum_{t=0}^{\infty} \Psi_{t} \nabla_{\theta} \log \pi_{\theta}\left(a_{t} \mid s_{t}\right)\right]$

我们的奖励项 `<font style="color:rgb(54, 55, 55);">G(𝜏)</font>` 更改为一个通用的 `<font style="color:rgb(54, 55, 55);">Ψ_t</font>` 项，它可以被设置为几个不同的表达式：

1. 原始轨迹总回报 $Ψ_t = R(𝜏)$ → 蒙特卡洛回报
2. 执行特定动作 $a_t$后获得的总回报 $Ψ_t = \hat{R}(𝜏,t)=\sum_{i=t}^Tr_i$
3. **引入基准线（Baselines）**：使用 $Ψ_t - b(s_t)$代替 $Ψ_t$，通常 $b(s_t)$是状态价值函数 $V(s_t)$的估计值
4. <u>动作价值函数</u> $Q(s,a)$：公式 2 的神经网络版本，估计的是**期望回报**。
5. <u>优势函数</u> $A(s,a)=Q(s,a)−V(s)$：公式 3 的神经网络版本，衡量的是在状态 $s$采取动作 $a$，比当前的平均水平好多少。
6. **<u>TD 误差</u>**：使用 TD误差 代替蒙特卡洛回报。利用 $r_t+\gamma V(s_{t+1})$来近似估计 $Q$，从而得到单步优势估计，用牺牲一点偏置（Bias）的代价大幅降低方差。



### Tip1: Add a Baseline
在原生 VPG 中，梯度更新的方向直接由 $R/G$ 的正负和大小决定。正向奖励则提升所有动作的概率，负向奖励则降低所有动作的概率。

而我们真正想要的是：比平均水平更好的动作才值得表扬！

<mark>引入基线（Baseline）正向强化那些实现比预期更高的累积奖励的行为，是降低方差的</mark>**<mark>第一个里程碑。</mark>**

引入一个**基线**（通常是 $b(s_t) \approx V(s_t)$）后，梯度公式变为：

![](../img/851647cbb6cfcc56.png)

+ **在不引入偏差的前提下，显著降低了不同轨迹之间的评分波动。**比如在一个游戏中，快赢时的奖励是 1000，快输时是 10。如果不减去基线，梯度的量级会随状态剧烈波动。
+ **解决了“全是正奖励”的偏移**：即便所有奖励都是正的，减去平均值后也会产生负值，从而能显式地压制那些表现低于平均水平的动作。

但由于它依然依赖于整条轨迹的采样（Monte Carlo），依然会累积随机性，所以**依然属于“高方差”范畴**。



### Tip2: 优势函数
+ **公式**： $A(s,a)=Q(s,a)−V(s)$
+ **解释：**在时刻 $t$采取动作 $a_t$的期望回报与该状态的价值函数 $V(s_t)$之间的差异
+ **通俗解释：**在状态 $s$采取动作 $a$，比当前的平均水平好多少。

`这个差异代表了什么？`

+ 直观来看，优势函数衡量的是：**在当前状态下，采取动作** $a$**比“平均表现”好多少。**
    - 如果 $A(s, a) > 0$：说明这个动作比平均水平更好，应该增加它的出现概率。
    - 如果 $A(s, a) < 0$：说明这个动作拖了后腿，应该打压。

`为什么它能解决 VPG 的“高方差”？`

1. **去中心化（Centering）**：减去 $V(s_t)$ 相当于把权重的均值拉到了 0 附近。这样，梯度更新就不再受奖励绝对数值（比如奖励全是 1000 还是全是 0.1）的影响，而只关注动作之间的相对优劣。
2. **更清晰的信用分配**：它告诉模型，这个动作带来的奖励是由于动作本身选得好，还是因为由于当前状态本来就很优越（命好）。

在实际计算中，由于$Q(s,a)$未知，我们通常用$r_t+\gamma V(s_{t+1})$来近似$Q$，从而得到单步优势估计（优势函数$A$的单步估计），也即 `<font style="color:rgb(0, 0, 0);">TD Error</font>`：

$A(s_t,a_t)\approx r_t+\gamma V(s_{t+1})-V(s_t)=\delta_t$

> Critic 神经网络通常预测的是 $V(s)$。虽然它不直接预测 $Q$，但它通过“当前奖励 + 下一状态的 $V$”来间接估算 $Q$。
>



TD Error 特点：`**低方差 +高偏差**`

+ 它是优势函数 $A$ 的单步估计，只涉及一步随机性，具有**极低的方差**，但如果价值网络 $V$ 预测不准，会带来较大的**偏差（Bias）**。

![](../img/3dd860c356609b0e.png)



### Tip3: GAE
TD Error 的缺点是偏置（Bias）太高。如果你的 $V$网络预测得不准，整个训练方向就全偏了。

GAE 通过引入 $\lambda$参数，在“高方差的蒙特卡洛”和“高偏置的 TD 误差”之间做了一个精妙的平衡。

<mark>GAE 的公式本质上是 TD 误差的加权指数平均：</mark>

1. 首先计算每一时刻的 1 步 TD 误差：  
$\delta_t = r_t + \gamma V(s_{t+1}) - V(s_t)$
2. 然后把未来的 TD 误差进行加权累加，得到 GAE：  
$\hat{A}_t = \delta_t + (\gamma \lambda) \delta_{t+1} + (\gamma \lambda)^2 \delta_{t+2} + \dots$



`信任区域与裁剪（TRPO / PPO）`

尽管优化后的 VPG 具有低方差，但在策略更新中仍然没有机制来强制执行信任域——一个巨大且具有破坏性的策略更新仍然可能使训练过程不稳定。PPO 被创建为解决这个问题。正如我们将看到的，PPO 类似于我们已经看到的基于策略的基本梯度表达式，但它增加了在策略更新上强制执行信任域的机制。



## 基础实现 (VPG)
我们到目前为止推导出的基本策略梯度表达式是理论性的——它涉及期望。如果我们想在实践中实际计算这个梯度，我们必须用样本均值来近似它。换句话说，我们采样固定数量的轨迹——在 LLM 的情况下是提示和完成——并对这些轨迹中的每个轨迹的策略梯度表达式取平均值。

基本策略梯度表达式包含两个关键量：

+ 奖励 $R/G$直接来自验证器或奖励模型。
+ 动作的对数概率可以通过我们的 LLM 计算（即 LLM 输出的 token 概率）。



> **代码实现：**[**karpathy**](https://gist.github.com/karpathy)**/**[**pg-pong.py**](https://gist.github.com/karpathy/a4166c7fe253700972fcbc77e4ea32c5)
>

为了使计算基本策略梯度的过程更加具体，下面提供了用 PyTorch 伪代码的逐步实现。

![](../img/8f388d386f0ae18d.gif)

**关键细节：构建“伪损失函数”（Loss Function）来触发自动微分（Autograd）。**

在上述实现中，我们应该注意的一个关键细节是，我们不直接计算策略梯度。相反，<mark>我们构建一个损失函数，其梯度等于策略梯度，然后使用 PyTorch 中的自动微分来计算策略梯度</mark>——这发生在 `<font style="color:rgb(54, 55, 55);">loss.backward()</font>` 期间。用于计算策略梯度的最终/实际损失函数如下所示：

![为策略梯度创建损失函数](../img/b4ec32c8e8f30773.jpeg)

直观理解就是在某一回合 (trajectory/episode=n）中，在 state=s(t) 下采取 a(t) 时，如果导致了该回合(trajectory)的总 R 是正数，那么就要增大这种动作的几率，即增大 $p_{\theta}(a_t|s_t)$，如果是负数，则减小 $p_{\theta}(a_t|s_t)$。

这个区别很重要，因为我们将通过损失函数来构建 PPO（以及 TRPO！）而不是直接表达策略梯度。



## 参考
[莫烦的Policy Gradients 算法更新](https://mofanpy.com/tutorials/machine-learning/reinforcement-learning/policy-gradient-softmax1)

[UNIT 4. POLICY GRADIENT WITH PYTORCH](https://huggingface.co/deep-rl-course/unit4/introduction?fw=pt)

[https://cameronrwolfe.substack.com/p/ppo-llm](https://cameronrwolfe.substack.com/p/ppo-llm)

[李宏毅强化学习课程笔记 PG PPO Q-Learing](https://blog.xiang578.com/post/reinforce-learnning-basic.html)


