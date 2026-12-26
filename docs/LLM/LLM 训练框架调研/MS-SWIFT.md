# MS-SWIFT

> [https://qwen.readthedocs.io/zh-cn/latest/training/ms_swift.html](https://qwen.readthedocs.io/zh-cn/latest/training/ms_swift.html)
>

ModelScope SWIFT (**ms-swift**) 是由 `ModelScope 社区提供的大模型和多模态大模型训练部署框架。

GitHub 仓库：[ms-swift](https://github.com/modelscope/ms-swift)

[LLM全链路最佳实践](https://www.modelscope.cn/learn/5040#4ever-bi-835)：涵盖数据下载、数据预处理、模型训练、模型评测完整流程。

****

**为什么选择ms-swift？**

+ **模型类型**：支持**600+纯文本大模型**、**300+多模态大模型**以及All-to-All全模态模型训练到部署全流程，热门模型Day0支持。
+ **数据集类型**：内置150+预训练、微调、人类对齐、多模态等各种任务数据集，并支持自定义数据集，用户只需准备数据集即可一键训练。
+ **硬件支持**：支持A10/A100/H100、RTX系列、T4/V100、CPU、MPS以及国产硬件Ascend NPU等。
+ **训练方法**：支持全参数微调、LoRA、QLoRA、DoRA 等轻量微调，以及支持量化训练。
+ **分布式训练**：支持分布式训练技术，如 DDP、device_map、DeepSpeed ZeRO-2/ZeRO-3、FSDP，并集成 **Megatron** 的并行技术，包括张量并行、流水线并行、序列并行和专家并行。
+ 🍓 **多模态训练**：支持多模态packing技术提升训练速度100%+，支持文本、图像、视频和语音混合模态数据训练，支持vit/aligner/llm单独控制。
+ **Agent训练**：支持Agent template，准备一套数据集可用于不同模型的训练（function calling）
+ 🍉 **强化学习**：内置**丰富GRPO族算法**，包括GRPO、DAPO、GSPO、SAPO、CISPO、CHORD、RLOO、Reinforce++等，支持同步和异步vLLM引擎推理加速，可使用插件拓展奖励函数、多轮推理调度器以及环境等。
+ **全链路能力**：覆盖训练、推理、评测、量化和部署全流程。



本文将介绍可运行的训练示例，并提供自定义数据集的格式。内容包括如何使用 ms-swift 对 Qwen3-8B 进行 SFT 和 GRPO，以及使用 Megatron-SWIFT（ms-swift 集成的 Megatron-LM）对 Qwen3-30B-A3B 进行 SFT。通过专家并行技术，MoE 模型的训练速度可以提升近 10 倍。

在开始微调之前，请确保您的环境已正确配置。

```bash
pip install ms-swift -U
# Install from source
pip install git+https://github.com/modelscope/ms-swift.git

pip install transformers -U

# Optional packages
pip install deepspeed # multi-GPU training
pip install liger-kernel # save GPU memory resources
pip install flash-attn --no-build-isolation
```

## 监督微调 (SFT)
### 数据准备
使用 ms-swift 进行 SFT 的自定义数据集格式如下（system 字段是可选的）。您可以将其组织为 JSON、JSONL 或 CSV 格式。在训练脚本中指定 `<font style="color:rgb(0, 0, 0);">--dataset</font><font style="color:rgb(0, 0, 0);"> </font><font style="color:rgb(0, 0, 0);"><dataset_path></font>`。

有关完整的数据集格式指南，请参考[自定义数据集文档](https://swift.readthedocs.io/zh-cn/latest/Customization/%E8%87%AA%E5%AE%9A%E4%B9%89%E6%95%B0%E6%8D%AE%E9%9B%86.html)。

+ 通用格式

```bash
{"messages": [
    {"role": "system", "content": "<system-prompt>"},
    {"role": "user", "content": "<query1>"},
    {"role": "assistant", "content": "<response1>"}
]}
```

+ 带有思考内容格式

```bash
{"messages": [
    {"role": "user", "content": "Where is the capital of Zhejiang?"},
    {"role": "assistant", "content": "<think>\n...\n</think>\n\nThe capital of Zhejiang is Hangzhou."}
]}
```

如果您想使用不含思维链的数据进行训练，同时保留模型的推理能力，可以通过以下两种方法尽量减少微调期间的干扰：

**选项 1**：在训练期间，指定 `<font style="color:rgb(0, 0, 0);">--loss_scale</font><font style="color:rgb(0, 0, 0);"> </font><font style="color:rgb(0, 0, 0);">ignore_empty_think</font>`，以忽略对 `<font style="color:rgb(0, 0, 0);"><think>\n\n</think>\n\n</font>` 的损失计算，从而避免推理能力的丧失。训练脚本请参考[这里](https://github.com/modelscope/ms-swift/blob/main/examples/train/think_model/qwen3_demo1.sh)。自定义数据集格式如下：

```bash
{"messages": [
    {"role": "user", "content": "Where is the capital of Zhejiang?"},
    {"role": "assistant", "content": "<think>\n\n</think>\n\nThe capital of Zhejiang is Hangzhou."}
]}
```

**选项 2**：在数据集的查询中添加 `<font style="color:rgb(0, 0, 0);">/no_think</font>`，以避免推理能力的丧失。训练脚本请参考[这里](https://github.com/modelscope/ms-swift/blob/main/examples/train/think_model/qwen3_demo2.sh)。自定义数据集格式如下：

```bash
{"messages": [
    {"role": "user", "content": "Where is the capital of Zhejiang? /no_think"},
    {"role": "assistant", "content": "<think>\n\n</think>\n\nThe capital of Zhejiang is Hangzhou."}
]}
```

### SFT 微调实战
本节将介绍30分钟对 Qwen3-8B 进行自我认知微调。所需GPU显存为 22GB，可以在 ModelScope 提供的[免费算力](https://modelscope.cn/my/mynotebook) A10 中运行。

训练后，模型将不再认为自己是由“阿里云”训练的“Qwen”，而是由“swift”训练的“swift-robot”。

如果需要在离线环境下进行训练，可以手动下载模型和数据集，并指定 `<font style="color:rgb(0, 0, 0);">--model</font><font style="color:rgb(0, 0, 0);"> </font><font style="color:rgb(0, 0, 0);"><model-path></font>` 和 `<font style="color:rgb(0, 0, 0);">--dataset</font><font style="color:rgb(0, 0, 0);"> </font><font style="color:rgb(0, 0, 0);"><dataset-dir></font>`。数据集可以在 [Modelscope Hub](https://modelscope.cn/datasets/swift/self-cognition) 上找到。

关于训练脚本中各参数的含义，请参考[命令行参数文档](https://swift.readthedocs.io/en/latest/Instruction/Command-line-parameters.html)。

```bash
# 22GB
MAX_PIXELS=1003520 \	# 图片最大像素，多模态任务必设 
CUDA_VISIBLE_DEVICES=0 \
swift sft \
    --model Qwen/Qwen2.5-VL-7B-Instruct \
    --tuner_type full \
    --dataset AI-ModelScope/function-calling-chatml \
    # --cached_dataset /data/train/cached_dataset \	# 训练时直接加载缓存
    --torch_dtype bfloat16 \
    --attn_impl flash_attn \
    --packing true \	# 样本加速
    --num_train_epochs 5 \
    --per_device_train_batch_size 1 \
    --per_device_eval_batch_size 1 \
    --learning_rate 1e-4 \
    # --lora_rank 8 \
    # --lora_alpha 32 \
    --target_modules all-linear \
    --gradient_accumulation_steps 4 \	# 等效 batch_size=16 
    # --eval_steps 50 \
    # --save_steps 50 \
    # --save_total_limit 2 \
    # --logging_steps 5 \
    --max_length 8192 \
    --output_dir output \
    # --system 'You are a helpful assistant.' \
    --warmup_ratio 0.05 \
    --dataloader_num_workers 4 \	# 图像处理加速
    --dataset_num_proc 8 \	# 图像处理加速
    --deepspeed zero2
```

如果要使用多 GPU 进行训练，以下提供了多 GPU 训练的示例：

```bash
# 4 * 60GB
# You can run the experiment by setting `--dataset AI-ModelScope/alpaca-gpt4-data-en`.
# Note: If you want to specify `--packing true`, you must additionally set `--attn_impl flash_attn`.

NPROC_PER_NODE=4 \
CUDA_VISIBLE_DEVICES=0,1,2,3 \
MAX_PIXELS=1003520 \	# 图片最大像素，多模态任务必设 
swift sft \
    --model Qwen/Qwen3-8B \
    --train_type full \
    --dataset '<your-dataset>' \
    --torch_dtype bfloat16 \
    --per_device_train_batch_size 1 \
    --per_device_eval_batch_size 1 \
    --learning_rate 1e-5 \
    --gradient_accumulation_steps 4 \
    --packing true \
    # --eval_steps 100 \
    # --save_steps 100 \
    # --logging_steps 5 \
    --max_length 8192 \
    --warmup_ratio 0.05 \
    --dataloader_num_workers 8 \
    --dataset_num_proc 8 \
    --save_total_limit 2 \
    --save_only_model true \
    --output_dir output \
    --deepspeed zero2 \
    --use_liger_kernel true \
    --attn_impl flash_attn
```

默认使用ModelScope进行模型和数据集的下载。如果要使用HuggingFace，指定`<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">--use_hf true</font>`即可。

训练完成后，使用以下命令对训练后的权重进行推理：

+ 这里的`<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">--adapters</font>`需要替换成训练生成的last checkpoint文件夹。由于adapters文件夹中包含了训练的参数文件`<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">args.json</font>`，因此不需要额外指定`<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">--model</font>`，`<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">--system</font>`，swift会自动读取这些参数。如果要关闭此行为，可以设置`<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">--load_args false</font>`。

```bash
# 使用交互式命令行进行推理
CUDA_VISIBLE_DEVICES=0 \
swift infer \
    --adapters output/vx-xxx/checkpoint-xxx \
    --use_async_engine true \
    --infer_backend vllm \
    --vllm_gpu_memory_utilization 0.8 \
    --vllm_max_model_len 32768 \
    --port 8000

# merge-lora并使用vLLM进行推理加速
CUDA_VISIBLE_DEVICES=0 \
swift infer \
    --adapters output/vx-xxx/checkpoint-xxx \
    --stream true \
    --merge_lora true \
    --infer_backend vllm \
    --vllm_max_model_len 8192 \
    --temperature 0 \
    --max_new_tokens 2048
```

```bash
<<< who are you?
<think>
Okay, the user asked, "who are you?" I need to introduce myself. Let me start by stating my name, swift-robot. Then, I should mention that I'm an AI assistant developed by swift. I should explain my purpose, which is to provide information and assistance. I should also highlight my capabilities, like answering questions, generating text, and engaging in conversation. It's important to keep the tone friendly and approachable. Maybe add something about being here to help and encourage the user to ask anything. Let me check if I covered all the key points: name, developer, purpose, capabilities, and a welcoming statement. Yeah, that should do it. Now, let me put that into a concise and friendly response.
</think>

Hello! I am swift-robot, an artificial intelligence assistant developed by swift. My purpose is to provide information and assistance to users like you. I can answer questions, generate text, and engage in conversations on a wide range of topics. I am here to help, so feel free to ask me anything you need!
```

推送模型到 ModelScope/HuggingFace：

```bash
CUDA_VISIBLE_DEVICES=0 \
swift export \
    --adapters output/vx-xxx/checkpoint-xxx \
    --push_to_hub true \
    --hub_model_id '<your-model-id>' \
    --hub_token '<your-sdk-token>' \
    --use_hf false
```



## Reinforcement Learning (RL)
ms-swift 支持 DPO、GRPO、DAPO、PPO、KTO 等 RLHF 方法。本章将着重介绍使用 ms-swift 对 Qwen3-8B 进行 GRPO 训练。

有关详细的 RLHF 支持信息，请参考[支持的功能](https://swift.readthedocs.io/zh-cn/latest/Instruction/%E9%A2%84%E8%AE%AD%E7%BB%83%E4%B8%8E%E5%BE%AE%E8%B0%83.html)。

### 环境设置
除了安装上述介绍的 ms-swift 相关依赖项外，还需要安装以下依赖项：

```bash
pip install "math_verify==0.5.2"
pip install vllm
```

### 数据准备
使用 ms-swift 进行 GRPO 训练的数据集格式与 SFT 类似，但不需要最后一轮的 assistant 部分。如果使用 accuracy 作为奖励，则需要一个 `<font style="color:rgb(0, 0, 0);">solution</font>` 列来计算准确率。

示例数据集格式：

```bash
{"messages": [{"role": "user", "content": "Tell me tomorrow's weather"}]}
{"messages": [{"role": "user", "content": "What is 1 + 1?"}, {"role": "assistant", "content": "It equals 2"}, {"role": "user", "content": "What about adding 1?"}]}
{"messages": [{"role": "user", "content": "What is your name?"}]}
```

关于其他 RLHF 算法的数据集准备，请参考[自定义数据集文档](https://swift.readthedocs.io/zh-cn/latest/Customization/%E8%87%AA%E5%AE%9A%E4%B9%89%E6%95%B0%E6%8D%AE%E9%9B%86.html#rlhf)。

数据集要求的注意事项：

+ **奖励函数计算**：数据集格式取决于所使用的奖励函数。可能需要额外的列来支持特定的奖励计算。例如：
    - 当使用内置的 accuracy 或 cosine 奖励时，数据集必须包含一个 `<font style="color:rgb(0, 0, 0);">solution</font>` 列以计算回复的准确性。
    - 数据集中的其他列将作为 `<font style="color:rgb(0, 0, 0);">**kwargs</font>` 传递给奖励函数以实现进一步的自定义。
+ **自定义奖励函数**：为了根据您的具体需求调整奖励函数，可以参考链接[外部奖励插件](https://github.com/modelscope/ms-swift/tree/main/examples/train/grpo/plugin)。该插件提供了实现自定义奖励函数的示例和模板。

在训练过程中，我们使用 vLLM 加速采样过程。通过设置 `<font style="color:rgb(0, 0, 0);">num_infer_workers=8</font>` ，我们为每个设备部署一个 vLLM 引擎以加快采样速度。

```bash
# 70G*8
CUDA_VISIBLE_DEVICES=0,1,2,3,4,5,6,7 \
NPROC_PER_NODE=8 \
swift rlhf \
    --rlhf_type grpo \
    --model Qwen/Qwen3-8B-ckpt \
    --train_type full \
    --dataset 'AI-MO/NuminaMath-TIR#5000' \
    --torch_dtype bfloat16 \
    --num_train_epochs 1 \
    --per_device_train_batch_size 2 \
    --per_device_eval_batch_size 2 \
    --learning_rate 1e-6 \
    --save_total_limit 2 \
    # --logging_steps 5 \
    --output_dir output_rl \
    --gradient_accumulation_steps 1 \
    --warmup_ratio 0.05 \
    --dataloader_num_workers 4 \
    --max_completion_length 8192 \
    --reward_funcs accuracy \
    # --external_plugins /path/to/reward.py \  # 自定义奖励函数
    # --reward_funcs format_reward process_reward outcome_reward \
    # --reward_weights 0.7 1.0 1.3 \
    --num_generations 16 \  # Group Size
    # --beta 0 \  # 去除 KL 散度
    
    --use_vllm true \
    --vllm_gpu_memory_utilization 0.8 \
    --vllm_max_model_len 32768 \
    # --vllm_server_host 172.28.21.174 \  # 推理集群 IP
    # --vllm_server_port 8000 \
    --sleep_level 1 \
    --offload_model true \
    --offload_optimizer true \
    --gc_collect_after_offload true \
    --deepspeed zero3 \
    --num_infer_workers 8 \
    --tensor_parallel_size 1 \
    --temperature 1.0 \
    --top_p 0.85 \
    --log_completions true \
    --overlong_filter true
```

### 自定义奖励函数
奖励函数文件 (`reward.py`)：

```python
from swift.llm import register_reward_fn
import re
import numpy as np

@register_reward_fn('format_reward')
def format_reward(completions, **kwargs):
    """格式奖励：检查结构完整性"""
    rewards = []
    pattern = r'<thinking>.*?</thinking>.*?<action>.*?</action>.*?<conclusion>.*?</conclusion>'

    for completion in completions:
        if re.search(pattern, completion, re.DOTALL):
            rewards.append(1.0)
        else:
            rewards.append(0.0)

    return rewards

@register_reward_fn('process_reward')
def process_reward(completions, **kwargs):
    """过程平滑奖励"""
    ground_truths = kwargs.get('ground_truths', [])
    rewards = []

    for completion, gt in zip(completions, ground_truths):
        # 提取预测动作
        pred_action = extract_action(completion)
        optimal_action = gt['optimal_action']

        if pred_action is None:
            rewards.append(0.0)
            continue

        # 计算动作质量分数
        reward = calculate_action_quality(pred_action, optimal_action)
        rewards.append(reward)

    return rewards

def calculate_action_quality(pred_action, optimal_action):
    """计算动作质量（示例：坐标型动作）"""
    if pred_action['type'] != optimal_action['type']:
        return 0.0

    # 假设是坐标型动作
    if 'coordinates' in pred_action:
        pred_coord = pred_action['coordinates']
        target_region = optimal_action['target_region']

        # 双线性平滑打分
        cx, cy = (target_region[0] + target_region[2]) / 2, \
        (target_region[1] + target_region[3]) / 2
        width = target_region[2] - target_region[0]
        height = target_region[3] - target_region[1]

        dx = abs(pred_coord[0] - cx) / (width / 2)
        dy = abs(pred_coord[1] - cy) / (height / 2)

        if dx > 1.0 or dy > 1.0:
            return 0.0

        distance_factor = (dx**2 + dy**2) / 2
        return max(0.0, 1.0 - distance_factor)

    return 1.0

@register_reward_fn('outcome_reward')
def outcome_reward(completions, **kwargs):
    """结果奖励：验证任务完成质量"""
    solutions = kwargs.get('solutions', [])
    rewards = []

    for completion, solution in zip(completions, solutions):
        # 提取模型的最终决策
        decision = extract_decision(completion)

        # 与标准答案对比
        if decision == solution:
            rewards.append(1.0)
        else:
            rewards.append(0.0)

    return rewards
```

****

## Megatron-SWIFT
ms-swift 引入了 Megatron 并行技术以加速大模型的训练。支持的模型可以在[支持的模型文档](https://swift.readthedocs.io/zh-cn/latest/Instruction/%E6%94%AF%E6%8C%81%E7%9A%84%E6%A8%A1%E5%9E%8B%E5%92%8C%E6%95%B0%E6%8D%AE%E9%9B%86.html)中找到。

关于环境准备以及 HF 和 MCore 模型权重的转换，可以参考[Megatron-SWIFT训练文档](https://swift.readthedocs.io/zh-cn/latest/Instruction/Megatron-SWIFT%E8%AE%AD%E7%BB%83.html)。这里不展开介绍。

我们将使用阿里云 DLC 启动训练。训练环境由2台配备8卡 80GiB A800 GPU 组成。关于多节点启动方法的更多信息，请参考[这里](https://github.com/modelscope/ms-swift/tree/main/examples/train/multi-node)。

```bash
# https://help.aliyun.com/zh/pai/user-guide/general-environment-variables
# Ensure that the weight-saving paths on the two nodes are identical.
NNODES=$WORLD_SIZE \
NODE_RANK=$RANK \
megatron sft \
    --load Qwen3-30B-A3B-Base-mcore \
    --dataset 'liucong/Chinese-DeepSeek-R1-Distill-data-110k-SFT' \
    --tensor_model_parallel_size 2 \
    --expert_model_parallel_size 8 \
    --moe_grouped_gemm true \
    --moe_shared_expert_overlap true \
    --moe_aux_loss_coeff 0.01 \
    --micro_batch_size 1 \
    --global_batch_size 16 \
    --packing true \
    --recompute_granularity full \
    --recompute_method uniform \
    --recompute_num_layers 1 \
    --train_iters 2000 \
    --eval_iters 50 \
    --finetune true \
    --cross_entropy_loss_fusion true \
    --lr 1e-5 \
    --lr_warmup_iters 100 \
    --min_lr 1e-6 \
    --save megatron_output/Qwen3-30B-A3B-Base \
    --eval_interval 200 \
    --save_interval 200 \
    --max_length 8192 \
    --num_workers 8 \
    --dataset_num_proc 8 \
    --no_save_optim true \
    --no_save_rng true \
    --sequence_parallel true \
    --use_flash_attn true
```

自定义数据集格式与 `<font style="color:rgb(0, 0, 0);">swift</font><font style="color:rgb(0, 0, 0);"> </font><font style="color:rgb(0, 0, 0);">sft</font>` 相同，详见之前章节。只需指定 `<font style="color:rgb(0, 0, 0);">--dataset</font><font style="color:rgb(0, 0, 0);"> </font><font style="color:rgb(0, 0, 0);"><dataset_path></font>` 即可。

使用 `<font style="color:rgb(0, 0, 0);">megatron</font><font style="color:rgb(0, 0, 0);"> </font><font style="color:rgb(0, 0, 0);">sft</font>` 和 `<font style="color:rgb(0, 0, 0);">swift</font><font style="color:rgb(0, 0, 0);"> </font><font style="color:rgb(0, 0, 0);">sft</font>` 在对 Qwen3-30B-A3B 模型进行全参数微调的训练速度和 GPU 显存使用对比情况如下：

| | Megatron-LM | DeepSpeed-ZeRO2 | DeepSpeed-ZeRO3 |
| --- | --- | --- | --- |
| 训练速度 | 9.6s/it | - | 91.2s/it |
| 显存使用 | 16 * 60GiB | OOM | 16 * 80GiB |


## 总结
以上为使用 ms-swift 训练 Qwen3 系列模型的最佳实践。如果在使用过程中遇到任何困难，请在[此 issue](https://github.com/modelscope/ms-swift/issues/4030)中参与讨论。
