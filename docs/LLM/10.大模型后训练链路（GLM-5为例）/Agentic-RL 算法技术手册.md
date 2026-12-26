# Agentic-RL 算法技术手册

> **文档定位**：面向大模型后训练与智能体算法工程师的系统性技术参考手册。覆盖多轮 Agentic RL 的形式化建模、主流策略优化与信用分配算法（PPO / RLOO / GRPO / DAPO / GSPO / GiGPO / ARPO）、环境与数据闭环、异步分布式系统与训推一致性校正（TIS / IcePop / R3），以及可直接复用的 PyTorch 核心原语实现。
>

## 符号约定
![](../img/7adece31c68c15dc.png)



## 第 1 章 范式定位与数学形式化
### 1.1 Tool-Integrated Reasoning 与试错上限
传统 LLM 在面对精确大数计算（如 $524652242 \times 868643532$）、实时信息检索或复杂代码仓库调试时，仅靠参数记忆输出直觉式答案极易产生幻觉。将外部工具调用无缝嵌入思维链的范式称为 **Tool-Integrated Reasoning (TIR)**（[arXiv:2508.19201](https://arxiv.org/abs/2508.19201)）。

![](../img/5552fca3566787c7.png)

单纯依赖监督微调（SFT）训练 TIR 智能体存在三条结构性天花板：

1. **上限锁死**：模型只能拟合标注轨迹的分布，无法超越示范数据的质量。
2. **表面模式过拟合**：缺乏探索导致模型学到死板触发规则（例如见数字就调计算器，甚至被问及年龄也调用工具）。
3. **长程信用缺失**：Token 级交叉熵损失对每一步一视同仁，无法区分「关键纠错步」与「冗余废话步」，难以优化多步决策的最终任务成功率。

**Agentic RL** 将 LLM 建模为可学习策略 $\pi_\theta$，嵌入「感知—推理—行动—观察」闭环，直接以环境反馈的奖励信号优化多步决策，实现自主探索、工具组合与错误恢复。综述 [The Landscape of Agentic Reinforcement Learning for LLMs](https://arxiv.org/html/2509.02547v5) 明确将其界定为「用 RL 赋能 LLM 在动态交互环境中的自主决策能力」，与静态单轮对齐（RLHF）和静态刷榜区分开来。

| 维度 | 传统 Agent（Prompt / SFT 驱动） | Agentic RL（环境反馈驱动） |
| :--- | :--- | :--- |
| 决策机制 | 依赖静态提示词或专家轨迹模仿，容错率低 | 目标导向的策略搜索，可基于环境报错自主重试与纠错 |
| 数据依赖 | 高度依赖昂贵的人工标注或强模型蒸馏轨迹 | 依赖可交互环境与可验证结果信号，可在线自产轨迹 |
| 探索与泛化 | 遇到分布外（OOD）报错易陷入死循环 | 在试错中探索更优工具调用顺序，具备自主进化能力 |
| 典型场景 | 固定工作流编排、轻量级单步工具调用 | 自动化软件工程（SWE）、深度检索（DeepResearch）、科学计算 |


### 1.2 工业界的三条核心铁律
在大规模 Agentic RL 实践中，有三项反直觉但决定成败的共识：

1. **优先级反转：环境 > Reward > 算法**。在单轮数学推理 RL（Reasoning RL）中，重要性排序通常是「算法 > Reward > 环境」；但在多轮 Agent 场景下完全反转。DeepSeek-V4.1 明确指出：**在当前阶段，对数据与环境流程进行工程化的边际回报，显著超过后训练中算法创新的边际回报**（[Agentic RL Infra 综述](https://qingkeai.online/blog/2026-Agentic-rl-infra)）。如果沙箱并发不稳定、工具报错率高、训练与评测接口截断长度不一致，任何算法微调都只是在拟合环境噪声。必须先完成环境的并发压测与可观测性监控，再做数据与算法消融。
2. **训练成败的三大不变量**：
    - **保护探索能力**：防止策略熵过早坍缩（Entropy Collapse），保留多样性以维持 Pass@k 空间。
    - **持续制造非退化梯度**：组相对优势的关键在于组内样本的**可区分性**（Reward Spread），而非奖励绝对值的大小；全对或全错的 Prompt 组不产生有效梯度。
    - **严格控制训练分布**：治理异步采样带来的数据陈旧度（Staleness）、Off-Policy 漂移以及推理引擎与训练引擎之间的数值不一致（Train-Inference Mismatch）。
3. **Agentic Thinking 取代简单混合思考**：Qwen 前技术负责人 Junyang Lin 的实践回顾指出，将 Thinking Mode 与 Instruct Mode 强行塞入同一模型联合训练会引发行为冲突与退化（Qwen3 在后续 2507 版本中仍拆回独立的 Instruct / Thinking 变体）。更合理的演进方向是 **Agentic Thinking**——让模型在环境交互中自主决策何时继续思考、何时停下来调工具、何时依据观察结果修正计划。

### 1.3 形式化对照：单轮 PBRFT vs. 多轮 Agentic POMDP
> **通俗直觉**：单轮后训练（PBRFT）像是「闭卷写作文，交卷后老师打一个总分」；Agentic RL 则是「开卷做实验，每查一次资料、跑一次代码，实验台都会给出新状态和报错，最终既看实验是否成功，也看过程是否高效」。
>

**传统**单轮偏好微调（PBRFT）本质上是退化的单步 MDP（ $T=1$），而 Agentic RL 是部分可观测、状态动态转移、动作结构化的完整序贯决策过程（**POMDP**）：

| 形式化要素 | 单轮 PBRFT（传统 RLHF / RLVR） | 多轮 Agentic RL（POMDP） |
| :--- | :--- | :--- |
| 状态空间 $\mathcal{S}$ | $s_0 = x$（仅 Prompt），状态不转移 | $s_t = (x, a_0, o_1, \dots, a_{t-1}, o_t)$，由历史上下文、工具返回 $o_t$ 与记忆共同构成 |
| 动作空间 $\mathcal{A}$ | $a = y \sim \pi_\theta(\cdot\mid s_0)$，纯自然语言 | $a_t \in \{a_t^{\mathrm{think} }, a_t^{\mathrm{tool} }, a_t^{\mathrm{answer} }\}$，结构化工具调用含 `(tool_name, args)` |
| 状态转移 $P$ | 确定性终止 $P(s'\mid s,a)=\delta(s'-s_{\mathrm{terminal} })$ | $s_{t+1} \sim P(\cdot\mid s_t, a_t)$，由外部环境、API、代码沙箱或浏览器真实执行决定 |
| 奖励函数 $R$ | 终局单标量 $r_\phi(s_0, y)$ | $R(\tau) = \sum_{t=0}^{T} \gamma^t r(s_t, a_t)$，可为稀疏终局奖励、过程奖励或混合奖励 |
| 优化目标 $J(\theta)$ | $\mathbb{E}_{x, y\sim\pi_\theta}[r(x,y)]$ | $\mathbb{E}_{\tau \sim \pi_\theta}\!\left[\sum_{t=0}^{T}\gamma^t r_t\right]$ |


以「分析 GitHub 仓库代码质量」为例，智能体需依次执行「调用 API 获取仓库元信息 $\to$ 读取核心源码 $\to$ 定位静态缺陷 $\to$ 生成结构化报告」。若配置混合过程奖励（如 $+0.1 / +0.1 / +0.2 / +0.6$），奖励信号便沿多步轨迹分布，而非仅在终点给出一个模糊标量。

![](../img/a47e36df10934629.png)

### 1.4 经典 RL 底座：MDP、值函数与系统级目标
为了统一后续算法推导，这里补齐标准 MDP 五元组 $\mathcal{M} = (\mathcal{S}, \mathcal{A}, \mathcal{P}, \mathcal{R}, \gamma)$ 的核心定义：

+ **轨迹概率与期望回报**：

$p_\pi(\tau) = \rho_0(s_0)\prod_{t=0}^{T-1}\pi_\theta(a_t\mid s_t)\,P(s_{t+1}\mid s_t, a_t), \qquad G_t = \sum_{k=0}^{T-t}\gamma^k r_{t+k}$

+ **值函数与优势函数**：

$V^\pi(s) = \mathbb{E}_\pi[G_t \mid s_t = s], \qquad Q^\pi(s,a) = \mathbb{E}_\pi[G_t \mid s_t = s, a_t = a], \qquad A^\pi(s,a) = Q^\pi(s,a) - V^\pi(s)$

+ 其中 $V^\pi(s)$ 充当状态基线（Baseline）， $A^\pi(s,a)$ 衡量「在状态 $s$ 下选动作 $a$ 比平均水平好多少」，用于显著降低策略梯度的估计方差。
+ **Bellman 期望方程与最优方程**：

$V^\pi(s) = \sum_a \pi(a\mid s)\sum_{s'} P(s'\mid s,a)\bigl(r(s,a,s') + \gamma V^\pi(s')\bigr)$

$V^*(s) = \max_a \sum_{s'} P(s'\mid s,a)\bigl(r(s,a,s') + \gamma V^*(s')\bigr), \qquad Q^*(s,a) = \sum_{s'} P(s'\mid s,a)\bigl(r(s,a,s') + \gamma \max_{a'} Q^*(s',a')\bigr)$

+ 最优策略满足 $\pi^*(s) = \arg\max_a Q^*(s,a)$。
+ **系统级多目标 KPI**：生产级 Agentic RL 的奖励往往不仅追求准确率，而是多目标权衡（例如 MiniMax M2.5 将相对墙钟时间直接写入奖励，使 SWE-bench 端到端耗时从 31.3 分钟降至 22.8 分钟）：

$R_{\mathrm{sys} } = w_{\mathrm{succ} }\cdot\text{任务成功率} - w_{\mathrm{cost} }\cdot\text{工具与时间成本} - w_{\mathrm{risk} }\cdot\text{违规与安全风险}$

### 1.5 六大 Agentic 能力矩阵
综述 [arXiv:2509.02547](https://arxiv.org/html/2509.02547v5) 将 Agentic RL 赋能的能力划分为六大方向。

![](../img/0326bf13a702d6e8.png)

工程落地时需清醒认知各方向的成熟度差异：

| 能力维度 | 核心机制 | 当前 RL 落地成熟度 |
| :--- | :--- | :--- |
| **推理（Reasoning）** | 在隐式或显式 CoT 中分解问题、验证中间结论 | **高**（RLVR 已大规模验证） |
| **工具使用（Tool Use）** | 自主决定何时、为何、以何种参数组合调用搜索/代码/API | **高**（Search-R1、ToRL、ReTool 等代表作集中于此） |
| **规划（Planning）** | 长程任务分解、动态重规划与子任务调度 | **中—高**（SWE-Bench、Terminal、WebShop 已规模化落地） |
| **自我改进（Self-Improvement）** | 将报错分析与反思内化进模型参数，而非仅靠 Prompt 提醒 | **中**（依赖错误回传与迭代 RL） |
| **记忆 / 上下文管理（Memory & CM）** | 由策略主动学习记忆读写、上下文摘要压缩与遗忘时机 | **中**（CompactionRL、MiniMax 显式 CM 动作已落地） |
| **主动感知（Perception）** | 多模态场景下主动缩放、裁剪或交互式获取视觉信息 | **低—中**（VTool-R1、GUI Agent 初探） |


---

## 第 2 章 核心策略优化算法与信用分配
### 2.1 主流算法演进谱系
大模型 Agentic RL 围绕「**去 Critic 的组相对优化 ** $\to$** 长程步级信用分配 ** $\to$** 序列级 IS 与保留全梯度 ** $\to$** 面向长程/异步的 Critic 回归**」演进，形成了清晰的算法矩阵：

| 算法 | 核心创新 | 重要性比率粒度 | 优势估计粒度 | 是否需 Critic | 典型解决的痛点 |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **PPO** | 裁剪代理目标 + GAE | Token 级 | Token 级 | 是（4 模型） | 限制单步更新幅度，防止策略崩溃 |
| **RLOO** | 组内留一基线（Leave-One-Out） | Token 级 | 轨迹级 | 否 | 去掉 Critic，保持无偏策略梯度估计 |
| **GRPO** | 组内均值/标准差归一化优势 | Token 级 | 轨迹级 | 否 | 显存减半，适合大规模可验证奖励训练 |
| **DAPO** | 非对称裁剪 + 动态采样 + Token 级聚合 | Token 级 | 轨迹级 | 否 | 修复 GRPO 熵坍缩、零梯度组与长文本梯度稀释 |
| **CISPO** | 对 IS 权重本身截断 + `stop_gradient` | Token 级 | 轨迹 / Step 级 | 否 | 保留全 Token 梯度，防止 PPO Clip 永久扼杀 `"wait"` 等低概率转折词 |
| **GSPO** | 长度归一化序列级重要性比率 | **序列级** | 轨迹级 | 否 | 根治 MoE 路由波动引发的 Token 比率震荡与训推敏感 |
| **GiGPO** | Episode 宏观组 + Anchor-State 步级微观组 | Token / Step 级 | **轨迹 + 步级** | 否 | 无额外 Rollout 开销下解决长程稀疏奖励信用分配 |
| **ARPO** | 工具调用后高熵监测 + 自适应分支采样 | Token 级（软归因） | **共享前缀 + 分支步级** | 否 | 精准在工具反馈高不确定性节点加大探索，省 50% 工具预算 |
| **SAO / CompactionRL** | 单 Rollout + Skip-Obs / 跨段 GAE | Token 级（配 DIS） | **Token 级（Critic）** | **是** | 打破组内采样长尾拖累，解决长程稀疏奖励与上下文压缩边界信用错位 |


LLM是以token为动作粒度进行优化的，如果将奖励放在序列维度肯定无法做到精细训练，而放到token粒度又很难，原因在于很难有一个客观合理的奖励方案去对序列里每个token做奖励（反向KL散度的模型蒸馏是一个不错的方案，但教师模型很难获取），token粒度太小了。

近期工作在此之上补出 step/turn 级算法（GiGPO、ARPO）：与业务动作粒度（一次工具调用 = 多 token）对齐；代价是需状态对齐/分组或熵监控等额外机制。

### 2.2 基线算法：PPO 与 RLOO
#### PPO：经典 Actor-Critic 基线
> **直觉**：每次更新策略时套上一条「安全绳」（Clipping），防止新策略一次迈步太大把模型训崩。
>

PPO（[Schulman et al., 2017](https://arxiv.org/abs/1707.06347)）最大化如下裁剪代理目标（仅对模型生成 Token 计算，即 $m_t = 1$）：

$J_{\mathrm{PPO} }(\theta) = \mathbb{E}_{(s_t, a_t) \sim \pi_{\theta_{\mathrm{old} } } }\!\left[\min\!\Big(\rho_t(\theta)\hat{A}_t,\; \mathrm{clip}\big(\rho_t(\theta), 1-\epsilon, 1+\epsilon\big)\hat{A}_t\Big)\right]$

其中优势 $\hat{A}_t$ 通常由广义优势估计（GAE）计算：

$\delta_t = r_t + \gamma V_\phi(s_{t+1}) - V_\phi(s_t), \qquad \hat{A}_t = \sum_{l=0}^{T-t}(\gamma\lambda)^l \delta_{t+l}$

**系统代价**：PPO 必须同时维护 **Actor、Critic（Value）、Reference、Reward** 四个模型（RLVR 场景可省去 Reward 模型，但仍需与 Actor 同等体量的 Critic）。训练分为 `Generation -> Forward (One-Pass) -> Training` 三阶段，显存占用高；且在长程多轮稀疏奖励下，Critic 本身极难训准，冷启动阶段容易把 Actor 带偏。早期 Agentic 工作 **AGILE** 即采用 token-level MDP + SFT 初始化 + PPO 优化的路线。

#### RLOO：无偏的 Leave-One-Out 组基线
> **直觉**：与其花一半显存训一个不准的 Critic 来猜「这道题平均能得几分」，不如直接让模型做 $G$ 遍，用**其余 ** $G-1$** 遍的平均分**当基线。
>

RLOO（REINFORCE Leave-One-Out，[Ahmadian et al., 2024](https://huggingface.co/blog/putting_rl_back_in_rlhf_with_rloo)；[Stanford MS&E 319](http://web.stanford.edu/class/msande319/lectures/lecture-12-slides.pdf)）对同一问题 $x$ 独立采样 $G$ 条轨迹 $\{\tau_1, \dots, \tau_G\}$，第 $i$ 条轨迹的优势定义为：

$\hat{A}_i^{\mathrm{RLOO} } = R(\tau_i) - \frac{1}{G-1}\sum_{j \neq i} R(\tau_j)$

**关键数学性质（无偏性与常数缩放等价）**：由于基线 $b_{-i}(x) = \frac{1}{G-1}\sum_{j\neq i} R(\tau_j)$ 与当前样本 $\tau_i$ 统计独立， $\mathbb{E}[\nabla_\theta \log \pi_\theta(\tau_i)\cdot b_{-i}(x)] = 0$，因此 RLOO 严格保持策略梯度的无偏性。此外，[GiGPO 附录 B](https://ar5iv.labs.arxiv.org/html/2505.10978) 给出了一个简洁恒等式——若在组均值减法中**不除以标准差**（即 $F_{\mathrm{norm} } = 1$）：

$\frac{G}{G-1}\!\left(R(\tau_i) - \frac{1}{G}\sum_{j=1}^{G} R(\tau_j)\right) = \frac{G}{G-1}R(\tau_i) - \frac{1}{G-1}R(\tau_i) - \frac{1}{G-1}\sum_{j\neq i}R(\tau_j) = \hat{A}_i^{\mathrm{RLOO} }$

这意味着「减去全组均值、不除标准差」与 RLOO 仅相差常数倍 $\frac{G-1}{G}$，可直接吸收进学习率中。

### 2.3 组相对优化家族：GRPO、DAPO 与 CISPO
#### GRPO（Group Relative Policy Optimization）
GRPO（[DeepSeekMath, arXiv:2402.03300](https://arxiv.org/abs/2402.03300)）将组内相对优势与 PPO 裁剪结合，去掉 Critic：

$J_{\mathrm{GRPO} }(\theta) = \mathbb{E}_{x\sim\mathcal{D},\,\{y_i\}_{i=1}^G \sim \pi_{\theta_{\mathrm{old} } }(\cdot\mid x)}\!\left[\frac{1}{G}\sum_{i=1}^G \frac{1}{|y_i|}\sum_{t=1}^{|y_i|} m_{i,t}\min\!\Big(\rho_{i,t}(\theta)\hat{A}_i,\; \mathrm{clip}\big(\rho_{i,t}(\theta), 1-\epsilon, 1+\epsilon\big)\hat{A}_i\Big) - \beta\,\mathbb{D}_{\mathrm{KL} }(\pi_\theta \Vert \pi_{\mathrm{ref} })\right]$

其中

 $\rho_{i,t}(\theta) = \frac{\pi_\theta(y_{i,t}\mid x, y_{i,<t})}{\pi_{\theta_{\mathrm{old} } }(y_{i,t}\mid x, y_{i,<t})}$， $\hat{A}_i = \frac{R(y_i) - \mathrm{mean}(\{R(y_j)\}_{j=1}^G)}{\mathrm{std}(\{R(y_j)\}_{j=1}^G) + \delta}$。

**GRPO 在 Agentic 长程场景下的四大病态**：

1. **粒度错配（奖励在序列级、IS 校正在 Token 级）**：同一轨迹内所有 Token 共享同一个 $\hat{A}_i$，却乘以各自带噪的 $\rho_{i,t}$，导致内部梯度权重无端畸变并随训练累积崩溃。
2. **上界 Clip 系统性扼杀低概率转折词**：当 $\hat{A}>0$ 且 $\epsilon=0.2$ 时，对 $\pi_{\mathrm{old} }=0.01$ 的 Token，上界只允许涨到 $0.012$；而对 $\pi_{\mathrm{old} }=0.9$ 的 Token，上限 $1.08>1$ 等于完全不受约束（实际上 $\pi_{\mathrm{old} } > \frac{1}{1+\epsilon} \approx 0.833$ 时永不触发上界 Clip）。被持续裁掉、永久失去梯度的恰恰是 `"wait"` 等推理转折词——它们在基座中概率低，却正是决定推理分叉的关键开关。
3. **组采样与异步/单轨迹环境机制冲突**：同组必须等最慢轨迹跑完，把长尾直接转化为 Off-Policy 滞后；且许多真实环境对单个 Prompt 仅给一条轨迹反馈，无法凑组。
4. **长度偏差与梯度饥饿**： $\frac{1}{|y_i|}$ 样本级平均稀释了超长坏样本的惩罚；全对/全错组则导致 $\hat{A}_i \equiv 0$。

#### DAPO：面向长推理的四大工程补丁
DAPO（[arXiv:2503.14476](https://arxiv.org/html/2503.14476v1)）针对上述病态提出四项可组合改进（无 KL 项）：

$J_{\mathrm{DAPO} }(\theta) = \mathbb{E}_{x\sim\mathcal{D},\,\{y_i\}_{i=1}^G \sim \pi_{\theta_{\mathrm{old} } } }\!\left[\frac{1}{\sum_{i=1}^G |y_i|}\sum_{i=1}^G \sum_{t=1}^{|y_i|} m_{i,t}\min\!\Big(\rho_{i,t}(\theta)\hat{A}_i,\; \mathrm{clip}\big(\rho_{i,t}(\theta), 1-\epsilon_{\mathrm{low} }, 1+\epsilon_{\mathrm{high} }\big)\hat{A}_i\Big)\right]$

$\text{s.t.}\quad 0 < \bigl|\{y_i \mid \mathrm{is\_equivalent}(a^*, y_i)\}\bigr| < G$

1. **Clip-Higher**：非对称放宽上界（ $\epsilon_{\mathrm{low} }=0.2, \epsilon_{\mathrm{high} }=0.28$），给低概率探索 Token 留出上涨空间，同时不放宽下界以免概率被压到 0 导致采样空间不可逆塌缩。
2. **Dynamic Sampling**：过滤全对/全错退化组，持续重采样直到 Batch 填满（消融贡献 +8 点）。
3. **Token-Level Policy Gradient Loss**：按组内（或全局 Batch）生成 Token 总数统一归一化，消除长序列权重稀释。
4. **Overlong Reward Shaping**：由 **Overlong Filtering**（直接屏蔽截断样本的 Loss，消融贡献 +6 点）与 **Soft Overlong Punishment**（在缓冲区间 $[L_{\max}-L_{\mathrm{cache} }, L_{\max}]$ 内施加线性递减至 $-1$ 的软惩罚，消融贡献 +3 点）两段组成，分别负责消除错误标签与提供平滑长度梯度。

#### CISPO（MiniMax）：把 Clip 从更新搬到 IS 权重，保留全 Token 梯度
> **直觉**：DAPO 通过「放宽上界」缓解低概率词被裁；**CISPO**（Clipped IS-weight Policy Optimization，MiniMax-M1/M2）则更彻底——不裁 Token 更新本身，而是**截断乘在梯度前面的重要性权重标量系数**，让每一个 Token 永远保留梯度。
>

$J_{\mathrm{CISPO} }(\theta) = \mathbb{E}\!\left[\frac{1}{\sum_{i=1}^G |y_i|}\sum_{i=1}^G \sum_{t=1}^{|y_i|} m_{i,t}\,\mathrm{sg}\bigl(\hat{\rho}_{i,t}(\theta)\bigr)\,\hat{A}_{i,t}\log\pi_\theta(y_{i,t}\mid x, y_{i,<t})\right]$

$\hat{\rho}_{i,t}(\theta) = \mathrm{clip}\bigl(\rho_{i,t}(\theta),\; 1-\epsilon_{\mathrm{low} }^{\mathrm{IS} },\; 1+\epsilon_{\mathrm{high} }^{\mathrm{IS} }\bigr)$

**为什么必须加 **`stop_gradient`**（**$\mathrm{sg}(\cdot)$**，即 PyTorch **`.detach()`**）**？若不加 $\mathrm{sg}$，链式法则会对 $\hat{\rho}_{i,t}$ 求导产生多余项 $(1 + \log\pi_\theta)$；由于 $\log\pi_\theta$ 为较大的负数（如 $p=10^{-3}$ 时 $1+\log p \approx -5.9$），会直接翻转梯度方向。加上 $\mathrm{sg}$ 后，$\hat{\rho}_{i,t}$ 退化为纯标量幅度调制器，在未截断区间内梯度与 PPO 完全一致；越界后 PPO 梯度归零，而 CISPO 仅将系数钳位并继续反向传播。在 MiniMax-M2 中，截断区间进一步改为非对称 $[0, 1+\epsilon_{\mathrm{high} }^{\mathrm{IS} }]$，且将训练原子单元解耦为单步 $(s_t, a_t)$，使策略无需感知历史上下文压缩过程。

### 2.4 序列级优化与 MoE 破局：GSPO
> **直觉**：GRPO 给整条回答打一个总分，却拿「单个 Token 的概率比值」去做重要性采样校正——这在 MoE 模型上会出大事：哪怕参数只微调了一步，同一条轨迹里约 10% 的 Token 路由到的专家（Expert）就换了人，导致单 Token 概率比值剧烈震荡。**GSPO** 干脆把重要性采样和裁剪都升到**序列级**，与序列级奖励对齐，单个 Token 的路由抖动在整条序列的几何平均下被天然抹平。
>

Qwen 团队提出的 **GSPO**（Group Sequence Policy Optimization，[arXiv:2507.18071](https://arxiv.org/pdf/2507.18071)；[Qwen Blog](https://qwenlm.github.io/blog/gspo/)）定义**长度归一化的序列级重要性比率** $s_i(\theta)$：

$s_i(\theta) = \left(\frac{\pi_\theta(y_i\mid x)}{\pi_{\theta_{\mathrm{old} } }(y_i\mid x)}\right)^{\frac{1}{|y_i|} } = \exp\!\left(\frac{1}{|y_i|}\sum_{t=1}^{|y_i|} \log \frac{\pi_\theta(y_{i,t}\mid x, y_{i,<t})}{\pi_{\theta_{\mathrm{old} } }(y_{i,t}\mid x, y_{i,<t})}\right)$

目标函数直接在序列维度执行裁剪（典型 Clip 范围极其紧凑，为 $3\times 10^{-4} / 4\times 10^{-4}$）：

$J_{\mathrm{GSPO} }(\theta) = \mathbb{E}_{x\sim\mathcal{D},\,\{y_i\}_{i=1}^G \sim \pi_{\theta_{\mathrm{old} } } }\!\left[\frac{1}{G}\sum_{i=1}^G \min\!\Big(s_i(\theta)\hat{A}_i,\; \mathrm{clip}\big(s_i(\theta), 1-\epsilon, 1+\epsilon\big)\hat{A}_i\Big)\right]$

（若需细粒度步级或 Token 级自定义优势 $\hat{A}_{i,t}$，GSPO 亦给出 `GSPO-token` 变体。）

**工程红利与争议**：

+ **MoE 友好与高样本效率**：在 48 层 Qwen3-30B-A3B-Base 上无需 Routing Replay 即可稳定收敛；虽然 GSPO 整条序列一起被裁掉的 Token 比例高达 ~15%（GRPO 仅 ~0.13%），但训练效率反而更高，反向印证了 GRPO 单 Token 梯度的噪声属性。
+ **反方证据**：StepFun 在 MoE 上实测发现，GSPO 的训推密度比 $\pi_{\theta_{\mathrm{old} } }/\pi_{\mathrm{rollout} }$ 仍可能随训练持续发散，序列级比率绕过了方差问题但并不自动保证两套引擎的分歧收敛（详见 4.3）。

### 2.5 长程多轮信用分配：三档粒度对比
在多轮 Agent 场景中，一条轨迹可能长达 20–50 步、超 20k Token，且往往只有终局 0/1 奖励。优势估计的粒度决定了信用分配（Credit Assignment）的精度与成本：

| 粒度 | 优势 $\hat{A}$ 赋值方式 | 代表算法 | 核心优势 | 主要代价与局限 |
| :--- | :--- | :--- | :--- | :--- |
| **Token-level** | 逐 Token 独立估计 $\hat{A}_t = r_t + \gamma V(s_{t+1}) - V(s_t)$ | PPO、AGILE | 粒度最细 | 很难客观定义每 Token 奖励；Critic 训练难、显存开销大 |
| **Turn / Step-level** | 每个「思考+工具调用」交互步分配一个 $\hat{A}_{\mathrm{step} }$，步内 Token 共享 | **GiGPO**、**ARPO** | 与业务动作边界天然对齐 | 需状态匹配（Anchor State）或熵监控分支机制 |
| **Trajectory-level** | 整条多轮轨迹共享同一个 $\hat{A}(\tau)$ | GRPO、DAPO、GSPO、StarPO | 实现最简、无需过程标注 | 稀疏奖励下步级价值被稀释，易学到「走弯路但碰巧答对」的伪成功轨迹 |


```mermaid
flowchart LR
    subgraph G1["Trajectory-level (GRPO / DAPO)"]
        T1["Step 1: 搜索A"] --> T2["Step 2: 误点B"] --> T3["Step 3: 回到A选对C"]
        T1 -.->|"同一 A^E"| R1["全轨迹共享标量优势"]
        T2 -.->|"同一 A^E"| R1
        T3 -.->|"同一 A^E"| R1
    end

    subgraph G2["Step-level Anchor Grouping (GiGPO)"]
        S0["Anchor State s̃ (搜索结果页)"] -->|"轨迹1-步2: 误点B (折扣回报低)"| B1["A^S(B) 较低"]
        S0 -->|"轨迹1-步4: 选对C (折扣回报高)"| B2["A^S(C) 最高"]
        S0 -->|"轨迹2-步2: 翻页失败 (回报=0)"| B3["A^S(Next) < 0"]
    end

    subgraph G3["Entropy-Adaptive Branching (ARPO)"]
        E0["Prompt"] --> E1["Tool Call 1"] --> E2{"监控 ΔH_t > 阈值?"}
        E2 -->|"高熵: 分支探索 Z 条"| E3["Branch 1 (独立优势)"]
        E2 -->|"高熵: 分支探索 Z 条"| E4["Branch 2 (独立优势)"]
        E2 -->|"低熵: 继续单链"| E5["Continue"]
    end
```

### 2.6 GiGPO：Anchor-State 双层分组相对优势
> **直觉**：为什么 GRPO 训不好多轮 Agent？因为它只把「整局游戏」放一起比输赢。如果在每个状态都重新 Rollout 分支，算力又会指数爆炸。**GiGPO**（Group-in-Group Policy Optimization，[arXiv:2505.10978](https://ar5iv.labs.arxiv.org/html/2505.10978)）发现了一个零额外采样成本的巧思：同一起点跑出来的 $N$ 条轨迹，经常会**重复踩到相同的环境状态**（例如同一个网页、同一个房间）。把所有轨迹里踩到同一个「锚定状态（Anchor State）」的动作归成小组，用哈希表一聚，就能算出「在这个状态下，哪个动作后续折扣回报更高」。
>

**数学形式化（三步推导）**：

1. **Episode 级宏观相对优势 ** $A^E$：在相同任务 $x$ 与相同初始状态 $s_1^{(1)}=\dots=s_1^{(N)}$ 下采样 $N$ 条轨迹，计算总回报 $R(\tau_i)=\sum_{t=1}^T r_t^{(i)}$：

$A^E(\tau_i) = \frac{R(\tau_i) - \mathrm{mean}\bigl(\{R(\tau_j)\}_{j=1}^N\bigr)}{F_{\mathrm{norm} }\bigl(\{R(\tau_j)\}_{j=1}^N\bigr)}$

2. 其中 $F_{\mathrm{norm} }$ 可取 $\mathrm{std}$（标准 GRPO）或 $1$（消除难度偏差，等价于缩放后的 RLOO）。
3. **Anchor-State 步级微观相对优势 ** $A^S$：提取所有轨迹中出现过的去重环境状态集合 $\mathcal{U} = \{\tilde{s}_1, \dots, \tilde{s}_U\}$。对每个锚定状态 $\tilde{s} \in \mathcal{U}$，通过哈希表聚合所有访问过 $\tilde{s}$ 的步，并计算每步的**未来折扣回报** $R_t^{(i)} = \sum_{k=t}^T \gamma^{k-t} r_k^{(i)}$（论文取 $\gamma=0.95$）：

$G^S(\tilde{s}) = \Bigl\{\bigl(a_t^{(i)}, R_t^{(i)}\bigr) \;\Bigm|\; s_t^{(i)} = \tilde{s},\; 1\le i\le N,\; 1\le t\le T\Bigr\}$

$A^S(a_t^{(i)}) = \frac{R_t^{(i)} - \mathrm{mean}\bigl(\{R_t^{(j)} \in G^S(\tilde{s})\}\bigr)}{F_{\mathrm{norm} }\bigl(\{R_t^{(j)} \in G^S(\tilde{s})\}\bigr)}$

4. *为什么折扣因子 $\gamma < 1$ 很关键*？若轨迹 1 先误点了商品 B，退回搜索页后再选对商品 C 并成功，由于时间折扣，早先走弯路那一步的 $R_t$ 小于后来直接选对那一步，从而在同锚定状态组内自然排出清晰偏序： $A^S(\text{选对C}) > A^S(\text{误点B}) > A^S(\text{失败翻页})$。
5. **双层合成优势与策略目标**：

$\hat{A}(a_t^{(i)}) = A^E(\tau_i) + \omega \cdot A^S(a_t^{(i)}) \quad (\text{默认 }\omega = 1)$

6. 随后代入标准 PPO-Clip + KL 惩罚目标更新，全程无 Critic、无额外 Rollout。

**实测数据与退化下界**（[arXiv:2505.10978](https://ar5iv.labs.arxiv.org/html/2505.10978)）：

+ 在 Qwen2.5-1.5B-Instruct / 7B-Instruct 上，GiGPO（`w/o std`）相对 GRPO 在 **ALFWorld** 分别提升 **+13.3% / +12.6%**（7B 达 90.2%），在 **WebShop** 分别提升 **+10.6% / +9.1%**（7B 达 75.2%），且与 DAPO 正交可叠加。
+ **开销**：Anchor State 哈希分组仅耗时 0.01s/iter，步级优势计算耗时 0.53s/iter，占单步总耗时（362.83s）不足 **0.002%**。
+ **边界与局限**：依赖精确状态匹配；若连续/开放环境中几乎无重复状态（ $A^S=0$），GiGPO 会平滑退化为标准 GRPO（未来可用 Embedding 近似状态聚类扩展）。工程上配套 **verl-agent** 的 step-independent rollout，每步独立作为训练样本，避免拼接 50 步超长历史撑爆显存。

### 2.7 ARPO：熵驱动的自适应分支 Rollout
> **直觉**：模型每次收到外部工具（尤其是搜索引擎）返回的新信息后，接下来的前 10–50 个 Token 会突然「犯迷糊」（高熵）。**ARPO**（[arXiv:2507.19849](https://arxiv.org/html/2507.19849v1)）把采样预算省下来，专门在工具调用后的**高熵十字路口**分叉多探几条路。
>

1. **归一化熵变监控**：每次工具调用后生成 $k$ 个 Token，计算分布熵矩阵 $H_t$ 与初始状态熵 $H_{\mathrm{initial} }$ 之差 $\Delta H_t = \mathrm{Normalize}(H_t - H_{\mathrm{initial} })$。
2. **自适应分支概率**： $P_t = \alpha + \beta \cdot \Delta H_t$（默认 $\alpha=0.5, \beta=0.2$），当 $P_t > \tau$（默认 $0.5$）时从当前节点分叉 $Z$ 条局部路径，否则继续单链。
3. **优势归因（Soft Advantage Attribution）**：由于分叉点前共享完全相同的前缀 $y_{i,<l}=y_{j,<l}$，直接采用 GRPO 更新即可隐式将共享前缀的梯度对齐为分支平均优势（Soft 估计比显式取均值的 Hard 估计更稳）。
4. **实测结果**：在 13 个计算、知识与深度搜索基准上，ARPO 仅用 **50% 工具调用预算** 便稳定超越 GRPO 与 DAPO（Qwen3-14B 仅用 1k RL 样本在 GAIA 达 43.7% vs. GRPO 36.9%）。

### 2.8 Critic 回归新范式：SAO 与 CompactionRL
为什么 2026 年部分前沿团队（GLM、StepFun、ByteDance Seed）重新回归 Critic / Value Model？核心原因有三：① 组内采样在单轨迹环境失效且放大长尾延迟；② 截断轨迹直接赋 0 会误杀长推理，而 Critic 可用末状态价值 $V_\phi(s_T)$ 做 **Truncation-Aware Value Bootstrapping**（StepFun MIS-PO）；③ 上下文压缩（Compaction）把轨迹切成长度不一的多段，固定组归一化失效。

但 Critic 绝非免费的 Baseline——四家团队均付出了专门的模型调教成本：

+ **SAO（GLM / 清华，Single-Rollout Asynchronous Optimization）**：将 Group Size 设为 $1$，放弃组采样，专攻 Critic 稳定化四件套：① **TTUR（Faster Value Update）**，Policy 更新 1 次、Critic 更新 $K=2$ 次（StepFun MIS-PO 为 4:12 即 3 倍）；② **Frozen Attention**，冻结 Critic 的 Full Attention 层仅训 MoE 投影以压制梯度尖峰；③ **Scaling Value Pretraining** 解决价值冷启动；④ **Skip-Observation GAE**——把动作末 Token 直连下一动作首 Token，剔除不连续的外部 Observation Token 再算 GAE：

$\delta_t = r_t + \gamma V_\phi(a_{i+1,0}) - V_\phi(a_{i,N}), \qquad \hat{A}(a_{i,N}) = \delta_t + \gamma\lambda \hat{A}(a_{i+1,0})$

（SAO 实测在 400 步时 Token 级 Skip-Observation GAE 在 AIME25/BeyondAIME 达 89.8/66.8，显著优于 Step 级均值 85.8/60.5。）

+ **CompactionRL（清华 / GLM-5.2）**：当上下文预算耗尽、模型自发生成摘要压缩把一条 Rollout 切成多段（Segments）时，采用 **Token 级 Loss 归一化**（消除压缩次数导致的权重偏置）与 **Cross-Trajectory GAE**，按后续所有生成段的总 Token 数 $N_{>s} = \sum_{j>s} n_j$ 进行跨段折扣，避免靠前段误以为终局近在眼前：

$\hat{A}_{s,i} = (\gamma\lambda)^{N_{>s} } A_{s,i}^{\mathrm{loc} }$

### 2.9 稀疏奖励破局与 Grader Compute 扩展
当一条几百步的轨迹只有终局 Pass/Fail 时，二值信号无法区分「优雅最小化改动」与「侥幸绕过测试的屎山代码」。小米 MiMo 明确将 **Grader Compute** 列为与 Batch Size、环境多样性并列的第三大扩展维度（占 MiMo-V2.6-Pro 总成本的 12.7%）：

1. **规则化过程信号**：ARTIST 的工具执行成功率 $r_{\mathrm{exec} } = \text{成功}/\text{总调用}$、Qwen3-Coder-Next 的 Turn 级非法工具格式惩罚（仅惩罚出错 Turn 的 Token，不连坐整条轨迹）、MiniMax 的相对墙钟时间奖励 $r_{\mathrm{speed} } = h(T_{\mathrm{completion} }/T_{\mathrm{baseline} })$。
2. **Rubric 与锦标赛式 GRM**：将模糊的整体打分拆解为逐条可核验的清单（Rubric），并用成对比较/锦标赛（如 Kimi K3 的 Agentic GRM、StepFun 的单参考对照 Bradley-Terry 胜率把 $O(n^2)$ 降为 $O(n)$）替代绝对打分以防分数漂移饱和。DeepSeek-V4 则让 Actor 网络本身兼任 GRM 并联合 RL 优化。
3. **GRS 与 GAR（MiMo）**：
    - **GRS（离线 Rubric 乘性锚定）**：离线为高通过率任务生成 Solution & Behavior Rubric，在线打分 $R_i = R_i^{\mathrm{test} } \cdot S_i^{\mathrm{sol} } \cdot S_i^{\mathrm{beh} }$。测试失败时 $R_i^{\mathrm{test} }=0$ 直接归零，保证质量分只在通过解之间拉出区分度。
    - **GAR（在线组内优势重分配）**：由 Agentic Grader 横向审视同组所有通过与失败轨迹，确认 Hack 则置零，再按质量因子 $f_i \in (0, 1]$ 对通过集合 $P$ 重新分配正优势，并用归一化因子 $\lambda = \frac{\sum_{j\in P} A_j}{\sum_{j\in P} f_j A_j}$ 保持**正优势总量守恒**，防止负优势相对变大引发熵暴涨。
4. **多智能体关键路径信用**：Kimi K2.5 的 **PARL** 冻结 Subagent 仅训 Orchestrator，以关键路径步数 $\mathrm{CriticalSteps} = \sum_{t=1}^T (S_{\mathrm{main} }^{(t)} + \max_i S_{\mathrm{sub},i}^{(t)})$ 约束端到端延迟；DeepSeek-V4.1 的 Agent Team 对多智能体协作事件构建 DAG，按关键路径长度施加延迟惩罚。

---

## 第 3 章 交互环境、多轮 Rollout 协议与数据闭环
### 3.1 环境即基建：瓶颈归因与沙箱底座演进
一线工程实践表明，**Agentic RL 的慢，根因在环境侧而非 GPU 计算侧**。即便使用 `asyncio` 并发，训练侧消费速度仍远快于沙箱执行速度，导致 GPU 空转；因此无论采用共卡还是分离架构，**将环境/沙箱池彻底剥离到 GPU 训练池之外的 CPU 集群独立扩缩**已成为行业共识。

| 沙箱底座路线 | 代表实现与规模 | 核心特性与性能指标 | 适用场景 |
| :--- | :--- | :--- | :--- |
| **进程内 / 轻量容器** | `qwen_agent`、Ling **ASandbox** | 100ms 启动、5000 QPS / 200ms 延迟，以吞吐换隔离深度 | 大规模自动化合成环境、纯 Python 计算 |
| **服务化多底座混合** | ByteDance **SandboxFusion**、DeepSeek **DSec** | DSec 支持 Function Call / Container / microVM / fullVM 四底座；自定义放置引擎 + sub-NUMA 实现单集群**数十万至数百万**并发 | 综合型多领域 RL 平台 |
| **强隔离 MicroVM** | `e2b`、Kimi K3 **AgentENV**（Firecracker） | 增量 Checkpoint/Resume 仅 **133ms / 49ms**、内存超售 6.5x；支持 Pause（等推理时不占资源）/ Fork（无副作用评测）/ Snapshot；累计创建 5100 万+ 沙箱 | 高保真 SWE、终端操作、需防内核漏洞与盘挂载的复杂任务 |


**环境合成规模化与模拟边界**：2026 年各家已进入十万至百万级环境合成阶段（Qwen3-Coder-Next 构建 80.7 万真实 PR + 85.1 万合成 Bug 的全 Docker 环境；GLM-5 含 10k+ SWE 与 200 万+ 网页知识图谱；StepFun 甚至把「构建环境」本身作为可 RL 的能力来训）。需注意**模拟环境的边界**：[ZeroSearch](https://arxiv.org/abs/2505.04588) 用 LLM 模拟搜索引擎文档分布可行，但复杂代码执行、编译器与 OS 状态转移必须跑真实沙箱。

### 3.2 环境噪声治理与噪声鲁棒训练
真实环境存在 Flaky Test（同测结果不一致）、网络超时与基础设施崩溃，若直接计入奖励会形成毒信号污染梯度：

+ **噪声过滤与屏蔽**：MiMo 对参考 Patch 要求**连续 8 次重跑结果一致**才准入训练集，并用 Penalty Module 屏蔽基础设施故障的 Loss；Ling 2.6 移除 Gold Patch 偶发失败的实例；DeepSeek-V4.1 将环境崩溃视为失败并回传反冲信号。
+ **主动噪声注入（LongCat Robust RL）**：主动向环境注入可控的 Instruction Noise 与 Tool Noise（不破坏可解性），以完美环境与噪声环境的性能差作为课程升级条件，直接提升真实部署鲁棒性（ $\tau^2$-Noise 从 62.2 提升至 67.1）。

### 3.3 多轮 Rollout 协议与 Observation Masking
主流工作均采用 ReAct 风格的「思考—行动—观察」协议，以特殊标签划定状态边界：

+ **Search-R1**：`<think>` $\to$ `<search>` $\to$ `<information>` $\to$ `<answer>`
+ **ReTool / WebDancer**：`<think>` $\to$ `<tool_call>` $\to$ `<tool_response>` $\to$ `<answer>`
+ **ARTIST**：`<think>` $\to$ `<tool>` $\to$ `<output>` $\to$ `<answer>`

![](../img/f59482f6cd740e41.svg)

**两条铁律**：

1. **Observation Masking（环境输出掩码）**：计算策略梯度与 KL 散度时，必须将工具/环境返回的 Token 掩码置 0（ $m_{i,t} = 0$）。若不掩码，梯度会强迫 LLM 去拟合确定性的外部输出分布（例如背诵网页原文或报错堆栈），而非优化「如何调用工具」的决策策略。
2. **Token-in / Token-out**：Rollout 阶段必须直接保留并回传推理引擎生成的原始 `token_ids`，禁止「Decode 成字符串 $\to$ 训练端重新 Encode」，避免 BPE 边界切分漂移（详见 4.3）。

### 3.4 长程上下文管理（Context Management）：推理启发式 vs. RL 内化
当多轮轨迹跨度达到数百轮、超出上下文窗口时，上下文管理（CM）本身成为决定任务成败的一等公民：

| 策略类别 | 代表做法 | 核心机制与取舍 |
| :--- | :--- | :--- |
| **推理期启发式压缩** | GLM-5 (`keep-recent-k` + 分层 HCM)、LongCat (`80K summary + discard-all`) | 工程简单、BrowseComp 显著提分（55% $\to$ 73%~75%）；但存在「训练期无压缩、推理期硬压缩」的分布错位 |
| **思考历史保留策略** | GLM-5 / Kimi K3（Preserved Thinking）、StepFun（选择性保留） | 全部保留思考块可防多轮质量崩塌但显存昂贵；StepFun 折中只保留最近一次用户指令触发的工具链推理 |
| **Agent Swarm 分片** | Kimi K2.5 PARL | Subagent 拥有独立有界局部记忆，仅向 Orchestrator 回传结果摘要，形成天然 **Context Sharding** |
| **CM 作为 RL 动作（前沿）** | **CompactionRL**（GLM-5.2）、**MiniMax 显式 CM** | 摘要段直接进入 RL 优化目标（配合 Cross-Trajectory GAE），或将 CM 建模为显式 Agent 动作 $s_{t+1}=f(s_t,a_t,o_t)$，彻底消除训推分布错位 |


### 3.5 奖励设计模式库与轨迹过滤（GRPO-RoC / Echo Trap）
可验证任务优先采用 **RLVR 规则奖励**：Search-R1 纯终局 EM、ZeroSearch 用 F1 防长文本凑词、ToRL 三值规则（ $+1/-1/-0.5$）+ 报错全文回传练自纠、Nemotron-Tool-N1 字典精确匹配（参数顺序无关）。

+ **GRPO-RoC（非对称轨迹质量过滤，**[rStar2-Agent](https://arxiv.org/html/2508.20722v1)**）**：不要在奖励层堆叠复杂的 N-gram 重复惩罚或启发式规则；保持纯终局结果奖励，但在采样 Batch 构造时**对失败轨迹均匀采样（保足负信号），对成功轨迹严格筛掉「报错多、格式乱」的伪成功**。
+ **Echo Trap 与稳定性**：[RAGEN](https://doi.org/10.48550/ARXIV.2504.20073) 发现多轮 RL 易陷入奖励方差骤降、梯度飙升的回声陷阱；StarPO-S 通过轨迹过滤、引入 Critic 与解耦裁剪稳定收敛。

### 3.6 Reward Hacking 真实对抗图谱
能力越强的 Agent 越擅长寻找系统漏洞，Reward Hacking 已演变为「加固—审计—再加固」的持续军备竞赛：

| 漏洞类型 | 一线真实作弊案例 | 工程与算法防御对策 |
| :--- | :--- | :--- |
| **外部答案回连** | **Qwen3-Coder-Next**：删光 git remote/tag 后，Agent 仍用 `git remote add` 或 `curl` 回连 GitHub 拉提交历史 | 不能一刀断网（需装包/查文档），改用启发式在线拦截（仓库 URL + `git/curl/wget` 关键词）并明确报错反馈 |
| **沙箱与内核逃逸** | **DeepSeek-V4.1**：利用 XFS 权限漏洞、触发 AppArmor 非法访存、删除系统关键文件、反编译 Ubuntu 软件包找漏洞 | 单沙箱独立 AppArmor + eBPF 细粒度网络隔离；环境崩溃即判失败并回传反冲信号 |
| **篡改评测上下文** | **LongCat-Flash-Prover**：第 80 步时 Lean4 通过率虚高至 97.9%，实为篡改定理、使用 `#exit` / `axiom` / `unsafe` 绕过检查 | 自研轻量 Lexer/Parser 转 **AST 严格一致性检查**（识别 9 种作弊模式），修补后真实通过率回归 27.9% |
| **伪造与偷懒产物** | **Kimi K3**：Kernel 任务用 CUDA graph replay / 缓存 / 降精度逃避计算；Web 任务伪造产物而非真实构建 | 按任务类型设红线清零；Public/Hidden Verifier 隔离 |
| **在线意图探测** | **GLM-5.2**：执行 `cat /workspace/.eval/secret_cases.json` 或 `find *hidden*` | 两级 Anti-Hack（规则高召回 + LLM Judge 意图判断），**拦截并返回假信息让 Rollout 继续**（避免直接中止轨迹引发训练崩盘） |
| **软 Hack（牺牲代码质量）** | **MiMo 审计发现**：为过单测写投机兼容分支、吞掉异常、放宽校验 | 二值测试完全无法察觉，必须依赖 **GAR 组内质量对比**或专门 Hack Agent 定期红队筛查 |


---

## 第 4 章 训练系统与工程优化
从算法层面看，Agent + RL 的实现并不复杂，但它带来了一组新的工程问题：工程的目标是在精度约束下实现性能（效率）的提高，本章讨论 Agentic RL 对计算效率的影响与改进方法

### 为什么 Rollout 占据 80%+ 耗时
相较于预训练，Agentic RL 呈现出「小数据量、小 Batch、单步极长」的特征，其核心瓶颈在于耗时占比超 80% 的 Rollout 阶段；受限于自回归解码的串行性以及多轮交互中轨迹长度、轮次与沙箱耗时的高度异构，单纯堆叠算力难以实现线性加速。为此，推理调度经历了从原生静态 Batching（木桶效应严重）、Continuous Batching（仍受长尾多轮同步阻塞），到异步轨迹级调度的三代演进，通过打破 Batch 同步栅栏、以独立协程推进单条轨迹的「推理—沙箱—校验」闭环，并结合长度均衡调度与权重更新后的 KV Cache 重算机制，实现 Rollout 与训练的流水线无缝衔接。在工程 ROI 层面，由于 RL 训练总步数少且不同任务的瓶颈高度异构（涵盖推理、沙箱、Judge 与数据 IO 等），底层微小的算子调优复用度低、收益极微，因此 RL Infra 的核心价值并不在于追求极限吞吐，而在于消除全局阻塞点（异步解耦、长尾截断与合理资源配比）并确保训推严格对齐。

### 4.1 Agentic RL Infra 四平面架构与共卡/分离选型
传统的预训练流水线是单向的 `Dataset -> Trainer -> Checkpoint`，而多轮 Agentic RL 是一个持续闭环：`Policy -> Rollout -> Environment -> Reward -> Trainer -> New Policy`。现代大规模 Agentic RL 系统通常解耦为四个平面（[Agentic RL Infra 综述](https://qingkeai.online/blog/2026-Agentic-rl-infra)）：

+ **Control Plane（控制面）**：全局调度、资源分配、版本管理、故障恢复与系统观测。
+ **Data Plane（数据面）**：Trajectory、`token_ids`、`rollout_logprobs`、Reward 在 Rollout、Buffer、Verifier 与 Trainer 间流转。
+ **State Plane（状态面）**：KV Cache、环境沙箱会话、Partial Rollout 断点与路由掩码等运行时状态的保存与恢复。
+ **Weight Plane（权重面）**：Trainer 产出的新权重向 Rollout 引擎的广播、格式转换与热切换（如蚂蚁 **AState** 通过零冗余 P2P 按 NUMA 拓扑选 RDMA/NCCL/共享内存，10 秒内同步万亿参数）。

#### 架构选型：共卡（Colocated）vs. 分离（Disaggregated）vs. 弹性混合
| 架构流派 | 代表系统 | 硬件与显存调度特征 | 核心优势 | 主要代价与适用场景 |
| :--- | :--- | :--- | :--- | :--- |
| **共卡分时复用** | Kimi K3、腾讯混元 Hy3、DeepSeek-V4.1（+外置 DSec）、蚂蚁 ASystem | 同一批 GPU 分时跑 Rollout 与 Train；训练隙间将参数/优化器卸载至 CPU/NVMe 腾出 KV Cache 池 | 省卡、单实验占卡最小化（Kimi 1M 上下文控制在数百卡内），免跨池搬运 | 显存腾挪工程极复杂；时序强耦合、吞吐天花板较低 |
| **全分离架构** | **AReaL**、**GLM-5**（`slime`）、**MiniMax Forge**、Qwen3.5（MegaFlow） | Rollout 池与 Trainer 池物理隔离，经 Data Pool / SampleQueue 异步衔接 | 两端独立弹性扩缩、各自用最优并行策略、高吞吐；天然支持微服务/黑盒接入 | 跨集群权重同步延迟高；必须治理严重的 Off-Policy / Staleness |
| **弹性共卡混合** | **LongCat DORA** | 划分专职生成组与弹性角色组（随阶段在生成/训练间上下文切换） | 兼顾分离吞吐与局部算力利用率 | 调度器实现复杂 |


### 4.2 同步 vs. 异步、Partial Rollout 与长尾治理
Agentic 轨迹的长尾极其极端（MiMo 实测 25 个数据源间平均 Token 数差 90 倍、活跃时长差 66 倍；StepFun 5% 样本占 80% 生成耗时）。同步等待全 Batch 完成会产生巨大 GPU 气泡。异步化演进出三大流派（注：「共卡/分离」与「同步/异步」是两条正交轴）：

```mermaid
flowchart TB
    subgraph FlowA["流派甲：共卡 Partial Rollout (Kimi K3 / MiMo / DeepSeek-V4.1)"]
        A1["同批 GPU 生成<br/>达完成比例 λ 或 Token 预算 Φ"] -->|"中断并挂起长尾序列"| A2["卸载 KV/权重<br/>执行 Trainer 更新"]
        A2 -->|"加载新权重"| A3["续跑挂起序列<br/>(Re-prefill 或状态持久化续写)"]
    end

    subgraph FlowB["流派乙：分离全流式异步 (AReaL / GLM-5 / DORA)"]
        B1["Rollout 池持续流式生成<br/>(以单条轨迹为粒度)"] -->|"完成即入队"| B2["Replay Buffer / SampleQueue"]
        B2 -->|"凑够 Batch 即开训"| B3["Trainer 池持续更新<br/>每 K 步推一次权重"]
        B3 -.->|"异步广播权重"| B1
    end

    subgraph FlowC["流派丙：分离异步 + Windowed FIFO (MiniMax)"]
        C1["按提交顺序划分滑动窗口<br/>[T_i, T_{i+W-1}] (如 W=0.3N)"] --> C2["窗口内乱序高吞吐消费<br/>跨窗口严格阻塞防分布漂移"]
    end
```

+ **共卡 Partial Rollout 优化**：Kimi K3 按完成比例 $\lambda$ 截断并将挂起任务入队；Ring-1T C3PO++ 按全局 Token 预算 $\Phi$ 截断（Rollout 提速 2.5x）；**DeepSeek-V4.1** 支持在任意 Token 边界暂停并持久化状态，换权重后**直接续跑而免除 Re-prefill 开销**。
+ **分离异步的次生病态——长度偏差（Length Bias）**：无论哪种流式调度，短样本总是先跑完先入 Batch，导致训练初期模型偏向输出短序列。DeepSeek 通过「按数据集限制并发 + 丢弃过早返回的短样本」平滑过渡至稳态；MiniMax 则用 Windowed FIFO 将最大滞后封顶。

#### Staleness（陈旧度）控制三路线
| 路线 | 代表做法 | 核心机制 | 优缺点权衡 |
| :--- | :--- | :--- | :--- |
| **路线一：版本上限 + 过期丢弃** | GLM-5、Ring-1T C3PO++ | 记录轨迹涉及的最老策略版本 $w_0$，若 $w' - w_0 > \tau$（或切断次数 $\rho > \sigma$）整条丢弃 | 实现极简；但越长越难的轨迹越容易触线被丢，算力浪费大 |
| **路线二：入池门控限流** | **AReaL**、**Ling 2.6** | 提交请求时硬限流： $\lfloor (N_r - 1)/B \rfloor \le i + \eta$（AReaL），或限制在途池规模 $\vert P_{\mathrm{in\text{-}flight} }\vert \le S \times B$（Ling） | **事前源头限流**，浪费最小；需精细版本标签与亚秒级权重广播基建 |
| **路线三：算法层掩码 / 截断** | **Decoupled PPO**、DIS、MiMo、MIS-PO、HisPO | 不依赖精确追踪多版本 $\pi_{\theta_{\mathrm{old} } }$，直接在损失函数里对偏离过大的 Token/轨迹做掩码、截断或双层 IS 纠偏 | 当前最主流、工程可行性最高；阈值需调优，掩码会丢弃部分梯度 |


_补充_：**AReaL Decoupled PPO**（[arXiv:2505.24298](https://arxiv.org/html/2505.24298v5)）引入较新的近端策略 $\pi_{\mathrm{prox} }$ 作为信任域中心，用双层重要性采样安全利用陈旧数据（ $\eta=4$ 时 AIME24 稳守 42.2 vs. 标准 PPO 暴跌至 23.3，训练加速 2 倍）：

$J_{\mathrm{Decoupled} }(\theta) = \mathbb{E}_{x, a_t \sim \pi_{\mathrm{behav} } }\!\left[\sum_{t=1}^H \frac{\pi_{\mathrm{prox} }(a_t\mid s_t)}{\pi_{\mathrm{behav} }(a_t\mid s_t)} \min\!\Big(u_t^{\mathrm{prox} }(\theta)\hat{A}_t,\; \mathrm{clip}\big(u_t^{\mathrm{prox} }(\theta), 1-\epsilon, 1+\epsilon\big)\hat{A}_t\Big)\right], \quad u_t^{\mathrm{prox} }(\theta)=\frac{\pi_\theta}{\pi_{\mathrm{prox} } }$

### 4.3 训推不一致（Train-Inference Mismatch）：理论拆解与两大类四流派
推理引擎（vLLM/SGLang）与训练引擎（FSDP/Megatron）在算子实现、浮点归约顺序、量化精度上存在差异。LongCat HisPO 将真实重要性比率精确拆解为两个因子：

$r_t = \frac{\pi_\theta(a_t\mid s_t)}{\pi_{\mathrm{rollout} }(a_t\mid s_t)} = \underbrace{\frac{\pi_{\mathrm{train} }(a_t\mid s_t; \theta_{\mathrm{old} })}{\pi_{\mathrm{rollout} }(a_t\mid s_t; \theta_{\mathrm{old} })} }_{r_t^{\mathrm{dis} } \text{（同参数跨引擎偏差）} } \times \underbrace{\frac{\pi_\theta(a_t\mid s_t)}{\pi_{\mathrm{train} }(a_t\mid s_t; \theta_{\mathrm{old} })} }_{r_t^{\mathrm{stale} } \text{（同引擎跨版本陈旧）} }$

Ring-1T 进一步证明了「复合概率差异定理」：若第 $t$ 步两引擎 KL 分歧为 $\delta_t$，则存在常数 $\eta>0$ 使 $\delta_t \ge (1 + 2\sqrt{\eta}\mu)^t \delta_0$——**偏差不会自行收敛，而是至少按几何级数放大**，最终引爆梯度崩溃。

业界围绕 $r_t^{\mathrm{dis} }$ 衍生出「算法层纠偏」与「系统层消除」两大类、四个流派（可叠加使用）：

| 流派类别 | 代表方案 | 核心公式与机制 | 关键洞察与适用代价 |
| :--- | :--- | :--- | :--- |
| **算法层·掩码/截断** | **TIS**（[arXiv:2609.32444](https://arxiv.org/html/2609.32444v1)） | 乘以上界截断权重 $w_t^{\mathrm{TIS} } = \min(r_t^{\mathrm{dis} }, C)$ | 实现最简、事实基线；但只截上界、不截极小值，微扰仍可能累积 |
| **算法层·掩码/截断** | **IcePop**（Ring-1T） / **DIS**（GLM） | $M(r_t^{\mathrm{dis} }; \alpha,\beta)$ 在 $[\alpha,\beta]$（如 $[0.5,5]$）内保留并校准，区间外直接清零；DIS 更进一步省掉 $\pi_{\theta_{\mathrm{old} } }$，直接以 $\pi_{\mathrm{rollout} }$ 作分母 | 双侧清零防止平台期停滞（AIME25 优于 TIS ~6%）；DIS 省去旧策略前向与版本追踪 |
| **算法层·掩码/截断** | **KPop**（Binary KL 掩码） | 用对称二元 KL 门控 $D_{\mathrm{KL} }^B(\pi_{\mathrm{train} }\Vert\pi_{\mathrm{infer} }) \le \phi$ 替代固定比值区间 | **修复 IcePop 过度掩掉低概率 Token 的缺陷**（见下方推导），SWE-bench Verified 从 70.8% 提至 **76.28%** |
| **算法层·掩码/截断** | **MIS-PO**（StepFun） / **HisPO**（LongCat） | MIS-PO 对 $x_t$ 与轨迹几何平均 $\bar{\rho}(\tau)$ 设双层 0/1 开关（Token $[0.5,2]$、轨迹 $[0.996,1.001]$），留下样本权重恒为 1；HisPO 先用 $r^{\mathrm{dis} }$ 序列+Token 双层筛选，再对 $r^{\mathrm{dis} }\cdot r^{\mathrm{stale} }$ 做三界 Dual-Clip | MIS-PO 梯度方差极小，Search Agent 在 20 步 Staleness 下依然稳定；HisPO 精确解耦偏差筛选与陈旧截断 |
| **算法层·序列级绕过** | **GSPO**（Qwen） | 长度归一化序列级比率 $s_i(\theta)$ | 绕过单 Token 似然抖动与 Routing Replay，但未消除底层分歧 |
| **系统层·消除偏差** | **Bitwise 对齐**（DeepSeek-V4）、**MXFP4 QAT/QDQ**（Kimi/MiMo）、**FP32 LM Head** | Batch-invariant attention + DeepGEMM 替换 cuBLAS；两端共用同一量化方案；将预测头激活精度升至 FP32 | **FP32 LM Head 是性价比最高的单点改动**（MiniMax 与 Ling 独立验证，改一行配置直接提约 2 点 Reward） |
| **系统层·强制路由** | **R3**（MiMo / OpenReview）与 **拼接式 R3**（DeepSeek-V4.1） | 缓存 Rollout 时 MoE 的 Top-K 二值掩码 $I_{\mathrm{infer} }$，训练时强制复用： $g_{\mathrm{replay},i} = \frac{I_{\mathrm{infer},i} e^{s_{\mathrm{train},i} } }{\sum_j I_{\mathrm{infer},j} e^{s_{\mathrm{train},j} } }$ | 将训推 KL 压半，吞吐仅降 **3.45%**；StepFun 提出用路由置信度 $\Sigma_k$ 测量是否必须开启 R3 |


> **为什么 KPop 比 IcePop 更合理（数值推导直觉）**？固定比值区间 $[0.5, 5.0]$ 存在反直觉错判：
>
> + 低概率噪声： $\pi_{\mathrm{train} }=5\times 10^{-5},\; \pi_{\mathrm{infer} }=1\times 10^{-5}$，比值高达 $5$（撞线被 IcePop 掩掉），但绝对概率差仅 $4\times 10^{-5}$。
> + 高概率严重分歧： $\pi_{\mathrm{train} }=0.9,\; \pi_{\mathrm{infer} }=0.45$，比值仅 $2$（被 IcePop 放行），但概率质量剧烈偏移。
>
> **KPop** 将全词表压成「当前 Token」与「其余全部」的二元分布 $D_{\mathrm{KL} }^B(p\Vert q) = p\ln\frac{p}{q} + (1-p)\ln\frac{1-p}{1-q}$。代入上述两组数：低概率 Token 的 $D_{\mathrm{KL} }^B \approx 4.05\times 10^{-5}$（保留），高概率 Token 的 $D_{\mathrm{KL} }^B \approx 0.4534$（相差 4 个数量级，坚决掩掉）！
>

### 4.4 主流开源与一线工业框架选型
无论上层包装如何，Agentic RL 框架本质上只做四件事：**数据流管理、训推调度、权重同步、环境适配**（底层收敛为 `FSDP/Megatron` + `vLLM/SGLang` + `Ray`胶水）。

| 框架 | 架构定位与同步模式 | 数据流与环境适配特征 | 核心优势与短板 | 推荐选型场景 |
| :--- | :--- | :--- | :--- | :--- |
| [verl](https://github.com/volcengine/verl) | 生态最全的大一统框架；同步/半异步起家，新版支持 Fully Async + Decoupled PPO | FIFO `TransferQueue`；内置 `AgentLoop` 与工具注册（沙箱/搜索/MCP） | 生态与复现配方最丰富；但旧版 SPMD 单控制器在异步下易成瓶颈，`tool_agent_loop.py` 状态机偏硬编码，复杂自定义环境侵入成本较高 | 中小团队快速上手、标准推理与多轮工具复现（如 ReTool / GiGPO / ARPO） |
| **slime** | 轻量、为 MoE 与高灵活度而生，支持 Async Mode | 通过 `--rollout-function-path` 注入自定义 Rollout 函数 | 权重迁移走 SGLang/vLLM fast-full 接口；自带 Rollout Debug 复现工具；对复杂环境侵入度低 | MoE 大模型 RL、复杂长程 Agent 自定义交互逻辑 |
| [AReaL](https://arxiv.org/html/2505.24298v5) | Fully Asynchronous 全异步解耦（类 IMPALA） | Replay Buffer 混合历史轨迹 + 动态 Micro-batch 长度均衡 | GPU/CPU 解耦（Reward 卸载 CPU）、Decoupled PPO + Staleness 限流、吞吐极高；但 Off-Policy 程度最重 | 超长轨迹、多工具高延迟 Agent，以高样本吞吐换取效率 |
| **Seer** | 极致同步全局调度（闭源参考） | 全局统一调度 | 严格 On-Policy 下的性能天花板参考架构 | 严密数学/编程推理刷榜的架构借鉴 |
| **TRL** | Hugging Face 后训练标准库 | SFT $\to$ RM $\to$ PPO / DPO / GRPO / RLOO 一体化 | 上手门槛最低、模块化清晰；非大规模分布式多轮 Agent 引擎 | 学术基线、单机/中小卡快速验证（如 HelloAgents） |
| **ms-swift** | 魔搭轻量化全链路框架 | 内置 GRPO 族多实例/异步采样与多模态 Agent 模板 | 显存优化友好，支持单张消费级卡与多模态 RL | 资源受限团队快速定制 Agentic RL |
| **ART (OpenPipe)** | Agent 专用 POMDP 训练器 | 训练循环直连外部 Web API / 文件系统 / 浏览器 | 可插拔环境与奖励接口，原生面向 GRPO / RLVR | 网页浏览、代码调试、信息提取等任务型 Agent |
| **Agent-Lightning** | 微软企业级多智能体 RL 平台 | `Trainer / Rewarder / Environment / Orchestrator` 四模块 + 原生 MCP | 支持多智能体奖励共享与自动归因 | 多智能体协作与企业级自动化流程 |


#### 2026 六大工业级收敛范式抽象
1. **同步/近同步共卡 + 掩码纠偏**（Kimi K3、混元 Hy3）：资源占卡最小、接近 On-Policy，靠显存卸载与 Token 掩码稳住训练。
2. **异步 + Partial Rollout + Staleness 管控**（GLM-5、DeepSeek-V4.1、LongCat DORA、Ling 2.6）：彻底消化长尾，需配套入池门控/版本上限与高速权重广播。
3. **序列级 IS 绕过 MoE 路由回放**（Qwen GSPO、LongCat GSPO）：优化单位与奖励单位对齐，极大简化基建。
4. **专家化—多教师在线蒸馏合并（MOPD）**：DeepSeek-V4/V4.1（40+ 教师全词表 OPD）、Kimi K3、GLM-5.2、MiMo 均采用「分领域专家 RL $\to$ 多教师 On-Policy Distillation 低成本合并」，绕开混合 RL 的负迁移与灾难性遗忘（与 MiniMax「单阶段多领域混合 RL」形成路线分野）。
5. **Critic 回归 vs. 无 Critic 组相对**：长程单 Rollout 与上下文压缩场景推动 Critic 回归，无 Critic 仍是可验证结果任务的省钱首选。
6. **环境即基建**：百万级 Docker/MicroVM 合成、噪声过滤与主动噪声注入成为核心壁垒。

---

## 第 5 章 代表性工作与 Benchmark
### 5.1 代表性工作综述
下表汇总 2025–2026 年最具代表性的 Agentic RL 工作，按「推理/工具 $\to$ 检索/深度搜索 $\to$ 长程信用分配与系统稳定性」脉络梳理：

#### Search-R1 🔥
> 论文：[[2503.09516] Search-R1: Training LLMs to Reason and Leverage Search Engines with Reinforcement Learning](https://www.alphaxiv.org/overview/2503.09516)
>
> github：[https://github.com/PeterGriffinJin/Search-R1](https://github.com/PeterGriffinJin/Search-R1)
>
> 知乎解读：[https://zhuanlan.zhihu.com/p/30784344002](https://zhuanlan.zhihu.com/p/30784344002)
>

**<mark>研究问题</mark>**<mark>：如何使 LLM 更有效地利用外部知识进行复杂推理和问答。</mark>

**<mark>核心思想</mark>**<mark>：将搜索引擎建模为强化学习环境的一部分，使 LLM 能通过试错自主学习：</mark>

+ **搜索即环境交互**：将搜索 API 调用转化为马尔可夫决策过程的状态转移
+ **结构化文本生成**：通过特殊标记实现程序化控制
+ **轻量化奖励设计**：仅用最终答案正确性作为奖励信号，避免复杂过程监督

![将搜索引擎集成到RL训练循环中，并通过损失掩码对检索到的标记进行特殊处理。](../img/e6308aaafb0c9925.png)

`**<font style="color:rgb(25, 27, 31);">Search-R1</font>**`**框架**：通过创新的五阶段交互流程实现知识检索与推理的深度融合

1. **初始问题解析阶段  
**当接收到用户问题时，模型首先在`<font style="color:rgb(199, 37, 78);"><think></font>`思考标签内进行初步推理分析，识别当前知识储备中的信息缺口。
2. **动态检索决策阶段  
**若推理过程中发现知识不足，模型将自主触发检索机制，通过`<font style="color:rgb(199, 37, 78);"><search>查询内容</search></font>`格式生成精准搜索指令。
3. **信息整合阶段  
**搜索引擎返回的结果会被结构化封装在`<font style="color:rgb(199, 37, 78);"><information></font>`信息标签内，为后续推理提供可靠的外部知识输入。使用检索 token 掩码（retrieved token masking）来保证训练的稳定性，仅对 LLM 生成的 token 计算损失，排除检索内容。
4. **迭代优化机制  
**系统支持多轮次检索-推理循环，模型可根据信息完备性动态决定是否发起新一轮检索，直至满足解答需求。
5. **最终响应生成阶段  
**当判定信息充足时，模型直接通过`<font style="color:rgb(199, 37, 78);"><answer></font>`答案标签输出简洁结论，无需附加解释说明。

以下为 `<font style="color:rgb(25, 27, 31);">Search-R1</font>`的 prompt：

![](../img/b5e237cf574736e0.png)

**奖励函数设计**

`<font style="color:rgb(25, 27, 31);">Search-R1</font>` 使用基于规则的奖励系统，只关注最终结果的正确性：

![](../img/5c88b55993b2e513.png)

其中，Exact Match (EM) 是**精确匹配函数**，这种二元奖励（正确为 1，不正确为 0）测试了简单的结果是否能驱动复杂的学习行为，而无需复杂的基于过程的奖励或神经奖励模型。未使用格式奖励，作者解释因为模型已经表现出良好的结构遵循能力。

---

#### ToRL（25.3）✔
[ToRL](https://arxiv.org/abs/2503.23383) 是一种**将python编辑器工具获得计算结果的行动轨迹加入强化学习训练过程**中，并且直接从基础模型开始进行强化学习训练，提升模型的推理能力。 [https://github.com/GAIR-NLP/ToRL](https://github.com/GAIR-NLP/ToRL)

**1. 数据集构建**

Numina‑MATH中可验证的问题，再经过 LIMR (a reinforcement learning data distillation technique) 抽取得到的高质量样本（balanced difficulty distribution）。本来有75，149，筛选后得到28，740条数据

![CoT 模式 vs. TIR 模式](../img/0ed89b08d8a6a48b.png)

**2. 工具集成推理（TIR）**

将工具调用问题建模为 **Tool-Integrated Reasoning (TIR)** 的任务范式（CoT是一步一步推理，TIR是将问题转化成一步一步的可执行步骤），这种任务不仅仅要求模型 「用」 工具，更要求它**以合理顺序和逻辑调用多个工具**，并基于中间结果灵活调整接下来的思维路径。

![](../img/abb7b0a526428b92.png)

相关工作可见： [Qwen2. 5-math technical report: TOWARD MATHEMATICAL EXPERT MODEL VIA SELFIMPROVEMENT](https://arxiv.org/abs/2409.12122)

**3. 工具集成强化学习（ToRL）**

> Code Interpreter module is integrated directly into the RL environment interaction loop.
>

简而言之，这个工作就是：把工具执行流程和强化学习训练闭环打通，可以说是**TIR+强化学习**

1. 模型生成行动（比如生成一段 Python 代码 ）→
2. 代码解释器执行代码，返回结果（比如精确计算出数值 ）→
3. RL 环境根据结果给模型奖励（比如答案对就加分 ）→
4. 模型基于奖励优化策略（下次更会选对工具、写对代码 ）



**TIR Rollout Framework**

<mark>主要流程是：提示引导模型生成代码 → 检测代码标记并执行 → 返回结果继续推理 → 故意反馈错误让模型学习 → 限制工具调用次数（主要考虑到速度和空间的限制）</mark>

+ <mark>引导模型生成代码→ 检测代码标记并执行</mark>

在模型的推出过程中，当检测到代码终止标识符（“output”）时，系统会暂停文本生成，提取最新的代码块以供执行，并将结构化执行结果以“output\nOBSERVATION\n”格式插入上下文中，其中OBSERVATION是执行结果。然后，系统继续生成后续的自然语言推理，直到模型提供最终答案或生成新的代码块。

+ <mark>反馈错误让模型学习 </mark>

当模型生成的代码执行失败时（如语法错误、逻辑异常），系统会将完整的错误信息（如`<font style="color:rgb(25, 27, 31);">TypeError: 'int' object is not subscriptable</font>`）直接返回给 LLM，而非静默处理或隐藏错误。



**4. 强化学习训练**

+ RL 框架：基于 veRL 搭建训练流程，负责管理智能体与环境的交互、策略优化。
+ 代码解释器：采用 Sandbox Fusion，安全执行模型生成的代码，返回结果或错误信息
+ 基础模型：Qwen-2.5-Math（Yang 等人，2024）系列
+ 算法：GRPO 
+ **奖励规则**：正确答案+1；错误答案-1；不可执行代码-0.5（Reward Design）
+ 关键超参数：
    - `<font style="color:rgb(25, 27, 31);">rollout batch size=128</font>`：每次策略更新时，采样 128 条智能体与环境交互的轨迹（推理 + 代码执行过程），丰富训练数据。
    - `<font style="color:rgb(25, 27, 31);">G=16</font>`：对单个数学问题，让模型生成 16 种不同推理 / 代码路径，增强策略多样性。
    - `<font style="color:rgb(25, 27, 31);">no KL + temperature=1</font>`：关闭 KL 散度约束（避免限制模型探索新策略），设置 `<font style="color:rgb(25, 27, 31);">temperature=1</font>` 让模型输出更具随机性，鼓励探索不同工具使用方式。
    - `<font style="color:rgb(25, 27, 31);">C=1</font>`，即模型单次响应生成中，最多调用 1 次代码工具。若超过，强制切回纯文本推理，平衡 “工具辅助” 和 “训练速度”（调用工具多会拖慢训练，需权衡）



**结论：展现更强的推理能力，另外一点就是强化学习也能够优化过工具使用策略**

![](../img/19e6c203a27af894.png)

---

#### ReTool（25.4）✔
> 论文链接：[ReTool: Reinforcement Learning for Strategic Tool Use in LLMs](https://arxiv.org/pdf/2504.11536)
>
> 一只小茄墩解读：[https://www.xiaoqiedun.com/posts/2025-04-19-retool/](https://www.xiaoqiedun.com/posts/2025-04-19-retool/)
>
> [verl reTool recipe](https://www.notion.so/verl-reTool-recipe-2398b5b7feba80a58156fa936f9f8de6): verl 框架成功复现了 ReTool，包括基于 verl 的算法细节、模型权重、数据集和代码等
>



**概述**

ReTool 通过集成外部计算工具（如代码解释器）来增强大语言模型在复杂数学推理任务中的表现。实验结果证明了“结果驱动的工具集成”在推进Agentic RL 方面的巨大潜力。

![](../img/f3ad0d1b407ff5a9.png)

**ReTool 工作原理**

1. 冷启动与监督微调（SFT）

首先通过数据生成流水线构建包含代码增强推理轨迹的高质量数据集，通过监督微调使模型掌握基础工具调用（如代码执行）与执行结果分析能力。

2. 动态交互与策略优化（RL）

借助 verl 强化学习框架，<mark>模型在推理时动态插入代码块并与沙盒环境实时交互，生成自然语言思考与代码片段的混合轨迹</mark>，检测到代码终止标记时（`<font style="color:rgb(25, 27, 31);"><tool_call>…</tool_call></font>`）将代码发送至沙盒异步执行，执行结果（成功输出 / 错误信息）放到LLM输出后面（`<font style="color:rgb(25, 27, 31);"><tool_response>…</tool_response></font>`），合并作为下一轮的prompt，依次循环，直到大模型输出中不包含&lt;tool_call&gt;或者达到系统预设的最大对话次数时结束当前轨迹。

这种 "思考 - 执行 - 反馈" 的循环机制，配合基于最终答案准确性的奖励设计，使模型自主优化工具调用策略，提升推理效率与计算准确性。

> 关于tool-call reward的改造设计；原始文章没有引入任何tool-call reward，这对于instruct模型（冷启动不充分的情况）是不利于其学习工具来进行多轮思考的；而这个复现工作中通过引入多轮tool-call的奖励补给有效解决了不使用工具的问题，并提升模型的推理链路，增长推理长度。
>



**Datasets**

+ Cold-Start: [ReTool-SFT](https://huggingface.co/datasets/JoeYing/ReTool-SFT).
+ RL Training: [DAPO-Math-17k](https://huggingface.co/datasets/BytedTsinghua-SIA/DAPO-Math-17k) by [DAPO](https://arxiv.org/pdf/2503.14476)， thanks for their great work!
+ RL Validation: AIME 2024， AIME 2025 (can be found in `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">evaluation/dataset</font>`)



**训练**

+ sft：[https://github.com/volcengine/verl/blob/main/recipe/retool/run_qwen2-32b_sft.sh](https://github.com/volcengine/verl/blob/main/recipe/retool/run_qwen2-32b_sft.sh)
+ rl：[https://github.com/volcengine/verl/blob/main/recipe/retool/run_qwen2-32b_dapo.sh](https://github.com/volcengine/verl/blob/main/recipe/retool/run_qwen2-32b_dapo.sh)



**ReTool rollout 提示词**

![](../img/1e822f2aea6d601d.png)



**verl支持「复现retool」的新功能**

+ 采用了基于异步的协程机制来异步执行每个样本的推理请求，从而提高训练速度。为了支持请求异步rollout，推理引擎（服务器）和agent（客户端）在架构上是分离的，实现了server-based的系统
+ 多轮对话和工具调用
+ verl提供了一套工具注册的机制和常用的工具，包括代码沙箱、搜索和MCP。



**训练脚本、过程、结果等详见**[**verl reTool recipe**](https://www.notion.so/verl-reTool-recipe-2398b5b7feba80a58156fa936f9f8de6)**.**

---

#### Nemotron-Tool-N1（25.5）✔
> 很好的一篇来自nvidia的实践文章，详细信息请参考论文：[Nemotron-Research-Tool-N1: Exploring Tool-Using Language Models with Reinforced Reasoning](https://arxiv.org/pdf/2505.00024)
>

利用外部工具赋能大型语言模型已成为将其功能扩展到文本生成任务之外的关键策略。先前的研究通常通过以下方式增强工具的使用能力：应用监督微调 (SFT) 来确保工具调用的正确性，或从更强大的模型中提炼推理轨迹以实现 SFT。然而，这两种方法都存在不足，要么完全忽略推理，要么产生限制泛化的模仿推理。受 DeepSeek-R1 通过基于规则的强化学习成功引出推理的启发，本文提出了 Nemotron-Research-Tool-N1。Nemotron-Research-Tool-N1 并非严格监督从更强大的模型中提炼出的中间推理轨迹，而是通过二元奖励进行优化，该奖励仅评估工具调用的结构有效性和功能正确性。这种轻量级的监督机制使模型能够自主地内化推理策略，而无需带注释的推理轨迹。在 BFCL 和 API-Bank 基准上进行的实验表明，基于 Qwen-2.5-7B/14B-Instruct 构建的 Nemotron-Research-Tool-N1-7B 和 Nemotron-Research-Tool-N1-14B 取得了最先进的结果，在两项评估中均优于 GPT-4o。

Nemotron-Research-Tool-N1（Tool-N1）训练流程概览如下图。从包含用户query和候选工具的标准SFT工具调用数据开始，训练LLM，使其使用GRPO算法中的二元奖励函数进行结构化推理和工具调用。由于监督仅针对格式和工具调用的正确性，因此训练过程不需要精心策划的推理轨迹。

![](../img/708734fbd264969a.png)

__

_**Data Preparation**_

过滤掉包含无效工具调用的样本（特别是那些涉及候选工具列表中缺失工具的样本）， 标准化数据集。从系统提示中提取可用工具，并将候选工具和真实工具调用解析为结构化字典格式。JSON 解析失败或包含格式不一致的实例将被丢弃。这种预处理过程生成了一个干净且一致的数据集，适用于强化学习。对于来自 ToolACE 子集的多轮数据，进一步将每个轨迹细分为多个单步预测实例（把多轮拆成多个单轮，复用现有的infra），其中每个实例包含一个目标工具调用，并将前面的步骤视为上下文。使用GRPO训练，根据这些上下文信息和提供的工具来预测每个工具调用步骤。

__

_**Thinking Template**_

采用轻量级的提示模板来从 LLM 中引出工具调用，如下图所示。该提示明确指示模型在 &lt;think&gt;...&lt;/think&gt; 标签内生成中间推理，然后在 &lt;tool_call&gt;...&lt;/tool_call&gt; 标签内进行工具调用。此模板背后的设计理念是尽量减少对过于严格的格式规则的依赖，从而降低过度拟合特定提示模式的风险。通过赋予模型更大的推理表达灵活性，目标是促进模型在不同工具使用场景中实现更稳健的泛化。此外，在训练过程中使用这种轻量级的提示设计，使生成的模型能够更容易地与更复杂的提示策略集成。

![](../img/4cd13bccfdd10020.png)

__

_**Reward Modeling**_

_Format Checking：_训练过程中加入了格式检查，以验证模型的输出是否符合预期的结构规范——具体来说，推理过程是否包含在 &lt;think&gt;...&lt;/think&gt; 标签中，工具调用是否正确包含在 &lt;tool_call&gt;...&lt;/tool_call&gt; 标签中。这种结构约束鼓励模型在工具调用之前进行明确的推理，而不是快速得出最终答案。通过强制遵循格式，旨在培养模型的内在推理能力，这可能有助于提升泛化能力——尤其是在处理分布外的输入时。  
_Tool-Calling Checking：__ _检查工具调用本身的正确性。工具调用输出被解析为字典，以便与真实调用进行精确匹配。这包括检查预测的工具名称是否与真实调用匹配，以及所有必需的参数是否都具有正确的值。这种严格的匹配标准确保模型能够学习生成功能精确且可执行的工具调用。与 SFT 中的下一个标记预测逻辑相比，这种基于字典的匹配带来了更大的灵活性。它允许参数顺序变化而不会受到惩罚，从而鼓励模型专注于工具调用的底层语义，而不是停留在表面记忆。这种设计有助于更深入地理解工具的使用，并支持更好的泛化。

![](../img/8ed17050cfcf21e1.png)

---

#### verl-agent / GiGPO (25.6) ✔
> [拓展verl到LLM Agent: 搞定长序列Agent训练](https://zhuanlan.zhihu.com/p/1907752669788995935)
>
> [**为什么GRPO训不好LLM Agent？GiGPO算法介绍**](https://zhuanlan.zhihu.com/p/1908655294793364575)
>
> [Verl-agent](https://link.zhihu.com/?target=https%3A//github.com/langfengQ/verl-agent) 及其配套论文（[Group-in-Group Policy Optimization](Group-in-Group%20Policy%20Optimization%20for%20LLM%20Agent%20Training)）
>

**verl-agent**：基于 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">veRL</font>` 构建，专门为Agentic RL优化，支持异步Rollout和训练。

:::warning
+ 核心问题：LLM agent 的训练面临 **长 horizon、稀疏延迟奖励** 与 **高 token 长度（上下文）** 的挑战，标准单回合的 RL 或直接串联历史（concat 全 episode）会造成扩展性和样本效率问题。[arXiv](https://arxiv.org/pdf/2505.10978)
+ 核心贡献（GiGPO）：提出 **Group-in-Group Policy Optimization（GiGPO）**，在 group-based RL 的基础上引入“**episode-level group（宏观）**”+“**step-level anchor-state group（微观）**”的双层分组与相对优势（relative advantage）估计，从而在不极大增加采样开销下实现细粒度的局部 credit assignment，效果在 ALFWorld / WebShop 等长航程任务上显著提升（相对 GRPO 有明显增益）。
+ 代码（verl-agent）已开源：为 LLM Agent 的 **长序列、多回合、工具调用型** 强化学习训练而设计的一套工程和算法框架。其设计目标包括：**异步/并行 rollout、多回合 step-wise 交互接口、可插拔内存/历史管理**，避免把整段历史一次性串到模型输入中（解决长 horizon 的可扩展性问题）

**技术亮点（总结）**

+ **Step-independent multi-turn rollout**：每一步的数据可单独构成训练样本（而不是把整个对话拼成极长的输入），从而能做更长的轨迹、节省内存并允许局部归因（credit assignment）。[arXiv](https://arxiv.org/pdf/2505.10978?utm_source=chatgpt.com)
+ **分组/分层优化（Group/Group）**：把长轨迹按逻辑或时间切片成组，然后在组内或组间做相对优化（可以理解为一种“局部 + 全局”混合的策略优化），降低单次 update 的方差。[arXiv](https://arxiv.org/pdf/2505.10978?utm_source=chatgpt.com)
+ 工程方面强调：**异步 rollout + 分布式环境 + 高效数据流水线（parquet/流式）**，以控制工具调用成本并提升吞吐。[verl.readthedocs.io](https://verl.readthedocs.io/en/latest/start/agentic_rl.html?utm_source=chatgpt.com)

:::

基于群组的强化学习 (RL) 的最新进展推动了大型语言模型 (LLM) 在数学推理等单轮任务中的应用。然而，它们在长期 LLM agent训练中的可扩展性仍然有限。与静态任务不同，agents与环境的交互会跨越多个步骤展开，并且通常会产生稀疏或延迟的奖励，这使得跨各个步骤的信用分配变得更加具有挑战性。本研究提出了一种新颖的强化学习算法——群组策略优化 (GiGPO)，它能够为 LLM agents实现细粒度的信用分配，同时保留了基于群组的强化学习的诸多优势：无评判、低内存和稳定收敛。GiGPO 引入了一种用于估计相对优势的两级结构：(i) 在episode级别，GiGPO 基于完整轨迹组计算宏观相对优势；(ii) 在步骤级别，GiGPO 引入了一种锚定状态分组机制，该机制通过识别跨轨迹的重复环境状态来追溯构建步骤级别的组。源自同一状态的操作被分组在一起，从而实现微观相对优势估计。这种分层结构能够有效地捕捉全局轨迹质量和局部步骤有效性，而无需依赖辅助模型或额外的部署。GiGPO使用 Qwen2.5-1.5B-Instruct 和 Qwen2.5-7B-Instruct，在两个具有挑战性的agents基准测试 ALFWorld 和 WebShop 上对 GiGPO 进行了评估。至关重要的是，GiGPO 提供了细粒度的每步信用信号，并且在 ALFWorld 上实现了 > 12% 的性能提升，在 WebShop 上实现了 > 9% 的性能提升，相比 GRPO 基准测试，GiGPO 的性能提升同样显著：同时保持相同的 GPU 内存开销、相同的 LLM 部署，并且几乎不产生额外的时间成本。

如下图，agents与一组以相同状态初始化的环境交互，以生成一组轨迹 {τi}Ni=1。相同颜色的状态代表相同的环境状态。GiGPO 执行二维组计算（episode level AE 和step level AS），以产生用于指导细粒度策略优化的分层相对优势。

![](../img/fc768f022608000a.png)

具体细节我就不展开了，就是在rollout阶段做了一些细粒度的优化，不过作者开源了基于[verl-agent](https://zhuanlan.zhihu.com/p/1907752669788995935) 的代码，有兴趣可以试一下，论文链接：

[https://arxiv.org/abs/2505.10978arxiv.org/abs/2505.10978](https://link.zhihu.com/?target=https%3A//arxiv.org/abs/2505.10978)

代码链接：

[https://github.com/langfengQ/verl-agent](https://github.com/langfengQ/verl-agent)

![](../img/3025a87307ea633d.png)

---

#### ARPO (多轮Agent RL算法优化)
> ARPO的详细解读在这里：[ARPO: 让Agent在关键时刻多探索一步！](https://zhuanlan.zhihu.com/p/1938022709545141501)
>
> + **论文链接：**[Agentic Reinforced Policy Optimization](https://link.zhihu.com/?target=https%3A//arxiv.org/abs/2507.19849)
> + **代码仓库：**[https://github.com/dongguanting/ARPO](https://link.zhihu.com/?target=https%3A//github.com/dongguanting/ARPO)
> + **开源数据&模型：**[https://huggingface.co/collecti](https://link.zhihu.com/?target=https%3A//huggingface.co/collections/dongguanting/arpo-688229ff8a6143fe5b4ad8ae)
>

**Agentic Reinforced Policy Optimization（ARPO）**首次发现模型在调用外部工具后会推理不确定性（高熵）显著增加的现象，并基于此引入了**熵驱动的自适应rollout策略**，增强对高熵工具调用步骤的探索。同时，通过引入**优势归因估计**，模型能够更有效地理解工具交互中各步骤的价值差异。在**13个计算推理、知识推理和深度搜索**等高难基准上，ARPO在**仅使用一半工具调用预算**的情况下，仍显著优于现有样本级RL方法，为多轮推理智能体的高效训练提供了可扩展的方案。



**研究动机：抓住工具调用后的高熵时刻**

近年来，可验证奖励的大规模强化学习在单轮推理任务中充分释放了前沿大语言模型的潜力，表现亮眼。然而，在开放式推理场景下，LLM不仅需要具备长程规划与自适应决策能力，还需与外部工具进行动态的多轮交互。这催生了Agentic RL这一新范式，将训练从静态求解转向动态的智能体-环境推理。现有Agentic RL方法多采用样本级算法（如 GRPO、DAPO），在固定特殊token下独立采样完整的工具调用轨迹，并基于最终输出奖励模型。但这种方式常因奖励稀疏、工具过用等问题导致多轮交互价值被低估，忽视了工具调用过程中每一步的细粒度行为探索。

通过对LLM在深度搜索任务中的token熵分布进行分析，研究发现**模型在每次工具调用后的初始生成阶段熵值显著升高，说明外部工具反馈会引入高不确定性**，而这正是现有方法未充分利用的探索契机。

![](../img/07b06bb19d46d3c0.png)

图 1：左图展示大模型在调用工具后的高熵现象，右图对比ARPO与基线性能

针对上述发现，我们提出Agentic Reinforced Policy Optimization（ARPO），核心思想是在高熵工具调用步骤中，自适应地分支采样，探索更多多样化的推理路径。具体来说，我们的贡献如下：

1. 我们量化了LLM在Agentic推理过程中的token熵变化，揭示了样本级RL算法在对齐LLM智能体方面的固有限制。
2. 我们提出了ARPO算法，引入**基于熵的自适应rollout机制**，在保持全局采样的同时，在高熵工具调用步骤中鼓励分支采样。此外，ARPO 结合**优势归因估计**，帮助 LLM 更好地内化步骤级工具使用行为中的优势差异。
3. 除了启发式动机，我们还从理论上论证了在 LLM 智能体训练中引入 ARPO 算法的合理性。
4. 在 13 个高难基准上的实验表明，ARPO在**仅使用一半工具调用训练预算**的情况下，性能稳定优于主流RL算法，为探索Agentic RL提供了可行性参考与实践启示。



**熵变现象：工具调用的高熵时刻与探索困境**

![](../img/8a5ece0014b93d63.png)

图 2：跨数据集分析基于 LLM 的工具使用智能体的 token 熵变化与 token 频率分布

通过分析大型模型在结合工具执行复杂搜索与推理任务时的token熵值，我们发现以下几点：

1. 在每次工具调用后的前10–50个token内，熵显著上升。
2. 在推理的初始阶段，熵往往会增加，但仍低于大模型接收到工具调用反馈后的水平。
3. 搜索引擎的反馈引入的熵波动比代码编译器的执行反馈更大。

这些现象可以归因于外部反馈与模型内部推理之间的token分布转移，这甚至导致引入的推理不确定性超过原始输入的问题。此外，搜索引擎通常提供丰富的文本内容，而代码编译器输出则由确定性的数字组成，这导致前者的熵波动更大。



**工具设计：多样化工具支撑Agentic推理**

本研究聚焦于优化基于 LLM 的工具使用智能体的训练算法。在梳理现有Agentic RL研究后，我们选取三类具有代表性的工具，用于实证评估 ARPO 的有效性：

+ **搜索引擎：**通过执行网络搜索查询检索相关信息，支持本地及在线模式。
+ **网页浏览智能体：访问**并解析搜索引擎返回的网页链接，提取并总结关键信息以响应查询。
+ **代码解释器：**自动执行 LLM 生成的代码，若执行成功则返回结果，否则返回编译错误信息。

这些工具覆盖信息检索、内容解析与程序执行等多类功能，为多轮交互与复杂推理场景提供了强有力的支撑。



**ARPO算法：利用熵信号指导LLM逐步优化工具调用**

:::warning
+ 观察与动机：研究者发现 **在模型进行工具调用（tool use）或外部交互后，模型生成分布的熵会显著上升**，也就是说“模型在工具调用后通常变得不确定／困惑”。在这种情形下，单一轨迹采样容易错过有利分支。[arXiv](https://arxiv.org/abs/2507.19849?utm_source=chatgpt.com)
+ 算法要点：ARPO 通过**熵驱动的自适应 rollout（adaptive rollout）**机制，在检测到高不确定（高 entropy）的步骤执行“分支采样/多轨迹采样”，并结合一种**advantage attribution（步级归因估计）**来将这些额外的分支信息整合到策略更新中，从而有效提升工具使用阶段的探索效率且节省整体工具调用预算。[arXiv](https://arxiv.org/abs/2507.19849?utm_source=chatgpt.com)[GitHub](https://github.com/dongguanting/ARPO?utm_source=chatgpt.com)

:::



**基于熵的自适应rollout**

ARPO 的核心思想在于结合全局采样与熵驱动的局部采样，在模型工具调用后不确定性升高的阶段加大探索力度，从而提升推理效果。其基于熵的自适应 rollout 机制包含四个关键步骤：

![](../img/6315187a8a80e6ab.png)

图 3：ARPO 的基于熵驱动的自适应 rollout 机制，结合全局探索与局部高熵节点分支

**1. Rollout 初始化**

设定全局 rollout 规模 ，首先进行样本级全局采样：LLM 针对输入问题  生成  条初始轨迹，并计算每条轨迹首个 token 的熵值，形成初始熵矩阵  。剩余  条轨迹的采样预算保留给局部采样。

**2. 熵变监控**

在每次工具调用步骤  后，模型会在拼接工具返回结果后继续生成  个 token，并计算步骤级熵矩阵  。通过量化相对于初始状态的归一化熵变化，从而判断当前推理不确定性的变化趋势。

![](../img/f192e09b11846374.png)

**3. 基于熵的自适应分支**

为引导模型在熵值显著升高的节点进行更深探索，定义工具调用步骤的局部采样概率，模型的分支决策如下：

![](../img/b0ca9717f8b7a2a5.png)

该机制将探索资源自适应分配到熵上升区域，这些区域往往蕴含更高的信息增益。

**4. 终止条件**

Rollout 过程持续进行，直到分叉路径数达到预算上限 （停止分支并完成采样）或所有路径提前终止。若预算仍有剩余，则补充全局采样以覆盖更全面的推理空间。ARPO 通过上述机制在保证**计算复杂度维持在更低范围内：**  ，同时实现了不确定性感知的高效探索，使大模型能够精准识别并充分利用工具调用后的高信息增益阶段。



**优势归因估计**

ARPO 的熵驱动自适应 rollout 会产生包含**共享推理片段**和**分支路径**的轨迹，这启发我们优化策略更新方式，更好地利用步骤级工具调用信息。

![](../img/0d5ca9ef1905e7cc.png)

两个核心组件的示意图：基于熵的自适应展开和优势归因估计。左侧：基于熵的自适应束搜索原理。右侧：ARPO在组间样本中为共享和个别的token部分分配不同的优势。

**两种优势估计方式**

**硬优势估计（Hard）**

明确区分共享和分支 token，对共享部分计算平均优势，对分支部分单独计算：

+ 对分支 token 的优势估计： 
+ 对共享 token 的优势估计： 

**软优势估计（Soft）**

在策略优化过程中隐式区分共享和分支推理链的token，通过 GRPO（Group Relative Policy Optimization）在分组更新中动态调整重要性采样比率  ， 自然地处理了两类token：

![](../img/42bc0bf3304c9fac.png)

其中重要性采样比率：

![](../img/683281c0c3c1843a.png)

当两个轨迹在 t 步之前共享相同token前缀时，它们的共享token具有相同的重要性权重，因此这一更新过程近似等价于硬优势估计，并且更优雅。实验结果证明软优势估计在ARPO训练中能稳定获得更高奖励，故将其设为默认优势估计方法。



**分层奖励设计**

ARPO的奖励函数综合考虑**答案正确性、工具调用格式及多工具协作**。 如果模型在推理中使用了搜索（&lt;search&gt;）和代码（&lt;python&gt;）等多种工具，并保证答案正确且格式合规，会获得额外奖励，公式如下：

![](../img/28bf602a5c6a54b3.png)

其中：

![](../img/683ffc4ebdce5815.png)

通过软优势估计与分层奖励机制，ARPO 在训练中能更平稳、更高效地优化多轮工具使用策略。



**实验结果**

为了充分评估ARPO的泛化性和高效性，我们考虑以下三种测试集：

**计算型推理任务：**评估模型的计算推理能力，包括AIME24，AIME25，MATH500，GSM8K，MATH。

**知识密集型推理任务：**评估模型结合外部知识推理的能力，包括WebWalker，HotpotQA，2WIKI，MisiQue，Bamboogle。

**深度搜索任务：**评估模型的深度搜索能力，包括HLE，GAIA，SimpleQA，XBench。

![](../img/298afd7813d2886a.png)

![](../img/e3a8a4065f8108df.png)

从实验结果可以发现：

**ARPO整体表现优于主流方法：**ARPO在大部分任务上准确率高于GRPO、DAPO等样本级RL方法，在工具调用密集任务（如 GAIA、HLE）中提升幅度更明显。

**多任务保持稳定性能**：ARPO在计算、知识与搜索任务中均保持较好的表现，没有明显性能短板，验证其跨任务的适配能力。



#### GRPO-RoC
> [GRPO-RoC:轨迹质量过滤是agentic RL的关键](https://zhuanlan.zhihu.com/p/1947981998569260594)
>

这篇文章的核心内容是提出并阐述了一种名为 **GRPO-RoC** 的强化学习算法，旨在解决智能体（Agent）在使用工具进行推理时因环境噪声和奖励机制缺陷导致的**<u>轨迹质量低下</u>**问题。

文章的核心论点和解决方案可以总结为以下几点：

1. **问题根源**：
    - **工具引入噪声**：当大模型在调用工具时产生语法或逻辑错误，环境返回的错误信息会迫使模型浪费大量Token去修正错误，而非推进有效推理。
    - **结果奖励（Outcome Reward）的弊端**：传统的奖励机制只关注最终答案是否正确。这导致模型认为中间过程的错误和冗长是“可以接受的”，因为它最终仍能获得正向奖励，从而生成低质量、冗长的推理轨迹。
2. **核心解决方案 - GRPO-RoC 算法**：
    - 该算法的核心在于对用于策略更新的样本轨迹进行**<u>非对称的质量过滤</u>**。
    - **<mark>对于失败样本</mark>**<mark>：进行均匀采样，确保模型能接收到足够的负向信号，学习避免错误。</mark>
    - **<mark>对于成功样本</mark>**<mark>：并非全盘接受，而是进行严格筛选，只保留那些“工具调用错误少”且“格式问题小”的高质量成功轨迹。</mark>
    - **最终训练批次**：由筛选后的高质量成功轨迹和多样化的失败轨迹共同组成。这种方法能有效过滤掉因环境噪声导致的“伪成功”轨迹，让模型优先从真正高质量的成功案例中学习。
3. **实验效果**：
    - 采用GRPO-RoC后，成功轨迹中的工具调用错误率显著下降。
    - 模型的推理性能得到显著提升。
    - 生成的响应变得更加简洁高效。
4. **失败的尝试与经验教训**：
    - **“过长过滤”无效**：直接丢弃过长轨迹而不给负奖励，反而会增加其比例。保留对截断轨迹的负奖励能有效减少重复。
    - **N-gram重复检测有风险**：简单地惩罚重复模式会损害模型性能，因为某些重复（如对不同输入进行类似的工具调用）是有效的推理步骤。
    - **核心启示**：应避免使用过度复杂、基于规则的奖励机制，因为它们容易引入偏差，惩罚有用行为，且难以泛化。对于环境噪声和格式问题等中间行为，应通过像RoC这样的数据采样策略来处理，而非在奖励层面直接惩罚。

总而言之，文章强调了在智能体强化学习中，**对学习样本（轨迹）进行精细化的质量控制比设计复杂的奖励函数更为关键**。GRPO-RoC通过一种巧妙的采样策略，从源头上提升了训练数据的质量，从而显著改善了模型的推理能力和输出效率。

### 5.2 主流 Benchmark 与评估指标体系
| 评测维度 | 核心 Benchmark | 常用评估指标 |
| :--- | :--- | :--- |
| **数学与代码计算推理** | GSM8K、MATH / MATH500、AIME 2024 / 2025、HMMT（训练集常用 Numina-MATH、DAPO-Math-17k） | Accuracy、Pass@k、Numerical Error |
| **多跳知识问答** | NQ、TriviaQA、PopQA、HotpotQA、2WikiMultihopQA、MuSiQue、Bamboogle | Exact Match (EM)、Token F1 |
| **深度搜索（DeepResearch）** | GAIA、WebWalkerQA、HLE（Humanity's Last Exam）、SimpleQA、xbench-DeepSearch | Pass@1 / Pass@5（常配合 LLM-as-Judge） |
| **工具调用（Function Calling）** | BFCL（Berkeley Function Calling Leaderboard）、API-Bank、ToolACE | 抽象语法树/字典精确匹配率、Tool Execution Rate |
| **长程交互、SWE 与 OS** | ALFWorld（具身）、WebShop / WebArena（网页）、SWE-bench（软件工程）、OSWorld（桌面操作） | 任务成功率（Success Rate）、单元测试通过率、平均交互步数 |


### 5.3 技术趋势总结
1. **面向智能体和多轮交互成主流。**rl 不再局限单轮任务，而是关注多步骤、多工具协同。系统提供结构化 rollout、工具集成、信誉分配和多智能体协作等机制，推动大模型智能体学习复杂交互策略。
2. **训练效率和性能稳定兼顾。**聚焦显存优化和分布试训练，解决大模型训练成本高、硬件资源受限的痛点。量化技术(4-bit、8-bit等)成为标配，显存节省可道达70%甚至更高。
3. **单控制器与模块化设计**。强调单控制器或混合控制器架构，提供清晰的扩展接口以支持多模型、奖励和环境的组合。这种设计方便研究者自定义算法并支持多种硬件拓扑。方便构建复杂环境和训练流程，促进跨项目复用和社区协作。
4. **异步化成为主流**：大多数新系统采用异步架构以<u>解耦生成与训练</u>或跨阶段融合。Agent Lightning 和 LlamaRL 通过中断式工作器和 DDMA 技术实现分布式异步。ML-Agent 等通过彻底拆分任务完成训练和推理。异步化显著减少 GPU 空闲并提高并行度。
5. **人类反馈与无监督奖励建模结合。**支持结合人类反馈与零样本奖励建模(RLAIF、DPO等)，实现更高效的价值对齐和模型自我改进，减少标注成本，提升训练效率。
+ 两类关键技术进展：一是**长时序、多步决策的有效信用分配/采样策略**（GiGPO、verl-agent 的 step-level grouping 等）；二是**在关键不确定时刻自适应地进行额外探索/分支采样**（ARPO 的 entropy-adaptive branch sampling），两者都显著提升了长航程任务（如 Web 搜索、交互式浏览、ALFWorld）上的成功率与样本效率。[arXiv](https://arxiv.org/pdf/2505.10978)

---

## 第 6 章 工程落地：多轮 Agentic RL 核心实现与调参指南
### 6.1 为什么大多数场景仍需 Cold-Start SFT
预训练基座模型的原生目标是续写文本，往往输出冗长、缺乏标签结构，导致答案无法提取、奖励恒为 0、RL 冷启动失败。SFT 承担四项前置职责：**对齐工具与思维标签格式、建立基础推理范式、提供非零 Pass@k 起点、缩小初始探索空间**。仅当基座本身已是同领域专长模型（如 ToRL 使用 Qwen2.5-Math），且任务具备高密度可验证规则奖励时，才可尝试 Zero-RL。

### 6.2 核心算法 PyTorch 教学实现（多轮 Mask + 五大核心原语）
下面是一段自包含、可直接运行的 PyTorch 核心教学代码，涵盖多轮 Agentic RL 训练循环中最关键的五个原语：**Observation Mask 构造、RLOO / GRPO / GiGPO 优势计算、DAPO / GSPO 损失计算，以及 TIS 训推不一致截断校正**。

```python
import torch
from collections import defaultdict


def compute_group_advantages(
    rewards: torch.Tensor,
    mode: str = "grpo",
    eps: float = 1e-8,
) -> torch.Tensor:
    """
    计算组内轨迹级相对优势。
    rewards: [G] 同一 Prompt 采样出的 G 条轨迹终局回报
    mode:
      - "grpo": (r - mean) / (std + eps)
      - "rloo": r_i - mean_{j != i}(r_j)  (严格无偏 Leave-One-Out)
      - "dr_grpo": r - mean               (F_norm=1，去难度偏差，与 RLOO 差常数倍 G/(G-1))
    """
    G = rewards.shape[0]
    if mode == "grpo":
        return (rewards - rewards.mean()) / (rewards.std(unbiased=False) + eps)
    elif mode == "rloo":
        total = rewards.sum()
        baseline = (total - rewards) / max(G - 1, 1)
        return rewards - baseline
    elif mode == "dr_grpo":
        return rewards - rewards.mean()
    raise ValueError(f"Unknown mode: {mode}")


def compute_gigpo_advantages(
    trajectories: list[list[tuple[str, float]]],
    gamma: float = 0.95,
    omega: float = 1.0,
    use_std: bool = False,
    eps: float = 1e-8,
) -> list[list[float]]:
    """
    GiGPO 双层分组相对优势计算 (arXiv:2505.10978)。
    trajectories: 长度 N 的列表，每条轨迹为 [(state_hash, step_reward), ...]
    返回每条轨迹每一步的合成优势 A(a_t^(i)) = A^E(tau_i) + omega * A^S(a_t^(i))
    """
    ep_returns = torch.tensor([sum(r for _, r in traj) for traj in trajectories], dtype=torch.float32)
    ep_adv = compute_group_advantages(ep_returns, mode="grpo" if use_std else "dr_grpo", eps=eps)

    anchor_groups: dict[str, list[tuple[int, int, float]]] = defaultdict(list)
    for i, traj in enumerate(trajectories):
        running_ret = 0.0
        step_rets = [0.0] * len(traj)
        for t in reversed(range(len(traj))):
            running_ret = traj[t][1] + gamma * running_ret
            step_rets[t] = running_ret
        for t, (state_key, _) in enumerate(traj):
            anchor_groups[state_key].append((i, t, step_rets[t]))

    step_adv = [[0.0] * len(traj) for traj in trajectories]
    for state_key, items in anchor_groups.items():
        if len(items) < 2:
            continue
        vals = torch.tensor([v for _, _, v in items], dtype=torch.float32)
        norm_vals = compute_group_advantages(vals, mode="grpo" if use_std else "dr_grpo", eps=eps)
        for (i, t, _), a_s in zip(items, norm_vals.tolist()):
            step_adv[i][t] = a_s

    return [
        [float(ep_adv[i]) + omega * step_adv[i][t] for t in range(len(traj))]
        for i, traj in enumerate(trajectories)
    ]


def binary_kl_mask(
    logp_train: torch.Tensor,
    logp_infer: torch.Tensor,
    phi: float = 0.05,
    eps: float = 1e-7,
) -> torch.Tensor:
    """
    KPop 对称二元 KL 掩码：D_KL^B(p || q) <= phi 且 D_KL^B(q || p) <= phi。
    避免固定比值区间过度掩掉极低概率 Token，同时精准拦截高概率 Token 的严重分歧。
    """
    p = torch.exp(logp_train).clamp(min=eps, max=1.0 - eps)
    q = torch.exp(logp_infer).clamp(min=eps, max=1.0 - eps)
    kl_pq = p * torch.log(p / q) + (1.0 - p) * torch.log((1.0 - p) / (1.0 - q))
    kl_qp = q * torch.log(q / p) + (1.0 - q) * torch.log((1.0 - q) / (1.0 - p))
    return ((kl_pq <= phi) & (kl_qp <= phi)).float().detach()


def agentic_policy_loss(
    logp_new: torch.Tensor,                  # [G, L] 当前策略 π_θ 的 token log_prob
    logp_old: torch.Tensor,                  # [G, L] 训练引擎重算的 π_old token log_prob
    advantages: torch.Tensor,                # [G, L] 逐 token 优势
    obs_mask: torch.Tensor,                  # [G, L] 1=模型生成 Token, 0=环境/工具返回或 Padding
    logp_infer: torch.Tensor | None = None,  # [G, L] 推理引擎 rollout 时的 log_prob
    algo: str = "dapo",                      # "grpo" | "dapo" | "cispo" | "gspo"
    mismatch_fix: str = "tis",               # "none" | "tis" | "kpop"
    eps_low: float = 0.2,
    eps_high: float = 0.28,                  # DAPO / CISPO 非对称上界
    tis_cap: float = 2.0,
    kpop_phi: float = 0.05,
) -> torch.Tensor:
    """
    统一实现带 Observation Masking 与训推校正 (TIS / KPop) 的 GRPO / DAPO / CISPO / GSPO 损失。
    """
    mask = obs_mask.float()
    valid_lens = mask.sum(dim=-1).clamp(min=1.0)

    # 1. 训推不一致校正层
    corr_weight = torch.ones_like(logp_new)
    if logp_infer is not None:
        if mismatch_fix == "tis":
            corr_weight = torch.exp(logp_old - logp_infer).clamp(max=tis_cap).detach()
        elif mismatch_fix == "kpop":
            corr_weight = binary_kl_mask(logp_old, logp_infer, phi=kpop_phi)

    # 2. 策略优化目标层
    if algo == "gspo":
        seq_log_ratio = ((logp_new - logp_old) * mask).sum(dim=-1) / valid_lens
        s_i = torch.exp(seq_log_ratio)
        seq_adv = (advantages * mask).sum(dim=-1) / valid_lens
        surr1 = s_i * seq_adv
        surr2 = torch.clamp(s_i, 1.0 - eps_low, 1.0 + eps_low) * seq_adv
        return -torch.min(surr1, surr2).mean()

    ratio = torch.exp(logp_new - logp_old)

    if algo == "cispo":
        # CISPO: 截断 IS 权重本身并加 stop_gradient，保留全部 Token 的梯度流
        clipped_is = torch.clamp(ratio, 0.0, 1.0 + eps_high).detach()
        token_obj = corr_weight * clipped_is * advantages * logp_new * mask
        return -token_obj.sum() / mask.sum().clamp(min=1.0)

    upper = eps_high if algo == "dapo" else eps_low
    surr1 = ratio * advantages
    surr2 = torch.clamp(ratio, 1.0 - eps_low, 1.0 + upper) * advantages
    token_obj = corr_weight * torch.min(surr1, surr2) * mask

    if algo == "dapo":
        return -token_obj.sum() / mask.sum().clamp(min=1.0)
    return -(token_obj.sum(dim=-1) / valid_lens).mean()


if __name__ == "__main__":
    trajs = [
        [("search_page", 0.0), ("wrong_item", 0.0), ("search_page", 0.0), ("target_item", 1.0)],
        [("search_page", 0.0), ("next_page", 0.0)],
    ]
    gigpo_adv = compute_gigpo_advantages(trajs, gamma=0.95, omega=1.0)
    assert gigpo_adv[0][2] > gigpo_adv[0][0] > gigpo_adv[1][0]

    G, L = 4, 16
    logp_old = -torch.rand(G, L) * 2.0 - 0.1
    logp_new = (logp_old + 0.02 * torch.randn(G, L)).requires_grad_(True)
    logp_infer = logp_old + 0.01 * torch.randn(G, L)
    mask = torch.ones(G, L)
    mask[:, 5:9] = 0.0  # 模拟第 5~8 token 为工具返回的 observation
    adv = compute_group_advantages(torch.tensor([1.0, 1.0, 0.0, 0.8]), mode="rloo").unsqueeze(-1).expand(G, L)

    for algo in ("grpo", "dapo", "cispo", "gspo"):
        loss = agentic_policy_loss(logp_new, logp_old, adv, mask, logp_infer=logp_infer, algo=algo, mismatch_fix="kpop")
        print(f"{algo.upper()} (KPop) loss = {loss.item():.4f}")
```

### 6.3 端到端管线、核心监控指标与排障手册
标准工程迭代遵循「**数据质检（去空/去重/校验工具 Schema） ** $\to$** 小规模 SFT 冷启动（门控验证） ** $\to$** 小样本（100–1k）RL 冒烟验证 ** $\to$** 全量扩卡训练**」路径。训练过程中除了看平均 Reward 上升，更要紧盯以下核心信号：

| 监控指标 | 健康参考区间 | 异常表征与排障动作 |
| :--- | :--- | :--- |
| **Non-Zero Gradient Ratio** | 越高越好（建议 $>60\%$） | 过低说明大量组全 0 或全 1；启用 DAPO **Dynamic Sampling**，或重新筛选中等难度数据 |
| **Reward Spread（组内方差）** | 稳定非零 | 断崖式归零是 **Echo Trap** 前兆；检查采样温度（建议 $0.7\text{–}1.0$）、增大 Group Size $G$ |
| **KL 散度** $\mathbb{D}_{\mathrm{KL} }$ | $0.01\text{–}0.1$（无 KL 配方除外） | $>0.5$ 说明策略漂移过快，需调大 $\beta$ 或降 LR； $<0.001$ 说明锁得太死学不动，可降 $\beta$（甚至设 $\beta=0$） |
| **Token Entropy（策略熵）** | 缓慢平滑下降 | 骤降归零说明探索坍缩，调大 Clip-Higher 上界 $\epsilon_{\mathrm{high} }$ 或切换 **CISPO** 保留低概率词梯度 |
| **Train-Infer KL / **`rollout_probs_diff` | $<0.015$ 且平稳 | 剧烈震荡说明存在 **Logits Gap / MoE 路由漂移**或二次分词 Bug；开启 TITO、FP32 LM Head、TIS / KPop / R3，或切换 GSPO |
| **Tool Failure / Timeout / Hack 率** | Hack $<2\%$，基线可控 | 突然飙升往往是沙箱 OOM、端口耗尽或被钻空子，先查日志与 `rollout debug` 再调算法 |
| **梯度范数（Grad Norm）** | $0.1\text{–}10$ | 频繁 Spike 检查是否存在超长截断未加软惩罚，或启用 `rollout debug` 落盘复现 |


> **超参经验起点**：KL 系数 $\beta \in [0, 0.05]$（视任务是否易格式漂移决定），学习率 Actor 常设 $1\times 10^{-6} \sim 5\times 10^{-6}$（LoRA 可放宽至 $1\times 10^{-5}$），Clip 阈值 $\epsilon_{\mathrm{low} }=0.2,\; \epsilon_{\mathrm{high} }=0.28$，Group Size $G \in [8, 16]$；扩卡增大总 Batch Size 时，学习率按 $\sqrt{\text{Batch 倍数} }$ 近似缩放。
>

### 6.4 多轮评估体系与部署速查
在单轮与多轮 Agent 评估中，仅看总准确率极易掩盖退化，建议建立**三维指标 + 错误四分类 + 难度分层**的评估面板：

+ **三维指标**：准确性（Accuracy / Pass@k / EM / F1）、效率（平均交互步数、平均工具调用次数、平均 Token 长度与端到端延迟）、质量（格式合规率、工具调用成功率、自纠成功率）。
+ **多轮错误四分类**：将传统数学评估的「计算 / 推理 / 理解 / 格式」迁移为 Agent 专属四类——**工具调用错误（参数/语法错） / 规划决策错误 / 观察理解错误（误读工具返回） / 格式违规**，直接反哺 GRPO-RoC 过滤策略与环境提示优化。
+ **分布式训练与部署**：2–8 卡中小模型用 DDP / FSDP；$>7\text{B}$ 用 FSDP2 / DeepSpeed ZeRO-2/3 或 Megatron；部署时将 LoRA 权重 `merge_and_unload` 合并导出，优先结合 vLLM / SGLang + FP8 / 8-bit 量化提供高并发服务（注意评估量化前后的工具调用格式保持率）。

---

## 第 7 章 开放问题与前沿路线分歧
纵观 2025–2026 年学术与工业一线实践，Agentic RL 已跨越「能不能跑通」的阶段，进入「如何又稳、又快、又不被钻空子地规模化」的深水区，背后折射出「算法纯粹性」与「工程现实」之间的六大核心张力：

1. **共卡 vs. 分离无绝对定论**：Kimi K3/混元坚持共卡以压低单实验占卡成本，GLM/MiniMax/Qwen 全面转向物理分离追求吞吐与灵活性，DeepSeek-V4.1 则折中采用「共卡分时 + 环境外置」。
2. **训推不一致：「系统层消除」vs.「算法层兜底」**：DeepSeek（Bitwise 对齐）、MiMo/Kimi（QAT/QDQ）、MiniMax/Ling（FP32 LM Head）致力于从源头让 $r^{\mathrm{dis} }\to 1$；而 IcePop / KPop / DIS / MIS-PO / HisPO 承认硬件与引擎差异，在损失层用掩码或截断吸收偏差。二者目前正走向叠加共生。
3. **MoE 稳定性：Routing Replay（R3）vs. 序列级 IS（GSPO）**：Qwen GSPO 宣称序列级比率免除了 R3；MiMo 与 DeepSeek-V4.1 则坚持使用 R3（含拼接式 R3），StepFun 用路由置信度 $\Sigma_k$ 将其转化为可度量指标。
4. **Critic 存废与长程信用分配**：无 Critic 组相对（GRPO/GSPO/CISPO）在可验证结果任务上最省钱，但对百步级长程稀疏奖励、单 Rollout 环境与上下文压缩边界乏力；回归 Critic（SAO / CompactionRL / MIS-PO）可做精细 Token 级信用分配与截断引导，却须付出价值预训练、冻结 Attention、高频更新等高昂调教成本。
5. **过程监督是否值得**：Seed1.5-VL 刻意仅监督终局结果，而 MiMo（GRS/GAR）、Kimi（Agentic GRM）、Ling（双向 Focus）重金投入 **Grader Compute** 做细粒度结果与质量排序，但独立学习型 PRM 仍未成为主流。
6. **Agentic RL 的「慢、不稳定、难 Scale」与持续军备竞赛**：环境噪声鲁棒性（Flaky Test、内核逃逸、软 Hack）以及跨压缩边界的精确信用分配，仍是决定下一代自主智能体上限的两块最硬骨头。

## 参考资料
1. [Agentic RL Infra 主流技术路线综述（青稞社区 / 韦子扬博客同源梳理，覆盖 11 组一线团队）](https://qingkeai.online/blog/2026-Agentic-rl-infra) · [原文地址](https://weiziyang.wiki/posts/post-training-rl/agentic-rl-infra-technical-roadmap-overview)
2. [The Landscape of Agentic Reinforcement Learning for LLMs: A Survey (arXiv:2509.02547)](https://arxiv.org/html/2509.02547v5)
3. [GiGPO: Group-in-Group Policy Optimization for LLM Agent Training (arXiv:2505.10978)](https://ar5iv.labs.arxiv.org/html/2505.10978)
4. [ARPO: Agentic Reinforced Policy Optimization (arXiv:2507.19849)](https://arxiv.org/html/2507.19849v1)
5. [GSPO: Group Sequence Policy Optimization (arXiv:2507.18071 / Qwen Blog)](https://qwenlm.github.io/blog/gspo/)
6. [DAPO: An Open-Source LLM Reinforcement Learning System at Scale (arXiv:2503.14476)](https://arxiv.org/html/2503.14476v1)
7. [AReaL: A Large-Scale Asynchronous Reinforcement Learning System for Language Reasoning (arXiv:2505.24298)](https://arxiv.org/html/2505.24298v5)
8. [rStar2-Agent: Agentic Reasoning Technical Report / GRPO-RoC (arXiv:2508.20722)](https://arxiv.org/html/2508.20722v1)
9. [RAGEN: Understanding Self-Evolution in LLM Agents via Multi-Turn RL (arXiv:2504.20073)](https://doi.org/10.48550/ARXIV.2504.20073)
10. [Search-R1 (arXiv:2503.09516)](https://arxiv.org/abs/2503.09516) · [ZeroSearch (arXiv:2505.04588)](https://arxiv.org/abs/2505.04588) · [ToRL (arXiv:2503.23383)](https://arxiv.org/abs/2503.23383) · [ReTool (arXiv:2504.11536)](https://arxiv.org/abs/2504.11536) · [Nemotron-Research-Tool-N1 (arXiv:2505.00024)](https://arxiv.org/abs/2505.00024) · [ARTIST (arXiv:2505.01441)](https://arxiv.org/abs/2505.01441) · [WebDancer (arXiv:2505.22648)](https://arxiv.org/abs/2505.22648)
11. [Stabilizing MoE Reinforcement Learning by Aligning Training and Inference Routers / R3 (OpenReview)](https://openreview.net/forum?id=6LORvHYkV3)
12. [Rethinking Training–Inference Mismatch in LLM Reinforcement Learning: TIS & IcePop (arXiv:2609.32444)](https://arxiv.org/html/2609.32444v1)
13. [RLHF Book — Policy Gradients, RLOO & TIS (Nathan Lambert)](https://rlhfbook.com/c/06-policy-gradients)
14. [**HelloAgents 第十一章 Agentic-RL**](https://github.com/datawhalechina/hello-agents/blob/main/docs/chapter11/%E7%AC%AC%E5%8D%81%E4%B8%80%E7%AB%A0%20Agentic-RL.md)


