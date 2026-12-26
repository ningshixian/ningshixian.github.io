# vLLM

[**vLLM的参数列表及其中文说明**](https://page.om.qq.com/page/OWTLHZzjnfFw6nrRfY0e0oWQ0)

## vllm 简介
vLLM（Very Large Language Models）也是一种高效的大型语言模型推理和部署框架，由加州大学伯克利分校开发。vLLM通过优化内存管理和计算资源的使用，从而实现对大型语言模型的高效推理和部署。vLLM可以支持安装在本地或者云环境中运行，并且同样支持GPU和CPU等多种硬件平台加速。

vLLM 采用 <mark>PagedAttention</mark> 算法，有效管理键值缓存（KV Cache），显著减少了内存浪费，并提高了模型的运行效率。vLLM支持异步处理和连续批处理请求，使得模型推理的吞吐量大幅提升，适用于高并发场景。vLLM能够无缝支持多种主流语言模型架构，包括 GPT、BERT、T5 等，并且与 OpenAI 的API兼容，方便开发者快速集成。

+ github：[https://github.com/vllm-project/vllm](https://github.com/vllm-project/vllm)
+ Document：[https://docs.vllm.ai/](https://docs.vllm.ai/)
+ Blog：https://blog.vllm.ai/

![](../img/c47bdc8ddd354bdc.png)

## **vLLM 安装指引**
[https://blog.vllm.ai/2025/01/10/dev-experience.html](https://blog.vllm.ai/2025/01/10/dev-experience.html)

[https://docs.vllm.ai/en/latest/getting_started/installation.html](https://docs.vllm.ai/en/latest/getting_started/installation.html)

### 安装已发布版本
```plain
pip install vllm
```

使用 uv 设置 Python 环境后，安装 vLLM 非常简单：

```plain
uv pip install vllm
```

### 从主分支安装最新的 vLLM
为了满足社区对尖端功能和模型的需求，我们为主分支上的每个提交提供夜间轮子（每隔 2 小时提交一次最新的 pip 包）

**使用 pip**：

```plain
pip install vllm --pre --extra-index-url https://wheels.vllm.ai/nightly
```

添加`--pre`可确保 pip 在其搜索中包含预发布的版本。

**使用 uv**：

```plain
uv pip install vllm --extra-index-url https://wheels.vllm.ai/nightly
```

### 安装问题&解决
1. 最简单直接的就是使用NVIDIA PyTorch Docker镜像，已成功部署，少折腾，推荐！

```bash
# 拉取镜像
docker pull nvcr.io/nvidia/pytorch:23.10-py3

# 创建一个新的容器并运行
# 设置--rm选项，这样在容器退出时就能够自动清理容器内部的文件系统
docker run --gpus all -it -p 9001:9001 --ipc=host nvcr.io/nvidia/pytorch:23.10-py3
# 列出所有容器
docker ps -a
# 进入容器
docker attach container-id

- 想退出但是保持容器运行，按 CTRL+P && CTRL+Q 
- 退出，并关闭停止容器，按CTRL+D或者输入exit再回车
```

2. 修改 vllm 的安装配置文件，安装带有 CUDA 11.7 的 vLLM：[参考](https://www.cnblogs.com/marsggbo/p/17966269)

```plain
pip install vllm==0.2.1, torch>=2.0.1, xformers >= 0.0.022
# xformers 版本选择和安装问题
# 可选安装源：https://download.pytorch.org/whl/xformers/
```

3. 修改 vllm 的安装配置文件，安装带有 CUDA 11.8 的 vLLM：[参考](https://docs.vllm.ai/en/latest/getting_started/installation.html)

```bash
# Install vLLM with CUDA 11.8.
export VLLM_VERSION=0.2.4
export PYTHON_VERSION=39
pip install https://github.com/vllm-project/vllm/releases/download/v${VLLM_VERSION}/vllm-${VLLM_VERSION}+cu118-cp${PYTHON_VERSION}-cp${PYTHON_VERSION}-manylinux1_x86_64.whl

# Re-install PyTorch with CUDA 11.8.
pip uninstall torch -y
pip install torch --upgrade --index-url https://download.pytorch.org/whl/cu118

# Re-install xFormers with CUDA 11.8.
pip uninstall xformers -y
pip install --upgrade xformers --index-url https://download.pytorch.org/whl/cu118
```

4. 遇到编译安装报错 RuntimeError: The NVIDIA driver on your system is too old 解决：[vLLM-0001-入门 01-安装](https://zhuanlan.zhihu.com/p/675771138)，根据 [vllm/issues/2072](https://link.zhihu.com/?target=https%3A//github.com/vllm-project/vllm/issues/2072%23issuecomment-1853761451) 的描述

![](../img/11bb3ea2b1c6a839.png)

5. 下次安装 vllm，可能遇到gcc版本过低的错误 [CentOS/RHEL通过安装devtoolset升级GCC](https://www.imlb6.com/centos-rhel-install-devtoolset/)

```plain
sudo yum install centos-release-scl
sudo yum install devtoolset-8
source /opt/rh/devtoolset-8/enable         #命令行激活
将这句source命令添加到~/.bashrc中，永久激活
```

1. 遇到 gcc: fatal error: no input files 解决：[https://blog.csdn.net/niuba123456/article/details/105609407](https://blog.csdn.net/niuba123456/article/details/105609407)
2. 继续报错 ncclUnhandledCudaError: Call to CUDA function failed. ---->需要手动下载安装 NCCL [官方安装文档](https://docs.nvidia.com/deeplearning/nccl/install-guide/index.html) 查看 Linux 系统：`lsb_release -a` 下载 NCCL（需要登录/注册） [https://developer.nvidia.com/nccl/nccl-legacy-downloads](https://developer.nvidia.com/nccl/nccl-legacy-downloads) Install the repository `sudo rpm -ivh nccl-repo-<version>.rpm --nosignature``sudo yum install libnccl libnccl-devel libnccl-static` 查看安装完成的软件:`rpm -qa | grep nccl` 卸载的软件包 `rpm -e --nodeps xxx` 报错：NCCL error in: ../torch/csrc/distributed/c10d/NCCLUtils.hpp:121, unhandled cuda error (run with NCCL_DEBUG=INFO for details), NCCL version 2.18.1

## vllm 参数详解🔥
[vLLM的参数列表及其中文说明](https://page.om.qq.com/page/OWTLHZzjnfFw6nrRfY0e0oWQ0)

| 参数名 | 说明 | 默认值/选项 | 默认值 |
| :--- | :--- | :--- | --- |
| --model | 使用的Hugging Face模型名称或路径 | - |  |
| --task | 任务类型 | auto, generate, embedding, embed, classify, score, reward, transcription | "auto" |
| **--tokenizer** | **使用的Hugging Face分词器名称或路径** | **-** | **未指定时使用模型名称或路径** |
| --skip-tokenizer-init | 跳过分词器和反分词器的初始化 | - | - |
| --revision | 使用的具体模型版本 | 分支名、标签名或提交ID | 默认版本 |
| --tokenizer-revision | 使用的Hugging Face分词器的修订版本 | - | - |
| --tokenizer-mode | 分词器模式 | auto, slow, mistral, custom | "auto" |
| --trust-remote-code | 信任来自Hugging Face的远程代码 | - | - |
| --download-dir | 下载和加载权重的目录 | - | Hugging Face默认缓存目录 |
| **--load-format** | **加载模型权重的格式** | **auto, pt, safetensors, npcache, dummy, tensorizer, sharded_state, gguf, bitsandbytes, mistral, runai_streamer** | **"auto"** |
| --config-format | 加载模型配置的格式 | auto, hf, mistral | "auto" |
| **--dtype** | **模型权重和激活的数值类型** | **auto, half, float16, bfloat16, float, float32** | **"auto"** |
| --kv-cache-dtype | kv缓存存储的数据类型 | auto, fp8, fp8_e5m2, fp8_e4m3 | "auto" |
| **--max-model-len** | **模型上下文长度** | **-** | **自动推导** |
| **--guided-decoding-backend** | **使用的结构化解码引擎** | **outlines-dev/outlines, mlc-ai/xgrammar, noamgat/lm-format-enforcer** | **"**[**xgrammar**](https://blog.vllm.ai/2025/01/14/struct-decode-intro.html)<br/>**"** |
| --logits-processor-pattern | 可选的正则表达式模式，指定有效的logits处理器名称 | - | - |
| --model-impl | 使用的模型后端实现 | auto, vllm, [transformers](http://Transformers backend integration in vLLM) | "auto" |
| **--distributed-executor-backend** | **用于分布式模型工作者的后端** | **ray, mp, uni, external_launcher** | **-** |
| --pipeline-parallel-size, -pp | 管道阶段的数量 | - | 1 |
| --tensor-parallel-size, -tp | 张量并行副本的数量 | - | 1 |
| --max-parallel-loading-workers | 在多个批次中顺序加载模型，以避免RAM OOM | - | - |
| --ray-workers-use-nsight | 使用nsight对Ray工作者进行性能分析 | - | - |
| --block-size | 连续token块的大小 | 8, 16, 32, 64, 128 | - |
| --enable-prefix-caching, --no-enable-prefix-caching | 启用或禁用自动前缀缓存 | - | - |
| --disable-sliding-window | 禁用滑动窗口，限制为滑动窗口大小 | - | - |
| --num-lookahead-slots | 实验性调度配置，必要用于投机解码 | - | - |
| --seed | 操作的随机种子 | - | 0 |
| --swap-space | 每个GPU的CPU交换空间大小（GiB） | - | 4 |
| --cpu-offload-gb | 每个GPU的CPU卸载空间（GiB） | - | 0 |
| --gpu-memory-utilization | 用于模型执行的GPU内存占用比例 | 0到1 | 0.9 |
| --num-gpu-blocks-override | 忽略GPU分析结果并使用此数量的GPU块 | - | - |
| --max-num-batched-tokens | 每次迭代的最大批处理token数量 | - | - |
| --max-num-partial-prefills | 对于分块预填充，最大并发部分预填充的数量 | - | 1 |
| --max-long-partial-prefills | 对于分块预填充，最大并发预填充的长请求数量 | - | 1 |
| --long-prefill-token-threshold | 对于分块预填充，如果请求的长度超过此token数量，则视为长请求 | - | 0 |
| --max-num-seqs | 每次迭代的最大序列数量 | - | - |
| --max-logprobs | 返回的最大log概率数量 | - | 20 |
| --disable-log-stats | 禁用日志统计 | - | - |
| --quantization, -q | 用于量化权重的方法 | 多种选项 | - |
| --rope-scaling | RoPE缩放配置 | JSON格式 | - |
| --rope-theta | RoPE theta | - | - |
| **--hf-overrides** | **Hugging Face配置的额外参数** | **JSON字符串格式** | **-** |
| **--enforce-eager** | **始终使用急切模式的PyTorch** | **-** | **-** |
| --max-seq-len-to-capture | CUDA图覆盖的最大序列长度 | - | - |
| --disable-custom-all-reduce | 见ParallelConfig | - | - |
| --tokenizer-pool-size | 用于异步分词的分词器池大小 | - | 0 |
| --tokenizer-pool-type | 用于异步分词的分词器池类型 | - | "ray" |
| --tokenizer-pool-extra-config | 分词器池的额外配置 | JSON字符串格式 | - |
| --limit-mm-per-prompt | 对于每个多模态插件，限制每个提示允许的输入实例数量 | - | - |
| --mm-processor-kwargs | 多模态输入映射/处理的覆盖参数 | - | - |
| --disable-mm-preprocessor-cache | 禁用多模态预处理器/映射器的缓存 | - | - |
| --enable-lora | 启用LoRA适配器的处理 | - | - |
| --enable-lora-bias | 启用LoRA适配器的偏置 | - | - |
| --max-loras | 单个批次中LoRA的最大数量 | - | 1 |
| --max-lora-rank | 最大LoRA秩 | - | 16 |
| --lora-extra-vocab-size | LoRA适配器中可以存在的额外词汇的最大大小 | - | 256 |
| --lora-dtype | LoRA的数据类型 | auto, float16, bfloat16 | "auto" |
| --long-lora-scaling-factors | 指定多个缩放因子以允许同时使用多个LoRA适配器 | - | - |
| --max-cpu-loras | 存储在CPU内存中的LoRA最大数量 | - | - |
| --fully-sharded-loras | 启用完全分片的LoRA计算 | - | - |
| --enable-prompt-adapter | 启用PromptAdapters的处理 | - | - |
| --max-prompt-adapters | 批次中PromptAdapters的最大数量 | - | 1 |
| --max-prompt-adapter-token | 最大PromptAdapters token数量 | - | 0 |
| --device | vLLM执行的设备类型 | auto, cuda, neuron, cpu, openvino, tpu, xpu, hpu | "auto" |
| --num-scheduler-steps | 每个调度器调用的最大前向步骤 | - | 1 |
| --multi-step-stream-outputs | 多步骤将在所有步骤结束时流式输出 | - | TRUE |
| --scheduler-delay-factor | 在调度下一个提示之前应用延迟 | - | - |
| --enable-chunked-prefill | 预填充请求可以根据max_num_batched_tokens进行分块 | - | - |
| **--speculative-model** | **在投机解码中使用的草稿模型名称** | **-** | **-** |
| --speculative-model-quantization | 投机模型权重的量化方法 | - | - |
| **--num-speculative-tokens** | **在投机解码中从草稿模型采样的投机token数量** | **-** | **-** |
| --speculative-disable-mqa-scorer | 在投机中禁用MQA评分器 | - | - |
| --speculative-draft-tensor-parallel-size, -spec-draft-tp | 投机解码中草稿模型的张量并行副本数量 | - | - |
| --speculative-max-model-len | 草稿模型支持的最大序列长度 | - | - |
| --speculative-disable-by-batch-size | 如果排队请求的数量超过此值，则禁用新请求的投机解码 | - | - |
| --ngram-prompt-lookup-max | 在投机解码中，ngram提示查找的最大窗口大小 | - | - |
| --ngram-prompt-lookup-min | 在投机解码中，ngram提示查找的最小窗口大小 | - | - |
| --spec-decoding-acceptance-method | 在投机解码中使用的接受方法 | rejection_sampler, typical_acceptance_sampler | "rejection_sampler" |
| --typical-acceptance-sampler-posterior-threshold | 设置接受的后验概率的下限阈值 | - | - |
| --typical-acceptance-sampler-posterior-alpha | 接受样本中基于熵的阈值的缩放因子 | - | - |
| --disable-logprobs-during-spec-decoding | 在投机解码期间不返回token的log概率 | - | - |
| --model-loader-extra-config | 模型加载器的额外配置 | JSON字符串格式 | - |
| --ignore-patterns | 加载模型时要忽略的模式 | - | "original/**/*" |
| --preemption-mode | 预占模式 | recompute, swap | - |
| --served-model-name | 在API中使用的模型名称 | - | - |
| --qlora-adapter-name-or-path | QLoRA适配器的名称或路径 | - | - |
| --show-hidden-metrics-for-version | 启用自指定版本以来隐藏的过时Prometheus指标 | - | - |
| --otlp-traces-endpoint | 发送OpenTelemetry跟踪的目标URL | - | - |
| --collect-detailed-traces | 收集详细跟踪的模块 | model, worker, all | - |
| --disable-async-output-proc | 禁用异步输出处理 | - | - |
| --scheduling-policy | 调度策略 | fcfs（先到先服务），priority（优先级） | - |
| --scheduler-cls | 使用的调度器类 | - | - |
| --override-neuron-config | 覆盖或设置神经设备配置 | - | - |
| --override-pooler-config | 覆盖或设置池化模型的池化方法 | - | - |
| --compilation-config, -O | - | - | - |
| --kv-transfer-config | 分布式KV缓存传输的配置 | - | - |
| --worker-cls | 用于分布式执行的工作者类 | - | "auto" |
| **--generation-config-** | **生成配置的文件夹路径** | **-** | **-** |
| --override-generation-config- | 以JSON格式覆盖或设置生成配置 | - | - |
| --enable-sleep-mode- | 启用引擎的睡眠模式（仅支持cuda平台） | - | - |
| --calculate-kv-scales- | 启用动态计算kv缓存的k_scale和v_scale | - | - |
| --additional-config- | 指定平台的额外配置 | JSON格式 | - |


## 开始推理
### **离线批量推理**
安装 vLLM 后，您可以开始生成输入提示列表的文本（即离线批量推理）。

+ [getting_started/quickstart.html#offline-batched-inference](https://docs.vllm.ai/en/latest/getting_started/quickstart.html#offline-batched-inference)
+ [https://github.com/owenliang/qwen-vllm/blob/master/vllm_offline.py](https://github.com/owenliang/qwen-vllm/blob/master/vllm_offline.py)

```python
from vllm import LLM, SamplingParams

prompts = [
    "Hello, my name is",
    "The president of the United States is",
    "The capital of France is",
    "The future of AI is",
]
sampling_params = SamplingParams(temperature=0.8, top_p=0.95)

llm = LLM(model="facebook/opt-125m")

outputs = llm.generate(prompts, sampling_params)

for output in outputs:
    prompt = output.prompt
    generated_text = output.outputs[0].text
    print(f"Prompt: {prompt!r}, Generated text: {generated_text!r}")
```

### **在线推理**
vLLM 可以部署为实现 OpenAI API 协议的服务器。这使得 vLLM 可以作为使用 OpenAI API 的应用程序的替代品。默认情况下，服务器启动于。您可以使用和参数`http://localhost:8000`指定地址。

+ [https://docs.vllm.ai/en/latest/getting_started/quickstart.html#openai-compatible-server](https://docs.vllm.ai/en/latest/getting_started/quickstart.html#openai-compatible-server)



运行以下命令启动使用[<u>Qwen2.5-1.5B-Instruct</u>](https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct)模型的vLLM服务器：

```plain
vllm serve Qwen/Qwen2.5-1.5B-Instruct
```

服务器启动后，使用 curl 进行查询：

```plain
curl http://localhost:8000/v1/completions \
  -H "Content-Type: application/json" \
  -d '{"model": "meta-llama/Llama-3.2-1B", "prompt": "San Francisco is a", "max_tokens": 7, "temperature": 0}'
```

或者使用 Python 的 OpenAI 客户端：

```python
from openai import OpenAI

client = OpenAI(api_key="EMPTY", base_url="http://localhost:8000/v1")
completion = client.completions.create(
    model="meta-llama/Llama-3.2-1B",
    prompt="San Francisco is a",
    max_tokens=7,
    temperature=0
)

print("Completion result:", completion.choices[0].text)
```

更详细的客户端示例可以在这里找到：[<u>examples/online_serving/openai_completion_client.py</u>](https://github.com/vllm-project/vllm/blob/main/examples/online_serving/openai_completion_client.py)

<u></u>

### **Web Demo / OpenAI-like API**
可以使用FastChat启动Web演示界面或OpenAI API服务。首先安装FastChat：

```plain
pip install "fschat[model_worker,webui]"
```

要通过vLLM和FastChat运行Qwen模型，需要先启动控制器：

```plain
python -m fastchat.serve.controller
```

接着启动模型工作进程（即加载模型进行推理）。单GPU推理可直接运行：

```plain
python -m fastchat.serve.vllm_worker --model-path $model_path --trust-remote-code --dtype bfloat16

python -m fastchat.serve.vllm_worker --model-path $model_path --trust-remote-code --dtype float16  # 运行int4量化模型
```

若需要在多GPU上运行以加速推理或扩展显存，可使用vLLM支持的张量并行技术。例如在4块GPU上运行的命令：

```plain
python -m fastchat.serve.vllm_worker --model-path $model_path --trust-remote-code --tensor-parallel-size 4 --dtype bfloat16

python -m fastchat.serve.vllm_worker --model-path $model_path --trust-remote-code --tensor-parallel-size 4 --dtype float16  # 运行int4量化模型
```

启动模型工作进程后，可启动：

+ Web交互界面

`python -m fastchat.serve.gradio_web_server`

+ OpenAI API服务

`python -m fastchat.serve.openai_api_server --host ``localhost`` --port 8000`

如果觉得vLLM和FastChat使用复杂，也可以尝试我们提供的更简单部署方式，包括Web演示、命令行演示和API服务。



## 开始评测
1. 部署一个服务，可以使用任意你想要测试的部署框架，例如 vLLM

```plain
vllm serve <your_model> --swap-space 16 --disable-log-requests
```

假设模型路径是 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">/home/checkpoints/llama-chat</font>`且部署好的模型服务名是`<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">llama-chat</font>`

2. 克隆代码

```plain
git clone https://github.com/vllm-project/vllm.git cd vllm
```

3. 下载评测数据集

```plain
wget https://huggingface.co/datasets/anon8231489123/ShareGPT_Vicuna_unfiltered/resolve/main/ShareGPT_V3_unfiltered_cleaned_split.json
```

4. 运行评测脚本

```bash
python benchmarks/benchmark_serving.py \
    --backend openai-chat \
    --model llama-chat \
    --endpoint /v1/chat/completions \
    --tokenizer /home/checkpoints/llama-chat \
    --dataset-name sharegpt \
    --dataset-path ./ShareGPT_V3_unfiltered_cleaned_split.json \
    --ignore-eos \
    --num-prompts 1000 # 使用多少个请求进行评测
```

可以通过 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">python benchmarks/benchmark_serving.py --help</font>`查看更多参数。  
注意，如果部署的模型和执行评测脚本的环境不在同一台机器上，那需要提供`<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">base-url</font>`参数，形如 `<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">http://{ip}:port</font>`。



评测结束后，会输出类似下面的信息（摘抄自[https://github.com/vllm-project/vllm/issues/6531](https://link.zhihu.com/?target=https%3A//github.com/vllm-project/vllm/issues/6531)）：

```plain
============ Serving Benchmark Result ============
Successful requests:                     200       
Benchmark duration (s):                  72.96     
Total input tokens:                      49490     
Total generated tokens:                  41078     
Request throughput (req/s):              2.74      
Input token throughput (tok/s):          678.34    
Output token throughput (tok/s):         563.04    
---------------Time to First Token----------------
Mean TTFT (ms):                          3594.18   
Median TTFT (ms):                        3685.95   
P99 TTFT (ms):                           7361.98   
-----Time per Output Token (excl. 1st token)------
Mean TPOT (ms):                          186.90    
Median TPOT (ms):                        121.63    
P99 TPOT (ms):                           966.47    
---------------Inter-token Latency----------------
Mean ITL (ms):                           121.20    
Median ITL (ms):                         92.91     
P99 ITL (ms):                            310.89    
==================================================
```

  
从上面可以看到，Mean ITL 的值小于 Mean TPOT，因为它们两者的计算方式有差别，细节可以看 [inter-token latency is lower than TPOT in serving benchmark result](https://link.zhihu.com/?target=https%3A//github.com/vllm-project/vllm/issues/6531)。



## vLLM 中的结构化解码 - XGrammar
[https://blog.vllm.ai/2025/01/14/struct-decode-intro.html](https://blog.vllm.ai/2025/01/14/struct-decode-intro.html)

vLLM 默认使用 XGrammar 进行结构化解码。

![](../img/ffc1e5fde28916cf.png)

## Transformer 后端集成
[Transformers backend integration in vLLM](https://blog.vllm.ai/2025/04/11/transformers-backend.html)

为什么我们需要 Transformer 后端？

在**理想情况**下，新模型一旦添加到 Transformers 中，我们就能够在 vLLM 中立即使用。随着 Transformers 后端的集成，我们正朝着这个理想世界迈进。

以下是[官方文档](https://docs.vllm.ai/en/latest/models/supported_models.html#remote-code) ，介绍如何让您的 Transformers 模型与 vLLM 兼容。对于已经在 Transformer 中的模型（并且与 vLLM 兼容），我们需要执行以下操作：

```plain
llm = LLM(model="new-transformers-model", model_impl="transformers")
```

ps：`model_impl`参数并非是必要的，如果模型在 vLLM 中不受原生支持，vLLM 会自行切换到Transformers实现。

或者来自 Hugging Face Hub 的自定义模型：

```plain
llm = LLM(model="custom-hub-model", model_impl="transformers", trust_remote_code=True)
```

**这个后端充当了桥梁**的作用，将 Transformer 的即插即用灵活性与 vLLM 的推理能力完美结合。您可以同时获得两全其美的效果：使用 Transformer 快速进行原型设计，并使用 vLLM 进行优化部署。

## 如何在 vLLM 中使用推测解码
[https://blog.vllm.ai/2024/10/17/spec-decode.html](https://blog.vllm.ai/2024/10/17/spec-decode.html)

在 vLLM 中设置推测解码非常简单。启动 vLLM 服务器时，只需添加必要的标志来指定推测模型、token 数量和张量并行大小。

### draft model
以下代码在离线模式下配置 vLLM，以使用带有草稿模型的推测解码，每次推测 5 个令牌：

```plain
from vllm import LLM, SamplingParams

prompts = [
    "The future of AI is",
]
sampling_params = SamplingParams(temperature=0.8, top_p=0.95)

llm = LLM(
    model="facebook/opt-6.7b",
    tensor_parallel_size=1,
    speculative_model="facebook/opt-125m",
    num_speculative_tokens=5,
    use_v2_block_manager=True,
)
outputs = llm.generate(prompts, sampling_params)

for output in outputs:
    prompt = output.prompt
    generated_text = output.outputs[0].text
    print(f"Prompt: {prompt!r}, Generated text: {generated_text!r}")
```

要以在线模式执行相同操作，请启动服务器：

```plain
python -m vllm.entrypoints.openai.api_server --host 0.0.0.0 --port 8000 --model facebook/opt-6.7b \
\    --seed 42 -tp 1 --speculative_model facebook/opt-125m --use-v2-block-manager \
   --num_speculative_tokens 5 --gpu_memory_utilization 0.8
```

### matching n-grams in the prompt
以下代码将 vLLM 配置为使用推测解码，其中提案是通过匹配提示中的 n-gram 生成的：

```plain
from vllm import LLM, SamplingParams

prompts = [
    "The future of AI is",
]
sampling_params = SamplingParams(temperature=0.8, top_p=0.95)

llm = LLM(
    model="facebook/opt-6.7b",
    tensor_parallel_size=1,
    speculative_model="[ngram]",
    num_speculative_tokens=5,
    ngram_prompt_lookup_max=4,
    use_v2_block_manager=True,
)
outputs = llm.generate(prompts, sampling_params)

for output in outputs:
    prompt = output.prompt
    generated_text = output.outputs[0].text
    print(f"Prompt: {prompt!r}, Generated text: {generated_text!r}")
```

### MLP speculators
```python
from vllm import LLM, SamplingParams

prompts = [
    "The future of AI is",
]
sampling_params = SamplingParams(temperature=0.8, top_p=0.95)

llm = LLM(
    model="meta-llama/Meta-Llama-3.1-70B-Instruct",
    tensor_parallel_size=4,
    speculative_model="ibm-fms/llama3-70b-accelerator",
    speculative_draft_tensor_parallel_size=1,
    use_v2_block_manager=True,
)
outputs = llm.generate(prompts, sampling_params)

for output in outputs:
    prompt = output.prompt
    generated_text = output.outputs[0].text
    print(f"Prompt: {prompt!r}, Generated text: {generated_text!r}")
```

## vLLM V1 更新
v1 性能优化方面终于追齐了SOTA

[https://www.53ai.com/news/OpenSourceLLM/2025040664952.html](https://www.53ai.com/news/OpenSourceLLM/2025040664952.html)

[https://zhuanlan.zhihu.com/p/24834994516](https://zhuanlan.zhihu.com/p/24834994516)

## 其他集成
vLLM 已集成到许多工作流程中，包括[OpenRLHF](https://github.com/OpenRLHF/OpenRLHF)、[veRL](https://github.com/volcengine/verl)、[open_instruct](https://github.com/allenai/open-instruct)、[LLaMA-Factory](https://github.com/hiyouga/LLaMA-Factory)等。
