# LLAMA-Factory 实战

> + **官方文档指南 **[**LLaMA Factory**](https://llamafactory.readthedocs.io/zh-cn/latest/)
> + **Qwen 有监督微调指南**
>     - [**LLaMA-Factory - Qwen**](https://qwen.readthedocs.io/zh-cn/latest/training/SFT/llama_factory.html)
>     - [**Qwen2.5 Collection**](https://huggingface.co/collections/Qwen/qwen25-66e81a666513e518adb90d9e)
>



## 介绍
**LlamaFactory 一键式LLM训练、微调工具介绍与实践**

![](../../img/e24e80e1ada0f57b.jpeg)

<u>LlamaFactory基于</u><u> </u>[<u>PEFT</u>](https://github.com/huggingface/peft)<u>、</u>[<u>TRL</u>](https://github.com/huggingface/trl)<u>、</u>[<u>QLoRA</u>](https://github.com/artidoro/qlora)<u>进行二次封装</u>，从而可以快速开始SFT和RLHF微调。同时，引入GaLore和Unsloth等方案，能降低训练显存占用。

**LlamaFactory支持单机单卡，同时整合了accelerate和deepseed的单机多卡、多机多卡分布式训练。**



**特性**

+ **多种模型**：LLaMA、LLaVA、MistralMixtral-MoE、Qwen、Yi、Gemma、Baichuan、ChatGLM、Phi 等等。
+ **集成方法**：（增量）预训练、（多模态）指令监督微调、奖励模型训练、PPO 训练、DPO 训练、KTO 训练、ORPO 训练等等。
+ **多种精度**：16 比特全参数微调、冻结微调、LoRA 微调和基于 AQLM/AWQ/GPTQ/LLM.int8/HQQ/EETQ 的 2/3/4/5/6/8 比特 QLoRA 微调。
+ **先进算法**：GaLore、BAdam、Adam-mini、DoRA、LongLoRA、LLaMA Pro、Mixture-of-Depths、LoRA+、LoftQ、PiSSA 和 Agent 微调。
+ **实用技巧**：FlashAttention-2、Unsloth、RoPE scaling、NEFTune 和 rsLoRA。
+ **实验监控**：配备有零代码可视化的一站式网页微调界面 LlamaBoard（该模式目前仅支持单卡训练）、TensorBoard、Wandb、MLflow 等等。
+ **极速推理**：基于 vLLM 的 OpenAI 风格 API、浏览器界面和命令行接口。



**训练方法**

![](../../img/a4912d2afbde1522.png)



## 软件依赖
| 必需项 | 至少 | 推荐 |
| --- | --- | --- |
| python | 3.8 | 3.11 |
| torch | 1.13.1 | 2.4.0 |
| transformers | 4.41.2 | 4.43.4 |
| datasets | 2.16.0 | 2.20.0 |
| accelerate | 0.30.1 | 0.32.0 |
| peft | 0.11.1 | 0.12.0 |
| trl | 0.8.6 | 0.9.6 |


| 可选项 | 至少 | 推荐 |
| --- | --- | --- |
| CUDA | 11.6 | 12.2 |
| deepspeed | 0.10.0 | 0.14.0 |
| bitsandbytes | 0.39.0 | 0.43.1 |
| vllm | 0.4.3 | 0.5.0 |
| flash-attn | 2.3.0 | 2.6.3 |




## 硬件依赖
* _估算值_

| 方法 | 精度 | 7B | 13B | 30B | 70B | 110B | 8x7B | 8x22B |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Full | AMP | 120GB | 240GB | 600GB | 1200GB | 2000GB | 900GB | 2400GB |
| Full | 16 | 60GB | 120GB | 300GB | 600GB | 900GB | 400GB | 1200GB |
| Freeze | 16 | 20GB | 40GB | 80GB | 200GB | 360GB | 160GB | 400GB |
| LoRA | 16 | 16GB | 32GB | 64GB | 160GB | 240GB | 120GB | 320GB |
| QLoRA | 8 | 10GB | 20GB | 40GB | 80GB | 140GB | 60GB | 160GB |
| QLoRA | 4 | 6GB | 12GB | 24GB | 48GB | 72GB | 30GB | 96GB |
| QLoRA | 2 | 4GB | 8GB | 16GB | 24GB | 48GB | 18GB | 48GB |




## 使用LlamaFactory
> [https://github.com/hiyouga/LLaMA-Factory/tree/main/examples](https://github.com/hiyouga/LLaMA-Factory/tree/main/examples)
>
> [https://qwen.readthedocs.io/zh-cn/latest/training/SFT/llama_factory.html](https://qwen.readthedocs.io/zh-cn/latest/training/SFT/llama_factory.html)
>

### 环境搭建
```bash
git clone https://github.com/hiyouga/LLaMA-Factory.git
cd LLaMA-Factory
pip install -r requirements.txt -i https://pypi.tuna.tsinghua.edu.cn/simple

# llamafactory-cli: command not found #3885
pip install -e .[torch,bitsandbytes,metrics]
pip install flash-attn --no-build-isolation
pip install deepspeed==0.14.4

# 可选的额外依赖项：torch、torch-npu、metrics、deepspeed、bitsandbytes、hqq、eetq、gptq、awq、aqlm、vllm、galore、badam、qwen、modelscope、quality 
```

<mark>如你使用 </mark>[<mark>FlashAttention-2</mark>](https://github.com/Dao-AILab/flash-attention)<mark> ，请确保你的CUDA版本在11.6以上</mark>。

遇到包冲突时，可使用 `<font style="color:rgb(31, 35, 40);">pip install --no-deps -e .</font>` 解决。



### 数据集构建
LLaMA-Factory 在 `<font style="color:rgb(0, 0, 0);">data</font>` 文件夹中提供了多个训练数据集，您可以直接使用它们。如果您打算使用自定义数据集，请按照以下方式准备您的数据集。将您的数据以 `<font style="color:rgb(0, 0, 0);">json</font>` 格式进行组织，并将数据放入 data 文件夹中。LLaMA-Factory 支持以 `<font style="color:rgb(0, 0, 0);">alpaca</font>` 或 `<font style="color:rgb(0, 0, 0);">sharegpt</font>` 格式的数据集。



#### SFT 数据
指令监督微调(Instruct Tuning)通过让模型学习详细的指令以及对应的回答来优化模型在特定指令下的表现。

<mark>在进行指令监督微调时， </mark>`<font style="color:rgb(0, 0, 0);background-color:#FBF5CB;">instruction</font>`<mark> 列对应的内容会与 </mark>`<font style="color:rgb(0, 0, 0);background-color:#FBF5CB;">input</font>`<mark> 列对应的内容拼接后作为最终的人类输入，即人类输入为 </mark>`<font style="color:rgb(0, 0, 0);background-color:#FBF5CB;">instruction\ninput</font>`<mark>。而 </mark>`<font style="color:rgb(0, 0, 0);background-color:#FBF5CB;">output</font>`<mark> 列对应的内容为模型回答。</mark>

+ `<font style="color:rgb(0, 0, 0);">alpaca</font>` 格式的数据集应遵循以下格式：

```json
[
  {
    "instruction": "用户指令（必填）",
    "input": "用户输入（选填）",
    "output": "模型回答（必填）",
    "system": "系统提示词（选填）",
    "history": [
      ["第一轮指令（选填）", "第一轮回答（选填）"],
      ["第二轮指令（选填）", "第二轮回答（选填）"]
    ]
  }
]
```

对于上述格式的数据， `<font style="color:rgb(0, 0, 0);">data/</font>[**dataset_info.json**](https://github.com/hiyouga/LLaMA-Factory/blob/main/data/dataset_info.json)` 中的 **数据集描述** 应为：

```json
"dataset_name": {
  "file_name": "dataset_name.json",
  "columns": {
    "prompt": "instruction",
    "query": "input",
    "response": "output",
    "system": "system",
    "history": "history"
  }
}
```



+ `<font style="color:rgb(0, 0, 0);">sharegpt</font>` 格式的数据集应遵循以下格式：

```json
[
  {
    "conversations": [
      {
        "from": "human",
        "value": "user instruction"
      },
      {
        "from": "gpt",
        "value": "model response"
      }
    ],
    "system": "system prompt (optional)",
    "tools": "tool description (optional)"
  }
]
```

对于上述格式的数据， `<font style="color:rgb(0, 0, 0);">dataset_info.json</font>` 中的 **数据集描述** 应为：

```json
"数据集名称": {
  "file_name": "data.json",
  "formatting": "sharegpt",
  "columns": {
    "messages": "conversations",
    "system": "system",
    "tools": "tools"
  }
}
```



#### 偏好数据集
<mark>偏好数据集用于奖励模型训练、DPO 训练和 ORPO 训练。</mark>

[一些研究](https://openai.com/index/instruction-following/) 表明通过让模型学习“什么更好”可以使得模型更加迎合人类的需求。 甚至可以使得参数相对较少的模型的表现优于参数更多的模型。

偏好数据集需要在 `<font style="color:rgb(0, 0, 0);">chosen</font>` 列中提供更优的回答，并在 `<font style="color:rgb(0, 0, 0);">rejected</font>` 列中提供更差的回答，在一轮问答中其格式如下：

```json
[
  {
    "instruction": "人类指令（必填）",
    "input": "人类输入（选填）",
    "chosen": "优质回答（必填）",
    "rejected": "劣质回答（必填）"
  }
]
```

对于上述格式的数据，`<font style="color:rgb(31, 35, 40);">dataset_info.json</font>` 中的_数据集描述_应为：

```json
"数据集名称": {
  "file_name": "data.json",
  "ranking": true,
  "columns": {
    "prompt": "instruction",
    "query": "input",
    "chosen": "chosen",
    "rejected": "rejected"
  }
}
```



#### KTO 数据集格式 
> [样例数据集](https://github.com/hiyouga/LLaMA-Factory/blob/main/data/kto_en_demo.json)
>

KTO 数据集需要额外添加一个 `<font style="color:rgb(31, 35, 40);">kto_tag</font>` 列，包含 bool 类型的人类反馈。

```plain
[
  {
    "instruction": "人类指令（必填）",
    "input": "人类输入（选填）",
    "output": "模型回答（必填）",
    "kto_tag": "人类反馈 [true/false]（必填）"
  }
]
```

对于上述格式的数据，`<font style="color:rgb(31, 35, 40);">dataset_info.json</font>` 中的_数据集描述_应为：

```plain
"数据集名称": {
  "file_name": "data.json",
  "columns": {
    "prompt": "instruction",
    "query": "input",
    "response": "output",
    "kto_tag": "kto_tag"
  }
}
```



### 训练参数介绍🔥
> [https://llamafactory.readthedocs.io/zh-cn/latest/getting_started/sft.html](https://llamafactory.readthedocs.io/zh-cn/latest/getting_started/sft.html)
>

**关于微调时配置参数的完整列表和解释可以通过如下命令来获取**（该配置指定了模型参数、微调方法参数、数据集参数以及评估参数等）

```bash
Usage:                                                             
llamafactory-cli api -h: 			launch an OpenAI-style API server       
llamafactory-cli chat -h: 		launch a chat interface in CLI         
llamafactory-cli eval -h: 		evaluate models                        
llamafactory-cli export -h: 	merge LoRA adapters and export model 
llamafactory-cli train -h: 		train models                          
llamafactory-cli webchat -h: 	launch a chat interface in Web UI   
llamafactory-cli webui: 			launch LlamaBoard                    
llamafactory-cli version: 		show version info                   
```



这里我对部分关键的参数做一下解释

![https://llamafactory.readthedocs.io/zh-cn/latest/getting_started/sft.html](../../img/a2d88c4e3097f463.png)

其中，不同模型对应的 template 也不同，请参考 [https://github.com/hiyouga/LLaMA-Factory?tab=readme-ov-file#supported-models](https://github.com/hiyouga/LLaMA-Factory?tab=readme-ov-file#supported-models) 获取不同模型的模板定义，否则会回答结果会很奇怪或导致重复生成等现象的出现。chat 版本的模型基本都需要指定

![https://llamafactory.readthedocs.io/zh-cn/latest/advanced/adapters.html](../../img/eb37265de47141a6.png)



可选参数解释 [https://blog.csdn.net/qq_43691827/article/details/140486701](https://blog.csdn.net/qq_43691827/article/details/140486701)

```bash
# 可选参数
 
# 模型和适配器相关
--adapter_name_or_path  # 描述: 适配器的名称或路径。
--adapter_folder  # 描述: 适配器文件夹路径。
--cache_dir  # 描述: 缓存目录。
--use_fast_tokenizer / --no_use_fast_tokenizer  # 描述: 是否使用快速分词器。
--resize_vocab  # 描述: 是否调整词汇表大小。
--split_special_tokens  # 描述: 是否拆分特殊标记。
--new_special_tokens  # 描述: 新的特殊标记。
--model_revision  # 描述: 模型修订版本。
--low_cpu_mem_usage / --no_low_cpu_mem_usage  # 描述: 是否使用低 CPU 内存。
 
# 量化和推理相关
--quantization_method {bitsandbytes,hqq,eetq}  # 描述: 量化方法。
--quantization_bit  # 描述: 量化位数。
--quantization_type {fp4,nf4}  # 描述: 量化类型。
--double_quantization / --no_double_quantization  # 描述: 是否进行双重量化。
--quantization_device_map {auto}  # 描述: 量化设备映射。
--rope_scaling {linear,dynamic}  # 描述: ROPE 缩放。
--flash_attn {auto,disabled,sdpa,fa2}  # 描述: 闪存注意力设置。
--shift_attn  # 描述: 是否移位注意力。
--mixture_of_depths {convert,load}  # 描述: 深度混合策略。
--use_unsloth  # 描述: 是否使用 Unsloth。
--visual_inputs  # 描述: 是否包含视觉输入。
 
# 训练相关
--moe_aux_loss_coef  # 描述: MOE 辅助损失系数。
--disable_gradient_checkpointing  # 描述: 是否禁用梯度检查点。
--upcast_layernorm  # 描述: 是否上转换 LayerNorm。
--upcast_lmhead_output  # 描述: 是否上转换 LM 头输出。
--train_from_scratch  # 描述: 是否从头开始训练。
--infer_backend {huggingface,vllm}  # 描述: 推理后端。
--vllm_maxlen  # 描述: vLLM 最大长度。
--vllm_gpu_util  # 描述: vLLM GPU 利用率。
--vllm_enforce_eager  # 描述: 是否强制启用 eager 模式。
--vllm_max_lora_rank  # 描述: vLLM 最大 LoRA 排名。
--offload_folder  # 描述: 离线文件夹路径。
--use_cache / --no_use_cache  # 描述: 是否使用缓存。
--infer_dtype {auto,float16,bfloat16,float32}  # 描述: 推理数据类型。
--hf_hub_token  # 描述: Hugging Face Hub 令牌。
--ms_hub_token  # 描述: ModelScope Hub 令牌。
 
# 导出相关
--export_dir  # 描述: 导出目录。
--export_size  # 描述: 导出大小。
--export_device {cpu,auto}  # 描述: 导出设备。
--export_quantization_bit  # 描述: 导出量化位数。
--export_quantization_dataset  # 描述: 导出量化数据集。
--export_quantization_nsamples  # 描述: 导出量化样本数。
--export_quantization_maxlen  # 描述: 导出量化最大长度。
--export_legacy_format  # 描述: 是否导出为遗留格式。
--export_hub_model_id  # 描述: 导出到 Hub 的模型 ID。
--print_param_status  # 描述: 是否打印参数状态。
 
# 数据和训练配置
--template  # 描述: 数据模板。
--dataset  # 描述: 数据集名称。
--dataset_dir  # 描述: 数据集目录。
--split  # 描述: 数据集拆分。
--cutoff_len  # 描述: 截断长度。
--train_on_prompt  # 描述: 是否在提示上训练。
--streaming  # 描述: 是否启用流式传输。
--buffer_size  # 描述: 缓冲区大小。
--mix_strategy {concat,interleave_under,interleave_over}  # 描述: 数据混合策略。
--interleave_probs  # 描述: 混合概率。
--overwrite_cache  # 描述: 是否覆盖缓存。
--preprocessing_num_workers  # 描述: 预处理工作线程数。
--max_samples  # 描述: 最大样本数。
--eval_num_beams  # 描述: 评估时使用的 beam 数量。
--ignore_pad_token_for_loss / --no_ignore_pad_token_for_loss  # 描述: 是否在计算损失时忽略填充标记。
--val_size  # 描述: 验证集大小。
--packing  # 描述: 是否启用数据打包。
--neat_packing  # 描述: 是否启用整洁打包。
--tool_format  # 描述: 工具格式。
--tokenized_path  # 描述: 分词后的数据路径。
 
# 训练过程控制
--overwrite_output_dir  # 描述: 是否覆盖输出目录。
--do_train  # 描述: 是否进行训练。
--do_eval  # 描述: 是否进行评估。
--do_predict  # 描述: 是否进行预测。
--eval_strategy {no,steps,epoch}  # 描述: 评估策略。
--prediction_loss_only  # 描述: 是否只计算预测损失。
--per_device_train_batch_size  # 描述: 每个设备的训练批次大小。
--per_device_eval_batch_size  # 描述: 每个设备的评估批次大小。
--per_gpu_train_batch_size  # 描述: 每个 GPU 的训练批次大小。
--per_gpu_eval_batch_size  # 描述: 每个 GPU 的评估批次大小。
--gradient_accumulation_steps  # 描述: 梯度累积步数。
--eval_accumulation_steps  # 描述: 评估累积步数。
--eval_delay  # 描述: 评估延迟。
--learning_rate  # 描述: 学习率。
--weight_decay  # 描述: 权重衰减。
--adam_beta1  # 描述: Adam 优化器的 beta1 参数
```



### SFT 训练
#### 一站式 LLaMA Board 可视化微调
LLaMA-Factory提供了模型训练全链路的一站式WebUI board，这个board将训练大模型主要的链路和操作都在一个页面中进行了整合，所有参数都可以可视化地编辑和操作。通过以下命令启动

```bash
CUDA_VISIBLE_DEVICES=0 llamafactory-cli webui
```

| **注意：目前webui版本只支持单机单卡和单机多卡，如果是多机多卡请使用命令行版本** |
| :--- |




#### Full-Parameter Fine-Tuning🔥
全参微调指的是在训练过程中对于预训练模型的所有权重都进行更新，但其对显存的要求是巨大的。

```bash
CUDA_VISIBLE_DEVICES=0,3,4,5,6,7 python src/train.py \
\
--model_name_or_path ..../Qwen1.5-1.8B-Chat \
--stage sft \	# 指令监督微调模式
--do_train true \  # 表示进行训练
--finetuning_type full \  # 微调的方法 full lora
--deepspeed examples/deepspeed/ds_z3_config.json \  # deepspeed配置
--flash_attn fa2 \  # 看情况
\
--dataset cantonese-mandarin-translations \  # 使用的数据集
--template qwen \  # 提示模板：构建提示词时使用的模板 default
--cutoff_len 1024 \	 # 代表训练数据的最大长度，超出会截断
--max_samples 100000000 \  # 最大样本数
--overwrite_cache true \  # 表示是否覆盖缓存文件
--preprocessing_num_workers 16 \
\
--output_dir /lpai/output/models/qwen1.5-cantonese-1.8b-chat \ # 断点保存：保存模型断点的位置
--logging_steps 10 \ # 日志间隔：每两次日志输出间的更新步数
--save_steps 500 \  # 保存间隔：每两次断点保存间的更新步数
--save_total_limit 3 \
--plot_loss true \   # 绘制损失函数图
--overwrite_output_dir true \
\
--per_device_train_batch_size 1 \  # 批处理大小：每块 GPU 上处理的样本数量
--gradient_accumulation_steps 8 \  # #梯度累积步数，相当于“变相”扩大batch size（节省显存的方法，避免 OOM）
--learning_rate 5.0e-6 \  # 学习率：AdamW优化器的初始学习率
--num_train_epochs 3.0 \  # 训练轮数：需要执行的训练总轮数
--lr_scheduler_type cosine \  # 学习率调节器
--warmup_ratio 0.1 \
--bf16 true \  # 计算类型：是否启用fp16或bf16混合精度训练。
--ddp_timeout 180000000 \
--save_only_model true \
\
--val_size 0.1 \
--per_device_eval_batch_size 1 \
--eval_strategy steps \
--eval_steps 500
```



**全参指令微调：**

```bash
FORCE_TORCHRUN=1 \
llamafactory-cli train examples/train_full/qwen_full_sft.yaml
```

全参 + DeepSpeed ZeRO-3的指令微调：

```bash
CUDA_VISIBLE_DEVICES=0,3,4,5,6,7 \
FORCE_TORCHRUN=1 llamafactory-cli train examples/train_full/qwen_full_sft_ds3.yaml
```

全参 DPO/ORPO/SimPO Training

```bash
llamafactory-cli train examples/train_full/qwen_full_dpo.yaml
```

全参 KTO Training

```bash
llamafactory-cli train examples/train_full/qwen_full_kto.yaml
```



训练过程中，系统会按照logging_steps的参数设置，定时输出训练日志，包含当前loss，训练进度等

<u>训练完后就可以在设置的output_dir下看到如下内容，主要包含3部分</u>

1. adapter开头的就是 LoRA保存的结果了，后续用于模型推理融合
2. training_loss 和trainer_log等记录了训练的过程指标
3. 其他是训练当时各种参数的备份



#### LoRA Fine-Tuning🔥
[https://qwen.readthedocs.io/zh-cn/latest/training/SFT/llama_factory.html](https://qwen.readthedocs.io/zh-cn/latest/training/SFT/llama_factory.html)

```python
CUDA_VISIBLE_DEVICES=0 llamafactory-cli train \
--stage sft \
--do_train \
--model_name_or_path $MODEL_PATH \
--dataset your_dataset \
#--dataset_dir ./data \
--template qwen \
--finetuning_type lora \
--lora_target q_proj,v_proj \
--output_dir $OUTPUT_PATH \
--overwrite_cache \
--overwrite_output_dir \

--cutoff_len 4096 \
--preprocessing_num_workers 16 \
--per_device_eval_batch_size 1 \
--per_device_train_batch_size 4 \
--gradient_accumulation_steps 4 \

--logging_steps 50 \
--warmup_steps 100 \
--weight_decay 0.1 \
--eval_steps 50 \
--evaluation_strategy steps \
--load_best_model_at_end \
--max_samples 10000000 \
--val_size 0.1 \

--learning_rate 5e-6 \
--lr_scheduler_type cosine \
--logging_steps 50 \
--cutoff_len 4096 \
--save_steps 1000 \
--plot_loss \
--num_train_epochs 3 \
--bf16
```

其中一个需要注意的参数是 `<font style="color:rgb(0, 0, 0);">cutoff_len</font>` ，它代表训练数据的最大长度。通过控制这个参数，可以避免出现OOM（内存溢出）错误。



基于LoRA的指令微调：

```bash
llamafactory-cli train examples/train_lora/llama3_lora_sft.yaml
```

基于LoRA和DeepSpeed ZeRO-3的指令微调：

```bash
FORCE_TORCHRUN=1 llamafactory-cli train examples/train_lora/llama3_lora_sft_ds3.yaml
```

PPO Training

```bash
llamafactory-cli train examples/train_lora/llama3_lora_ppo.yaml
```

DPO/ORPO/SimPO Training

```bash
llamafactory-cli train examples/train_lora/llama3_lora_dpo.yaml
```

KTO Training

```bash
llamafactory-cli train examples/train_lora/llama3_lora_kto.yaml
```



#### QLoRA Fine-Tuning
使用 4/8 位 Bitsandbytes/HQQ/EETQ 量化进行监督微调（推荐）

```bash
llamafactory-cli train examples/train_qlora/llama3_lora_sft_otfq.yaml
```

使用 4/8 位 GPTQ 量化进行监督微调（推荐）

```bash
llamafactory-cli train examples/train_qlora/llama3_lora_sft_gptq.yaml
```

使用 4/8 位 AWQ 量化进行监督微调（推荐）

```bash
llamafactory-cli train examples/train_qlora/llama3_lora_sft_awq.yaml
```



#### LoRA 合并导出
> [https://llamafactory.readthedocs.io/zh-cn/latest/getting_started/merge_lora.html](https://llamafactory.readthedocs.io/zh-cn/latest/getting_started/merge_lora.html)
>

当我们基于预训练模型训练好 LoRA 适配器后，我们不希望在每次推理的时候分别加载预训练模型和 LoRA 适配器，因此我们需要将预训练模型和 LoRA 适配器合并导出成一个模型。根据是否量化以及量化算法的不同，导出的配置文件有所区别。

```python
# llamafactory-cli export examples/merge_lora/llama3_lora_sft.yaml

python src/export_model.py \
--model_name_or_path path_to_llama_model \
--adapter_name_or_path path_to_checkpoint \
--template default \
--finetuning_type lora \
--export_dir path_to_export \
--export_size 2 \
--export_legacy_format False
```

最后，可以使用加载模型测试微调结果。



### RLHF
由于在监督微调中语言模型学习的数据来自互联网，所以模型可能无法很好地遵循用户指令，甚至可能输出非法、暴力的内容，因此我们需要将模型行为与用户需求对齐(alignment)。 通过 RLHF(Reinforcement Learning from Human Feedback) 方法，我们可以通过人类反馈来进一步微调模型，使得模型能够更好更安全地遵循用户指令。



#### 奖励模型训练
```bash
CUDA_VISIBLE_DEVICES=0 python src/train_bash.py \
    --stage rm \
    --model_name_or_path path_to_llama_model \
    --do_train \
    --dataset comparison_gpt4_zh \              # 奖励模型训练数据集
    --template default \
    --finetuning_type lora \
    --lora_target W_pack \
    --resume_lora_training False \              # 接着上次的LoRA权重训练或创建一个新的LoRA权重
    --checkpoint_dir path_to_sft_checkpoint \   # 指令微调模型的断点
    --output_dir path_to_rm_checkpoint \        # 奖励模型的输出位置
    --per_device_train_batch_size 2 \
    --gradient_accumulation_steps 4 \
    --lr_scheduler_type cosine \
    --logging_steps 10 \
    --save_steps 1000 \
    --learning_rate 1e-6 \
    --num_train_epochs 1.0 \
    --plot_loss \
    --fp16
```

#### PPO Training
```bash
llamafactory-cli train examples/train_lora/llama3_lora_ppo.yaml
```



#### DPO/ORPO/SimPO Training
丢弃奖励模型， 进而直接基于人类偏好训练我们的语言模型，这大大简化了训练过程。

```bash
llamafactory-cli train examples/train_lora/llama3_lora_dpo.yaml
```

```bash
CUDA_VISIBLE_DEVICES=0,3,4,5,6,7 python src/train.py \
--model_name_or_path /xxx
--stage dpo \	# dpo 对齐模式
--do_train true \  # 表示进行训练
--finetuning_type full \  # 微调的方法 full lora
--deepspeed examples/deepspeed/ds_z3_offload_config.json \  # deepspeed配置
--flash_attn fa2 \
\
--dataset dpo_data \  # 使用的数据集
--template qwen \  # 提示模板：构建提示词时使用的模板 default
--cutoff_len 2048 \
--max_samples 1000 \
--overwrite_cache true \  # 表示是否覆盖缓存文件
--preprocessing_num_workers 16 \
\
--output_dir saves/qwen-7b/full/dpo \ # 断点保存：保存模型断点的位置
--logging_steps 10 \ # 日志间隔：每两次日志输出间的更新步数
--save_steps 500 \  # 保存间隔：每两次断点保存间的更新步数
--save_total_limit 3 \
--plot_loss true \   # 绘制损失函数图
--overwrite_output_dir true \
\
--per_device_train_batch_size 1 \  # 批处理大小：每块 GPU 上处理的样本数量
--gradient_accumulation_steps 2 \  # 梯度累积：梯度累积的步数（节省显存的方法）
--learning_rate 5e-6 \  # 学习率：AdamW优化器的初始学习率
--num_train_epochs 3.0 \  # 训练轮数：需要执行的训练总轮数
--lr_scheduler_type cosine \  # 学习率调节器
--warmup_ratio 0.1 \
--bf16 true \  # 计算类型：是否启用fp16或bf16混合精度训练。
--ddp_timeout 180000000 \
--save_only_model true \
\
--val_size 0.1 \
--per_device_eval_batch_size 1 \
--eval_strategy steps \
--eval_steps 500
```



#### KTO Training
KTO(Kahneman-Taversky Optimization) 的出现是为了解决成对的偏好数据难以获得的问题。 KTO使用了一种新的损失函数使其只需二元的标记数据， 即只需标注回答的好坏即可训练，并取得与 DPO 相似甚至更好的效果。

```bash
llamafactory-cli train examples/train_lora/llama3_lora_kto.yaml
```



### 推理 Inferring
LLaMA-Factory 支持多种推理方式。[https://llamafactory.readthedocs.io/zh-cn/latest/getting_started/inference.html](https://llamafactory.readthedocs.io/zh-cn/latest/getting_started/inference.html)

#### 原始模型推理
```python
llamafactory-cli chat examples/inference/llama3.yaml

# ### examples/inference/llama3.yaml
# model_name_or_path: meta-llama/Meta-Llama-3-8B-Instruct
# template: llama3
```

#### 微调模型推理
```bash
llamafactory-cli chat examples/inference/llama3_lora_sft.yaml

# model_name_or_path: meta-llama/Meta-Llama-3-8B-Instruct
# adapter_name_or_path: saves/llama3-8b/lora/sft
# template: llama3
# finetuning_type: lora
```

#### Use Web UI
```bash
llamafactory-cli webchat examples/inference/llama3_lora_sft.yaml
```

#### vLLM 推理
若使用vllm推理框架，请在配置中指定： infer_backend 与 vllm_enforce_eager。

```bash
API_PORT=8000 CUDA_VISIBLE_DEVICES=0 llamafactory-cli api examples/inference/llama3_vllm.yaml

# model_name_or_path: meta-llama/Meta-Llama-3-8B-Instruct
# template: llama3
# infer_backend: vllm
# vllm_enforce_eager: true
```

API 文档请查阅[这里](https://platform.openai.com/docs/api-reference/chat/create)。



#### 批量推理 - 数据集🔥
您可以通过以下命令，使用数据集进行批量推理

```bash
llamafactory-cli train examples/train_full/qwen_full_predict.yaml

# # llama3_lora_predict.yaml
# --stage sft
# --do_predict: true
# --deepspeed: examples/deepspeed/ds_z3_config.json

# --eval_dataset xxx
# --max_samples: 10000 # 
# --output_dir ./saves/LLaMA3-8B/lora/predict 
# --per_device_eval_batch_size: 32
# --predict_with_generate: true

# --num_beams Number of beams for beam search. 1 means no beam search. (default: 1)
# --do_sample [Whether or not to use sampling, use greedy decoding otherwise. (default: True)
# --temperature The value used to modulate the next token probabilities. (default: 0.95)
# --top_p The smallest set of most probable tokens with probabilities that add up to top_p or higher are kept. (default: 0.7)
# --top_k The number of highest probability vocabulary tokens to keep for top-k filtering. (default: 50)
```

如果您需要多卡推理，则需要在配置文件中指定 deepspeed 参数。

与训练脚本主要的参数区别如下两个

| **参数名称** | **参数说明** |
| --- | --- |
| do_predict | 现在是预测模式 |
| predict_with_generate | 现在用于生成文本 |
| max_samples | 每个数据集采样多少用于预测对比 |


最后会在output_dir下看到如下内容

+ generated_predictions.jsonl 文件 输出了要预测的数据集的原始label和模型predict的结果
+ predict_results.json给出了原始label和模型predict的结果，用自动计算的指标数据

这里给相关的指标做一下进一步的解释

| 指标 | 含义 |
| --- | --- |
| BLEU-4 | BLEU（Bilingual Evaluation Understudy）是一种常用的用于评估机器翻译质量的指标。BLEU-4 表示四元语法 BLEU 分数，它衡量模型生成文本与参考文本之间的 n-gram 匹配程度，其中 n=4。值越高表示生成的文本与参考文本越相似，最大值为 100。 |
| predict_rouge-1 和 predict_rouge-2 | ROUGE（Recall-Oriented Understudy for Gisting Evaluation）是一种用于评估自动摘要和文本生成模型性能的指标。ROUGE-1 表示一元 ROUGE 分数，ROUGE-2 表示二元 ROUGE 分数，分别衡量模型生成文本与参考文本之间的单个词和双词序列的匹配程度。值越高表示生成的文本与参考文本越相似，最大值为 100。 |
| predict_rouge-l | ROUGE-L 衡量模型生成文本与参考文本之间最长公共子序列（Longest Common Subsequence）的匹配程度。值越高表示生成的文本与参考文本越相似，最大值为 100。 |
| predict_runtime | 预测运行时间，表示模型生成一批样本所花费的总时间。单位通常为秒。 |
| predict_samples_per_second | 每秒生成的样本数量，表示模型每秒钟能够生成的样本数量。通常用于评估模型的推理速度。 |
| predict_steps_per_second | 每秒执行的步骤数量，表示模型每秒钟能够执行的步骤数量。对于生成模型，一般指的是每秒钟执行生成操作的次数。 |


#### 批量推理 - api
LLaMA-Factory提供了类OpenAI的 API 接口服务，基于uvicorn服务框架进行开发， 使用如下的方式启动

```bash
llamafactory-cli api examples/inference/llama3_lora_sft.yaml

# # examples/inference/llama3_lora_sft.yaml
# model_name_or_path: meta-llama/Meta-Llama-3-8B-Instruct
# adapter_name_or_path: saves/llama3-8b/lora/sft
# template: llama3
# finetuning_type: lora
```

下面是一个启动并调用 api 服务的示例：

```python
# api_call_example.py
from openai import OpenAI

client = OpenAI(api_key="0",base_url="http://0.0.0.0:8000/v1")
messages = [{"role": "user", "content": "Who are you?"}]
result = client.chat.completions.create(messages=messages, model="meta-llama/Meta-Llama-3-8B-Instruct")
print(result.choices[0].message)
```



## 分布式训练
> [https://llamafactory.readthedocs.io/zh-cn/latest/advanced/distributed.html#id14](https://llamafactory.readthedocs.io/zh-cn/latest/advanced/distributed.html#id14)
>

LLaMA-Factory 支持单机多卡和多机多卡分布式训练。同时也支持 DDP , DeepSpeed 和 FSDP 三种分布式引擎。

| 引擎 | 数据切分 | 模型切分 | 优化器切分 | 参数卸载 |
| --- | --- | --- | --- | --- |
| DDP | 支持 | 不支持 | 不支持 | 不支持 |
| DeepSpeed | 支持 | 支持 | 支持 | 支持 |
| FSDP | 支持 | 支持 | 支持 | 支持 |


我们主要是用DeepSpeed来进行分布式训练，DeepSpeed 是由微软开发的一个开源深度学习优化库，旨在提高大模型训练的效率和速度。在使用 DeepSpeed 之前，您需要先估计训练任务的显存大小，再根据任务需求与资源情况选择合适的 ZeRO 阶段。

+ <mark>ZeRO-1: 仅划分优化器参数，每个GPU各有一份完整的模型参数与梯度。</mark>
+ <mark>ZeRO-2: 划分优化器参数与梯度，每个GPU各有一份完整的模型参数。</mark>
+ <mark>ZeRO-3: 划分优化器参数、梯度与模型参数。</mark>

简单来说：从 ZeRO-1 到 ZeRO-3，阶段数越高，显存需求越小，但是训练速度也依次变慢。此外，设置 `offload_param=cpu` 参数会大幅减小显存需求，但会极大地使训练速度减慢。因此，如果您有足够的显存， 应当使用 ZeRO-1，并且确保 `offload_param=none`。



### 调参建议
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



### DeepSpeed 配置文件
LLaMA-Factory提供了使用不同阶段的 DeepSpeed 配置文件的示例。包括：

+ [ZeRO-0](https://llamafactory.readthedocs.io/zh-cn/latest/advanced/distributed.html#zero-0) (不开启)
+ [ZeRO-2](https://llamafactory.readthedocs.io/zh-cn/latest/advanced/distributed.html#zero-2)
+ [ZeRO-2+offload](https://llamafactory.readthedocs.io/zh-cn/latest/advanced/distributed.html#zero2o)
+ [ZeRO-3](https://llamafactory.readthedocs.io/zh-cn/latest/advanced/distributed.html#zero-3)
+ [ZeRO-3+offload](https://llamafactory.readthedocs.io/zh-cn/latest/advanced/distributed.html#zero3o)



### 单机多卡
#### llamafactory-cli🔥
您可以使用 llamafactory-cli 启动 DeepSpeed 引擎进行单机多卡训练。

```python
CUDA_VISIBLE_DEVICES=0,3,4,5,6,7 FORCE_TORCHRUN=1 \
llamafactory-cli train examples/train_full/llama3_full_sft_ds3.yaml
```

为了启动 DeepSpeed 引擎，yaml 配置文件中 `deepspeed` 参数指定了 DeepSpeed 配置文件的路径:

```plain
...
--deepspeed examples/deepspeed/ds_z3_config.json
--deepspeed examples/deepspeed/ds_z3_offload_config.json
...
```

#### deepspeed
您也可以使用 `deepspeed` 指令启动 DeepSpeed 引擎进行单机多卡训练。

```plain
deepspeed --include localhost:1 your_program.py <normal cl args> --deepspeed ds_config.json
```

下面是一个例子：

```plain
deepspeed --num_gpus 8 src/train.py \
--deepspeed examples/deepspeed/ds_z3_config.json \
--stage sft \
--model_name_or_path meta-llama/Meta-Llama-3-8B-Instruct  \
--do_train \
--dataset alpaca_en \
--template llama3 \
--finetuning_type full \
--output_dir  saves/llama3-8b/lora/full \
--overwrite_cache \
--per_device_train_batch_size 1 \
--gradient_accumulation_steps 8 \
--lr_scheduler_type cosine \
--logging_steps 10 \
--save_steps 500 \
--learning_rate 1e-4 \
--num_train_epochs 2.0 \
--plot_loss \
--bf16
```

:::info
备注

使用 `deepspeed` 指令启动 DeepSpeed 引擎时您无法使用 `CUDA_VISIBLE_DEVICES` 指定GPU。而需要：

deepspeed --include localhost:1 your_program.py &lt;normal cl args&gt; --deepspeed ds_config.json

:::



#### accelerate
3、还可以使用`accelerate`指令启动 DeepSpeed 引擎。 首先通过以下命令生成 DeepSpeed 配置文件：

```plain
accelerate config
```

下面提供一个配置文件示例：

```plain
# deepspeed_config.yaml
compute_environment: LOCAL_MACHINE
debug: false
deepspeed_config:
    deepspeed_multinode_launcher: standard
    gradient_accumulation_steps: 8
    offload_optimizer_device: none
    offload_param_device: none
    zero3_init_flag: false
    zero_stage: 3
distributed_type: DEEPSPEED
downcast_bf16: 'no'
enable_cpu_affinity: false
machine_rank: 0
main_process_ip: '192.168.0.1'
main_process_port: 29500
main_training_function: main
mixed_precision: fp16
num_machines: 2
num_processes: 16
rdzv_backend: static
same_network: true
tpu_env: []
tpu_use_cluster: false
tpu_use_sudo: false
use_cpu: false
```

随后，您可以使用以下命令启动训练：

```plain
CUDA_VISIBLE_DEVICES=0,1,2,3,4,5,6,7 \
accelerate launch \
--config_file deepspeed_config.yaml \
train.py llm_config.yaml
```



## 高级选项
### 加速训练
+ FlashAttention 能够加快注意力机制的运算速度，同时减少对内存的使用。
+ Unsloth 框架支持 Llama, Mistral, Phi-3, Gemma, Yi, DeepSeek, Qwen等大语言模型并且支持 4-bit 和 16-bit 的 QLoRA/LoRA 微调，该框架在提高运算速度的同时还减少了显存占用。

```python
flash_attn: fa2
use_unsloth: True
```

### Extras
#### using GaLore
llamafactory-cli train examples/extras/galore/llama3_full_sft.yaml

#### using BAdam
llamafactory-cli train examples/extras/badam/llama3_full_sft.yaml

#### using Adam-mini ✔
```shell
CUDA_VISIBLE_DEVICES=0,1,2 FORCE_TORCHRUN=1 \
llamafactory-cli train examples/extras/adam_mini/qwen2_full_sft.yaml
```



## 🚨FAQs | 常见问题🚨
> [https://github.com/hiyouga/LLaMA-Factory/issues/4614](https://github.com/hiyouga/LLaMA-Factory/issues/4614)
>

### Out-of-memory / 显存溢出
模型训练时显存溢出，通常是由于当前某个设备的剩余显存不足以完成计算任务。可尝试下述方法解决：

1. 降低批处理大小 `<font style="color:rgb(31, 35, 40);">per_device_train_batch_size: </font>`
2. 降低最大序列长度 `<font style="color:rgb(31, 35, 40);">cutoff_len: 256</font>`
3. 设置 `<font style="color:rgb(31, 35, 40);">quantization_bit: 4</font>` 量化模型参数（仅限于 LoRA 方法）
4. 使用 DeepSpeed ZeRO-3 或 FSDP 将模型权重拆分到多个设备
5. 使用分页低精度优化器 `<font style="color:rgb(31, 35, 40);">optim: paged_adamw_8bit</font>`



### 微调效果无法令人满意
微调效果较差，通常是由于训练样本过少，导致模型欠拟合。可尝试下述方法解决：

1. 提高训练数据集的大小
2. 提高训练轮数 `<font style="color:rgb(31, 35, 40);">num_train_epochs: 5.0</font>` 或步数 `<font style="color:rgb(31, 35, 40);">max_steps: 1000</font>`
3. 增大学习率 `<font style="color:rgb(31, 35, 40);">learning_rate: 2.0e-4</font>`



### 胡乱或重复的模型回答
若该问题发生在训练之前，通常是由于使用了未经对齐（base）的模型或不恰当的模板 `<font style="color:rgb(31, 35, 40);">template</font>`，请保证使用对齐后（instruct/chat）的模型和正确的模板 `<font style="color:rgb(31, 35, 40);">template</font>`。  
若该问题发生在训练之后，请检查训练和推理使用的模板 `<font style="color:rgb(31, 35, 40);">template</font>` 是否一致，同时检查是否发生了过拟合。



### 如何模型权重拆分到多个设备上
在训练阶段，请参考 [examples](https://github.com/hiyouga/LLaMA-Factory/blob/main/examples/README_zh.md#%E4%BD%BF%E7%94%A8-deepspeed-zero-3-%E5%B9%B3%E5%9D%87%E5%88%86%E9%85%8D%E6%98%BE%E5%AD%98) 使用 DeepSpeed ZeRO-3（推荐）或 FSDP。  
在推理阶段，模型会被自动加载到所有可用的设备上  


### 如何使用 ORPO 或 SimPO
将[示例脚本](https://github.com/hiyouga/LLaMA-Factory/blob/main/examples/train_lora/llama3_lora_dpo.yaml) 中的 `pref_loss` 改为 `orpo` 或 `simpo`。

  

