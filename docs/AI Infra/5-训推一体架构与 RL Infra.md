# 5-训推一体架构与 RL Infra

chapter-05-rl-infra-concise.pdf



**一句话核心**：RL 后训练 将推理与训练连成一个自反馈闭环：模型自己 rollout 训练样本，系统计算奖励并更新权重，新权重随即驱动下一轮生成。系统形态不再是单向流水线，而是实时闭环。

![](./img/074b63c7efde5ea2.png)

核心围绕 **4 大工程难题** 展开：

1. **速度匹配与架构解耦**：生成、验证、学习三阶段算力与带宽画像迥异，如何拆分组件、分配 GPU 池并匹配吞吐？
+ **跨引擎权重同步（头号瓶颈）**：训练与推理的并行切分不同，如何低延迟、低显存峰值地完成权重重分片（Resharding）。
+ **训推不一致（隐性退化）**：两套引擎的算子、精度及 MoE 路由差异会让 on-policy 悄悄退化为 off-policy。死守 **token-in/token-out**（严禁二次分词），靠带裁剪的重要性采样（IS/MIS）修正，并常驻监控概率差与裁剪率。
+ **长尾治理与多轮提效**：Agentic/VLM 多轮场景长度方差极大，靠全异步（生产者-消费者）+ Staleness 版本闸门 + Partial Rollout（截断续跑）消除算力空泡；底层辅以增量分词对齐 loss mask、Chunk-Scan 并行算 GAE、训练侧同步更新的投机解码及低精度对齐（Unified FP8 / INT4 QAT）。

**选型口诀**：**verl** 适合标准同步上手，**slime / AReaL** 适合全异步与复杂自定义环境；推荐 `slime`

---

## 5.1 Post-training 全景与 RL 闭环
后训练（Post-training）与预训练的工程定位完全不同。预训练用数千张卡在万亿 token 上学习语言规律，占总算力成本 90% 以上；后训练仅用几十到几百张卡、在数万至数百万条指令或奖励数据上运行数天至数周，成本占比仅 5%–10%，却直接决定用户的真实体验。RL 基础设施的核心目标不是设计算法，而是让闭环**高吞吐、可扩展、不死锁**地稳定运行。

### 三段式流程与 RL 单步六动作
完整的后训练依次包含三段：**SFT**（监督学习，用理想问答教模型按格式续写）、**Reward Signal**（规则打分、代码验证器或 LLM-as-a-judge 提供客观评判）、**RL**（按奖励信号更新策略）。RL 控制流仍位于训练侧，与 SFT 的区别仅在于数据由 rollout 实时生成且损失函数不同，本质仍是梯度回传。每个 RL step 包含六个动作：

1. **Rollout（采样）**：当前策略 $\pi_\theta$ 经 vLLM/SGLang 为一批 prompt 生成回答，并存下每个 token 的 `log_prob`，三者构成轨迹（trajectory）。
2. **Reward（评分）**：将轨迹送入规则、沙箱验证器或 judge 模型，输出每条样本的标量得分。
3. **Advantage（算优势）**：将每条 reward 与同组均值比较得到相对优势标量，属于纯 CPU 轻量计算。
4. **Trainer（参数更新）**：将 `(trajectory, reward, advantage)` 拼批计算 loss、反向传播并更新策略权重。
5. **Weight Sync（同步权重）**：将新参数推送至 rollout 端——同步期间 rollout 无法采样，是整个系统的头号瓶颈。
6. **循环采样**：rollout 载入新权重，开始下一批生成。

```mermaid
sequenceDiagram
    participant DS as 数据集
    participant CO as 协调器 (Ray)
    participant RO as Rollout (SGLang)
    participant RF as Reward / 验证
    participant TR as Trainer (Megatron/FSDP)

    DS->>CO: 初始 prompt 供给
    loop 每个 RL Step
        CO->>RO: 1. 下发 prompt + 策略版本 v
        RO-->>RF: 2. 轨迹 (token ids + 行为 log_prob)
        RF-->>CO: 3. 返回 reward
        CO->>CO: 纯 CPU 计算 advantage
        CO->>TR: 4. 送入 (轨迹, reward, advantage)
        TR->>TR: loss / 反向 / 优化器更新至 v+1
        TR->>RO: 5. 权重同步 (Resharding + 分桶广播 / IPC Handle)
        Note over RO,TR: 同步式：此步阻塞两侧；异步式见 5.5 节
    end
```

### 核心验收口径：有效样本吞吐
一次完整训练通常运行数千至数万 step，每 step 处理数百至数千条轨迹。若每轮需要保留 $n_{\text{keep} }$ 条样本进入参数更新，而截断、奖励无效或版本过旧导致平均保留比例为 $a$，则期望生成量满足：

$n_{\text{generate} } \approx \frac{n_{\text{keep} } }{a}$

例如保留 16 条样本时， $a = 1/2$ 需平均生成 32 条， $a = 1/4$ 则翻倍至 64 条。生成与评分阶段承担全部冗余开销，更新 batch 却未扩大。更隐蔽的陷阱在于**同组同奖**：采用组内相对优势时，若同组回答得分完全相同，减去均值后优势全为 0、策略梯度为 0，参数仅受 AdamW 权重衰减影响，流程跑通却未学到任何区分信号。

> **两条贯穿全章的基本概念**
>
> + **唯一吞吐口径**：必须衡量**有效样本吞吐**（真正进入更新且携带非零学习信号的样本/秒），而非生成 token/秒。
> + **Online 不等于 On-policy**：在线（online）仅表示数据随训练实时生成；on-policy 进一步要求采样分布与当前优化策略严格一致。异步在线 RL 使用滞后策略采样，属于在线但已退化为 off-policy。
>

## 5.2 架构解耦：MPMD、编排与显存布局
RL 单步内各动作的硬件资源画像截然不同：rollout 是带宽受限的自回归生成，trainer 是算力受限的大 batch 训练，reward 偏向 CPU 规则/沙箱或独立模型前向，advantage 则是纯 CPU 标量计算。若塞进同一进程与同一套并行策略，任一环节都会拖垮全局。

### MPMD 四组件 + 协调器
当前主流框架均采用**训推分离的 MPMD（Multiple Program Multiple Data）架构**：训练交由 Megatron/FSDP，推理交由 SGLang/vLLM，Ray 作为控制面胶水。框架本身真正实现的只有四件事：**数据管理、训推调度、跨切分权重迁移、环境适配**。

| 组件 | 核心职责 | 常见实现 | 资源画像 |
| :--- | :--- | :--- | :--- |
| **Rollout** | 采样生成轨迹并记录 token `log_prob` | vLLM / SGLang | GPU 显存带宽受限，长尾显著 |
| **Reward** | 规则校验、沙箱执行或 judge 打分 | Python 服务 / LLM | CPU 为主，或独立 GPU 前向 |
| **Advantage** | 组内中心化或 GAE 计算优势 | 纯 CPU 计算 | 轻量（超长序列见 5.6 节） |
| **Trainer** | 计算 loss、反向传播、优化器步 | Megatron / FSDP2 | GPU 算力受限 |
| **协调器** | 进程管理、数据流与权重同步 | Ray | 控制面 |


### 编排范式：SPMD 封装 vs 直用 Ray
+ **SPMD **`single_controller`**（verl 代表）**：仿照 `torchrun` 将底层 Ray 封装为统一控制器，上手简洁；但异步 RL 需要额外的权重更新与生产者—消费者管理，维持 SPMD 风格会使代码量骤增。
+ **直用 Ray（slime / AReaL 代表）**：直接通过 `placement_group` 分配 GPU、`remote` 远程调度，控制流高度自由。slime 以 `RolloutManager` 管理引擎组，以 `Data Buffer`（`RolloutController`）独立编排数据流与自定义生成逻辑。选型取决于业务控制流的非标程度。

### 物理部署：Colocate vs Disaggregated
```mermaid
flowchart LR
    subgraph Colocate["Colocate：同一组 GPU 轮流串行（省卡）"]
        P0["共享 GPU 池<br/>共用 bundle"] -->|"卸载/加载 + KV 重分配"| T0["训练阶段"]
        P0 -->|"卸载/加载 + KV 重分配"| G0["生成阶段"]
    end

    subgraph Disaggregated["Disaggregated：独立 GPU 池重叠执行（全异步前提）"]
        T1["Trainer 池<br/>例：独立 6 卡"] -->|"跨组权重同步（按需分片）"| G1["Rollout 池<br/>例：独立 2 卡"]
        G1 -->|"轨迹与奖励回流"| T1
    end
```

+ **Colocate（共享卡）**：同一组 GPU 轮流做训练与生成，适合中小规模省卡场景。关键在于**切换顺序是一等设计变量**：H100 SXM（74.5 GiB 可用）上训练状态占 40 GiB、生成权重 15.3 GiB、KV 池 24 GiB、共用开销 4 GiB。若先恢复生成权重与 KV 再释放训练状态，峰值达 83.3 GiB 直接 OOM；改为「先加载生成权重（峰值 59.3 GiB）→ 释放训练状态 → 分配 KV 池」，即可省下整份 24 GiB KV 峰值。
+ **Disaggregated（独立池）**：训推各自独占 bundle，支持重叠执行与全异步。代价是跨池权重传输，核心原则是**先算清接收方所需分片再发送**：Qwen3-235B-A22B 的 BF16 专家权重共 423 GiB，EP16 下每个接收方仅需 26.4 GiB；若逐一发送全量权重总通信量达 6768 GiB，按分片发送则仅需 423 GiB。

### 三阶段速度匹配与多模型显存账
独立资源稳定流水下，设生成、验证、学习处理速率分别为 $r_g, r_v, r_l$（样本/秒），验证后符合版本要求的保留比例为 $q$，系统有效训练速率上限为：

$r_{\text{effective} } = \min\!\big(r_l,\; q \cdot \min(r_g, r_v)\big)$

例如 $r_g = 12, r_v = 6, r_l = 8$ 且丢弃 $1/4$（ $q = 0.75$）时，有效速率仅 $6 \times 0.75 = 4.5$ 条/秒，瓶颈在验证端；验证翻倍后可送出 9 条/秒，学习端 8 条/秒成为新瓶颈。扩容永远先补最慢环节，再重新评估。

显存规划上，RL 的静态压力有一半来自**模型数量**。按可训练模型 $16\Phi$（BF16 权重与梯度 + FP32 主权重与 Adam 状态）、纯推理模型 $2\Phi$（BF16 权重）记账：

| 算法 | 模型构成 | 静态显存账 | 工程杠杆 |
| :--- | :--- | :---: | :--- |
| **PPO** | Actor ( $16\Phi$) + Critic ( $16\Phi$) + Ref ( $2\Phi$) + RM ( $2\Phi$) | $36\Phi$ | 模型数最多，静态压力大 |
| **GRPO** | Actor ( $16\Phi$) + Ref ( $2\Phi$)（规则/验证器打分） | $18\Phi$ | 去 Critic，静态账直接减半 |


**显存速查路径**：模型数决定静态总量，placement 决定峰值形态。静态显存紧张时，优先用 GRPO 砍掉 Critic，再用 Colocate 分时复用，仍不足再考虑 Disaggregated 分池或低精度 rollout（见 5.6 节）。slime 同一套后端代码同时支持两种 placement，具备良好弹性。

## 5.3 权重同步：闭环的吞吐瓶颈
同步架构下，每轮生成 40 s、学习 16 s、阻塞两侧的权重同步 4 s，单步总周期 $T_{\text{step} } = 40 + 16 + 4 = 60\text{ s}$。同步直接占比仅 6.7%，更大的损耗在于强制串行——本可重叠的 56 s 被排成一条直线。改用独立资源重叠执行、仅同步独占 4 s 时，稳态周期可降至 $\max(40, 16) + 4 = 44\text{ s}$。

### 同步的本质：跨并行切分的 Resharding
权重同步的难点在于训练侧（DP/TP/PP/EP/SP 组合）与推理侧的并行切分不同，本质是一次**重分片（resharding）**。以 FSDP2 + SGLang 为例，基线实现包含四步：初始化时推理各 rank 记录自身负责的权重元数据 → 训练后将 FSDP DTensor 聚合成完整 Tensor → 训练 rank 向推理 rank 广播 → 推理 rank 按元数据原地覆写（in-place）或直接丢弃。

```mermaid
flowchart LR
    A["训练侧 (FSDP2)<br/>DTensor 分片参数"] --> B["聚合 / 分桶<br/>转为普通完整 Tensor"]
    B --> C["广播 / IPC 传递<br/>发往推理各 rank"]
    C --> D["推理侧元数据过滤<br/>判断参数归属"]
    D -->|"属于本 rank"| E["原指针 in-place 覆写"]
    D -->|"不属于本 rank"| F["直接丢弃"]
```

### 降本手段与三种实现路径
基线全广播的通信量正比于「完整权重 × 推理 rank 数」，降本核心在于**分桶流水**与**减少重复传输**：

| 降本方案 | 核心做法 | 通信量与显存效果 |
| :--- | :--- | :--- |
| **基线全广播** | 各 train rank 向所有 infer rank 广播全量参数，接收端按需丢弃 | 完整权重 × 接收 rank 数（冗余最大） |
| **All-gather + 分桶 + rank0 广播（slime）** | 训练侧先 all-gather 并按层/容量分桶，由每节点 rank0 向推理引擎广播 | 同一权重在节点间只走一份，分桶支持流水 |
| **分桶传输（AReaL）** | 权重切桶后分批传输 | 显著降低单次通信量与峰值显存缓冲 |
| **Router 转发（SGLang / verl）** | 发送端只发一份给 router，由 router 分发各 rank | 发送端零重复，转发压力集中至 router |


在 **Colocate 形态**下，slime 进一步采用**零数据搬运的 Handle 传递**：训练结束后将 Megatron 权重与优化器 offload 至 CPU、SGLang 上传回 GPU；随后逐桶上传 Megatron 参数，在 PP/EP 组内 broadcast 补齐并在 TP 维度聚合完整 tensor，序列化为含虚拟地址与 CUDA IPC handler 的 tuple，经 `_ipc_gather_group` 传给 SGLang 原地重建 tensor 并调用 `ModelRunner.load_weights`（更新前须先 flush RadixCache，因为旧权重下的 KV 已失效）。这样既避免超大 MoE 与 SGLang 同驻 GPU 引发 OOM，又能大幅提高 SGLang 的 `mem-fraction-static`。分桶粒度需权衡：桶越小峰值显存越低，但固定调度开销占比上升。

| SGLang 同步路径 | 数据通道与适用部署 | 核心优势 | 主要局限 |
| :--- | :--- | :--- | :--- |
| `update_weights_from_disk` | 落盘 → 推理读取（两种部署均可） | 最简、自带 checkpoint、天然支持 rollout 动态扩缩容（AReaL 采用） | 受存储 I/O 速度限制 |
| `update_weights_from_distributed` | TP0 聚合 → NCCL/IB 直传（仅 Disaggregated） | 无落盘、无需 handle 机制 | 扩缩容须暂停并重建通信组 |
| `update_weights_from_tensor` | 同节点跨进程 IPC Handle（Colocate 为主） | 权重数据零网络传输，配合 `online_update_weights` 在线更新 | 对推理引擎侵入性强；SPMD 约束下部分 MoE 优化（如 DP Attention）受限 |


**选型原则**：先定 placement，再选同步路径——Colocate 优先 `from_tensor`，规模稳定的 Disaggregated 用 `from_distributed`，追求扩缩容弹性用 `from_disk`。固定参考模型（Reference Model）权重长期不变，直接走只读存储，不在同步范围内。

### 权重版本与 Policy Lag
沿样本流转顺序，每条轨迹涉及三个策略：**行为策略** $\mu$（生成时 rollout 实际策略）、**起点策略** $\pi_{\text{old} }$（本轮优化锚点）与**当前策略** $\pi_\theta$（正在更新的策略）。三者的概率比分解为：

$\frac{\pi_\theta}{\mu} = \frac{\pi_\theta}{\pi_{\text{old} } } \cdot \frac{\pi_{\text{old} } }{\mu}$

第一项反映本轮参数更新，第二项混杂了**策略版本滞后**（$\text{lag}(\tau) = v_{\text{train} } - v_{\text{gen} }(\tau)$）与跨引擎计算差异。因此**每条轨迹必须携带生成时的权重版本号与行为 **`log_prob`：若行为 `log_prob` 原为 $-3$，训练端误用重算值 $-3.25$ 替代，比值变为 $\exp(0.25) \approx 1.28$——参数未变，样本权重却被错误放大 28%。

## 5.4 训推不一致：On-policy 的隐性退化
训推分离架构下，即使加载完全相同的权重，推理引擎（SGLang/vLLM）与训练引擎（Megatron/FSDP）对同一条轨迹算出的 token logits 也不完全相同。名义上的 on-policy 训练在数值上已悄然退化为 off-policy。这不是偶发 bug，而是两套独立优化计算栈并存的必然结果。

### 三大误差来源与 MoE 离散放大
1. **引擎实现差异**：推理侧大量采用自研 CUDA 算子、算子融合、KV 量化与图编译，训练侧无同构实现。
2. **数值路径差异**：生成端逐 token decode 并读 KV cache，训练端整段并行 prefill；注意力实现与浮点归约次序随 batch 形状漂移（同一行输入按不同段数归约，平方和可相差 166 ULP）。
3. **采样与异构差异**：温度、top-k/top-p 改变了原始 Softmax 分布；训练端须保存变换后的行为概率及采样配置，并按一致的掩码与截断位置重建输入。

偏差会经概率比放大并在序列级累加。对 **MoE 模型**还存在一条离散放大通道：top-2 路由中，若第三名专家分数因归约次序从 0.300 漂移至 0.302，路由即由 `{1,2}` 翻转为 `{1,3}`，token 改走完全不同的权重矩阵并沿层传播。

### 四层解法谱系
| 层级与方案 | 核心机制 | 工程代价与约束 |
| :--- | :--- | :--- |
| **1. 重要性采样（IS）** | 用行为概率加权修正： $\rho_t = \pi_\theta(a_t \mid s_t) / \mu(a_t \mid s_t)$，分母必须用 rollout 记录值 | 被截断采样排除的 token 无法补回；分布差过大时方差剧增 |
| **2. Clip 与截断** | PPO 式裁剪： $\rho_t^{\text{clip} } = \text{clip}(\rho_t, 1-\epsilon, 1+\epsilon)$，防比值过大引发不稳定 | 被裁样本梯度归零，直接约束推理激进量化（FP8 或许可用，4-bit 易被大面积裁剪） |
| **3. slime 双轨方案** | ① Truly On-Policy：kernel 层面对齐 SGLang 与 FSDP 至比特级一致；② 算法缓解：TIS 截断 / MIS 掩码（超界直接拒绝，稳健默认）+ Decoupled PPO | 路线 ① 牺牲部分推理优化自由；路线 ② 需监控被掩码样本占比 |
| **4. 路由重放（MoE）** | 生成端记录每 token 每层逻辑专家 ID，训练端按原 ID 选专家并用当前权重计算（Routing Replay） | Qwen3-30B-A3B（48 层 top-8、8K 长度）uint16 存 ID 仅 6 MiB；NVIDIA R3 实测 logprob 误差降、步耗时略增、奖励未一致提升 |


> **两项必守工程铁律：Token-in/Token-out 与常驻监控**
>
> + **严禁二次分词**：同一句中文（「我喜欢吃西红柿」）在推理端与训练端重编码可能切出不同 token 序列。所有框架必须采用 **token-in/token-out**——rollout 直接返回 `token ids`，训练端禁止对文本重新 tokenize。
> + **先测量再修正**：在 response mask 内常驻监控逐 token 概率差 $|\exp(\log p_{\text{rollout} }) - \exp(\log p_{\text{actor} })|$ 的 max/mean/std（如 verl 在 `make_experience` 阶段探针），并同步监控每步被 clip/mask 的 token 比例。该曲线异常攀升往往先于训崩出现。
>

## 5.5 长尾治理与异步架构
传统单轮 RLHF 轨迹长度整齐，同步架构（先全量推理、再训练）运作良好。进入多轮工具调用的 Agentic RL 后，轨迹长度方差剧增，同步架构暴露四大失衡：**同步屏障**（等最慢样本才能开训）、**长尾空等**（先完成 worker 闲置）、**DP 隔离**（慢任务锁死单个 shard）、**路由反噬**（prefix-maximum 路由将共享长前缀的长任务集中到同一 worker）。

### 全异步：生产者—消费者与 Staleness 闸门
全异步拆掉 step 屏障：rollout 作为生产者持续生成轨迹入队，trainer 作为消费者攒够 batch 即取走训练。以 AReaL 为例，其内部用 4 个队列（无界 `_pending_inputs` / `_pending_results` 与有界 `input_queue` / `output_queue`）和 4 个线程实现并发限流。核心控制量是**过期度（staleness）**——仅保留版本号与最新策略差值不超过阈值 $\eta$ 的轨迹：

$\text{保留轨迹 } \tau \iff v_{\text{current} } - v_{\text{gen} }(\tau) \le \eta \quad (\eta \text{ 通常设为 } 1\text{–}2)$

```mermaid
flowchart LR
    RO["Rollout（生产者）<br/>持续流式生成轨迹"] --> Q["有界队列缓冲<br/>input / output 限流队列"]
    Q --> G{"Staleness 闸门<br/>v_current - v_gen <= η (1-2)"}
    G -->|"合格"| TR["Trainer（消费者）<br/>攒够 batch 即训练"]
    G -->|"超限"| D["丢弃过旧轨迹"]
    TR -->|"推送新权重：版本 v+1"| RO
```

**异步收益验收红线**：回到 5.3 节算例（同步 60 s vs 异步 44 s），若异步后保留比例为 $q$，有效吞吐反超同步必须满足 $qB/44 > B/60$，即 $q > 73.3\%$。 $q = 0.8$ 时有效吞吐仅增约 9%， $q = 0.7$ 时反而下降 5%。测不出保留比例 $q$，就无法证明异步更快。

### Partial Rollout 与数据结构粒度对齐
+ **截断续跑（AReaL）**：解决单条超长轨迹横跨多次权重更新。推送新权重时暂停并截断未完成任务，保留已生成片段并放回队头；换新权重后优先续跑（前半段旧策略、后半段新策略）。
+ **超采样挑选（Kimi K1.5）**：每轮仅需 128 条样本时同时发起 512 个请求，凑齐 128 条即刻开训，其余继续异步完成或缓存恢复。
+ **避免长轨迹长度偏移**：若中断任务一律丢弃重采，中断率 $\lambda$ 下耗时 $t$ 的轨迹完整生成概率按 $e^{-\lambda t}$ 指数衰减，长轨迹几乎无法进入训练。须逐 token 记录进度与策略版本续跑；恢复时同权重可复用 KV，换权重须重跑 prefill（Qwen3-8B 8K 上下文一份 BF16 KV 约 1.125 GiB，需权衡取回与重算开销）。
+ **容器粒度对齐调度粒度**：调度细化到单轨迹流式生产时，若数据容器仍停在整 batch（如 verl 的 `DataProto`），就会引入额外的拆批与攒批开销；slime 的 `Data Buffer` 独立管理流式数据并支持数据源侧自定义过滤。

| 对比维度 | 同步架构（verl 基线） | 全异步架构（AReaL 形态） |
| :--- | :--- | :--- |
| **单步周期** | 串行： $T_g + T_l + T_s$ | 重叠： $\max(T_g, T_l) + T_s$ |
| **GPU 利用** | 两侧轮流空转；同集群切换需反复卸载/加载 | 两侧持续满载，但需独立 GPU 池、总卡数更高 |
| **算法性质** | 严格 on-policy（ $\text{lag} = 0$，仅存引擎数值差） | 结构性 off-policy，依赖 IS 修正与 staleness 过滤 |
| **工程与验收** | 控制器简单；生成吞吐近似有效吞吐 | 队列/线程/版本管理重；须同时报告 $q$、staleness 分布与效果 |


## 5.6 数据管道与数值加速细节
闭环跑通后，隐蔽的性能与精度损耗集中在数据管道和底层算子。三类核心优化均须「先测量再动手」：mask 错位靠样本级逐 token 抽检，GAE 耗时靠 step 时间分解，投机解码靠 accepted length 曲线监控。

### 1. 多轮 Tokenization 与 Loss Mask 对齐
多轮对话中 assistant 回复散布于 system、user、tool output 之间。三种构造 loss mask 的路线对比如下：

+ **依赖模板标记**：使用 HF tokenizer 的 `return_assistant_tokens_mask`（依赖模板内 `{% generation %}`），最优雅但支持的模型极少。
+ **逐段分词拼接**：逐条消息单独 tokenize 再拼接，容易因模板自动注入默认 system 消息或相邻字符在整串时融合（如两个连续 `\n` 合并为一个 token）而产生隐蔽错位。
+ **带验证的增量分词（推荐）**：完全依赖模型内置 chat template，对递增数量的消息分别套模板并取差分定位新增消息的 token 段，无需手动维护格式配置。

多轮管道的正确顺序是：**rollout 交付 **`token ids`** → 增量分词定位轮次边界 → loss mask 仅放行 assistant 段 → 行为 **`log_prob`** 逐位对齐**。

### 2. 超长序列下的 GAE 分 Chunk 并行
广义优势估计（GAE）递推式 $A_t = \delta_t + \gamma\lambda A_{t+1}$ 天生串行。在 64K/128K 超长序列下，逐条从尾到头串行扫描会沦为训练瓶颈，而构造 $T \times T$ 上三角矩阵的完全矩阵化方案时空复杂度达 $O(T^2)$ 必然 OOM。slime 借鉴线性注意力分块前缀扫描提出 **Chunk-Scan**：按时间切块并行计算局部 GAE，再在块间执行一次轻量边界合并（`lastgaelam`），实测加速 **100×–300×**。任何 $O(T)$ 串行标量环节在序列拉长两个数量级后都须重新审计。

### 3. 投机解码与低精度 Rollout
+ **RL 投机解码（Draft 同步更新）**：投机解码保持目标分布严格不变（不触发 5.4 节的 clip 损耗），且长尾低并发下 GPU 吃不满正好契合其加速区间。针对 RL 中 target 每步更新导致冻结 draft 接受率衰减的问题，slime 基于 Megatron 的 **EAGLE MTP**，在训练后端增加一条 MTP CE loss 与 GRPO loss 同次反向，使 draft 随策略实时更新，长期维持高 accepted length。
+ **低精度 Rollout（训练侧先对齐）**：严禁仅在推理侧单方面开启低精度。两条已验证路线均在训练侧先行统一或感知：① **Unified FP8**（slime 训推全程 FP8，消除格式差）；② **INT4 QAT**（训练端伪量化 + STE 直通梯度，推理端真实 W4A16 Marlin kernel、`1×32` scale 粒度，可将 1TB 级模型装入单机 H200 141 GB 显存，训推一致性接近 BF16）。

## 5.7 VLM 多轮 RL：多模态双链路状态维护
视觉语言模型（VLM）多轮交互中，环境 observation 会持续引入新图片，状态不再是单一 token 序列。若只维护推理侧图像输入、漏掉训练侧多模态张量拼接，训练时图文对齐必然错位。

slime 与 Miles 将 VLM 多轮化约为**「LLM 多轮 + 两条并行状态链路」**，rollout 逻辑通过 `--rollout-function-path` 自定义，环境由 `BaseInteractionEnv`（`reset` / `step` / `format_observation`）解耦：

| 状态链路 | 维护内容 | 每轮 Observation 到达时的动作 |
| --- | --- | --- |
| 推理侧链路 | `image_data`（SGLang 多模态输入） | 新图片 encode 后追加（append） |
| 训练侧链路 | `multimodal_train_inputs` buffer | 将本轮 processor 产出张量合并进 buffer |


文本侧规则与 5.6 节一致：仅编码增量 observation（delta tokens），模型动作 token 的 loss mask 置 1、observation 置 0；终止条件三路并联（`max_turns`、token budget 耗尽标记 `TRUNCATED`、环境 `done`）。该方案已在 Qwen3-VL-2B + geo3k（Megatron 后端）实跑验证，在响应长度 4096→32000、`max_turns` 3→20 两档下 reward 均稳定上升（长档采样占比增大，需按显存收敛轮数与上下文防 OOM）。可见 VLM 多轮成败的关键在于**多模态状态维护是否被作为一等公民设计**。

## 5.8 主流框架对比与选型指南
[关于Agentic RL训推框架的一点看法和思考](https://zhuanlan.zhihu.com/p/1979237927641949997)（这篇文章写的非常棒！）

**点 1**：没有哪一款框架能开箱适配所有 Agentic RL 业务——因为环境交互与具体业务强绑定，框架层无法抽象出万能接口。按 GitHub star 数或单点吞吐选型极易踩坑；真正决定落地成本的变量是社区活跃度、Agent Loop 扩展自由度，以及未来一年的升级 rebase 成本。

**点 2**：我比较纠结的是 RL 训练过程中 GPU 的编排问题，在 rlhf 和 rlvr 时代（听上去很遥远，实际上也就是 25 年前半年以及之前）训练过程中长尾效应没有 agentic rl 那么明显，所以异步 RL 训练的想法并没有在早起成熟的 RL 训练框架中体现出来。之前开源的 RL 框架基本上都是训练和推理同步的架构方案，典型代表像 verl

**点 3**：异步 RL 训练框架肯定优先级比较高，今年开源的几个框架都支持异步 RL 训练，但异步会带来效率上的提升，但也会存在一些问题，首当其冲的就是数据偏移问题，换句话说就不是真正的 on policy 训练，因为训练的数据可能是更早几轮的策略模型生成的，在强化学习训练中大家的共识就是 on policy 效果优于 off policy。另一个问题就是异步 RL 训练占用的 GPU 资源较高，相对于同步训练中训练和推理共用 GPU 集群来说，异步 RL 训练必须将训练和推理部署在不同的 GPU 上，且二者需要去实验来获得一个比例，来保证异步 RL 训练和推理尽量的减少 bubble。

### 四大代表框架全景对比
![](./img/5bc1811935dc012e.png)

### RL 框架对比启发 🔥
1、当前几乎所有的 RL 训练框架都是<mark>训推分离</mark>的，也就是训练引擎使用 FSDP、Megatron，推理引擎采用 sglang 或者 vllm。训练和推理之间采用 <u>ray</u> 来充当胶水，作用就是分配资源，分布式远程调度等。<mark>RL 训练框架真正实现的是对于数据的管理、训练引擎和推理引擎的调度、模型权重的迁移以及环境的适配。</mark>每个框架在这四个方面有不同的侧重，比如 verl 侧重在训练引擎和推理引擎的调度，包括其为了践行 SPMD 思想编写了 [single_controller](https://github.com/verl-project/verl/blob/main/verl/single_controller/ray/base.py)，通过封装底层的 ray 代码让用户只需要简单的命令来实现复杂的模型编排部署。但这种模式在异步 RL 训练反而成了瓶颈，异步需要额外的代码去更新权重、处理生产者与消费者的关系，保持 SPMD 风格会使得代码量骤增。其他的框架基本上是直接调用 ray，通过 placement_group 来分配 GPU 资源，remote 来调度。

2、RL 训推分离的训练流程中的控制流还是在训练侧，也就是训练的控制流代码中，其实这非常好理解，强化学习训练与正常的 llm 做 sft 和 pre-train 训练区别不大，因为都是基于梯度回传的思想来实现的，区别就在于损失函数不再是交叉熵，且数据的来源需要 rollout 推理生成。因此强化学习训练无需考虑的很神奇，如果不考虑效率直接用 pytorch 手动撸或 ai 生成一个小模型的 rl 训练代码也就半天时间。

3、关于训练侧更新了 actor 模型的权重后如何将新的模型权重从训练引擎传递给推理引擎，这一部分涉及的问题在于训练侧的模型切分方案与推理侧的模型切分方案不一致，而模型如果比较大的话权重的传输也是不小的时延。当前比较简单的方案是直接调用 sglang 或者 vllm 的 `<font style="color:rgb(25, 27, 31);">fast full</font>`接口，例如 [slime 代码](https://github.com/THUDM/slime/blob/main/slime/backends/fsdp_utils/update_weight_utils.py#L223)，从实现的角度来说也比较好理解。

4、 在强化学习（RL）中，训练引擎与推理引擎的分离会引发两类核心差异（gap）：一是**计算分布差异**，推理引擎的算子融合、量化及异构硬件精度等优化会导致 rollout 生成的 logits 与训练引擎不一致，使 on-policy 训练退化为 off-policy，通常需借助带裁剪的重要性采样来校正；这也限制了高失真的低比特量化（如 4bit 易因分布偏差过大被裁剪而失去梯度），使无损提速的**推测解码**成为推理引擎的新趋势。二是**分词（Token）差异**，rollout 文本在训练引擎重新 prefill 编码时可能产生不同的切词结果，导致无法对齐计算重要性采样，因此主流 RL 框架均会在 rollout 阶段直接返回 `<font style="color:rgba(0, 0, 0, 0.55);">token ids</font>` 供训练引擎使用，以彻底避免二次编码问题。

5、在 Agentic RL 的环境适配与多粒度（动作/轨迹级）奖励管理方面，不同框架的灵活度差异显著：**verl** 目前基于状态机逻辑实现多轮交互，但仍局限于“工具调用”视角，流程写死且相对僵化，难以应对复杂多变或各 rollout 间不一致的真实环境交互；相比之下，**AReaL** 和 **slime** 的设计更为巧妙灵活，例如 slime 允许通过参数直接传入自定义的 rollout 工作流函数，从而更高效地适配多样化的外部环境与交互逻辑。

6、以 **AReaL** 为代表的成熟异步 RL 训练方案，核心采用**生产者-消费者模式**（推理引擎 rollout 生产数据，训练引擎消费数据），通过引入充当 replay buffer 的消息队列实现训推解耦与交替更新，有效消除了同步方案中的算力空泡（bubble）与资源闲置浪费。为防止长耗时任务导致数据过时，系统引入了 `<font style="color:rgba(0, 0, 0, 0.55);">staleness</font>`（陈旧度）参数（通常设为 1–2）：每条 rollout 轨迹均附带版本号，若其与最新模型权重的版本差超过该阈值便直接从队列丢弃，从而避免陈旧数据因分布偏离过大而被裁剪、失去训练梯度。

![生产者和消费者的关系模式借用 verl 中图](./img/94a0540cc11dfd2e.png)

7、为解决单纯异步训练难以消除的**长尾问题**所导致的资源浪费与效率低下，以 AReaL 为代表的主流异步 RL 框架引入了 **<mark>partial rollout</mark>**<mark> </mark>机制。其核心流程是在训练引擎完成更新并需要向推理引擎同步新权重时，直接**截断**当前正在进行的 rollout 任务并保留已生成的部分，暂停推理以完成新权重的广播更新（期间训练引擎仍不受影响地继续异步训练）；待权重更新完毕后，推理引擎再基于新策略继续完成剩余部分的 rollout，从而使被截断任务的轨迹呈现出“前半段由旧策略生成、后半段由新策略生成”的形态。

![partial rollout](./img/c4b5987b6a09f172.png)

---

## 本章小结：RL 基础设施设计决策顺序
搭建或评估一套 RL 基础设施，应严格遵循由底向上的六步决策顺序，切忌倒置：

1. **定显存与 Placement（5.2）**：显存紧先用 GRPO 砍 Critic；中小规模省卡用 Colocate（注意切换顺序），追求重叠与全异步用 Disaggregated。
2. **定权重同步路径（5.3）**：Colocate 优先 `from_tensor` 分桶 IPC handle，Disaggregated 用 `from_distributed` 或按需分片广播，动态扩缩容用 `from_disk`；每条轨迹必带版本号与行为 `log_prob`。
3. **正视训推不一致（5.4）**：坚持 token-in/token-out，常驻监控训推概率差与被裁比例，按需启用 IS/MIS、kernel 对齐或 MoE 路由重放。
4. **治理长尾与异步化（5.5）**：Agentic 多轮场景引入生产者—消费者、staleness 闸门与 partial rollout，并用有效保留比例 $q$ 验收净收益。
5. **打磨数据管道与加速（5.6）**：多轮用增量分词定 loss mask，超长序列用 Chunk-Scan 并行 GAE，投机解码同步更新 MTP draft，低精度须在训练侧先对齐（Unified FP8 / INT4 QAT）。
6. **多模态与框架选型（5.7–5.8）**：VLM 多轮必须维护推/训双链路状态；框架选型优先看 Agent Loop 可扩展性与升级 rebase 成本。

**贯穿全章的唯一验收口径**：不看生成吞吐，看**有效样本吞吐**——生成量先被保留比例 $a$ 与 $q$ 打折，再被训推差异的 clip/mask 打折，剩下的才是真正推动策略进步的学习信号。
