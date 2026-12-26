# 进阶｜Agentic RAG

## 一、什么是 Agentic RAG
RAG Agent 也称为 Agentic RAG，它在传统 RAG 的基础上引入了 Agent 机制，这使得大模型不再只是被动地接收检索结果，而是主动参与整个决策过程，即它自己判断是否需要检索、检索什么、检索几次，以及何时停止等。

![2-Step RAG 与 RAG Agent 对比](../img/45dff0a7495caabd.jpeg)

如图所示，上半部分是将原始文档向量化并存储到数据库的过程，下面左右两侧则是 2-Step RAG（传统 RAG） 与 RAG Agent 的流程对比。可以发现，RAG 整个流程分成固定的两步：<u>先检索，再生成</u>。无论用户问什么，系统都会先去知识库检索相关内容，再把检索结果连同问题一起喂给大模型，从而让模型的回答有据可查。

这种架构的优点非常明显，流程固定、行为可预测，每次请求最多发生一次大模型调用；延迟稳定，调试和排查问题也相对容易。但是它的局限性同样清晰，即检索这一动作是"无条件执行"的，不管问题是否真的需要检索，系统都会走一遍完整流程。因此，对于那些问题明确、知识库结构清晰的场景，如文档问答机器人、FAQ 系统，两步式 RAG 是非常合适的选择。

> 传统 RAG 的不足：
>
> + 一次性流水线：如果上下文信息不足，无法动态调整检索策略、递进式地钻研文档/获取更多信息。
> + 缺乏任务拆解：缺乏对复杂查询的理解能力，无法将复杂问题拆解为多个可处理的子步骤
> + 适应性差：面对多跳问题或信息不足的场景，无法 回溯重试、改写查询、换路子继续找
>

对比 RAG Agent，它在传统 RAG 的基础上引入了 Agent（智能体）机制，不再把“是否检索”作为一个固定步骤，而是把检索能力封装成一个工具，交给大模型驱动的 <u>Agent 自己决定什么时候去检索、用什么内容去检索、检索几次以及何时停止</u>等。这样 Agent 在处理用户问题时会进行多步推理，根据推理的中间结果动态决定下一步行动，并且还可以在不同的工具之间灵活切换，也可以在一次对话中多次调用检索工具，而这也被称为推理与行动（Reasoning  Acting, `<font style="color:rgb(0, 0, 0);">ReAct</font>`）[2]，将在第4.10节内容中详细介绍。

因此， RAG Agent 这种架构更加灵活性，尤其适合需要同时访问多个数据源、或者问题本身比较复杂需要多步推理的场景，比如研究助手类的应用。当然，灵活性的代价是延迟不确定、执行路径难以预判，因此在对响应速度要求严格的场景下需要谨慎评估使用。



<mark>ps: 传统RAG vs. Agentic RAG</mark>

| 特征维度 | 🤖 传统RAG | 🧠 Agentic RAG |
| :--- | :--- | :--- |
| **核心流程** | 线性固定：检索 → 生成 | **动态规划**：基于对问题的理解，自主规划并执行多步骤检索与验证流程 |
| **决策能力** | 无或基于静态规则 | **自主决策**：能判断是否需要检索、选择哪个检索器、是否调用外部工具等 |
| **数据源灵活性** | 通常基于单一或固定的数据源/索引 | **多源融合**：可灵活协调多个、不同类型的数据源和检索器（如向量数据库、知识图谱、API等） |
| **自我优化** | 通常不支持，检索结果不理想时难以自我修正 | **反思与修正**：具备自我评估能力，会检查检索结果的质量，并在信息不足或不准时主动重新检索 |
| **工具使用** | 通常不支持 | **工具增强**：可自主调用外部工具（如搜索引擎、计算器、代码解释器）来弥补自身的能力边界 |




## 二、Agentic RAG 的工作范式
1. **<mark>智能解析与查询重写</mark>**<mark>：系统接收到用户查询后，不再是直接检索，而是先由智能体进行分析。它可能会对用户问题进行</mark>**<mark>语义澄清、子任务分解与检索式重写</mark>**，提高检索-生成的可控性与命中率[[1]](https://cloud.tencent.com/developer/article/2505910)[[3]](https://www.cnblogs.com/JCpeng/p/19140935)。
2. **<mark>规划与</mark>动态检索**<mark>：针对分解后的任务，智能体会</mark>**<mark>自主规划行动步骤</mark>**<mark>，</mark>根据查询的复杂性决定**--> **具体包括：**1️⃣**是否需要检索信息，避免不必要的检索；2️⃣选择合适的检索器/数据源与调用顺序（如内部知识库、互联网搜索、业务 API<mark>....</mark>。<mark>这个过程通常是</mark>**<mark>并行迭代</mark>**<mark>的，智能体会根据上一轮检索的结果，决定下一步要查找什么信息，直到它认为已经收集到足够全面的信息</mark>[[3]](https://www.cnblogs.com/JCpeng/p/19140935)<mark>。</mark>
3. **<mark>反思与生成</mark>**<mark>：</mark>对证据充分性、相互矛盾与幻觉风险进行自评，必要时回退补检索或切换策略，最终生成结构化、可溯源的答案[[1]](https://cloud.tencent.com/developer/article/2505910)[[3]](https://www.cnblogs.com/JCpeng/p/19140935)。

![](../img/3cf23c217417ef30.png)

<mark></mark>

## 三、Agentic-RAG 的核心能力
相比固定流水线 RAG，Agentic-RAG 具备以下核心能力：

### 能力 1：自主判断要不要检索
+ • 固定流水线：不管什么问题都检索，即使是「1+1 等于几」这种 LLM 本身就能回答的问题，也会走一遍检索流程，浪费时间。
+ • Agentic-RAG：智能体先判断「这个问题我自己能不能回答？需要检索吗？」如果是常识性问题，直接回答，不检索；如果是需要外部知识的问题，才检索。

### 能力 2：自主选择检索工具
+ • 固定流水线：只用向量库 + BM25。
+ • Agentic-RAG：智能体可以根据问题类型选择不同的工具：
    - • 问内部文档 → 调用向量检索
    - • 问实时信息（今天的天气、最新新闻）→ 调用网页搜索
    - • 问结构化数据（销售额、用户数）→ 调用 SQL 数据库
    - • 问计算问题（增长率、占比）→ 调用代码执行器
    - • 问实体关系 → 调用知识图谱检索

### 能力 3：多轮迭代检索
+ • 固定流水线：一次检索就生成答案。
+ • Agentic-RAG：可以多轮检索，每轮根据上一轮的结果决定下一步检索什么。这对多跳问题和复杂分析任务至关重要。

### 能力 4：自主判断检索质量，触发重新检索
+ • 固定流水线：不管检索结果质量如何，都直接生成答案。
+ • Agentic-RAG：智能体可以判断「检索到的内容相关吗？足够回答问题吗？」如果不相关或不够，可以：
    - • 改写 Query 重新检索
    - • 换一种检索方式（如从向量检索换成 BM25）
    - • 分解问题，分别检索
    - • 调用其他工具补充信息

### 能力 5：答案自检与修正
+ • 固定流水线：生成答案后直接输出，不校验。
+ • Agentic-RAG：智能体可以在生成答案后自检：「这个答案有依据吗？和检索到的内容一致吗？有没有矛盾？」如果发现问题，可以修正答案或重新检索。



## Agentic-RAG 的代表方案
### Self RAG
> 论文 [&lt;SELF-RAG: LEARNING TO RETRIEVE, GENERATE, AND CRITIQUE THROUGH SELF-REFLECTION&gt;](https://arxiv.org/pdf/2310.11511)，代码实现[链接](https://aistudio.baidu.com/projectdetail/7579218)
>
> 解读：[前沿重器[42] | self-RAG-大模型决策的典型案例探究](https://mp.weixin.qq.com/s/zIG1LGQ-4-Vsi6I-Tuw39Q)✔
>

核心思想：**让 LLM 在生成过程中自我反思，自主决定要不要检索、检索结果是否相关、答案是否需要修正。**

围绕上述问题，Self-RAG 引入了特殊的**反思 token（Reflection Tokens）**来帮助判断：

+ • `<font style="color:rgb(250, 81, 81);">[Retrieve]</font>`：表示需要检索。
+ • `<font style="color:rgb(250, 81, 81);">[No Retrieval]</font>`：表示不需要检索。
+ • `<font style="color:rgb(250, 81, 81);">[Relevant]</font>`/ `<font style="color:rgb(250, 81, 81);">[Irrelevant]</font>`：评价检索结果是否相关。
+ • `<font style="color:rgb(250, 81, 81);">[Support]</font>`/ `<font style="color:rgb(250, 81, 81);">[No Support]</font>`：评价答案是否被检索结果支持。

生成过程中，LLM 会在适当位置输出这些反思 token，控制系统是否检索、如何评价检索结果、是否修正答案。

![](../img/39df97e40d086dfd.png)

对比于传统的RAG，Self-RAG的流程图如下:

![](../img/811a9a02e6256478.png)

可以看出：

1. 常见的RAG是先利用query检索召回相关文档，然后将这些文档结合prompt+LLM进行生成回答；
2. 论文提出的self-RAG分三步：第一步按需检索，当LLM生成时需要检索内容支撑时，就触发[Retrieve]token，表示接下来要用检索内容；第二步利用prompt+检索内容进行并行生成，并在生成过程显示出对检索内容的相关度判断的token（`[Relevant]`,`[Supported]`,`[Irrelevent]`,`[Partailly]`）;第三步，对上步生成的内容进行评价筛选，选择一个最佳片段作为输出；重复上面的步骤，直至回答完；
3. 对比RAG，self-RAG框架的不同之处就是：在生成过程中利用特殊的token达到更精细的控制——要不要检索、检索内容相关性怎样、利用检索内容生成的质量怎样。达到这些目的，就会让RAG+LLM生成的内容在质量、事实性、验证性上得到提升；
4. 基础RAG使用通用的LLM，而Self-RAG使用经过特殊训练的LLM



**具体实现流程**

+ **检索方案**

检索方案本身不是论文的主要创新点，因此找一个用作baseline即可，作者用的是Contriever-MS MARCO，没记错是21年的论文（https://arxiv.org/abs/2112.09118），后续22年是v4更新，其本质是一种基于对比学习的训练方法，和同期的simcse有些类似，此处不赘述。

个人感觉其实可以选更新的模型，亦或者是提供一下有关这块的准确率之类的数据，验证或者讨论检索这块本身占实际问题的占比，然后分析self-RAG这块对这方面的优化的情况，这样可以进一步明确self-RAG的收益，甚至是可以对比经过self-RAG筛选前后的结果对大模型输出的影响，毕竟我们根据经验其实会发现，即使检索模块结果是相关的，文档交给大模型了，大模型仍旧有不小的概率会出错，通过这个，可能可以探索出检索正确和大模型预测正确之间的这个gap的具象化表现。

+ **模型训练**

在训练过程中，需要两个模型：一个标签预测的评价模型C，一个生成模型M；

利用评价模型C来生成M模型所需的监督数据（离线的标签生成），在推理过程中只依赖M模型，不用C模型。

1. 评价模型C是使用GPT4+prompt生成的数据，在一个小型的LLM模型（如[Llama 2-7B](https://zhida.zhihu.com/search?content_id=237928110&content_type=Article&match_order=1&q=Llama+2-7B&zhida_source=entity)）进行SFT训练而成，训练的目标为：

![](../img/b0b6a8ed4006b16e.png)

标签分类本身就是分类任务，但是使用的生成模型的方式来处理的，而分类本身是有概率的，这个概率的计算就是用各个类的token对应的概率做归一化来作为分类的概率，这个分类概率无论是用作损失还是用作预测都是这么用的，此时训练使用中可以使用最简单的LM语言模型的损失函数——极大似然估计（说白了就是MLM任务），即判断对应token的概率即可，这个我在前面的文章里有提及这个的具体操作手法和代码（[前沿重器[33] | 试了试简单的prompt](http://mp.weixin.qq.com/s?__biz=MzIzMzYwNzY2NQ==&mid=2247488858&idx=1&sn=fd88d75ef34c84fbcfb4b42ab9c7e26c&chksm=e8824dc4dff5c4d2f6faa2fa64e2cf8ab04e17acc3774ce261b26f65714af4860d1883875d26&scene=21#wechat_redirect)）。

1. 生成模型M的训练，同样是基于LLM+SFT微调而来，只是训练的监督数据在会加入标签和检索信息，而加入的标签信息是需要通过评价模型C来预测出来，所以可以看出，**评价模型C只是辅助生成M模型所需的监督数据**。M模型的训练目标如下：（相比评价模型C，M的训练用的是next token预测的损失函数）

![](../img/a13e7a54d0a8a693.png)

它通过输入信息，要生成目标内容y外，还要同时生成标签信息r。在训练过程中，将标签看成新的token，加入原始LLM模型的词表中，进行扩充。训练样本形式如下：

![](../img/5534a45c7f83c5fe.png)

1. 推理过程：

主要思路：1）在自回归方式生成过程中，若生成有[Retrieve]标签，且值为yes时，便使用检索器（检索模型）R召回d个相关片段；2）接着训练利用召回的相关片段去预测是否相关[IsREL]标签，以及评价标签[IsSUP]和[IsUSE]标签，跟进这些标签对生成的序列进行排序，选top1的结果作为最终生成结果；3）若生成有[Retrieve]==NO时，就直接利用x生成y_t。

其中，M生成3个输出：**召回的文本是否相关、生成的答案是不是由检索文本所支持（即有没有胡编乱造）、生成的答案是不是对回答问题有用**。

![](../img/f704931870accbaa.png)

---

### CRAG（Corrective RAG，修正性 RAG）
CRAG 由 2024 年提出，论文标题为 _Corrective Retrieval Augmented Generation_。

核心思想：**在检索后先评估检索结果的质量，如果质量差就触发修正动作（重新检索、网络搜索、知识提炼），再生成答案。**

CRAG 的流程：

1. 检索：用普通 RAG 检索 Top-k 文档。
2. 评估：用一个轻量评估器（可以是 LLM 或小模型）判断检索结果的质量，分为「正确」「模糊」「错误」三档。
3. 修正：
    - • 正确：直接用检索结果生成答案。
    - • 模糊：对检索结果做知识提炼，去除噪声，保留核心信息。
    - • 错误：触发网络搜索，用外部搜索结果补充或替代检索结果。
4. 生成：基于修正后的信息生成答案。

**特点**：

+ 不需要微调 LLM，用外部评估器判断检索质量。
+ 引入了网络搜索作为「兜底」，当内部知识库检索失败时，可以用外部搜索补充。
+ 实现相对简单，容易集成到现有 RAG 系统中。



### Tool-based Agentic RAG（ReAct）
最通用的 Agentic-RAG 实现方式是用 **ReAct 框架 + 工具调用**：

+ LLM 作为智能体，可以调用一系列工具（检索、搜索、SQL、代码执行、API 等）。
+ 每轮循环：思考 → 选择工具 → 执行工具 → 观察结果 → 再思考。
+ 直到任务完成，输出最终答案。

代表框架：LangChain Agents、LangGraph、LlamaIndex Agent、AutoGPT

**特点**：

+ 最灵活，能力上限最高，可以处理非常复杂的任务。
+ 不需要微调 LLM，用 Prompt 工程 + 工具描述就能实现。
+ 但失败率也最高：智能体可能陷入循环、调用错误工具、检索方向跑偏。

具体代码可以见：[动手学习大模型-中文版-第八章-agentic-rag 源代码](https://github.com/bbruceyuan/Hands-On-Large-Language-Models-CN/blob/master/chapter08/agentic-rag/tool-based.py)

```python
from typing import List, Dict, Any
from langchain_core.tools import tool
from langchain_openai import ChatOpenAI
from langgraph.prebuilt import create_react_agent

# 假设 kb_controller 由你的平台提供，具备：
# - search(kb_id, query)
# - getFilesMeta(kb_id, file_ids)
# - readFileChunks(kb_id, chunks)
# - listFilesPaginated(kb_id, page, page_size)
kb_controller = ...  # TODO: 具体可以从我的 Github: https://github.com/bbruceyuan/Hands-On-Large-Language-Models-CN/tree/master/chapter08 中找到
knowledge_base_id = 42

@tool("query_knowledge_base")
def query_knowledge_base(query: str) -> Any:
    """Query a knowledge base"""
    return kb_controller.search(knowledge_base_id, query)

@tool("get_files_meta")
def get_files_meta(fileIds: List[int]) -> Any:
    """Get metadata for files in the current knowledge base."""
    if not fileIds:
        return "Please provide an array of file IDs."
    return kb_controller.getFilesMeta(knowledge_base_id, fileIds)

@tool("read_file_chunks")
def read_file_chunks(chunks: List[Dict[str, int]]) -> Any:
    """Read content chunks from specified files in the current knowledge base."""
    if not chunks:
        return "Please provide an array of chunks to read."
    return kb_controller.readFileChunks(knowledge_base_id, chunks)

@tool("list_files")
def list_files(page: int, pageSize: int) -> Any:
    """List all files in the current knowledge base. Returns file ID, filename, and chunk count for each file."""
    files = kb_controller.listFilesPaginated(knowledge_base_id, page, pageSize)
    return [
        {"id": f["id"], "filename": f["filename"], "chunkCount": f.get("chunk_count", 0)}
        for f in files
        if f.get("status") == "done"
    ]

# 工具清单
tools = [query_knowledge_base, get_files_meta, read_file_chunks, list_files]

# 行为策略（系统提示）
SYSTEM_PROMPT = """你是一个 Agentic RAG 助手。请遵循：
- 先用 query_knowledge_base 搜索；必要时使用 get_files_meta 查看文件信息，或用 list_files 浏览备选。
- 最终必须用 read_file_chunks 读取少量最相关的片段，再基于片段内容作答。
- 不要编造；若证据不足请说明不足并建议下一步。
- 回答末尾用“引用：”列出你实际读取过的 fileId 和 chunkIndex（或文件名）。
"""

# 模型与 Agent
llm = ChatOpenAI(
    model="THUDM/glm-4-9b-chat",
    temperature=0,
    max_retries=3,
    base_url="https://api.siliconflow.cn/v1",
)
agent = create_react_agent(llm, tools, state_modifier=SYSTEM_PROMPT)

# 调用一次
question = "请基于知识库，概述 RAG 的优缺点，并给出引用。"
result = agent.invoke({"messages": [("user", question)]})
final_answer = result["messages"][-1].content
print("答案:\n", final_answer)
```



### RL-based Agentic RAG
这一方向通常用于让 Agent 学会更好的"检索-取证策略"（<u>如何时改写查询、何时追加读取等</u>），而不是依赖人工设计的提示词和规则。前面介绍的基于提示词的 Agentic RAG 虽然有效，但仍然存在一些局限性：

1. 依赖人工设计的提示词和规则，难以适应复杂多变的场景
2. 缺乏对搜索行为的系统性优化，无法从经验中学习和改进
3. 难以处理多轮交互式搜索的复杂决策过程

代表性工作 [**Agentic RAG-R1**](https://github.com/jiangxinke/Agentic-RAG-R1) 通过 RL 训练 LLM 学会更合理地选择检索和推理步骤，支持计划、回溯、总结等多种 agent 行为，实现人类式的问题解决流程。目前支持如下动作：

![](../img/2fb596ded239af0d.png)

RL-based MVP 示例代码可以见：[动手学习大模型-中文版-/chapter08/agentic-rag /rl-based.py](https://github.com/bbruceyuan/Hands-On-Large-Language-Models-CN/blob/master/chapter08/agentic-rag/rl-based.py)  


## Agentic-RAG 的适用场景与不适用场景
**✅ 适用场景**

+ • 复杂分析任务（深度研究、多源数据综合、行业分析报告）
+ • 多跳推理问答（需要多步检索和推理）
+ • 需要调用多种工具的任务（查数据库 + 搜网页 + 做计算 + 生成报告）
+ • 离线/异步任务（对延迟不敏感，可以接受多轮迭代）
+ • 研究助手、数据分析助手等复杂助手场景

**❌ 不适用场景**

+ • 高并发低延迟的在线问答（如客服机器人、FAQ 问答）
+ • 简单事实性查询（固定流水线足够，Agentic-RAG 反而增加成本和失败率）
+ • 对成本敏感的场景（多次 LLM 调用成本高）
+ • 对可预测性和安全性要求极高的场景（智能体行为不完全可控）
+ • 移动端或资源受限的部署环境

## 生产环境的务实选择：固定流水线 + 有限 Agent 能力
在实际生产环境中，**完全的 Agentic-RAG 很少直接上线**，因为它的失败率、延迟和成本都太高。更务实的做法是：

### 分层架构
```plain
┌─────────────────────────────────────────┐
│           用户 Query                      │
└──────────────────┬──────────────────────┘
                   ▼
┌─────────────────────────────────────────┐
│     查询分类器（规则或轻量 LLM）           │
│     判断查询复杂度和类型                   │
└──────────┬──────────────┬───────────────┘
           ▼              ▼
┌──────────────┐  ┌──────────────┐
│  简单/常规查询 │  │  复杂/分析查询 │
│  (80% 的查询) │  │  (20% 的查询) │
└──────┬───────┘  └──────┬───────┘
       ▼                  ▼
┌──────────────┐  ┌──────────────┐
│ 固定流水线 RAG │  │ Agentic-RAG  │
│ (混合检索+重排)│  │ (多轮迭代+工具)│
└──────┬───────┘  └──────┬───────┘
       ▼                  ▼
┌─────────────────────────────────────────┐
│           统一答案输出                      │
└─────────────────────────────────────────┘
```

**核心思路**：

+ 80% 的简单常规查询走固定流水线（Advanced-RAG），保证低延迟、低成本、高可靠性。
+ 20% 的复杂分析查询走 Agentic-RAG，发挥智能体的多轮迭代和工具调用能力。
+ 用查询分类器做路由，不需要所有查询都走昂贵的 Agentic-RAG。

### 给 Agent 加安全护栏
即使是复杂查询走 Agentic-RAG，也要加严格的安全护栏：

1. 1. **最大迭代次数限制**：防止智能体陷入无限循环（如最多 10 轮）。
2. 2. **工具权限控制**：智能体只能调用授权的工具，不能调用敏感工具（如删除数据、发送邮件）。
3. 3. **成本上限**：单次查询的 token 消耗和 API 调用次数有上限，防止成本失控。
4. 4. **超时控制**：单次查询有最大执行时间，超时后强制返回或降级到固定流水线。
5. 5. **日志和追踪**：完整记录智能体的每一步思考、行动、观察，方便调试和审计。
6. 6. **人工审核**：对于高风险操作（如修改数据、发送消息），需要人工确认后才执行。

### 渐进式引入 Agent 能力
不要一上来就做完全的 Agentic-RAG，应该渐进式引入：

1. **第一步**：搭建固定流水线 Advanced-RAG，保证基础效果。
2. **第二步**：引入 Modular-RAG，把固定流水线拆成模块，增加查询路由，简单查询走快速路径，复杂查询走完整路径。
3. **第三步**：在特定环节引入有限的 Agent 能力，如「检索质量差时自动触发 Query 改写重新检索」（CRAG 思路）。
4. **第四步**：对复杂分析任务引入完整的 Agentic-RAG（ReAct + 多工具），但只对特定查询类型开放。


