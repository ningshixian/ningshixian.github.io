# ps: KL 散度回顾
> 信息量、熵、交叉熵、相对熵（KL散度）
>
> [KL estimators in RL](/LLM/9.RL%E4%BC%98%E5%8C%96%E7%AE%97%E6%B3%95-%E5%9F%BA%E7%A1%80/KL%20%E8%92%99%E7%89%B9%E5%8D%A1%E6%B4%9B%E4%BC%B0%E8%AE%A1%E6%96%B9%E6%B3%95) 看这个
>

**<mark>正向 KL（Forward KL）</mark>**：  $D_{\mathrm{KL} }(\pi_{\text{T} } \| \pi_{\theta}) = \mathbb{E}_{x \sim \pi_{\text{T} } }\left[\log \frac{\pi_{\text{T} } }{\pi_{\theta} }\right]$

+ 采样主体：从教师模型采样轨迹（ $x \sim p$），学生向老师学习（ $p \| q_\theta$）。
+ 惩罚机制：若 $p(x) > 0$ 但 $q_\theta(x) \to 0$，则比值 $\to \infty$，导致惩罚爆炸
+ 特点：**Zero-Avoiding**（避免 0）。凡是真实分布有值的地方，模型必须覆盖。`倾向于“质量覆盖”`

**因此，常用于传统蒸馏 (Off-policy KD / SFT)；但学生容量不够时会学出"四不像"**

| ![Forward KL](../img/77887bb05d36bb67.png) | ![Reverse KL](../img/5c946e920195d8c9.png) |
| --- | --- |




**<mark>反向 KL（Reverse KL）</mark>**：  $D_{\mathrm{KL} }(\pi_{\theta} \| \pi_{\text{T} }) = \mathbb{E}_{x \sim \pi_{\theta} }\left[\log \frac{\pi_{\theta} }{\pi_{\text{T} } }\right]$

+ 采样主体：从学生模型采样轨迹（ $x \sim \pi_\theta$），老师给学生打分（ $\pi_{\theta} \| \pi_{\text{T} }$）。
+ 惩罚机制：若 $q_\theta(x) > 0$ 但 $p(x) \to 0$，则比值 $\to \infty$，导致惩罚爆炸
+ 特点：**Zero-Forcing**（宁可为0）。凡是真实分布没有值的地方，模型绝不敢踩。`<font style="color:#000000;">mode-seeking（找众数）</font>`

因此，反向 KL 常用作** RL 阶段的惩罚项，它约束当前策略 ** $\pi_\theta$** 不要探索或偏离到基线模型 ** $\pi_{\text{ref} }$** 概率极低的未知/离群文本区域，防止模型策略崩溃或胡言乱语。**

:::info
总结

+ **Forward KL**：倾向于「质量覆盖」，**“一个都不放过”**（不敢遗漏，产生平滑、模糊或均值化）。
+ **Reverse KL**：倾向于「模式寻优」（mode-seeking），**“宁缺毋滥”**（只挑最有把握的单峰拟合，输出样本质量更高但多样性降低）。

:::



**<mark>Reverse KL 的 Mode-Seeking 性质</mark>**

OPD 选择 reverse KL 而非 forward KL 不是随意的。Reverse KL 具有 **mode-seeking** 性质：当学生概率为零的地方，KL 项也为零，梯度消失；因此学生会集中学习教师的某一个高概率 " 模式 "，而不是平均覆盖教师所有可能的输出。

这对推理任务恰恰合适。数学推理题有正确解题路径，不需要模型均匀地模仿所有可能的推导风格。Mode-seeking 的 OPD 让学生 " 找到一条教师认可的路并坚定地走下去 "，比 forward KL（试图覆盖教师所有输出）的效果更好。

此外，thinkingmachines.ai 博客指出 OPD 天然 **unhackable**：低 KL 总是对应着学生在模仿教师的好行为，不像 RL 的 reward function 可以被模型找到捷径绕过。



**KL in 蒸馏 vs. KL in RL**

| **特征** | KL 在蒸馏 (KD) 中 | KL **in RL** |
| :--- | :--- | :--- |
| **核心目的** | 知识迁移，模型模仿 | 正则化，限制策略漂移 |
| **比较对象** | Teacher 输出 vs. Student 输出 | 当前策略 vs. 参考策略 |
| **KL (P || Q)** | `<font style="color:rgb(35, 45, 54);">KL(Teacher || Student)</font>` | `<font style="color:rgb(35, 45, 54);">KL(Policy || Reference)</font>` |
| **在目标函数中** | 主要损失项 | 正则化项 |
| **优化驱动力** | 驱动 Student 接近 Teacher | 限制 Policy 远离 Reference 的程度 |
| **应用领域** | 模型压缩，监督学习 | 强化学习，人类反馈对齐 |


简而言之，在蒸馏中，KL 散度是**学习的目标**，用来拉近学生和老师；在 GRPO (RLHF) 中，KL 散度是**学习的约束**，用来防止优化后的策略“跑得太偏”。



---

# OPD：后训练的第三大核心范式
> [On-Policy Distillation - Thinking Machines Lab](https://thinkingmachines.ai/blog/on-policy-distillation/)
>
> [从技术报告看On-Policy Distillation的崛起: 大模型后训练新范式](https://zhuanlan.zhihu.com/p/2031101471563962191)
>

过去一年，大模型后训练路线出现了一个清晰变化：**OPD（On-Policy Distillation）正在成为事实上的后训练新范式**。从 **Qwen3** 用 OPD 高效训练轻量模型，到 **GLM-5** 用它修复多阶段 RL 后的能力遗忘；从小米 **MiMo-V2 **通过多教师 OPD 整合数学、代码、搜索等专家能力，再到 **DeepSeek-V4** 直接以 OPD 替代 mixed RL，各家技术报告都指向同一个趋势：后训练不再只是依赖昂贵的 RL 探索，而是越来越重视如何稳定、高效地把已有强模型的能力迁移到目标模型中。

小米 MiMo-V2 后训练流程图：

![](../img/9bb901c5f8f60a6e.png)

## 一、什么是 OPD
:::info
OPD 本质是**<mark>逆 KL</mark>**；通过将学生的logit与教师模型的logit对齐，最小化KL散度来微调学生模型 

:::

在大语言模型的后训练（Post-training）阶段，知识蒸馏（Off-policy Distillation）是实现模型轻量化与能力迁移的关键技术。传统的离线蒸馏方法通常让学生模型拟合教师模型生成的静态响应或下一词预测分布。然而，离线蒸馏存在严重的**曝光偏差（Exposure Bias）**：学生模型在实际推理自回归生成时，一旦偏离教师的分布轨迹，误差就会快速累积。

为了解决这一问题，在线策略蒸馏（On-Policy Distillation, OPD）逐渐成为标准范式。在 OPD 框架下，<u>学生模型根据当前策略针对提示词进行自主采样生成轨迹，然后由冻结的教师模型在学生实际访问的前缀上下文（Prefix Contexts）上提供逐 Token 的监督信号。这种机制确保了监督信号始终覆盖学生自身的错误分布，提供了密集的学习反馈。</u>



### 优势：消除分布偏移与 Mode-Seeking
为什么将蒸馏形式转为逆 KL 会显著提升生成质量？

+ **消除分布偏移（Mitigating Exposure Bias）**： 训练阶段学生就在自己的生成分布  $y \sim Q_\theta$ 下犯错、评估并调整；推理阶段的状态空间和训练阶段完全一致，不会出现“离开 Teacher 的投喂就不知道怎么走下一步”的分布漂移问题。
+ **Mode-Seeking（寻模特性，宁缺毋滥）**： 学生模型的参数量往往远小于教师模型（例如 7B 蒸馏 70B），其表达能力天然承载不了 Teacher 复杂的多峰语义空间。**逆 KL 的 Zero-Forcing 特性**允许学生放弃 Teacher 的部分分支，专注于抓牢 Teacher 概率极高、最鲁棒的单峰模式，从而在有限容量下生成语法连贯、确定性强、逻辑严密的高质量文本。



### OPD 的数学表达形式
先明确 OPD 的优化目标，

**输入：**

+ 当前待优化模型 student policy  $\pi_{\theta}$
+ 多个前序阶段 teacher checkpoints  $\pi_{\text{T} }$
+ 各 teacher 对应的训练 prompt 集合

**训练流程：**

1. 从不同 teacher 的训练集按比例采样 prompt  $x$
2. **On-policy 生成**：冻结当前参数，使用  $\pi_\theta$ 自回归采样生成完整路径  $y \sim \pi_\theta(\cdot \mid x)$
3. **逐 Token 评分：**针对生成序列中的每一个 token  $y_t$：
    - 计算 teacher 概率  $\pi_{\text{T} } (y_t|x,y_{<t})$
    - 计算 student 概率  $\pi_{\theta} (y_t|x,y_{<t})$
4. **OPD 的优化目标：**最小化学生到教师的逐 token 的`<font style="color:#DF2A3F;">反向 KL 散度</font>`**  
**目标函数强迫学生模型在每个位置严格拟合同步前缀下的教师输出分布

$ \mathcal{L}_{\mathrm{OPD&#125;&#125;(\theta)=\mathbb{E}_{x\sim\mathcal{D}_x,\hat{y}\sim\pi_\theta}\left[\sum_{t=1}^TD_{\mathrm{KL&#125;&#125;\left(\pi_\theta(\cdot\mid x,\hat{y}_{<t})\parallel\pi_T(\cdot\mid x,\hat{y}_{<t})\right)\right] 
= -\mathbb{E}_{x,\hat{y&#125;&#125;\left[\log \frac{\pi_T}{\pi_{\theta&#125;&#125;\right] $

在此公式中， $x$代表输入的提示词（Prompt），  $\hat{y}=\left(\hat{y}_{1}, \ldots, \hat{y}_{T}\right)$是学生模型当前策略  $\pi_{\theta}$ 自回归采样生成的完整响应， $\hat y_{<t}$ 表示第  $t$ 步之前的上文 Token 序列。 $D_{KL}$ 代表反向 KL 散度。

6. student 参数反向传播，梯度更新；
7. 重复直到模型恢复并融合前序阶段能力



### 工程实现极简
在已有 RL 训练框架（如 GRPO）之上接入 OPD，改动极小：只需把原来的 group-normalized advantage 替换为**<u>教师与学生的 log ratio</u>**：

![](../img/16247ce7741545f3.png)

![](../img/8aa6c7f9dc8ea77c.png)

其中 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">sg</font>` 是 stop-gradient 算子，防止梯度流回教师分布。博客将其描述为 "a one-line change on top of RL implementations"。GLM-5 和 MiMo 的论文都可以印证这一说法，二者都显式复用了自己的 RL 优化框架。

```python
# ==================== 原 GRPO 逻辑 ====================
# rewards: shape [G], 通过规则判题器(如数学题答案)或 Reward Model 打分
mean_r = rewards.mean()
std_r = rewards.std() + 1e-8
advantages = (rewards - mean_r) / std_r  # shape: [G, 1]
advantages = advantages.expand(-1, seq_len)  # 广播到每个 token

# ==================== 接入 OPD 逻辑 ====================
# 1. 在同一个 forward batch 中，让冻结的 Teacher 模型对 Rollout 出的轨迹计算 Log-Prob
with torch.no_grad():
  teacher_logits = teacher_model(input_ids, attention_mask).logits
  teacher_logps = get_per_token_logps(teacher_logits, labels)  # [G, seq_len]

# 2. 当前旧策略（或学生采样时）的 Log-Prob
student_logps = rollout_logps  # [G, seq_len]

# 3. 核心替换：直接以 (log pi_teacher - log pi_student) 作为每个 Token 的正优势
#    注：最小化 Reverse-KL 等价于最大化 log(Teacher / Student)
advantages = teacher_logps - student_logps  # shape: [G, seq_len]

# 4. 后续的所有逻辑：
#    - PPO Importance Weight (pi_new / pi_old)
#    - Clip 范围限制 [1 - eps, 1 + eps]
#    - Policy Loss 计算与反向传播
#    完全保持 100% 不变！
```

虽然代码逻辑改动极小，但在实际工程配置上有两个关键注意点：Teacher 的前向推理开销（Inference Cost）：

+ GRPO 的优势之一是省掉了 Critic 模型（通常为同尺寸或较小模型）；但 OPD 需要在 Rollout 阶段引入一个比学生更大（如 70B 蒸馏 8B）的 Teacher 模型做 Forward 计算。通常需要将 Teacher 放在推理引擎（如 vLLM/TensorRT-LLM）上作为打分服务（Scoring Worker）异步打标。是否保留组内均值（Group Baseline）：
+ 在实践中，虽然理论上  $\log \frac{P_{\text{teacher} } }{P_{\text{student} } } \$ 已经可以直接作为优势，但若直接使用该项，绝对数值往往存在偏移。许多工程实现（如 GKD 变体或 GRPO-OPD 混合体）仍会在 Group 维度或者 Token 序列维度做一次均值中心化（ $A_t - \bar{A}$），以进一步降低 Policy Gradient 的方差。



### 实验验证效率优势
thinkingmachines.ai 博客给出了迄今最清晰的对比数据（AIME'24 数学推理基准，从同一个 off-policy 蒸馏 checkpoint 出发）：

| 方法 | 得分 | 相对计算量 |
| --- | --- | --- |
| Off-policy 蒸馏（基线） | 60% | 1× |
| 纯 RL | 67.6% | 10× |
| On-Policy 蒸馏 | 74.4% | 1× |


OPD 以远低于纯 RL 的算力，实现了远超 off-policy 蒸馏、且优于纯 RL 的效果。Qwen3 在旗舰模型层面印证了这一结论，并将效率优势定量为 " 仅需完整 4 阶段 RL 训练的 1/10 GPU 时间 "。



## 二、OPD 的变种：各家实现的技术分歧
Qwen3（2025 年 5 月）是主要头部实验室中最早在技术报告中系统阐述 OPD 的。随后数月内，GLM-5（2026 年 2 月）、MiMo-V2-Flash（2026 年 1 月）、DeepSeek V4 相继跟进。但四家的实现在关键技术维度上存在显著分歧，形成了事实上的 "OPD 变种谱系 "。

GLM-5：修复多阶段 RL 的灾难性遗忘。GLM-5 的解法是将 OPD 作为最终收尾阶段：把 Reasoning RL 和 General RL 两个阶段的最终 checkpoint 同时作为教师，学生从自身分布采样，优化 reverse KL。

小米 MiMo-V2-Flash 将 **MOPD** 放在了后训练流水线的核心位置，而非收尾步骤。发现问题：同时提升数学推理会压制代码能力，提升代码能力又会损害通用对话质量。这是因为在一个统一参数空间内对多个目标同时做 RL，各目标的梯度方向会互相干扰。......**MiMo 的 MOPD 证明 KL + ORM（序列级结果奖励）的组合优于单独的任一方案。**

DeepSeek V4 的后训练场景是这四家中最复杂的：需要整合 10 个以上独立训练的专家模型，每个专家针对一个领域，还有三种推理强度变体（Non-think / Think High / Think Max），对应不同的 length penalty 和 context window 设置。V4 OPD 最显著的技术贡献是 **full-vocabulary logit distillation**，以及配套的工程基础设施。



### KL 计算粒度：Token-Level vs Full-Vocabulary
设在时间步 $t$，前文上下文为 $s_t = (x, y_{<t})$，全词表空间为 $\mathcal{V}$。学生分布为 $Q(\cdot \mid s_t)$，教师分布为 $P(\cdot \mid s_t)$：

+ **Token-level KL（多数团队）**：通过学生模型采样出具体的 Token  $y_t \sim S(\cdot \mid s_t)$，**仅在被选中的这单个 Token 处评估似然比**，将其视为蒙特卡洛单点估计：

$r_t(y_t) = \log \frac{Q(y_t \mid s_t)}{P(y_t \mid s_t)}$

+ **Full-Vocabulary KL（DeepSeek V4）**：在每个时间步 $t$，**不进行采样近似**，而是对整个词表 $\mathcal{V}$显式计算两分布之间的完整 KL 散度：

$D_{\text{KL} }\left(Q \parallel P\right)_t = \sum_{w \in \mathcal{V} } Q(w \mid s_t) \log \frac{Q(w \mid s_t)}{P(w \mid s_t)}$

| **维度** | **Full-Vocabulary KL（全词表）** | **Token-Level KL** |
| --- | --- | --- |
| **数学性质** | **解析解（Exact Analytical KL）**，无词表采样方差 | **单样本蒙特卡洛估计（MC Estimate）**，存在采样方差 |
| **监督密度** | 覆盖全词表，对未被选中的 Top-K 负样本也有梯度推拉 | 仅在选中的 Token 上给予单点标量反馈 |
| **计算复杂度** | $\mathcal{O}(\vert{}\mathcal{V}\vert{})$，前向需展开全词表 Softmax | $\mathcal{O}(1)$，仅需 `**Gather**` 命中 Token 的 Logit/LogP |
| **显存与通信** | 极高，需要保留/传输 $[B, T, \vert{}\mathcal{V}\vert{}]$ 张量或大核融合 | 极低，传输张量仅为 $[B, T]$ 的一维标量 |
| **优化稳定性** | 极高，梯度平滑，无需 PPO Clip 技巧 | 较低，受样本质量影响，需借助 Clip、Baseline 等 RL 技巧稳定 |
| **架构兼容性** | 偏离标准 RL 接口，难以直接塞入现成 PPO/GRPO 调度 | **100% 契合 RL 接口**（标量优势项替换即可） |




### 额外奖励信号：OPD vs MOPD
**纯蒸馏路线**（GLM-5、DeepSeek V4）：OPD 阶段只使用 KL 散度作为信号，完全不叠加 outcome reward。

GLM-5 的逻辑是：OPD 是最终收尾阶段，目标纯粹是 " 恢复能力 "，不需要再探索新的行为空间，只需高效对齐前序 RL checkpoint。DeepSeek V4 则是用 OPD 完全替代了 V3.2 中的 mixed RL 阶段，整个统一化过程只有 KL 信号驱动。



**OPD + ORM 混合路线**（MiMo MOPD，Section 4.4，Eq. 9）：

$\hat{A}_{\mathrm{MOPD}, t} = \mathrm{sg}\left[ \log \frac{\pi_{\mathrm{teacher} }(y_t \mid x, y_{<t})}{\pi_\theta(y_t \mid x, y_{<t})} \right] + \alpha \cdot \hat{A}_{\mathrm{ORM} }$

KL 项提供 token 级别的 dense 局部信号，ORM（Outcome Reward Model）项提供序列级别的 sparse 全局信号，二者通过系数 α 调和。



### 教师选取策略：同架构 checkpoint vs 异构多专家
1. **同架构前序 checkpoint（GLM-5）**：教师是同一个模型在 [Reasoning RL](https://zhida.zhihu.com/search?content_id=273730841&content_type=Article&match_order=1&q=Reasoning+RL&zhida_source=entity) 和 General RL 两个前序阶段训练完毕的 checkpoint。教师与学生共享完全相同的架构和词表，logit 空间天然对齐，实现最简单，信号质量最有保障。代价是教师的多样性受限——只有两个来自不同 RL 阶段的版本。
2. **多领域专家混合路由（MiMo）**：教师集合包括各领域 RL 专家（代码、数学、搜索、通用等）、[SFT 模型](https://zhida.zhihu.com/search?content_id=273730841&content_type=Article&match_order=1&q=SFT+%E6%A8%A1%E5%9E%8B&zhida_source=entity)，以及学生模型自身（用于 self-distillation，防止现有能力退化）。哪个任务路由到哪个教师由任务域标签决定。论文特别强调这种 "decoupled design enables easy integration of new teachers without restructuring the entire pipeline"——教师集合可以随时增减，无需重训流水线。
3. **10+ 万亿参数异构专家（DeepSeek V4）**：规模最大的多教师方案，独立训练 10 个以上专家模型，每个覆盖一个领域（数学、代码、Agent、指令跟随），每个领域还有三种推理强度变体（Non-think / Think High / Think Max）。
4. **大→小跨尺度蒸馏（Qwen3）**：教师固定为旗舰模型（Qwen3-235B-A22B 或 Qwen3-32B），学生是 0.6B 到 30B 的 6 个轻量模型。这是四家中尺度跨度最大的 OPD 应用，旨在将旗舰模型的 thinking/non-thinking 双模式能力整体迁移到边缘侧模型。



### OPD 在 Pipeline 中的位置
| 模型 | OPD 在 pipeline 中的位置 | 核心功能定位 |
| --- | --- | --- |
| Qwen3 | 轻量模型独立子流水线 | 替代完整 RL，效率优先 |
| GLM-5 | 最终收尾阶段 | 防灾难性遗忘，能力恢复 |
| MiMo | 主体第三阶段 | 多专家能力整合 |
| DeepSeek V4 | 统一化阶段（替代 mixed RL） | 10+ 专家知识压缩入单模型 |




## 三、范式总结：从参数空间整合到 Logit 空间整合
OPD 的核心贡献不仅在于训练效率，更在于它提供了一种**在 logit 空间而非参数空间整合知识**的方法论。

<mark>传统的知识整合方案（weight merge、adapter 叠加、混合 RL）都在参数空间操作，各专家能力的 " 干涉 " 不可避免。OPD 则绕开了这个问题：专家模型独立存在，它们的知识以 logit 分布的形式流入学生，而学生的参数在自身生成的轨迹上学习，两个空间的操作互不干扰。</mark>

这一洞察被四家团队从不同角度独立发现，并相继写入各自的技术报告，说明它触及了某种更深层的结构性真理：**语言模型的能力，在 logit 空间比在参数空间更容易合并、迁移和保留。**

随着专家模型的规模和数量持续扩大，OPD 作为 " 能力压缩与整合 " 的核心工具，其重要性将只增不减。



---

# 避坑指南
## Demystifying OPD - 26.07
> 论文：[Demystifying On-Policy Distillation: Roles, Pathologies, and Regulations](https://arxiv.org/pdf/2607.13399)
>
> 知乎解读：[解密在线策略蒸馏：作用、缺陷与约束机制](https://www.mlpod.com/papers/1558)
>

核心贡献是系统性解开了OPD训练不稳定的黑盒，明确了OPD的真实作用，并提出了零开销的修复方案

### OPD 加速探索而非能力扩展
论文纠正了领域内对OPD的普遍误解：

+ 传统认知将OPD视为知识蒸馏，认为其作用是把教师模型的能力传递给学生模型，扩展学生的能力上限
+ 该研究重新定位：**OPD本质是探索催化剂**，仅通过密集的Token级别引导，帮助学生模型在现有能力边界内找到正确的推理路径，无法扩展模型的绝对能力上限

### OPD训练崩溃的两大核心病因
研究揭示了OPD训练中高度不稳定（有时大幅涨分，有时直接发散）的根本原因：

1. **师生能力错位**（Student-Teacher Mismatch）：在知识蒸馏中存在一个广泛的思维定式：教师模型越强大，教出来的学生越好。令人反直觉的是最强教师的溃败：过强的教师模型产生的指导信号会与学生模型的分布脱节，导致训练崩溃。
2. **标准逆 KL 的结构缺陷**：标准逆 KL 散度优化目标中隐藏着被忽视的结构性缺陷，学生可以通过操纵输出长度（无尽探索/快速截断）骗取高额奖励，而无需真正改善推理逻辑。

### 零开销修复方案
论文针对两大病理提出了两个无需额外训练成本的调控方案：（**信号正则化**）

+ **硬裁剪**：直接截断不合理的梯度更新，杜绝梯度爆炸 $\Delta \tilde{\ell}_{t}=\operatorname{clip}\left(\Delta \ell_{t}, c_{\min }, c_{\max }\right)$
+ **对数压缩**：压缩教师和学生的Log-probability 差值，避免信号失衡  $\Delta \tilde{\ell}_{t}=\operatorname{sgn}\left(\Delta \ell_{t}\right) \cdot \log \left(1+\left|\Delta \ell_{t}\right|\right)$

实验表明，当师生能力差距不大时，对数压缩表现更好；当师生差距悬殊时，硬截断更有效。



## Rethinking OPD - 26.04
> [Rethinking On-Policy Distillation of Large Language Models](https://arxiv.org/abs/2604.13016) 来自清华
>
> 知乎解读：[https://zhuanlan.zhihu.com/p/2023482883415835093](https://zhuanlan.zhihu.com/p/2023482883415835093)
>

<u>OPD 在实践中常出现反直觉现象：</u>**<u>替换更大、Benchmark 分数更高的教师模型，学生训练反而更容易崩溃发散。</u>**

### OPD 成功的两大充分必要条件
Rethinking OPD 用严谨的对照实验证明：**OPD的成败，和老师的绝对分数几乎无关，只看两个核心条件有没有被满足**。用强老师训崩了，大概率是没满足这两个条件：

1. **思考模式重合度（Thinking Pattern Overlap）**：以局部 Top-k Overlap Ratio 衡量（即相同前缀下，师生各自 Top-k 预测 token 的交集比例）。重合度越高，蒸馏效率越好。
2. **教师需具备后训练增量知识**：教师的高分必须来源于强化学习（RL post-training）带来的真实探索增量，而非仅仅靠单纯扩大参数量（Scaling）产生的同分布概率平滑。

论文对 OPD 的成功机制解释是：OPD 不是靠纠正大量低概率 token 起作用，而是靠不断强化 student 和 teacher 已经共同认可的高概率 token 区域。只要这个重合区域能持续扩大，就形成正循环；如果一开始模式错位太严重，重合区域起不来，OPD 就失败。



### <mark>一些生产级实战 Recipe</mark>
1. **冷启动 SFT 缩小模式鸿沟**：若师生 Top-k 重合度过低，切忌直接开展 OPD。先用目标教师生成 100K–200K 条数据对学生做轻量级 SFT，将二者思维习惯对齐，再开启 OPD。
2. **Prompt 混合策略**：Prompt 模板必须与教师后训练阶段高度一致以保证 Overlap，但需同时混入 10%–20% 的分布外（OOD）Prompt，防止模型策略熵过早塌缩。
3. OPD 的 token support 不一定越大越好。sampled-token OPD 已经能接近 top-k OPD；Top-4、Top-16、Top-64 差距不大。但 Top-1 不稳定，因为它只盯 argmax token，模式太单一，容易造成 entropy 和 gradient norm spike。
4. OPD 的卖点是 dense token-level supervision，每个 token 都能得到 teacher 信号。但这篇论文强调：dense 不等于可靠。作者发现 response length 有 sweet spot（**推理长度甜蜜点）**：
    - **太短（&lt;1K tokens）**：密集信号提供的信息总量不足以显现优势。
    - **太长（>10K tokens）**：随着学生生成长度累积，student prefix 越偏离 teacher 熟悉的轨迹，teacher 在这些状态上的 token-level reward 变得不可靠（续写修正准确率从 1K 的 +0.37 暴跌至 16K 的 +0.02）。
    - **建议区间**：将探索长度控制在 **3K–7K tokens** 效果最优。

---

# KL 核心实现参考
在知识蒸馏中，教师模型的softmax概率分布被用作软标签（soft labels）。小模型仅学习软标签，并使用KL-Loss来优化模型的参数。

相较于之前的非大模型，如 BERT，LLM 的知识蒸馏遵循着相同的流程与逻辑，即如下图所示。其中的关键是计算 [Distillation loss](https://zhida.zhihu.com/search?content_id=241967880&content_type=Article&match_order=1&q=Distillation+loss&zhida_source=entity), 而 Distillation loss 的计算依赖于词表，因此 LLM 的蒸馏需要保证词表的一致性，异源模型无法进行直接蒸馏。

![](../img/5f4afc723a49a90d.png)

实际上 LLM 输出的 logits 经过 softmax 后，既不满足高斯分布，又不满足 GMM 分布。一些研究也发现，<mark>单纯的 FKL 和 RKL 损失对模型最终效果的影响并不明显，而二者的调和反而有更好的效果</mark>，如下：

![](../img/50c0507d2797bfd2.png)



以下为参考 [miniLLM](https://github.com/microsoft/LMOps/blob/main/minillm/finetune.py#L166) 实现的 <u>反向Kullback-Leibler散度（Reverse KLD）</u> 代码

```python
# Adapted from https://github.com/microsoft/LMOps/blob/main/minillm/finetune.py#L166
class KDLoss(nn.Module):
    """
    Language Model Knowledge Distillation Loss
    """

    def __init__(self):
        super().__init__()
        self.IGNORE_INDEX = -100

    def forward(self, logits: torch.Tensor, teacher_logits: torch.Tensor, label: torch.Tensor) -> torch.Tensor:
        # 将教师模型输出的logits转换为概率分布
        teacher_probs = F.softmax(teacher_logits, dim=-1, dtype=torch.float32)
        # 对学生模型的logits应用log_softmax
        logprobs = F.log_softmax(logits, dim=-1, dtype=torch.float32)
        # 将无穷值位置填充为0，防止无穷值参与后续计算导致 NaN 结果，确保损失函数在遇到异常值时依然能够正常工作
        inf_mask = torch.isinf(logits)
        prod_probs = torch.masked_fill(teacher_probs * logprobs, inf_mask, 0)
        # 在词汇表维度上求和，然后展平（本质上是计算每个位置的交叉熵期望值）
        x = torch.sum(prod_probs, dim=-1).view(-1)
        # 忽略不需要计算损失的位置
        mask = (label != self.IGNORE_INDEX).int()
        distil_loss = -torch.sum(x * mask.view(-1), dim=0) / torch.sum(mask.view(-1), dim=0)

        return distil_loss
```

具体执行过程可以参考 [OpenRLHF/examples/scripts/train_knowledge_distillation.sh at main · OpenLLMAI/OpenRLHF (github.com)](https://link.zhihu.com/?target=https%3A//github.com/OpenLLMAI/OpenRLHF/blob/main/examples/scripts/train_knowledge_distillation.sh)。



**以下为 **[**AKL.py**](https://github.com/wutaiqiang/LLM_KD_AKL/blob/main/AKL.py)** 代码**

+ 核心思想是自适应地区分教师模型预测中高置信度和低置信度的部分，并在知识蒸馏过程中给予不同的重视程度，从而提高知识迁移的效率。

```python
def get_ratio(teacher_logits, logits, mu=0.5):
    # 计算教师模型和学生模型概率分布之间的差异比例。
    # [B, L, V]
    teacher_logits = torch.masked_fill(teacher_logits, torch.isinf(teacher_logits), 0).to(torch.float32)
    logits = torch.masked_fill(logits, torch.isinf(logits), 0).to(torch.float32)
    
    teacher_probs = F.softmax(teacher_logits, dim=-1, dtype=torch.float32)
    student_probs = F.softmax(logits, dim=-1, dtype=torch.float32).detach()

    # 对教师模型的概率按降序排序，并相应重排学生模型的概率
    re_teacher_probs, idx = teacher_probs.sort(dim=-1, descending=True)
    re_student_probs = student_probs.gather(dim=-1, index=idx)

    # 计算两者概率的绝对误差
    errors = torch.abs(re_teacher_probs - re_student_probs)

    cum_sum = torch.cumsum(re_teacher_probs, dim=-1) # B,L,V
    mask = cum_sum > mu
    mask[:,:,0]=False #第一个概率一定要置False，对应第一个概率>0.5时mask全True

    # 计算高概率区域(s1)和低概率区域(s2)的误差总和
    s1 = torch.masked_fill(errors, mask, 0.0).sum(dim=-1)
    s2 = torch.masked_fill(errors, ~mask, 0.0).sum(dim=-1)

    # 返回两个区域的误差比例
    return s1/(s1+s2), s2/(s1+s2)

def get_kl(teacher_logits, logits, inf_mask, mask, ratio=None):
    # 计算KL散度损失，可选择加权。
    #ratio: [B,L]
    teacher_probs = F.softmax(teacher_logits, dim=-1, dtype=torch.float32)
    teacher_logprobs = F.log_softmax(teacher_logits, dim=-1, dtype=torch.float32)
    teacher_prod_probs =  torch.masked_fill(teacher_probs * teacher_logprobs, inf_mask, 0)
    teacher_x =  torch.sum(teacher_prod_probs, dim=-1).view(-1)

    logprobs = F.log_softmax(logits, dim=-1, dtype=torch.float32)
    prod_probs = torch.masked_fill(teacher_probs * logprobs, inf_mask, 0)
    x = torch.sum(prod_probs, dim=-1).view(-1) # [B,L]->[BL]

    # *mask 对padding等无效token的掩码处理
    if ratio == None:
        distil_loss = torch.sum((teacher_x-x) * mask.view(-1), dim=0) / torch.sum(mask.view(-1), dim=0)
    else:
        distil_loss = torch.sum((teacher_x-x) * ratio.view(-1) * mask.view(-1), dim=0) / torch.sum(mask.view(-1), dim=0)
    return distil_loss

def AKL(teacher_logits, logits):
    inf_mask = torch.isinf(logits) # [batch, seq, vocab]
    mask = (no_model_batch["label"] != -100).int() # [batch, seq]
    
    h_ratio, l_ratio = get_ratio(teacher_logits, logits)
    distil_loss = get_kl(teacher_logits, logits, inf_mask, mask, h_ratio) + get_kl(logits,teacher_logits, inf_mask, mask, l_ratio)
```


