# Agent框架调研

本章的目标，就是探讨如何利用业界主流的一些**智能体框架**，来高效、规范地构建可靠的智能体应用。我们将首先概览当前市面上主流的智能体框架，然后并对几个具有代表性的框架，通过一个完整的实战案例，来体验框架驱动的开发模式。

## 低代码平台
本章将聚焦于如何利用图形化、模块化的低代码平台，来快速、直观地搭建、调试和部署智能体应用，将我们的重心从“实现细节”转向“业务逻辑”。

当前，智能体与 LLM 应用的低代码平台市场呈现出百花齐放的态势，每个平台都有其独特的定位和优势。选择哪个平台，往往取决于你的核心需求、技术背景以及项目的最终目标。我们将重点介绍并实操三个各具代表性的平台：Coze、Dify和 n8n。在此之前，我们先对它们进行一个概要性的介绍。

**Coze**

+ **核心定位**：由字节跳动推出的 Coze<sup>[1]</sup>，主打零代码/低代码的 Agent 的构建体验，让不具备编程背景的用户也能轻松创造。
+ **特点分析**：Coze 拥有极其友好的可视化界面，用户可以像搭建乐高积木一样，通过拖拽插件、配置知识库和设定工作流来创建智能体。其内置了极为丰富的插件库，并支持一键发布到抖音、飞书、微信公众号等多个主流平台，极大地简化了分发流程。
+ **适用人群**：AI 应用的入门用户、产品经理、运营人员，以及希望快速将创意变为可交互产品的个人创作者。

**Dify**

+ **核心定位**：Dify 是一个开源的、功能全面的 LLM 应用开发与运营平台<sup>[2]</sup>，旨在为开发者提供从原型构建到生产部署的一站式解决方案。
+ **特点分析**：它融合了后端服务和模型运营的理念，支持 Agent 工作流、RAG Pipeline、数据标注与微调等多种能力。对于追求专业、稳定、可扩展的企业级应用而言，Dify 提供了坚实的基础。
+ **适用人群**：有一定技术背景的开发者、需要构建可扩展的企业级 AI 应用的团队。

**n8n**

+ **核心定位**：n8n 本质上是一个开源工作流自动化工具<sup>[3]</sup>，而非纯粹的 LLM 平台。近年来，它积极集成了 AI 能力。
+ **特点分析**：n8n 的强项在于“连接”。它拥有数百个预置的节点，可以轻松地将各类 SaaS 服务、数据库、API 连接成复杂的自动化业务流程。你可以在这个流程中嵌入 LLM 节点，使其成为整个自动化链路中的一环。虽然在 LLM 功能的专一度上不如前三者，但其通用自动化能力是独一无二的。不过，其学习曲线也相对陡峭。
+ **适用人群**：需要将 AI 能力深度整合进现有业务流程、实现高度定制化自动化的开发者和企业。



**平台的选型与对比**

+ **快速原型验证、非技术用户**→ 优先选择 Coze
+ **企业级应用、复杂业务逻辑**→ 优先选择 Dify
+ **深度业务集成、多系统自动化**→ 优先选择 n8n
+ 高要求RAG效果→ RAGFlow

值得强调的是，低代码平台并非要取代代码开发，而是提供了一种互补的选择。在实际项目中，我们完全可以根据不同阶段的需求灵活切换:<mark>用低代码平台快速验证想法，用代码实现精细化控制;用平台处理标准化流程，用代码处理特殊逻辑</mark>。这种"混合开发"的思维，才是智能体工程化的最佳实践。

下一章，我们将进一步探讨更加底层的智能体框架，帮助开发者构建更加可靠、有趣的应用。



## **Agent SDK/框架**[选型与对比](https://datawhalechina.github.io/hello-agents/#/./chapter6/%E7%AC%AC%E5%85%AD%E7%AB%A0%20%E6%A1%86%E6%9E%B6%E5%BC%80%E5%8F%91%E5%AE%9E%E8%B7%B5?id=_612-%e4%b8%bb%e6%b5%81%e6%a1%86%e6%9e%b6%e7%9a%84%e9%80%89%e5%9e%8b%e4%b8%8e%e5%af%b9%e6%af%94)
智能体框架的生态正在以前所未有的速度发展。如果说 LangChain 和 LlamaIndex 定义了第一代通用 LLM 应用框架的范式，那么新一代的框架则更加专注于解决特定领域的深层挑战，尤其是多智能体协作 (Multi-Agent Collaboration) 和 复杂工作流控制 (Complex Workflow Control)。

**主流智能体框架对比：**

+ [**AI agent frameworks by example.**](https://www.codeagents.dev/)
+ [**awesome-ai-agents**](https://github.com/e2b-dev/awesome-ai-agents)

| **框架名称** | **核心概念** | **主要优势** | 典型应用场景 |
| :--- | :--- | --- | :--- |
| [OpenAI Agents](https://github.com/openai/openai-agents-python) | Agentic Workflow | 极简设计、低学习曲线，内置 Responses API 与 AgentKit，高度可扩展且具备安全护栏机制 | 企业自动化流程、客服/电商等复杂任务分配 |
| [LangGraph](https://langchain-ai.github.io/langgraph/) | 状态图流程控制 | 天然支持循环和条件分支，精准控制复杂工作流。 | 多轮对话、迭代式优化、需要人工介入的流程 |
| [AutoGen](https://github.com/microsoft/autogen) | 对话式智能体 | 多智能体自动协作的对话流，高度可定制交互模式 | 自动化代码生成与测试、模拟产品开发流程。 |
| [CrewAI](https://github.com/joaomdmoura/CrewAI) | 团队协作 | 将任务分解为多角色协作，支持任务分配、结果合并与上下文共享，适配不同技能的智能体 | 内容创作团队、市场调研协作、AI项目管理 |
| [CAMEL-AI（OWL）](https://github.com/camel-ai/owl) | 角色扮演驱动 | 极简的多智能体协作设定，支持多模态数据，通过初始提示驱动自主对话。 | 探索性任务、创意生成、模拟特定领域专家协作。 |
| [smolagents](https://github.com/huggingface/smolagents) | 轻量化模块编排 | CodeAgent 代码驱动、执行效率高、安全沙箱、huggingface深度集成，可快速组合模块执行任务 | 快速原型开发和教学，复杂应用需额外扩展 |
| [agno](https://github.com/agno-agi/agno) | 声明式自治配置 | 号称构建 Agentic Systems “最简单、最快、功能最全的开源项目。使用声明式配置定义智能体能力和目标，支持长时上下文与自治任务规划 | 可持续运行的自治Agent、信息监控与自动报告生成 |




### 一、OpenAI Agents SDK
OpenAI 推出的 Agents SDK 是目前最轻量、最直接的 Agent 开发方式。它原生支持 Python 和 TypeScript，语法简洁，几行代码就能让 LLM 调用外部函数、工具或执行任务。

+ 与 OpenAI 模型的无缝集成，尤其是函数调用、上下文管理等特性。
+ 支持 multi-agent handoff 与任务链式调用，便于扩展复杂逻辑。
+ 具备生产友好的可观测性与追踪机制。  
它非常适合快速原型和中小规模生产项目，是“入门写 agent” 的理想起点。

### 二、LangChain
LangChain 几乎是 LLM 应用开发的“标准库”。其 Agents 模块为 LLM 封装了链式推理、工具调用、上下文记忆等能力。

+ 概念丰富——有 Chain、Tool、Memory、Agent、Retriever 等模块，适合构建复杂系统。
+ 插件与生态极其庞大，几乎支持所有主流模型与数据源。
+ 提供跨语言支持（Python 与 JavaScript/TypeScript）。  
LangChain 上手门槛略高，但生态完整，非常适合需要可扩展架构的项目。

### 三、LangGraph
LangGraph 是 LangChain 的“升级版本”，它将 Agent 系统抽象为`**状态机＋有向图**`，可以显式地控制 Agent 间的消息流与执行路径。

用“流程图”思维管理 Agent 状态。在传统的链式结构中，信息只能单向流动。而 LangGraph 将每一步操作（如调用LLM、执行工具）定义为图中的一个节点 (Node)，并用边 (Edge) 来定义节点之间的跳转逻辑。这种设计天然支持循环 (Cycles)，使得实现如 Reflection 这样的迭代、修正、自我反思的复杂工作流变得异常简单和直观。

+ 天然适合多 agent 协作、任务编排和状态回溯。
+ 支持持久化与可视化，能直观看到系统执行流程。
+ 面向生产级场景，具备清晰的错误恢复与检查点机制。  
如果你想做一个“多 Agent 系统”，LangGraph 几乎是最强大的开源选择。

#### <mark>DeepAgent</mark>
langchain出了点有用的东西，[DeepAgent](https://docs.langchain.com/oss/python/deepagents/overview?ref=blog.langchain.com&ajs_aid=89855e59-ff57-43bb-9118-50289eaeef26&ajs_uid=ningshixian1994%40gmail.com) framework， orch+subagent， persistent memory， ce+plan，基本照着cc抄了一圈。95%的场景不需要你设计grpah的node和边，全部在上层用子agents的描述就可以实现（或者导入你subagents的complie好的grpah）

一套现成的深度代理骨架”——默认包含规划、虚拟文件系统、子代理、总结等这些玩意都做了，middleware 各种钩子还是挺方便的，也不用你自己调试 langgraph 了，一个小的代码文件涵盖95%以上的 multi-agent 场景，除了比如「多模型并行投票、规则引擎混合、复杂状态机」这种基本不太可能用到的复杂场景，效率非常高。



### 四、Google ADK
Google 的 ADK（Agent Development Kit） 主打可扩展性与安全性。它不是轻量原型工具，而是企业级 Agent 平台。

+ 多语言支持，深度集成 Google 生态（Vertex AI、Gemini 等）。
+ 工具调用能力极强，可直接对接云服务、API 与企业系统。
+ 自带日志、监控、可观测性与治理能力。  
适合需要在企业内部署、具备高可靠性要求的 Agent 系统。

### 五、SmolAgents
SmolAgents 是Hugging Face推出的一款轻量 Python 库，设计理念是“最小可行 Agent”。

+ 安装简单、API 极少，几分钟即可跑通一个工具调用示例。
+ 灵活支持 tool 注册与函数调用，但不追求完整框架。
+ 适合快速原型、实验性项目或教育用途。  
如果你希望“几行代码让 LLM 动起来”，SmolAgents 是最轻便的起点。

### 六、AutoGen
AutoGen 最初由 Microsoft 研究团队推出，用于多 Agent 间的对话协作。它以“角色对话”为核心，支持 LLM 代理之间互相交流、分工、调度任务。

+ 多 agent 结构灵活，可模拟协作团队（如 `<font style="color:rgb(233, 105, 0);background-color:rgb(248, 248, 248);">Coder</font>`, `<font style="color:rgb(233, 105, 0);background-color:rgb(248, 248, 248);">ProductManager</font>`, `<font style="color:rgb(233, 105, 0);background-color:rgb(248, 248, 248);">Tester</font>`）
+ 支持复杂任务分配与循环反馈。
+ 对研究者和实验系统尤其友好。  
如果你的目标是研究 agent 交互机制或自动化工作流，AutoGen 是很好的基础。

### 七、MetaGPT
角色驱动的 Agent 系统。 MetaGPT 是一个以“AI 团队”为核心的框架，设计理念是让多个 agent 分别扮演项目经理、工程师、设计师等角色，共同产出结果。

+ 多角色、结构化协作，任务拆解逻辑强。
+ 擅长长链路流程（如产品需求分析→代码生成→测试）。
+ 适合自动化软件工程类场景。  
如果你希望让 LLM 们“像一个团队一样协作”，MetaGPT 是不错的模板。

### 八、Haystack Agents
RAG 与 Agent 的结合体。Haystack 原本是一套开源 RAG 框架，如今扩展出了 Agents 模块。它擅长将检索、知识库与 LLM 推理结合。

+ 内置文档检索、索引、管道机制。
+ 适合企业知识问答、文档助手类 agent。
+ 与 LLM 、数据库和 vector store 的集成成熟。  
如果你的 agent 核心任务是“带知识的问答”，Haystack 是现成方案。

### 九、Claude Agent SDK
Anthropic 推出的开发包。它基于其先前产品 Claude Code 的 agent 引擎（agent harness）构建，目的在于为开发者提供“从模型调用 + 工具调用 + 流程控制 + 状态管理”这一整套能力。

+ 上下文管理自动化：自带对话／会话上下文的压缩与管理机制，避免因上下文过长导致模型性能下降。
+ 丰富的工具生态：包含文件操作、代码执行、网络搜索等内置工具，并支持扩展自定义工具／插件。
+ 权限与安全机制：可以细粒度控制 agent 可使用的工具、权限模式（例如 allowedTools、disallowedTools）等。
+ 生产化准备特性：例如会话管理、错误处理、监控能力、模型优化／提示缓存机制。
+ 插件和扩展支持：通过插件机制（如自定义命令、子 agent、技能集、MCP 服务器）可创建复杂系统。



### 十、Minimax Mini-Agent
> [https://github.com/MiniMax-AI/Mini-Agent/blob/main/README_CN.md](https://github.com/MiniMax-AI/Mini-Agent/blob/main/README_CN.md)
>

**Mini Agent** 是一个极简但专业的演示项目，旨在展示使用 MiniMax M2 模型构建 Agent 的最佳实践。项目通过兼容 Anthropic 的 API，完全支持交错思维（interleaved thinking），从而解锁 M2 模型在处理长而复杂的任务时强大的推理能力。

该项目具备一系列为稳健、智能的 Agent 开发而设计的特性：

+ ✅ **完整的 Agent 执行循环**：一个完整可靠的执行框架，配备了文件系统和 Shell 操作的基础工具集。
+ ✅ **持久化记忆**：通过内置的 **Session Note Tool**，Agent 能够在多个会话中保留关键信息。
+ ✅ **智能上下文管理**：自动对会话历史进行摘要，可处理长达可配置 Token 上限的上下文，从而支持无限长的任务。
+ ✅ **集成 Claude Skills**：内置 15 种专业技能，涵盖文档处理、设计、测试和开发等领域。
+ ✅ **集成 MCP 工具**：原生支持 MCP 协议，可轻松接入知识图谱、网页搜索等工具。
+ ✅ **全面的日志记录**：为每个请求、响应和工具执行提供详细日志，便于调试。
+ ✅ **简洁明了的设计**：美观的命令行界面和易于理解的代码库，使其成为构建高级 Agent 的理想起点。



### [主流框架的选型与对比](https://datawhalechina.github.io/hello-agents/#/./chapter6/%E7%AC%AC%E5%85%AD%E7%AB%A0%20%E6%A1%86%E6%9E%B6%E5%BC%80%E5%8F%91%E5%AE%9E%E8%B7%B5?id=_612-%e4%b8%bb%e6%b5%81%e6%a1%86%e6%9e%b6%e7%9a%84%e9%80%89%e5%9e%8b%e4%b8%8e%e5%af%b9%e6%af%94)
+ 初学者：从 `OpenAI Agents SDK` 或 `smolagent` 开始，轻量级且易学习。
+ 企业应用：`AutoGen` 或 `langgraph` 更合适，提供完整的企业级功能。
+ 原型验证：`OpenAI Agents SDK` 、`SmolAgents`、`Agnos`
+ 分布式应用：`uagents` 去中心化特性使其在这些场景中具有独特优势。


