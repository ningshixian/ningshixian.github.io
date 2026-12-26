# LLM trained from scratch

## 项目架构阐述
> 远程仓库：[ningshixian/train_from_scratch](https://github.com/ningshixian/train_from_scratch)（`main` 分支）
>

覆盖 Modern LLM 基座架构 + 工业界完整后训练流程（SFT Packing/PEFT、偏好对齐、RLHF/RLVR 到 Agentic RL 与科学评测）

+ 底层是 Pre-RMSNorm + GQA + QK-Norm + RoPE + SwiGLU（可选 Sparse MoE）架构，
+ 配合 Muon + AdamW 混合优化器、WSD (Warmup-Stable-Decay) 与 Cosine 学习率调度；
+ 中段依次串起双模（`/think` vs `/no_think`）、Prompt-Masked Packing SFT / LoRA、SimPO/DPO/IPO/ORPO/KTO 偏好对齐，以及带课程学习的经典 PPO 和推理强化学习 RLVR（GRPO / Dr. GRPO / DAPO / GSPO / CISPO）；
+ 后段补齐了 Teacher→Student 蒸馏（支持 Forward/Reverse KL 与 JSD）、带工具返回掩码的多轮 Agentic RL，以及无偏 `Pass@k` 与双模长度对比评测。
+ 最后提供了一个`chat_cli.py`: 交互式与单条推理 CLI



---

## 全链路 6 阶段设计要点与对应源码
| 阶段 | 核心实现文件 | 面试官必问的设计决策 |
| :--- | :--- | :--- |
| **0. 现代基座与优化** | [model.py](https://github.com/ningshixian/train_from_scratch/blob/main/model.py)、[optim.py](https://github.com/ningshixian/train_from_scratch/blob/main/optim.py) | **QK-Norm** 防止 RL 长训练中注意力 logits 暴涨；**Tied Embeddings** 节省小模型大量参数；**HybridMuonAdamW** 用 Newton-Schulz 正交化更新 2D 隐层权重，Embedding/`lm_head`/Norm 保留 AdamW；**WSD** 方便中间插断做 SFT/RL 消融 |
| **1. 双模 SFT 与 Packing** | [tokenizer_chat.py](https://github.com/ningshixian/train_from_scratch/blob/main/tokenizer_chat.py)、[data.py](https://github.com/ningshixian/train_from_scratch/blob/main/data.py)、[pipeline.py](https://github.com/ningshixian/train_from_scratch/blob/main/pipeline.py) | 仅对 assistant 内容与 `&lt; |
| **2. 离线偏好对齐** | [losses.py](https://github.com/ningshixian/train_from_scratch/blob/main/losses.py)、[pipeline.py](https://github.com/ningshixian/train_from_scratch/blob/main/pipeline.py) | 默认首选 **SimPO**（省去冻结 Reference Model 的前向与显存，靠长度归一化均值 + margin $\gamma$ 防生成变短或变水）；同时实现 DPO（含 label smoothing）、IPO（防过拟合）、ORPO（单阶段省 SFT）、KTO 便于对比 |
| **3. 经典 RLHF vs RLVR** | [stage_ppo.py](https://github.com/ningshixian/train_from_scratch/blob/main/stage_ppo.py)、[pipeline.py](https://github.com/ningshixian/train_from_scratch/blob/main/pipeline.py) | `stage_ppo.py` 保留完整 Bradley-Terry RM + `ActorCritic` + GAE + Clipped Policy/Value Loss；`pipeline.py` 的 `run_grpo` 省去 Critic，加入 `mu_iterations=2` 多步 mini-update（让策略比率真正偏移并触发 clip）与课程学习（Level 1 → Level 3） |
| **4. 蒸馏与多轮 Agentic RL** | [stage_distill.py](https://github.com/ningshixian/train_from_scratch/blob/main/stage_distill.py)、[stage_agent_rl.py](https://github.com/ningshixian/train_from_scratch/blob/main/stage_agent_rl.py) | 蒸馏支持 `--jsd_beta` 切换 Forward KL / Reverse KL / Generalized JSD；Agentic RL 通过 AST 安全沙盒执行 `<tool_call>`，关键原则是 `<tool_response>`** 环境观测 token 必须设 **`mask=0`，且增量多 token prefill 必须维持偏移因果掩码 |
| **5. 科学评测** | [eval_suite.py](https://github.com/ningshixian/train_from_scratch/blob/main/eval_suite.py) | 实现 Codex 无偏 `Pass@k`（$1 - \binom{n-c}{k}/\binom{n}{k}$），同时对比 `/think` 与 `/no_think` 下的准确率、格式率与平均生成长度 |




## 面试官高频追问：训练故障排查手册（Troubleshooting）
当面试官问 **“你跑 RL / 后训练遇到过哪些异常，怎么排查和解决的？”**，可以直接结合本项目的实现回答这 5 类典型问题：

1. **RL 起步 Reward 全 0，梯度消失（Zero-Variance Groups）**
    - **根因**：SFT 模型对难题初始通过率为 0，整组 rollout 奖励全相等，组内优势 $A_i = r_i - \bar{r} = 0$。
    - **解决**：采用课程学习（[data.py](https://github.com/ningshixian/train_from_scratch/blob/main/data.py) Level 1→3 渐进难度）+ DAPO 动态采样过滤（丢弃零方差组并重采）。
2. **Entropy Collapse（熵坍塌 / 回答趋于单一模板）**
    - **根因**：标准 PPO/GRPO 对称 clip 压制了原本低概率但正确的探索 token 的提升幅度。
    - **解决**：切换 DAPO 的非对称裁剪 **Clip-Higher**（`clip_high=0.28 > clip=0.2`），或改用 **CISPO** 仅对重要性权重截断并 `detach()` 后乘 `new_logp`，保留对高回报探索 token 的梯度。
3. **错误长思维链膨胀（Length Explosion）**
    - **根因**：传统 GRPO 对每条序列先按自身长度求平均再求组均，导致负优势的长错误回复被长分母稀释惩罚。
    - **解决**：切换 **Dr. GRPO**（去掉组内 `std` 归一化 + 使用固定常数 `max_len` 归一化分母），或对超长截断样本施加软惩罚。
4. **Reward Hacking（只刷格式分不答对题）**
    - **根因**：格式奖励（如 `<think>`/`<answer>` 标签）占比过高，模型学会输出完美标签配乱猜数字。
    - **解决**：严格保持**正确性主导的奖励权重**（[data.py#L189-L197](https://github.com/ningshixian/train_from_scratch/blob/main/data.py#L189-L197) 正确 `+1.0`、格式最多 `+0.3` 且要求标签唯一出现），并在评测中同时监控 `format_rate` 与 `greedy_acc` 是否背离。
5. **静默 Bug 排查（工程细节杀手）**
    - **Packing 跨对话串话 / Pad 出 NaN**：忘传 4D 块对角掩码或忘重设 `position_ids`；`pad` 行全 `False` 导致 `sdpa` 出 `NaN`。
    - **Agent 多轮 RL 退化**：把 `<tool_response>` 环境输出算进策略梯度（必须 `mask=0`）；多轮增量 prefill 时若未维护带 `cache.length` 偏移的下三角掩码，会导致同一段环境/新生成 token 互相看到未来位置。
    - **假 Off-Policy 更新**：Rollout 后只做 1 步梯度更新就丢弃，`old_logp == new_logp` 导致 `ratio` 恒为 1、Clip 逻辑形同虚设（必须配置 `mu_iterations > 1` 或异步多 step 更新）。

---

## 从本地 Toy 实验升级到“真实项目经历”的 3 步动作
1. **替换真实数据集**：用 `pipeline.py --jsonl_path <your_math_or_zh.jsonl>` 接入 GSM8K / 真实中文推理样本，而不仅停留在合成加减法。
2. **补齐分布式与异步推理认知**：明确告诉面试官本地单卡用纯 PyTorch 跑通了算法逻辑，工业界千卡/百卡场景下只需将 Rollout 替换为 **vLLM / SGLang** 异步引擎，训练侧切入 **FSDP / Megatron**，并注意推理与训练引擎精度差异带来的重要性采样修正（TIS/CISPO）。
3. **保留一份实测实验记录**：把每次运行 `eval_suite.py` 生成的 `logs/eval_table.jsonl` 和异常曲线截成对比表格，面试时用数据说话。



---

## 第三方开源重点项目总览
| 项目名称 | 核心定位 |
| :--- | :--- |
| train-llm-from-scratch ⭐ | 从零构建现代 LLM 与完整后训练（SFT/RM/DPO/PPO/GRPO 系列）的纯 PyTorch 参考实现 |
| MiniMind (v3) ⭐ | 面向中文/双语的极轻量级（64M Dense / 198M-A64M MoE）Qwen3 对齐全链路参考实现 |
| SmolLM3 / SmolModels | Hugging Face 官方 3B/小模型全流程工程配方（数据合成、预训练、双模推理微调与评测） |
| nanochat | Karpathy 出品的极简全栈 ChatGPT 训练管线（含 Muon 优化器与 GPT-2 速通基准） |
| Diy-LLM (CS336 中文版) | Stanford CS336 课程中文教材与 6 大模块化工程作业（底层算子、分布式、缩放律、数据、对齐、评测） |
| Raschka XXX From Scratch | Raschka 纯 PyTorch 实现的 `Qwen3`（Dense 0.6B–32B 与 MoE 30B-A3B）/ `Qwen3.5`-0.8B（混合注意力架构）/ Allen AI `Olmo 3`（7B/32B，含滑动窗口注意力与 KV Cache） |


### train-llm-from-scratch
> [https://github.com/FareedKhan-dev/train-llm-from-scratch/tree/main/src](https://github.com/FareedKhan-dev/train-llm-from-scratch/tree/main/src)
>

不依赖 `trl`/`peft`/`transformers` 高层封装，纯手写 PyTorch 实现从 Pretraining 到 Post-Training 的全部现代组件与数学细节，原生支持 CUDA、Apple Silicon MPS 与 CPU。

ModernTransformer（RoPE/RMSNorm/QK-Norm/GQA/MLA/MoE）这些零件怎么搭积木似的拼起来，全摊在你眼皮子底下。

从 Pretraining 到 Post-Training 整条流水线照样给你端上来： 

1️⃣ 从数据下载、预处理，到训练、生成，一路走到黑 

2️⃣ The Pile 被拿来当训练数据，22 个来源，足足塞了 825GB 

3️⃣ tiktoken 负责分词，切完直接塞进 HDF5 

4️⃣ 预训练收尾不算完，SFT/RM/PPO/DPO/IPO/SimPO/ORPO/KTO/GRPO/Dr.GRPO/DAPO/GSPO 全给你

配置稍微动两下，模型大小就能跟着缩放。参数才 13M 上下，它就开始琢磨语法和单词了，蹭上 Colab 或者 Kaggle 的 T4，练一天就能出活。

### minimind
> [jingyaogong/minimind](https://github.com/jingyaogong/minimind)
>

面向单卡低成本复现的轻量级中英文 LLM 仓库（v3 主线为 64M Dense 与 198M-A64M MoE，结构对齐 Qwen3/Qwen3-MoE），覆盖 Pretrain、Full SFT、LoRA、DPO、PPO、GRPO/`CISPO`、模型蒸馏与多轮 `Agentic RL`。在当前工作区中作为中文词表、双模思考（`open_thinking`）、Tool Call 与推理引擎解耦的工程参考。

项目所有核心算法代码均从 0 使用 PyTorch 原生实现，不依赖第三方库提供的高层抽象接口。想弄明白大模型到底怎么练出来的，从这儿下手比刷视频课实在。  
模型结构上，MiniMind 不一样的地方在于全用 PyTorch 原生代码写出来，不调 transformers、trl、peft 的高层接口。从头实现类 qwen3 结构的 minimind-3 (moe)，采用 Transformer Decoder-Only 结构，采用预标准化加 RMSNorm，SwiGLU 激活，RoPE 旋转位置编码并支持 YaRN 长文本外推，最大位置 32768

+ q_heads=8、kv_heads=4
+ 主线默认 8 层、d_model=768
+ 词表控制在 6400
+ MoE 版在同结构上加了 4 experts / top-1 routing

![](./img/870089a395d83c54.png)

![](./img/b6620597b1930e2f.png)



训练链路包括：

+ 预训练
+ 后训练
    1. `SFT/LoRA` with 多轮对话数据 + Tool Call 
    2. `知识蒸馏`
    3. `DPO` 做偏好对齐；
    4. `PPO、GRPO、CISPO` 走 on-policy，用奖励信号更新策略；
    5. `Agentic RL` 则做多轮工具调用加延迟奖励，适合学“先决定要不要调工具，再根据结果继续”的流程。

整个链路从数据到脚本都开源，核心算法用 PyTorch 手写。好处是每一行都能看懂，坏处是工程成熟度不如成熟框架，需要自己处理分布式和断点续训等细节。

训练数据与成本：

+ 数据方面倒是省心，主线训练集已经开源在 ModelScope 和 HuggingFace 上，按需下载即可，不必自己从零清洗。
+ 作者在单卡 3090（租卡约 1.3 元/小时）上实测，各阶段耗时和成本大致如下：

![](./img/b9fc530f9f786f73.png)

总结

MiniMind 把一件事做得比较彻底，用极小的参数量，把从预训练到工具调用、强化学习的完整链路都实现并开源出来，核心代码尽量自己写，数据也整理好了。

对想真正动手改模型、理解每一步在干什么的人，门槛相对低，一台 3090、几块钱、两小时，就能跑完精简版全流程。

它不是要替代大模型，也不是宣称小模型能做一切，更像是一个可复现、可拆解的练习场：结构向 Qwen3 对齐，方便后续迁移；成本压到个人可承受；效果边界写得很清楚。

适合当入门和实验起点，而不是当生产级助手。

### SmolLM3 / SmolModels
Hugging Face 开源的 SmolLM 系列（SmolLM1/2/3 与 SmolVLM）完整训练、数据管线与评测仓库，配套分析文档 《SmolLM3：前沿大模型训练方法剖析.pdf》。

**工业级数据配比与双模推理规范**：`/think` 与 `/no_think` 切换、SmolTalk 数据合成、128k 长上下文（NoPE + YaRN）

### nanochat
由 Andrej Karpathy 开发的极简全栈 LLM 训练与对话系统，以单一深度旋钮 `--depth` 自动推算模型宽度、头数与学习率调度，涵盖分词器训练、Base 预训练（Muon + AdamW 分组优化器、FP8 支持）、SFT、简化版 On-policy GRPO 及 Web UI。在工作区中作为高吞吐训练技巧、Muon 优化器与简化版 RLVR 实现参考。
