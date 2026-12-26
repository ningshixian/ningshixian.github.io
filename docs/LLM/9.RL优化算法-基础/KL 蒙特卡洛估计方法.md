# KL 蒙特卡洛估计方法

> 搬运 [简单理解 RL 中的 KL 散度估计器：从数值估计到梯度估计](https://xihuai18.github.io/reinforcement-learning/2025/12/01/kl-estimators-zh.html)
>

在策略优化（PPO、GRPO 等）或对齐训练（RLHF/RLAIF）中，**KL 惩罚**是约束新策略不偏离参考策略的核心手段，用以防止训练不稳定或策略崩溃。然而，KL 惩罚的实现涉及多个层次的选择：**用哪个估计器**（ $k_1,k_2,k_3$）、**从谁采样**（on-policy vs off-policy）、以及**如何使用**（作为 reward shaping 还是作为 loss 回传）。本文将系统地拆解这些选择及其相互关系。

## KL 散度回顾
### KL及其基本特性
> 信息量、熵、交叉熵、相对熵（KL散度）
>

**KL散度又称为相对熵，信息散度，信息增益**。

KL 散度用于衡量两个概率分布 $P$ 和 $Q$ 之间的差异程度。在数学与信息论中，它表示用分布 $Q$拟合/编码真实分布 $P$ 时所产生的额外信息损失（差异）。

利用数学期望和信息熵的形式表示：

$ D_{\mathrm{KL&#125;&#125;(P \| Q)
=\mathbb{E}_{x \sim P}\left[\log \frac{P(x)}{Q(x)}\right]
= \sum P(x)log \frac{P(x)}{Q(x)} $

其中，<u>P 代表真实分布，Q 代表预测分布</u>

<u></u>

核心数学性质：

+ **非负性 ** $D_{\text{KL} }(P \parallel Q) \ge 0$<u>  
</u><mark>利用琴生不等式（Jensen's Inequality）：</mark> $D_{\text{KL} }(P \parallel Q)$<mark>本质上是“用 Q 去编码 P 所需的额外信息量”，信息量不可能为负。 </mark>
+ **非对称性** $D_{KL}(P∥Q)≠D_{KL}(Q∥P)$  
正因不对称，KL 散度在数学上不是严格的距离度量（Metric）。  

    - 前向 KL：零避免，倾向于平铺覆盖支持集，
    - 反向 KL：零逼近，倾向于局部收敛到单峰（生成模型/RLHF 常用）。



利用对数性质亦可拆解为交叉熵与信息熵之差：（**KL散度=交叉熵-熵**）

$D_{KL}(P \parallel Q) = \sum_{x \in \mathcal{X} } P(x) \log P(x) - \sum_{x \in \mathcal{X} } P(x) \log Q(x) = H(P, Q) - H(P)$



### 正向 KL 与反向 KL 的区别
假设 $p$为目标分布（参考真实分布）， $q_\theta$为近似分布（当前正在学习的分布）

首先，目标分布 $p$如下图所示：

![](../img/729139ffaaca6d8d.png)

**<mark>正向 KL</mark>**： 

<u>常用于传统监督学习以及 Off-policy KD</u>

$ D_{\mathrm{KL&#125;&#125;(p \| q_\theta) 
= \mathbb{E}_{x \sim p}\left[\log \frac{p(x)}{q_\theta(x)}\right]
 $

+ **采样来源：** $x \sim p$ (真实数据/Teacher)。 $x \sim \pi_{\text{ref} }$
+ **目标：**调整 $q_\theta$，使得  $p$ 高的地方 $q_\theta$也必须高。

**<mark>Forward KL: Mean-Seeking (求均值)</mark>**

+ **行为：**为了最小化 $D_{\mathrm{KL} }(p \| q_\theta)$，只要 $p(x) > 0$ ，你的 $q_\theta(x)$就绝对不能是 0（否则分母为 0，Loss 爆炸）。
+ **结果：**为了覆盖老师的所有解法（既要覆盖 A 也要覆盖 B），学生模型 $q_\theta(x)$会倾向于铺开，变成一个覆盖 A、B 以及中间低概率区域的大宽分布。
+ **代价**：学生可能会生成A 和 B 的混合体，这在数学推理或代码中通常意味着错误的语法或逻辑不通（“四不像”）。

![Forward KL](../img/77887bb05d36bb67.png)

**<mark></mark>**

**<mark>反向 KL（Reverse KL）</mark>**：

<u>常用作 RL 阶段的惩罚项 / On-Policy Distillation</u>

  $D_{\mathrm{KL} }(q_\theta \| p) = \mathbb{E}_{x \sim q_\theta}\left[\log \frac{q_\theta(x)}{p(x)}\right]$

+ **采样来源：** $x \sim q_\theta$ (学生模型自己)。 $x \sim \pi_\theta$
+ **目标：**调整 $q_\theta$，使得  $p$ 高的地方 $q_\theta$也必须高。

**<mark>Reverse KL: Mode-Seeking (求众数)</mark>**

+ **行为：**为了最小化 $D_{\mathrm{KL} }(p \| q_\theta)$，如果  $p(x) \to 0$ 在某个地方很小（接近 0），那么  $q_\theta(x)$ 必须是 0（否则分子大分母小，Loss 爆炸）。
+ **结果：**学生模型  $q_\theta$ 会选择  $p$ 的其中一个峰（比如解法 A），并完全通过拟合这个峰来降低 Loss，而彻底放弃解法 B。
+ **收益**：学生生成的任何东西都在老师的高概率区间内。虽然丢失了多样性（不再生成 B），但保证了生成的 A 是高质量的。

> 它约束策略 $\pi_\theta$ 不要探索或偏离到基线模型 $\pi_{\text{ref} }$ 概率极低的未知/离群文本区域，防止模型策略崩溃或胡言乱语。 $D_{KL}(\pi_\theta \parallel \pi_{\text{ref} }) = \sum_{y} \pi_\theta(y \mid x) \log \left( \frac{\pi_\theta(y \mid x)}{\pi_{\text{ref} }(y \mid x)} \right)$
>

![Reverse KL](../img/5c946e920195d8c9.png)

:::info
### 总结
+ **Forward KL**：倾向于「质量覆盖」，**“一个都不放过”**（不敢遗漏，产生平滑、模糊或均值化）。
+ **Reverse KL**：倾向于「模式寻优」（mode-seeking），**“宁缺毋滥”**（只挑最有把握的单峰拟合，输出样本质量更高但多样性降低）。

:::



## KL 常用的三种近似估计方法
> John Schulman blog 《[Approximating KL Divergence](http://joschu.net/blog/kl-approx.html)》提供了三种KL散度的蒙特卡洛估计方法。示例代码→[OpenRLHF/blob/main/openrlhf/models/utils.py](https://github.com/OpenRLHF/OpenRLHF/blob/main/openrlhf/models/utils.py)
>

在语言模型强化学习中，策略模型为  $\pi_\theta(y \mid x)$，基准参考模型为  $\pi_{\text{ref} }(y \mid x)$。

在给定上下文条件下的期望 KL 散度：

$D_{KL}(\pi_\theta \parallel \pi_{\text{ref} }) = \sum_{y} \pi_\theta(y \mid x) \log \left( \frac{\pi_\theta(y \mid x)}{\pi_{\text{ref} }(y \mid x)} \right)$

**为什么要算 KL 的近似估计？**

尽管 KL 反应了估计分布与真实分布之间的差异程度，但是在实际计算过程中仍然有如下问题：

+ 高计算复杂度：需要在整个分布空间上求和，因此较多的计算或内存
+ 没有解析解：KL 散度的完整解析解可能未知

**常用单样本蒙特卡洛无偏估计**

由于对整个词表求和计算成本高（或使用已采样的序列计算），实际工程实现多采用蒙特卡洛采样近似。设比率  $r_t = \frac{\pi_{\text{ref} }(y_t \mid \cdot)}{\pi_\theta(y_t \mid \cdot)} \$，近似为：

+ **k1：**朴素估计器   
(**最常用PPO/reinforce++**，但作为单样本估计值时可能出现负值，导致其方差极高)

$D_{KL} \approx \log \pi_\theta(y_t \mid x, y_{<t}) - \log \pi_{\text{ref} }(y_t \mid x, y_{<t})$

+ **k2：**基于 f-散度的低方差估计器

  $D_{KL} = \frac{1}{2}(\log r_t)^2$

    - 设计动机：k2 通过取平方保证每个样本都是正的
    - 但对于估计反向 KL 的数值，<u>k2 是</u><u>有偏的</u>（但很小），方差较低。
+ **k3：无偏低方差「最优」估计器**  
(基于二阶展开，具有天然非负性且在 $r_t \approx 1$ 时方差极小，广泛用于稳定 PPO/RLHF 训练)

  $D_{KL} \approx (r_t - 1) - \log r_t$

    - **设计动机**：由于 log 是凹函数，有 $\log x \leq x - 1$，因此  $(r - 1) - \log r \geq 0$
    - **始终非负**！这保证了每个样本都在「正向」贡献信息，消除了正负抵消的问题。

![](../img/3b7d11aae24c6ddb.png)



## {KL in RL} 的两种用法
在实际实现中，KL 惩罚有两种截然不同的使用方式：加入 reward 进行 shaping（不需要回传梯度），或作为 loss 的一部分参与反传（需要梯度）。

1. **KL 作为 Reward（stop-gradient）**： $\tilde{r}(s,a) = r(s,a) - \beta \cdot \text{KL}(s)$

```python
kl = compute_kl(log_prob_q, log_prob_p).detach()
shaped_reward = reward - beta * kl
```

2. **KL 作为 Loss（backprop）**：外挂的约束项

```python
actor_loss = -advantage * log_prob + beta * kl  # kl 参与梯度计算
```

<mark>这两种做法看似只是代码里一个 </mark>`<font style="background-color:#FBF5CB;">detach</font>`<mark> 的区别，实际上对应着截然不同的优化行为。</mark>

:::warning
### 核心差异
前者将 KL 视作环境动力学的一部分，通过修改即时奖励间接影响 Critic 与优势估计（无梯度回传，通过策略梯度传导）；后者将 KL 视作纯粹的参数正则化项，直接对策略概率求导来施加梯度约束更新步长。

:::



### KL 作为 Reward 惩罚（不需要梯度）
当 KL 仅作为标量惩罚加入 reward shaping 时，我们只需要准确的**数值估计**，不需要反传梯度。此时应参考前文「[估计 KL 数值时的偏差与方差](https://xihuai18.github.io/reinforcement-learning/2025/12/01/kl-estimators-zh.html#%E4%BC%B0%E8%AE%A1-kl-%E6%95%B0%E5%80%BC%E6%97%B6%E7%9A%84%E5%81%8F%E5%B7%AE%E4%B8%8E%E6%96%B9%E5%B7%AE)」中的分析。

**推荐**：

+ 使用 k1 或 k3（两者对反向 KL 数值均无偏）
+ 当策略已接近参考策略时，k3 往往更低方差
+ 覆盖不足或尾部错配明显时，k1 更稳健
+ Off-policy 时加重要性权重  $\frac{q_\theta}{\mu}$ 即可

### KL 作为 Loss（需要梯度回传）
当 KL 作为 loss 的一部分参与反传时，必须考虑梯度的正确性。



1、`<font style="color:rgb(0, 0, 0);">On-policy：优化反向 KL</font>`（最常见场景）

目标：控制 actor 不偏离 reference policy。

**正确做法**：使用 k2 作为 loss。

其梯度期望  $\mathbb{E}_q[\nabla k_2] = \nabla_\theta D_{\mathrm{KL} }(q | p)$ 正是反向 KL 的真梯度。



2、`<font style="color:rgb(0, 0, 0);">Off-policy：优化反向 KL</font>`

目标：数据来自行为策略  $\mu$，仍希望优化反向 KL。

**推荐做法**：使用  $\dfrac{q_\theta}{\mu} k_3$ 或  $\mathrm{sg}\left(\dfrac{q_\theta}{\mu}\right) k_2$ 作为 loss（两者梯度完全等价）。

$\mathcal{L} = \dfrac{q_\theta(x)}{\mu(x)} \cdot \left(\dfrac{p(x)}{q_\theta(x)} - 1 - \log \dfrac{p(x)}{q_\theta(x)}\right)$

或

$\mathcal{L} = \mathrm{sg}\left(\dfrac{q_\theta(x)}{\mu(x)}\right) \cdot \dfrac{1}{2}\left(\log \dfrac{p(x)}{q_\theta(x)}\right)^2$

+ 梯度无偏
+ 在  $q_\theta \approx p$ 时方差都显著更低

**备选方案**：使用  $\dfrac{q_\theta}{\mu} k_1$（梯度同样无偏，但方差更高）

**避免**：使用  $\dfrac{q_\theta}{\mu} k_2$（权重参与梯度计算）——梯度有偏，不是反向 KL 的正确方向



### 核心结论
> > 关于 $k_1,k_2,k_3$ 三种估计器的核心分析，详见[https://xihuai18.github.io/reinforcement-learning/2025/12/01/kl-estimators-zh.html](https://xihuai18.github.io/reinforcement-learning/2025/12/01/kl-estimators-zh.html)
>

:::warning
**KL 作为 reward 惩罚（无需梯度，**约束通过 advantage 间接作用于策略**）**

+ k1 或 k3（均对反向 KL 无偏）；off-policy 时加重要性权重即可



**KL 作为 loss（需要梯度，**约束作为独立梯度项直接作用于策略**）**

    - **On-policy**：优化反向 KL → 用 `<font style="color:rgb(0, 0, 0);">k2</font>`；优化正向 KL → 用 `<font style="color:rgb(0, 0, 0);">k3</font>`
    - **Off-policy**：优化反向 KL → 用 $\frac{q}{\mu} k_3$或  $\text{sg}\left(\frac{q}{\mu}\right) k_2$ （两者梯度等价，均为无偏 + 低方差的推荐选择）

:::



## Q&A
### 为什么分类多用交叉熵，而不是KL散度？
答案其实非常简单直接：**在标准的分类任务中，优化交叉熵（Cross Entropy, CE）和优化 KL 散度（KL Divergence）在数学上是完全等价的，但交叉熵计算起来更省事。**

假设：

+ $P(x)$：**真实分布**。在分类任务中，通常是 One-hot 编码（例如 `**[0, 1, 0]**`）。
+ $Q(x)$：**预测分布**。模型 Softmax 输出的概率（例如 `**[0.1, 0.8, 0.1]**`）。

交叉熵的公式：

$H(P,Q)=−∑P(x)log⁡Q(x)$

KL 散度的公式：

$D_{KL}(P||Q)=\sum P(x)\log\frac{P(x)}{Q(x)}$

利用对数性质 $log⁡(a/b)=log⁡a−log⁡b$，拆开变成：

$D_{KL}(P||Q)=\underbrace{\sum P(x)\log P(x)}_{\text{真实分布的熵 }H(P)}-\underbrace{\sum P(x)\log Q(x)}_{\text{交叉熵 }H(P,Q)}$

在监督学习的分类任务中，标签（Label）是给定的，不会变。

+ 因此， $H(p)=  ∑P(x)log⁡P(x)$ 是一个**常数（Constant）**。

**这意味着：优化交叉熵，就是在优化 KL 散度。它们的梯度方向和大小完全一模一样。**



:::info
如果目标分布 $H(p)$是会变化的，那么就不能使用交叉熵，例如

1. **知识蒸馏（Knowledge Distillation）**：
    - 这里 $P(x)$是“老师模型”的输出（软标签，Soft Label）， $Q(x)$是“学生模型”的输出。
    - 虽然老师的输出通常也是固定的，但在公式表达上，我们更强调“让学生的分布逼近老师的分布”，所以论文中常写 KL Loss（尽管代码实现里可能还是写成交叉熵形式，因为老师固定时两者依然差个常数）。
2. **强化学习（如 PPO, TRPO）**：
    - 正如上一个问题讨论的，这里的 P 是“旧策略”，Q__ 是“新策略”。
    - 随着训练进行，“旧策略”本身就是上一轮的“新策略”，它是不断变化的。我们需要明确知道两个分布差了多少（作为一个具体的数值约束），而不仅仅是求导方向。

:::



### 为什么 RLHF 中只能用“反向 KL”作为 Step Reward？
核心原因可精简为三点：

1. **xxx**

RL 的采样来自当前策略 $y \sim \pi_\theta$。只有反向 KL 的期望分布同样是 $\pi_\theta$，才能借助自回归链式法则，直接把整条序列的惩罚无偏分解为每个 Token 处的即时奖励 $-\beta \log \frac{\pi_\theta(y_t)}{\pi_{ref}(y_t)}$。若用前向 KL，采样 $y \sim \pi_{ref}$，在线 RL 强行转换会导致重要性采样权重累乘，方差彻底爆炸。

2. **零容忍越界（Zero-Forcing 防欺骗）**

反向 KL 具有 Mode-seeking 特性：当 $\pi_\theta > 0$ 而 $\pi_{ref} \to 0$ 时，惩罚直奔 $+\infty$。这能精准狙击乱编、胡话和 Reward Hacking，死锁策略在基座模型的安全表达流形内；反之前向 KL 是 Mode-covering，会强迫模型去覆盖基座的所有平庸表达，无法提炼出高分策略。

3. **存在玻尔兹曼形式的最优解析解**

在带反向 KL 约束的期望回报极值问题中，利用拉格朗日变分法可直接导出解析解 $\pi^*(y\vert{}x) \propto \pi_{ref}(y\vert{}x) \exp\left(\frac{r(x,y)}{\beta}\right)$。这是后续 DPO 等直接偏好对齐方法得以闭式推导的理论根基。



### 为什么 OPD 必须用 Reverse KL？
[https://zhuanlan.zhihu.com/p/1996277720846471471](https://zhuanlan.zhihu.com/p/1996277720846471471)



### 为什么 RL 要用“KL 估计量”？
一句话总结：RLHF **需要 KL 约束**，是为了压制策略坍塌和 Reward Hacking；而**需要 KL 估计量**，是为了避开遍历数十万全词表 Logits 的显存灾难，用极低的单点采样计算代价，换取对策略分布漂移的有效无偏监控与梯度约束。

<details class="lake-collapse"><summary id="u4b6f7ad9"><strong><span class="ne-text">为什么会发生“策略坍塌”？</span></strong></summary><ol class="ne-ol"><li id="u5f58b376" data-lake-index-type="0"><span class="ne-text">Reward Hacking：利用 RM 的漏洞（例如无限堆叠感叹号、高频输出特定格式词、车轱辘话重复），以此骗取极高分数。</span></li><li id="u7f873691" data-lake-index-type="0"><span class="ne-text">熵骤降：策略在几次参数更新后，某些高奖励 Token 的概率被过度放大，导致策略分布急剧收缩，完全失去自回归语言模型原有的通用语言理解、逻辑连贯性与多样性，甚至反复陷入死循环。</span></li></ol></details>
<details class="lake-collapse"><summary id="u3d389db6"><strong><span class="ne-text">为什么不能算真 KL，而必须用“KL 估计量”？</span></strong></summary><p id="u9ee4727a" class="ne-p"><span class="ne-text">理论上，两个离散分布在某个上下文 </span><span id="hZcBJ" class="ne-math"><img src="../img/496103562cef5cba.svg"></span><span class="ne-text"> 下的真实反向 KL 散度需要遍历整个词表：</span></p><p id="u8a100f81" class="ne-p" style="text-align: center"><span id="cdNtV" class="ne-math"><img src="../img/3685994500a927f5.svg"></span></p><p id="u245cd0bc" class="ne-p"><span class="ne-text">在大模型中，词表大小 </span><span id="ep88J" class="ne-math"><img src="../img/73c04def2addc7c8.svg"></span><span class="ne-text"> 通常在 </span><span id="n4fvC" class="ne-math"><img src="../img/7745c29e73f84ab8.svg"></span><span class="ne-text">。</span><strong><span class="ne-text">显存与计算瓶颈</span></strong><span class="ne-text">：如果在每个生成 Step 对全词表计算并回传梯度，需要保存整个词表的 Logits，在大批次和长上下文下，显存会瞬间 OOM。因此，训练中必须依赖</span><strong><span class="ne-text">基于单点采样的蒙特卡洛无偏估计量（Sample-based KL Estimator）</span></strong><span class="ne-text">。</span></p></details>





