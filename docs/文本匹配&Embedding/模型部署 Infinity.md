# 模型部署 Infinity

## 背景介绍
[https://github.com/michaelfeil/infinity](https://github.com/michaelfeil/infinity)

<mark>Infinity是一个高吞吐量、低延迟的REST </mark><mark>API</mark><mark>，专为</mark><mark>Embedding / Rerank</mark><mark>服务设计，支持多种</mark>`<font style="color:rgb(77, 77, 77);background-color:#FBF5CB;">sentence-transformer</font>`<mark>模型</mark><mark>以及</mark>**<mark>定制化微调</mark>**<mark>后的本地模型</mark><mark>。</mark>

它不仅支持 GPU 加速，还提供了与 OpenAI 完全兼容的接口。

```plain
pip install infinity-emb[all]
```

核心性能特性

+ **低延迟：**推理服务器基于 PyTorch、optimum（ONNX/TensorRT）和 CTranslate2 构建，使用 FlashAttention 充分发挥您的 NVIDIA CUDA、AMD ROCM、CPU、AWS INF2 或 APPLE MPS 加速器的性能。
+ **高吞吐量 (动态批处理)**：Infinity 会将 0.1s 内收到的多个并发请求（例如 A 请求 2 条文本，B 请求 3 条）合并为一个 5 条文本的大 Batch 送入 GPU，极大提升了吞吐量。
+ **Model Warmup**：启动时会自动进行预热，避免首条请求延迟过高。
+ **多模型支持**：兼容主流sentence-transformer模型，灵活应对不同场景
+ **REST API设计**：简单易用的接口，降低集成门槛



## 安装
```bash
# 安装支持所有加速后端的版本
# pip install infinity-emb[all]
pip install infinity-emb

# 使用下面的命令查看有哪些选项：
infinity_emb v2 --help
```



以下是 **Infinity** 的三种常用部署与调用方式：

---

## 三种部署方式
### 1. 命令行快速启动
如果你已经在本地安装了 Python 环境，可以直接使用 CLI 命令加载你的**定制模型文件夹**。

```bash
# 启动服务：--model-id 指向你本地存储 SBERT 模型的文件夹路径
infinity_emb v2 --model-id model/id1 \
                --model-id model/id2 \
                --port 8000 \
                --device cuda \
                --batch-size 32
                # --api-key admin1234  # 带鉴权
```

### 2. Docker 部署 (推荐生产使用)
使用 Docker 可以通过容器化管理显存和环境依赖，非常适合微服务架构。

确保您挂载了您的加速器（即安装 `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">nvidia-docker</font>` 并使用 `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">--gpus all</font>` 激活）。

```bash
port=7997
model1=michaelfeil/bge-small-en-v1.5
model2=mixedbread-ai/mxbai-rerank-xsmall-v1
volume=/tmp/models:/models

docker run -it --gpus all \
 -v $volume:/models \	# # 将宿主机上的本地模型目录挂载到容器内
 -p $port:$port \
 michaelf34/infinity:latest v2 \
 --model-id $model1 \
 --model-id $model2 \
 --port $port
```

### 3. Python API
通过 Python API 使用 infinity 的接口。这能给你最大的灵活性。Python API 基于 `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">asyncio</font>` 构建，并具有 `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">await/async</font>` 功能，以允许并发处理请求。有两种主要方式：

+ 如果你需要**对外提供服务**：使用 `<font style="color:rgb(31, 35, 40);">create_server</font>` + `<font style="color:rgb(31, 35, 40);">uvicorn</font>`。
+ 如果你是在**编写自己的 AI 应用逻辑**：使用 `<font style="color:rgb(31, 35, 40);">AsyncEmbeddingEngine</font>`。

<mark>1. 启动微服务实例 (</mark>`<font style="color:rgb(31, 35, 40);background-color:#FBF5CB;">create_server</font>`<mark>)</mark>

如果你想在 Python 脚本中启动一个与 CLI 效果相同的 FastAPI 服务器，可以使用 `<font style="color:rgb(31, 35, 40);">create_server</font>`。这在需要动态配置参数或在特定的 Python 工作流中启动服务时非常有用。

```python
import uvicorn
from infinity_emb import create_server

# 定义启动配置
# model_name_or_path 可以是你本地的 SentenceTransformer 文件夹路径
app = create_server(
    model_name_or_path="./path/to/your/custom_model",
    port=8000,
    engine="torch",       # 可选: 'torch', 'ctranslate2', 'optimum'
    device="cuda",        # 或 'cpu'
    batch_size=32,
    api_format="openai"   # 保持与 OpenAI 兼容
)

if __name__ == "__main__":
    # 使用 uvicorn 运行返回的 FastAPI 实例
    uvicorn.run(app, host="0.0.0.0", port=8000)
```

<mark>2. 嵌入式异步引擎 (</mark>`<font style="background-color:#FBF5CB;">AsyncEmbeddingEngine</font>`<mark>)</mark>

如果你不需要对外暴露网络接口，而是想在自己的 Python 异步程序（如异步爬虫、自研 RAG 系统）中**高性能**地调用向量化功能，这是最佳方案。它比直接用 `model.encode` 快得多，因为它提供了**异步批处理**。

```python
import asyncio
from infinity_emb import AsyncEngineArray, EngineArgs, AsyncEmbeddingEngine

sentences = ["Embed this is sentence via Infinity.", "Paris is in France."]
array = AsyncEngineArray.from_args([
    EngineArgs(model_name_or_path = "BAAI/bge-small-en-v1.5", engine="torch", embedding_dtype="float32", dtype="auto")
])

async def embed_text(engine: AsyncEmbeddingEngine): 
    async with engine: 
        embeddings, usage = await engine.embed(sentences=sentences)
        print(f"向量维度: {len(embeddings[0])}")
        print(f"Token 消耗: {usage}")
    # or handle the async start / stop yourself.
    await engine.astart()
    embeddings, usage = await engine.embed(sentences=sentences)
    await engine.astop()

if __name__ == "__main__":
    asyncio.run(main())
```



## 客户端调用示例
[https://michaelfeil.eu/infinity/0.0.69/swagger_ui/](https://michaelfeil.eu/infinity/0.0.69/swagger_ui/)

### REST API
```python
import requests

# Embeddings
response = requests.post(
    url="http://localhost:8000/embeddings",
    json={
        "model":"default",
        "input":["Two cute cats."]
    }
)
print(response.json()['data'][0]['embedding'])

# Rerank
response = requests.post(
    url="http://localhost:8000/rerank",
    json={
        "model":"default",
        "query":"Where is Munich?",
        "documents":["Munich is in Germany.", "The sky is blue."]
    })
response.json()['results']
# "results": [
#     {
#       "relevance_score": 0,
#       "index": 0,
#       "document": "string"
#     }
#   ]
```

### OpenAI SDK
```python
from openai import OpenAI # pip install openai==1.51.0
client = OpenAI(
    base_url="http://localhost:8000/",
    # api_key='admin1234'
)

def get_embedding(text, model="text-embedding-3-small"):
    ada_embedding = client.embeddings.create(
        model=model,
        input=[text],
        encoding_format="base64", # base64: optional high performance setting
        extra_body={"modality": "text"}
    )
    return ada_embedding.data[0].embedding
```


