# 7 GRPO 🔥

![](../img/5069a4db9e2d9e62.png)

## 综述
随着 DeepSeek-R1 的爆火，其背后的强化学习算法 **GRPO (Group Relative Policy Optimization)** 走进了大众视野。但许多人不知道的是，GRPO 并非在 R1 中首次提出。早在 2024 年 2 月，DeepSeek 团队在论文《DeepSeekMath》中就已经提出了这项技术，并成功应用于 DeepSeekMath 模型。

简单来说，GRPO 的核心思想是：**去除传统 PPO 中的 Critic 价值模型，直接对单个 Prompt 生成的一组 Response 进行打分，直接通过组内归一化计算优势（Advantage），并将 KL 散度惩罚直接移入 Loss 函数中。**

首先，对组 $g$ 中候选 $i$，先计算候选级优势：

$A_i = \frac{r_i-\mu_g}{\max(\sigma_g, \varepsilon)}.$

对候选中的有效 Token $t$，策略重要采样比率和裁剪目标为：

$\rho_{i,t}=\exp\!\left(\log \pi_\theta(y_{i,t})-\log \pi_{old}(y_{i,t})\right),$

$s_{i,t}=\min\!\left(\rho_{i,t}A_i,\;\operatorname{clip}(\rho_{i,t},1-\epsilon,1+\epsilon)A_i\right).$

非负逐 Token KL 估计（k3）：作为全局正则项挂在 Loss 外面防止偏离

$\mathbb{D}_{K L}\left(\pi_{\theta} \| \pi_{r e f}\right)=\frac{\pi_{r e f}\left(y_t \mid x\right)}{\pi_{\theta}\left(y_t \mid x\right)}-\log \frac{\pi_{r e f}\left(y_t \mid x\right)}{\pi_{\theta}\left(y_t \mid x\right)}-1,$

候选先在自己的有效回答 Token 内求均值，再在候选间等权：

$ \mathcal L_{GRPO}=
\frac{1}{G}\sum_{i=1}^{G}
\frac{1}{\sum_t m_{i,t&#125;&#125;
\sum_t m_{i,t}\left[-s_{i,t}+\beta \mathbb{D}_{KL}\right]. $

---

## PPO 与 DPO 的困境
在了解 GRPO 的优势之前，我们需要看看现有的对齐算法有什么痛点：

+ **PPO 的“算力黑洞”**：  
标准的 PPO 需要同时维护 4 个大模型：Actor（策略）、Critic（价值）、Reference（参考）和 Reward（奖励）。其中 Actor 和 Critic 是需要实时训练更新的。  
_想象一下：如果要训练一个 671B（6000亿+参数）的 DeepSeek-V3，单训一个就已经极其艰难，同时训练更新两个 600B 的模型，对显存和 Infra 团队来说简直是一场灾难。_
+ **DPO 的“性能天花板”**：  
为了省资源，业界常使用 DPO（只需 Actor 和 Reference）。后来又演进出迭代式 DPO（Reject Sampling，让模型生成 N 条，取最好和最差的两条迭代训练）。但业界的共识是：**哪怕是升级版的 DPO，其最终效果依然不如 PPO。**

**破局之道：** 业界达成共识——**砍掉 PPO 的 Critic 模型！**  
这样一来，只有 Actor 参与训练，Ref 和 Reward 都可以作为纯推理模型（甚至可以用远程 API 替代，大幅降低显存占用和训练成本）。在这一思潮下，Reinforce++ 和 **GRPO** 成为了最具代表性的先进算法。

![DeepSeekMath,https://arxiv.org/pdf/2402.03300](../img/c9458c858ace6eba.png)



## GRPO 的三大核心创新（TL;DR）
GRPO 在 PPO 的基础上做了“极简主义”的改造：

+ **省去 Critic 网络**：不再需要额外的模型来预测价值，极大降低了训练大模型的显存和计算资源消耗。
+ **基于组的相对优势（Group Relative Advantage）**：不再依赖复杂的广义优势估计（GAE），而是让模型对同一个 Prompt 生成一组回答。**只要你的得分高于这组的平均分，就能获得正向优势。**
+ **KL 惩罚机制重构**：PPO 通常把 token 级别的 KL 惩罚加在 Reward 中；而 GRPO 将 KL 散度剥离出来，直接作为正则化项加在 Loss 函数里。



## GRPO 的训练步骤 🔥
**<mark>那么，GRPO 具体是如何跑起来的？流程如下：</mark>**

1. **on-policy在线采样**：  
对于每个提示，从当前的策略模型$\pi_{\theta_{old} }$中采样$G$个候选输出作为一组（原始论文采样的数量`**G=64**`）
2. **Reward 模型打分：  
**使用Reward 模型（或规则）对这 G 个采样结果 $o_i$进行打分，得到一组奖励集合 $r={r_1, r_2,...,r_G}$
3. **计算组内相对优势估计** $\hat{A_{i,t} }$：  
对这组奖励值进行**归一化**（减去组内均值，除以标准差）。  
_注：在这里，优势值是 response-level 的，同一条回答中不同 token 位置 t 的优势值是一样的。高于平均水平的回答获得正数优势，低于平均的获得负数。_

![](../img/16247ce7741545f3.png)

4. **GRPO 目标函数：**  
GRPO 依然采用 PPO 风格的 Clip 目标函数。主要包含三部分：
    - **重要性采样 (Policy Ratio)**： $\frac{π_θ}{π_{θ_{old} } }$，衡量新旧策略的变化幅度。
    - **裁剪目标 (Clipped Objective)**：限制更新幅度，防止模型“学崩”。
    - **KL 惩罚项**：约束新模型，确保它不会偏离参考模型 $π_{ref}$太远。防止模型过度更新，保持策略的平稳过渡。 $\beta$控制 KL 正则项的影响力度。

![](../img/ce6d36b8953a4c19.png)

![](../img/36fa0c2d35ff8928.png)



> ![](../img/75aeb30ca26b82a8.png)
>
> + [AI by Hand ✍️ 这个GRPO的视频也非常棒，credit to @Srijanie](https://www.linkedin.com/posts/srijanie-dey_aibyhand-deeplearning-neuralnetworks-activity-7295101782219755520-hgG8)
>



## 探讨：GRPO 的魔法细节
### 1. 为什么 GRPO 是 Rule-based Reward（规则奖励）的绝配？
DeepSeek-R1 证明了纯规则奖励的强大。但基于规则的奖励通常是**离散且稀疏的**（比如：对了给1分，错了给0分），这很容易导致梯度信号稀疏，让模型卡在鞍点。  
**GRPO 的解法：** 组内 Normalization（归一化）起到了天然的**平滑作用**。它将绝对的、离散的规则奖励，转化成了相对的、连续的优势分布，有效缓解了规则奖励导致的训练失效问题。

> 参考：[GRPO聊聊平滑对于Rule-based Reward设计的重要性](https://zhuanlan.zhihu.com/p/24935854061)
>

### 2. Loss 出现负数是 Bug 吗？
在训练 GRPO 时，你可能会发现 Loss 变成了负数，且接近 0。**别慌，这是正常现象！**  
看公式： $Loss=−[min(ratio⋅A,clip⋅A)−β⋅KL]$  
当组内 Reward 方差较大导致优势  $A_{i,t}$很大，且正向收益超过了  $β⋅KL$惩罚项时，Loss 就会出现负数。但问题不大！ loss本身是衡量模型预测结果和真实结果的差异，其主要作用是为了提供梯度（参数更新的方向以及数值），与其值本身没有关系。只要它能持续提供正确的梯度更新方向，模型就能正常收敛。

> [GRPO的Loss为什么会有负值？XDG](https://zhuanlan.zhihu.com/p/28326620566)
>

### 3. KL Loss 的实现细节
对于 GRPO 的 Off-policy 版本，如果你想用 GRPO 离线训练数据（Off-policy），你会发现正宗的 **GRPO 把 KL 放进 Loss 里的算度要求高得离谱（要算整个词表）**。为了省计算资源，你不得不把 KL 惩罚挪回到 Reward 里（只算生成的词）。但这其实是个悖论：一旦你挪回去了，你的算法就不再是纯正的 GRPO 了，它又退化成以前的 PPO 的逻辑了。

> [GRPO中的KL Loss实现细节问题](https://zhuanlan.zhihu.com/p/28440962040)
>

这也是目前所有想要复现 DeepSeek-R1 或者做大模型强化学习（RLHF）的工程师们每天都在头疼的“终极拉扯”——**理论上的完美，在工程上往往会导致显存爆炸（OOM）。**

既然“全量词表计算 KL”太费卡，而“退化回 PPO”又心有不甘，业界现在是怎么解决这个死结的呢？目前主流有 **4 种破解之道**，按实用程度从高到低排列：

1. 目前绝大多数开源库采用的方案：`**<font style="color:rgb(43, 45, 49);">KL estimator</font>**`** 逼近“全量词表”的真实 KL 散度**。[KL estimators in RL](/LLM/9.RL%E4%BC%98%E5%8C%96%E7%AE%97%E6%B3%95-%E5%9F%BA%E7%A1%80/KL%20%E8%92%99%E7%89%B9%E5%8D%A1%E6%B4%9B%E4%BC%B0%E8%AE%A1%E6%96%B9%E6%B3%95)
2. On-Policy 在线训练（DeepSeek 的做法）
3. 开发专门针对 RLHF 的 CUDA 或 Triton 算子（类似于 FlashAttention 的思想）。
4. **清华与阶跃星辰团队发布的 Open-Reasoner-Zero，直接干掉 KL 正则化！**甚至退回了最简单的 PPO（GAE λ=1, γ=1），模型依然成功涌现出了 R1-Zero 级别的超长思考和推理能力！



## 代码实践
### **Python 伪代码**
[https://github.com/dhcode-cpp/grpo-loss](https://github.com/dhcode-cpp/grpo-loss)

```python
import torch
import torch.nn.functional as F

def compute_group_advantages(rewards, epsilon: float = 1e-8):
    """
    计算组内相对优势 (Group Relative Advantages)。
    """
    mean = reshaped_rewards.mean(dim=1, keepdim=True)
    std = reshaped_rewards.std(dim=1, keepdim=True)
    advantages = (reshaped_rewards - mean) / (std + epsilon)
    return advantages

def kl_divergence_estimator(log_probs, ref_log_probs):
    kl_log_ratio = ref_log_probs - log_probs 
    kl_penalty = torch.exp(kl_log_ratio) - kl_log_ratio - 1
    return kl_penalty

def grpo_loss(
    log_probs: torch.Tensor,
    old_log_probs: torch.Tensor,
    ref_log_probs: torch.Tensor,
    rewards: torch.Tensor,		# 序列级别的奖励 (Batch*G,)
    group_size: int,
    beta: float = 0.01,			# KL 散度的系数
    clip_eps: float = 0.2		# PPO 裁剪系数
) -> torch.Tensor:

    rewards = rewards.view(-1, group_size)	# 重塑为 (Batch_Size, Group_Size) 以便进行组内计算
    advantages = compute_group_advantages(rewards)
    advantages = advantages.unsqueeze(dim = 1) # [a, b ,c] -> [[a], [b], [c]]

    # 重要性采样比率 (Ratio)
    log_ratio = log_probs - old_log_probs
    ratio = torch.exp(log_ratio)
    # PPO Clipped Surrogate Loss
    surr1 = ratio * advantages
    surr2 = torch.clamp(ratio, 1 - clip_eps, 1 + clip_eps) * advantages
    policy_loss = torch.minimum(surr1, surr2) # 形状: (Batch*G, Seq_Len)

    # KL 近似估计
    kl_penalty = kl_divergence_estimator(log_probs, ref_log_probs)

    # Loss = -PolicyLoss + beta * KL
    token_loss = -policy_loss + beta * kl_penalty
    masked_loss = token_loss * attention_mask			# 屏蔽 Padding Token
    loss = masked_loss.sum() / attention_mask.sum()		# 只对有效 Token 求平均
    return loss
```



### trl/<mark>GRPOTrainer</mark>
DeepSeek团队开源了GRPO方法，并为此开发了名为[**GRPOTrainer**](https://huggingface.co/docs/trl/main/en/grpo_trainer)的方法（囊括于trl包中）

具体实现步骤如下：

1. 数据准备：使用 RepeatRandomSampler 确保每个提示在多个进程中重复出现，方便计算和归一化奖励。
2. 生成 completions 结果：可以使用 vLLM 或常规生成方法生成完成结果。
3. 计算奖励：使用多个奖励函数计算奖励，并对其进行加权求和和归一化。
4. 计算损失：计算模型与参考模型之间的 KL 散度，并结合奖励计算损失。
5. 模型训练：根据计算得到的损失更新模型参数。

<mark>具体解读《</mark><mark>trl/GRPOTrainer 代码解读</mark><mark>》</mark>

<mark></mark>

### Open-Reasoner-Zero
> [https://yasminezhang.notion.site/Open-Reasoner-Zero-19e12cf72d418007b9cdebf44b0e7903](https://yasminezhang.notion.site/Open-Reasoner-Zero-19e12cf72d418007b9cdebf44b0e7903)
>
> [Open-Reasoner-Zero/Open-Reasoner-Zero](https://link.zhihu.com/?target=https%3A//github.com/Open-Reasoner-Zero/Open-Reasoner-Zero/tree/main)
>

阶跃星辰与清华团队发现，只使用带 **GAE (λ= 1，γ= 1) 的普通 PPO** 以及基于规则的简单奖励函数，**无需任何 KL 正则化**，就足以让模型在推理任务上表现出类似 R1-Zero 的“顿悟”现象（思考长度暴增，性能大幅提升）。目前该项目已全开源。



## 参考
+ [【手撕LLM-GRPO】你只管给Reward, 剩下的交给RL（附代码）](https://zhuanlan.zhihu.com/p/20812786520)
+ [揭开DeepSeek-R1的神秘面纱：GRPO 核心技术详解](https://mp.weixin.qq.com/s/jlduUciOX00mTpcvy-rX2g)
+ Google DeepMind研究员Jimmy关于PPO & GRPO 可视化介绍 [https://yugeten.github.io/posts/2025/01/ppogrpo/](https://yugeten.github.io/posts/2025/01/ppogrpo/)
+ 从PPO到Reinforce++，再对比GRPO - lym的文章 - 知乎 [https://zhuanlan.zhihu.com/p/22023807402](https://zhuanlan.zhihu.com/p/22023807402)


