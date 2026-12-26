# 第八章 Agentic-RL（备份）

+ Tool-Use Rollout
+  Multi-Turn RL 
+  长轨迹 Reward / Credit Assignment 
+  Async / Fully-Async RL



:::info
传统的 RLHF/RLVR 训练的是单轮问答能力，而 Agentic RL 则训练模型在多步骤任务中交替进行推理和工具调用 。例如，Search-R1 训练模型学会"什么时候该搜索、搜索什么、如何利用搜索结果"；ReTool 训练模型学会在推理过程中调用计算器、代码解释器等工具 。



Agentic RL 面临的核心挑战包括：多轮交互中的 credit assignment（哪一步决策导致了最终的成功或失败）、稀疏奖励（只有任务完成时才有反馈）、以及推理与工具使用之间的 资源竞争 。

:::

在前面的章节中，我们实现了多种智能体范式和通信协议。不过智能体处理更复杂的任务时表现不佳，自然会有疑问:**如何让智能体具备更强的推理能力?如何让智能体学会更好地使用工具?如何让智能体能够自我改进?**

这正是 Agentic RL(基于强化学习的智能体训练)要解决的核心问题。本章将为 HelloAgents 框架引入强化学习训练能力，让你能够训练出具备推理、工具使用等高级能力的智能体。我们将从 LLM 训练的基础知识开始，逐步深入到监督微调(Supervised Fine-Tuning，SFT)、群组相对策略优化(Group Relative Policy Optimization， GRPO)等实用技术，最终构建一个完整的智能体训练 pipeline。

## From Agent to Agentic RL
![https://arxiv.org/pdf/2509.02547](../img/4b3604ad759b47da.png)

考虑一个简单的数学问题：`<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">524652242 x 868643532</font>` , 如果使用纯文本没有竖式的条件下，计算该结果无疑是困难的，而对人类来说通常不会觉得该问题很困难，因为使用计算器就可以直接得到结果。传统 LLM 往往给出“直觉式”答案，缺乏中间逻辑核验。

简单的改进策略用[**Tool-integrated Reasoning (TIR)**](https://arxiv.org/abs/2508.19201) ，在此之前就已经有许多工作采用 **TIR** 来解决数学问题。

![](../img/980dcf448521eb81.png)



### 工具集成推理（TIR）
一句话概括 **TIR** 的做法，把工具的调用过程融入到思维链（CoT）中形成 TIR 训练数据，然后**基于 Prompt/SFT** 让模型学会将工具调用 作为其思维过程的有机组成部分来解决复杂问题。

![](../img/abb7b0a526428b92.png)

> **TIR 和 CoT Prompt 区别**：[Qwen2. 5-math technical report](https://arxiv.org/abs/2409.12122)
>
> 1. `<font style="color:rgb(9, 64, 142);">连贯性</font>`在模型推理链内部动态整合工具调用（推理与工具调用交织）
> 2. `<font style="color:rgb(9, 64, 142);">状态连续</font>`TIR是模型内部 token 级整合状态，思维链和内部推理状态不会被中断（工具执行结果直接进入内部推理状态，不依赖上下文拼接）
> 3. `<font style="color:rgb(9, 64, 142);">效率高</font>`（不消耗上下文，无需手动拼接 context）
>
> ![](../img/98957713f7a6bf14.png)
>



### 工具集成强化学习（ToRL）
我们说「LLM 本身有工具调用能力」，实际上是指：在合适的提示和微调数据下，LLM可以学会生成调用指令。但这种「能力」实际上是顺序性的、单步的，并不等于模型会自主规划多步调用，或者在中间插入外部结果做复杂推理。

**传统的监督学习方法存在三个核心局限：**

+ 一是数据质量完全决定训练质量，模型只能模仿训练数据，难以超越
+ 二是缺乏探索能力，只能模仿学习人类提供的路径  
如果 SFT “遇到数字就用计算器”，模型会变得像复读机，甚至连问它“你今年几岁”它都要去调计算器
+ 三是难以优化长期目标，无法精确优化多步推理的中间过程。

强化学习提供了新的可能性。通过让智能体自主生成多个候选答案并根据正确性获得奖励，它可以学习哪些推理路径更优、哪些步骤是关键，甚至发现比人类标注更好的解题方法<sup>[8]</sup>。这就是 Agentic RL 的核心思想:将 LLM 作为可学习策略，嵌入智能体的感知-决策-执行循环，通过强化学习优化多步任务表现。

**<mark>这也是将 Agent 开发从纯监督微调（SFT）转向强化学习（RL）的主要动机</mark><mark>，从“模仿”到“超越”</mark>**



### `<font style="color:rgb(51, 51, 51) !important;">传统Agent</font>` vs. `<font style="color:rgb(51, 51, 51) !important;">Agentic RL</font>`
| **维度** | **传统 Agent (基于 Prompt/SFT)** | **Agent + RL (强化学习增强)** |
| --- | --- | --- |
| **决策模式** | 模仿人类示例，容易僵化 | 基于目标导向，具有探索性 |
| **容错能力** | 一步错步步错，难自我纠正 | 通过奖励机制实现自我修正与重试 |
| **数据依赖** | 极度依赖高质量人工标注 | 依赖环境反馈，可实现自主进化 |
| **应用场景** | 简单对话、单步指令执行 | 复杂流程自动化、自动编程、科学发现 |




## Agentic RL 的核心理念
Agent 和 RL 都并非新鲜事物，而使用 RL 训练基于 LLM 的 agent 则是近期的研究的热点，那么，从算法角度来说，如何理解二者结合的动机、场景、效果、局限性，如何使用这种方式解决具体问题，将是本节讨论的重心。



传统的后训练(我们称之为 **PBRFT**: Preference-Based Reinforcement Fine-Tuning)主要关注单轮对话的质量优化:给定一个用户问题，模型生成一个回答，然后根据回答的质量获得奖励。这种方式适合优化对话助手，但对于需要多步推理、工具使用、长期规划的智能体任务来说，就显得力不从心了。

**Agentic RL**则是一种新的范式，它将 LLM 视为一个可学习的策略，嵌入在一个顺序决策循环中。在这个框架下，智能体需要在动态环境中与外部世界交互，执行多步行动来完成复杂任务，获得中间反馈来指导后续决策，优化长期累积奖励而非单步奖励。



我们通过一个具体例子来理解这个区别。在 PBRFT 场景中，用户问"请解释什么是强化学习"，模型生成完整回答，然后根据回答质量直接给分。而在 Agentic RL 场景中，用户请求"帮我分析这个 GitHub 仓库的代码质量"，智能体需要经历多个步骤:首先调用 GitHub API 获取仓库信息，成功获得仓库结构和文件列表，得到+0.1 的奖;然后读取主要代码文件，成功 c 获得代码内容，得到+0.1 的奖励;接着分析代码质量合理，得到+0.2 的奖励;最后生成分析报告质量高，得到+0.6 的奖励。总奖励是所有步骤的累积:1.0。

可以看到，Agentic RL 的关键特征是多步交互、每一步的行动都会改变环境状态、每一步都可以获得反馈、优化整个任务的完成质量。

![表 11.1 PBRFT 与 Agentic RL 对比](../img/7eabe8a9924377d7.png)

在状态方面，PBRFT 的状态 $s_0$ 仅由用户提示构成，时间跨度 $T=1$(单步)，状态不变化，可以表示为 $s_0 = \text{prompt}$。而 Agentic RL 的状态 $s_t$ 包含历史观察和上下文，时间跨度 $T \gg 1$(多步)，状态随行动演化，可以表示为 $s_t = (\text{prompt}, o_1, o_2, ..., o_t)$，其中 $o_t$ 是第 $t$ 步的观察(如工具返回结果、环境反馈等)。

在行动方面，PBRFT 的行动空间只有文本生成，单一行动类型，表示为 $a = y \sim \pi_\theta(y|s_0)$。而 Agentic RL 的行动空间包含文本生成、工具调用、环境操作等多种类型，表示为 $a_t \in \{a_t^{\text{text} }, a_t^{\text{tool} }\}$，例如 $a_t^{\text{text} }$ 是生成思考过程或回答， $a_t^{\text{tool} }$ 是调用计算器、搜索引擎等工具。

在转移函数方面，PBRFT 无状态转移，表示为 $P(s'|s,a) = \delta(s' - s_{\text{terminal} })$。而 Agentic RL 的状态根据行动和环境动态变化，表示为 $s_{t+1} \sim P(s_{t+1}|s_t, a_t)$，例如调用搜索工具后，状态会包含搜索结果。

在奖励方面，PBRFT 只有单步奖励 $r(s_0, a)$，仅在任务结束时给予，表示为 $R_{\text{PBRFT} } = r(s_0, y)$，通常由奖励模型给出: $r(s_0, y) = r_\phi(s_0, y)$。而 Agentic RL 有多步奖励 $r(s_t, a_t)$，可以在中间步骤给予部分奖励，表示为:

$R_{\text{Agentic} } = \sum_{t=0}^{T} \gamma^t r(s_t, a_t)$

其中 $\gamma \in [0,1]$ 是折扣因子， $r(s_t, a_t)$ 可以是稀疏奖励(只在任务完成时给予,如答案正确 +1)、密集奖励(每步都给予，如工具调用成功 +0.1)或结合两者的混合奖励。



在目标函数方面，PBRFT 最大化单步期望奖励:

$J_{\text{PBRFT} }(\theta) = \mathbb{E}_{s_0, y \sim \pi_\theta} [r(s_0, y)]$

而 Agentic RL 最大化累积折扣奖励:

$J_{\text{Agentic} }(\theta) = \mathbb{E}_{\tau \sim \pi_\theta} \left[\sum_{t=0}^{T} \gamma^t r(s_t, a_t)\right]$

其中 $\tau = (s_0, a_0, s_1, a_1, ..., s_T)$ 是完整的轨迹(trajectory)。



**PBRFT** → **Agentic RL**

这种转变不仅仅是技术细节的差异，而是思维方式的根本转变。PBRFT 思维关注"如何让模型生成更好的单个回答"，优化回答质量，关注语言表达，进行单步决策。而 Agentic RL 思维关注"如何让智能体完成复杂任务"，优化任务完成度，关注行动策略，进行多步规划。这种转变使得 <u>LLM 从"对话助手"进化为"自主智能体"</u>，能够主动寻找信息、知道何时、如何使用外部工具、为了最终目标，愿意执行看似"绕路"的中间步骤、从错误学习。



## Agentic RL 六大核心能力
Agentic RL 的目标是赋予 LLM 智能体六大核心能力，如图 11.2 所示。

![图 11.2 Agentic RL 的六大核心能力](../img/57ea8ef91274c770.png)

**推理(Reasoning)**是指从给定信息中逻辑地得出结论的过程，是智能体的核心能力。传统的 CoT 提示方法依赖少样本示例，泛化能力有限;SFT 只能模仿训练数据中的推理模式，难以创新。强化学习的优势在于通过试错学习有效的推理策略，发现训练数据中没有的推理路径，学会何时需要深度思考、何时可以快速回答。推理任务可以建模为序列决策问题，给定问题 $q$，智能体需要生成推理链 $c = (c_1, c_2, ..., c_n)$ 和最终答案 $a$。奖励函数通常设计为 $r(q, c, a) = 1$ if $a = a^*$ else $0$，训练目标是 $\max_\theta \mathbb{E}_{q, (c,a) \sim \pi_\theta} [r(q, c, a)]$。通过这种方式，模型学会生成高质量的推理链，而不仅仅是记忆答案。

**工具使用(Tool Use)**是指智能体调用外部工来完成任务的能力。在工具使用任务中，行动空间扩展为 $a_t \in \{a_t^{\text{think} }, a_t^{\text{tool} }\}$,其中 $a_t^{\text{think} }$ 是生成思考过程, $a_t^{\text{tool} } = (\text{tool\_name}， \text{arguments})$ 是调用工具。强化学习让智能体学会何时需要使用工具、选择哪个工具、如何组合多个工具。例如，在解决数学问题时，智能体需要学会何时使用计算器、何时使用代码解释器、何时直接推理。

**记忆(Memory)**是指智能体保持和重用过去信息的能力，对于长期任务至关重要。LLM 的上下文窗口有限，静态检索策略(如 RAG)无法针对任务优化。强化学习让智能体学会记忆管理策略:决定哪些信息值得记住、何时更新记忆、何时删除过时信息。这类似于人类的工作记忆，我们会主动管理大脑中的信息，保留重要的、遗忘无关的。

**规划(Planning)**是指制定行动序列以达成目标的能力。传统的 CoT 是线性思考，无法回溯;提示工程使用静态规划模板，难以适应新情况。强化学习让智能体学会动态规划:通过试错发现有效的行动序列，学会权衡短期和长期收益。例如，在多步任务中，智能体可能需要先执行一些看似"绕路"的步骤，例如收集信息，才能最终完成任务。

**自我改进(Self-Improvement)**是指智能体回顾自身输出、纠正错误并优化策略的能力。强化学习让智能体学会自我反思:识别自己的错误、分析失败原因、调整策略。这种能力使得智能体能够在没有人工干预的情况下持续改进，类似于人类的"从错误中学习"。

**感知(Perception)**是指理解多模态信息的能力。例如，强化学习可以提升视觉推理能力，让模型学会使用视觉工具，学会视觉规划。这使得智能体不仅能理解文本，还能理解和操作视觉世界。



## Agentic RL——算法实现与架构参考
从算法角度来说，在现有 RL 基础上实现 Agent 训练并不复杂，只需要在 rollout 的生成环节增加工具调用与执行即可，即算法可描述为

![ZeroTIR](../img/6b0015e4d7046a35.png)

### HelloAgents 的 Agentic RL 设计
HelloAgents Agentic-RL 训练流程

在理解了 Agentic RL 的核心理念后，让我们看看如何在 HelloAgents 框架中实现这些能力。

在技术选型上，我们集成了 TRL(Transformer Reinforcement Learning)框架<sup>[9]</sup>，模型选择 Qwen3-0.6B<sup>[10]</sup>。TRL 是 Hugging Face 的强化学习库，成熟稳定、功能完整、易于集成。Qwen3-0.6B 是阿里云的小型语言模型，0.6B 参数适合普通 GPU 训练，性能优秀且开源免费。

HelloAgents 的 Agentic RL 模块采用四层架构设计，如图 11.3 所示。

![图 11.3 HelloAgents Agentic RL 架构](../img/17c8205e8139aa50.png)

最底层是**数据集层**，包含`GSM8KDataset`类、`create_sft_dataset()`函数和`create_rl_dataset()`函数，负责数据加载和格式转换。第二层是**奖励函数层**，包含`MathRewardFunction`基类、`AccuracyReward`准确率奖励、`LengthPenaltyReward`长度惩罚、`StepReward`步骤奖励，以及便捷创建函数`create_*_reward()`，负责定义什么是好的行为。第三层是**训练器层**，包含`SFTTrainerWrapper`和`GRPOTrainerWrapper`，负责具体的训练逻辑和 LoRA 支持。最顶层是**统一接口层**，提供`RLTrainingTool`统一训练工具，支持四种操作:`action="train"`(训练模型)、`action="load_dataset"`(加载数据集)、`action="create_reward"`(创建奖励函数)、`action="evaluate"`(评估模型)。



<mark>快速上手示例</mark>

在深入学习之前，让我们先快速体验一下完整的训练流程。由于这一章的理论部分比较多，实战需要调试的地方也十分繁琐，因此不专注于构造工具而是学会应用。首先安装 HelloAgents 框架:

```bash
# 安装HelloAgents框架(第11章版本)
pip install "hello-agents[rl]==0.2.5"

# 或者从源码安装
cd HelloAgents
pip install -e ".[rl]"
```

然后运行快速训练示例:

```python
import sys
import json

from hello_agents.tools import RLTrainingTool

# 创建RL训练工具
rl_tool = RLTrainingTool()

# 1. 快速测试:SFT训练(10个样本，1个epoch)
sft_result_str = rl_tool.run({
    "action": "train"，
    "algorithm": "sft",
    "model_name": "Qwen/Qwen3-0.6B",
    "output_dir": "./models/quick_test_sft",
    "max_samples": 10,      # 只用10个样本快速测试
    "num_epochs": 1,        # 只训练1轮
    "batch_size": 2,
    "use_lora": True        # 使用LoRA加速训练
})

sft_result = json.loads(sft_result_str)
print(f"\n✓ SFT训练完成,模型保存在: {sft_result['output_dir']}")

# 2. GRPO训练(5个样本,1个epoch)
grpo_result_str = rl_tool.run({
    "action": "train",
    "algorithm": "grpo",
    "model_name": "Qwen/Qwen3-0.6B",  # 使用基础模型
    "output_dir": "./models/quick_test_grpo",
    "max_samples": 5,       # 只用5个样本快速测试
    "num_epochs": 1,
    "batch_size": 2,        # 必须能被num_generations(8)整除,使用2
    "use_lora": True
})

grpo_result = json.loads(grpo_result_str)
print(f"\n✓ GRPO训练完成,模型保存在: {grpo_result['output_dir']}")

# 3. 评估模型
eval_result_str = rl_tool.run({
    "action": "evaluate",
    "model_path": "./models/quick_test_grpo",
    "max_samples": 10,      # 在10个测试样本上评估
    "use_lora": True
})

eval_result = json.loads(eval_result_str)
print(f"\n✓ 评估完成:")
print(f"  - 准确率: {eval_result['accuracy']}")
print(f"  - 平均奖励: {eval_result['average_reward']}")
print(f"  - 测试样本数: {eval_result['num_samples']}")

print("\n" + "=" * 50)
print("🎉 恭喜!你已经完成了第一个Agentic RL模型的训练!")
print("=" * 50)
print(f"\n模型路径:")
print(f"  SFT模型: {sft_result['output_dir']}")
print(f"  GRPO模型: {grpo_result['output_dir']}")
```

这个快速示例展示了完整的训练流程:SFT 训练让模型学习基础的推理格式和对话模式，GRPO 训练通过强化学习优化推理策略提升准确率，模型评估在测试集上评估训练效果。另外跑完之后准确率很低是正常现象，因为现在模型只见过 0.7%的训练样本，并且只运行了一轮。



### 近期工作
近期也出现较多这方面的工作，列举部分有代表性的案例：Agentic RL 近期工作解读

| 项目 | 时间 | 使用场景 | 描述 |
| --- | --- | --- | --- |
| [ToRL](https://arxiv.org/abs/2503.23383) | 2025.3 | Math |  |
| [OTC](https://arxiv.org/html/2504.14870v1) | 2025.4 | Math | "Optimal Tool Calls" (OTC) for LLM via RL |
| [ReTool](https://www.notion.so/verl-reTool-recipe-2398b5b7feba80a58156fa936f9f8de6) | 2025.4 | Math | 通过多轮对话和代码沙箱提高大模型数学能力 |
| [ZeroTIR](https://arxiv.org/abs/2505.0777) | 2025.5 | Math | autonomous tool use via Agent RL + Zero shot |
| [Nemotron-Tool-N1](https://arxiv.org/pdf/2505.00024) | 2025.5 | General | R1-style RL + 二元奖励，学习工具使用（7B） |
| [ARTIST](https://arxiv.org/pdf/2505.0144) | 2025.5 | General |  |
| [SkyRL-SQL](https://novasky-ai.notion.site/skyrl-sql) | 2025.5 | Text2SQL | a multi-turn RL training pipeline for NL2SQL |
| [SkyRL-v0](https://novasky-ai.notion.site/skyrl-v01) | 2025.6    | General | a multi-turn RL training pipeline for long-horizon, real-environment tasks |
| [verl-agent](https://github.com/langfengQ/verl-agent) | 2025.6 | General | LLM/VLM agents RL via verl |
| [simpleTIR](https://simpletir.notion.site/report) | 2025.7 | General | Multi-Turn Tool-Integrated Reasoning RL |


ToRL 在 verl 基础上，非常清晰实现了以上过程，完整代码可参考[vllm_rollout_spmd.py](https://link.zhihu.com/?target=https%3A//github.com/GAIR-NLP/ToRL/blob/main/verl/workers/rollout/vllm_rollout/vllm_rollout_spmd.py)

另外，zeroTIR 是基于 OpenRLHF 的实现，具体可参考 [openrlhf_async_pipline](https://github.com/yyht/openrlhf_async_pipline) ，有兴趣的同学，非常建议实际体验一下。博客地址在《[Zero-TIR终章 - 知乎](https://zhuanlan.zhihu.com/p/1930588024850326742)》



## 扩展 Agentic RL 的工程问题
尽管从算法层面，Agent + RL 显得比较自然直接，且并不难实现，但是却带来了一些工程问题。从本质上来说，工程的目标即是**在精度约束下实现性能（效率）的提高**，本节将讨论 Agentic RL 对计算效率的影响，以及改进的方法。

### 2.1 RLHF 的计算过程与 timeline
以基础的 PPO 算法为例，系统总共有4个模型，分别是 Actor、Critic、Ref、Reward 模型。从计算角度来看，可以分为 3 个阶段：

1. **Generation:** 输入 prompt，Actor 产生 response 的过程， 由于 LLM 的 token by token 的生成方式及文本长度的因素，该过程会消耗大量的推理资源，并占用较多时间；
2. **Forward:** 产生的 response 会和 query 一起传给 Actor、Critic、Ref、Reward 这4个模型执行 one-pass forward，forward的数据会放在 Experience Buffer 中， 该步和上一步通常被合称为 rollout；
3. **Training:** 从 Experience Buffer 中取数据对 Actor、Critic去进行训练

![](../img/94cade536d56c3c9.png)

由于涉及的模型较多，也出现众多分布式策略，包括平铺策略、交错策略、训推分离策略、时分共用策略(即colocate)，为简便起见，本节则以 colocate all 为例来介绍和分析不同生成方式的 timeline。

最基础的生成方式即是以 transformers 为代表的朴素的 batch 的生成方式，该方式需要等待一个batch同时生成完成时结束，如下图所示：

![](../img/65a43e36a30193d4.png)

naive HF generation

为了提高生成效率，常见的做法是利用 vLLM， SGLang 等推理框架，其中集成了各个层面的优化，仅从 batch 的角度来看，其中 dynamic batch 就能够显著缩短总的生成时间

![](../img/d9cdd7f081448971.png)

dynamic batch generation

当 agent 生成时，不同 prompt 不仅生成的长度不同，交互的次数也不同，因此之前的单轮就可得到结果的方式就不存在了，这样就需要完全异步的生成方式。

### 2.2 Agent 的影响与异步服务化
**2.2.1 Agent 的对推理框架的需求**

仍以 1.1 小节的例子为例，Agent 需要得到最终答案至少需要两次生成过程，通常在 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">2~10</font>` 次，这样就使得 timeline 发生明显变化。假设使用了带 dynamic batch 的推理框架，其主要过程为：所有请求会在起始时间全部发送给推理框架，收到请求后 scheduler 会根据 FIFO 原则进行调度，这样的话，如果需要多轮生成，第二轮生成需要等待第一轮全部结束才会开始，其 timeline 如下所示

![](../img/981b2054b81ac6d4.png)

这样，如果 prompt 数量过多，或者生成轮次过多，都会导致解决单一问题的时间被极大拉长，非常不利于调试及分析过程，因此需要一种异步的方式，将请求在适当的时候逐条发送并调度计算，其 timeline 如下所示

![](../img/d44320aec79db051.png)

事实上二者的主要不同只是请求方式的变化，接下来将以 vLLM 的 [AsyncLLM](https://link.zhihu.com/?target=https%3A//github.com/vllm-project/vllm/pull/9826) 来说明具体实现过程。



**2.2.2 **`**<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">AsyncLLM</font>**`** 的核心思想与使用方法**

<u>简单来说，</u><u> </u>[<u>AsyncLLMEngine</u>](https://link.zhihu.com/?target=https%3A//docs.vllm.ai/en/v0.6.5/dev/engine/async_llm_engine.html)<u>就是</u>将 LLMEngine 类封装为异步形式。它使用 asyncio 创建一个后台循环，持续处理传入的请求。当等待队列中有请求时，generate 方法会触发 LLMEngine。generate 方法将 LLMEngine 的输出传递给调用者。

![](../img/9c3af96d255dccba.png)

为避免过于繁琐，本文将不会对推理框架的细节进行剖析，感兴趣的可以自行研究。理解了以上核心思想就足够了，如果想要自己构建一个异步的推理引擎，那么直接用`<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">AsyncLLM + async</font>`就可以了，当然也可以在外层包装成一个APIServer，例如 verl 中的 [AsyncvLLMServer](https://link.zhihu.com/?target=https%3A//github.com/volcengine/verl/verl/workers/rollout/vllm_rollout/vllm_async_server.py) 的实现。

这样我们就完成了异步的生成过程，当然 forward 中的计算过程即单步的推理过程，也可采用类似的方式来实现，当然如果采用验证器的reward，可以按照1.2.2小节的方式做成异步服务即可。训练及其他部分兼容之前的训练方式。



**2.2.3 思考、讨论与展望**

Agentic LLM 的复杂交互需求催生了异步的生成方式，这与经典 RL 的很多场景已经变得非常类似，从更宏观的视角来看，异步的方式不仅限于生成的过程中，也可以用于生成和训练的关系中。

在 [AReaL](https://link.zhihu.com/?target=https%3A//arxiv.org/abs/2505.24298) 实现了中一个纯异步的方案，即解耦生成和训练，分别在独立的 GPU 集群上运行。生成节点持续生成新输出而不等待，而训练工作节点在收集到一批数据时随时更新模型。

![](../img/8a979464ad2b985f.png)

其 timeline 如下所示，需要说明的是其中断逻辑：更新权重请求会中断所有正在进行的生成，并加载新版本的模型。在中断时，rollout 工作器会丢弃由旧权重计算出的 KV 缓存，并使用新权重重新计算它们。之后，rollout 工作器会继续解码未完成的序列，直到下一次中断或终止。

![](../img/ead70c549d30f600.png)

当然这种方式也会带来新的问题：即当前产生的样本可能并不来源于上一个版本的策略，可能来源于更早版本的策略，所幸的是因为有基础模型的大量训练以及 KL 散度的约束，不同版本之间的差异并不明显，因此只需要约束版本差异的范围即可。

以上观点在其他工作中也能得到证明，在 [ProRL](https://link.zhihu.com/?target=https%3A//arxiv.org/pdf/2505.24864) 中，Reset Point 即模型同步，在参数无明显变化时，由于“熵坍”，而使得多个版本的模型差异不大。

![](../img/cbfe3f6f29ffee0c.png)

事实上，极致的异步就是 off-policy，而 off-policy 则有更高的样本效率，从另一方面来了，off-policy 本质等同于 SFT 和 DPO，这样 SFT 与 RLHF 的概念又再次被模糊，并且已经有许多工作更严谨地证明了这一点，例如 [Bridging Supervised Learning and Reinforcement Learning in Math Reasoning](https://link.zhihu.com/?target=https%3A//arxiv.org/pdf/2505.18116)

![](../img/5a60944d3cf5ebb9.png)

因此最终的形态可能，根据具体的场景，进行效果、成本等多方面的平衡和综合。欢迎大家提出自己的看法。



## 本章小结
在本章中，我们系统地学习了 Agentic RL 的理论和实践，从基础概念到完整的训练流程，从数据准备到模型部署。让我们回顾一下本章的主要内容。

**（1）Agentic RL 的本质**

Agentic RL 是将 LLM 作为可学习策略，嵌入到智能体的感知-决策-执行循环中，通过强化学习优化智能体在多步任务中的表现。它与传统的 PBRFT(Preference-Based Reinforcement Fine-Tuning)的核心区别在于:

+ **任务性质**:从单轮对话优化扩展到多步序贯决策
+ **状态空间**:从静态提示扩展到动态演化的环境状态
+ **行动空间**:从纯文本生成扩展到文本+工具+环境操作
+ **奖励设计**:从单步质量评估扩展到长期累积回报
+ **优化目标**:从短期响应质量扩展到长期任务成功

**（2）六大核心能力**

Agentic RL 旨在提升智能体的六大核心能力:

1. **推理(Reasoning)**:多步逻辑推导，学习推理策略
2. **工具使用(Tool Use)**:API/工具调用，学会何时用、如何用
3. **记忆(Memory)**:长期信息保持，学习记忆管理
4. **规划(Planning)**:行动序列规划，学会动态规划
5. **自我改进(Self-Improvement)**:自我反思优化，从错误中学习
6. **感知(Perception)**:多模态理解，视觉推理和工具使用

**（3）训练流程**

完整的 Agentic RL 训练流程包括:

1. **预训练(Pretraining)**:在大规模文本上学习语言知识(通常使用现成的预训练模型)
2. **监督微调(SFT)**:学习任务格式和基础推理能力
3. **强化学习(RL)**:通过试错优化推理策略，超越训练数据质量

其中，SFT 是基础，RL 是提升。没有 SFT 的基础，RL 很难成功;没有 RL 的优化，模型只能模仿训练数据。

如果你想深入学习 Agentic RL，建议按照以下路径:

基础阶段

1. **强化学习基础**:学习 MDP、策略梯度、PPO 等基本概念
2. **LLM 基础**:了解 Transformer、预训练、微调等技术
3. **实践 HelloAgents**:运行本章的示例代码，理解完整流程

进阶阶段

1. **深入 TRL**:学习 TRL 库的实现，理解 SFT 和 GRPO 等算法的细节
2. **自定义数据集**:使用自己的数据集训练模型
3. **自定义奖励函数**:设计适合自己任务的奖励函数
4. **参数调优**:系统地调优超参数，提升模型性能

高级阶段

1. **多步推理**:研究长序列推理任务
2. **工具学习**:让智能体学会使用工具
3. **多智能体**:研究多智能体协作
4. **前沿论文**:阅读最新的研究论文，跟进前沿进展



## ps：关于Agentic RL训推框架的一点看法和思考
[关于Agentic RL训推框架的一点看法和思考](https://zhuanlan.zhihu.com/p/1979237927641949997)（这篇文章写的非常棒！）

**点 1**：各训练框架尺有所短、寸有所长，都有各自的架构很好的地方，也有相对待完善的方面。目前没有一款可以很好适配多模态模型去做我的需求业务的 agentic rl 训练的框架，当然这也不是框架的原因，主要在于 agentic 环境与具体业务相关，没有办法从框架层面抽象出来一个函数或者类来适配所有的 agentic 环境

**点 2**：我比较纠结的是 RL 训练过程中 GPU 的编排问题，在 rlhf 和 rlvr 时代（听上去很遥远，实际上也就是 25 年前半年以及之前）训练过程中长尾效应没有 agentic rl 那么明显，所以异步 RL 训练的想法并没有在早起成熟的 RL 训练框架中体现出来。之前开源的 RL 框架基本上都是训练和推理同步的架构方案，典型代表像 verl

**点 3**：数据流向与数据结构。其实这也是同步和异步训练带来的一个影响。在 verl 中将传统的 rlhf 训练的流程看成一个数据流图，数据在 actor、critic、reference、reward 中进行流转，最后来计算 [PPO](https://zhida.zhihu.com/search?content_id=267123604&content_type=Article&match_order=1&q=PPO&zhida_source=entity) 公式得到损失，再对 actor 进行反向传播，参照下图：

![](../img/7978d16ae840a7ff.png)

数据结构组成上来看并不复杂，它是以 batch 为粒度进行数据传输的，这在长尾效应不明显的 RL 训练中是高效的，但是在 agentic rl 中反而成了一种负担

**点 4：**异步 RL 训练框架肯定优先级比较高，今年开源的几个框架都支持异步 RL 训练，但异步会带来效率上的提升，但也会存在一些问题，首当其冲的就是数据偏移问题，换句话说就不是真正的 on policy 训练，因为训练的数据可能是更早几轮的策略模型生成的，在强化学习训练中大家的共识就是 on policy 效果优于 off policy。另一个问题就是异步 RL 训练占用的 GPU 资源较高，相对于同步训练中训练和推理共用 GPU 集群来说，异步 RL 训练必须将训练和推理部署在不同的 GPU 上，且二者需要去实验来获得一个比例，来保证异步 RL 训练和推理尽量的减少 bubble。



**另外还有，阅读修改RL训练框架代码后获得的一些启发，**

1、当前几乎所有的 RL 训练框架都是训推分离的，也就是训练引擎使用 FSDP、Megatron，推理引擎采用 sglang 或者 vllm。训练和推理之间采用 ray 来充当胶水，作用就是分配资源，分布式远程调度等。RL 训练框架真正实现的是对于数据的管理、训练引擎和推理引擎的调度、模型权重的迁移（训练后的模型权重更新到推理引擎，训练与推理不同切分方式的适配）以及环境的适配。每个框架在这四个方面有不同的侧重，比如 verl 侧重在训练引擎和推理引擎的调度，包括其为了践行 SPMD 思想编写了 [single_controller](https://github.com/verl-project/verl/blob/main/verl/single_controller/ray/base.py)，通过封装底层的 ray 代码让用户只需要简单的命令来实现复杂的模型编排部署。但这种模式在异步 RL 训练反而成了瓶颈，异步需要额外的代码去更新权重、处理生产者与消费者的关系，保持 SPMD 风格会使得代码量骤增。其他的框架基本上是直接调用 ray，通过 placement_group 来分配 GPU 资源，remote 来调度。

![](../img/5dea0e3b7ee7fb9c.png)

2、RL 训推分离的训练流程中的控制流还是在训练侧，也就是训练的控制流代码中，其实这非常好理解，强化学习训练与正常的 llm 做 sft 和 pre-train 训练区别不大，因为都是基于梯度回传的思想来实现的，区别就在于损失函数不再是交叉熵，且数据的来源需要 rollout 推理生成。因此强化学习训练无需考虑的很神奇，如果不考虑效率直接用 pytorch 手动撸或 ai 生成一个小模型的 rl 训练代码也就半天时间。

3、关于训练侧更新了 actor 模型的权重后如何将新的模型权重从训练引擎传递给推理引擎，这一部分涉及的问题在于训练侧的模型切分方案与推理侧的模型切分方案不一致，而模型如果比较大的话权重的传输也是不小的时延。当前比较简单的方案是直接调用 sglang 或者 vllm 的 fast full 接口，例如 [slime 代码](https://github.com/THUDM/slime/blob/main/slime/backends/fsdp_utils/update_weight_utils.py#L223)，从实现的角度来说也比较好理解。

4、训练引擎与推理引擎存在 gap 的问题，这里的 gap 有两种，介绍之前需要先说一下 RL 流程，RL 训练需要先将指令发送给推理引擎进行 rollout，rollout 得出每个序列轨迹。

如果是 on policy 的 RL 训练本应该直接使用 rollout 的轨迹来计算优势，进而计算目标函数来进行梯度回传。但当前的训推引擎是分离的，sglang 和 vllm 这种推理引擎自己实现的 CUDA 算子以及存在的各种优化，包括不限于（KV 量化、算子融合、模型编译等），另外也可能训推异构导致硬件计算精度等原因会使得推理引擎得出的序列轨迹里每个 token 的 logits 与训练引擎相同序列轨迹的 logits 存在差异，这种差异会使得原本是 on policy 的训练退化成 off policy 的 RL 训练。关于这个 gap 问题多篇论文和博客都有讨论（[verl 中 rollout 校正方法的数学公式](https://link.zhihu.com/?target=https%3A//github.com/szrlee/verl/blob/yingru/rollout_correction/docs/advance/rollout_corr_math.md)、[When Speed Kills Stability: Demystifying RL Collapse from the Training-Inference Mismatch](https://yingru.notion.site/When-Speed-Kills-Stability-Demystifying-RL-Collapse-from-the-Training-Inference-Mismatch-271211a558b7808d8b12d403fd15edda)、[Your Efficient RL Framework Secretly Brings You Off-Policy RL Training](https://fengyao.notion.site/off-policy-rl)）。解决的方法其实也比较传统，既然推理引擎和训练引擎的分布存在差异，那直接使用重要性采样来在推理数据分布中拟合训练引擎数据的分布。也有的优化在这个重要性采样上加上 clip，防止二者差异过大。也有的 trick 是提前通过数据分布计算出来这个比值，在真实训练时加上，这样不必重新将轨迹内容放入训练引擎 prefill 重算了。

如果是 off policy 的 RL 训练则本来就应该计算重要性采样，也就是 rollout 需要记录轨迹的 logits，在训练模型上进行 prefill 获得该轨迹在当前策略模型上的 logits 再去做重要性采样，这样做出的重要性采样既包含不同版本间策略模型训推分布的差异，也包含训推框架之间的差异。

基于上面的这个思想，推理引擎其实就可以使用量化推理，反正无论如何都要计算训推差异重要性采样，那使用 fp8 或者 4bit 量化更快推理岂不美哉，实际上我们知道 PPO 中的重要性采样是需要被裁剪的，如果重要性采样过大，也就是数据差异太大会容易造成训练的不稳定，而一旦该数据被 clip 掉则就不在有梯度回传（不清楚的看 PPO 的求导公式）。所以推理引擎不能一味的追求推理速度而造成输出分布的失真。fp8 或许还可以使用，4bit 量化推理目前还没有广泛使用，关键就在于 4bit 量化推理带来的分布差异会有些高，很容易被裁剪。所以没有任何精度损耗且推理提效的推测解码成了推理引擎的新宠，目前各 RL 训练框架都已经适配或正在适配推理引擎的推测解码。

上面只提到了 RL 训推的第一个 gap，从第一个 gap 可以知道 rollout 出的数据需要在训练引擎重新 prefill 来计算重要性采样，这样就引发了第二个 gap，即 rollout 出的序列对应的 token 分布与重新 prefill 进行 tokenizer 编码后对应的 token 分布不一致。举个例子，如果推理引擎 rollout 得到的序列为:我喜欢吃西红柿。输出的 token 分布为：[我，喜欢，吃，西红柿]，但是这个训练在训练引擎 prefill 编码时就很可能编码吃：[我喜欢，吃西，红柿]。token 分布都不一致了还怎么去计算重要性采样。所以可以看到所有的 RL 训练框架在 rollout 返回时会同步返回输出的 token ids，直接将 token ids 输入给训练引擎，避免二次编码的问题。

5、环境的适配以及奖励的管理，我在调研这几款 RL 框架时尤其注意其 agentic RL 训练的支持，对于外部环境的接入模式，以及奖励的计算方式，毕竟有的奖励是动作粒度从环境中得到的，也有的奖励是对于整个轨迹的。

在 verl 中的 agent 多轮训练代码逻辑在（[HTTPS://GitHub.com/volcengine/verl/blob/main/verl/experimental/agent_loop/tool_agent_loop.py#L120](https://link.zhihu.com/?target=https%3A//github.com/volcengine/verl/blob/main/verl/experimental/agent_loop/tool_agent_loop.py%23L120)）这里的设计是判断 agent 的状态来选择不同的函数句柄，比如 agent 多轮执行过程中可能需要人去输入新的内容，也有的是只与环境进行交互，代码逻辑如下图：

![](../img/5e94d01d4bcc1527.png)

这种交互方式实际上涵盖了一般的 agent 多轮的状态，比如执行完 self._handle_generating_state 后，也就是推理引擎输出了内容，会根据输出内容是否解析出 action 执行 function call，是否达到最大交互次数来更新 state 的状态进入下一个循环。而在 self._handle_processing_tools_state 中，也就是动作给环境执行的函数中是通过 self._call_tool（[HTTPS://GitHub.com/volcengine/verl/blob/main/verl/experimental/agent_loop/tool_agent_loop.py#L433](https://link.zhihu.com/?target=https%3A//github.com/volcengine/verl/blob/main/verl/experimental/agent_loop/tool_agent_loop.py%23L433)）来对这个动作输出 observation，也就是说 verl 当前版本其实还是以工具的视角来进行 agent 多轮训练，并且处理流程很多都写死了，只能在模型输出的结果里去与工具交互，而真实复杂的环境交互可能需要多次交互，且每个 rollout 中的环境未必一致，verl 当前的 agent loop 相对有些僵化。

而在 AReaL 和 slime 中设计就相对巧妙一些，在 slime 中可以通过--rollout-function-path 参数可以传递自定义的函数给 rollout（[HTTPS://GitHub.com/THUDM/slime/blob/main/slime/ray/rollout.py#L154](https://link.zhihu.com/?target=https%3A//github.com/THUDM/slime/blob/main/slime/ray/rollout.py%23L154)），self.generate_rollout 就是外部传入的自定义的 rollout 工作流。

![](../img/ce23f867541fbfd4.png)

6、异步训练的处理方案，这部分就直接拿 AReaL 来说吧 ，我个人感觉 AReaL 的异步方案是当前主流 RL 训练框架里比较成熟的。核心思想就是我们熟悉的不能再熟悉的生产者和消费者关系。推理引擎做 rollout 相当于生产者，训练引擎需要数据相当于消费者。

同步 RL 与异步 RL 的示意图直接截了 AReaL 论文中的图，其实没什么好说的，从图中就可以看到同步方案会存在很多 bubble，且推理时存在训练资源浪费，训练时存在推理资源浪费。异步 RL 会交替异步进行，每完成一轮就进行一次模型权重更新。

![](../img/6b99649330fe641e.png)

对于生产者和消费者的关系模式借用 verl 中图：

![](../img/002532158b4d81f6.png)

rollout 出的数据会放在一个消息队列中，这个管理队列相当于 replay buffer，当数据达到一定 batch size 后训练引擎会从这个消息队列中获取数据来进行训练，相反如果消息队列中数据不足则训练引擎等待数据生成。需要注意一个参数：`<font style="color:rgb(25, 27, 31);">staleness</font>`，这个参数控制着数据是否需要丢弃，考虑现实情况，有一个任务需要 rollout 非常久，当这个任务 rollout 完成时训练引擎已经完成了多次模型权重更新，那这个任务的轨迹是之前模型推理出的，如果使用这个轨迹进行训练哪怕有重要性采样也容易被裁剪，从而导致最后没有梯度，也就是说 staleness 控制着 rollout 数据不能偏离最新模型分布太久，一般设为 1-2，很早的数据就丢弃掉，因为对训练意义不大。staleness 是如何实现数据控制的，也很简单，每一个 rollout 轨迹都有一个版本号，如果版本号与当前最新模型的版本号差距大于 staleness，则从消息队列中丢弃。

7、只依靠异步训练并不能很好的解决长尾问题带来的资源浪费和效率低下，还需要一个技术方案：partial rollout，这个方案和异步 RL 训练基本上同时出现，也是 AReaL 论文中核心创新方案之一，目前也是基本上支持异步 RL 训练的框架都已经实现，示意图如下。

![](../img/3eb6418af998bdbb.png)

在上图中可以看到，当 rollout 产生 1 个 batch 数据（这里是 4）后训练引擎异步开始训练，当训练引擎完成训练时需要将新的模型权重传递给推理引擎，但这时推理引擎还在进行推理任务，partial rollout 的含义就是对正在 rollout 过程中的任务进行截断，保留已经 rollout 完成的那部分数据，暂停推理引擎的使用，开始从训练 rank 广播新的模型权重给推理 rank 进行模型参数更新，这个过程中训练引擎不受影响继续异步训练。当推理引擎完成参数更新后继续对之前截断的任务进行 rollout，也就是说这部分任务 rollout 轨迹前部分是旧策略模型生成的，后部分是新策略模型生成的。



最后是一些关于RL训练的思考

1、老生常谈的RL算法问题，当前的LLM的RL算法习惯分为两类，序列级奖励算法和token级奖励算法，前者有GRPO、DAPO、REINFORCE等算法，后者有Decoupled PPO、REINFORCE++等。这里不一一介绍，根本上都是PPO算法的变体。区别就是对整个轨迹每个token相同的奖励值还是不同的奖励值。LLM是以token为动作粒度进行优化的，如果将奖励放在序列维度肯定无法做到精细训练，而放到token粒度又很难，原因在于很难有一个客观合理的奖励方案去对序列里每个token做奖励（反向KL散度的模型蒸馏是一个不错的方案，但教师模型很难获取），token粒度太小了。实际上我们llm实际执行的动作粒度是多个token组成，具体是由业务环境决定的，所以如果想做到领域RL最优是否也需要在业务场景的动作粒度上进行奖励才好？这一点存疑，等待验证。

另外RL训练是否也需要分阶段训练比较好，比如一开始进行序列级RL训练，先不管中间过程是否摆烂，保证最后结果的正确性。再进行细粒度的RL训练，无论业务动作粒度还是token粒度去调优推理的中间过程？还是直接同时关注序列和每个token奖励更好？同样等待验证。

2、RL奖励和环境，就像karpathy说的，现在RL成功与否的关键在于环境和奖励，环境不说了，就是纯工程优化的问题，奖励的设置是行业研究的热门，主流方案还是llm as judge或者agent as judge，只不过用了很多提示词trick，比如在提示词中划分出严格的打分维度，让多个闭源模型组成评审团，不让llm或者agent打分而是排序等（又感觉回到了rlhf时代）。但根本上仍无法避免reward hacking的问题，为每个任务设置校验规则又无法scaling。只能靠时间去慢慢磨，慢慢的把数据收集好训练单独奖励模型或者一点点的做校验规则。



最后总结一下这几个RL框架，说实话verl和AReaL代码写的很工程化，但读起来是真费劲，封装太多，上手难度比较高。相比slime代码很简洁，流程明确，我一开始奔着朱子霖大佬去看到slime，奈何当时slime刚开始适配FSDP，megatron又不支持vl模型，我是vl模型多轮训练的场景，更倾向于异步RL训练，需要尽快实现一个demo，只是粗读了slime代码感觉异步训练这块写的还不是很成熟才跳到verl，但verl的rollout流程太僵化，不适用于我的环境，因为在环境工具调用前我需要从数据中获取一些状态内容发送给环境来让环境初始化，侵入式修改verl又带来额外工作量，因此又转向AReaL。AReaL代码是真的难读，一个函数高达5-6次的调用，但不得不佩服代码质量是真的高。

想简单入门的推荐看RL2（[<mark>https://github.com/ChenmienTan/RL2</mark>](https://link.zhihu.com/?target=https%3A//github.com/ChenmienTan/RL2)），代码逻辑简单，很容易理清基本逻辑，值得阅读。



## 参考
+ [Reasoning LLM（四）：Agentic RL](https://zhuanlan.zhihu.com/p/1913905349284591240)
+ [hello-agents/docs/chapter11/第十一章 Agentic-RL.md](https://github.com/datawhalechina/hello-agents/blob/main/docs/chapter11/%E7%AC%AC%E5%8D%81%E4%B8%80%E7%AB%A0%20Agentic-RL.md)
+ **025.9 牛津大学重磅综述《**[**The Landscape of Agentic Reinforcement Learning for LLMs: A Survey**](https://link.zhihu.com/?target=https%3A//arxiv.org/abs/2509.02547)**》**
