# 4-高性能推理与服务（Inference Infra）

大模型推理的核心瓶颈可以概括为“**Prefill 吃算力，Decode 吃显存带宽**”：

+ 在 **Prefill（预填充）** 阶段，模型像 SFT 训练时的 Teacher Forcing 一样，借助因果<u>下三角掩码</u>（Causal Mask）一次性并行前向处理整段 Prompt，集中完成全部位置的 KV Cache 构建并采样出第 1 个回复 token，因此属于计算密集型（Compute-Bound），直接决定首字延迟（TTFT），常通过 FlashAttention、Chunked Prefill 和 Prefix Cache 优化；
+ 随后进入 **Decode（解码）** 阶段，模型不再需要因果掩码，而是以自回归方式每次仅输入刚生成的 1 个 token，反复从 HBM 将整份模型权重与历史 KV Cache 搬运到 SRAM 计算注意力、追加新 KV 并采样下一个 token 直至输出 `<font style="color:rgba(0, 0, 0, 0.55);"><eos></font>`，由于每搬运一次全量数据仅产出 1 个 token，算术强度极低、GPU 算力严重空转，成为典型的显存带宽受限（Memory-Bound），直接决定字间延迟（TPOT/ITL）与生成速率（TPS），主要依赖 PagedAttention、Continuous Batching 和 Speculative Decoding 来缓解瓶颈。

正是因为两个阶段的硬件胃口截然相反，叠加高并发在线服务的显存容量与时限约束，推理系统的全部工程难题最终都收敛到**三个核心问题**上：

1. **算力与带宽的利用率**：把模型权重从 HBM 里读出来一次，到底能同时服务多少个 token？
2. **状态（KV Cache）的生命周期**：中间状态存放在哪里、占多大空间、能在多大程度上跨请求复用？
3. **请求执行的先后次序**：长短不一的请求同时涌入时，怎么排期才能既按时返回，又不浪费 GPU 算力？

---

本章按“先单机、后分布式、再落到框架与新形态”的顺序展开：

+ **4.1–4.5 节（单实例内）**：拆解请求生命周期、批处理与调度、KV Cache 管理、量化与推测解码（主要脉络对应 [bojieli《深入理解 AI Infra》第 8 章](https://bojieli.github.io/ai-infra-book/manuscripts/08-%E6%8E%A8%E7%90%86%E4%BC%98%E5%8C%96.html)）。
+ **4.6 节（多卡多机）**：深入分布式推理中的 PD/AF 分离、专家并行与共享 KV 池（主要脉络对应 [bojieli《深入理解 AI Infra》第 9 章](https://bojieli.github.io/ai-infra-book/manuscripts/09-%E5%88%86%E5%B8%83%E5%BC%8F%E6%8E%A8%E7%90%86.html)）。
+ **4.7–4.8 节（工程落点与前沿扩展）**：横向对比 SGLang、vLLM 与 NVIDIA Dynamo 的设计取舍，并进一步讨论多模态/TTS 这类“多阶段解码”如何打破传统单循环架构。

> **本章贯穿算例（基准环境速查）**  
为方便横向对比不同优化手段的真实账本，4.1–4.5 节统一使用同一套单卡基准配置：
>

| 维度 | 参数规格 |
| --- | --- |
| 模型 | **Qwen3-8B**（36 层、8 个 KV 头、头维 128、BF16 精度） |
| 硬件 | **单卡 RTX PRO 6000**（96 GB 显存、1792 GB/s 显存带宽、BF16 峰值算力 503.8 TFLOP/s） |
| 显存划分 | 模型权重约 **15.3 GiB**（其中每轮只读一次的矩阵权重 $D_w \approx 14.1$ GiB）；本实例为 KV Cache 与辅助缓冲预留 **12 GiB** |




---

## 4.1 请求生命周期与服务指标
> **本节核心问题**：为什么单条请求每秒只能吐出几十个 token，而同一张卡并发跑多条请求时总吞吐却能上千？评价推理系统好坏，为什么只看吞吐会踩坑？
>

### 4.1.1 核心瓶颈：显存带宽墙与系统级调度
把 GPU 想象成一位极快的厨师，显存（HBM）则是远处的冷库。生成阶段的每一步（decode），厨师都必须跑一趟冷库，把整本十几 GB 的菜谱（模型权重）搬回灶台，但只为了炒出一粒米（1 个 token）。真正耗时的不是“炒菜”（矩阵计算），而是“搬菜谱”（显存读取）——这就是典型的 **Memory-Bound（显存带宽受限）**。

正因如此，同一张卡上单条请求每秒只能吐出约 38 个 token，但只要把 16 条请求凑成一批，搬一次菜谱同时服务 16 位客人，整张卡的总吞吐就能跃升到约 583 token/s。

然而，推理系统不只是算子加速问题。每条请求的上下文长短不一、到达时间随机，排队等待和插队顺序会直接决定用户能不能按时拿到答案。因此，推理优化的本质是一个系统问题：**在给定时间限制内，返回更多正确的答案**。

### 4.1.2 一条请求的完整时间线：Prefill 与 Decode
一条请求进入服务后，会经历四个阶段：

1. **排队等待**：请求进入等待队列，等待调度器接纳并分配 KV 空间。
2. **Prefill（预填充）**：用户的输入 prompt 已经全部已知，所有输入 token 可以一次性并行计算，并逐层把生成的 K、V 写入 KV Cache。当最后一个输入 token 算完时，第一个输出 token 随之诞生。这一阶段计算量大、并行度高，属于 **Compute-Bound（算力受限）**。
3. **Decode（逐 token 解码）**：此后进入自回归循环——每一步把刚生成的 1 个 token 送回模型，读取整个历史上下文的 KV Cache，再算出下一个 token。对单条请求而言这一步严格串行，但不同请求之间可以合批并行。
4. **结束释放**：生成结束符（EOS）或达到长度上限，归还 KV 空间。

来看一组基准环境下的实测时间账（单条 2K 输入短请求，输出 256 个 token）：

+ 排队等待：0.1 s
+ Prefill 耗时：0.096 s（产出第 1 个 token）
+ Decode 耗时：剩余 255 个 token，每个约 26.5 ms

整条请求的总耗时为：

$T_{\mathrm{request} } = 0.1 + 0.096 + 255 \times 0.0265 = 6.95\ \mathrm{s}$

假设业务要求 7 s 内必须返回，这条请求刚好压线达标。但如果它在 decode 半途中，调度器插进来执行了另一条短请求的 prefill（耗时约 0.096 s），它的某一个输出间隔就会被拉长 0.096 s，总耗时涨到 **7.05 s**——计算量一分没多，仅仅因为执行顺序被打断，这条请求就超时失败了。**调度策略本身就是决定性能的核心变量，而不是无足轻重的实现细节。**

### 4.1.3 核心指标体系：TTFT、ITL、吞吐与 Goodput
设请求在时刻 $t_a$ 到达，共输出 $G$ 个 token，第 1 个和第 $G$ 个 token 的返回时刻分别为 $t_1$ 和 $t_G$：

$\mathrm{TTFT} = t_1 - t_a, \qquad \mathrm{ITL}_j = t_{j+1} - t_j, \qquad T_{\mathrm{request} } = \mathrm{TTFT} + \sum_{j=1}^{G-1}\mathrm{ITL}_j$

这三个指标分别对应三种不同的用户体验：

+ **TTFT（Time To First Token，首字延迟）**：决定用户发完问题后要盯着空白屏幕等多久。
+ **ITL（Inter-Token Latency，字间延迟）**：决定流式打字是否顺滑、有没有突然卡顿。
+ **总耗时（** $T_{\mathrm{request} }$**）**：决定完整答案何时可用（对 Agent 工具调用或非流式 API 尤为关键）。
+ **SLO（Service Level Objective）**：业务对以上三项划定的硬性时限。

必须区分**吞吐（Throughput）**和**单请求延迟（Latency）**是两套尺度：同样是 2K 上下文，单条请求独占时每步 26.26 ms，吞吐只有 ~38 token/s；16 条并发时每步 27.44 ms（单用户几乎感觉不到变慢），但每步同时吐出 16 个 token，系统总吞吐达到 ~583 token/s。

更进一步，**只统计“完成了多少请求”会严重美化现实**——如果系统生成了一堆超时或答错的答案，算力其实白费了。把**正确性**（ $Q_i \in \{0,1\}$）与**按期性**（ $D_i \in \{0,1\}$）同时纳入，才得到真正有业务意义的指标——**有效吞吐（Goodput）**：

$R_{\mathrm{good} } = \frac{\sum_i Q_i D_i}{T_{\mathrm{obs} } }$

其中 $T_{\mathrm{obs} }$ 为观察窗口时长。一组 16 请求、3 s 时限的检索实验直观揭示了“过载崩坏”现象：

+ 全程共生成 336 次回答，其中 294 次内容正确，但**同时满足按期返回的只有 155 次**（近一半正确答案死在超时上）。
+ 到达率 4 req/s 时，逐条串行接纳的 goodput 仅 **0.31 req/s**，开启连续批处理后提升到 **1.02 req/s**。
+ 当到达率继续推高到 16 req/s 时，goodput 不升反降，跌到 **0.60 req/s（−41%）**——过长的排队把本来能答对的请求全拖成了迟到回答。

> **工程结论**：上线前必须先测出 goodput 的拐点（开始掉头的到达率），再用**准入控制（Admission Control）**把系统接纳率死死压在拐点之下，宁可在入口直接拒绝多余流量，也不要让排队拖垮所有在途请求。
>

### 4.1.4 权衡与局限
+ **四指标的“不可能三角+1”**：压低 TTFT 需要让 prefill 优先插队；稳住 ITL 需要限制 prefill 打断；拉高吞吐需要攒大 batch；守住 goodput 需要在过载前果断拒流。任何只展示单一指标提升的“优化”，本质上都可能是在向另几个指标转嫁成本。
+ **固定长度测试的盲区**：压测时常把输出长度锁死（如固定 256 token）以便对齐工作量，但这会掩盖质量变化（例如量化后模型啰嗦了、答错了导致业务重试）。真实评估必须放开自然停止，同时看正确率、实际生成长度与重试次数。

---

## 4.2 批处理与请求调度
> **本节核心问题**：加大 batch 就能无限提吞吐吗？如何既让新请求随时补位、又防止长文本 prefill 把正在生成的用户卡住？CPU 调度太慢拖累 GPU 怎么办？
>

### 4.2.1 权重复用账：为什么加大 Batch 有天花板？
先看矩阵乘 $Y = XW$。当批大小（batch size）为 $b$ 时，输入 $X$ 有 $b$ 行，每读入一个权重元素（占 $s_w$ 字节），它就能同时和这 $b$ 行做乘加（每次乘加计 2 FLOPs）。只计权重读取时，**算术强度（每读 1 字节数据能做多少次计算）**为：

$I_{\mathrm{weight} } \approx \frac{2b}{s_w}$

BF16 精度下 $s_w = 2$ 字节，算术强度近似等于 $b$。也就是说，batch 增加到 16，同样读一遍权重所干的活就翻了 16 倍。

但现实里 GPU 每步不只读权重，还要读**每条请求各自的 KV Cache**。设每轮只读一次的矩阵权重为 $D_w$，每条请求的上下文长度为 $L$，每 token 的 KV 大小为 $k$，那么一轮 decode 的总读取量 $D(b,L)$ 与分摊到每个输出 token 上的读取量 $d(b,L)$ 分别是：

$D(b,L) = D_w + bLk, \qquad d(b,L) = \frac{D_w}{b} + Lk$

**一眼看懂这个公式**：

+ 权重项 $D_w / b$ 可以靠加大 $b$ 不断摊薄；
+ KV 项 $Lk$ 是每条请求私有的，**无论 batch 多大都摊薄不了**。

当整批 KV 的读取量首次追上权重读取量时，继续扩大 batch 的边际收益就会断崖式下跌。令 $bLk = D_w$，得到这个临界批大小 $b_{\mathrm{KV} }$：

$b_{\mathrm{KV} } = \left\lceil \frac{D_w}{Lk} \right\rceil$

代入基准模型 Qwen3-8B（ $D_w \approx 14.1$ GiB， $k = 144$ KiB/token）：

+ **2K 上下文**（每条 KV 288 MiB）： $b_{\mathrm{KV} } = \lceil 14438.4 / 288 \rceil = \mathbf{51}$；
+ **8K 上下文**（每条 KV 1152 MiB）： $b_{\mathrm{KV} } = \lceil 14438.4 / 1152 \rceil = \mathbf{13}$。

> **工程直觉**：上下文越长，KV 越快反客为主成为显存带宽大头；8K 场景下 batch 超过 13 后，再硬塞请求几乎已经压不低单 token 带宽成本了。
>

合上计算和访存两条腿，一轮 decode 耗时的理论下界由两者取大决定（ $F$ 为单 token 计算量， $P$ 为算力， $\beta$ 为有效带宽）：

$T_{\mathrm{step} } \approx \max\left(\frac{bF}{P},\ \frac{D_w + bLk}{\beta}\right)$

扩大 batch 的代价同样直观：2K 输入、256 输出场景下，batch 由 1 扩到 64，系统总吞吐由 **37 token/s** 飙升到 **1165 token/s**，但代价是 TTFT 被拖延到 **3.29 s**（原本 96 ms），平均 ITL 也涨到 **40 ms**（原本 27 ms）。

### 4.2.2 连续批处理与 Chunked Prefill
早期的**静态批处理（Static Batching）**像班车：凑满一车人同时发车，哪怕有人只坐一站就想下车（短请求早早输出 EOS），也必须陪着坐到终点站（长请求结束）才能统一清客，大量槽位白白空转。

**连续批处理（Continuous Batching）**改成了地铁模式：每执行完一轮迭代（每个 token 边界）就开一次门，完成的请求立刻下车，新请求马上补位上车。环节必须等整批最长请求结束才能释放资源的“木桶效应”！

**图 4-1：连续批处理的迭代级进出示意**

```mermaid
flowchart LR
    subgraph T1["迭代 t"]
        A1["请求 A：decode"]
        B1["请求 B：decode"]
    end
    subgraph T2["迭代 t+1"]
        A2["请求 A：decode"]
        C2["请求 C：新加入<br/>prefill 分块执行"]
    end
    subgraph T3["迭代 t+2"]
        C3["请求 C：decode"]
        D3["请求 D：新加入"]
    end
    B1 -->|"B 输出结束退出<br/>空位立即释放"| T2
    A2 -->|"A 完成退出<br/>D 补入空位"| T3
```

不过，<mark>连续批处理立刻带来了一个新副作用——</mark>**<mark>长 Prompt 插队卡顿</mark>**。如果刚上车的新请求带着几千个输入 token，一次性跑完它的 prefill 会霸占 GPU 几百毫秒，导致同车正在 decode 的老乘客集体卡死。四请求基准算例（每轮最多并发 2 条）把这一矛盾量化得清清楚楚：

| 调度策略 | 全部完成时间 | 最长输出间隔 | 直观体验 |
| :--- | :--- | :--- | :--- |
| 固定 batch | 约 870 ms | 约 26 ms | 丝滑但空转严重、总耗时最长 |
| 连续批处理 | 约 766 ms（−12%） | 约 376 ms（×14） | 总耗时最短，但插入 prefill 时老请求剧烈卡顿 |
| 连续 + 分块 prefill | 约 844 ms | 约 133 ms | 用少量总耗时换回可接受的平滑度 |


**分块 Prefill（Chunked Prefill）**的解法很朴素：把长 prompt 切成小块，每轮迭代只啃一小块，捎带着推进老请求的 decode。

但这里有一个容易踩的坑：**“同样的块大小，计算量并不一样！”**  
假设当前块包含 $c$ 个新 token，前面已有 $h$ 个历史 token，那么这 $c$ 个新 token 需要和历史及自身构成的注意力配对数是：

$N_{\mathrm{pair} } = ch + \frac{c(c+1)}{2}$

当块大小固定为 $c = 512$ 时：

+ 第 1 块（ $h=0$）：只需算 **131,328** 对注意力；
+ 最后一块（ $h=7680$）：要算 **4,063,488** 对，工作量是首块的 **31 倍**！

因此，现代调度器不再拍脑袋给一个固定块长，而是引入 **Token 预算（Token Budget）** 来限制每轮总工作量。六请求回放实验显示，每轮 token 上限由 512 放到 8192 时，新请求排队时间由 149 ms 压到不足 0.1 ms，但最长 ITL 同步恶化到 183 ms（原本 32 ms）。**正确定预算的顺序是倒推**：先根据业务允许的 ITL 上限算出单轮最长耗时，再结合当前上下文长度折算出本轮最多能塞多少新 token。

此外还要留意 **CUDA Graph 的离散化台阶**：假如引擎只预捕获了 16 行和 32 行两档计算图，那么 17–32 行一律会填充（padding）到 32 行去跑。把一轮工作量由 18 行削减到 17 行毫无提速效果，必须削到 16 行才能真正“掉档”省时间。

### 4.2.3 SGLang 的调度实现：Prefill 优先、撤回与零开销重叠
在 [SGLang 的 Scheduler 源码架构](https://github.com/zhaochenyang20/Awesome-ML-SYS-Tutorial/blob/main/sglang/scheduler/readme.md)中，上述调度逻辑被整理为四个清晰的队列对象：

+ `waiting_queue`：等待 prefill 的新请求，以及因显存不足被临时撤回的请求（每轮按 FCFS 或最长前缀匹配重排）。
+ `new_batch`：本轮准备执行 prefill/extend 的批次。
+ `running_batch`：正在 decode 中的活跃请求。
+ `cur_batch`：本轮最终送进 GPU 的批次。

SGLang 采用 **Prefill 优先策略**：只要有能凑出的 `new_batch` 就优先跑 prefill，否则跑 decode；超长请求超过 `chunked_prefill_size` 时，以 `chunked_req` 单独挂载，逐块算完再并入 `running_batch`。一旦 KV 显存池告急，`retract_decode` 会把部分在途请求撤回 `waiting_queue` 并释放其 KV，等空间腾出来再重新 prefill（这是 4.3 节“抢占”机制在调度层的直接入口）。

#### 消灭 CPU 气泡：为什么需要 Overlap Scheduling（零开销调度）？
在传统的串行调度循环里，GPU 算完一轮后必须等 CPU 做完 **Post Schedule**（把 token id 转回文本、检查是否遇到 EOS）和 **Pre Schedule**（为下一轮组装输入张量、准备采样元数据），才能启动下一轮计算。当 decode 一轮只需几毫秒时，CPU 干的这些杂活就会直接把 GPU 晾在一边，形成明显的“气泡（Bubble）”。

业界有两条路子来填补气泡：

1. **Multi-step Scheduling（多步调度）**：CPU 一次下达连续 $N$ 步指令，让 GPU 自己在显存里连跑 $N$ 步。缺点是失去灵活性——某条请求第 2 步就吐出结束符了，GPU 还得带着它空跑完剩下几步；高优先级新请求也得干等整个周期结束。
2. **Overlap Scheduling（SGLang 零开销重叠调度）**：保持单步调度的灵活性，但引入一块位于 GPU 上的 `FutureMap` 作为“占位符凭证”。

**图 4-2：Overlap Scheduling 用 FutureMap 隐藏 CPU 调度开销**

```mermaid
sequenceDiagram
    participant CPU as CPU 调度线程
    participant FM as GPU FutureMap（槽位表）
    participant GPU as GPU 计算流（Compute Stream）
    CPU->>GPU: 提交 Batch N 计算与采样
    Note over CPU,GPU: Batch N 在 GPU 上运行的同时，CPU 不等待结果
    CPU->>FM: 为 Batch N+1 预留槽位地址（符号占位）
    CPU->>GPU: 提前提交 Batch N+1（输入里填的是槽位地址）
    GPU->>FM: Batch N 采样完成，把真实 token 写入对应槽位
    GPU->>FM: Batch N+1 启动前先跑极小 resolve kernel<br/>原地把槽位地址替换成真实 token
    GPU->>GPU: 立刻执行 Batch N+1 forward（零气泡衔接）
```

整个过程利用了 CUDA Stream 的严格 FIFO 顺序：CPU 全程不碰真实 token 数据、不做耗时的 CPU-GPU 同步，Post Schedule $N$ 和 Pre Schedule $N+1$ 的时间被 GPU 计算 Batch $N+1$ 彻底遮盖，同时还保留了单步抢占和即时响应 EOS 的能力。配套的 `GenerationBatchResult` 则通过 `delay_sample_func` 延迟采样，并用 `copy_done` CUDA Event 异步标记数据回传完成。

> **顺带一问：为什么采样（Sampling）必须留在 GPU 上做？**  
假设 batch 为 256、词表大小 128,000，每步产出的 logits 张量体积高达 **65 MB**。如果搬回 CPU 采样，每一步都要把 65 MB 数据硬挤过 PCIe 总线；而留在 GPU 上只需要跑一个极小的采样 kernel，最后回传给 CPU 的只是 256 个整数（不到 **1 KB**）。
>

### 4.2.4 批不变性与确定性采样
一个常被忽略的工程现象是：**同一条请求，跟谁拼成同一个 batch，生成的答案可能会不一样。**

原因有二：其一，GPU 并行归约（reduction）时，batch 形状变化会改变浮点加法的累加顺序，微小舍入误差传到采样端就可能让输出分叉；其二，如果随机数按请求在 batch 里的下标位置提取，合批顺序一变，抽到的随机数也跟着变。

+ **批不变推理（Batch-Invariant Inference）**：要求同一输入无论拼进哪个 batch，输出都逐位一致——需要归约顺序与 batch 组成无关，且为每条请求分配独立随机种子并按输出位置派生随机数。
+ **确定性采样（Deterministic Sampling）**：在此基础上进一步要求相同输入与参数每次运行结果完全一致，这往往需要关闭“变长验证”等会动态改变计算形状的优化（见 4.5.5 节）。

这套机制的代价是放弃部分针对特定形状极致优化的融合 kernel 与吞吐红利，但换来的是**可复现性**——能把“数值计算 bug”和“调度并发 bug”干净地剥离开来，在需要严格核查 rollout 一致性的强化学习训练（第 5 章）里尤为关键。

### 4.2.5 权衡与局限
+ **Batch 扩容的双重天花板**：64 条 2K 请求跑一步 decode 后的 KV 已达 **35.7 GB**，在现实部署中，KV 显存容量往往比 $b_{\mathrm{KV} }$ 带宽拐点更早触顶。
+ **Prefill 优先 vs. Decode 优先**：Prefill 优先（SGLang 默认）对 TTFT 友好但容易拉大 ITL 抖动；Decode 优先正好相反。动态预算的分块 prefill 是目前最稳妥的折中方案。
+ **零开销调度的适用边界**：它只是“藏住”而不是“消除”了 CPU 调度时间。当 batch 很大、GPU 单步计算本身就远慢于 CPU 调度时，收益自然消失；当 batch 很小、单步只有几毫秒时，收益最大。代价是 CUDA Stream 与 FutureMap 带来的代码复杂度。

---

## 4.3 KV Cache 系统
> **本节核心问题**：为什么一张卡能并发多少请求，通常不是被算力卡死，而是被 KV 显存卡死？如何通过分页、前缀共享、多级存储把有限的显存榨干？遇到超长程 Agent 任务或推理 OOM 时，账该怎么算？
>

### 4.3.1 每 Token 的 KV 显存账本
单张 GPU 的显存总容量 $C$ 被分成四块： $M_w + M_{\mathrm{KV} } + M_a + M_u \le C$，分别对应常驻权重 $M_w$、去重后的物理 KV 块 $M_{\mathrm{KV} }$、前向激活与临时工作区 $M_a$，以及 CUDA Graph 重放等辅助缓冲 $M_u$。

权重是所有请求共享的固定开销，而 KV Cache 却随着每条请求的上下文线性膨胀，且在请求结束前必须随时可读。每增加 1 个 token，需要存下来的 KV 字节数完全由模型结构决定：

$k = 2 \times n_{\mathrm{layer} } \times h_{\mathrm{kv} } \times d_h \times b$

+ 系数 $2$：K（Key）和 V（Value）两份矩阵；
+ $n_{\mathrm{layer} }$：Transformer 层数；
+ $h_{\mathrm{kv} }$：KV 注意力头数（GQA 下远小于 Q 头数）；
+ $d_h$：每个头的维度；
+ $b$：单元素字节数（BF16 为 2 字节）。

代入 Qwen3-8B（36 层、8 个 KV 头、头维 128、BF16）：

$k = 2 \times 36 \times 8 \times 128 \times 2 = 147{,}456\ \mathrm{bytes} = \mathbf{144\ \mathrm{KiB/token} }$

由此立刻算出单条请求的显存占用：

+ **2K 上下文（2048 token）**： $2048 \times 144\ \mathrm{KiB} = \mathbf{288\ \mathrm{MiB} }$；
+ **8K 上下文（8192 token）**： $8192 \times 144\ \mathrm{KiB} = \mathbf{1152\ \mathrm{MiB} }$（1.125 GiB）。

**算并发上限时必须按“生成完毕”的口径预留**（每块 16 token，输出 256 token）：

+ 短请求（2048 + 256 = 2304 token）：占 **324 MiB**，12 GiB 空间最多同时放 **37 条**；
+ 长请求（8192 + 256 = 8448 token）：占 **1188 MiB**，12 GiB 空间最多只能放 **10 条**。

如果按 prefill 刚结束时的长度去估（288 MiB），会误以为能放 42 条短请求，结果跑到半路显存就会爆掉。

![](./img/78abb1de523dc353.png)

### 4.3.2 PagedAttention：像操作系统管内存一样管 KV
vLLM团队分析了推理时的内存浪费问题，认为推理中存在三种内存浪费

1. **Reservation**：由于不确定每个请求的输出长度，需要为每条请求预留`max_seq_len`的一整段连续显存，
2. **Internal Fragmentation**：在Static Batching策略下，一个请求提前结束时，尾部大片空间全程闲置；如果改成按需连续增长，撞上旁边请求占用的区域又不得不整段搬家。
3. **External Fragmentation**：由于KVCache是一个巨大的矩阵，且必须占用连续内存，操作系统如果只分配大的连续内存，势必有很多小的内存空间被浪费掉。

![](./img/2659f68cefc7bd2b.png)

vLLM团队认为，`Continuous Batching`可以部分解决 Internal Fragmentation 问题，但是Reservation和External Fragmentation的浪费仍然存在。因此他们提出了`Paged Attention`直接借用了操作系统的虚拟内存思想：<mark>把连续的序列切成固定大小的非连续</mark>**<mark>逻辑块</mark>**（每块存 $p$ 个 token），用一张块表（Block Table）记录逻辑块到物理块的映射，序列变长时随便找一块空闲物理块挂上去即可。

这样一来，每条请求的显存碎片被死死压在**最后一块未填满的尾部**，大幅显存利用率，吞吐量提升 2–4 倍。

另外，这一步看似只是「省显存」，也大大降低了跨请求**共享 KV** 的工程成本——把 KV 拆成可独立管理的小块后，多个请求才好「共享其中几块」（但前缀缓存本身并不必然依赖 PagedAttention）。

![](./img/5b14699b004db36b.png)

举个直观例子：4 条长度分别为 9、13、5、15 的请求，若按上限 16 整段预留，共分配 64 个 token 槽位，浪费 **22 个**；改用 $p=4$ 分页后，只需分配 52 个槽位，浪费骤降到 **10 个**。

> **概念辨析：PagedAttention 和 FlashAttention 不是替代关系**  
两者处于完全不同的层级：**PagedAttention** 管的是“状态怎么分配和寻址”（显存管理层），**FlashAttention** 管的是“拿到数据后怎么分块放进 SRAM 算注意力”（算子计算层），两者在现代推理引擎里是配合使用的。
>

### 4.3.3 前缀缓存 prefix Cache
分页消灭了“单条请求内部的浪费”，**前缀共享**则进一步消灭“多条请求之间的重复”。比如同一次 Agent 任务或并行采样里，16 条请求共用同一段长系统提示词和文档背景，完全没必要在显存里存 16 份一模一样的 KV。

![](./img/5d44ba06aecd2a24.png)

### 4.3.4 跨请求前缀复用
共享不仅限于“同时在跑的请求”，还可以跨越时间——把上一条请求算好的前缀 KV 留下来，让下一条请求直接跳过 prefill。

但前缀复用有一条铁律：**必须严格从头连续匹配**，且模型、位置编码、LoRA adapter 与状态格式完全一致。只要第 1 个 token 不一样（比如把动态时间戳放在了 System Prompt 最开头），后面哪怕一万字一字不差，也会彻底失去复用机会。**把稳定不变的 System Prompt 和工具定义排在最前面，动态内容放最后**，是零成本提升推理性能的最佳实践。

天然适合表达这种“前面共用、后面分叉”的数据结构，就是**前缀树（Radix Tree）**。

那么，把一段前缀缓存下来到底值不值？可以用一笔**期望时间账**衡量：设前缀再次被命中的概率为 $p_h$，重算耗时 $T_r$，从下级存储取回耗时 $T_f$，维护/写入耗时 $T_m$，则期望净节省时间为：

$V_h = p_h(T_r - T_f) - T_m$

代入 6144 token 前缀（864 MiB）在 RTX PRO 6000 上的实测：

+ 重算耗时 $T_r = 307.9\ \mathrm{ms}$；
+ 经 PCIe Gen5 x16 从主机内存取回 $T_f = 14.2\ \mathrm{ms}$，写入维护 $T_m = 14.2\ \mathrm{ms}$；
+ 令 $V_h > 0$，解得打平门槛只需 $p_h > 4.8\%$（若降级为 PCIe Gen4，门槛升至 **10.1%**）。

如果缓存空间紧张，应该优先留长前缀还是短前缀？答案是**长前缀更划算**：因为 prefill 的注意力计算量随长度超线性增长，单位显存换回的重算时间更高（1 个 6144 token 前缀单位收益 **0.154 ms/MiB**，高于 3 个 2048 token 前缀合计的 **0.140 ms/MiB**）。同时缓存池不能太小——12 轮 Agent 输入回放（共 19,556 token）中，6 GiB 池命中了 16,304 token，1 GiB 池直接零命中。

### 4.3.5 SGLang 的三级 KV 架构：RadixCache 与分页不是二选一
很多人容易把 vLLM 的 `PagedAttention` 和 SGLang 的 `RadixAttention` 当成互斥路线，其实两者解决的是不同层次的问题。[SGLang 的 KV Cache 源码](https://github.com/zhaochenyang20/Awesome-ML-SYS-Tutorial/blob/main/sglang/kvcache-code-walk-through/readme.md)清晰地把整个系统拆成了三层：

| 层级 | 核心组件 | 回答什么问题 | 具体职责 |
| --- | --- | --- | --- |
| **策略层** | `RadixCache`   （tree_cache） | 存什么、复用谁、淘汰谁 | 维护前缀树，匹配最长可复用前缀；节点带 `lock_ref` 引用计数与 LRU 时间戳 |
| **寻址层** | `ReqToTokenPool` | 怎么找 | `[请求数, 最大上下文长]` 映射表，记录每个 token 对应的物理槽位号（等价于页表） |
| **物理层** | `TokenToKVPool` | 存在哪 | 显存中真正存放 KV 张量的池，物理槽位无需连续（等价于物理页框） |


到 2025 年初，分页寻址与前缀复用**（Prefix Caching）**在 SGLang 和 vLLM 中都已经成了默认标配。

+ **RadixAttention**（SGLang 首创）：利用基数树（Radix Tree）自动识别并跨请求复用多轮对话、System Prompt、Few-shot 和树状思维链的公共前缀 KV Cache，直接跳过重复的 Prefill 计算。
+ **内容哈希块复用（APC）**：vLLM 基于 Token 块哈希值的自动前缀缓存匹配。



**图 4-3：RadixCache 前缀树与多请求共享结构**

```mermaid
graph TD
    R["根：空前缀"] --> P["公共前缀<br/>系统提示 + 工具定义<br/>只存一份，引用计数管理"]
    P --> H1["分支 A 的对话历史<br/>与 B 分叉后私有"]
    P --> H2["分支 B 的对话历史<br/>与 A 分叉后私有"]
    H1 --> L1["请求 A 私有后缀<br/>本轮新增 token"]
    H2 --> L2["请求 B 私有后缀<br/>本轮新增 token"]
    P -.->|"新请求命中公共前缀<br/>免去该段 prefill"| H1
```

这里有两个精妙的工程时序设计：

+ **延迟入树**：物理槽位在 Pre Schedule 阶段就分配好了，但把节点正式插入 `RadixCache` 是在 **Post Schedule** 阶段完成的——避免并发请求命中一段还没算完的“半成品 KV”。
+ **缓存感知调度**：`waiting_queue` 默认按**最长前缀匹配**排序，把命中率高的请求聚在一起先跑，进一步放大缓存局部性。

### 4.3.6 多级存储、共享池与取回经济学
当单卡 HBM 装不下所有历史对话的 KV 时，可以把视野扩展到整机与集群的四级存储金字塔（以每张 A100 分摊份额、取回 1 份 8K / 1.125 GiB 前缀为例）：

| 存储层级 | 每 GPU 可用容量 | 取回 8K 前缀耗时 | 传输路径 |
| --- | ---: | ---: | --- |
| **HBM（显存）** | ≤ 63.6 GB | **0 ms** | 已在 GPU 内 |
| **主机内存（DRAM）** | 256 GiB | **48.3 ms** | PCIe 4.0（25 GB/s） |
| **远端存储池** | 随节点数扩展 | **96.6 ms** | 网卡 + PCIe 两段串行 |
| **本地 SSD** | 3.84 TB | **170 ms** | 顺序读（7.1 GB/s） |
| _对照：A100 现场重算_ | — | **856 ms** | _Prefill 计算_ |


**图 4-4：KV 多级存储的命中、回填与准入下沉流向**

```mermaid
flowchart TD
    Q["会话恢复 / 请求到达<br/>需要某段前缀 KV"] --> H{"HBM 命中?"}
    H -->|是| USE["驻留本地显存<br/>连续 decode 期间不再远程读"]
    H -->|否| D{"主机内存命中?"}
    D -->|是| UP1["经 PCIe 回填 HBM"] --> USE
    D -->|否| S{"本地 SSD / 远端池命中?"}
    S -->|是| UP2["取回并逐层预加载<br/>与计算重叠"] --> USE
    S -->|否| RE["重算 prefill 生成 KV"]
    RE --> W["新 KV 先写入 HBM"]
    W --> ADM{"准入判断：已被复用过<br/>或多轮会话尚未结束?"}
    ADM -->|是| DOWN["下沉保存到内存 / SSD<br/>供后续请求复用"]
    ADM -->|否| DROP["不落盘<br/>请求结束即释放"]
```

看起来四级取回都比现场重算（856 ms）快得多，但真正落地时必须过四道关：

1. **留存时长账（** $C \ge rT$**）**：一张 A100 持续 prefill 产生 KV 的速率约 $r \approx 1.41$ GB/s。容量 $C$ 只能留住最近 $C/r$ 秒的 KV。对话场景 80% 的复用发生在 10 分钟内（需约 **846 GB**，必须下沉到 SSD）；企业 API 场景 80% 的复用在 10 秒内（仅需 **14.1 GB**，HBM 足够）。
2. **命中率天花板与 SSD 寿命**：[Mooncake 公开的一小时采样 trace](https://zhuanlan.zhihu.com/p/1711346141) 显示，LRU 策略下缓存由 1,000 块扩到 50,000 块（约 3.77 TB），命中率仅由 30% 升至 50%，哪怕容量无限上限也只有 51%（因为 10% 的热点块贡献了 77% 的复用）。此外，一块 1 DWPD 的 3.84 TB SSD 长期平均每秒只能写 **44.4 MB**，大约只有 **3.2%** 的新 KV 有资格落盘——写入前必须做**准入过滤**（只存已复用过的前缀或未结束的多轮会话）。
3. **带宽底线与一条禁令**：保存再取回要划算，需满足 $T_{\mathrm{write} } + k T_{\mathrm{read} } < k T_{\mathrm{recompute} }$。25 GB/s 网络下保存+取回共 96.6 ms，不到重算的 1/8，复用 1 次就回本；临界带宽恰为 KV 产生速率 $r \approx 1.41$ GB/s（如果只有 10 GbE 网卡，取回要 966 ms，还不如直接重算）。同时切记一条红线：**绝对不要每步 decode 都远程读 KV**——会话恢复时一次性取回驻留本地只需 48.3 ms，若 100 步 decode 每次都远程拉取，累计耗时高达 4.83 s。
4. **逐层流水与预取隐藏延迟**：命中前缀后，只算新增的 256 token 只需 30.9 ms；若先等整份 KV 读完再算要 79.2 ms；改成**逐层预加载**（算第 $i$ 层时预取第 $i+1$ 层）降到 49.2 ms；若再趁上一个 batch 执行时提前把前 14 层读进约 437 MB 的预读缓冲（ $S_{\mathrm{buf} } = B(T_{\mathrm{read} } - T_{\mathrm{new} })$），剩下所有读取都会被计算完全掩盖，总耗时直接回到 **30.9 ms**。配合队列感知预取（如 CachedAttention），ShareGPT 多轮回放命中率可达 **86%**（远高于 LRU 的 58% 与 FIFO 的 48%）。

跨实例共享时，系统通常采用**目录与对象分离**架构（目录管“缓存键 → 物理位置”，对象存原始 KV 字节，缓存键必须包含模型/adapter 版本、token 序列、位置索引与状态格式）。SGLang 的 HiCache、vLLM 的多级缓存路径与 LMCache 都是这一层的典型实现。

### 4.3.7 引擎侧的显存切分：`mem_fraction_static` 与三类 OOM
理论显存账落到推理引擎里，往往由一个看似不起眼的启动参数控制。以 [SGLang 的显存切分实现](https://github.com/zhaochenyang20/Awesome-ML-SYS-Tutorial/blob/main/sglang/kvcache-code-walk-through/mem-fraction-static.md)为例：引擎在加载权重前后各测一次可用显存（多卡取各 rank 最小值），记作 $M_{\mathrm{pre} }$ 与 $M_{\mathrm{post} }$，于是权重（含 LoRA 预分配）的真实占用为 $M_{\mathrm{pre} } - M_{\mathrm{post} }$。设静态池比例参数 `mem_fraction_static` 为 $y$，则留给 KV Cache 的空间是：

$M_{\mathrm{KV} } = y \cdot M_{\mathrm{pre} } - (M_{\mathrm{pre} } - M_{\mathrm{post} })$

**这是一个极易调反方向的参数！** 很多人一见 OOM 就条件反射把 `mem_fraction_static` 调小，但实际上必须先分清属于哪类 OOM：

| OOM 类型 | 触发原因与现象 | 正确的排查与调参方向 |
| --- | --- | --- |
| **启动期 KV 分配失败** | 静态区扣完权重后 $M_{\mathrm{KV} } \le 0$（例如 80 GB H100 跑 60 GB 模型： $y=0.7$ 时 $M_{\mathrm{KV} } \approx -5.4$ GB 直接报错， $y=0.85$ 时 $\approx +6.3$ GB 正常启动） | **调大 ** $y$；若同卡有其他进程拉低了 $M_{\mathrm{pre} }$，应先清理残留进程 |
| **运行期 Activation 挤爆** | 注意：KV 用完**不会**触发 OOM（超长请求会被 `retract` 回队列）；运行期 OOM 几乎都是前向激活峰值突破了动态区余量 | **调小 **$y$，给动态激活区让出空间 |
| **多模态 Encoder OOM** | 视觉/音频 Encoder 的显存不在上述公式账内，请求在到达语言模型（Thinker）之前就崩了（常表现为精度异常而非直观的 KV 报错） | 单独预留（如 `encoder_mem_reserve`），调 $y$ 无效 |


生产环境不应把 $y$ 写死成固定数字（如 H20 96 GB 上写死 0.7 勉强能跑，换一种卡型立刻失效），而应根据卡型和模型体积自动寻优；到了 4.8 节的多阶段服务里，单一比例更要升级为逐 stage 声明的显存预算账。

### 4.3.8 超长程 Agent 的 KV 账：窗口装不下时，失效比容量更致命
前面讨论的优化都隐含一个前提：**单条会话的上下文装得进模型的注意力窗口**。但在动辄运行 40–50 小时、数千轮交互的超长程 Agent 场景里，这个前提被彻底打破了——历史文本装不下，必须定期做**上下文裁剪（Compaction）**。而裁剪带来的是一次灾难性的 **KV 失效（Invalidation）**，任何多级缓存都救不了。

#### 1. 混合注意力架构如何把 512K 窗口塞进显存？
以 [dots3 模型笔记](https://github.com/zhaochenyang20/Awesome-ML-SYS-Tutorial/blob/main/sglang/dots3-note/readme.md) 为例：采用 **MLA（Multi-head Latent Attention）** 后，每 token 每层的 KV 字节数仅等于 `(kv_lora_rank + qk_rope_head_dim) × dtype`，与注意力头数彻底脱钩。dots3 共 46 层，由 **13 层 Full MLA + DSA（稀疏注意力）** 与 **33 层滑动窗口 MLA（SWA，窗口 513）** 混搭而成：

+ Full 层：1284 B/token（含 DSA index key 与量化 scale 132 B）；
+ SWA 层：2176 B/token，但因为窗口固定，按 page 对齐后总大小恒定，与序列长度无关。

单条请求打满 **512K 上下文**时的 KV 总账对比极其震撼：

| 架构对比（512K 满长单请求） | 单请求 KV 显存占用 |
| :--- | :--- |
| 标准 MHA（128 头 × 128 维） | **1472 GiB**（单机 8 卡都塞不下） |
| 46 层全 Full MLA + DSA | **28.8 GiB** |
| dots3 混合架构（13 Full + 33 SWA） | **8.19 GiB**（33 层 SWA 合计仅 40.6 MiB，占 0.5%） |


按 8×H200、静态池 0.87、BF16 权重 537 GiB（TP8/EP8 每卡 67.1 GiB）、Graph 与激活预留 8–12 GiB 折算，每卡余留 43–47 GiB 给 KV；在 DP-Attention 布局下（单条请求 KV 完整落在一个 rank 内），每卡大约能稳挂 **5 条 512K 满长请求**。

#### 2. 裁剪引发的周期性 Re-Prefill 成本
平时没有触发裁剪时，Agent 负载对前缀缓存极其友好：第 $i$ 轮 prompt 严格包含第 $i-1$ 轮，RadixCache 命中率逼近 100%，每轮只需 prefill 新增的约 3000 token。

但一旦窗口触顶、裁掉中间一段历史，后面所有 token 的位置编号都会整体前移。由于 RoPE 编码依赖绝对位置，**裁剪点之后的所有旧 KV 瞬间全部作废**，必须整段重新 prefill！

按 384K 窗口、每轮新增 3000 token、每次裁剪保留 75% 估算：

+ 约第 130 轮首次触发裁剪，此后**每 32 轮触发一次**；
+ 每次裁剪都要硬算约 **295K token 的 re-prefill**；
+ 摊薄到每一轮，平均 prefill 工作量由 3000 token 暴涨至约 **12,200 token（约 4.1 倍）**。

更反直觉的是这次 295K re-prefill 里的算力账：SWA 层只占 2.1%，DSA 主 attention 占 18.7%，而 **DSA Indexer（稀疏索引器）独占了 79.2%**——因为它要用低维头扫描全部历史来选 top-k，复杂度依然是 $O(L^2)$，只是系数较小。想给长程 re-prefill 做算子优化，第一刀必须砍在 Indexer 上，而不是主 attention。

部署这类长程任务时，常规参数也必须放宽：watchdog 与 warmup 超时需拉长到 **1800 s**（大额重算叠加 DeepEP all-to-all 极易触发误杀）、prefill 不进 CUDA Graph、decode graph 的最大 batch 按真实并发（如 32）而非默认值设置。对第 5 章强化学习的启示同样直接：Partial Rollout 能缓和轨迹间的长尾，却消不掉单条轨迹内的周期性失效重算；**前瞻式 Compact**（预判窗口将满、提前与生成重叠地完成裁剪重算）是值得关注的演进方向。

### 4.3.9 推理 OOM 诊断速查表
把显存问题按“静态权重”与“动态 KV/激活”两个战场整理为一份排障速查（与 4.3.7 节参数调优互补）：

| 显存瓶颈战场 | 典型触发信号 | 应对方案与常用超参 | 收益与代价 |
| --- | --- | --- | --- |
| **静态权重放不下** | 模型加载阶段即 OOM（经验判据：权重体积 $> 0.85 \times$ 单卡显存） | 权重量化 W4A16/AWQ（字节降至 BF16 的 1/4，见 4.4 节）；或启用张量并行（TP）切分权重 | TP 每层前向需做 2 次 AllReduce，跨节点切分时通信延迟会显著抬升 |
| **动态 KV / 激活撑爆** | 短请求正常，长请求涌入或调大最大长度后 KV 耗尽 / 激活 OOM | 开启 FP8 KV（单请求 KV 减半，见 4.4.2）；开启前缀缓存共享公共前缀；调低单步 token 预算（如 vLLM `max_num_batched_tokens` 经验区间 4096–8192）压低 prefill 激活峰值 | FP8 KV 可使 KV 并发容量近似翻倍（实际增幅取决于 KV 在总显存中的占比）；前缀共享只省公共部分，压缩单条私有 KV 必须靠 FP8 KV、MLA 或滑窗 |


> **一句话口诀**：静态不够靠**量化 + TP**；动态不够靠**降 token 预算 + FP8 KV**；有公共前缀开**前缀共享**，没公共前缀靠 **MLA/滑窗/KV 量化**。
>

### 4.3.10 权衡与局限
+ **块大小 ** $p$** 是三方拉锯**：块越小碎片上限（ $p-1$）越低，但块表更大、分配更频，且前缀共享只能在整块边界对齐。
+ **前缀复用强依赖负载**：多轮对话、Agent、RL 采样收益极大；一次性独立问答下 RadixCache 只剩管理开销。
+ **多级缓存切忌盲目堆盘**：命中率天花板由业务的复用时间分布决定，先采 trace 看复用间隔，再决定要不要买大 SSD。

---

## 4.4 量化（Quantization）
> **本节核心问题**：量化到底能省多少显存、提多少速？为什么有时候开了低精度反而变慢、甚至任务总耗时更长？
>

量化的动机分两层：

+ **容量层**：字节数少了，单卡能装更大的模型、并发更多请求；
+ **带宽层**：decode 受限于显存读取，读取字节减半，单步耗时理论上就能近似减半。

但天下没有免费的午餐，量化必须同时算清三笔账：**元数据账（有效位宽）、格式转换耗时账、精度损失与重试账**。

### 4.4.1 第一笔账：先算“有效位宽”，元数据不是零头
分组量化（Group-wise Quantization）会把权重切成小组，每组除了存低位宽编码，还要额外存 scale（缩放因子）和零点/最小值等元数据。

以 GGML 的 **Q2_K** 为例：每组 256 个权重，2-bit 编码本身占 64 字节，scale 等元数据却另占 **20 字节**，合计 84 字节。实际**有效位宽**为：

$\frac{84 \times 8}{256} = \mathbf{2.625\ \mathrm{bit} }$

元数据整整吃掉了 **24%** 的空间！位宽越低，元数据占比越夸张，只拿名义位宽估显存一定会系统性低估。一个极端案例：Qwen3-235B-A22B 的某个 Q2_K 变体占 **79.81 GiB**（其中元数据 15.37 GiB），放在 96 GB 统一内存的 Apple M2 Max（可用 81.41 GiB）里，装完刚好余下 1.60 GiB 塞进一条 8K BF16 KV；而另一个仅大出 2.16 GiB 的变体直接超限无法启动。

### 4.4.2 第二笔账：KV 量化——“省空间”不等于“省时间”
对 KV 做同样的分组量化（每 32 个 BF16 值原占 64 字节）：

+ **q8_0**（8-bit 码 + 2 字节 scale）：占 34 字节，有效位宽 **8.5 bit**；
+ **q4_0**（4-bit 码 + 2 字节 scale）：占 18 字节，有效位宽 **4.5 bit**。

一条 8K 上下文的 KV 占用随之骤降：

$M_{q8} = 1152 \times \frac{34}{64} = \mathbf{612\ \mathrm{MiB} }, \qquad M_{q4} = 1152 \times \frac{18}{64} = \mathbf{324\ \mathrm{MiB} }$

基准算例里 16 条独立长请求改用 q8_0 后总 KV 仅约 **9.86 GiB**，轻松装进 12 GiB 空间。可见**KV 量化与前缀共享是两条正交的扩容路线**：共享负责“去重复”，量化负责“瘦单身”。

但省了空间，速度一定会变快吗？未必！压缩 KV 读进计算单元后往往需要反量化/格式转换。设少读了 $\Delta D$ 字节、有效带宽 $\beta$、串行转换耗时 $T_c$，则净节省时间为：

$\Delta T = \frac{\Delta D}{\beta} - T_c$

以 8K 上下文 BF16 换 q8_0 为例：少读 540 MiB，按有效带宽 1.16 TB/s（峰值 65%）计算，访存省下 **0.487 ms**。如果转换只要 0.2 ms，净赚 0.287 ms；如果转换要 0.8 ms，反而净亏 **0.313 ms**！

**上下文越长，KV 量化越容易赚回来**：H100 上 Llama-3.1-8B 的拟合数据显示，FP8 比 BF16 多出 0.14 ms 的固定开销，但每 token 少花 $2 \times 10^{-5}$ ms，盈亏交点约在 **7000 token**——2K 时 FP8 反而更慢（6.63 vs. 6.53 ms），16K 时才真正反超（6.97 vs. 7.16 ms）。

### 4.4.3 第三笔账：质量评估必须逐项拆开，且算入重试成本
压完 KV 发现效果掉了，千万别急着把锅全甩给 KV 量化——切换量化后端时，往往连带着把 Q 的计算精度或归约方式一起改了。

一组 Qwen3-8B 的精细对照实验（权重保持 BF16，8 道长文档任务共 32 次自然生成）说明了一切：

+ **BF16 KV 基线**：答对 **28 次**；
+ **原版 FP8 实现**：答对 **26 次**；
+ **保留 FP8 KV，但把 Q 恢复为 BF16**：答对次数回到 **28 次**——但具体答错的题目与 BF16 基线并不重合！

这带来两点硬核教训：

1. 该实验的掉点主因其实在 **Q 的计算格式**，而非 KV 存储；而且总分打平不代表行为一致，评估必须**逐题比对**。
2. 质量下降会直接反噬耗时：在含失败重试的实验里，单次答错引发的重试多花了 **2.0 s 和 92 个 token**——跑得快但爱出错，端到端反而更慢，质量必须记进 4.1 节的 goodput 总账。

### 4.4.4 权重量化之外的扩容：权重卸载（Offloading）
除了压缩字节，还可以把部分层的权重暂存在主机内存（CPU RAM），算到哪层再搬哪层。但 decode 每一步都要重新搬运一遍，决定它成不成的是**每步搬运量与互联带宽的比值**：

+ Qwen3-8B 单层 FFN 权重 288 MiB，卸载 9 层共 2592 MiB（扣除预取缓冲净省 2304 MiB）；
+ 走 **PCIe Gen5 x16** 每步搬运需 **42.5 ms**，比 batch 1 整轮 decode（26.26 ms）还慢，完全掩盖不住；
+ 换到 **GH200 的 NVLink-C2C（450 GB/s）** 只需 **6.0 ms**，预取才能藏进计算里。

若想“先压缩再搬运”，还必须跨过解压吞吐门槛：压缩比 $r$、链路带宽 $B_{\mathrm{link} }$ 下，只有解压速度满足 $R_{\mathrm{dec} } > B_{\mathrm{link} }/(1-r)$ 才比直接传更快（如 96 MiB 压到 1/4 走 Gen5 时，解压需超过 **85.3 GB/s**）——链路越快，解压反而越容易拖后腿。

### 4.4.5 SGLang 的量化架构：三段钩子解耦算法与模型
量化方案层出不穷（FP8、INT8、W4AFp8、AWQ、GPTQ、FP4……），总不能每出一种新格式就把所有模型代码重写一遍。[SGLang 的量化架构](https://github.com/zhaochenyang20/Awesome-ML-SYS-Tutorial/blob/main/sglang/quantization/quantization_architecture.md)把一切方案收敛成了三个标准钩子（集中在 `srt/layers/quantization/`）：

| 生命周期钩子 | 触发时机 | 核心职责 |
| --- | --- | --- |
| `create_weights` | 模型初始化 | 为量化权重和 scale 参数预留张量占位 |
| `process_weights_after_loading` | 权重加载完毕后 | 把权重与 scale 重排成底层 kernel（如 CUTLASS/Marlin）最喜欢的内存布局 |
| `apply` | 每次前向计算 | 调度对应的量化 GEMM kernel 完成矩阵乘 |


外层由 `QuantizationConfig.get_quant_method()` 按层类型自动分发：例如 W4AFp8 方案中，普通线性层走 `Fp8LinearMethod`，MoE 层走 `W4AFp8MoEMethod`（每 128 元素共享 1 个 scale，调用 `cutlass_w4a8_moe`）。接入新量化算法只需写配置类与方法类并登记注册表，完全不动引擎核心。

### 4.4.6 主流量化方案横向速查
| 方案 | 作用对象 | 字节变化 | 核心收益 | 主要代价与风险 |
| --- | --- | --- | --- | --- |
| **FP8（W8A8）** | 权重 + 激活 | 2 → 1 byte/值 | 容量与带宽双减半，吃满 Tensor Core FP8 算力 | 固定开销较高，短上下文（&lt; ~7K）可能反而更慢 |
| **INT8 权重量化** | 权重 | 2 → 约 1 byte/值 | Decode 权重读取减半 | 激活保持高精度，收益限于权重访存 |
| **W4AFp8** | 权重 INT4 + 激活 FP8 | 权重约 0.5 byte/值 + 分组 scale | MoE 超大权重场景容量红利最大 | 依赖 CUTLASS 类定制 kernel 与复杂布局重排 |
| **AWQ / GPTQ** | 权重（预量化） | 4-bit 为主 + 分组 scale | 离线生态成熟、开箱即用 | 引擎只管加载执行，精度由离线量化质量决定 |
| **KV q8_0 / q4_0** | KV Cache | 有效 8.5 / 4.5 bit | 并发容量近似 ×1.9 / ×3.6 | 反量化耗时可能吃掉访存节省；需逐题验精度 |
| **Q2_K 类极低位宽** | 权重 | 有效 2.625 bit（含元数据） | 让单机强行塞下超大参数模型 | 元数据占 24%，精度掉点明显，仅限容量优先场景 |


+ 不同量化方案的详细介绍在[推理优化の模型压缩与量化](/AI%20Infra/4-%E9%AB%98%E6%80%A7%E8%83%BD%E6%8E%A8%E7%90%86%E4%B8%8E%E6%9C%8D%E5%8A%A1%EF%BC%88Inference%20Infra%EF%BC%89/%E6%8E%A8%E7%90%86%E4%BC%98%E5%8C%96%E3%81%AE%E6%A8%A1%E5%9E%8B%E5%8E%8B%E7%BC%A9%E4%B8%8E%E9%87%8F%E5%8C%96)

### 4.4.7 权衡与局限
+ **不要只盯位宽标签**：有效位宽、反量化耗时、质量与重试成本三笔账必须合算。
+ **叠加优化不一定线性相加**：基准综合算例中，若只给独立上下文开 q8_0 KV 却丢掉了前缀复用，prefill 耗时由 2.04 s 涨到 7.34 s，总耗时 14.55 s 反而是所有可行方案里最慢的。

---

## 4.5 推测解码（Speculative Decoding）
> **本节核心问题**：批处理靠“同时服务多人”摊薄权重读取，但单条请求的生成速度还是卡在“每步只吐 1 个 token”怎么办？推测解码如何在**数学上零损**的前提下把单请求跑快 2–3 倍？
>

### 4.5.1 草稿—验证—回退 与数学无损性
自回归生成慢，是因为每次搬一遍权重只敢往前走 1 步。

**推测解码**的思路非常像“实习生先起草，资深专家一眼批改”：

1. **起草（Draft）**：用极低成本的方式（小模型、多预测头或上下文查表）一口气猜出后面 $\gamma$ 个候选 token；
2. **单次并行验证（Verify）**：把这 $\gamma$ 个草稿 Token 和前缀拼起来，并行计算每个位置目标模型的概率分布。
3. **校验与接受（Accept）：**按顺序逐个比对草稿概率与目标概率；一旦某步被拒绝，停止继续接受后续草稿。
    1. 贪心解码：若目标模型在位置  $t$ 的最高概率 Token 就是  $x_t$，则接受；否则拒绝。
    2. 随机采样（投机采样，Temperature > 0）：计算接受概率： $\alpha_t = \min\!\left(1,\; \frac{p_t(x_t)}{q_t(x_t)}\right) \$  
抽取随机数  $u \sim \text{Uniform}(0, 1) \$。若  $u$ 小于  $\alpha_t$，则接受  $x_t$，继续检查  $x_{t+1}$；否则拒绝  $x_t$，停止向后校验。
4. **回退（Rollback）与重采样：**丢弃被拒 Token 及之后所有草稿与对应 KV Cache，并在拒绝位从调整后的残差分布采样 1 个新 Token。

![](./img/aa603eae696a2d9b.png)

### 4.5.2 加速比怎么算？为什么“并行验证”几乎白嫖？
统计平均每 token 耗时时，必须用**总时间除以总产出**（绝不能把各轮的 ms/token 简单求平均）：

$\bar{t}_{\mathrm{spec} } = \frac{\sum_r T_r}{\sum_r N_r}$

设草稿长度为 $\gamma$，每位独立接受概率为 $a$，由于第 $j$ 位能被接受的前提是前 $j-1$ 位全对，每轮期望产出的 token 数是一个等比数列求和（保底至少产出 1 个修正 token）：

$\mathbb{E}[N] = 1 + a + a^2 + \dots + a^\gamma = \frac{1 - a^{\gamma+1} }{1 - a}$

代入 $\gamma = 4$ 直观感受一下：

+ 接受率偏低（ $a = 1/4$）：每轮平均产出约 **1.33 个** token；
+ 接受率较高（ $a = 3/4$）：每轮平均产出约 **3.05 个** token。

**推测解码能成立的物理基石在于：验证 ** $\gamma$** 个位置几乎不增加 GPU 单步耗时！** 因为 decode 本身卡在显存带宽上，验证 4–8 个位置读的权重和 KV 跟普通 decode 几乎一模一样，多出来的矩阵计算只有约 65 GFLOP（约 **0.2 ms**），整轮耗时依然停留在 **26.26 ms** 左右（DFlash 实测验证 8 位中位耗时 15.2 ms，与同配置普通 decode 16.9 ms 几乎持平）。

于是期望加速比近似为：

$\mathrm{Speedup} \approx \frac{\mathbb{E}[N] \cdot t_{\mathrm{decode} } }{T_{\mathrm{draft} } + T_{\mathrm{verify} } }$

假设查表起草仅需 0.1 ms：即便接受率只有 $1/4$，每 token 均摊耗时也降至 **19.8 ms**；接受率达 $3/4$ 时更直接砍到 **8.64 ms**（远快于普通 decode 的 26.26 ms）——因为每轮保底产 1 个 token，草稿够便宜时几乎稳赚不赔。

### 4.5.3 五类主流草稿来源与取舍
| 草稿来源 | 生成方式 | 耗时与系统特征 |
| --- | --- | --- |
| **Prompt Lookup** | 直接在输入或历史输出里匹配重复片段 | 零额外权重，索引可跨请求分摊；适合代码编辑、摘要、RAG 引用 |
| **独立小模型串行   （Draft Model）** | 小模型逐个自回归生成 $\gamma$ 个草稿 | 需跑 $\gamma$ 次前向并行验证，猜对直接采纳，实现数学严格无损加速 |
| **并行草稿网络   （DFlash 类）** | 一次前向同时吐出整段草稿 | 同规模一次前向仅约 **3.57 ms**，但接受率通常低于串行小模型 |
| **EAGLE 类** | 把目标模型的中间隐状态喂给轻量预测头 | 与目标模型强耦合，需针对性微调适配 |
| **MTP 头** | 模型自带多 token 预测头 | 无独立草稿模型，需在预训练阶段联合训练 |


选串行还是并行草稿，要按总账比：如果两者每轮都能平均产出 3 个 token，串行均摊 $(14.28+26.26)/3 \approx \mathbf{13.5\ \mathrm{ms} }$，并行仅 $(3.57+26.26)/3 \approx \mathbf{9.9\ \mathrm{ms} }$；但如果并行草稿因质量稍弱导致平均产出跌到 2 个，均摊就会反弹到 **14.9 ms**，反而输给串行——**起草省下的时间被接受率下滑吃掉了**。

### 4.5.4 动态决定草稿长度与按置信度截断
草稿不是越长越好。第 $m$ 位草稿能派上用场的概率是前面所有位接受率的连乘 $\Delta N = \prod_{i=1}^m a_i$。把长度由 $m-1$ 加到 $m$，多花时间 $\Delta T$，只有当**边际成本低于当前平均成本**（ $\Delta T / \Delta N < T/N$）时才划算。

实测的边际递减非常陡峭：Qwen3-8B + DFlash 短提取任务（并发 1）下，普通 decode 耗时 90.0 ms，每轮 7 个草稿（K7）一口气降到 **30.6 ms**，但加码到 15 个草稿（K15）只再省了 1.2 ms（29.4 ms），还频繁出现只接 1 个、白算 14 个的浪费。同时还要考虑 4.2.2 节提到的 CUDA Graph 台阶（4 变 5 都在 8 行图内几乎白嫖，8 变 9 跳到 16 行图则开销突增）。

更精细的做法是像 **DSpark** 那样给草稿模型加一个**置信度头**，逐位预测接受率 $a_j$：CPU 先定每轮全局验证预算，GPU 执行时按连乘概率当场截断每条请求的验证长度。在 EP64/DP64 大并发对照中（Open-PerfectBlend），实际验证草稿数由 5.00 降到 3.2–4.4，省下约 **30%** 的验证计算，有效产出几乎不变（3.29 vs. 3.20）；每卡 60 并发时吞吐提 **5.4%**、96 并发时提 **11%**，但在 16 并发低负载下反而略降 **1.5%**（低负载时算力本来就闲着，省计算不值钱）。此外，变长验证会让每轮计算形状动态变化，与 4.2.4 节的**确定性采样天然互斥**。

### 4.5.5 权衡与局限
+ **只加速 Decode，不加速 Prefill**：输出越短收益越薄。基准综合算例中，若输出缩到 16 个 token，推测方案仅比共享前缀快 **0.08 s**。
+ **与大 Batch 是替代关系，而非叠加关系**：低并发时 GPU 算力空转，推测解码用闲置算力换低延迟，效果炸裂；高并发大 batch 下权重读取已经被摊得很薄，验证草稿反而要和正常请求抢算力和 KV，收益大幅收窄。
+ **额外显存与 RL 同步成本**：启用 DFlash 会让显存峰值多占约 **3.1 GiB**（挤占 KV 空间）；在 RL 场景下，草稿模型还需随策略更新同步刷新（第 5 章议题）。

---



当模型参数庞大（如 400B+ / 万亿级 MoE）或集群并发极高时，跨越单卡甚至跨越多机节点的系统架构。

+ **模型并行策略**：
    - **TP（张量并行）**：单机多卡内切分矩阵，通信最频繁（依赖 NVLink）。
    - **PP（流水线并行）**：跨机切分层数，解决跨节点带宽不足问题，但存在气泡（Bubble）。
    - **EP（专家并行）**：专为 DeepSeek 等大型 **MoE** 模型设计，将不同专家分散到不同卡上，依赖极高吞吐的 **All-to-All** 通信优化（如 **DeepEP**）。
    - **CP / SP（上下文/序列并行）**：超长上下文（100K~1M Tokens）场景下，跨卡切分序列长度（如 Ring Attention）。
+ **PD 分离架构（Prefill-Decode Disaggregation）**：
    - **核心逻辑**：将计算密集型的 **Prefill 实例** 与访存密集型的 **Decode 实例** 物理隔离、独立扩缩容，避免两者互相抢占算力与带宽（代表框架：**DistServe**、**Mooncake**、**NVIDIA Dynamo**、**vLLM/SGLang PD 分离**）。
    - **KV 传输引擎**：依赖 **Mooncake Transfer Engine**、**NIXL** 等基于 RDMA / GPUDirect / NVLink 的零拷贝点对点传输库，毫秒级将 Prefill 算好的 KV Cache 推送到 Decode 节点。
+ **AF 分离（Attention-FFN Disaggregation）**：更前沿的架构探索，针对 MoE 模型将显存敏感的 Attention 层与算力敏感的 FFN（专家）层分离部署。

## 4.6 分布式推理与 PD / AF 分离
> **本节核心问题**：单卡扛不住时，多卡多机该怎么切？为什么大家都说 PD 分离好，但在同构集群上盲目拆开反而吞吐更低？AF 分离和专家并行（EP）的坑又在哪里？
>

当模型参数庞大（如 400B+ / 万亿级 MoE）或集群并发极高时，单卡装不下模型或扛不住流量时，首要决策不是“堆几张卡”，而是**划定计算与状态的切分边界**——每个节点是全包整条请求，还是只干其中一段？边界一划错，后续再怎么扣单卡算子都补不回来。

### 4.6.1 分布式部署的四种组织范式
| 组织方式 | 计算如何分工 | 状态（权重/KV）如何分布 | 请求/数据迁移模式 |
| --- | --- | --- | --- |
| **单实例多卡（TP/PP/EP）** | 权重按张量、层或专家切分到多卡，全员协作跑完一条请求 | 权重分片常驻；KV 按注意力并行方式切分 | 请求不迁移，但每步需多卡集合通信同步 |
| **多完整副本   （Data Parallel）** | 每个实例独立跑完整流程，网关负载均衡分发 | 各副本独享完整权重、KV 与前缀缓存 | 仅入口分发，请求全程驻留单实例 |
| **PD 分离** | P 组专职 Prefill，D 组专职 Decode | 权重各存一份；KV 在 P→D 间按请求交接 | **每条请求恰好跨机交接 1 次 KV** |
| **AF 分离** | 注意力层与 FFN/专家层分开部署 | KV 留在注意力侧；每步把激活送去 FFN 再传回 | **每步、每层都要往返传输激活** |


多副本系统的稳定性有一条排队论底线：到达率 $\lambda$、单请求平均耗时 $d_r$、副本数 $n_r$，必须满足 $\lambda d_r < n_r$，否则队列会无限膨胀——这正是 4.1 节 goodput 崩坏在集群层面的数学对应。

### 4.6.2 PD 分离**（Prefill-Decode Disaggregation）**
![](./img/1202ee62a1be8741.png)

示例： P 节点算完后，必须把整份 KV 传给 D 节点，传输体积公式与 4.3.1 节同源：

$V_{\mathrm{KV} } = 2 n_{\mathrm{layer} } L h_{\mathrm{kv} } d_h b$

代入基准模型 8K 输入得 $V_{\mathrm{KV} } = \mathbf{1.125\ \mathrm{GiB} }$。按 25 GB/s 有效网络带宽需 **48.3 ms**，且交接完成前 P 节点不能释放——窗口期内两端合计占用 **2.25 GiB** 显存（逐层流水发送能把传输藏进 prefill 后半段，但消不掉双端同时驻留）。

**交接格式直接决定 PD 分离的生死**：

+ 若模型采用 **MLA**，只需传输压缩后的潜在状态 $V_{\mathrm{KV,MLA} } = n_{\mathrm{layer} } L (d_c + d_r) b$（ $d_c=512, d_r=64$ 时每 token 仅 68.6 KiB，8K 共 **549 MiB**，25 GB/s 下仅 **23.0 ms**，比 GQA 砍半），代价是 D 侧每步查询需多做约 2.05 GFLOP/token 的升维计算。
+ 反之，如果傻傻地把 MLA 展开成标准 GQA 的 K、V 再传，单 token 体积会膨胀到 **4.77 MiB（71 倍）**，网络直接瘫痪。

### 4.6.3 配比公式与“异构红利 vs. 同构陷阱”
PD 分离系统的整体吞吐，受限于 P 组产能、D 组产能与网络交接上限三者中的最弱一环：

$\mu_{\mathrm{PD} } = \min\left(\mu_P,\ \mu_D,\ \frac{B_{\mathrm{net} } }{V_{\mathrm{KV} } }\right)$

来看一组极其经典的 **8 卡对比算例**（8192 输入、1025 输出，A100 算力强、H20 显存带宽高；按保守口径 MFU 50%、MBU 60% 折算： $r_P(\mathrm{A100}) \approx 109{,}000$ token/s， $r_D(\mathrm{A100}) \approx 1.03$ token/ms， $r_D(\mathrm{H20}) \approx 2.07$ token/ms；25 GB/s 网络上限 21.5 req/s 不构成瓶颈）：

| 8 卡部署方案 | 系统完成吞吐 | 关键解读 |
| :--- | :--- | :--- |
| 异构共置（4 个双卡副本，各 1 A100 + 1 H20） | 约 3.02 req/s | 到达率 3.5 req/s 时队列持续积压 |
| **异构 PD：4×A100 做 P，4×H20 做 D** | **约 4.55 req/s（+51%）** | 算力卡干 Prefill、带宽卡干 Decode，两组产能精准配平 |
| 异构反配：4×H20 做 P，4×A100 做 D | 约 2.22 req/s | 用错卡，慢卡做 Prefill 直接拖垮全局 |
| 同构 PD：8×A100 拆成 4P + 4D | 约 2.83 req/s | **反而低于同构共置的 3.05 req/s！** |


> **为什么同构集群做 PD 分离，总吞吐反而更低？**  
这是结构性必然：共置部署时，每张卡的时间可以在 prefill 和 decode 之间像水流一样按需动态切分；强行拆成两组后，P 卡只能干 P、D 卡只能干 D，两组都必须各自留出余量才能配平波动，总 GPU 秒反而变多了。  
**那同构集群为什么还要做 PD 分离？** 买的不是吞吐，而是 **SLO 时限稳定性**——彻底杜绝长 prefill 插入打断在途 decode（算例中时限达标率由 **58% 跃升至 83%**）。
>

同时，负载形态会轻易改写胜负：如果平均输出长度缩短到 65 个 token，prefill 占比大增，D 组的带宽优势被稀释，异构 PD（6.33 req/s）对共置（5.84 req/s）的领先会缩水到只剩 **8.5%**。

### 4.6.5 AF 分离**（Attention-FFN Disaggregation）**
对于超大 MoE 模型，还有一种更细粒度的切法——**AF 分离（Attention 与 FFN/专家分离）**。但分离粒度一旦细化到“每层一步”，通信频率就会爆炸式放大：

+ Qwen3-235B-A22B（72 层）每步每侧传 8 KiB 激活，单步 72 次往返共 576 KiB、串行约 0.384 ms，乍看微不足道；
+ 但一条 1024 步的请求累计通信耗时高达 **393 ms**——是整请求 PD 交接（48.3 ms）的 **8.1 倍**、MLA 交接的 **17 倍**！一旦单步交接延迟超过临界值 $\alpha^* \approx 680\ \mu\mathrm{s}$，AF 反而比共置更慢。（注：MegaScale-Infer 曾在特定测试条件下报告 AF 分离 decode 吞吐达 TensorRT-LLM 的 1.90×，具体是否成立高度依赖互联延迟与负载条件。）

**冷热专家怎么放（CPU vs. GPU）？**  
这是 AF 的一个实用子问题（基于 KTransformers 实测，单专家权重约 36 MiB）：

+ 仅处理 1 个 token 时，CPU（AVX-512）算完只要 **1.46 ms**，而 GPU 要 **12.5 ms**（其中 11.1 ms 全花在把权重从主存搬上 GPU）；
+ 处理 128 个 token 时，AVX-512 涨到 22.2 ms 被 GPU 反超，但 Intel AMX 仍只需 **2.57 ms** 全程占优。
+ **盈亏交点**：AVX-512 约在每专家 **71–72 token**，AMX 约在 **689 token**。因此最佳实践是**热专家常驻 GPU，冷专家放 CPU**。不过批大小 $M$ 越大，被激活的期望专家数 $\mathbb{E}[U] = E[1 - (1 - K/E)^M]$ 越接近总专家数 $E$，能省下的显存也就越少。

**EP（专家并行）的天然偏斜与冗余副本**：  
哪怕路由完全均匀随机，EP256（每 token 选 8 专家）模拟中，最忙的那张卡调用量仍比均值高 **52%**，真实业务只会更偏。工业界标准解法是**给热点专家部署冗余副本 + 动态负载均衡（EPLB）**：如 DeepSeek 在 decode 阶段采用 EP144 并配 32 个冗余专家；V4.1 生产口径下 prefill 用 EP2–8、decode 用 EP64–128，经 EPLB 再平衡后负载不均衡度 `moe_lb` 可压到 **1.045–1.090**。

### 4.6.6 共享 KV 路由、池化交接与运维冷启动账
多实例配合共享 KV 池后，网关路由多了一道选择题：**把请求发给“本地刚好有缓存但正在排队的实例”，还是发给“完全空闲但要去远端拉缓存的实例”？**

首字延迟公式非常直观： $T_{\mathrm{first} } = \max(Q, R) + C$（ $Q$ 为排队时间， $R$ 为远端取回时间， $C$ 为剩余计算时间）。

+ 本地命中实例排队 250 ms + 计算 31 ms = **281 ms**；
+ 空闲实例全量重算要 907 ms，但经 200 GbE 远端拉取只需 **137 ms**——空闲加远端拉取反而胜出！
+ **尾延迟陷阱**：均值最优不等于 p99 最优。缓存命中率 95% 时，最慢的 1%（p99）依然掉在未命中的慢路径上；想让 p99 也走快路径，命中率必须冲破 **99%**。

此外，**PD 交接本身不适合绕道共享池**：直连 PD 只需传 1.125 GiB（48.3 ms），经共享池一写一读变成 2.25 GiB（96.6 ms），多吃一倍带宽却没换来更高的吞吐或达标率。共享池的真正价值在于**跨请求历史复用**与**故障恢复**，而非单次 PD 交接。

最后别忘了**运维冷启动与在线迁移账**：

+ **冷启动排空时间**： $T_{\mathrm{drain} } = \lambda T_s / (\mu - \lambda)$。若冷启动 $T_s = 300\ \mathrm{s}$、到达率 $\lambda = 3.5$、产能 $\mu = 4.55$，重启后约需 **43 s** 才能排空 35 条积压请求；如果 $\mu < \lambda$（如共置 3.02），积压将永远排不空，必须靠多副本或预热池兜底。
+ **在线弹性扩缩容**：迁移 41.1 GB 在途 KV（25 GB/s）只需约 1.65 s（加增量补传），而 TP4 扩 TP8 整套重构耗时约 9 s，大头其实花在软件拓扑重建而非数据搬运。

### 4.6.7 权衡与局限（含 DP Attention 辨析）
+ **PD 分离三要素**：异构硬件 + 阶段特征分化 + 输出足够长，缺一不可；同构集群默认优先“共置 + 分块 prefill”，仅在 SLO 严苛时用分离买稳定性。
+ **DP Attention 是与 PD/AF 正交的维度**：对于 MLA 这类只有 1 个 KV 头的模型，传统 TP 会把同一份 KV 在每张卡上傻傻复制 `tp_size` 份。[SGLang 的 DP Attention](https://github.com/zhaochenyang20/Awesome-ML-SYS-Tutorial/blob/main/sglang/dp-attention/readme.md) 让注意力层走数据并行（每卡只存自己那批请求的 KV），进入 MoE 层前再通过 all-gather 汇合，大批量解码吞吐最高可达 **1.9 倍**（仅适合大批量、KV 容量受限场景，低延迟小批量不适用）。

---

## 4.7 推理引擎对比：SGLang、vLLM
$\text{高性能推理引擎} =  \underbrace{\left( \mathcal{K}_{\text{Kernel} } \times \mathcal{Q}_{\text{Precision} } \right)}_{\text{① 硬件算子与数值表示} }  \times  \underbrace{\left( \mathcal{S}_{\text{Batching} } \times \mathcal{M}_{\text{PagedMem} } \right)}_{\text{② 运行时调度与内存} }  \times  \underbrace{\left( \mathcal{A}_{\text{Attention} } \times \mathcal{C}_{\text{Compression} } \right)}_{\text{③ 架构压缩与 KV 轻量化} }  \times  \underbrace{\mathcal{D}_{\text{Speculative} } }_{\text{④ 解码执行范式} }$

**SGLang** 与 **vLLM** 是单实例（可多卡）推理引擎

| 对比维度 | SGLang | vLLM |
| --- | --- | --- |
| **核心定位** | 调度、缓存、量化高度一体化的推理运行时（`srt`） | 推理引擎，以 PagedAttention 奠定行业标准 |
| **调度机制** | Prefill 优先 + 分块 prefill + `retract_decode`；**Overlap 零开销调度**用 FutureMap 消除 CPU 气泡 | 默认采用连续批处理与分块调度 |
| **KV 与前缀复用** | **RadixCache** 前缀树三级架构 + 分层缓存 **HiCache** | **PagedAttention** 分页分配 + 多级缓存与 **LMCache** 生态 |
| **注意力并行** | **DP Attention**：解决少 KV 头模型在 TP 下的 KV 复制浪费，大批量最高约 1.9× | 以传统 TP 为主 |
| **量化支持** | 三段钩子插件架构，覆盖 FP8/INT8/W4AFp8/FP4/AWQ/GPTQ/KV 量化 | 支持主流离线与在线量化格式 |
| **与 RL 训练的接口** | 原生支持 `online_update_weights`，训练侧可经 NCCL 广播热更新 rollout 权重（slime 选其作后端的关键） | 通常需借助权重文件或第三方桥接 |


**看懂这张表的三个要点**：

1. **SGLang 的核心竞争力在“调度与状态一体化”**：零开销调度挤干 CPU 气泡，RadixCache 把前缀复用抬成调度的一等公民，DP Attention 专治 MLA 模型的 KV 浪费，再加上原生 NCCL 热更新权重——每一刀都精准砍在 **Agent 多轮对话**与 **RL Rollout** 的真实痛点上。
2. **vLLM 是行业基建的奠基者**：它把 PagedAttention 与连续批处理变成了全行业默认配置，4.1–4.6 节的核心机制在两家引擎中几乎都已落地，选型差异更多落在生态兼容与特定负载的调优深度。

---

## 本章小结：推理系统优化的正确打开顺序
搭建或调优一套大模型推理服务时，最忌讳一上来就盲目上最复杂的分布式方案。请按以下**六步递进顺序**逐层榨干收益：

1. **定流量红线（4.1、4.6）**：先用 Goodput 和排队稳定性找到系统的过载拐点，用准入控制守住服务质量。
2. **理顺单机调度（4.2）**：用连续批处理填满空转槽位，用动态 token 预算的分块 prefill 稳住 ITL，用 CUDA Graph 与 Overlap 调度消灭 CPU 气泡。
3. **榨干 KV 容量（4.3）**：靠分页消除内部碎片，靠“稳定内容前置 + RadixCache”消除跨请求重复，再按业务复用分布决定是否引入多级缓存与长程裁剪对策。
4. **压缩单步字节（4.4）**：按有效位宽、反量化耗时、逐题精度三笔账理性选用权重量化与 KV 量化。
5. **压缩生成轮数（4.5）**：在低并发、长输出、强延迟敏感场景下，用推测解码把闲置算力换成单请求倍速。
6. **最后才动集群切分与多阶段架构（4.6–4.8）**：仅在异构硬件红利或严苛 SLO 隔离需求明确时启用 PD 分离；仅在多阶段计算范式显著分化时拆解单循环架构。

下一章我们将回到训练侧：本章打磨出来的调度、前缀缓存与权重热更新能力，正是强化学习（RL）训推一体系统中 Rollout 阶段的吞吐上限所在。

---

## 参考文献
+ [bojieli《深入理解 AI Infra》第 8 章 推理优化](https://bojieli.github.io/ai-infra-book/manuscripts/08-%E6%8E%A8%E7%90%86%E4%BC%98%E5%8C%96.html)（4.1–4.5 主干）
+ [bojieli《深入理解 AI Infra》第 9 章 分布式推理](https://bojieli.github.io/ai-infra-book/manuscripts/09-%E5%88%86%E5%B8%83%E5%BC%8F%E6%8E%A8%E7%90%86.html)（4.6 主干、4.3 机制六）
+ [Awesome-ML-SYS-Tutorial：SGLang Scheduler 走读](https://github.com/zhaochenyang20/Awesome-ML-SYS-Tutorial/blob/main/sglang/scheduler/readme.md)
+ [Awesome-ML-SYS-Tutorial：SGLang KV Cache 走读](https://github.com/zhaochenyang20/Awesome-ML-SYS-Tutorial/blob/main/sglang/kvcache-code-walk-through/readme.md)（已抓取正文约 375/470 行，尾部未读部分未引用；仓库标注 Pending Review）
+ [Awesome-ML-SYS-Tutorial：SGLang 量化架构](https://github.com/zhaochenyang20/Awesome-ML-SYS-Tutorial/blob/main/sglang/quantization/quantization_architecture.md)
+ [Awesome-ML-SYS-Tutorial：SGLang DP Attention](https://github.com/zhaochenyang20/Awesome-ML-SYS-Tutorial/blob/main/sglang/dp-attention/readme.md)（已抓取正文约 549/642 行）
+ [Awesome-ML-SYS-Tutorial：SGLang OOM 分析篇](https://github.com/zhaochenyang20/Awesome-ML-SYS-Tutorial/blob/main/sglang/kvcache-code-walk-through/mem-fraction-static.md)
+ [Awesome-ML-SYS-Tutorial：dots3-note](https://github.com/zhaochenyang20/Awesome-ML-SYS-Tutorial/blob/main/sglang/dots3-note/readme.md)
+ [Awesome-ML-SYS-Tutorial：SGLang Omni 设计篇](https://github.com/zhaochenyang20/Awesome-ML-SYS-Tutorial/blob/main/sglang/sglang-omni/why-sglang-omni.md)
+ [Awesome-ML-SYS-Tutorial：SGLang Omni TTS 优化篇](https://github.com/zhaochenyang20/Awesome-ML-SYS-Tutorial/blob/main/sglang/sglang-omni/tts-optimization-zh.md)
+ [Awesome-ML-SYS-Tutorial：NVIDIA Dynamo 使用笔记](https://github.com/zhaochenyang20/Awesome-ML-SYS-Tutorial/blob/main/sglang/nvidia-dynamo/dynamo.md)（仅索引级/操作级信息，正文未展开机制）
+ [Mooncake（知乎索引）](https://zhuanlan.zhihu.com/p/1711346141)（仅索引级引用，正文未展开；原文 403 未抓取）


