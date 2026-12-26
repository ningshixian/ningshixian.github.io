# WeKnora：ima的内核

## 项目介绍
腾讯开源的 [WeKnora](https://github.com/Tencent/WeKnora)，帮助团队把分散文档沉淀为可查询、可推理、可持续演进的专属知识资产。

它不是单纯做一个 RAG 问答 demo，而是把资料接入、文档解析、智能分块、语义检索、问答溯源、ReAct Agent、MCP 工具调用、网页搜索和自动 Wiki 都放到了一套框架里。 如果你正在做内部知识库、客服问答、企业资料沉淀、RAG Agent 应用，或者想学习一个完整 AI 知识库项目的工程设计，WeKnora 都很适合作为参考对象。



知识库被拆成三条线并行跑。

1. **RAG 快速问答**适合日常知识查询
2. 复杂问题交给 **ReAct Agent**，自己拆子问题，再去调检索、MCP 工具、沙箱或联网搜索，多步推理跑完才给答案。
3. 最后是**Wiki Mode**，WeKnora会把输入的原始文档拆解为互相关联的 MD 知识页，带可视化知识图谱，如果原始文档发生了变化相关的知识页、知识图谱也会动态更新。

## 🏗️ 系统架构设计
WeKnora采用分层设计的微服务架构，从输入到输出形成完整的知识处理闭环。系统主要由输入通道、核心引擎、存储层和外部服务四大部分组成，各模块之间通过标准化接口实现高效通信。

![](../img/a5ef5f487f469a9a.png)

## 🧩 功能概览
**智能对话**

| **能力** | **详情** |
| --- | --- |
| 智能推理 | ReACT 渐进式多步推理，自主编排知识检索、MCP 工具、技能沙箱与网络搜索 |
| 快速问答 | 基于知识库的 RAG 问答，快速准确地回答问题 |
| Wiki 模式 | Agent 驱动从原始文档中自动生成并维护结构化、相互链接的 Markdown Wiki 知识页面；支持浏览器内人工编辑、页面版本历史、行级 diff 与一键回滚 |
| 技能目录与沙箱 | 空间技能目录（ClawHub / SkillHub / git / zip）安装到会话级 Docker / E2B / Cube 沙箱；`<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">shell_exec</font>`<br/>、文件工具、产物收集、按配置网络策略；已移除 Local 宿主机进程后端 |
| 长期记忆 | **跨会话长期记忆**会记住你是谁、你常问什么。 |
| 工具调用 | 内置工具、MCP 工具（含 OAuth2 远程服务、会话内 OAuth 授权）、网络搜索；支持 `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">@Skill / @MCP</font>`提及以按轮次范围化 Agent 运行时 |
| 对话策略 | 在线 Prompt 编辑、检索阈值调节、<mark>多轮上下文感知</mark>、按 Agent 引用输出开关 |
| 推荐问题 | 基于知识库内容自动生成推荐问题与答后追问 |
| 临时附件 | 会话级临时上传图片 / 文档，异步解析后用于一次性问答，支持图片与附件合并限额 |
| 引用与 RAG 进度 | 对话内引用浮层与引用抽屉（区分网络 / 知识库来源）、统一 Markdown 渲染、RAG 流水线分阶段进度展示 |
| 会话管理 | 侧边栏按来源（Web / IM / 嵌入）筛选与分组会话，支持会话标题内联重命名 |


**知识管理**

| **能力** | **详情** |
| --- | --- |
| 知识库类型 | FAQ / 文档 / Wiki，支持文件夹导入、URL 导入、多标签管理、在线录入 |
| 文件夹树 | 文件夹上传保留原始目录结构，侧栏树形浏览、重命名文件夹、把文档重新归档到其他文件夹 |
| 分块编辑与版本历史 | 在界面直接编辑检索分块，保留逐版本快照，支持 diff 与一键回滚，编辑后自动重建索引；生成问题可增删改与重新生成；支持文档自定义元数据 |
| 按批次解析配置 | 覆盖解析引擎、分块、多模态（VLM / ASR）、图谱抽取与问题生成； |
| 数据源导入 | 飞书知识库 / 飞书云盘 / Lark / GitLab / 腾讯 IMA / Notion / <mark>语雀</mark> / RSS 订阅自动同步（更多数据源开发中），支持增量与全量同步 |
| 文档格式 | PDF / Word / Txt / Markdown / HTML / EPUB / MHTML / 图片 / CSV / Excel / PPT / JSON / XMind |
| 自动打标签 | 解析完成后从知识库已有标签中选择匹配项增量关联，不创建新标签、不覆盖人工标签 |
| 检索策略 | BM25 稀疏召回 / Dense 稠密召回 / GraphRAG 图谱增强 / 父子分块 / pgvector HNSW 加速（1024 维）/ 多维度索引 |
| 端到端测试 | 检索+生成全链路可视化，评估召回命中率、BLEU / ROUGE 等指标 |


**集成与扩展**

| **能力** | **详情** |
| --- | --- |
| 模型厂商 | OpenAI / Azure OpenAI / Anthropic（Claude）/ DeepSeek / Qwen（阿里云）/ 智谱 / 混元 / 豆包（火山引擎）/ Gemini / MiniMax / NVIDIA / Novita AI / SiliconFlow / OpenRouter / Requesty / LiteLLM / Ollama |
| 向量数据库 | PostgreSQL (pgvector) / Elasticsearch / OpenSearch / Milvus / Weaviate / Qdrant / Apache Doris / 腾讯云 VectorDB |
| Embedding | Ollama / BGE / GTE / 智谱 / OpenAI 兼容接口 |
| 对象存储 | 本地 / 腾讯云COS / 火山引擎 TOS / MinIO / AWS S3（支持 IAM Role / IRSA 默认凭据链）/ 阿里云 OSS / 金山云 KS3 / 华为云 OBS； |
| IM 集成 | 企业微信 / 飞书 / Lark（飞书国际版）/ QQBot / Slack / Telegram / 钉钉 / Mattermost / 微信 / 云之家 |
| 网站嵌入 | 通过嵌入 Widget 发布智能体，支持域名白名单、限流与安全模式 Token 交换 |
| 网络搜索 | DuckDuckGo / Bing / Google / Tavily / Baidu / Ollama / SearXNG / Keenable / 智谱 AI / Exa / Metaso |
| MCP Server | 官方 PyPI 包 `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">tencent-weknora-mcp</font>`，29 个工具，支持 stdio / SSE / HTTP 三种传输 |


**平台能力**

| **能力** | **详情** |
| --- | --- |
| 部署 | 本地 / Docker / Kubernetes (Helm)，支持私有化离线部署 |
| 界面 | Web UI / RESTful API / 命令行（`<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">weknora</font>`）/ Chrome Extension / 网站嵌入 Widget / 微信小程序 |
| 权限控制 | 空间 RBAC 四级角色矩阵（Owner / Admin / Contributor / Viewer），按知识库的资源归属，每空间审计日志，invite-only 准入，无空间预置与受控自助创建工作区，管理员密码重置（会话吊销），跨空间超级管理员，权限范围 API Key |
| 安全 | API Key 与 MCP / 数据源凭据 AES-256-GCM 静态加密、支持平滑密钥轮换；app ↔ docreader gRPC TLS + Token；Redis TLS；防 SSRF HTTP 客户端（覆盖数据源、URL 导入、重定向链等）；密钥响应脱敏；技能沙箱隔离（Docker 需开启 / E2B / Cube）与按配置网络策略；OIDC ID Token JWKS 验签；可选复杂密码策略 |
| 可观测性 | 集成 <mark>Langfuse</mark>（唯一追踪后端）以追踪 ReAct 循环、Token 消耗、工具调用和任务流水线；内置 Langfuse 风格的文档解析追踪时间线，逐阶段展示解析进度；系统管理员运行时任务队列面板（队列深度、按模型并发、失败任务排查与手动重试） |
| 任务管理 | MQ 异步任务，分阶段独立 Worker 池治理（core / 后处理 / enrichment / maintenance + 弹性共享池，Wiki 独立池）与按模型后台并发治理；版本升级自动数据库迁移 |
| 模型管理 | 集中配置，YAML 声明式内置模型配置，知识库级别模型选择，按模型思考模式与 Embedding 维度覆盖，交互式模型调试器，多空间共享内置模型，WeKnora Cloud 托管模型与文档解析 |


---

## 知识问答Pipeline
RAG Pipeline 闭环分为「**数据准备与索引 → 查询检索 → 生成响应**」三大核心模块，覆盖从原始数据到最终回答的全链路处理逻辑，构建起高效、可控的文档问答流程。

![](../img/f904d0ab9b6037f0.png)

### 数据准备与索引阶段
1. 数据加载：通过[internal/datasource/connector/](https://link.gitcode.com/i/25c4fd2b60be59d051c8f739fa77f8e3)模块支持多种数据源接入
2. 数据处理：
    1. OCR与图片标题生成
    2. 文档分块与摘要（[internal/infrastructure/chunker/](https://link.gitcode.com/i/2448eee4b3c3f47fbb9114e573762806)）
    3. 知识图谱构建（[config/prompt_templates/graph_extraction.yaml](https://link.gitcode.com/i/9c68462708a350124bb3df3b0ddf1d2e)）
3. 嵌入生成：使用OpenAI兼容API或Ollama模型将文本转化为向量
4. 索引存储：将元数据、分块和向量存储到PostgreSQL、Elasticsearch等多种存储系统

![](../img/a87e534619031819.svg)



### 查询检索阶段
1. **查询转换**：结合历史上下文对用户查询进行优化重写
2. **混合检索**：融合BM25、向量检索和知识图谱实现多维度信息检索
    - **加权合并**：`<font style="color:rgb(36, 41, 46);background-color:rgba(27, 31, 35, 0.05);">score = 0.3 * bm25_score + 0.7 * vector_score</font>`
3. **重排序**：通过[internal/models/rerank/](https://link.gitcode.com/i/98b109acb9a04b5c9c761c049a6a1e8e)模块对检索结果进行精排

![](../img/0020d882902606e0.svg)

WeKnora在检索过程中实现了完整的路径追踪机制。当用户提出问题时，系统会记录以下关键步骤：

+ 问题改写：将原始问题如"入住的房型是什么"优化为"Liwx本次入住的房型是什么"，提升检索精度
+ 混合检索执行：并行执行向量检索、关键词检索和图检索，收集候选结果
+ 结果重排序：使用重排序模型对检索结果进行精排，提升Top-K结果的准确性
+ 上下文构建：将检索到的分块内容作为上下文传递给LLM生成最终答案



### 生成与响应阶段
1. **LLM调用**：支持OpenAI兼容API和Ollama本地模型
2. **响应生成**：通过[SSE Streaming](https://link.gitcode.com/i/5a2ace3b00b6c2bfc57abcf3918efba5)技术实现实时响应输出

```plain
完整提示词 =
  系统提示词 +
  历史对话（最近 5 轮）+
  检索到的文档片段（Top 5）+
  用户当前问题
```

总长度不能超过模型的上下文限制（如 8k tokens）



### Pipeline 事件执行详情（go 语言）
Pipeline 包含以下9个事件（顺序执行）：  
`[rewrite_query, preprocess_query, chunk_search, chunk_rerank, chunk_merge, filter_top_k, into_chat_message, chat_completion_stream, stream_filter]`



#### 事件 1: `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">rewrite_query</font>` - 问题改写
+ **目的**: 为了让检索更精确，系统需要结合上下文来理解用户的真实意图。
+ **操作**:
    1. 系统检索了当前会话最近的20条历史消息（实际检索到8条）作为上下文。
    2. 调用了一个名为 `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">deepseek-r1:7b</font>` 的本地大语言模型。
    3. 模型根据聊天历史分析出提问者是“Liwx”，并将原问题“入住的房型是什么”改写得更具体。
+ **结果**: 问题被成功改写为：“**Liwx本次入住的房型是什么**”。

#### 事件 2: `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">preprocess_query</font>` - 问题预处理
+ **目的**: 将改写后的问题进行分词，转换为适合搜索引擎处理的关键词序列。
+ **操作**: 对改写后的问题进行了分词处理。
+ **结果**: 生成了一串关键词：“`<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">需要 改写 用户 问题 入住 房型 根据 提供 信息 入住 人 Liwx 选择 房型 双床 房 因此 改写 后 完整 问题 为 Liwx 本次 入住 房型</font>`”。

#### 事件 3: `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">chunk_search</font>` - 知识区块检索
这是最核心的**检索（Retrieval）**步骤，系统执行了两次混合搜索（Hybrid Search）。

+ **第一次搜索 (使用改写后的完整问句)**:
    - **向量检索**:
        1. 加载嵌入模型 `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">bge-m3:latest</font>` 将问句转换为一个1024维的向量。
        2. 在PostgreSQL数据库中进行向量相似度搜索，找到了2个相关的知识区块（chunk），ID 分别为 `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">e3bf6599-...</font>` 和 `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">3989c6ce-...</font>`。
    - **关键词检索**:
        1. 同时，系统也进行了关键词搜索。
        2. 同样找到了上述2个知识区块。
    - **结果合并**: 两种方法找到的4个结果（实际是2个重复的）被去重，最终得到2个唯一的知识区块。
+ **第二次搜索 (使用预处理后的关键词序列)**:
    - 系统使用分词后的关键词重复了上述的**向量检索**和**关键词检索**过程。
    - 最终也得到了相同的2个知识区块。
+ **最终结果**: 经过两次搜索和结果合并，系统锁定了2个最相关的知识区块，并将它们的内容提取出来，准备用于生成答案。

:::warning
#### <u>问题: 在检索过程的执行了两次混合搜索的目的是什么？以及第一次和第二次搜索有什么不同？</u>
这是一个非常好的观察。系统执行两次混合搜索是为了**最大化检索的准确性和召回率**，本质上是一种**查询扩展（Query Expansion）和多策略检索**的组合方法。

#### 目的
通过两种不同形式的查询（原始改写句 vs. 分词后的关键词序列）去搜索，系统可以结合两种查询方式的优点：

+ **语义检索的深度**: 使用完整的句子进行搜索，能更好地利用向量模型（如`<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">bge-m3</font>`）对句子整体含义的理解能力，找到语义上最接近的知识区块。
+ **关键词检索的广度**: 使用分词后的关键词进行搜索，能确保即使知识区块的表述方式与原问题不同，但只要包含了核心关键词，就有机会被命中。这对于传统的关键词匹配算法（如BM25）尤其有效。

简单来说，就是**用两种不同的“问法”去问同一个问题**，然后将两边的结果汇总起来，确保最相关的知识不会被遗漏。

:::

#### 事件 4: `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">chunk_rerank</font>` - 结果重排序
+ **目的**: 使用一个更强大的模型对初步检索出的结果进行更精细的排序，以提高最终答案的质量。
+ **操作**: 日志显示 `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">Rerank model ID is empty, skipping reranking</font>`。这意味着系统配置了重排序步骤，但没有指定具体的重排序模型，因此**跳过了此步骤**。

#### 事件 5: `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">chunk_merge</font>` - 区块合并
+ **目的**: 将内容上相邻或相关的知识区块进行合并，形成更完整的上下文。
+ **操作**: 系统分析了检索到的2个区块，并尝试进行合并。根据日志，最终处理后仍然是2个独立的区块，但已按相关性分数排好序。

#### 事件 6: `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">filter_top_k</font>` - Top-K 过滤
+ **目的**: 仅保留最相关的K个结果，防止过多无关信息干扰语言模型。
+ **操作**: 系统配置保留前5个（Top-K = 5）最相关的区块。由于当前只有2个区块，它们全部通过了此过滤器。

#### 事件 7 & 8: 生成回答
这是**生成（Generation）**步骤。

+ **目的**: 基于检索到的信息，生成自然流畅的回答。
+ **操作**:
    1. 系统将检索到的2个知识区块的内容、用户的原始问题以及聊天历史整合在一起，形成一个完整的提示（Prompt）。
    2. 再次调用 `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">deepseek-r1:7b</font>` 大语言模型，并以**流式（Stream）**的方式请求生成答案。流式输出可以实现打字机效果，提升用户体验。

#### 事件 9: `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">stream_filter</font>` - 流式输出过滤
+ **目的**: 对模型生成的实时文本流进行后处理，过滤掉不需要的特殊标记或内容。
+ **操作**:
    - 系统设置了一个过滤器，用于移除模型在思考过程中可能产生的内部标记，如 `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);"><think></font>` 和 `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);"></think></font>`。
    - 日志显示，模型输出的第一个词块是 `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);"><think> 根据</font>`，过滤器成功拦截并移除了 `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);"><think></font>` 标记，只将“根据”及之后的内容传递下去。



---



## 技术栈深度分析
来看看这些技术选型背后的考量：

### 文档处理**（Python）**
```plain
Python 3.x
├── gRPC 服务
├── 文档解析库 (PyPDF2, python-docx 等)
├── OCR (可选，处理图片中的文字)
├── 图像理解 (VLM 模型)
└── Poetry 依赖管理
```

#### <mark>多源文档支持 & </mark><mark>多模态解析能力</mark><mark>：</mark>
它不仅支持 PDF、Word 等主流格式，还能通过 OCR 技术识别图片中的文本信息，尤其对图文混排文档的处理堪称精准 —— 例如自动区分产品手册中的操作说明文本与示意图，将表格数据转换为结构化 JSON 格式。该层采用自适应解析引擎，能根据文档类型动态调整处理策略：对扫描版 PDF 启用高精度字符识别，对可编辑文档则直接提取文本流，预处理效率较传统工具提升 300% 以上。

![](../img/0a36e42149bb17d0.png)

#### <mark>核心解析与分块</mark>
它触及了整个流程的核心：**如何保证信息的上下文完整性和原始顺序**。

根据 `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">base_parser.py</font>` 代码，**最终切分出的 Chunk 中的文本、表格和图像是按照它们在原始文档中的出现顺序来保存的**。

这个顺序得以保证，主要归功于 `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">BaseParser</font>` 中几个设计精巧的方法相互协作。我们来详细追踪一下这个流程。

整个顺序的保证可以分为三个阶段：

1. **阶段一：统一的文本流创建 (**`<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">pdf_parser.py</font>`**)**:
    - 在 `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">parse_into_text</font>` 方法中，您的代码会**逐页**处理PDF。
    - 在每一页内部，它会按照一定的逻辑（先提取非表格文本，再附加表格，最后附加图像占位符）将所有内容**拼接成一个长字符串** (`<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">page_content_parts</font>`)。
    - **关键点**: 虽然在这个阶段，文本、表格和图像占位符的拼接顺序可能不是100%精确到字符级别，但它保证了**同一页的内容会在一起**，并且大致遵循了从上到下的阅读顺序。
    - 最后，所有页面的内容被 `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">"\n\n--- Page Break ---\n\n"</font>` 连接起来，形成一个**包含了所有信息（文本、Markdown表格、图像占位符）的、单一的、有序的文本流 (**`<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">final_text</font>`**)**。
2. **阶段二：原子化与保护 (**`<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">_split_into_units</font>`**)**:
    - 这个单一的 `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">final_text</font>` 被传递给 `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">_split_into_units</font>` 方法。
    - 这个方法是**保证结构完整性的关键**。它使用正则表达式，将**整个Markdown表格**和**整个Markdown图像占位符**识别为**不可分割的原子单元 (atomic units)**。
    - 它会将这些原子单元（表格、图片）和它们之间的普通文本块，按照它们在 `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">final_text</font>` 中出现的**原始顺序**，切分成一个列表 (`<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">units</font>`)。
    - **结果**: 我们现在有了一个列表，例如 `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">['一些文本', '![...](...)', '另一些文本', '|...|...|\n|---|---|\n...', '更多文本']</font>`。这个列表中的元素顺序**完全等同于它们在原始文档中的顺序**。
3. **阶段三：顺序分块 (**`<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">chunk_text</font>`**)**:
    - `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">chunk_text</font>` 方法接收到这个**有序的 **`**<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">units</font>**`** 列表**。
    - 它的工作机制非常简单直接：它会**按顺序**遍历这个列表中的每一个单元（`<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">unit</font>`）。
    - 它将这些单元**依次添加**到一个临时的 `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">current_chunk</font>` 列表中，直到这个块的长度接近 `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">chunk_size</font>` 的上限。
    - 当一个块满了之后，它就被保存下来，然后开始一个新的块（可能会带有上一个块的重叠部分）。
    - **关键点**: 因为 `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">chunk_text</font>` **严格按照 **`**<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">units</font>**`** 列表的顺序进行处理**，所以它永远不会打乱表格、文本和图像之间的相对顺序。一个在文档中先出现的表格，也必然会出现在一个序号更靠前的 Chunk 中。
4. **阶段四：图像信息附加 (<mark>多模态处理（如果启用</mark>）)**:
    - 在文本块被切分好之后，`<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">process_chunks_images</font>` 方法会被调用。
    - 它会处理**每一个**已经生成好的 Chunk。
    - 在每个 Chunk 内部，它会找到图像占位符，然后进行AI处理（如`<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">PaddleOCR</font>`）。
    - 最后，它会将处理好的图像信息（包含永久URL、OCR文本、图像描述等结构化信息）附加到**该 Chunk 自己**的 `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">.images</font>` 属性中。
    - **关键点**: 这个过程**不会改变 Chunk 的顺序或其 **`**<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">.content</font>**`** 的内容**。它只是为已经存在的、顺序正确的 Chunk 附加额外的信息。

![以 pdf 为例](../img/bb815e283310e54d.png)



### 重排序模型分析
Reranker（重排器）是目前RAG领域中非常先进的技术，它们在工作原理和适用场景上有着显著的区别。

简单来说，它们代表了从“**专门的判别模型**”到“**利用大语言模型（LLM）进行判别**”再到“**深度挖掘LLM内部信息进行判别**”的演进。

| **特性** | **1. Normal Reranker (常规)** | **2. LLM-based Reranker (基于LLM)** | **3. LLM-based Layerwise Reranker (基于LLM分层)** |
| --- | --- | --- | --- |
| **底层模型** | 交叉编码器 (如BERT) | 因果语言模型 (如Gemma) | 因果语言模型 (如MiniCPM) |
| **工作原理** | 计算Query和Passage的深度交互，直接输出相关分 | 将排序任务转为"Yes/No"预测，用"Yes"的概率作为分数 | 与2类似，但从LLM的多个中间层提取"Yes"的概率 |
| **输出** | 单一的相关性分数 | 单一的相关性分数（来自最后一层） | 多个相关性分数（来自不同层） |
| **优点** | **速度与精度的最佳平衡点**，成熟稳定 | 利用LLM的推理能力，处理复杂问题 | 理论上精度最高，信号更丰富 |
| **缺点** | 相比向量检索慢 | 计算开销大，依赖Prompt设计 | **复杂度最高**，计算开销最大 |
| **推荐场景** | **大多数生产环境的首选**，效果好，易于部署 | 对答案质量有极致要求，且计算资源充足的场景 | 学术研究或追求SOTA（State-of-the-art）性能的场景 |




### 存储层架构
存储层采用多后端支持策略，包括：

![](../img/9b27617376bbc773.png)

这种分层存储架构确保了数据的高效访问和系统的水平扩展能力。



## 参考
+ 官方介绍在 [https://github.com/Tencent/WeKnora/blob/main/docs/WeKnora.md](https://github.com/Tencent/WeKnora/blob/main/docs/WeKnora.md)
+ [腾讯WeKnora 架构学习指南 - 阿里云](https://developer.aliyun.com/article/1684374)


