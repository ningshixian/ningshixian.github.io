# Milvus 介绍

> [https://github.com/datawhalechina/all-in-rag/blob/main/docs/chapter3/09_milvus.md](https://github.com/datawhalechina/all-in-rag/blob/main/docs/chapter3/09_milvus.md)
>

## 一、简介
Milvus 是一个开源的、专为大规模向量相似性搜索和分析而设计的向量数据库。它诞生于 Zilliz 公司，并已成为 LF AI & Data 基金会的顶级项目，在AI领域拥有广泛的应用。

与 FAISS、ChromaDB 等轻量级本地存储方案不同，Milvus 从设计之初就瞄准了**生产环境**。其采用云原生架构，具备高可用、高性能、易扩展的特性，能够处理十亿、百亿甚至更大规模的向量数据。

**官网地址**: [https://milvus.io/](https://milvus.io/)

**GitHub**: [https://github.com/milvus-io/milvus](https://github.com/milvus-io/milvus)



## 二、部署安装
Milvus 提供了多种部署方式，

+ **Milvus Lite** = 轻量级的本地部署模式，通过安装 [PyMilvus](https://milvus.io/api-reference/pymilvus/v2.4.x/About.md) SDK 来运行（适合本地原型、小数据集）
+ **Milvus Standalone** = 单机服务端，通过 Docker 镜像运行（适用中型数据集，可扩展到 **1 亿向量** 左右）
+ **Milvus Distributed** = K8s 上的分布式集群版 



### [PyMilvus](https://milvus.io/api-reference/pymilvus/v2.4.x/About.md) SDK
轻量级的本地部署模式 [PyMilvus](https://milvus.io/api-reference/pymilvus/v2.4.x/About.md)（Python SDK），提供 Milvus 的核心向量搜索功能（小规模），涵盖了向量数据持久化和管理、向量 CRUD 操作、稀疏和密集向量搜索、元数据过滤、多向量和混合搜索（hybrid_search）等大部分功能。

+ **高性能**：Milvus 的性能是其他向量数据库的 2-5 倍（参见 VectorDBBench 结果）
+ **高级搜索算法**：Milvus 支持涵盖如包括 IVF、HNSW、DiskANN 等相似搜索算法。与 FAISS 和 HNSWLib 等流行实现相比，Milvus 的性能提高了 30%-70%。
    - [ANN 搜索](https://milvus.io/docs/zh/single-vector-search.md#Basic-search)：查找最接近查询向量的前 K 个向量。
    - [过滤搜索](https://milvus.io/docs/zh/single-vector-search.md#Filtered-search)：在指定的过滤条件下执行 ANN 搜索。
    - [范围搜索](https://milvus.io/docs/zh/single-vector-search.md#Range-search)：查找查询向量指定半径范围内的向量。
    - [混合搜索](https://milvus.io/docs/zh/multi-vector-search.md)：基于多个向量场进行 ANN 搜索。
    - [全文搜索](https://milvus.io/docs/zh/full-text-search.md)：基于 BM25 的全文搜索。
    - [获取](https://milvus.io/docs/zh/get-and-scalar-query.md#Get-Entities-by-ID)：根据主键检索数据。
    - [查询](https://milvus.io/docs/zh/get-and-scalar-query.md#Use-Basic-Operators)使用特定表达式检索数据。
+ **混合查询**：Milvus支持在向量检索过程中进行标量字段过滤，实现混合查询。
+ PyMilvus 集成了多个嵌入模型，以便能快速将数据准备成向量嵌入。详情请参阅[嵌入概述](https://milvus.io/docs/zh/embeddings.md)。
+ PyMilvus 也集成了几种 Rerankers 模型，详情请参考[Rerankers 概述](https://milvus.io/docs/zh/rerankers-overview.md)。
+ Milvus Capture Data Change (CDC) Milvus-CDC 可以捕获和同步 Milvus 实例中的增量数据，并通过在源实例和目标实例之间的无缝传输，确保业务数据的可靠性，从而轻松实现增量备份和灾难恢复。详情请参阅[Milvus CDC](https://milvus.io/docs/zh/milvus-cdc-overview.md)。



**以下是如何使用 Milvus Lite 进行文本搜索的**[**简单演示**](https://milvus.io/docs/zh/milvus_lite.md)**。还有更多使用 Milvus Lite 构建**[**RAG**](https://github.com/milvus-io/bootcamp/blob/master/tutorials/quickstart/build_RAG_with_milvus.ipynb)**、**[**图像搜索**](https://github.com/milvus-io/bootcamp/blob/master/tutorials/quickstart/image_search_with_milvus.ipynb)**等应用程序的综合**[**示例**](https://github.com/milvus-io/bootcamp/tree/master/bootcamp/tutorials)**，以及在**[**LangChain**](https://github.com/milvus-io/bootcamp/blob/master/integration/rag_with_milvus_and_langchain.ipynb)**和**[**LlamaIndex**](https://github.com/milvus-io/bootcamp/blob/master/integration/rag_with_milvus_and_llamaindex.ipynb)** 等流行 RAG 框架中使用 Milvus Lite 的**[**示例**](https://github.com/milvus-io/bootcamp/tree/master/bootcamp/tutorials)**！**

```python
# pip install -U pymilvus
from pymilvus import MilvusClient

# 指定一个本地文件名作为 MilvusClient
client = MilvusClient("./milvus_demo.db")  # 适用于 Milvus Lite 本地
client = MilvusClient("http://localhost:19530")  # 适用于 Milvus Docker 服务

# 创建一个 Collections 来存储向量及其相关元数据
client.create_collection(
    collection_name="demo_collection",
    dimension=384  # The vectors we will use in this demo has 384 dimensions
)

# Text strings to search from.
docs = [
    "Artificial intelligence was founded as an academic discipline in 1956.",
    "Alan Turing was the first person to conduct substantial research in AI.",
    "Born in Maida Vale, London, Turing was raised in southern England.",
]

# 插入元数据以及句子向量
vectors = [[ np.random.uniform(-1, 1) for _ in range(384) ] for _ in range(len(docs)) ]
data = [ {"id": i, "vector": vectors[i], "text": docs[i], "subject": "history"} for i in range(len(vectors)) ]
res = client.insert(
    collection_name="demo_collection",
    data=data
)

# 语义搜索 / 带元数据过滤的向量搜索
# Milvus 可同时接受一个或多个向量搜索请求
# 排除subject == 'history'的元数据，尽管这些文本与查询向量相近。
res = client.search(
    collection_name="demo_collection",
    data=[vectors[0]],  # query vectors
    filter="subject == 'history'",
    limit=2,  # number of returned entities
    output_fields=["text", "subject"],  # specifies fields to be returned
)
print(res)
"""
data: ["[{'id': 2, 'distance': 0.5859944820404053, 'entity': {'text': 'Born in Maida Vale, London, Turing was raised in southern England.', 'subject': 'history'}}, {'id': 1, 'distance': 0.5118255615234375, 'entity': {'text': 'Alan Turing was the first person to conduct substantial research in AI.', 'subject': 'history'}}]"] , extra_info: {'cost': 0}
"""

# 用于检索与某个条件（如过滤表达式或与某些 id 匹配）相匹配的所有实体
res = client.query(
    collection_name="demo_collection",
    filter="subject == 'history'",
    output_fields=["text", "subject"],
)
print(res)

# delete
res = client.delete(
    collection_name="demo_collection",
    filter="subject == 'history'",
)
print(res)
```



### Milvus Standalone (单机版)
**第一步：下载配置文件**

```powershell
# macOS / Linux (使用 wget)
wget https://github.com/milvus-io/milvus/releases/download/v2.5.14/milvus-standalone-docker-compose.yml -O docker-compose.yml
```

**第二步：启动 Milvus 服务**

在 `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">docker-compose.yml</font>` 文件所在的目录中，运行以下命令以后台模式启动 Milvus：

<mark>docker compose up -d</mark>

Docker 将会自动拉取所需的镜像并启动三个容器：`<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">milvus-standalone</font>`, `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">milvus-minio</font>`, 和 `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">milvus-etcd</font>`。这个过程可能需要几分钟，具体取决于你的网络状况。



## 三、核心组件
### 3.1 Collection (集合)
可以用一个图书馆的比喻来理解 Collection：

+ **Collection (集合)**: 相当于一个**图书馆**，是所有数据的顶层容器。一个 Collection 可以包含多个 Partition，每个 Partition 可以包含多个 Entity。
+ **Partition (分区)**: 相当于图书馆里的**不同区域**（如“小说区”、“科技区”），将数据物理隔离，让检索更高效。
+ **Schema (模式)**: 相当于图书馆的**图书卡片规则**，定义了每本书（数据）必须登记哪些信息（字段）。
+ **Entity (实体)**: 相当于**一本具体的书**，是数据本身。
+ **Alias (别名)**: 相当于一个**动态的推荐书单**（如“本周精选”），它可以指向某个具体的 Collection，方便应用层调用，实现数据更新时的无缝切换。

**Collection** 是 Milvus 中最基本的数据组织单位，类似于关系型数据库中的一张**表 (Table)**。是我们存储、管理和查询向量及相关元数据的容器。所有的数据操作，如插入、删除、查询等，都是围绕 Collection 展开的。

一个 Collection 由其 **Schema** 定义，并包含以下重要的子概念和特性：

#### 3.1.1 Schema
在创建 Collection 之前，必须先定义它的 **Schema**。 `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">Schema</font>` 规定了 Collection 的数据结构，定义了其中包含的所有**字段 (Field)** 及其属性。一个设计良好的 Schema 是能够保证数据一致性并提升查询性能。

Schema 通常包含以下几类字段：

+ **主键字段 (Primary Key Field)**: 每个 Collection 必须有且仅有一个主键字段，用于唯一标识每一条数据（实体）。它的值必须是唯一的，通常是整数或字符串类型。
+ **向量字段 (Vector Field)**: 用于存储核心的向量数据。一个 Collection 可以有一个或多个向量字段，以满足多模态等复杂场景的需求。
+ **标量字段 (Scalar Field)**: 用于存储除向量之外的元数据，如字符串、数字、布尔值、JSON 等。这些字段可以用于过滤查询，实现更精确的检索。

![](https://github.com/datawhalechina/all-in-rag/raw/main/docs/chapter3/images/3_4_1.webp)

上图以一篇新闻文章为例，展示了一个典型的多模态、混合向量 Schema 设计。它将一篇文章拆解为：唯一的 `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">Article (ID)</font>`、文本元数据（如 `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">Title</font>`、`<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">Author Info</font>`）、图像信息（`<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">Image URL</font>`），并为图像和摘要内容分别生成了密集向量（`<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">Image Embedding</font>`, `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">Summary Embedding</font>`）和稀疏向量（`<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">Summary Sparse Embedding</font>`）。

#### 3.1.2 Partition (分区)
**Partition** 是 Collection 内部的一个逻辑划分。每个 Collection 在创建时都会有一个名为 `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">_default</font>` 的默认分区。我们可以根据业务需求创建更多的分区，将数据按特定规则（如类别、日期等）存入不同分区。

**为什么使用分区？**

+ **提升查询性能**: 在查询时，可以指定只在一个或几个分区内进行搜索，从而大幅减少需要扫描的数据量，显著提升检索速度。
+ **数据管理**: 便于对部分数据进行批量操作，如加载/卸载特定分区到内存，或者删除整个分区的数据。

一个 Collection 最多可以有 1024 个分区。合理利用分区是 Milvus 性能优化的重要手段之一。

#### 3.1.3 Alias (别名)
**Alias** (别名) 是为 Collection 提供的一个“昵称”。通过为一个 Collection 设置别名，我们可以在应用程序中使用这个别名来执行所有操作，而不是直接使用真实的 Collection 名称。

**为什么使用别名？**

+ **安全地更新数据**：想象一下，你需要对一个在线服务的 Collection 进行大规模的数据更新或重建索引。直接在原 Collection 上操作风险很高。正确的做法是：
    1. 创建一个新的 Collection (`<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">collection_v2</font>`) 并导入、索引好所有新数据。
    2. 将指向旧 Collection (`<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">collection_v1</font>`) 的别名（例如 `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">my_app_collection</font>`）原子性地切换到新 Collection (`<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">collection_v2</font>`) 上。
+ **代码解耦**：整个切换过程对上层应用完全透明，无需修改任何代码或重启服务，实现了数据的平滑无缝升级。

### 3.2 索引 (Index)
如果说 Collection 是 Milvus 的骨架，那么**索引 (Index)** 就是其加速检索的神经系统。从宏观上看，索引本身就是一种**为了加速查询而设计的复杂数据结构**。对向量数据创建索引后，Milvus 可以极大地提升向量相似性搜索的速度，代价是会占用额外的存储和内存资源。

![](https://github.com/datawhalechina/all-in-rag/raw/main/docs/chapter3/images/3_4_2.webp)

上图清晰地展示了 Milvus 向量索引的内部组件及其工作流程：

+ **数据结构**：这是索引的骨架，定义了向量的组织方式（如 HNSW 中的图结构）。
+ **量化**(可选)：数据压缩技术，通过降低向量精度来减少内存占用和加速计算。
+ **结果精炼**(可选)：在找到初步候选集后，进行更精确的计算以优化最终结果。

Milvus 支持对标量字段和向量字段分别创建索引。

+ **标量字段索引**：主要用于加速元数据过滤，常用的有 `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">INVERTED</font>`、`<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">BITMAP</font>` 等。通常使用推荐的索引类型即可。
+ **向量字段索引**：这是 Milvus 的核心。选择合适的向量索引是在查询性能、召回率和内存占用之间做出权衡的艺术。

#### 3.2.1 主要向量索引类型
Milvus 提供了多种向量索引算法，以适应不同的应用场景。以下是几种最核心的类型：

+ **FLAT (精确查找)**
    - **原理**：暴力搜索（Brute-force Search）。它会计算查询向量与集合中所有向量之间的实际距离，返回最精确的结果。
    - **优点**：100% 的召回率，结果最准确。
    - **缺点**：速度慢，内存占用大，不适合海量数据。
    - **适用场景**：对精度要求极高，且数据规模较小（百万级以内）的场景。
+ **IVF 系列 (倒排文件索引)**
    - **原理**：类似于书籍的目录。它首先通过聚类将所有向量分成多个“桶”(`<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">nlist</font>`)，查询时，先找到最相似的几个“桶”，然后只在这几个桶内进行精确搜索。`<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">IVF_FLAT</font>`、`<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">IVF_SQ8</font>`、`<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">IVF_PQ</font>` 是其不同变体，主要区别在于是否对桶内向量进行了压缩（量化）。
    - **优点**：通过缩小搜索范围，极大地提升了检索速度，是性能和效果之间很好的平衡。
    - **缺点**：召回率不是100%，因为相关向量可能被分到了未被搜索的桶中。
    - **适用场景**：通用场景，尤其适合需要高吞吐量的大规模数据集。
+ **HNSW (基于图的索引)**
    - **原理**：构建一个多层的邻近图。查询时从最上层的稀疏图开始，快速定位到目标区域，然后在下层的密集图中进行精确搜索。
    - **优点**：检索速度极快，召回率高，尤其擅长处理高维数据和低延迟查询。
    - **缺点**：内存占用非常大，构建索引的时间也较长。
    - **适用场景**：对查询延迟有严格要求（如实时推荐、在线搜索）的场景。
+ **DiskANN (基于磁盘的索引)**
    - **原理**：一种为在 SSD 等高速磁盘上运行而优化的图索引。
    - **优点**：支持远超内存容量的海量数据集（十亿级甚至更多），同时保持较低的查询延迟。
    - **缺点**：相比纯内存索引，延迟稍高。
    - **适用场景**：数据规模巨大，无法全部加载到内存的场景。

#### 3.2.2 如何选择索引？
选择索引没有唯一的“最佳答案”，需要根据业务场景在**数据规模、内存限制、查询性能和召回率**之间进行权衡。

| **场景** | **推荐索引** | **备注** |
| --- | --- | --- |
| 数据可完全载入内存，追求低延迟 | **HNSW** | 内存占用较大，但查询性能和召回率都很优秀。 |
| 数据可完全载入内存，追求高吞吐 | **IVF_FLAT / IVF_SQ8** | 性能和资源消耗的平衡之选。 |
| 数据量巨大，无法载入内存 | **DiskANN** | 在 SSD 上性能优异，专为海量数据设计。 |
| 追求 100% 准确率，数据量不大 | **FLAT** | 暴力搜索，确保结果最精确。 |


在实际应用中，通常需要通过测试来找到最适合自己数据和查询模式的索引类型及其参数。

### 3.3 检索
#### 3.3.1 基础向量检索 (ANN Search)
拥有了数据容器 (Collection) 和检索引擎 (Index) 后，最后一步就是从海量数据中高效地检索信息。这是 Milvus 的核心功能之一，**近似最近邻 (Approximate Nearest Neighbor, ANN) 检索**。与需要计算全部数据的暴力检索（Brute-force Search）不同，ANN 检索利用预先构建好的索引，能够极速地从海量数据中找到与查询向量最相似的 Top-K 个结果。这是一种在速度和精度之间取得极致平衡的策略。

+ **主要参数**:
    - `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">anns_field</font>`: 指定要在哪个向量字段上进行检索。
    - `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">data</font>`: 传入一个或多个查询向量。
    - `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">limit</font>` (或 `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">top_k</font>`): 指定需要返回的最相似结果的数量。
    - `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">search_params</font>`: 指定检索时使用的参数，例如距离计算方式 (`<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">metric_type</font>`) 和索引相关的查询参数。

#### 3.3.2 增强检索
在基础的 ANN 检索之上，Milvus 提供了多种增强检索功能，以满足更复杂的业务需求。

**过滤检索 (Filtered Search)**

在实际应用中，我们很少只进行单纯的向量检索。更常见的需求是“在满足特定条件的向量中，查找最相似的结果”，这就是过滤检索。它将**向量相似性检索**与**标量字段过滤**结合在一起。

+ **工作原理**：先根据提供的过滤表达式 (`<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">filter</font>`) 筛选出符合条件的实体，然后仅在这个子集内执行 ANN 检索。这极大地提高了查询的精准度。
+ **应用示例**：
    - **电商**："检索与这件红色连衣裙最相似的商品，但只看价格低于500元且有库存的。"
    - **知识库**："查找与‘人工智能’相关的文档，但只从‘技术’分类下、且发布于2023年之后的文章中寻找。"

**范围检索 (Range Search)**

有时我们关心的不是最相似的 Top-K 个结果，而是“所有与查询向量的相似度在特定范围内的结果”。

+ **工作原理**：范围检索允许定义一个距离（或相似度）的阈值范围。Milvus 会返回所有与查询向量的距离落在这个范围内的实体。
+ **应用示例**：
    - **人脸识别**："查找所有与目标人脸相似度超过 0.9 的人脸"，用于身份验证。
    - **异常检测**："查找所有与正常样本向量距离过大的数据点"，用于发现异常。

**多向量混合检索 (Hybrid Search)**

这是 Milvus 提供的一种极其强大的高级检索模式，它允许在一个请求中同时检索**多个向量字段**，并将结果智能地融合在一起。

+ **工作原理**：
    1. **并行检索**：应用针对不同的向量字段（如一个用于文本语义的密集向量，一个用于关键词匹配的稀疏向量，一个用于图像内容的多模态向量）分别发起 ANN 检索请求。
    2. **结果融合 (Rerank)**：Milvus 使用一个重排策略（Reranker）将来自不同检索流的结果合并成一个统一的、更高质量的排序列表。常用的策略有 `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">RRFRanker</font>`（平衡各方结果）和 `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">WeightedRanker</font>`（可为特定字段结果加权）。
+ **应用示例**：
    - **多模态商品检索**：用户输入文本“安静舒适的白色耳机”，系统可以同时检索商品的**文本描述向量**和**图片内容向量**，返回最匹配的商品。
    - **增强型 RAG**: 结合**密集向量**（捕捉语义）和**稀疏向量**（精确匹配关键词），实现比单一向量更精准的文档检索效果。

**分组检索 (Grouping Search)**

分组检索解决了一个常见的痛点：检索结果多样性不足。想象一下，你检索“机器学习”，返回的前10篇文章都来自同一本教科书不同章节。这显然不是理想的结果。

+ **工作原理**：分组检索允许指定一个字段（如 `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">document_id</font>`）对结果进行分组。Milvus 会在检索后，确保返回的结果中每个组（每个 `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">document_id</font>`）只出现一次（或指定的次数），且返回的是该组内与查询最相似的那个实体。
+ **应用示例**：
    - **视频检索**：检索“可爱的猫咪”，确保返回的视频来自不同的博主。
    - **文档检索**：检索“数据库索引”，确保返回的结果来自不同的书籍或来源。

通过这些灵活的检索功能组合，开发者可以构建出满足各种复杂业务需求的向量检索应用。



## 四、milvus多模态实践
[https://github.com/datawhalechina/all-in-rag/blob/main/docs/chapter3/09_milvus.md#%E5%9B%9Bmilvus%E5%A4%9A%E6%A8%A1%E6%80%81%E5%AE%9E%E8%B7%B5](https://github.com/datawhalechina/all-in-rag/blob/main/docs/chapter3/09_milvus.md#%E5%9B%9Bmilvus%E5%A4%9A%E6%A8%A1%E6%80%81%E5%AE%9E%E8%B7%B5)


