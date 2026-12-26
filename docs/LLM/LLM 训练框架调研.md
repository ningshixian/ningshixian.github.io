# LLM 训练框架调研

> 参考资料
>
> + [RL Infra架构演进](https://zhuanlan.zhihu.com/p/1951435056154386911) 当前，RL发展正经历一场关键范式转移：从单轮、静态任务（如独立的数学题求解等），全面转向多轮、交互式智能体训练。
> + [Anyscale blog 对现有主流RL库进行简单整理](https://www.anyscale.com/blog/open-source-rl-libraries-for-llms)
>



在大模型的发展进程中，强化学习（RL）已从一项辅助技术，跃升为驱动模型能力跃迁的核心动力。当前，<mark>RL发展正经历一场关键范式转移：从单轮、静态任务（如独立的数学题求解等），全面转向多轮、交互式智能体训练</mark>。这一新范式的目标，是让大模型真正成为能在复杂、动态环境中，通过多步观察、思考、行动与反馈来完成任务的Agent。这不仅是技术上的巨大挑战，更是通往AGI的关键一步。

## **现代RL基础设施的架构范式**
现代RL基础设施的核心通常围绕以下两个基本组件展开。

+ Generator：负责让LLM与环境交互，生成Trajectory并计算奖励。这是计算开销特别大的部分，其设计灵活性（如是否支持自定义采样、分支搜索）和环境抽象能力至关重要。
+ Trainer：负责根据生成阶段收集的轨迹数据，使用优化算法（主要是PPO和GRPO等）更新模型参数。其性能取决于所采用的分布式训练后端（如FSDP, DeepSpeed, Megatron）。

![](./img/89d78fba11a6e8ff.png)

上述的生成器-训练器架构，配合以Ray为代表的分布式协调层，构成了大模型强化学习系统的“黄金标准”。RL 训练计算成本极高，涉及上述大规模并行推理和参数更新。一个优秀的 RL 库必须能高效、稳定、可扩展地协调这两个阶段。



随着模型在推理阶段生成的文本长度显著增加，且不同样本间的长度差异极为悬殊。在这种新的计算模式下，on-policy的算法优势已无法弥补系统资源的巨大浪费——所有并行环境必须等待最长推理任务完成才能进入下一轮迭代，这种同步约束造成了严重的吞吐量瓶颈和大量计算资源闲置。

![](./img/1614a2b457969e8a.png)

正是因为这个挑战，业界逐渐开始转向<u>异步RL框架</u>设计。其核心思想是将Generation与Training完全解耦，构建生产者-消费者的流水线架构。以AsyncFlow和AReaL为例：

+ **推理引擎（Rollout Workers）**：持续异步生成新的数据，彼此间无需同步等待。
+ **训练引擎（Trainer Workers）**：训练节点异步地从共享缓冲区获取数据进行模型更新。

这种**流式RL**设计有效避免了慢速推理任务对整体流程的阻塞，确保所有计算设备维持高利用率，从而实现训练吞吐量的显著提升。



本文梳理了支撑大规模[RL for LRM（Large Reasoning Models）](https://arxiv.org/abs/2509.08827)训练的软件栈和工程框架，并将RL基础设施分为两大类：Primary Development和 Secondary Development



## **Primary Development**
这些是构建RL训练管线的“基石”框架。它们通常不直接提供完整的端到端解决方案，而是提供核心的算法实现和与底层训练/推理引擎的集成，供研究者和工程师在此基础上进行定制化开发。

### **TRL**
> github: [https://github.com/huggingface/trl](https://github.com/huggingface/trl)
>
> 官方文档: [https://huggingface.co/docs/trl/index](https://huggingface.co/docs/trl/index)
>

**定位**：Hugging Face生态在后训练阶段的官方实施标准，是生态系统的基石与标准化。它通过与transformers、accelerate和peft库的无缝集成，极大地降低了开发者进入RLHF领域的门槛。

**核心架构：**基于Trainer的模块化设计。TRL的设计哲学是将强化学习过程封装为标准的Trainer类，继承自Transformers库的训练逻辑。这种设计使得熟悉SFT的用户可以几乎零成本地迁移到RLHF。

**核心能力**：

+ **算法支持**：覆盖 SFT, PPO, DPO, GRPO, KTO, RLOO, REINFORCE++ 等`<font style="color:rgb(25, 27, 31);">Trainers</font>`。
+ **集成**：紧密集成 transformers 库，支持与 vLLM 的集成以加速Rollout。
+ **训练后端**：依赖accelerate 库，支持 DDP, DeepSpeed ZeRO, FSDP。
+ **<mark>OpenEnv与Agent支持</mark>**：集成OpenEnv实现模型与外部环境交互，顺应Agentic AI发展，从对齐工具演进为通用决策智能训练框架，**支持工具调用与多步推理的强化学习。**

**局限性与适用场景**

+ **性能瓶颈**：大规模分布式训练效率不足。TRL默认用原生 `<font style="color:rgb(0, 0, 0);">generate()</font>` 进行采样，该方法未做系统级优化。在单体架构下，Actor与 Critic模型在同进程中通过accelerate进行调度，会带来显存的频繁换入换出和通信开销
+ 对于超大规模、异步、多智能体等复杂场景支持有限，并且生成与训练耦合紧；
+ **适用场景**：算法研究员、教育工作者以及算力受限（使用单机多卡或单卡）开发者的最佳选择，适合验证新 Reward函数、探索新Loss、小于30B模型上快速实验。



### **OpenRLHF**
> [http://github.com/OpenRLHF/OpenRLHF](http://github.com/OpenRLHF/OpenRLHF)
>

**定位**：[初七123334](https://www.zhihu.com/people/chu-qi-6-41)作为发起者，作为基于Ray与vLLM的分布式扩展架构，OpenRLHF是针对大规模生产环境设计的对齐框架，其核心设计出发点在于，RLHF的训练效率瓶颈在于生成阶段，且不同模型（Actor, Critic）对计算资源的需求截然不同。因此，OpenRLHF开启了大融合的的架构重构之路，核心为基于Ray的完全解耦。

**核心架构：Ray+vLLM+DeepSpeed**

+ **调度解耦**：支持用户灵活定义资源拓扑，可按任务将不同模型部署在独立GPU组
+ **推理加速**：首个集成vLLM到RLHF训练循环的框架，借助PagedAttention和张量并行，实现高吞吐Rollout。
+ **算法稳定性优化**：集成优势归一化、梯度裁剪、分布式Adam Offload等验证有效的优化策略，解决 PPO 训练不稳定问题，保障千卡规模下的训练收敛性。

![](./img/4589b6ab68d1cb49.png)

**核心能力**：

+ **Token-Level流水线：** OpenRLHF采用「**Token-in-Token-out**」的设计范式。将单轮对话、多轮Agent交互均视为Token流处理，使其能够无缝支持复杂的Agent训练场景，确保训练时的文本分布与推理时完全一致，避免分布偏移问题。
+ **算法支持：** 除了PPO，OpenRLHF还支持REINFORCE++、DAPO、RLOO等前沿算法，且支持条件PPO和拒绝采样，微调高推理能力模型时优势显著。

对于70B+参数的超大模型，OpenRLHF是目前开源界少数能提供开箱即用全量微调方案的框架。代码结构清晰，是许多二次开发框架的基础。



### [**veRL**](https://zhida.zhihu.com/search?content_id=263149702&content_type=Article&match_order=1&q=veRL&zhida_source=entity)
> gitHub: [https://github.com/volcengine/verl](https://github.com/volcengine/verl) 18.5k⭐
>
> 官方文档: [https://verl.readthedocs.io/en/latest/](https://verl.readthedocs.io/en/latest/)
>

**定位**：verl 是字节跳动（火山引擎）开源的 RLHF 框架，主要面向万亿参数模型与超大规模集群的工业级需求。功能最全面、算法支持最广泛的框架之一，火山引擎机器学习平台（[veMLP](https://www.volcengine.com/docs/6459/1463942)）深度集成 veRL 框架，方便快速进行 RL 训练

**核心架构：**不同于OpenRLHF依赖Ray进行物理显存隔离，verl引入了**3D-HybridEngine**，该技术可在同组GPU上高效切换训练与生成状态，基于Megatron-LM并行切分策略实现Actor模型权重的显存原地复用或高效重分片，消除海量权重的网络传输开销、避免显存冗余占用。

**核心能力**：

+ **算法支持**：PPO, GRPO, GSPO, ReMax, REINFORCE++, RLOO, PRIME, DAPO, DrGRPO 等。
+ **推理集成**：支持 vLLM 和 SGLang 等作为推理后端。其中，SGLang在结构化输出、长Context推理上性能优于vLLM，对推理类模型训练至关重要。
+ **训练后端**：深度支持**Megatron-LM**，对于100B+参数模型或MoE模型（如DeepSeek-V3 671B），单纯的DeepSpeed ZeRO策略往往由于通信瓶颈而难以扩展。verl集成了Megatron的张量并行（TP）、流水线并行（PP）和专家并行（EP），使其能够训练其它框架无法支持的超大模型。
+ **奖励**：支持模型奖励和函数/规则奖励（如数学/代码）。

追求“全能”，几乎涵盖了当前所有主流RL算法和应用场景。官方仓库提供 DeepSeek-R1-Zero/DeepSeek-R1 的完整复现方案，是当前复现和研究推理大模型的首选框架。相比 TRL/OpenRLHF等，配置更复杂些。

---

### **AReaL (Asynchronous Reinforcement Learning)**
> [https://github.com/inclusionAI/AReaL](https://github.com/inclusionAI/AReaL)
>

**定位**：蚂蚁开源，专为大规模、高吞吐的推理模型RL训练而设计，<u>首个开源的</u><u><mark>完全异步</mark></u><u>训练架构</u>。

![](./img/a3cfea8a8a782659.png)

**核心能力**：

+ **集成**：使用 SGLang等 进行Rollout，并使用Ray进行集群管理。
+ **训练后端**：主要使用 PyTorch FSDP，也支持 Megatron。
+ **特点**：为追求极致训练效率和可扩展性而生。其“轻量版” `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">AReaL-lite</font>` 提供了更易用的API。

由于异步本身只是一个特性，而并非足够推翻verl和openRLHF所做的探索。因此选型优势就小了很多，另外 Areal 的PR不规范的比较多，观感也较差，在小规模的场景下往往效果不佳。并且目前来看，大厂对于这框架的关注度并不是非常的多。

### [**NeMo-RL**](https://zhida.zhihu.com/search?content_id=263149702&content_type=Article&match_order=1&q=NeMo-RL&zhida_source=entity)** (NVIDIA NeMo)**
> [https://github.com/NVIDIA-NeMo/RL](https://github.com/NVIDIA-NeMo/RL)
>

**定位**：NVIDIA官方推出的、面向生产的RL框架，集成在其庞大的NeMo生态系统中。

**核心架构**：强调可扩展性和生产级编排，支持异步 Rollout，非Colocate放置等。

![](./img/f6b8896d54d60239.png)

**核心能力**：

+ **算法支持**：SFT, DPO/RPO/IPO/REINFORCE, PPO, GRPO 等。
+ **训练后端**：支持 Megatron-Core和DTensor (FSDP2)
+ **集成**：支持使用 TensorRT-LLM 和 vLLM 进行rollout。
+ **特点**：与NVIDIA硬件（GPU）和软件栈（CUDA, TensorRT）深度集成，提供了从RM训练到PPO的端到端Pipeline。设计优雅，接口定义清晰，性能和扩展性兼顾。

### **ROLL (Reinforcement Learning** **Optimization for Large-Scale Learning)**
> [https://github.com/alibaba/ROLL](https://github.com/alibaba/ROLL)
>

**定位**：阿里开源的，一个专注于大规模LLM RL的框架，同样强调异步和Agentic能力。

**核心架构**: 采用基于 Ray 的多角色分布式设计，将策略生成、价值评估、奖励计算等任务解耦到独立的 Worker 角色中，实现灵活的资源调度、异步训练和复杂任务编排。

![](./img/4bb994edeb531104.png)

+ **核心能力**：
    - **算法支持**: 集成了 GRPO, PPO, REINFORCE++, TOPR, RAFT++, GSPO 等多种先进 RL 算法。
    - **集成**: 深度集成 SGLang 和 vLLM 作为高性能推理后端，加速策略生成（Rollout）。
    - **训练后端**: 主要基于 DeepSpeed (ZeRO) 和 Megatron-LM (5D 并行)，未来将支持 FSDP2。
    - **奖励**: 通过模块化的“奖励工作者”（RewardWorker）处理奖励计算，支持验证器、沙盒、LLM-as-judge 等多种奖励源，构建灵活的奖励路由机制。
    - **特点**：面向多样化用户，高度可配置，接口丰富。

### **slime (SGLang-native post-training framework for RL scaling)**
> [https://github.com/THUDM/slime](https://github.com/THUDM/slime)
>

**定位**：清华，智谱开源的一个轻量级的LLM post‑training 框架，提供两大核心能力：

1. **高性能训练**：通过连接 Megatron 与 SGLang，支持各种模式的高效训练；
2. **灵活的数据生成**：通过自定义数据生成接口以及 server based engine，实现任意的数据训练数据生成流程。

**核心架构**：Ray 进行资源管理和分布式任务调度，Rollout和训练解耦。

**核心能力**：

+ **训练后端**：默认使用 Megatron-LM，也支持FSDP和xtuner。
+ 支持异步训练和Agentic工作流。追求极简主义与高性能。

### SkyRL (UC Berkeley)
> [https://github.com/NovaSky-AI/SkyRL](https://github.com/NovaSky-AI/SkyRL)
>

定位：追求设计灵活性和未来兼容性的新锐选择。支持同步/异步、Colocate/解耦、外部/内置推理，接口灵活，但生态未成熟，社区支持弱于 Verl/OpenRLH等

![](./img/e58e254f78b5c2c3.png)



## **Secondary Development**
这些框架通常是基于上述主干框架（尤其是 veRL）构建的，针对特定的下游应用场景（如多模态、多智能体、GUI自动化）进行了深度定制和功能扩展。

### Agentic RL 训推框架
关于Agentic RL训推框架的一点看法和思考（这篇文章写的非常棒！）

Agentic RL的核心挑战是模型需要与外部环境（如搜索引擎、Python解释器等）进行多轮、异步的交互。这要求框架支持动态工作流和状态管理。

![](./img/95d88044102f895e.png)



#### RAGEN
> gitHub: [https://github.com/ragen-ai/ragen](https://github.com/ragen-ai/ragen) 2.5k⭐
>
> 官网地址：[https://ragen-doc.readthedocs.io/en/latest/](https://ragen-doc.readthedocs.io/en/latest/)
>

RAGEN是基于verl构建的垂直框架，专门解决Agent在多步环境中的强化学习问题。

+ **StarPO 算法：** 针对多轮对话中常见的**回声陷阱**（即模型重复之前的错误）和梯度爆炸问题，RAGEN引入了StarPO算法，优化的是整个交互轨迹而非单个Token，使模型能够学会规划和工具使用。
+ **应用场景：** 训练模型玩Sokoban游戏、解决复杂的逻辑谜题或执行多步API调用。

![](./img/afc5b319d3328f30.png)



#### OpenManus-RL（25.3）
> [OpenManus-RL](https://github.com/OpenManus/OpenManus-RL)
>

基于OpenManus 增加 agent RL 训练能力

专注于使用强化学习方法（如GRPO）来优化大语言模型Agent的性能。



#### RL-Factory（25.6）
> [https://github.com/Simple-Efficient/RL-Factory](https://github.com/Simple-Efficient/RL-Factory)
>

基于 veRL 的 agent RL，将环境与 RL 后训练解耦

基于 veRL 的 <mark>agent</mark> RL 后训练，将环境与 RL 后训练解耦。专注于LLM tool use（尤其是multi-turn tool use），其包含两个核心的特征，工具调用能力训练以及多样的reward计算方式。



#### Agent-R1（25.5）
> [Agent-R1: Training Powerful LLM Agents with End-to-End Reinforcement Learning ](https://github.com/0russwest0/Agent-R1)
>

![](./img/21381e7756aa2500.png)



#### Agent Lightning（25.8）✔
> [可以训练「任何」AI 智能体的强化学习框架 - 知乎 - tomsheep](https://mp.weixin.qq.com/s/5LdoxiBTrCljG6CxkcbH3Q)
>
> [Agent Lightning: Train ANY AI Agents with Reinforcement Learning](https://arxiv.org/abs/2508.03680)
>

`**<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">agent-lightning</font>**`：实现了训练与推理的解耦，更容易支持多智能体训练，兼容所有 agent 框架

:::warning
**1️⃣ 为什么需要 Agent Lightning？（解决的核心痛点）**

1. <u>现有 </u><u>AI</u><u>智能体</u><u>的局限</u>：LLM 智能体（如 LangChain、AutoGen 开发的）虽能处理搜索、代码生成，但在多轮流程、私有数据、陌生工具场景易出错，缺乏 “自动优化” 能力；
2. <u>传统 RL 方法的不足</u>：多数 LLM 强化学习只适配 “单轮任务”（如偏好对齐），无法应对智能体的复杂性（多 LLM 调用、外部工具交互）和多样性（不同应用需定制）；
3. 当前 RL 训练智能体普遍采用一种被称为 （Sequence Concatenation with Masking）的方法，存在紧密耦合问题、上下文长度爆炸问题、复杂的掩码逻辑不仅容易出错&难以调试问题。
4. <u>开发效率痛点</u>：想给现有智能体加 RL 训练，往往要重写代码、适配框架，成本高、难落地。



**2️⃣ Agent Lightning 的核心突破：“解耦”+“通用”**

1. **完全解耦：智能体执行 ≠ RL 训练**
    1. 不用改现有智能体代码！无论是用 LangChain、OpenAI Agents SDK 开发的，还是从零写的，都能直接接入；
    2. 原理：把智能体执行抽象成 “马尔可夫决策过程（MDP）”，定义统一数据接口（状态 / 调用 / 奖励），只提取 LLM 优化需要的核心数据（输入、输出、奖励），不依赖智能体内部逻辑。
2. **通用适配：支持 “任意” AI智能体**
    1. 多智能体场景：比如文本到 SQL 任务里的 “SQL 生成 + 检查 + 重写” 多角色，能选择性优化特定智能体；
    2. 工具交互场景：无论是 SQL 执行器、Wikipedia 检索器，还是计算器，都能通过 “自动中间奖励（AIR）” 把工具反馈转为训练信号，缓解奖励稀疏问题。
3. **分层 RL 算法：LightningRL**
    1. 解决 “多轮任务适配”：把多轮智能体交互拆成 “单轮 LLM 调用” 的转移数据，先分配总奖励到每轮调用，再用现有单轮 RL 算法（如 PPO、GRPO）优化，不用改算法代码；
    2. 优势：避免 “序列拼接 + 掩码” 的麻烦（不破坏 LLM 位置编码，不超输入长度限制）。



**3️⃣ 实验结果：真的好用吗？**

在多类真实任务（如文本到 SQL、工具链任务、复杂对话）中，训练奖励、测试表现都明显提升。



4️⃣ **为什么值得关注？（核心价值）**

+ **零代码改动**：几乎不需要修改现有代码就能优化 Agent
+ **框架无关**：支持任何 Agent 框架（LangChain, AutoGen, CrewAI 等）
+ **选择性优化**：可在多 Agent 系统中选择性地优化特定 Agent
+ **多算法支持**：支持强化学习、自动提示优化等多种算法（PPO,GRPO 等）



**论文地址：**[**https://arxiv.org/abs/2508.03680**](https://arxiv.org/abs/2508.03680)

**Github：**[**https://github.com/microsoft/agent-lightning/tree/main?tab=readme-ov-file**](https://github.com/microsoft/agent-lightning/tree/main?tab=readme-ov-file)

:::

![](./img/5f3de26b48eb07e1.png)

Agent Lightning方法论

1. **抽象数据接口**

将不同 agent framework 执行产生的轨迹形式化为标准 MDP，统一分解为 **(component, input, output, reward) **的序列格式。**Agent Lightning 设计了一个统一的数据接口，把 Agent 的运行过程抽象成状态的变化与连续的组件调用，从而很好地解决了以往 RL 训练中最难的“数据收集”问题。**

+ 通用：不论你的 AI Agent 是什么结构、用什么框架写的，都可以无缝接入。
+ 解耦：让开发者专注在 Agent 的业务逻辑上，不必为适配 RL 训练而大改代码（论文甚至说是“几乎零改动”）。
+ 简化：把原本复杂的执行流程（DAG 形式）转化为 RL 更易处理的线性轨迹序列，显著降低了在 Agent 场景中落地强化学习的门槛。

[https://picx.zhimg.com/v2-08c4d8cbed3ad67365c6d5261b611051_1440w.jpg](https://picx.zhimg.com/v2-08c4d8cbed3ad67365c6d5261b611051_1440w.jpg)



2. **基于马尔科夫决策过程的 Agent 执行抽象**

用一套严谨的数学语言描述AI Agent的执行过程，进而使用更通用的RL算法来实现。

马尔可夫决策过程（MDP）是用来描述**<u>序列决策问题</u>**的数学框架。简单来说，MDP 提供了一个数学模型，用于描述一个 Agent 如何在环境中行动，以实现特定目标的动态过程。

**它由以下五个核心要素构成，通常用一个元组**$$\langle S, A, P, R, \gamma \rangle$$**来表示**：

+ **状态（S） **
    - **定义**：状态指的是智能体（Agent）在特定时间步所处的完整情境描述，它包含了决策过程中所需的全部关键信息，用以刻画环境的当前局面。
    - **例子**：在棋类博弈任务中，状态可视为当前棋盘上所有棋子的布局配置；在自动驾驶场景中，状态可能由车辆的即时速度与位置、附近交通参与者的空间分布、障碍物检测结果等信息构成。
+ **动作（A） **
    - **定义**：动作是智能体从某一状态出发所能选择的有效操作集合。
    - **例子**：在棋类游戏中，将某枚棋子移动至指定位置即为一种动作；在自动驾驶任务中，加速、制动、向左转向或右转均可视为动作。
    - **策略（Policy）**：策略定义了在给定状态下选择动作的映射关系或决策规则，可分为：
        * **确定性策略**：同一状态总是产生相同动作；
        * **随机性策略**：在同一状态中，根据概率分布选择不同动作。

    强化学习的目标是在与环境交互的过程中近似或找到最优策略，使长期累积回报最大化。

+ **转移概率（P）**
    - **定义**：状态转移概率刻画了智能体在状态S下执行动作A后，环境转移至另一状态S′的概率分布，通常表示为：$$P(S'\;|\; S, A)$$
    - **例子**：在确定性环境（如多数棋盘游戏）中，执行某一动作会导致状态以 100% 的概率转向唯一确定的新状态；在具有随机性干扰的环境（如掷骰子决定步数的棋盘游戏）中，同一动作可能导致多个不同的后续状态，每个状态对应一个转移概率值。
    - **P(S' | S, A)**：表示从状态 S 采取动作 A 后，转移到状态 S'的概率。
+ **奖励（R） **
    - **定义**：奖励函数衡量在状态S下执行动作A并到达新状态S′后，环境给予智能体的数值反馈信号。奖励值可为正（鼓励）、负（惩罚）或零。
    - **例子**：在棋盘游戏中，吃掉对方棋子可能获得正奖励，被吃掉棋子可能获得负奖励，赢得整局游戏可能得到高额正奖励；在自动驾驶中，安全行驶可获得小幅正奖励，而发生碰撞将产生显著的负奖励信号。
    - **R(S, A, S')**：表示从状态 S 采取动作 A 转移到状态 S' 后获得的奖励。
+ **折扣因子（Discount Factor）**
    - **定义**：折扣因子是一个介于 0 和 1 之间的数值$$(0 \leq \gamma \leq 1)$$。它用于衡量未来奖励的重要性。 
    - **作用**：未来的奖励会根据折扣因子进行 “打折”，离现在越远的奖励，其价值越低。这一机制反映了对未来收益的不确定性估计，以及对即时收益的偏好。
    - **例子**：如果$$\gamma = 0$$，智能体只关注即时奖励，不考虑未来收益；如果$$\gamma = 1$$，未来奖励与当前奖励等权（在无界环境中可能导致累积奖励无限增长的问题）。在实际应用中，$$\gamma$$通常接近 1（比如 0.9 或 0.99），以平衡长期收益与计算稳定性。 
    - **累计奖励**：Agent 的目标是最大化未来的累积折扣奖励，即：$$G_t = R_{t+1} + \gamma R_{t+2} + \gamma^2 R_{t+3} + \dots = \sum_{k=0}^\infty \gamma^k R_{t+k+1}$$



3. **How It Works? → 分层算法 LightningRL**

:::info
**该方法针对大语言模型中高层序列输出与低层 token 生成之间的粒度差异，将多轮交互的整体优化目标重构为若干可独立求解的单轮子问题，从而降低策略优化的复杂度并提升收敛稳定性。**

:::

+ **步骤一：信用分配：**在智能体任务中，奖励往往是稀疏的（Sparse Reward），即只有在任务全部完成后才有一个最终奖励。那么，这个最终的奖励，应该如何分配给过程中的每一步「动作」（LLM 调用）呢？是第一步的功劳大，还是最后一步？这就是经典的**信用分配（Credit Assignment）** 问题。
    1. **高层信用分配**：它首先将整个任务的最终奖励 XX 分配给轨迹中的**每一次**LLM 调用。在最简单的实现中，它直接让每一次调用的奖励都等于 XX 。
    2. **低层策略更新**：一旦每一步都有了奖励，每一次 LLM 调用 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">(input， output， reward)</font>` 就变成了一个独立的「单次调用」RL 问题。这时，就可以直接套用任何现成的、成熟的单次调用 RL 算法（如 PPO、DPO，或论文中使用的 GRPO）来更新模型参数了。
+ **步骤二：分解与应用** 。将多阶段决策过程重构为若干相互独立的单阶段子任务，每个子任务由 (input,output,reward)三元组表示。这样便能直接采用现有的单轮强化学习方法（如 PPO、GRPO、REINFORCE++）在 token 级别计算损失并更新模型参数，从而避免对原始算法结构进行大幅修改。

> 过去的方法(图b)：以前的做法是把多次调用拼接成一个超长的序列，然后用一个复杂的 “掩码（masking）” 告诉模型哪些部分需要学习，哪些部分需要忽略。这种方法不仅实现复杂、容易出错，而且会产生非常长的序列，训练效率低下。
>
> **LightningRL(图c)：LightningRL 的做法则优雅得多。它不拼接，而是分解。它通过 “信用分配” 模块将奖励赋予每个独立的调用（transition），然后将这些调用作为独立的样本进行训练。**
>

![LightningRL](./img/e40b6e7a741503dc.png)



[系统架构设计](https://weibo.com/1871474290/Q0Aikb9nO#repost)

**训练和推理解耦**：将计算密集型 LLM 生成（由 RL 框架管理，并暴露 OpenAI-like API）与轻量级、多样化且灵活的应用逻辑和工具（在传统编程语言中编写，由 Agent 独立管理和执行）完全解耦。

![](./img/4ffb06f2930f0931.png)



+ **两组件架构**：**Agent Lightning 包含 Agent Lightning Server 和 Agent Lightning Client 。**
    - Server 端：运行在 GPU 服务器上，负责模型训练、任务调度。
        * 运行强化学习算法（如 GRPO），优化和更新模型，处理数据；
        * 模块：Trainer（VERL+Ray）负责并行分发任务，多GPU/多进程流水线式调度，配合FSDP参数与优化器offload，计算并记录关键性能指标与日志，便于训练监控与调优。
    - Client 端：在用户环境中运行，负责执行 Agent、收集数据。
        * 运行开发者编写的 Agent 代码（比如用 LangChain 或 AutoGen 写的代码），调用工具，并与 Server 通信。
        * 模块：Rollout用vLLM引擎，通过OpenAI兼容API异步/批量生成SQL，吞吐大幅提升。

![](./img/b706cdad1fd47819.png)

Agent训练流程图

![](./img/bfa915d01cb3672f.png)



实验效果

**结果：在所有任务中，奖励曲线都呈现出持续、稳定的上升趋势。 **这说明 Agent Lightning 确实能够让不同背景、不同构造的 AI 智能体在实践中不断学习，提升性能。



局限与挑战：

+ **信用分配：奖励机制过于简化** LightningRL 将最终奖励平均分配到每一步，可能导致长序列任务中奖励分配不准确，影响学习效率和收敛性。
+ **状态表征：复杂智能体难建模** 对复杂智能体，自动且完整捕获所有关键语义变量极具挑战，不完整的状态表征会破坏马尔可夫假设。
+ **样本效率：在线策略依赖高** 主要依赖 On-Policy RL，需大量实时交互数据，样本效率低，数据收集成本高，亟需高效集成 Off-Policy 算法。
+ **多智能体支持：实验验证不足** 虽提出多智能体 RL 方案，但未充分实验验证，真实多智能体场景下的合作、竞争、通信等复杂性远高于当前框架。
+ **系统成本：部署与维护复杂** 虽降低开发门槛，但分布式训练、任务调度、API 服务等系统部署和维护仍有工程和资源成本，对小团队有挑战。



#### ART（25.7）✔
:::info
ART (ART Trainer: A New RL Trainer for Agents) 是一个由[OpenPipe社区](https://openpipe.ai/)驱动的框架，旨在简化 多轮智能体工作流程的构建和训练。

Github：[https://github.com/OpenPipe/ART](https://github.com/OpenPipe/ART)

:::



> [https://openpipe.ai/blog/art-trainer-a-new-rl-trainer-for-agents](https://openpipe.ai/blog/art-trainer-a-new-rl-trainer-for-agents)
>

已经有很多优秀的项目专注于使用 RL 训练 (LLM)，例如[GRPOTrainer](https://huggingface.co/docs/trl/main/en/grpo_trainer)和[verl](https://github.com/volcengine/verl)。我们在 OpenPipe 面向客户的项目中广泛使用了这些框架，并且我们自己也基于 torchtune 定制了[内部框架](https://openpipe.ai/blog/using-grpo-to-beat-o1-o3-mini-and-r1-on-temporal-clue)。那么，为什么要构建一个新的框架呢？我们 发现 现有框架在实际使用中的三个主要局限性，而 ART 正在解决所有这些局限性。

**局限性 1：多轮互动**。现有的训练器侧重于单轮互动，即为 LLM 提供一些背景信息，生成输出，然后对该输出进行评分。这对于某些模式来说已经足够（例如，学习通过数学问题进行推理），但对于本质上是多轮互动的代理流程来说则不够。

**限制 2：GPU 效率。**即使对现有训练器进行调整以处理多轮部署，我们发现在训练代理的部署阶段，GPU 利用率仍然非常低。这是因为代理在每次模型响应后通常需要执行实际操作，例如浏览网页、提交表单等。在等待这些操作执行期间，专用于推理的 GPU 可能会处于闲置状态。

**限制 3：与现有代码库的集成**。实际应用中的代理通常嵌入在复杂的代码库中，其中包含大量自定义工具定义和框架，例如[CrewAI](https://www.crewai.com/)、[Mastra](https://github.com/mastra-ai/mastra)或 OpenAI [Agents SDK](https://github.com/openai/openai-agents-python)。现有的强化学习训练流程无法满足现有代码库的需求，需要进行大量重构和底层操作才能训练代理。



为了解决上述限制，ART 架构由两项关键创新组成：

1. **分离后端和前端**。我们将 GRPO 训练循环分为两部分。“前端”主要由用户定义的代码组成，用于定义代理部署和计算奖励；“后端”负责 LLM 推理和训练。重要的是，**它们可以部署在不同的机器上**。这意味着前端可以运行在您的本地环境中，并包含所需的所有工具，而后端可以在云端 GPU 上运行。
2. **与 OpenAI 兼容的推理端点**。为了最大限度地提高生态系统兼容性，我们提供了一个符合行业标准的 OpenAI 兼容聊天完成端点，可用于在训练期间执行部署。这使得您能够使用现有的推理逻辑，以最少的更改来训练模型。<u>您可以使用依赖于 OpenAI SDK 或类似</u>[<u>litellm</u>](https://github.com/BerriAI/litellm)<u>的开箱即用包装器的代码。</u>

在底层，我们使用[vLLM](https://github.com/vllm-project/vllm)进行推理，并使用[TRL](https://github.com/huggingface/trl) + [Unsloth](https://github.com/unslothai/unsloth)进行训练。在 Unsloth 优化的基础上，我们通过**在训练期间将 vLLM 的键值缓存卸载到 CPU 内存中，**进一步优化了内存使用情况。这使得我们在训练上下文长度为 8K 的 7B 模型时最多可节省 4GB 的 VRAM，从而能够在 Google Colab 的免费套餐上顺利训练 7B 模型！



已有的一些成果

+ **HN title generation  
**根据文章文本生成最有可能获得点赞的 HN 标题。 ( [code](https://github.com/OpenPipe/ART/blob/main/examples/hn_title_generator/train.py))
+ **2048  
**我们训练了 Qwen 7B 来玩流行的单人游戏"2048"。这是一个多轮回滚的绝佳例子！ ( [runnable notebook](https://colab.research.google.com/github/openpipe/art/blob/notebooks/examples/2048/2048.ipynb))
+ **Tic-tac-toe  
**我们训练了一个 7B 模型，在井字棋玩的能力上超越了 gpt-4o。 ( [code](https://github.com/OpenPipe/ART/blob/main/examples/tic_tac_toe/tic-tac-toe.ipynb))
+ **Clue  
**我们训练了一个 14B 模型，在名为“temporal clue”的 Clue 变体中超越了大多数前沿模型。我们将训练这个模型的代码移植到了 ART 中 ( [code](https://github.com/OpenPipe/ART/blob/main/examples/temporal-clue.ipynb))



**<mark>ART 内部是如何运作的？</mark>**

简单来说，你的代码负责在目标环境中运行代理，并对其产生的轨迹(trajectory)进行评分(即判断代理表现好坏)。ART会将这些轨迹与评分作为训练信号，不下断优化代理性能。

![](./img/9bcbcadb92e98263.png)

#### Verifiers
用于构建自定义多轮交互协议的强化学习环境框架，专为 LLM 的评估、训练和数据生成而设计。[https://github.com/PrimeIntellect-ai/verifiers](https://github.com/PrimeIntellect-ai/verifiers)

定位：TRL 的升级版，基于 HF Trainer + 增加多轮环境交互，支持vLLM等。轻量灵活，适合快速原型 Agentic 实验。代码结构清晰，易修改



### **Multimodal RL (多模态强化学习)**
+ **背景**：将RL应用于视觉-语言模型（VLM）。主要挑战在于数据处理（图像/视频编码）和损失函数设计（如何对齐文本和视觉信号）。
+ **框架**：
    - **VLM-R1** 和 **EasyR1**：基于 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">veRL</font>` 开发，用于训练视觉-语言推理模型。  
[https://github.com/om-ai-lab/VLM-R1](https://github.com/om-ai-lab/VLM-R1)
    - `**<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">DanceGRPO</font>**`：专门用于扩散模型（如文生图）的RL训练。  
[https://github.com/XueZeyue/DanceGRPO](https://github.com/XueZeyue/DanceGRPO)
+ **关键技术**：多模态数据加载器、跨模态奖励设计（如CLIP分数）、针对扩散模型的特殊采样策略（ODE/SDE转换）。



### **Multi-Agent RL (多智能体强化学习)**
+ **背景**：训练多个LLM智能体进行协作或竞争。挑战在于Credit Assignment和通信协调。
+ **框架**：
    - `**<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">MARTI</font>**`：论文作者团队（清华C3I）提出的首个高性能、开源的LLM多智能体强化训练与推理框架。通过统一框架整合多智能体推理与强化学习，结合高性能引擎与灵活架构，为复杂协作任务提供高效、可扩展的解决方案。兼容单智能体RL框架（如 OpenRLHF、veRL），支持vLLM  
[https://github.com/TsinghuaC3I/MARTI](https://github.com/TsinghuaC3I/MARTI)

![](./img/256fc38b2d7f8ca0.png)

+ **关键技术**：集中训练分散执行（CTDE）、基于自然语言的信用分配（如LLaMAC）、多智能体策略优化（如MAGRPO）。



## **总结与趋势**
1. **标准化与模块化**：RL基础设施正从“手工作坊”走向“标准化流水线”。框架设计越来越模块化，将Rollout、Reward、Train等环节解耦，便于复用和扩展。比如，库不再绑定单一推理后端，而是支持 vLLM、SGLang等。
2. **异步化是王道**：为了应对Rollout和Train之间巨大的计算不对称性，异步架构（AReaL, OpenRLHF, slime等）已成为大规模RL的必备特性。
3. **推理引擎至关重要**：`<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">vLLM</font>` 和 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">SGLang</font>` 等高性能推理引擎的出现，极大地加速了Rollout过程，成为现代RL框架的标配。
4. **从 RLHF 向 Agentic RL 演进**：早期的库（如 TRL等）主要为单步任务设计。新一代库都内置了强大的环境抽象，以支持复杂的多步交互。
5. **分布式训练框架选择**：Megatron-LM 在超大规模模型训练中性能最佳，FSDP/FSDP2 因与 PyTorch 集成好而广受欢迎，DeepSpeed 则在内存优化上表现出色。成熟的库通常会支持多种方案
6. **场景驱动的二次开发**：通用框架（如 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">veRL</font>`, `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">OpenRLHF</font>`）为生态奠定了基础，而针对特定场景（多模态、多智能体、GUI）的二次开发框架则在解决垂直领域的独特挑战。
7. **Orchestrator重要性**：由于 RL 涉及多个分布式组件（训练框架、推理框架、环境），使用 Ray等进行任务编排、资源管理和容错已成为行业共识。



总而言之，RL Infra是推动大型推理模型发展的“幕后英雄”。选择合适的框架，可以事半功倍，让研究者和工程师能够更专注于算法和数据本身，而非底层的工程细节。随着RL for LRM领域的持续火热，我们可以预见，这些基础设施将变得更加成熟、高效和易用。




