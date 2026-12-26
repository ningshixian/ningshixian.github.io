# DeepSpeed ZeRO 配置

在实际工程中，我们很少会去手写底层的 `<font style="color:rgb(52, 81, 178);background-color:rgba(142, 150, 170, 0.14);">dist.all_gather</font>`，而是将 PyTorch 原生模型丢给 **Microsoft DeepSpeed** 或是 **HuggingFace Accelerate**，通过极简的 JSON 配置文件，一键开启 ZeRO-1 / 2 / 3 加速。

它不是 Triton 算子页，但它负责给自定义 CUDA/Triton 算子提供训练编排、梯度同步和显存分片。



**选择 DeepSpeed 的原因：**

+ pytorch官方提供的分布式训练工具Accelerate只支持nvlink，而deepspeed**支持更大规模的模型、提供了更多的优化策略和工具（例如 ZeRO**、offload、Sparse Attention、1 bit Adam**等）**
+ HuggingFace提供了对DeepSpeed的友好集成。  
**DeepSpeed目前已经被集成到了HuggingFace Transformer框架**。而DeepSpeed的很多参数, 和Transformer的Trainer参数设置是一模一样的, 例如 “optimizer”, “scheduler”。因此, 官方推荐将很多常用的模型训练参数, 设置为auto, 在使用Trainer进行训练的时候, 这些值都会自动更新为Trainer中的设置, 或者帮你自动计算。



## 什么是`ZeRO`和`Offload`？
`<font style="color:rgb(31, 35, 40);">ZeRO</font>`（Zero Redundancy Optimizer）是**一种用于大规模训练优化的技术，主要是用来减少内存占用**。<mark>它将模型参数分成了三个部分：Optimizer States、Gradient 和 Model Parameter。</mark>

+ `<font style="color:rgb(31, 35, 40);">Optimizer States</font>` 是 Optimizer 在进行梯度更新时所需要用到的数据，例如 SGD 中的 Momentum。
+ `<font style="color:rgb(31, 35, 40);">Gradient </font>`是在反向传播后所产生的梯度信息，其决定了参数的更新方向。
+ `<font style="color:rgb(31, 35, 40);">Model Parameter</font>` 则是模型参数，也就是我们在整个过程中通过数据“学习”的信息。

分别对应3个不同级别（stages）的优化：

+ `~~**<font style="color:rgb(31, 35, 40);">ZeRO-0</font>**~~`~~**：禁用所有类型的分片，仅使用 DeepSpeed 作为 DDP (Distributed Data Parallel)**~~
+ `**<font style="color:rgb(31, 35, 40);">ZeRO-1</font>**`**：分割Optimizer States，减少了4倍的内存，通信容量与数据并行性相同**
+ `**<font style="color:rgb(31, 35, 40);">ZeRO-2</font>**`**：分割Optimizer States与Gradients，8x内存减少，通信容量与数据并行性相同**
+ `**<font style="color:rgb(31, 35, 40);">ZeRO-3</font>**`**：分割Optimizer States、Gradients与Parameters，内存减少与数据并行度和复杂度成线性关系。**

`<font style="color:rgb(31, 35, 40);">ZeRO-Offload</font>`可以同时利用 CPU 和 GPU 内存来训练大型模型，将模型参数分片到不同的GPU上，通过交换节点间通信来降低显存占用，但需要进行额外的通信操作，因此可能会导致训练速度的下降。



## JSON Config 解析
这里不需要写底层 C++。你需要深刻理解 `<font style="color:rgb(52, 81, 178);background-color:rgba(142, 150, 170, 0.14);">ds_config.json</font>` 中的字段意义，如 `<font style="color:rgb(52, 81, 178);background-color:rgba(142, 150, 170, 0.14);">zero_optimization.stage</font>`, `<font style="color:rgb(52, 81, 178);background-color:rgba(142, 150, 170, 0.14);">overlap_comm</font>`, `<font style="color:rgb(52, 81, 178);background-color:rgba(142, 150, 170, 0.14);">reduce_scatter</font>` 等。

### ZeRO-0
Stage 0 禁用了所有类型的分片，只是将 DeepSpeed 作为 DDP 使用。您可以通过以下方式启用：

```json
{
    "zero_optimization": {
        "stage": 0
    }
}
```

这将实质上禁用 ZeRO，而无需更改其他任何内容。

### ZeRO-1
只对<mark>优化器</mark>参数进行分片, 可以加速一丢丢

```json
{
    "zero_optimization": {
        "stage": 1
    }
}
```

### ZeRO-2（推荐）
这里有一个激活 ZeRO stage 2 功能的示例

LLaMA-Factory 也提供了使用不同阶段的 DeepSpeed 配置文件的示例，可以在[这里](https://llamafactory.readthedocs.io/zh-cn/latest/advanced/distributed.html#id22)找到。

```python
import json

def build_deepspeed_config():
    """
    构建并返回一个标准的 DeepSpeed ZeRO 配置字典。
    """
    ds_config = {
        # 我们使用 AdamW 优化器，学习率为 3e-4
        "optimizer": {
            "type": "AdamW",
            "params": {
                "lr": 3e-4,	#"auto"
                "betas": [0.9, 0.95],
                "eps": 1e-8,
                "weight_decay": 0.1
            }
        },

        # 设置混合精度训练 (FP16 或 BF16 都可以极大地降低显存占用)
        "fp16": {
            "enabled": True,
            "loss_scale": 0,
            "loss_scale_window": 1000,
            "initial_scale_power": 16,
            "hysteresis": 2,
            "min_loss_scale": 1
        },

        "zero_optimization": {
            # Stage 2: 切分优化器状态+梯度（推荐）
            "stage": 2,	#3
            # 开启通信计算重叠
            "overlap_comm": True,
            # "reduce_scatter": true,
            "contiguous_gradients": True,
            # 配置优化器 CPU Offload
            "offload_optimizer": {
                "device": "cpu",
                "pin_memory": True
            }
            # "offload_param": {
            #     "device": "cpu",
            #     "pin_memory": true
            # },
        },

        # 设置单卡 Batch Size 和梯度累加步数
        "train_batch_size": 32,
        "train_micro_batch_size_per_gpu": 4,
        "gradient_accumulation_steps": 8,
        # "gradient_clipping": "auto",
    }

    return ds_config
```

DeepSpeed目前已经被集成到了HuggingFace Transformer框架。而DeepSpeed的很多参数, 和Transformer的Trainer参数设置是一模一样的, 例如 `optimizer`, `scheduler`。因此, 官方推荐将很多常用的模型训练参数, 设置为`“auto”`, 在使用Trainer进行训练的时候, 这些值都会自动更新为Trainer中的设置, 或者帮你自动计算。



## ZeRO 配置文件核心参数深度解析
`**<font style="color:rgb(52, 81, 178);">stage</font>**`** (优化阶段):**

+ **Stage 1 (ZeRO-1)**：只切分优化器状态 (Optimizer States)。通常用于显存微小压力时。
+ **Stage 2 (ZeRO-2)**：切分优化器状态 + 梯度 (Gradients)。训练 7B~13B 模型的标配，既极大地省了显存，又没有引入太可怕的通信开销。
+ **Stage 3 (ZeRO-3)**：连模型参数 (Parameters) 也切了！单卡里只有  的参数，用的时候再 `<font style="color:rgb(52, 81, 178);">All-Gather</font>` 临时拼装。用于训练 70B 这种庞然大物。

`**<font style="color:rgb(52, 81, 178);">offload_optimizer</font>**`** / **`**<font style="color:rgb(52, 81, 178);">offload_param</font>**`** (CPU Offload):** 把原本放在 GPU 显存里的优化器状态或模型参数，扔到 CPU 的主存 (RAM) 里！

+ **优点：** 彻底打破 GPU 显存限制，拿廉价的内存条当显存用。
+ **缺点：** 需要频繁地通过 PCIe 总线在 CPU 和 GPU 之间搬运数据，极大降低训练速度 (通常慢 2-5 倍)。需要配合 `<font style="color:rgb(52, 81, 178);">pin_memory=True</font>` 缓解。

`**<font style="color:rgb(52, 81, 178);">overlap_comm</font>**`** (通信计算重叠):** 开启此项，DeepSpeed 会在执行矩阵乘法 (Compute) 时，提前异步在后台拉取下一个需要的块的数据 (Communication)。通过增加 GPU 内存使用来降低all-reduce 的延迟。 

+ **关键点**:
    - 在计算时异步传输梯度
    - 隐藏通信延迟
    - 提升训练吞吐量10-30%
+ **技术细节**:
    - 使用CUDA Stream实现
    - 类似第15节的双缓冲技术
    - 要求计算时间 > 通信时间才有效



## DeepSpeed的使用
### 安装
**安装 DeepSpeed：**

```bash
pip install deepspeed
```

**或通过 **`**transformers**`** 的 **`**extras**`**安装：**

HuggingFace提供了对DeepSpeed的友好集成, DeepSpeed使用所需要的很多参数, 都可以由Transformer的Trainer来自动指定。可以说, DeepSpeed在HuggingFace Transformer上的使用, 会更为便捷(当然, DeepSpeed也可以独立使用, 并不依赖于Transformer)。

```bash
pip install transformers[deepspeed]
```

由于**DeepSpeed目前已经被集成到了HuggingFace Transformer框架**。而DeepSpeed的很多参数, 和Transformer的Trainer参数设置是一模一样的, 例如 “optimizer”, “scheduler”。因此, 官方推荐将很多常用的模型训练参数, 设置为auto, 在使用Trainer进行训练的时候, 这些值都会自动更新为Trainer中的设置, 或者帮你自动计算。

当然, 你也可以自己设置, 但一定要确保和Trainer中的设置一样。

### 单 GPU 启用
要使用一张 GPU 启用 DeepSpeed，调整 `Trainer` 的命令行参数如下：

```bash
deepspeed --num_gpus=1 examples/pytorch/translation/run_translation.py \
--deepspeed tests/deepspeed/ds_config_zero2.json \
--model_name_or_path google-t5/t5-small --per_device_train_batch_size 1 \
--output_dir output_dir --overwrite_output_dir --fp16 \
--do_train --max_train_samples 500 --num_train_epochs 1 \
--dataset_name wmt16 --dataset_config "ro-en" \
--source_lang en --target_lang ro
```

通过 `--num_gpus=1` 明确告诉 DeepSpeed 仅使用一张 GPU。默认情况下，DeepSpeed 启用给定节点上可以看到的所有 GPU。如果您一开始只有一张 GPU，那么您不需要这个参数。



<mark>为什么要在仅使用一张 GPU 的情况下使用 DeepSpeed 呢？</mark>

1. 它具有 ZeRO-offload 功能，可以将一些计算和内存委托给主机的 CPU 和 内存，从而为模型的需求保留更多 GPU 资源 - 例如更大的批处理大小，或启用正常情况下无法容纳的非常大模型。
2. 提供了对显存的管理, 减少显存中的碎片



在单个 GPU 上通过 DeepSpeed 实现巨大性能提升的关键是在配置文件中至少有以下配置：

```json
{
  "zero_optimization": {
    "stage": 2,
    "offload_optimizer": {
      "device": "cpu",
      "pin_memory": true
    },
    "allgather_partitions": true,
    "allgather_bucket_size": 2e8,
    "reduce_scatter": true,
    "reduce_bucket_size": 2e8,
    "overlap_comm": true,
    "contiguous_gradients": true
  }
}
```



### 多GPU启用
添加一个新的参数 `--deepspeed ds_config.json`，其中 `ds_config.json` 是 DeepSpeed 配置文件

这里，可以使用 PyTorch 启动器：

```bash
torch.distributed.run --nproc_per_node=2 your_program.py <normal cl args> --deepspeed ds_config.json
```

也可以使用由 `deepspeed` 提供的启动器：

```bash
# deepspeed --num_gpus=8 train.py <normal cl args> --deepspeed ds_config.json
deepspeed --num_gpus=8 train.py \
--deepspeed tests/deepspeed/ds_config_zero3.json \
--model_name_or_path google-t5/t5-small --per_device_train_batch_size 1 \
--output_dir output_dir --overwrite_output_dir --fp16 \
--do_train --max_train_samples 500 --num_train_epochs 1 \
--dataset_name wmt16 --dataset_config "ro-en" \
--source_lang en --target_lang ro
```

这两个启动器的参数不同，但对于大多数需求，任何一个都可以满足工作需求。有关如何配置各个节点和 GPU 的完整详细信息，请查看 [此处](https://www.deepspeed.ai/getting-started/#resource-configuration-multi-node)。

当您使用 `deepspeed` 启动器并且希望使用所有可用的 GPU 时，您可以简单地省略 `--num_gpus` 标志。



### 多节点启用
假设您有两个节点，每个节点有 8 张 GPU。您可以通过 `ssh hostname1` 访问第一个节点，通过 `ssh hostname2` 访问第二个节点，两者必须能够在本地通过 ssh 无密码方式相互访问。

1. 使用 `torch.distributed.run`启动器

```bash
# 多节点多卡方法1, 需要在多个节点上手动启动
python -m torch.distributed.run --nproc_per_node=8 --nnode=2 --node_rank=0 --master_addr=hostname1 --master_port=9901 your_program.py <normal cl args> --deepspeed ds_config.json
```

2. deepspeed启动器

```bash
# 多节点多卡方法2, 需要创建一个 hostfile 文件, 只需在一个节点上启动
hostname1 slots=8
hostname2 slots=8

# 然后运行
deepspeed --num_gpus 8 --num_nodes 2 --hostfile hostfile --master_addr hostname1 --master_port=9901 your_program.py <normal cl args> --deepspeed ds_config.json
```



## 工程优化要点
+ **ZeRO Stage 选择策略**:
    - 显存充足：使用 DDP（无切分）
    - 7B-13B 模型：ZeRO-2（最佳性价比）
    - 70B+ 模型：ZeRO-3（最大显存节省）
    - 选择原则：优先 ZeRO-2，只有 OOM 时才升级到 ZeRO-3
+ **CPU Offload 权衡**:
    - 优点：突破显存限制，可训练更大模型
    - 缺点：PCIe 带宽瓶颈，训练速度降低 20-50%
    - 优化：pin_memory + 异步传输
    - 适用场景：显存不足但内存充足（内存至少是显存的 2 倍）
+ **overlap_comm 效果**:
    - 理想情况：完全隐藏通信延迟
    - 实际效果：10-30% 性能提升
    - 依赖条件：计算时间 > 通信时间
    - 多机训练时效果更明显
+ **混合精度配置**:
    - fp16：减少显存占用50%
    - 加速计算（Tensor Core）
    - 需要loss_scale防止下溢
    - 与ZeRO配合使用效果更好
+ **批量大小配置**:
    - train_batch_size = micro_batch_size × gradient_accumulation_steps × num_gpus
    - 梯度累积减少通信次数
    - 权衡：显存 vs 收敛速度
    - 建议：micro_batch_size尽量大，减少累积步数
+ **显存占用分析**（以 13B 模型为例）:
    - 模型参数：26GB（fp16）
    - 梯度：26GB
    - 优化器状态：52GB（Adam）
    - 总计：104GB（单卡无法训练）
    - ZeRO-2：26GB + 26GB/N + 52GB/N = 26GB + 78GB/8 ≈ 36GB（可训练）
    - ZeRO-2 + Offload：26GB + 26GB/N ≈ 29GB（更宽裕）



## 思考与讨论
1. 如何选择合适的ZeRO Stage？

:::info
核心原则: Stage 0 (DDP) > Stage 1 > Stage 2 > Stage 2 + offload > Stage 3 > Stage 3 + offloads

:::

调参步骤：

+ 将batch_size设置为1, 通过梯度累积实现任意的有效batch_size
+ 如果OOM则, 设置–gradient_checkpointing 1 (HF Trainer), 或者 model.gradient_checkpointing_enable()
+ 如果OOM则, 尝试ZeRO stage 2
+ 如果OOM则, 尝试ZeRO stage 2 + offload_optimizer
+ 如果OOM则, 尝试ZeRO stage 3
+ 如果OOM则, 尝试offload_param到CPU
+ 如果OOM则, 尝试offload_optimizer到CPU
+ 如果OOM则, 尝试降低一些默认参数。比如使用generate时, 减小beam search的搜索范围
+ 如果OOM则, 使用混合精度训练, 在Ampere的GPU上使用bf16, 在旧版本GPU上使用fp16
+ 如果仍然OOM, 则使用ZeRO-Infinity , 使用offload_param和offload_optimizer到NVME
+ 一旦使用batch_size=1时, 没有导致OOM, 测量此时的有效吞吐量, 然后尽可能增大batch_size
+ 开始优化参数, 可以关闭offload参数, 或者降低ZeRO stage, 然后调整batch_size, 然后继续测量吞吐量, 直到性能比较满意(调参可以增加66%的性能)



**2. CPU Offload的性能权衡分析**

CPU Offload可以突破显存限制，但会带来性能损失。

思考以下问题：

+ CPU Offload的性能损失来自哪里？
+ pin_memory如何加速传输？
+ 什么情况下Offload是值得的？

**提示**: 考虑PCIe带宽、CPU计算能力、显存节省等因素。



## 可能遇到的问题
> [DeepSpeed Docs](https://deepspeed.readthedocs.io/)[deepspeed入门教程](https://zhuanlan.zhihu.com/p/630734624)[DeepSpeed Integration](https://huggingface.co/docs/transformers/main/main_classes/deepspeed)[DeepSpeed: Extreme-scale model training for everyone](https://www.microsoft.com/en-us/research/blog/deepspeed-extreme-scale-model-training-for-everyone/)
>

1. 启动时, 进程被杀死, 并且没有打印出traceback: CPU显存不够
    1. 由于DeepSpeed会通过占用CPU内存来减缓GPU的开销, 当系统CPU不够的时候, DeepSpeed进程就会自动被系统停止, 造成没有任何报错, DeepSpeed无法启动的现象。建议先用上文介绍的estimation估计一下CPU内存占用, 然后用free -h查看一下机器的CPU内存空余量, 来判断能否使用DeepSpeed。
2. loss是NaN: 训练时用的是bf16, 使用时是fp16。常常发生于google在TPU上train的模型, 如T5。此时需要使用fp32或者bf16。
    1. 有可能因为训练精度问题, 出现loss为NAN的情况。
3. 使用DeepSpeed stage2之后, 就不能灵活地更改optimizer了
4. DeepSpeed进程目前还不支持在Vscode进行debug, 因为缺少相应的VScode编译插件的支持



## 参考
+ [项目GitHub](https://github.com/deepspeedai/DeepSpeed)
+ [使用文档](https://www.deepspeed.ai/getting-started/)
+ [DeepSpeed API文档](https://deepspeed.readthedocs.io/en/latest/index.html) ✔
+ [transformers 集成 deepspeed ✔](https://huggingface.co/docs/transformers/zh/main_classes/deepspeed)
+ [博客文章](https://www.microsoft.com/en-us/research/search/?q=deepspeed)
+ [https://datawhalechina.github.io/llm-algo-leetcode/04_CUDA_and_System_Optimization/20_DeepSpeed_Zero_Config.html](https://datawhalechina.github.io/llm-algo-leetcode/04_CUDA_and_System_Optimization/20_DeepSpeed_Zero_Config.html)


