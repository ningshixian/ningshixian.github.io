# 3 Actor-Critic (AC)

在强化学习（RL）的发展脉络中，基于值函数的 **Value-Based 方法**（如 Q-Learning、DQN）与基于策略的 **Policy-Based 方法**（如 REINFORCE / VPG）曾长期各自演进：

+ **Value-Based**：利用贝尔曼方程进行自举（Bootstrapping），具备较高的样本利用率，但无法直接处理连续动作空间，且确定性贪心策略容易受到价值估计过高（Overestimation）的干扰；
+ **Policy-Based**：直接对策略网络参数化，支持连续动作与随机策略探索，但在蒙特卡洛（MC）估计下，整条长轨迹的回报方差极大，样本利用效率低下（必须等待回合结束）。

**Actor-Critic（AC）架构正是两者的集大成者**。它通过引入“评委”（**Critic**）对“演员”（Actor）的即时表现进行打分，不需要等到回合结束。<u>在偏差（Bias）</u>**<u>与</u>**<u>方差（Variance）之间找到了关键的工程平衡点，并奠定了现代主流强化学习算法（A2C、A3C、TRPO、PPO 等）的底层骨架。</u>

## AC 算法架构
Actor-Critic 的核心思想是将策略优化解耦为两个各司其职的神经网络：

+ Actor（演员，策略网络 $\pi_\theta$）：
    - 输入：当前环境状态 $s_t$
    - 输出：动作概率分布 $\pi_\theta(a\vert{}s_t)$（连续空间下输出均值 $\mu$ 与方差 $\sigma$）
    - 职责：负责与环境交互产生动作，并根据 Critic 传回的评估信号调整参数，增大优质动作的采样概率。
+ **Critic（评委，价值网络 ** $V_\phi$** 或 ** $Q_\phi$**）：**
    - 输入：当前状态 $s_t$（或状态-动作对 $(s_t, a_t)$）
    - 输出：标量价值估计 $V_\phi(s_t)$
    - 职责：负责拟合贝尔曼方程，评估当前状态的好坏，计算<u>时序差分误差（TD Error）</u>作为梯度更新的权重。

![值模型与奖励模型](../img/c999cc5047deaf5e.png)

## 数学推导：从 Policy Gradient 到 Advantage AC
在经典的 REINFORCE 算法中，策略梯度的表达式为：

$\nabla_\theta J(\theta) = \mathbb{E}_{\tau \sim \pi_\theta} \left[ \sum_{t=0}^{T} \nabla_\theta \log \pi_\theta(a_t\vert{}s_t) \cdot G_t \right]$

其中 $G_t = \sum_{k=0}^{T-t} \gamma^k r_{t+k}$ 为从当前步直到整条轨迹结束的累计折扣回报。

为了测准这个 $G_t$ 的真实好坏，你必须反复采样成千上万次求平均，**方差大到几乎无法收敛**。

### 引入Baseline（减去平均分，不改变期望）
由于环境状态转移与动作选择的双重随机性， $G_t\$ 的累积方差随着时间步长指数级放大。为了在不改变梯度期望值（无偏性）的前提下减小方差，直觉上的做法是：不看绝对得分，看“相对得分”。  
我们让 $G_t$ 减去一个只跟当前状态 $s_t$ 有关的基准分 $b(s_t)$：

$g = \mathbb{E} \left[ \nabla_\theta \log \pi_\theta(a_t\vert{}s_t) \cdot (G_t - b(s_t)) \right]$

> 结论：只要基准 $b(s_t)$ 不依赖于当前选的动作 $a_t$，无论你怎么减，梯度的数学期望完全不变（依然是无偏的）。
>

那么选谁当基准最能抵消方差？显然是当前状态的期望得分，即状态价值函数：

$b(s_t) = V(s_t)$

此时括号里的项就变成了优势函数（Advantage）：

$A(s_t, a_t) = Q(s_t, a_t) - V(s_t)$

_<u>它的物理含义非常单纯：在时刻</u>_ $t$_<u>采取动作</u>_ $a_t$_<u>的期望回报与该状态的价值函数</u>_ $V(s_t)$_<u>之间的差异。通俗解释：在状态</u>_ $s$_<u>采取动作</u>_ $a$_<u>，比当前的平均水平好多少。</u>_

+ 如果 $A > 0$，说明比平均表现好，梯度上升增大该动作概率；
+ 如果 $A < 0$，说明比平均表现差，梯度下降压低该动作概率。

### 用 TD Error 逼近优势函数
有了 $A(s_t, a_t) = Q(s_t, a_t) - V(s_t)$，问题又来了：我们依然不知道 $Q(s_t, a_t)$ 是多少，难道又要去跑完后面的整条轨迹吗？

不用。这里用上了强化学习最核心的<mark>贝尔曼方程</mark>：  
动作价值 $Q(s_t, a_t)$ 本质上等于：“拿到的即时奖励 $r_t$ + 下一个状态的平均折现价值 $\gamma V(s_{t+1})$”。

$Q(s_t, a_t) = \mathbb{E} \left[ r_t + \gamma V(s_{t+1}) \right]$

我们直接把这个等式代入优势函数中：

$A(s_t, a_t) \approx \underbrace{r_t + \gamma V(s_{t+1})}_{Q(s_t, a_t) \text{ 的单步估计} } - V(s_t)$

这就是我们在强化学习里极其熟悉的 **<mark>时序差分误差（TD Error</mark>，用 ** $\delta_t$** 表示）：**

$\delta_t = r_t + \gamma V(s_{t+1}) - V(s_t)$

> 这一替换带来了质的飞跃：摆脱了必须等待整条 Trajectory 跑完才能反向传播的束缚，仅需单步转移元组 $(s_t, a_t, r_t, s_{t+1})$ 即可完成梯度更新。
>



### 最终目标函数：PG → AC
把上面推导出的 $\delta_t$ 放回策略梯度公式，整个 Actor-Critic 的更新闭环就形成了：

#### Actor 策略更新：
$\nabla_\theta J(\theta) = \mathbb{E} \left[ \nabla_\theta \log \pi_\theta(a_t\vert{}s_t) \cdot \delta_t \right]$

这里 $\delta_t$ 直接作为标量权重。 $\delta_t > 0$ 就奖励， $\delta_t < 0$ 就惩罚。

Actor 的目标是最大化加权期望回报。由于深度学习优化器默认执行梯度下降，通常构造为负的目标函数：

$\mathcal{L}_{\text{Actor} }(\theta) = - \log \pi_\theta(a_t\vert{}s_t) \cdot \text{detach}(\delta_t)$

+ $\text{detach}(\delta_t)$：必须阻断 TD Error 对 Critic 参数的梯度，防止策略梯度干扰价值网络的拟合；

#### Critic 价值更新：
Critic 网络的任务就是把 $V_\phi(s)$ 预测准。

Critic 本质上是一个回归模型，它的目标真值是 $r_t + \gamma V_\phi(s_{t+1})$，当前预测值是 $V_\phi(s_t)$，差值刚好也是 TD Error $\delta_t$。

所以 Critic 的目标就是直接最小化 TD Error 的均方差：

$\mathcal{L}(\phi) = \frac{1}{2} \delta_t^2 = \frac{1}{2} \left( r_t + \gamma V_\phi(s_{t+1}) - V_\phi(s_t) \right)^2$



### 一句话总结
<mark>Actor-Critic（AC）相比纯策略梯度（Policy Gradient），本质上是用「有偏但低方差的 Critic 估计」替换了「无偏但极高方差的蒙特卡洛全轨迹回报（MC Return）」，并将更新模式从「回合结束才能学（Episodic）」解耦为「单步即可学（Bootstrapping / Step-by-step）」。</mark>

从 REINFORCE 到 Actor-Critic，数学上只做了两件事：

1. **减去 ** $V(s_t)$**：**利用“概率和为 1 导数为 0”的性质，无偏地消除全场平均得分基线；
2. **用 ** $r_t + \gamma V(s_{t+1})$** 替换 ** $Q(s_t, a_t)$**：**通过贝尔曼递推切断对未来全部步长的依赖，换取了单步即时更新和极低的方差。



## 算法流程与伪代码
> 单步时序差分交互与在线策略更新流程：[https://share.gemini.google/lksNe1WBBBNq](https://share.gemini.google/lksNe1WBBBNq)
>

![](../img/a7da2ff3f39d9fac.png)

标准 Advantage Actor-Critic 单步在线更新逻辑如下：

1. **初始化：**初始化 Actor 参数 $\theta$、Critic 参数 $\phi$，折扣因子 $\gamma$，学习率 $\alpha_\theta, \alpha_\phi$；
2. **状态重置**：重置环境，观测初始状态 $s_0$；
3. **步进循环**（针对每一步 $t$ 直至环境终止）：
    - Action：Actor 网络前向推断，采样动作 $a_t \sim \pi_\theta(\cdot\vert{}s_t)$；
    - 交互：将 $a_t$ 传入环境，得到即时奖励 $r_t$、下一状态 $s_{t+1}$ 及终止标志 $\text{done}$；
    - Evaluate：Critic 分别计算 $V_\phi(s_t)$ 与 $V_\phi(s_{t+1})$；
    - **TD Error**：

$\delta_t = \begin{cases} r_t - V_\phi(s_t), & \text{if done} \ r_t + \gamma V_\phi(s_{t+1}) - V_\phi(s_t), & \text{otherwise} \end{cases}$

    - **更新 Critic**：反向传播更新 $\phi \leftarrow \phi + \alpha_\phi \cdot \delta_t \nabla_\phi V_\phi(s_t)$；
    - **更新 Actor**：反向传播更新 $\theta \leftarrow \theta + \alpha_\theta \cdot \delta_t \nabla_\theta \log \pi_\theta(a_t\vert{}s_t)$；
    - **状态更新**： $s_t←s_{t+1}$



### 代码实现 (PyTorch)
torch 参考代码实现✔ [https://hrl.boyuai.com/chapter/2/actor-critic%E7%AE%97%E6%B3%95#103-actor-critic-%E4%BB%A3%E7%A0%81%E5%AE%9E%E8%B7%B5](https://hrl.boyuai.com/chapter/2/actor-critic%E7%AE%97%E6%B3%95#103-actor-critic-%E4%BB%A3%E7%A0%81%E5%AE%9E%E8%B7%B5)



## 后续演进：如何攻克朴素 AC 的缺陷？
<mark>朴素单步 AC 虽然解决了单步更新与方差问题，但其</mark>**<mark>高偏差</mark>**<mark>与</mark>**<mark>参数更新剧烈敏感性</mark>**在复杂场景下极易引发训练不稳定。学术界与工业界后续的核心优化均围绕这两点展开：

1. **解决偏差过高：广义优势估计（GAE）**   
单步 TD 偏差大，全轨迹 MC 方差大。GAE 引入衰减参数 $\lambda \in [0, 1]$，在 1-step TD 到全轨迹 MC 之间进行指数加权平滑，兼具低偏差与可控方差。
2. **解决策略突变：TRPO 与 PPO**   
朴素 AC 每次梯度更新缺乏对步长的显式约束，极易导致策略分布剧变崩溃。TRPO 引入信赖域硬约束，而 PPO 则进一步采用一阶的 Clip 截断机制，限制新旧策略概率比率 $r_t(\theta)$，成为当下最通用的 RL 训练基准。
3. **大模型后训练演进：从 4 模型到免 Critic 方案**   
在 LLM 场景（RLHF）中，朴素 PPO 需常驻 Actor、Critic、Ref、RM 四个同等量级的大模型，显存与同步开销极大。以 **DPO** 为代表的离线偏好优化通过数学对偶省去了 Critic 与 RM；而 **GRPO** 则通过在 Prompt 下采样一组 Response 进行群内归一化对比，彻底剔除了 Critic 模块，规避了 Critic 价值拟合带来的不稳定性与显存开销。



## 参考
[SHOWMEAI的深度学习与CV教程(18) | 深度强化学习 (梯度策略,Actor-Critic,DDPG,A3C)](https://www.showmeai.tech/article-detail/277)
