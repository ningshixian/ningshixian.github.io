# slime ✔

更新文章：

+ [在 RL 中实现全流程的 FP8 训练与采样，达成训推一致](https://zhuanlan.zhihu.com/p/1974681194017865986) - 2025-11-20 - Chayenne Zhao
+ [Support FSDP2 as A Training Backend for slime：引入 FSDP 作为 VLM RL 训练的新后端，降低学习曲线](https://zhuanlan.zhihu.com/p/1979141713449742500) - 2025-12-02 - Chayenne Zhao
+ [致敬 Kimi K2：基于 slime 的全流程 INT4 量化感知训练方案](https://zhuanlan.zhihu.com/p/1999403679393014924) - 2026-01-27 - Chayenne Zhao
+ [统一LLM 与 VLM 训练范式， 只需编写一套定制化的 rollout 函数，即可像训练 LLM 一样，轻松开启 VLM 的多轮强化学习（Multi-Turn Agentic RL）](https://zhuanlan.zhihu.com/p/1999486437280745217) - 2026-01-27 - Chayenne Zhao
+ [全面解决 RL 中的训推不一致问题](https://github.com/zhaochenyang20/Awesome-ML-SYS-Tutorial/blob/main/rlhf/slime/mismatch/blog-cn.md) - Chayenne Zhao



---

# 核心问题
近几年，大模型的异步强化学习（Async RL）与 Agentic RL 相继出现。Async RL 主要目标是打破传统 RL算法的“串行交互-更新”循环，实现高吞吐、可并行的 on-policy 学习。Agentic RL 则是为了解决传统 RL 智能体泛化能力弱、无法处理符号/语义任务、缺乏长期规划与工具使用能力等问题。

# slime的解决方案
> [Slime 框架深度解析：面向大规模RL的训推一体化实践](https://zhuanlan.zhihu.com/p/1921606246454239436)
>

简而言之，slime提供**了 Data Buffer **作为样本缓冲池隔离rollout过程（样本生成）和training过程（样本消费），支持并行采样 + 异步更新架构（Async RL核心）；并支持用户通过不同自定义程度的样本生成过程为多种RL训练过程提供数据，支持LLM 作为认知引擎 + 智能体操作系统环境探索（Agentic RL核心）。

## slime是什么
[**slime**](https://github.com/THUDM/slime) 是为 RL scaling 设计的 LLM post‑training 框架，<mark>其核心设计思路可概括为以下要点：</mark>

1. 使用 Megatron-LM 作为训练后端，SGLang 作为推理后端，提供高性能训练支持；
2. 采用 Ray 作为单控制器（Single Controller）进行调度，兼容训推一体化/分离 + 同步/异步
3. 单独维护的自定义数据接口，适应RL应用场景（如数学推理、工具调用、多轮交互）差异巨大

![](../img/6d789ea84e82b768.png)

另外，**slime** 不止是 RL 框架，

+ sft = 不启动 sglang，只启动 megatron，数据生成从先有文件里读取；
+ reject sampling = 启动 sglang，启动 megatron，数据由 sglang 生成，不进行参数更新；
+ eval = 启动 sglang，只上报 eval 结果。

他们都可以用 slime 的架构简单支持，复用同一套流程。

## 架构设计
slime 采用分离式架构，使用 Data Buffer 将 RLHF 训练流程分解为三个独立协作的模块：

+ **Training (Megatron): **负责主训练流程，尽量复用 Megatron 的 trainer，支持5D 并行（TP/PP/DP/CP/EP）；  
具体实现在[slime/backends/megatron_utils/](https://github.com/THUDM/slime/tree/261ecee700b30429ba2cf4d4c27e3fc7ae0a12c7/slime/backends/megatron_utils/)。
+ **Rollout (SGLang): **使用 SGLang 的 router 生成新数据（含 reward/verifier），router 依据缓存感知（cache-aware）原则进行负载均衡，再将请求分配给相应的 SGLang Engine；  
具体实现在[slime/ray/rollout.py](https://github.com/THUDM/slime/tree/261ecee700b30429ba2cf4d4c27e3fc7ae0a12c7/slime/ray/rollout.py)。
+ **Data Buffer: **管理数据流和自定义生成逻辑，可以说是 slime 最匠心独运的模块；`<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">Buffer</font>` 是一个 Ray Actor，它不仅维护了一个 rollout 数据集，还能加载自定义的 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">generate_rollout</font>` 方法，以实现灵活的 rollout 策略。通过 Ray 的远程调用，训练和推理模块可以与 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">Buffer</font>` 进行数据交互。  
具体实现在[slime/ray/buffer.py](https://github.com/THUDM/slime/tree/261ecee700b30429ba2cf4d4c27e3fc7ae0a12c7/slime/ray/buffer.py)。

![](../img/09ab5858e4504e0f.png)

基于前卫的设计，slime 的自由灵活让人非常清爽：

1. 资源调度自由：支持 co-locate 与 dis-aggregate 两种部署策略；在 rollout 和 training 上各自支持 DP/TP/PP/EP；具体实现见 `[<font style="color:rgb(9, 64, 142);background-color:rgb(248, 248, 250);">slime/ray/placement_group.py</font>](https://link.zhihu.com/?target=https%3A//github.com/THUDM/slime/tree/261ecee700b30429ba2cf4d4c27e3fc7ae0a12c7/slime/ray/placement_group.py)`
2. 训练方式自由：支持同步训练和异步训练两种模式；具体实现见 `[<font style="color:rgb(9, 64, 142);background-color:rgb(248, 248, 250);">slime/train.py</font>](https://link.zhihu.com/?target=https%3A//github.com/THUDM/slime/tree/261ecee700b30429ba2cf4d4c27e3fc7ae0a12c7/train.py)` 和 `[<font style="color:rgb(9, 64, 142);background-color:rgb(248, 248, 250);">slime/train_async.py</font>](https://link.zhihu.com/?target=https%3A//github.com/THUDM/slime/tree/261ecee700b30429ba2cf4d4c27e3fc7ae0a12c7/train_async.py)`；注意，后者需要在 dis-aggregate 架构下，使用 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">rollout_manager.async_generate</font>` 和 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">actor_model.async_train</font>` 进行训推分离的异步训练，rollout 始终领先 train 一个 step，也即 one-step off-policy；
3. 采样方式自由：支持用户自定义复杂的采样流程，包括[多轮工具调用](https://link.zhihu.com/?target=https%3A//github.com/THUDM/slime/tree/main/examples/search-r1)、奖励模型集成、自定义验证器等；具体实现见 `[<font style="color:rgb(9, 64, 142);background-color:rgb(248, 248, 250);">slime_plugins/rollout_buffer/</font>](https://link.zhihu.com/?target=https%3A//github.com/THUDM/slime/tree/261ecee700b30429ba2cf4d4c27e3fc7ae0a12c7/slime_plugins/rollout_buffer/)`。
4. 模型支持自由：支持 Dense 和 MoE 模型；具体脚本可参考 `[<font style="color:rgb(9, 64, 142);background-color:rgb(248, 248, 250);">slime/scripts/run-qwen3-4B.sh</font>](https://link.zhihu.com/?target=https%3A//github.com/THUDM/slime/tree/261ecee700b30429ba2cf4d4c27e3fc7ae0a12c7/scripts/run-qwen3-4B.sh)` 和 `[<font style="color:rgb(9, 64, 142);background-color:rgb(248, 248, 250);">slime/scripts/run-deepseek-r1.sh</font>](https://link.zhihu.com/?target=https%3A//github.com/THUDM/slime/tree/261ecee700b30429ba2cf4d4c27e3fc7ae0a12c7/scripts/run-deepseek-r1.sh)`。

### 整体控制流程
一张图可以总结整体的控制流程，细节将在后续章节中分析。

![](../img/e73f2145a0f19eef.png)

### Placement Group 组创建
Slime 使用 Ray 作为其资源细粒度调度的框架，以支持分离（separated）或统一（co-located）的资源放置策略。这是如何实现的呢？

首先，系统根据当前模式（`<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">train</font>` 或 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">debug</font>`）设定一个具名的 Placement Group (PG)。 - **Co-located 模式**: `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">rollout</font>` 和 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">actor</font>` (训练) 指向同一个 PG，实现资源共享。 - **Debug 模式**: `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">actor</font>` 或 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">rollout</font>` 可以独占一个 PG。这种设计非常巧妙，它允许我们隔离并调试复杂的 RL 系统中的某个组件（如 rollout），而无需启动整个系统。

Ray 的 Placement Group Scheduling 机制是实现这一点的关键。它通过分配逻辑上的**虚拟资源**来管理 GPU。例如，可以分配给 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">train group</font>` 中的每个 actor **0.8 个 GPU**，然后 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">rollout group</font>` 中的每个 engine 再要求 **0.2 个 GPU**。Ray 本身不限制 GPU 的实际使用，而是像一个“账本师傅”，按需进行逻辑分配。分配逻辑会先满足 0.8 的 GPU 需求，若第一张卡剩余 0.2，不足以再分配一个 0.8，则会转向下一张卡，直到满足所有训练 actor 的需求，每张卡上都留下 0.2 的“空闲”逻辑资源。当 rollout 引擎请求 0.2 个 GPU 时，它会恰好填满这些剩余的逻辑资源，从而实现 co-location。

![](../img/8d86c02327a2d9b4.png)

```python
# slime/ray/placement_group.py
def allocate_train_group(num_nodes, num_gpus_per_node, pg, debug_rollout_only):
    return RayTrainGroup(
        num_nodes=num_nodes,
        num_gpus_per_node=num_gpus_per_node,
        pg=pg,
        num_gpus_per_actor=0.8,  # 训练 Actor 请求 0.8 GPU
        debug_rollout_only=debug_rollout_only,
    )

# slime/ray/rollout.py
for i in range(num_engines):
        num_gpus = 0.2  # 推理引擎请求 0.2 GPU
        num_cpus = num_gpus

        scheduling_strategy = PlacementGroupSchedulingStrategy(
            placement_group=pg,
            placement_group_capture_child_tasks=True,
            placement_group_bundle_index=reordered_bundle_indices[i * num_gpu_per_engine],
        )

        rollout_engines.append(
            RolloutRayActor.options(
                num_cpus=num_cpus,
                num_gpus=num_gpus,
                scheduling_strategy=scheduling_strategy,
            ).remote(
                args,
                rank=i,
                data_buffer=data_buffer,
            )
        )
```

对于非 co-located 的情况，由于初始创建的 PG 就是分离的，actor 和 rollout 会自然地被调度到各自指定的 PG 上。

## 训练初始化
### Ray Train Group / Actor 初始化
理解这个逻辑可以分为三层：

1. **顶层 (**`**<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">RayTrainGroup</font>**`**)**: 负责 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">TrainRayActor</font>` 实例的创建、初始化和资源分配。它接收顶层指令（如 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">train.py</font>`），并将其广播到其管理的所有 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">TrainRayActor</font>` 实例。
2. **中层 (**`**<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">TrainRayActor</font>**`**)**: 作为分布式训练的基本执行单元，每个 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">TrainRayActor</font>` 负责一部分计算任务，并与 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">RolloutRayActor</font>` 建立连接以进行权重同步。
3. **底层 (Megatron-LM)**: 通过 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">megatron_utils</font>` 封装的核心训练逻辑。

`<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">RayTrainGroup</font>` 中的异步方法都使用 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">def</font>` 定义。这是因为在 Ray 中，调用 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">.remote()</font>` 方法会立即同步返回一个句柄对象（类似 Future），而真正的异步任务执行发生在后台。只有当显式调用 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">ray.get()</font>` 时，才会阻塞并获取结果。

`<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">TrainRayActor</font>` 中有几个有趣的设计点：

+ **权重管理**: 初始化时使用了与 [vLLM](https://zhida.zhihu.com/search?content_id=259589282&content_type=Article&match_order=1&q=vLLM&zhida_source=entity) 相同的 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">CuMemAllocator</font>`。这个分配器比 PyTorch 的默认管理更底层，支持通过标签（tag）定向地卸载（offload）或加载（onload）参数，这对于实现 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">sleep_mode</font>` 至关重要。  


```python
allocator = CuMemAllocator.get_instance() if self.args.offload else None

with allocator.use_memory_pool(tag="model") if allocator else nullcontext():
    (self.model, self.optimizer, self.opt_param_scheduler, loaded_rollout_id) = (
     megatron_utils.initialize_model_and_optimizer(args, with_optimizer=True))
     start_rollout_id = loaded_rollout_id + 1
```

+ **模型 On/Offload**: 接口与 vLLM 的 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">sleep</font>` 和 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">wake_up</font>` 对齐，可以灵活地将模型参数在 GPU 和 CPU 之间移动。

```python
def sleep(self, tags):
    assert self.args.offload
    assert "model" in tags
    with timer("sleep"):
        if isinstance(tags, str):
            tags = (tags,)

        clear_memory()
        print_memory(f"before offload model")

        self.update_cpu_params_dict()

        allocator = CuMemAllocator.get_instance()
        allocator.sleep(offload_tags=tags)

        clear_memory()
        print_memory(f"after offload model")

def wake_up(self, tags):
    assert self.args.offload
    with timer("wake_up"):
        clear_memory()
        print_memory("before wake_up model")

        if isinstance(tags, str):
            tags = (tags,)

        allocator = CuMemAllocator.get_instance()
        allocator.wake_up(tags)

        clear_memory()
        print_memory("after wake_up model")
```

### [Rollout Group](https://zhida.zhihu.com/search?content_id=259589282&content_type=Article&match_order=1&q=Rollout+Group&zhida_source=entity) / SGLang Engine 初始化
同样可以分为三层来理解：

1. **顶层 (**`**<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">RolloutGroup</font>**`**)**: 负责宏观的生命周期管理，包括启动 SGLang 负载均衡器、创建数据缓冲池以及实例化一组工作 Actor。
2. **中层 (**`**<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">RolloutRayActor</font>**`**)**: 作为面向 Ray 分布式环境的接口，封装了核心的 SGLang 推理引擎。
3. **底层 (**`**<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">SglangEngine</font>**`**)**: 包含了 SGLang 的具体实现，负责实际的文本生成任务。

`<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">RolloutGroup</font>` 的初始化核心职责包括：

1. **启动 Router (**`**<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">start_router</font>**`**)**: 通过 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">multiprocessing.Process</font>` 启动一个独立的 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">sglang_router</font>` 进程。这个路由器作为负载均衡器，接收推理请求并分发给后端的 SGLang 服务，实现了请求提交与实际推理的解耦。
2. **创建 **[**Buffer Actor**](https://zhida.zhihu.com/search?content_id=259589282&content_type=Article&match_order=1&q=Buffer+Actor&zhida_source=entity): 创建一个中心化的 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">Buffer</font>` Actor，负责管理整个数据流的生命周期：生成 prompts、接收生成结果、存储数据供训练 Actor 获取。
3. **创建 Rollout Engines (**`**<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">create_rollout_engines</font>**`**)**: 这是初始化的核心。它会创建一个 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">RolloutRayActor</font>` 集群，并为每个引擎精心分配网络端口（HTTP、NCCL 等），这对于跨节点分布式推理至关重要。
4. **创建 Lock Actor**: 创建一个简单的分布式锁 Actor，用于在权重更新时防止数据竞争，确保 rollout 引擎不会使用不一致的模型参数。

### 模型与参数同步
### 模型同步初始化
`<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">TrainRayActor</font>` 的 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">init</font>` 方法最终调用 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">megatron_utils</font>` 来完成分布式环境和模型的初始化。

1. **分布式环境初始化**: `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">megatron_utils.init(args)</font>` 会初始化 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">torch.distributed</font>`，并设置 Megatron-LM 的模型并行/流水线并行组（MPU）。
2. **分词器串行加载**: 为了避免多个 rank 同时读写 [Hugging Face](https://zhida.zhihu.com/search?content_id=259589282&content_type=Article&match_order=1&q=Hugging+Face&zhida_source=entity) 缓存目录导致文件损坏，配置和分词器采用串行加载（rank by rank）的方式。
3. `**<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">模型和优化器初始化</font>**``<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">: 使用</font>`CuMemAllocator`<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">上下文管理器，为后续的显存卸载（sleep）功能打下基础。 模型初始化遵循 Megatron-PAI 的实践，直接提供</font>`GPTModel`<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">的</font>`model_provider`，减少盲目魔改，增强生态兼容性。
4. **Reference Model 初始化**: 加载与主模型相同的初始权重，但在训练中保持不变，作为计算 KL 散度的基准。同样支持卸载到 CPU 以节省显存。  


### 参数同步连接
权重同步相关的代码（转换、通信协议、连接建立）在大规模框架中通常占很大比重。Slime 的处理方式非常值得学习。

顶层调用 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">ray.get(actor_model.async_init_weight_update_connections(rollout_generator))</font>` 显式地将训练和推理模块连接起来。

```python
# 文件: slime/ray/ppo_actor.py
class RayTrainGroup:
    def async_init_weight_update_connections(self, rollout):
        self.rollout = rollout
        # 1. 设置数据缓冲区
        ray.get([actor.set_data_buffer.remote(rollout.data_buffer) for actor in self._actor_handlers])

        # 2. 获取并同步并行化配置
        actor_parallel_configs = ray.get([actor.get_parallel_config.remote() for actor in self._actor_handlers])
        # ... (聚合配置信息) ...
        ray.get(rollout.async_set_parallel_config(parallel_config))

        # 3. 触发真正的连接建立
        return [
            actor.connect_rollout_engines.remote(
                rollout.rollout_engines,
                rollout.rollout_engine_lock,
            )
            for actor in self._actor_handlers
        ]
```

在执行层，根据 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">actor</font>` 和 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">rollout</font>` 是否 co-located，采用两种不同策略建立通信组：

+ **策略1: Co-located (CUDA IPC)**: 当训练和推理 Actor 在同一批 GPU 上时，为每个 SGLang 引擎创建一个只包含同 GPU 训练 Actor 的 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">torch.distributed</font>` 通信组。后端使用 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">nccl</font>`，它会自动选择最高效的 CUDA IPC 进行 GPU 显存间的直接数据拷贝，避免了网络开销。
+ **策略2: Distributed (TCP/NCCL)**: 当 Actor 分布在不同机器时，由 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">TrainRayActor</font>` 的 rank 0 作为主节点，广播其 IP 和端口。所有 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">TrainRayActor</font>` 和 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">RolloutRayActor</font>` 加入这个新的通信组，最终建立一个跨节点的、基于 TCP 的 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">torch.distributed</font>` 通信组。

由于所有 Megatron 权重最终都转换为 HF 格式供 rollout 侧消费，这里不涉及复杂的权重 resharding 操作。

## 训练主流程
所有初始化和配置工作都是为了训练能够高效稳定地运行。主流程核心包括：**样本生成** -> **模型训练** -> **权重更新**。

### 训练流程 — 生成样本
`<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">RolloutGroup</font>` 将生成任务代理给 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">Buffer</font>` Actor。

```python
# 文件: slime/ray/rollout.py
class RolloutGroup:
    def async_generate(self, rollout_id, evaluation=False):
        return self.data_buffer.generate.remote(rollout_id, evaluation=evaluation)
```

`<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">Buffer</font>` Actor 负责编排整个流程。它会动态加载用户指定的 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">generate_rollout</font>` 函数，这使得数据生成逻辑完全可插拔，为实现复杂的 Agentic 逻辑提供了极大的灵活性。

```python
# 文件: slime/rollout/sglang_example.py
async def generate_rollout_async(args, rollout_id, data_buffer):
    # 1. 从 Buffer 获取 Prompts
    samples = await data_buffer.get_samples(sampling_batch_size * args.n_samples_per_prompt)

    # 2. 异步提交生成和 RM 评估任务
    for sample in samples:
        state.pendings.add(
            asyncio.create_task(
                generate_and_rm(...)
            )
        )

    # 3. 异步收集结果
    while len(data) < target_data_size:
        done, state.pendings = await asyncio.wait(state.pendings, return_when=asyncio.FIRST_COMPLETED)
        for task in done:
            sample = task.result()
            # ... (处理 sample)
            data.append(sample)

    return data
```

这种以模型为中心、高度灵活的设计，非常适合 Agent 时代的需求，避免了厚重框架对模型自主探索的限制。一个巧妙之处在于，我们可以只启动 rollout 部分来独立调试生成策略，极大地提升了开发和迁移效率。

**数据流: **`**<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">Rollout</font>**`** -> **`**<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">Buffer</font>**`** -> **`**<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">Train</font>**`

![](../img/b4945dd276e08bb5.png)

Rollout 过程产生的经验（`<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">Sample</font>` dataclass）被转换为标准的 Python 字典格式（`<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">train_data</font>`），存储在 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">Buffer</font>` 中，通过 Ray 对象存储高效地传输给训练 Actor。

### 训练流程 — 模型训练
![](../img/16b3fe461a077062.png)

1. **获取数据**: `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">TrainRayActor</font>` 的 rank 0 从 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">Buffer</font>` 获取数据，然后通过 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">dist.broadcast_object_list</font>` 广播给所有其他 rank。
2. **数据分片**: 每个 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">TrainRayActor</font>` 根据其数据并行（DP）排名对接收到的数据进行切分。
3. **存入本地存储**: 切分后的数据存入一个名为 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">LOCAL_STORAGE</font>` 的进程内全局字典中，后续的 log probs, values, rewards 等中间结果也存储于此。
4. **计算 Reference Log Probs**: 使用参考模型（`<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">self.ref</font>`）进行一次前向传播，计算并存储 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">ref_log_probs</font>` 到 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">LOCAL_STORAGE</font>`。
5. **计算 Actor Log Probs**: 使用主策略模型（`<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">self.model</font>`）进行一次前向传播，计算并存储 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">log_probs</font>`。
6. **计算优势函数 (Advantage)**: 从 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">LOCAL_STORAGE</font>` 中取出 log probs 和 rewards，计算 KL 散度，并根据 GRPO（或 PPO）公式计算 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">advantages</font>` 和 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">returns</font>`，再存回 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">LOCAL_STORAGE</font>`。
7. **执行训练步骤**: 使用计算出的 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">advantages</font>`，调用 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">megatron_utils.train</font>` 来执行一个或多个优化步骤（前向传播计算 loss -> 反向传播 -> 梯度裁剪 -> 参数更新）。

**核心 Loss 计算细节**:

+ **Policy Loss**: 实现了标准的 PPO clip loss，并支持 DAPO 的 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">clip_higher</font>` 和 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">Dual-Clip</font>` 变体。
+ **Entropy Loss**: 由于张量并行（TP）会将词表切分，这里借助 Megatron Core 的 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">fused_vocab_parallel_cross_entropy</font>` 来高效、正确地计算交叉熵。
+ **Context Parallelism (CP) Loss**: 这是实现上最复杂的部分。当一个序列被切分到多个 GPU 上时（CP），计算序列的平均损失需要全局信息（如序列总长度），代码中通过精细的 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">loss_mask</font>` chunk 计算来处理这一问题，确保 loss 被正确归一化。

### 训练流程 — 权重同步
训练完成后，需要将更新后的权重同步到 SGLang 推理引擎。

![](../img/ece9282f1eebd508.png)

![](../img/f9cd54ac40758d82.png)

**路径一：分布式 (TCP/NCCL)**

1. **暂停推理 & 准备参数**: 训练 Actor 的 rank 0 通过 Ray 调用，暂停所有 SGLang 引擎的生成任务。
2. **重组权重 & 转换为 HF 格式**:
+ 使用 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">all_gather</font>` 收集参数分片，得到完整的参数。
+ 移除词表 padding。
+ 在指定 rank 上将 Megatron 格式的权重转换为 SGLang 能识别的 Hugging Face 格式。
1. **广播权重**: 在之前建立的 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">_model_update_groups</font>` 通信组内，由 rank 0 使用 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">dist.broadcast</font>` 将转换好的权重数据块广播给所有 SGLang 引擎。

**路径二：Co-located (CUDA IPC)**

1. **加载并对齐参数**: 将 CPU 上的权重加载到其源 rank 的 GPU 上，并通过内部广播（如在 PP group 内）确保所有训练 Actor 都有完整的参数。
2. **重组权重 & 转换**: 流程与分布式类似，但操作对象是已在 GPU 上的权重。
3. **发送 IPC 句柄**:
+ 将转换好的权重序列化，获取一个指向 GPU 显存的轻量级 IPC 句柄。
+ 在 IPC 通信组内收集所有句柄。
+ 主进程通过 Ray Actor 调用，将 IPC 句柄列表发送给 SGLang 引擎。SGLang 接收后直接从对应的显存地址读取数据，完成更新，效率极高。



## 深入浅出 slime RL 框架的优雅设计与源码
本章参考 [@Chayenne Zhao](https://www.zhihu.com/people/0e4e351e33e0be0d692d34fb6fe1b601) 大佬的[《深入浅出 slime RL 框架的优雅设计与源码》](https://zhuanlan.zhihu.com/p/1946402397409740613)。建议配合代码全文阅读。

> 下文会结合源码讲解，需要注意：虽然执行层的函数都带有 `async` 修饰，但是同步训练和异步训练都使用了同一套接口： `async_train, async_generate` 和 `async_update_weights` 。同步和异步训练的区别在于 `ray.get()` 的调用时机。
>

### 代码结构
```plain
slime/
├── slime/                          # 核心框架代码
│   ├── ray/                        # Ray 分布式组件
│   │   ├── actor_group.py          # 训练 Actor 管理
│   │   ├── rollout.py              # 推理 Actor 管理
│   │   ├── buffer.py               # 数据缓冲区
│   │   └── placement_group.py      # 资源分配
│   ├── backends/                   # 后端引擎集成
│   │   ├── megatron_utils/         # Megatron 训练后端
│   │   └── sglang_utils/           # SGLang 推理后端
│   └── utils/                      # 工具函数
├── slime_plugins/                  # 插件和扩展
│   ├── rollout_buffer/             # 自定义生成插件
│   └── models/                     # 模型适配
├── scripts/                        # 参考启动脚本
│   └── models/                     # 各模型配置
├── examples/                       # 参考使用示例
├── docs/                           # 详细文档
├── train.py                        # 同步训练入口
└── train_async.py                  # 异步训练入口
```

具体来说：

+ `<font style="background-color:rgba(129, 139, 152, 0.12);">scripts/</font>`：用于启动 Ray 集群与提交训练作业；示例脚本会选择 `<font style="background-color:rgba(129, 139, 152, 0.12);">train.py</font>` 或 `<font style="background-color:rgba(129, 139, 152, 0.12);">train_async.py</font>`，比如：`<font style="background-color:rgba(129, 139, 152, 0.12);">slime/scripts/run-qwen3-4B.sh</font>`、`<font style="background-color:rgba(129, 139, 152, 0.12);">slime/scripts/run-deepseek-r1.sh</font>`。
+ `<font style="background-color:rgba(129, 139, 152, 0.12);">train.py</font>` / `<font style="background-color:rgba(129, 139, 152, 0.12);">train_async.py</font>`：训练入口，创建 `<font style="background-color:rgba(129, 139, 152, 0.12);">PlacementGroup</font>` 分配 GPU → 创建 `<font style="background-color:rgba(129, 139, 152, 0.12);">actor_group</font>`（训练）与 `<font style="background-color:rgba(129, 139, 152, 0.12);">rollout_manager</font>`（推理）→ 进入训练循环，同步模式逐步执行；异步模式通过 `<font style="background-color:rgba(129, 139, 152, 0.12);">rollout_manager.async_generate()</font>` 与 `<font style="background-color:rgba(129, 139, 152, 0.12);">ray.get()</font>` 交错以并行化。
+ `<font style="background-color:rgba(129, 139, 152, 0.12);">slime/ray/</font>`：分布式编排与资源管理，具体包括：`<font style="background-color:rgba(129, 139, 152, 0.12);">placement_group.py</font>`：基于 Ray Placement Group 的 GPU 资源分配与打包，`<font style="background-color:rgba(129, 139, 152, 0.12);">actor_group.py</font>`：训练 Actor 组管理，暴露 `<font style="background-color:rgba(129, 139, 152, 0.12);">async_init/async_train/async_update_weights</font>` 等接口，`<font style="background-color:rgba(129, 139, 152, 0.12);">rollout.py</font>`：Rollout Actor（SGLang 引擎容器）、推理服务路由、权重接收，`<font style="background-color:rgba(129, 139, 152, 0.12);">buffer.py</font>`：数据缓冲、样本批次组织、与 Rollout/Training 的中间桥梁。
+ `<font style="background-color:rgba(129, 139, 152, 0.12);">slime/backends/</font>`：后端引擎适配，具体包括：`<font style="background-color:rgba(129, 139, 152, 0.12);">megatron_utils/</font>`：训练后端（优化器、权重更新、与分布式通信集成），`<font style="background-color:rgba(129, 139, 152, 0.12);">sglang_utils/</font>`：推理后端（包装 SGLang、批处理生成、引擎生命周期管理）。
+ `<font style="background-color:rgba(129, 139, 152, 0.12);">slime_plugins/</font>`：可插拔扩展，具体包括：`<font style="background-color:rgba(129, 139, 152, 0.12);">rollout_buffer/</font>`：通过 HTTP/OpenAI 接口等外部联动的自定义轨迹生成器体系；`<font style="background-color:rgba(129, 139, 152, 0.12);">models/</font>`：不同模型族的小适配层。
+ `<font style="background-color:rgba(129, 139, 152, 0.12);">examples/</font>`：一些复现其他工作的例子，比如 `<font style="background-color:rgba(129, 139, 152, 0.12);">examples/search-r1/</font>` 展示多轮对话 + 工具调用的生成与训练串联方式。
+ `<font style="background-color:rgba(129, 139, 152, 0.12);">docs/</font>`：说明文档与用法指南，包含模型使用、SFT、AMD 等平台适配与调优手册。

**串联关系**

1. 脚本层（`<font style="background-color:rgba(129, 139, 152, 0.12);">scripts/</font>`）：启动 Ray → 提交job → 选择 `<font style="background-color:rgba(129, 139, 152, 0.12);">train.py</font>` 或 `<font style="background-color:rgba(129, 139, 152, 0.12);">train_async.py</font>` 并传入参数
2. 入口层（`<font style="background-color:rgba(129, 139, 152, 0.12);">train*.py</font>`）：`<font style="background-color:rgba(129, 139, 152, 0.12);">create_placement_groups(args)</font>` 分配/映射 GPU；`<font style="background-color:rgba(129, 139, 152, 0.12);">create_actor_group(args, pgs["actor"])</font>` 构建训练 Actor 组；`<font style="background-color:rgba(129, 139, 152, 0.12);">create_rollout_manager(args, pgs["rollout"])</font>` 构建推理与数据生成管理器
3. 执行层（`<font style="background-color:rgba(129, 139, 152, 0.12);">ray/</font>` + `<font style="background-color:rgba(129, 139, 152, 0.12);">backends/</font>`）：训练：`<font style="background-color:rgba(129, 139, 152, 0.12);">actor_group.async_train(...)</font>` → Megatron 优化/梯度计算；生成：`<font style="background-color:rgba(129, 139, 152, 0.12);">rollout_manager.async_generate(...)</font>` → SGLang 批量推理；同步：`<font style="background-color:rgba(129, 139, 152, 0.12);">actor_group.async_update_weights()</font>` → 将训练权重推送到推理引擎
4. 数据流（`<font style="background-color:rgba(129, 139, 152, 0.12);">buffer.py</font>` + 插件）：`<font style="background-color:rgba(129, 139, 152, 0.12);">Buffer</font>` 负责抽样/拼批/调用自定义生成（`<font style="background-color:rgba(129, 139, 152, 0.12);">slime_plugins/rollout_buffer/</font>`）→ 返回训练可用样本

注意，虽然执行层的函数都带有 `<font style="background-color:rgba(129, 139, 152, 0.12);">async</font>` 修饰，但是同步训练和异步训练都使用了同一套 `<font style="background-color:rgba(129, 139, 152, 0.12);">async_train, async_generate</font>` 和 `<font style="background-color:rgba(129, 139, 152, 0.12);">async_update_weights</font>` 接口。同步和异步训练的区别在于 `<font style="background-color:rgba(129, 139, 152, 0.12);">ray.get()</font>` 的调用时机。通过以上链路，slime 将脚本 → 入口 → 分布式执行 → 数据/权重流自然地串起来，实现高效可扩展的 RL 后训练。

接下来，我们进入每部分的具体代码，对于架构图中的重要函数进行逐一解析。

### Data Buffer  
![](../img/01c2545361b6280a.png)
以 [RLVR](https://zhida.zhihu.com/search?content_id=264574434&content_type=Article&match_order=1&q=RLVR&zhida_source=entity) 的训练流程为例：Data Buffer 作为一个缓冲池，接收 RolloutManager 产出的样本（包括reward），在训练阶段时 Training Manager 只需要往 Data Buffer 中根据需要取数据即可。

![](../img/69321abd25f051a0.png)

#### 核心类：Sample
Data Buffer 中存储有状态样本 Sample 类定义如下，单个 Sample 管理了提示词、响应、奖励、样本状态、生成的中间结果等：

| Field | Type | 目的 |
| :--- | :--- | :--- |
| prompt | str or list[dict] | 输入提示（文本或多模态） |
| response | str | 生成的响应文本 |
| label | str | 真实标签（可选） |
| status | Sample.Status | 生成状态枚举 |
| tokens | list[int] | 提示 + 响应的token ID |
| response_length | int | 生成的响应文本长度 |
| reward | float | 奖励模型中的奖励分数 |
| loss_mask | list[int] | 控制训练过程中哪些 token 参与损失计算；它是一个整数列表，其中 1 表示该 token 需要计算损失，0 表示该 token 被屏蔽不参与损失计算。（有工具调用或者多轮使用等场景比较重要） |
| rollout_log_probs | list[float] | 生成阶段产生的对数概率 |


其中 Sample 类定义了四种状态：`<font style="background-color:rgb(248, 248, 250);">PENDING</font>`、`<font style="background-color:rgb(248, 248, 250);">COMPLETED</font>`、`<font style="background-color:rgb(248, 248, 250);">TRUNCATED</font>`、`<font style="background-color:rgb(248, 248, 250);">ABORTED</font>`，其中值得注意的是`<font style="background-color:rgb(248, 248, 250);">TRUNCATED</font>`状态主要是为了标记被截断的样本，`<font style="background-color:rgb(248, 248, 250);">ABORTED</font>`能够支持**Partial Rollout**，将生成至一半的 Sample 存储下来留作下次使用；

> **Partial Rollout：**在动态采样过程中，大量请求可能会被提前中止（abort），造成计算资源浪费。通过启用 `<font style="color:rgb(83, 88, 97);background-color:rgb(248, 248, 250);">--partial-rollout</font>` 参数，可以将这些生成到一半的样本缓存起来，在下一个 Rollout 阶段继续生成，从而提升性能。  
还可以通过 `<font style="color:rgb(83, 88, 97);background-color:rgb(248, 248, 250);">--buffer-filter-path</font>` 自定义从缓存中提取数据的策略。默认策略是 `<font style="color:rgb(83, 88, 97);background-color:rgb(248, 248, 250);">pop_first</font>`，即按先进先出的顺序提取所需数量的样本。
>



<mark>Sample 的生命周期：</mark>

![](../img/b6c1c3f473582d1d.png)

`<font style="background-color:rgb(248, 248, 250);">slime.rollout.sglang_rollout.generate_rollout_async</font>` 函数通过以下关键步骤协调样本的生成：

1. **数据源 **：从配置的数据源（ 默认为`<font style="background-color:rgb(248, 248, 250);">RolloutDataSourceWithBuffer</font>` 类型）中检索 prompt
2. **任务提交 **：通过 `<font style="background-color:rgb(248, 248, 250);">submit_generate_tasks</font>` 创建异步生成任务
3. **并行生成 **：多个 `<font style="background-color:rgb(248, 248, 250);">generate_and_rm</font>` 协程并发处理样本（生成response、计算reward）
4. **奖励计算 **：每个样本都由配置的奖励打分器进行评分
5. **状态管理 **：样本标记为 `<font style="background-color:rgb(248, 248, 250);">COMPLETED</font>`、`<font style="background-color:rgb(248, 248, 250);">TRUNCATED</font>` 或 `<font style="background-color:rgb(248, 248, 250);">ABORTED</font>`

另外，生成过程状态：包括用于并发控制的信号量和采样参数（如温度和最大响应长度）也需要管理，使用`<font style="background-color:rgb(248, 248, 250);">GenerateState</font>` 单例管理。



### 支持自定义样本生成逻辑/reward计算逻辑
单批次样本构造的核心逻辑包括：样本生成和奖励计算（参考以下代码核心逻辑），样本生成默认调用sglang的generate，奖励计算调用async_rm（其中集成了math、dapo等基本的奖励和远程奖励计算方案）。

```python
async def generate_and_rm(
    args: Namespace,
    sample: Union[Sample, list[Sample]],
    sampling_params: dict[str, Any],
    evaluation: bool = False,
) -> Union[Sample, list[Sample]]:
    # For samples with existing response, check if they're complete
    if sample.status == Sample.Status.COMPLETED or sample.status == Sample.Status.TRUNCATED:
        assert sample.response is not None
        if not args.group_rm:
            assert sample.reward is not None
        return sample

    state = GenerateState(args)

    # generate
    async with state.semaphore:
        if state.aborted:
            sample.status = Sample.Status.ABORTED
            return sample

        if args.custom_generate_function_path is not None:
            custom_generate_func = load_function(args.custom_generate_function_path)
            sample = await custom_generate_func(args, sample, sampling_params)
        else:
            sample = await generate(args, sample, sampling_params)

    # for the rm that need the whole group, we will not do the rm here
    if args.group_rm:
        return sample

    # multi samples
    if isinstance(sample, list):
        samples = sample
        if any([sample.status == Sample.Status.ABORTED for sample in samples]):
            return samples

        # for multi agent system, the reward of some sample is calculated during generation.
        samples_need_reward = [sample for sample in samples if sample.reward is None]
        rewards = await batched_async_rm(args, samples_need_reward)
        for sample, reward in zip(samples_need_reward, rewards):
            sample.reward = reward
        return samples
    else:
        if sample.status == Sample.Status.ABORTED:
            return sample

        sample.reward = await async_rm(args, sample)

    return sample

async def async_rm(args, sample: Sample, **kwargs):
    if args.custom_rm_path is not None:
        rm_function = load_function(args.custom_rm_path)
        return await rm_function(args, sample, **kwargs)

    rm_type = args.rm_type
    response = sample.response
    label = sample.label
    if rm_type.startswith("boxed_"):
        response = extract_boxed_answer(response) or ""
        rm_type = rm_type[len("boxed_") :]

    # This function is intended for remote or time-consuming reward model evaluation.
    # Implement the actual logic as needed.
    if rm_type == "remote_rm":
        return await remote_rm(args, sample)
    elif rm_type == "deepscaler":
        return get_deepscaler_rule_based_reward(response, label)
    elif rm_type == "dapo":
        return compute_score_dapo(response, label)
    elif rm_type == "math":
        return 1 if grade_answer_verl(response, label) else 0
    elif rm_type == "f1":
        return f1_score(response, label)[0]
    else:
        raise NotImplementedError(f"Rule-based RM for {type} is not implemented.")
```

这两部分slime均开放了自定义扩展方法，用于实现更加灵活的场景，例如：可以通过改造生成多轮trajectory+环境交互/目标达成reward分数来实现Agentic RL：

+ 在一些情况下，我们可能需要替换样本的生成逻辑，例如需要将调用单次推理服务改造为调用多次服务构造多轮对话。那么使用 `<font style="background-color:rgb(248, 248, 250);">--custom-generate-function-path</font>` 进行替换即可，一个最简化版单次服务调用实现如下：

```python
async def generate(args, sample: Sample, sampling_params) -> Sample:
    global TOKENIZER
    if TOKENIZER is None:
        TOKENIZER = AutoTokenizer.from_pretrained(args.hf_checkpoint, trust_remote_code=True)

    # send request to router
    output = await post(
        f"http://{args.sglang_router_ip}:{args.sglang_router_port}/generate",
        {
            "text": sample.prompt,
            "sampling_params": sampling_params,
        }
    )

    prompt_tokens_ids = TOKENIZER(sample.prompt, add_special_tokens=False)["input_ids"]
    response_token_ids = TOKENIZER(output["text"], add_special_tokens=False)["input_ids"]

    # set sample
    sample.tokens = prompt_tokens_ids + response_token_ids
    sample.response_length = len(response_token_ids)
    sample.truncated = output["meta_info"]["finish_reason"]["type"] == "length"
    sample.response = output["text"]
    sample.aborted = output["meta_info"]["finish_reason"]["type"] == "abort"

    return sample
```

另外，reward的计算逻辑也经常需要变化，那么使用 `<font style="background-color:rgb(248, 248, 250);">--custom-rm-path</font>` 进行替换即可。



### 支持自定义 generate_rollout 函数
框架默认提供的rollout函数封装了完整的RL同步/异步数据生成+reward计算流程，会使用 slime/rollout/sglang_rollout.py 中的 `<font style="background-color:rgb(248, 248, 250);">generate_rollout</font>` 函数进行基于 sglang 的异步（asyncio）数据生成（实际调用了`<font style="background-color:rgb(248, 248, 250);">generate_rollout_async</font>`，同步/异步都使用这个流程）。

当需要支持那些更加复杂的场景（例如自定义 rollout 调度）时，slime 支持更加灵活的自定义 `<font style="background-color:rgb(248, 248, 250);">generate_rollout</font>` 函数。这个能力支持使用者能够根据自己的场景自定义喂给训练阶段的数据生成方式和准备完成信号。

+ 可以通过 `<font style="background-color:rgb(248, 248, 250);">--rollout-function-path</font>` 参数，完全替换 sglang_rollout.py 中的 `<font style="background-color:rgb(248, 248, 250);">generate_rollout</font>`，只需要保证 `<font style="background-color:rgb(248, 248, 250);">--rollout-function-path</font>` 传入的函数签名满足：

```python
def generate_rollout(args, rollout_id, data_buffer, evaluation=False) -> list[list[Sample]]:
    """
    Args:
        args: 整个 slime 运行使用的 args
        rollout_id: int, 对应的是当前是第几次数据生成，用作保证续训时的数据顺序；
        data_buffer: slime 中全局唯一的数据 buffer；
        evaluation: bool, 是否是当做 evaluation 使用；也可以通过 --eval-function-path 单独配置 eval 的函数；
    
    Returns:
        list[list[Sample]]: a list of list of samples generated by the rollout
    """
    ...
return samples
```

## 强化学习案例分析
### 同步/异步RLVR
同步/异步RLVR的rollout方式都一致，都使用了默认`<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">generate_rollout</font>`方法

![](../img/9661b3ceeb31a067.png)

其中调用的核心方法 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">generate_rollout_async</font>`的主要逻辑为：

![](../img/ddf93f6e44ea5528.png)  


1. 初始化阶段

+ 创建 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">GenerateState</font>` 单例状态
+ 加载动态过滤器函数(如果配置)
+ 设置目标数据量为 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">rollout_batch_size</font>`

2. 主循环逻辑

+ 循环条件: `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">len(data) < target_data_size</font>`
+ 任务提交:
    - 当 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">remaining_batch_size < target</font>` 时，从 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">data_source</font>` 获取 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">over_sampling_batch_size</font>` 个样本
    - 通过 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">submit_generate_tasks</font>` 提交异步任务
+ 任务完成处理:
    - 使用 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">asyncio.wait(FIRST_COMPLETED)</font>` 等待任务完成
    - 获取完成的任务组结果
+ 质量过滤:
    - 应用动态过滤器(如果配置)
    - 通过: 添加到 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">data</font>` 列表
    - 拒绝: 减少 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">remaining_batch_size</font>` 计数

3. 收尾阶段

+ 按 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">sample.index</font>` 排序数据
+ 调用 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">abort()</font>` 中止剩余任务
+ 如果启用 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">partial_rollout</font>`，收集部分生成的样本
+ 重置状态并返回结果

同步和异步两种训练模式的区别在于**何时调用** rollout 和**如何等待** rollout 生成完成。



### 同步训练流程 (train.py)
在同步模式下，rollout 生成和训练是严格串行的：

```python
for rollout_id in range(args.start_rollout_id, args.num_rollout):
    rollout_data_ref = ray.get(rollout_manager.generate.remote(rollout_id))
    ray.get(actor_model.async_train(rollout_id, rollout_data_ref))
    actor_model.update_weights()
```

**关键特征**：使用 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">ray.get()</font>` 阻塞等待，生成完成后才开始训练。

### 异步训练流程：[one-step-off 模式](https://zhida.zhihu.com/search?content_id=264574434&content_type=Article&match_order=1&q=one-step-off+%E6%A8%A1%E5%BC%8F&zhida_source=entity) (train_async.py)
在异步模式下，下一轮的 rollout 生成与当前轮的训练并行：

```python
# 预先启动第一轮生成  
rollout_data_next_future = rollout_manager.generate.remote(args.start_rollout_id)  
  
for rollout_id in range(args.start_rollout_id, args.num_rollout):  
    # 等待上一轮生成完成  
    if rollout_data_next_future is not None:  
        rollout_data_curr_ref = ray.get(rollout_data_next_future)  
      
    # 立即启动下一轮生成（与训练并行）
    if rollout_id + 1 < args.num_rollout:  
        rollout_data_next_future = rollout_manager.generate.remote(rollout_id + 1)

    # 训练
    ray.get(actor_model.async_train(rollout_id, rollout_data_curr_ref))
    
    # update_weights时 也必须生成完成
    if (rollout_id + 1) % args.update_weights_interval == 0:
        # sync generate before update weights to prevent update weight in the middle of generation
        rollout_data_curr_ref = ray.get(rollout_data_next_future)
        rollout_data_next_future = None
        actor_model.update_weights()
```

**关键特征**：使用 future 对象延迟等待，实现生成与训练的流水线并行。

可以看到异步训练流程默认实现了 one-step-off，即下一轮生成与上一轮生成的数据的训练并行执行。



### **完全**异步训练：fully-async 模式（fully_async_rollout.py）
one-step-off虽然实现了本轮的训练和rollout并行，但是训练必须等待上一轮rollout数据生成还是带来了训练资源等待。为了缓解资源等待情况，需要实现训练与rollout的完全异步，保证他们不互相等待。

利用slime给出的自定义rollout函数接口，`<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">examples/fully_async/fully_async_rollout.py</font>`给出了一种实现方式。这个实现与 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">train_async.py</font>` 的异步模式是互补的:

+ `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">train_async.py</font>` 实现训练与 rollout 的流水线并行
+ `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">fully_async_rollout.py</font>` 实现 rollout 内部的持续异步生成

两者结合可以实现完全异步的训练流程: 训练、rollout 调度、数据生成三者完全并行。



<u>核心实现机制如下，</u>参考源码[<mark>https://github.com/THUDM/slime/blob/main/examples/fully_async/fully_async_rollout.py</mark>](https://link.zhihu.com/?target=https%3A//github.com/THUDM/slime/blob/main/examples/fully_async/fully_async_rollout.py)：

1. **全局单例：**与标准 rollout 每次调用时创建任务不同,这个实现使用了全局单例 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">AsyncRolloutWorker</font>`,它在后台持续运行。
2. **生产者/消费者模式**使得rollout与主训练流程完全解耦：
    1. 生产者`<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">AsyncRolloutWorker</font>` 的架构分为两层（线程层与AsyncIO层）
        1. 线程层 (`<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">worker_thread_func</font>`)：创建新的 asyncio 事件循环: `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">asyncio.run(self.continuous_worker_loop())</font>`
        2. AsyncIO 层 (`<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">continuous_worker_loop</font>`)：持续从 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">data_buffer</font>` 获取新样本，并为每个样本组创建任务 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">asyncio.create_task(generate_and_rm_group(...))</font>`，最后使用 callback 将完成的结果放入 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">output_queue</font>`
    2. 消费者 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">generate_rollout_async</font>`在每次被调用时执行`<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">worker.get_completed_groups()</font>`从`<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">output_queue</font>`中不断拿出生成好的样本。

这样rollout持续生成，只要在调用`<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">ray.get(rollout_data_next_future)</font>`时`<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">output_queue</font>`队列中有至少1个窗口的数据就能获取到样本，立即开始训练。

但是这个实现简化了动态采样和 partial rollout 功能，直接使用 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">rollout_batch_size</font>` 作为目标，与最初的核心结构体设计也存在一些冲突，相信这个设计方案还需要再打磨一下才能与主流程融合的更好。



### agentic RL（多轮对话+tool use）
> 参考：[《slime官方手册》multiturn适配](https://link.zhihu.com/?target=https%3A//github.com/THUDM/slime/blob/main/docs/zh/get_started/quick_start.md%23multiturn-%25E9%2580%2582%25E9%2585%258D)
>

slime 支持复杂的 Agent 场景（如多轮交互与工具调用）主要包含三个步骤：

1. **数据准备**：将多轮交互数据集适配为 slime 的 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">Sample</font>` 对象。将对话历史、真实标签等映射到 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">prompt</font>` 和 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">label</font>` 字段，并将工具定义、中间状态等额外信息存入 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">metadata</font>` 字段，供后续函数调用。
2. **实现自定义的生成函数**：编写函数模拟“模型生成动作 → 执行工具 → 拼接观察结果”的交互循环，并正确处理 Loss Masking。
3. **实现自定义的奖励函数**：编写函数评估完整的交互轨迹，返回最终的奖励分数。



官方给出一个 [Search-R1](https://link.zhihu.com/?target=https%3A//github.com/PeterGriffinJin/Search-R1) 的实现：

1. **数据准备**

sample改造为如下格式，生成和奖励计算相关的参数都可以塞入metadata

| question | final_answer | metadata |
| :--- | :--- | :--- |
| "..." | "..." | {"session_id": "sess_123", "tool_code": "code_A"} |


2. **编写自定义生成函数**

通过 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">--custom-generate-function-path</font>` 参数指定一个自定义的异步 Python 函数，参考源码：[<mark>https://github.com/THUDM/slime/blob/main/examples/search-r1/generate_with_search.py#L92</mark>](https://link.zhihu.com/?target=https%3A//github.com/THUDM/slime/blob/main/examples/search-r1/generate_with_search.py%23L92)。

**简化后的核心逻辑**:

```python
async def generate(args, sample: Sample, sampling_params) -> Sample:
    # ... 初始化 ...
    prompt, full_response, loss_masks = sample.prompt, "", []

    # 创建循环以控制最大交互轮次
    for _ in range(max_turns):
        # 1. 调用模型生成动作，让模型根据当前对话历史生成下一步动作
        model_output = await call_sglang(prompt + full_response, ...)
        # 处理 Loss Masking，模型生成的 token (如思考、动作指令) loss_mask 设为 1，参与损失计算
        loss_masks += [1] * len(model_tokens) # loss_mask = 1
        full_response += model_output

        # 2. 解析并执行动作
        action, content = parse_action(model_output)
        if action == "search":
            # 3 & 4. 获取并追加观察结果，作为下一轮的输入
            tool_output = await google_search(content)
            # 处理 Loss Masking，工具或环境返回的 token (如 API 结果) loss_mask 设为 0，不参与损失计算
            loss_masks += [0] * len(tool_tokens) # loss_mask = 0
            full_response += tool_output

        elif action == "answer":
            break # 终止条件

    # 7. 填充并返回 Sample 对象
    sample.response = full_response
    sample.tokens = ...
    sample.loss_masks = loss_masks
    return sample
```

3. **编写自定义奖励函数**

类似地，通过 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">--custom-rm-path</font>` 指定自定义奖励函数，参考源码：[<mark>https://github.com/THUDM/slime/blob/main/examples/search-r1/generate_with_search.py#L153</mark>](https://link.zhihu.com/?target=https%3A//github.com/THUDM/slime/blob/main/examples/search-r1/generate_with_search.py%23L153)。

该函数接收完整的 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">Sample</font>` 对象，根据最终交互结果计算得分。可以在此实现自定义计分逻辑，或调用外部的 Reward Model 服务。

## 总结
+ **工业级的“训推一体”架构**: 通过 Ray Actor 模型，将专为大规模设计的离线训练引擎 (Megatron-LM) 和专为低延迟、高吞吐量设计的在线推理引擎 (SGLang) 无缝地“粘合”在一起。
+ **高效的“知识”流动闭环**: 框架实现了 RL 的核心飞轮：**生成 -> 训练 -> 同步**。
    - **数据流**: 通过异步的 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">Buffer</font>` Actor 和高效的 NCCL Broadcast，实现了从“探索”到“学习”的高效数据回传。
    - **权重流**: 通过自适应的权重同步机制（分布式 NCCL Broadcast 和同地部署 CUDA IPC），实现了从“学习”到“行动”的低延迟知识更新。
+ **高度的灵活性与可扩展性**:
    - **可插拔的探索与奖励**: 通过配置文件指定 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">rollout_function_path</font>` 和 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">custom_rm_path</font>`，用户可以轻松自定义 Agent 的探索行为和价值判断标准，无需修改框架核心。
    - **模型无关性**: 通过 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">slime_plugins</font>` 机制，可以轻松适配和扩展支持新的模型结构。

# 快速上手 slime 框架
[一小时快速上手 slime 框架](https://zhuanlan.zhihu.com/p/1943683375786357503) - 2025-08-26 - Chayenne Zhao

## 为什么选择slime❓
其实原因很简单，大概有以下几点：

1. slime 是的整个架构和代码都极度优雅简洁。 如果和verl进行对比的话，我觉得verl更适合mlsyser，整个架构写得比较重一点但是可能更加稳定，性能会一点。但是，slime的话就更适合RLer，整个架构写得比较轻量，但是容易上手和理解然后针对里面的某个模块进行魔改。
2. slime 的社区和文档非常完善，而且更新速度也很快；
3. 智谱内部也同样是使用这个框架进行了他们GLM模型的 RL 训练，认可度很高； 还支持 Qwen3 系列、DeepSeek V3 系列等
4. slime支持异步RL训练，并且支持分布式多卡训练，多模态支持；

slime官方有完整的[quick start](https://github.com/THUDM/slime/blob/main/docs/zh/get_started/quick_start.md)文档，可以按照文档进行安装和使用。 

## 官方提供 examples
+ [**fully_async**](https://github.com/THUDM/slime/blob/main/examples/fully_async): 展示完全异步的 rollout 生成，以提高效率。
+ [geo3k_vlm_multi_turn](https://github.com/THUDM/slime/blob/main/examples/geo3k_vlm_multi_turn): 在 Geo3k 数据集上使用 FSDP 后端进行 VLM 多轮训练。
+ [true_on_policy_vlm](https://github.com/THUDM/slime/blob/main/examples/true_on_policy_vlm): VLM（Qwen3-VL）的"True On-Policy 策略"训练演示。
+ [low_precision](https://github.com/THUDM/slime/blob/main/examples/low_precision): FP8 训练和推理示例，提升吞吐量和稳定性。
+ [multi_agent](https://github.com/THUDM/slime/blob/main/examples/multi_agent): 使用 `slime` 运行多智能体强化学习示例。
+ [search-r1](https://github.com/THUDM/slime/tree/main/examples/search-r1)：Search-R1 的一个最小化复现，具有多轮对话和工具调用功能。博客解读：[search-r1解读及使用slime框架进行复现](https://zhuanlan.zhihu.com/p/1984934370373543497)
+ [on_policy_distillation](https://github.com/THUDM/slime/tree/main/examples/on_policy_distillation)：策略内蒸馏的示例实现，扩展强化学习流程以直接在策略内训练中支持teacher–student蒸馏。

# 参考
+ [RL Scaling 时代，我们需要什么样的 RL 框架呢？ - 朱子霖](https://zhuanlan.zhihu.com/p/1919107858110316886)
+ [slime v0.1.0: 重新定义高性能 RL 训练框架](https://zhuanlan.zhihu.com/p/1945237948166547268)
+ slime 终于发 v0.2.0 啦，各功能有了极大的提升，[链接](https://link.zhihu.com/?target=https%3A//github.com/THUDM/slime/releases/tag/v0.2.0)：全异步训练 (Fully Async Training)、多智能体场景支持、同策略蒸馏 (On-Policy Distillation)、Retool 重构、Qwen3 全系列支持...
+ slime doc：[https://github.com/THUDM/slime/tree/main/docs](https://link.zhihu.com/?target=https%3A//github.com/THUDM/slime/tree/main/docs)
+ **Chayenne Zhao Blog **[**Awesome-ML-SYS-Tutorial/rlhf/slime/**](https://github.com/zhaochenyang20/Awesome-ML-SYS-Tutorial/tree/main/rlhf/slime)
    - [A Brief Code Walkthrough of slime](https://github.com/zhaochenyang20/Awesome-ML-SYS-Tutorial/tree/main/rlhf/slime/code-walk-through)
    - [**《深入浅出 slime RL 框架的优雅设计与源码》**](https://zhuanlan.zhihu.com/p/1946402397409740613)
+ 《[AI Infra优雅设计之RL框架slime：借助Data Buffer实现异步/多轮/Agentic RL](https://zhuanlan.zhihu.com/p/1963553330107257255)》
+ **《**[**Slime 框架深度解析：面向大规模RL的训推一体化实践**](https://zhuanlan.zhihu.com/p/1921606246454239436)**》**
+ DeepWiki：[https://deepwiki.com/THUDM/slim](https://link.zhihu.com/?target=https%3A//deepwiki.com/THUDM/slime)


