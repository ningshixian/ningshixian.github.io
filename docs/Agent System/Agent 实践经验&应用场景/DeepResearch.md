# 从 RAG 到 DeepResearch：技术演进与核心差异
:::info
+ **RAG** **→** 快问快答（客服、搜索辅助）。
+ **Agentic RAG** **→** 复杂任务处理（多步执行）。
+ **DeepSearch** **→** 深度信息挖掘（Agentic RAG 的核心搜索技能）。
+ **DeepResearch** **→** 结构化知识生产（基于挖掘技能的完整写作应用）。

:::

| 名称 | 类型 | 作用 | 特点 |
| --- | --- | --- | --- |
| **RAG** | 技术框架 | 一次检索 → 回答 | 简单快速，能力有限 |
| **Agentic RAG** | 架构升级 | **DeepSearch** → 回答 | 可处理复杂任务 |
| **DeepSearch** | 核心ReAct引擎 | 多轮迭代「推理 + 检索 + 验证」 | 用于深度信息获取 |
| **DeepResearch** | 应用 | 写完整研究报告 | 在 DeepSearch 上叠加写作框架 |


## 1. 技术演进阶梯
这不仅仅是四个概念，而是从**工具**到**智能体**，再到**复杂应用**的三个进化阶段：

$\text{RAG} \xrightarrow{\text{加入 Agent} } \text{Agentic RAG} \xrightarrow{\text{特化原子能力} } \text{DeepSearch} \xrightarrow{\text{产品化/应用层} } \text{DeepResearch}$

## 2. 核心概念
### 1. Traditional RAG
+ **定义：** 静态的“检索-阅读”框架。
+ **流程：**`用户Query`→`一次检索`→`上下文注入`→`生成回答`。
+ **局限：** 线性流程，无法“回头”。面对多跳查询（Multi-hop）、预测性问题或需要宏观分析的问题时，容易因检索不到位而产生幻觉或回答浅显。
+ **适用：** 简单的知识库问答、事实性查询。

### 2. Agentic RAG (代理式 RAG)
+ **本质：RAG + 动态规划**。将大模型从“阅读者”升级为“决策者”。
+ **核心能力：** 能够自主感知信息不足，并触发新的行动。
+ **流程：**`推理` -  `检索` - `验证` - `优化`
+ **工作流（闭环）：**
    - **Planning (规划)**：将复杂问题拆解为子任务。
    - **Execution (执行)**：多轮检索、使用工具（代码解释器、API）。
    - **Reflection (反思/验证)**：评估检索结果是否足以回答问题，若不足则**动态优化搜索路径**
+ **解决痛点：** 解决了传统 RAG 无法处理的复杂逻辑推理和统计分析问题。

### 3. DeepSearch (核心ReAct引擎)
+ **定位：** Agentic RAG 中的**原子级核心组件**（Capability）。
+ **机制：** $\text{推理} \leftrightarrow \text{搜索} \quad (\text{迭代循环})$
    1. **推理：** 根据模糊需求推导出具体的搜索关键词。
    2. **搜索：** 获取初步信息。
    3. **再推理：** 基于新信息发现缺口，修正搜索方向（例如：发现新术语，深入挖掘）。
    4. **终止：** 直到信息密度满足推理需求。

### 4. DeepResearch (深度研究 - 应用形态)
+ **定位：** 基于 DeepSearch 构建的**端到端应用**（Application）。
+ **差异点：** 利用 DeepSearch 找信息，用**报告框架**来对信息打磨和**结构化输出**
+ **独有能力：**
    - **全局架构：** 自动生成大纲（Outline）和目录树。
    - **长文写作：** 消除章节间的冗余，确保逻辑连贯（Coherence）。
    - **可视化整合：** 自动生成图表、表格来辅助论证。
    - **一致性管理：** 跨章节的术语统一和风格对齐。

![](../img/c96741b8bb1857b1.png)

## 3. 关键差异辨析
### RAG vs. Agentic RAG
![](../img/8e64682fe54181fc.png)

相比传统 RAG，<mark>Agentic RAG 可以将我们的问题，通过大模型的推理能力，拆分成多个子问题，并在多轮查询中，不断的迭代与优化，直到得到满意结果</mark>。

### DeepSearch vs. DeepResearch
+ **混淆点：** 很多人误以为它们是同一件事。
+ **关系：DeepSearch 是 DeepResearch 的底层依赖。**
+ **任务目标不同：**
    - **DeepSearch** 的目标是 **"Finding the Answer"**（找到精准答案，无论过程多曲折）。
    - **DeepResearch** 的目标是 **"Producing the Report"**（产出高质量报告，包含叙事结构、排版和可视化）。

## 4. 补充：GraphRAG (基于知识图谱的 RAG)
+ **问题：** 传统 DeepSearch 擅长针对具体点的挖掘，但缺乏“全局观”（Global Understanding）。
+ **进化：** 引入知识图谱（Knowledge Graph），将文档块转化为实体和关系。这使得模型能回答“这海量文档中隐含的主题是什么？”这类宏观问题，补充了 Agentic RAG 在跨文档归纳上的短板。



# DeepResearch 实践
在第十三章的旅行助手项目中，我们体验了如何将 HelloAgents 应用于一个多智能体产品。本章我们继续向前，聚焦「知识密集型应用」：**构建一个能够自动化执行深度研究任务的智能体助手。**

相比旅行规划，深度研究的难点在于信息的不断发散、事实的快速更新以及用户对引用来源的高要求。为了交付可信的研究报告，我们需要让智能体具备三个核心能力：

**（1）问题剖析**：将用户的开放主题拆解为可检索的查询语句。

**（2）多轮信息采集**：结合不同搜索 API 持续挖掘资料，并去重整合。

**（3）反思与总结**：依据阶段结果识别知识空白，决定是否继续检索，并生成结构化总结。

## [项目概述与架构设计](https://datawhalechina.github.io/hello-agents/#/./chapter14/%E7%AC%AC%E5%8D%81%E5%9B%9B%E7%AB%A0%20%E8%87%AA%E5%8A%A8%E5%8C%96%E6%B7%B1%E5%BA%A6%E7%A0%94%E7%A9%B6%E6%99%BA%E8%83%BD%E4%BD%93?id=_141-%e9%a1%b9%e7%9b%ae%e6%a6%82%e8%bf%b0%e4%b8%8e%e6%9e%b6%e6%9e%84%e8%ae%be%e8%ae%a1)
### 14.1.1 为什么需要深度研究助手
在信息爆炸的时代，我们每天都需要快速了解新的技术、概念或事件。传统的研究方式有几个痛点。首先是**信息过载**。搜索引擎返回成千上万的结果，你需要逐个点开链接，阅读大量内容，才能找到有用的信息。其次是**缺少结构**。即使找到了相关信息，这些信息往往是碎片化的，缺少系统性的组织。最后是**重复劳动**。每次研究新主题时，都需要重复"搜索→阅读→总结→整理"的过程。

这就是深度研究助手需要解决的问题。它不仅仅是一个搜索工具，而是一个能够自主规划、执行和总结的研究助手。

**深度研究助手的核心价值：**

1. **节省时间**：将 1-2 小时的研究工作压缩到 5-10 分钟
2. **提高质量**：系统化的研究流程，避免遗漏重要信息
3. **可追溯**：记录所有搜索结果和来源，方便验证和引用
4. **可扩展**：可以轻松添加新的搜索引擎、数据源和分析工具

### [技术架构概览](https://datawhalechina.github.io/hello-agents/#/./chapter14/%E7%AC%AC%E5%8D%81%E5%9B%9B%E7%AB%A0%20%E8%87%AA%E5%8A%A8%E5%8C%96%E6%B7%B1%E5%BA%A6%E7%A0%94%E7%A9%B6%E6%99%BA%E8%83%BD%E4%BD%93?id=_1412-%e6%8a%80%e6%9c%af%e6%9e%b6%e6%9e%84%e6%a6%82%e8%a7%88)
此次系统仍然采用经典的**前后端分离架构**，如图 14.1 所示。

![图 14.1 深度研究助手技术架构](../img/0cd5e4f18e48ea97.png)

系统分为四层架构设计：

+ **前端层 (Vue3+TypeScript)**：全屏模态对话框 UI、Markdown 结果可视化
+ **后端层 (FastAPI)**：API 路由（`<font style="color:rgb(233, 105, 0);background-color:rgb(248, 248, 248);">/research/stream</font>`）
+ **智能体层 (HelloAgents)**：三个专门 Agent（TODO Planner、Task Summarizer、Report Writer）+ 两个核心工具（SearchTool、NoteTool）
+ **外部服务层**：搜索引擎+ LLM 提供商



让我们看看一个完整的研究请求是如何在系统中流转的，如图 14.2 所示：

![](../img/3d1e6b2a184e7e2b.png)

深度研究助手数据流转过程：

1. **用户输入**：用户在前端输入研究主题
2. **前端发送**：前端通过 SSE 连接到`<font style="color:rgb(233, 105, 0);background-color:rgb(248, 248, 248);">/research/stream</font>`
3. **后端接收**：FastAPI 接收请求，创建研究状态
4. **规划阶段**：调用研究规划 Agent，分解为 3 个子任务
5. **执行阶段**：逐个执行每个子任务
    - 使用 SearchTool 搜索
    - 调用任务总结 Agent 总结
    - 使用 NoteTool 记录结果
6. **报告阶段**：调用报告生成 Agent，整合所有总结
7. **流式返回**：通过 SSE 推送进度和结果到前端
8. **前端展示**：前端实时更新任务状态、进度条、日志、报告

项目的目录结构如下：

```plain
helloagents-deepresearch/
├── backend/                    # 后端代码
│   ├── src/
│   │   ├── agent.py           # 核心协调器
│   │   ├── main.py            # FastAPI入口
│   │   ├── models.py          # 数据模型
│   │   ├── prompts.py         # Prompt模板
│   │   ├── config.py          # 配置管理
│   │   └── services/          # 服务层
│   │       ├── planner.py     # 规划服务
│   │       ├── summarizer.py  # 总结服务
│   │       ├── reporter.py    # 报告服务
│   │       └── search.py      # 搜索服务
│   ├── .env                   # 环境变量
│   ├── pyproject.toml         # 依赖管理
│   └── workspace/             # 研究笔记
│
└── frontend/                   # 前端代码
    ├── src/
    │   ├── App.vue            # 主组件
    │   ├── components/        # UI组件
    │   │   └── ResearchModal.vue
    │   └── composables/       # 组合式函数
    │       └── useResearch.ts
    ├── package.json           # npm依赖
    └── vite.config.ts         # 构建配置
```

### [快速体验：5 分钟运行项目](https://datawhalechina.github.io/hello-agents/#/./chapter14/%E7%AC%AC%E5%8D%81%E5%9B%9B%E7%AB%A0%20%E8%87%AA%E5%8A%A8%E5%8C%96%E6%B7%B1%E5%BA%A6%E7%A0%94%E7%A9%B6%E6%99%BA%E8%83%BD%E4%BD%93?id=_1413-%e5%bf%ab%e9%80%9f%e4%bd%93%e9%aa%8c%ef%bc%9a5-%e5%88%86%e9%92%9f%e8%bf%90%e8%a1%8c%e9%a1%b9%e7%9b%ae)
在深入学习实现细节之前，让我们先把项目跑起来，看看最终的效果。这样你会对整个系统有一个直观的认识。

你可以通过以下命令检查版本：

```bash
python --version  # 应该显示 Python 3.10.x 或更高
node --version    # 应该显示 v16.x.x 或更高
npm --version     # 应该显示 8.x.x 或更高
```

（1）启动后端

```bash
# 1. 进入后端目录
cd helloagents-deepresearch/backend

# 2. 安装依赖
# 方式1：使用uv（推荐，更快的Python包管理器）
uv sync

# 方式2：使用pip
pip install -e .

# 3. 配置环境变量
cp .env.example .env

# 4. 编辑.env文件，填入你的API密钥
# 使用你喜欢的编辑器打开.env文件
# 至少需要配置：
# - LLM_PROVIDER（如 openai、deepseek、qwen）
# - LLM_API_KEY（你的LLM API密钥）
# - SEARCH_API（如 duckduckgo、tavily）

# 5. 启动后端
python src/main.py
```

如果一切正常，你会看到类似的输出：

```plain
INFO:     Started server process [12345]
INFO:     Waiting for application startup.
INFO:     Application startup complete.
INFO:     Uvicorn running on http://0.0.0.0:8000 (Press CTRL+C to quit)
```

（2）启动前端

打开一个新的终端窗口：

```bash
# 1. 进入前端目录
cd helloagents-deepresearch/frontend

# 2. 安装依赖
npm install

# 3. 启动前端
npm run dev
```

如果一切正常，你会看到类似的输出：

```plain
  VITE v5.0.0  ready in 500 ms

  ➜  Local:   http://localhost:5174/
  ➜  Network: use --host to expose
  ➜  press h + enter to show help
```

（3）开始研究

打开浏览器访问 `http://localhost:5174`，你会看到一个居中的输入卡片，如图 14.3 所示。输入研究主题，例如`Datawhale是一个什么样的组织？`，选择搜索引擎（如果配置了多个），点击"开始研究"按钮。

![](../img/177c4e9c7f882126.png)

图 14.3 深度研究助手搜索页面

如图 14.4 所示，系统会自动展开为全屏，左侧显示研究信息，右侧实时显示研究进度和结果。整个研究过程大约需要 1-3 分钟，取决于主题的复杂度和搜索引擎的响应速度。

![](../img/0c07f7241ed0b84b.png)

图 14.4 深度研究助手展开研究

研究完成后，你会看到：

+ **任务列表**：显示所有子任务及其状态
+ **进度日志**：显示研究过程中的所有操作
+ **最终报告**：结构化的 Markdown 报告，包含所有子任务的总结和来源引用

现在你已经成功运行了深度研究助手，对系统有了直观的认识。

## [TODO 驱动的研究范式](https://datawhalechina.github.io/hello-agents/#/./chapter14/%E7%AC%AC%E5%8D%81%E5%9B%9B%E7%AB%A0%20%E8%87%AA%E5%8A%A8%E5%8C%96%E6%B7%B1%E5%BA%A6%E7%A0%94%E7%A9%B6%E6%99%BA%E8%83%BD%E4%BD%93?id=_142-todo-%e9%a9%b1%e5%8a%a8%e7%9a%84%e7%a0%94%e7%a9%b6%e8%8c%83%e5%bc%8f)
### [什么是 TODO 驱动的研究](https://datawhalechina.github.io/hello-agents/#/./chapter14/%E7%AC%AC%E5%8D%81%E5%9B%9B%E7%AB%A0%20%E8%87%AA%E5%8A%A8%E5%8C%96%E6%B7%B1%E5%BA%A6%E7%A0%94%E7%A9%B6%E6%99%BA%E8%83%BD%E4%BD%93?id=_1421-%e4%bb%80%e4%b9%88%e6%98%af-todo-%e9%a9%b1%e5%8a%a8%e7%9a%84%e7%a0%94%e7%a9%b6)
传统的搜索引擎只能回答单个问题，而深度研究需要回答一系列相关的问题。TODO 驱动的研究范式将复杂的研究主题分解为多个子任务（TODO），逐个执行并整合结果。

这种范式的核心思想是：**将"研究"这个复杂任务转化为"规划→执行→整合"的流程**。

让我们通过一个例子来理解这个转变。假设你想研究"Datawhale 是一个什么样的组织？"，传统的搜索方式是：

```plain
用户输入：Datawhale是一个什么样的组织？
搜索引擎：返回10-20个链接
用户：逐个点开链接，阅读内容，记录笔记
结果：碎片化的信息，缺少系统性Copy to clipboardErrorCopied
```

这种方式的问题在于每个链接只涵盖主题的一个方面、缺少系统性结构，需要手动整理和总结。

**TODO 驱动方式：系统化研究**

```plain
用户输入：Datawhale是一个什么样的组织？

系统规划：
  ├─ TODO 1：Datawhale的基本信息（组织定位）
  ├─ TODO 2：Datawhale的主要项目（核心内容）
  ├─ TODO 3：Datawhale的社区文化（价值观）
  └─ TODO 4：Datawhale的影响力（社会贡献）

系统执行：
  对每个TODO：
    1. 搜索相关资料
    2. 总结关键信息
    3. 记录来源引用

系统整合：
  生成结构化报告：
    ├─ 第一部分：组织定位（来自TODO 1）
    ├─ 第二部分：核心内容（来自TODO 2）
    ├─ 第三部分：价值观（来自TODO 3）
    ├─ 第四部分：社会贡献（来自TODO 4）
    └─ 参考文献：所有来源引用Copy to clipboardErrorCopied
```

这种方式的优势在于将复杂主题分解为清晰的子问题，每个子任务的搜索结果和总结都被记录下来，方便追溯。同时，系统化的研究流程避免了遗漏重要信息，可以轻松添加新的子任务或调整执行顺序。

一个完整的 TODO 驱动研究系统包含三个核心要素：

**（1）智能规划器（TODO Planner）**：负责将研究主题分解为子任务。一个好的规划器需要理解主题的关键方面和研究目标，将主题分解为 3-5 个子任务（太少覆盖不全，太多会冗余），并为每个子任务设计合适的搜索查询。

**（2）任务执行器（Task Executor）**：负责执行每个子任务。执行器需要使用搜索引擎获取相关资料，提取关键信息并去除冗余内容，同时保存所有来源引用以方便验证。

**（3）报告生成器（Report Writer）**：负责整合所有子任务的结果。生成器需要按照逻辑顺序组织内容，合并重复的信息，并为每个观点添加来源引用。

在我们的案例里，TODO 驱动的研究流程如图 14.5 所示：

![图 14.5 TODO 驱动的研究流程](../img/989ad4c8f195afa4.png)

整个流程是线性的，但每个阶段都有明确的输入和输出。这种设计使得系统易于理解和调试。

### [三阶段研究流程](https://datawhalechina.github.io/hello-agents/#/./chapter14/%E7%AC%AC%E5%8D%81%E5%9B%9B%E7%AB%A0%20%E8%87%AA%E5%8A%A8%E5%8C%96%E6%B7%B1%E5%BA%A6%E7%A0%94%E7%A9%B6%E6%99%BA%E8%83%BD%E4%BD%93?id=_1422-%e4%b8%89%e9%98%b6%e6%ae%b5%e7%a0%94%e7%a9%b6%e6%b5%81%e7%a8%8b)
TODO 驱动的研究流程分为三个阶段:规划（Planning）、执行（Execution）、报告（Reporting）。每个阶段都有专门的 Agent 负责。

**（1）阶段 1：规划**

规划阶段的目标是将研究主题分解为 3-5 个子任务。系统接收研究主题和当前日期作为输入，输出 JSON 格式的子任务列表。每个子任务包含三个字段：<u>title（任务标题）、intent（研究意图）和 query（搜索查询）</u>。

研究规划 Agent 会根据主题特点采用不同的分解策略，通常从基础概念入手，然后了解技术现状、实际应用和发展趋势，必要时还会进行对比分析。一个好的规划应该覆盖全面、逻辑清晰、查询精准、条目数量适中。  
**（2）阶段 2：执行**

执行阶段逐个执行每个子任务，搜索并总结相关资料。系统接收子任务列表和搜索引擎配置作为输入，输出每个子任务的总结（Markdown 格式）和来源引用列表。执行流程如下：

对于每个子任务，执行器会：

1. **搜索资料**：使用配置的搜索引擎执行搜索
2. **获取搜索结果**：提取标题、URL、摘要
3. **调用总结 Agent**：从每个搜索结果中提取核心观点，合并相似信息，保留重要的数字、日期、名称等关键数据，并为每个观点添加来源引用。
4. **记录总结和来源**：保存到 NoteTool

**（3）阶段 3：报告**

报告阶段的目标是整合所有子任务的总结，生成最终报告。系统接收所有子任务的总结和研究主题作为输入，输出 Markdown 格式的最终报告。报告包含标题、概述、各个子任务的详细分析、总结和参考文献五个部分。

```python
# Title

## 概述

## 子任务1

## 子任务2

## 总结

## 参考文献
```

报告生成 Agent 会按照子任务的逻辑顺序组织内容，在开头添加简要概述，合并重复的信息，统一 Markdown 格式，并将所有来源引用整理到参考文献部分。



## [智能体系统设计](https://datawhalechina.github.io/hello-agents/#/./chapter14/%E7%AC%AC%E5%8D%81%E5%9B%9B%E7%AB%A0%20%E8%87%AA%E5%8A%A8%E5%8C%96%E6%B7%B1%E5%BA%A6%E7%A0%94%E7%A9%B6%E6%99%BA%E8%83%BD%E4%BD%93?id=_143-%e6%99%ba%e8%83%bd%e4%bd%93%e7%b3%bb%e7%bb%9f%e8%ae%be%e8%ae%a1)
### [Agent 职责划分](https://datawhalechina.github.io/hello-agents/#/./chapter14/%E7%AC%AC%E5%8D%81%E5%9B%9B%E7%AB%A0%20%E8%87%AA%E5%8A%A8%E5%8C%96%E6%B7%B1%E5%BA%A6%E7%A0%94%E7%A9%B6%E6%99%BA%E8%83%BD%E4%BD%93?id=_1431-agent-%e8%81%8c%e8%b4%a3%e5%88%92%e5%88%86)
在深度研究助手中，我们设计了三个专门的 Agent，每个 Agent 负责一个特定的任务。这使得每个 Agent 都很简单，易于理解和维护。如下表所示，三个 Agent 分别负责规划、总结和报告生成。

![](../img/1f82ea5270fd4661.png)

让我们详细介绍每个 Agent 的设计。



**Agent 1：研究规划专家（TODO Planner）**

**职责**：将研究主题分解为 3-5 个子任务

**设计理念**：研究规划专家的核心任务是理解用户的研究主题，分析主题的关键方面，然后生成一系列子任务。这个过程类似于人类研究者在开始研究前的"头脑风暴"阶段。

**Prompt 设计**：

```python
todo_planner_instructions = """
你是一个研究规划专家。你的任务是将用户的研究主题分解为3-5个子任务。

当前日期：{current_date}

研究主题：{research_topic}

请分析这个研究主题，将其分解为3-5个子任务。每个子任务应该：
1. 涵盖主题的一个重要方面
2. 有明确的研究目标
3. 可以通过搜索引擎找到相关资料

请以JSON格式返回子任务列表，每个子任务包含：
- title：任务标题（简洁明了）
- intent：任务意图（为什么要研究这个）
- query：搜索查询（用于搜索引擎的查询字符串，可以使用英文以获得更好的搜索结果）

示例输出：
[
  {{
    "title": "什么是多模态模型",
    "intent": "了解多模态模型的基础概念，为后续研究打下基础",
    "query": "multimodal model definition concept 2024"
  }},
  ...
]

请确保：
1. 子任务数量在3-5个之间
2. 子任务之间有逻辑关系（如从基础到应用，从现状到趋势）
3. 搜索查询能够准确找到相关资料
4. 只返回JSON，不要包含其他文本
"""

```

**关键设计点**：提示词包含当前日期以获取最新信息，明确要求 JSON 格式输出便于解析，通过示例帮助 Agent 理解期望输出，并强调子任务数量、逻辑关系等约束。



**Agent 2：任务总结专家（Task Summarizer）**

**职责**：总结搜索结果，提取关键信息

**设计理念**：任务总结专家的核心任务是阅读搜索结果，提取关键信息，并以结构化的方式呈现。这个过程类似于人类研究者在阅读文献后做笔记的过程。

**Prompt 设计**：

```python
task_summarizer_instructions = """
你是一个任务总结专家。你的任务是总结搜索结果，提取关键信息。

任务标题：{task_title}
任务意图：{task_intent}
搜索查询：{task_query}

搜索结果：
{search_results}

请仔细阅读以上搜索结果，提取关键信息，并以Markdown格式返回总结。

总结应该包含：
1. **核心观点**：搜索结果中的核心观点和结论
2. **关键数据**：重要的数字、日期、名称等
3. **来源引用**：为每个观点添加来源引用（使用[1]、[2]等标记）

请确保：
1. 总结简洁明了，避免冗余
2. 保留重要的细节和数据
3. 为每个观点添加来源引用
4. 使用Markdown格式（标题、列表、加粗等）

示例输出：
## 核心观点

多模态模型是一种能够处理多种类型数据的AI模型[1]。与传统的单模态模型不同，多模态模型可以同时理解文本、图像、音频等[2]。

**关键特点：**
- 跨模态理解[1]
- 统一表示[3]
- 端到端训练[2]

## 来源

[1] https://example.com/source1
[2] https://example.com/source2
[3] https://example.com/source3
"""

```

**关键设计点**：提示词包含任务标题、意图、查询等上下文帮助 Agent 理解任务，明确要求输出包含核心观点、关键数据、来源引用，强调为每个观点添加来源引用，并通过示例帮助 Agent 理解期望的输出格式。



**Agent 3：报告撰写专家（Report Writer）**

**职责**：整合所有子任务的总结，生成最终报告

**设计理念**：报告撰写专家的核心任务是将所有子任务的总结整合成一份结构化的报告。这个过程类似于人类研究者在完成所有调研后撰写研究报告的过程。

**Prompt 设计**：

```python
report_writer_instructions = """
你是一个报告撰写专家。你的任务是整合所有子任务的总结，生成一份结构化的研究报告。

研究主题：{research_topic}

子任务总结：
{task_summaries}

请整合以上所有子任务的总结，生成一份结构化的研究报告。

报告应该包含：
1. **标题**：研究主题
2. **概述**：简要介绍研究主题和报告结构（2-3段）
3. **各个子任务的详细分析**：按照逻辑顺序组织（使用二级标题）
4. **总结**：总结研究的主要发现（1-2段）
5. **参考文献**：所有来源引用（按照子任务分组）

请确保：
1. 报告结构清晰，逻辑连贯
2. 消除重复的信息
3. 保留所有来源引用
4. 使用Markdown格式

示例输出：
# 多模态大模型的最新进展

## 概述

本报告系统地研究了多模态大模型的最新进展...

## 1. 什么是多模态模型

（此处插入子任务1的总结）

## 2. 最新的多模态模型有哪些

（此处插入子任务2的总结）

...

## 总结

通过本次研究，我们了解了...

## 参考文献

### 任务1：什么是多模态模型
[1] https://example.com/source1
...
"""

```

**关键设计点**：提示词明确要求报告包含标题、概述、详细分析、总结、参考文献等结构，强调按逻辑顺序组织内容，要求合并重复信息消除冗余，并保留所有来源引用。

### ToolAwareSimpleAgent 的设计
### [Agent 协作模式](https://datawhalechina.github.io/hello-agents/#/./chapter14/%E7%AC%AC%E5%8D%81%E5%9B%9B%E7%AB%A0%20%E8%87%AA%E5%8A%A8%E5%8C%96%E6%B7%B1%E5%BA%A6%E7%A0%94%E7%A9%B6%E6%99%BA%E8%83%BD%E4%BD%93?id=_1433-agent-%e5%8d%8f%e4%bd%9c%e6%a8%a1%e5%bc%8f)
三个 Agent 之间是**顺序协作**的关系，如图 14.6 所示。

![图 14.6 Agent 协作流程](../img/8d0e0dec4133f473.png)

顺序协作模式的特点是：

1. **线性流程**：Agent 按照固定的顺序执行
2. **明确的输入输出**：每个 Agent 的输入来自上一个 Agent 的输出
3. **无并发**：同一时间只有一个 Agent 在工作

`<font style="color:rgb(233, 105, 0);background-color:rgb(248, 248, 248);">DeepResearchAgent</font>`是整个系统的核心协调器，负责调度三个 Agent：

```python
class DeepResearchAgent:
    def run(self, research_topic: str) -> str:
        # 1. 规划阶段
        self._emit_event({"type": "status", "message": "正在规划研究任务..."})
        todo_list = self.planner.plan_todo_list(research_topic)
        self._emit_event({"type": "tasks", "tasks": todo_list})
        
        # 2. 执行阶段
        task_summaries = []
        for task in todo_list:
            self._emit_event({
                "type": "status",
                "message": f"正在研究：{task.title}"
            })
            
            # 搜索
            search_results = self.search_service.search(task.query)
            
            # 总结
            summary = self.summarizer.summarize_task(task, search_results)
            task_summaries.append((task, summary))
            
            self._emit_event({
                "type": "task_completed",
                "task_id": task.id
            })
        
        # 3. 报告阶段
        self._emit_event({"type": "status", "message": "正在生成报告..."})
        report = self.reporter.generate_report(research_topic, task_summaries)
        self._emit_event({"type": "report", "content": report})
        
        return report

```



## [工具系统集成](https://datawhalechina.github.io/hello-agents/#/./chapter14/%E7%AC%AC%E5%8D%81%E5%9B%9B%E7%AB%A0%20%E8%87%AA%E5%8A%A8%E5%8C%96%E6%B7%B1%E5%BA%A6%E7%A0%94%E7%A9%B6%E6%99%BA%E8%83%BD%E4%BD%93?id=_144-%e5%b7%a5%e5%85%b7%e7%b3%bb%e7%bb%9f%e9%9b%86%e6%88%90)
### [SearchTool 扩展](https://datawhalechina.github.io/hello-agents/#/./chapter14/%E7%AC%AC%E5%8D%81%E5%9B%9B%E7%AB%A0%20%E8%87%AA%E5%8A%A8%E5%8C%96%E6%B7%B1%E5%BA%A6%E7%A0%94%E7%A9%B6%E6%99%BA%E8%83%BD%E4%BD%93?id=_1441-searchtool-%e6%89%a9%e5%b1%95)
在第七章中，我们实现了`<font style="color:rgb(233, 105, 0);background-color:rgb(248, 248, 248);">SearchTool</font>`的基础版本，集成了 Tavily 和 SerpApi 两个搜索引擎，展示了多源搜索的设计思想。在本章的深度研究助手中，我们进一步扩展了`<font style="color:rgb(233, 105, 0);background-color:rgb(248, 248, 248);">SearchTool</font>`的能力，新增了 DuckDuckGo、Perplexity、SearXNG 等搜索引擎，并实现了 Advanced 模式（组合多个搜索引擎）。搜索是深度研究助手最核心的功能，这些扩展使得系统能够适应不同的使用场景和需求。

如表 14.2 所示，这次增加的搜索引擎有不同的特点和适用场景。

![](../img/0d5056631087a3cd.png)

我们不再单独讨论如何扩展，可以参考源码以及第七章的拓展案例实现。`<font style="color:rgb(233, 105, 0);background-color:rgb(248, 248, 248);">SearchTool</font>`提供了统一的搜索接口，无论使用哪个搜索引擎，调用方式都是一样的。



### [NoteTool 使用](https://datawhalechina.github.io/hello-agents/#/./chapter14/%E7%AC%AC%E5%8D%81%E5%9B%9B%E7%AB%A0%20%E8%87%AA%E5%8A%A8%E5%8C%96%E6%B7%B1%E5%BA%A6%E7%A0%94%E7%A9%B6%E6%99%BA%E8%83%BD%E4%BD%93?id=_1442-notetool-%e4%bd%bf%e7%94%a8)
在深度研究助手中，我们使用`<font style="color:rgb(233, 105, 0);background-color:rgb(248, 248, 248);">NoteTool</font>`来持久化研究进度。`<font style="color:rgb(233, 105, 0);background-color:rgb(248, 248, 248);">NoteTool</font>`是第九章集成的内置工具，用于创建、读取、更新和删除笔记。

在研究过程中，我们需要记录每个子任务的搜索结果、总结以及最终的研究报告。这些信息需要持久化到磁盘，以便在研究过程中断时能够从上次的进度继续，同时也方便查看研究过程中的所有操作，分析研究的质量和效率。

`<font style="color:rgb(233, 105, 0);background-color:rgb(248, 248, 248);">NoteTool</font>`将笔记存储在指定的工作空间目录中，每个笔记是一个 Markdown 文件。笔记的文件名是任务 ID，内容包含任务标题、任务意图、搜索查询、搜索结果和总结。

最后生成的文件风格会是下面的树状图风格：

```python
workspace/
├── notes/
│   ├── 1.md  # 任务1的笔记
│   ├── 2.md  # 任务2的笔记
│   ├── 3.md  # 任务3的笔记
│   └── ...
└── reports/
    └── final_report.md  # 最终报告
```



### [ToolRegistry 工具管理](https://datawhalechina.github.io/hello-agents/#/./chapter14/%E7%AC%AC%E5%8D%81%E5%9B%9B%E7%AB%A0%20%E8%87%AA%E5%8A%A8%E5%8C%96%E6%B7%B1%E5%BA%A6%E7%A0%94%E7%A9%B6%E6%99%BA%E8%83%BD%E4%BD%93?id=_1443-toolregistry-%e5%b7%a5%e5%85%b7%e7%ae%a1%e7%90%86)
`<font style="color:rgb(233, 105, 0);background-color:rgb(248, 248, 248);">ToolRegistry</font>`是 HelloAgents 框架的工具注册表，同样也是在我们的第七章所支持，用于管理所有工具的注册和调用。在深度研究助手中，我们使用`<font style="color:rgb(233, 105, 0);background-color:rgb(248, 248, 248);">ToolRegistry</font>`来管理`<font style="color:rgb(233, 105, 0);background-color:rgb(248, 248, 248);">SearchTool</font>`和`<font style="color:rgb(233, 105, 0);background-color:rgb(248, 248, 248);">NoteTool</font>`。

**工具调用流程：**

1. Agent 生成指令**：Agent 生成工具调用指令，如**`**<font style="color:rgb(233, 105, 0);background-color:rgb(248, 248, 248);">[TOOL_CALL:search_tool:{"input": "Datawhale组织", "backend": "tavily"}]</font>**`
2. 解析指令**：**`**<font style="color:rgb(233, 105, 0);background-color:rgb(248, 248, 248);">ToolRegistry</font>**`**解析指令，提取工具名称和参数**
3. 查找工具**：**`**<font style="color:rgb(233, 105, 0);background-color:rgb(248, 248, 248);">ToolRegistry</font>**`**根据工具名称查找对应的工具**
4. 调用工具**：调用工具的**`**<font style="color:rgb(233, 105, 0);background-color:rgb(248, 248, 248);">run</font>**`**方法，传入参数**
5. 返回结果**：工具返回执行结果**
6. 格式化结果**：将结果格式化为字符串，返回给 Agent**



## [**服务层实现**](https://datawhalechina.github.io/hello-agents/#/./chapter14/%E7%AC%AC%E5%8D%81%E5%9B%9B%E7%AB%A0%20%E8%87%AA%E5%8A%A8%E5%8C%96%E6%B7%B1%E5%BA%A6%E7%A0%94%E7%A9%B6%E6%99%BA%E8%83%BD%E4%BD%93?id=_145-%e6%9c%8d%e5%8a%a1%e5%b1%82%e5%ae%9e%e7%8e%b0)（子代理）
**本节将详细介绍核心服务的实现，包括 PlanningService、SummarizationService、ReportingService 和 SearchService。这些服务是连接 Agent 和工具的桥梁，负责具体的业务逻辑。**

### [**任务规划服务**](https://datawhalechina.github.io/hello-agents/#/./chapter14/%E7%AC%AC%E5%8D%81%E5%9B%9B%E7%AB%A0%20%E8%87%AA%E5%8A%A8%E5%8C%96%E6%B7%B1%E5%BA%A6%E7%A0%94%E7%A9%B6%E6%99%BA%E8%83%BD%E4%BD%93?id=_1451-%e4%bb%bb%e5%8a%a1%e8%a7%84%e5%88%92%e6%9c%8d%e5%8a%a1)
`**<font style="color:rgb(233, 105, 0);background-color:rgb(248, 248, 248);">PlanningService</font>**`**负责调用研究规划 Agent，将研究主题分解为子任务。这是整个研究流程的第一步，也是最关键的一步。**

（1）方案实现

**它的核心职责是：**

1. 构建规划 Prompt**：根据研究主题和当前日期构建 Prompt**
2. 调用规划 Agent**：调用 TODO Planner Agent 生成子任务列表**
3. 解析 JSON 响应**：从 Agent 的响应中提取 JSON 格式的子任务列表**
4. 验证子任务格式**：确保每个子任务包含必需的字段（title、intent、query）

**（2）JSON 解析与验证**

Agent 返回的 JSON 可能包含额外的文本或格式错误，我们需要 robust 的解析逻辑：

**常见问题**：

1. **包含额外文本**：Agent 可能在 JSON 前后添加说明文字
2. **格式错误**：JSON 可能缺少引号、逗号等
3. **字段缺失**：某些子任务可能缺少必需字段

**解决方案**：

1. **使用正则表达式**：提取 JSON 部分
2. **多种解析策略**：先尝试提取 JSON 数组，再尝试直接解析
3. **字段验证**：确保每个子任务包含必需字段

**（3）规划质量评估**

一个好的规划应该满足以下标准：

1. **覆盖全面**：涵盖主题的所有重要方面
2. **逻辑清晰**：子任务之间有明确的逻辑关系
3. **查询精准**：搜索查询能够准确找到相关资料
4. **数量适中**：3-5 个子任务



### [总结服务](https://datawhalechina.github.io/hello-agents/#/./chapter14/%E7%AC%AC%E5%8D%81%E5%9B%9B%E7%AB%A0%20%E8%87%AA%E5%8A%A8%E5%8C%96%E6%B7%B1%E5%BA%A6%E7%A0%94%E7%A9%B6%E6%99%BA%E8%83%BD%E4%BD%93?id=_1452-%e6%80%bb%e7%bb%93%e6%9c%8d%e5%8a%a1)
`<font style="color:rgb(233, 105, 0);background-color:rgb(248, 248, 248);">SummarizationService</font>`负责调用任务总结 Agent，总结搜索结果。这是研究流程的核心环节，决定了研究的质量。

它的职责是：

1. **格式化搜索结果**：将搜索结果格式化为易读的文本
2. **构建总结 Prompt**：根据任务信息和搜索结果构建 Prompt
3. **调用总结 Agent**：调用 Task Summarizer Agent 生成总结
4. **提取来源引用**：从总结中提取来源引用



### [报告生成服务](https://datawhalechina.github.io/hello-agents/#/./chapter14/%E7%AC%AC%E5%8D%81%E5%9B%9B%E7%AB%A0%20%E8%87%AA%E5%8A%A8%E5%8C%96%E6%B7%B1%E5%BA%A6%E7%A0%94%E7%A9%B6%E6%99%BA%E8%83%BD%E4%BD%93?id=_1453-%e6%8a%a5%e5%91%8a%e7%94%9f%e6%88%90%e6%9c%8d%e5%8a%a1)
`<font style="color:rgb(233, 105, 0);background-color:rgb(248, 248, 248);">ReportingService</font>`负责调用报告生成 Agent，整合所有子任务的总结。这是研究流程的最后一步，生成最终的研究报告。

它的职责是：

1. **格式化子任务总结**：将所有子任务的总结格式化为统一的格式
2. **构建报告 Prompt**：根据研究主题和子任务总结构建 Prompt
3. **调用报告 Agent**：调用 Report Writer Agent 生成最终报告
4. **整理引用**：将所有来源引用整理到参考文献部分



### [搜索调度服务](https://datawhalechina.github.io/hello-agents/#/./chapter14/%E7%AC%AC%E5%8D%81%E5%9B%9B%E7%AB%A0%20%E8%87%AA%E5%8A%A8%E5%8C%96%E6%B7%B1%E5%BA%A6%E7%A0%94%E7%A9%B6%E6%99%BA%E8%83%BD%E4%BD%93?id=_1454-%e6%90%9c%e7%b4%a2%e8%b0%83%e5%ba%a6%e6%9c%8d%e5%8a%a1)
`<font style="color:rgb(233, 105, 0);background-color:rgb(248, 248, 248);">SearchService</font>`负责调度搜索引擎，执行搜索并返回结果。这是连接 Agent 和 SearchTool 的桥梁。在这里我们没有采用往常一样的使得 simpleAgent 直接调用工具的形式，而是将 SearchTool 的执行结果通过中间层来返回给 Agent，这样会使得 Agent 更加专注处理得到的信息。

它的职责是：

1. **调度搜索引擎**：根据配置选择搜索引擎
2. **执行搜索**：调用 SearchTool 执行搜索
3. **处理结果**：去重、限制 Token、格式化
4. **错误处理**：处理搜索失败的情况

```python
self.search_tool = SearchTool(backend="hybrid")
# 调用SearchTool
raw_response = self.search_tool.run(...)
# 提取结果
# 处理结果
```



搜索引擎调度流程如下：

![](../img/11c9f568c6e9592c.png)

调度逻辑**：**

1. 读取配置**：从**`**<font style="color:rgb(233, 105, 0);background-color:rgb(248, 248, 248);">.env</font>**`**文件读取**`**<font style="color:rgb(233, 105, 0);background-color:rgb(248, 248, 248);">SEARCH_API</font>**`**配置**
2. 选择引擎**：根据配置选择搜索引擎（tavily、duckduckgo、perplexity 等）**
3. 执行搜索**：调用 SearchTool 执行搜索**
4. 处理结果**：去重、限制 Token、格式化**
5. 返回结果**：返回处理后的搜索结果**



**通过四个核心服务（PlanningService、SummarizationService、ReportingService、SearchService），我们构建了一个完整的研究流程。这些服务各司其职，通过清晰的接口协作，实现了从研究主题到最终报告的自动化流程。**

****

## [项目小结](https://datawhalechina.github.io/hello-agents/#/./chapter14/%E7%AC%AC%E5%8D%81%E5%9B%9B%E7%AB%A0%20%E8%87%AA%E5%8A%A8%E5%8C%96%E6%B7%B1%E5%BA%A6%E7%A0%94%E7%A9%B6%E6%99%BA%E8%83%BD%E4%BD%93?id=_147-%e6%9c%ac%e7%ab%a0%e5%b0%8f%e7%bb%93)
在本章中，我们从零开始构建了一个完整的自动化深度研究智能体系统。让我们回顾一下核心要点：

**（1）TODO 驱动的研究范式**

我们提出了一种新的研究范式——TODO 驱动的研究。这种范式将复杂的研究主题分解为可执行的子任务，通过三个阶段完成研究：

+ **规划阶段**：将研究主题分解为 3-5 个子任务，每个子任务包含标题、意图和搜索查询
+ **执行阶段**：对每个子任务执行搜索和总结，生成结构化的知识
+ **报告阶段**：整合所有子任务的总结，生成最终的研究报告

这种范式的优势在于：

1. **可控性强**：每个子任务都有明确的目标和范围
2. **质量可靠**：通过专门的 Agent 保证每个环节的质量
3. **易于调试**：可以单独调试每个子任务
4. **可扩展性好**：可以轻松添加新的子任务或修改现有子任务

**（2）三 Agent 协作系统**

我们设计了三个专门的 Agent，各司其职：

+ **TODO Planner（研究规划专家）**：负责将研究主题分解为子任务
+ **Task Summarizer（任务总结专家）**：负责总结每个子任务的搜索结果
+ **Report Writer（报告撰写专家）**：负责整合所有子任务的总结，生成最终报告

这种设计的优势在于：

1. **职责清晰**：每个 Agent 专注于一个特定的任务
2. **Prompt 优化**：可以为每个 Agent 定制专门的 Prompt
3. **易于维护**：修改一个 Agent 不会影响其他 Agent
4. **质量保证**：每个 Agent 都是该领域的"专家"

**（3）ToolAwareSimpleAgent 的设计**

我们扩展了 HelloAgents 框架的`<font style="color:rgb(233, 105, 0);background-color:rgb(248, 248, 248);">SimpleAgent</font>`，实现了`<font style="color:rgb(233, 105, 0);background-color:rgb(248, 248, 248);">ToolAwareSimpleAgent</font>`。这个 Agent 具有工具调用监听能力，可以：

+ **监听工具调用**：通过回调函数监听每次工具调用
+ **实时反馈**：将工具调用信息实时推送给前端
+ **调试支持**：记录所有工具调用，便于调试

这个 Agent 已经集成到 HelloAgents 框架中，可以在其他项目中复用。

**（4）工具系统集成**

我们充分利用了 HelloAgents 框架的工具系统：

+ **SearchTool**：扩展支持更多种搜索引擎（Tavily、DuckDuckGo、Perplexity 等）
+ **NoteTool**：持久化研究进度，支持恢复和审计
+ **ToolRegistry**：统一管理所有工具，支持自定义扩展

通过配置化的设计，用户可以轻松切换搜索引擎，无需修改代码。

**（5）核心服务实现**

我们实现了四个核心服务，连接 Agent 和工具：

+ **PlanningService**：调用规划 Agent，解析 JSON，验证格式
+ **SummarizationService**：调用总结 Agent，处理搜索结果，提取来源
+ **ReportingService**：调用报告 Agent，整合总结，生成报告
+ **SearchService**：调度搜索引擎，处理结果，错误降级，结果缓存

这些服务各司其职，通过清晰的接口协作，实现了从研究主题到最终报告的自动化流程。

****

# ps: 开源Deep Research盘点
+ Huggingface. 2025. [smolAgent-open_deep_research](https://github.com/huggingface/smolagents/tree/main/examples/open_deep_research). Huggingface开源的DeepResearch实现
+ OpenManus 2025 [OpenManus](https://manus.so/p/open-manus-home?utm_source=chatgpt.com). Manus 的开源复刻版，无需邀请即可运行
+ Dify. 2025 
+ Google. 2025-06. [Gemini Fullstack LangGraph Quickstart](https://github.com/google-gemini/gemini-fullstack-langgraph-quickstart). 最基本的 agentic search pattern可以动态搜索、反思、最终生成带引用的答案。
+ LangChain. 2025-07. [Open Deep Research](https://blog.langchain.com/open-deep-research/). 结构和很清晰基础, 在搜索阶段分 topic 给 sub-agent 干活, 最后用一个 LLM 写报告. 比 Gemini Quickstart 多了最开始的澄清和计划步骤, 类似 Gemini 和 ChatGPT 中实际的 deep research. 也是基于 LangGraph 写的, 代码见 [这里](https://github.com/langchain-ai/open_deep_research).
+ Jina. 2025-02. [DeepSearch/DeepResearch 实施实用指南](https://jina.ai/zh-CN/news/a-practical-guide-to-implementing-deepsearch-deepresearch/). 基于检索 + 多步推理 (search → read → reason) 循环. 用 Jina Reader 做网页读取，用 LLM (如 Gemini, OpenAI) 做推理。node 版本代码见 [GitHub](https://github.com/jina-ai/node-DeepResearch?utm_source=chatgpt.com)，python 版本代码见
+ Zilliz. 2025. [DeepSearcher](https://github.com/zilliztech/deep-searcher). 经典 RAG 流程，生成多个sub-query，用多个query去搜；<mark>动态循环迭代机制</mark>**：**每次检索完数据后，系统都会启动一个反馈（reflection）流程，用于核验结果相关性，只有合适才会出来，否则继续搜索。



> [<mark>https://arxiv.org/abs/2506.18096</mark>](https://t.co/P4nDusg6dw)
>

![](../img/e53881a09c323a22.png)

### smolagents/open_deep_research
HuggingFace 在 `smolagents` 库的示例中给了一个基础的 DeepResearch 实现 [**open-Deep-Research agent**](https://github.com/huggingface/smolagents/tree/main/examples/open_deep_research)**<mark> </mark>**。

+ Github (🌟24k stars): [https://github.com/huggingface/smolagents/tree/main/examples/open_deep_research](https://link.zhihu.com/?target=https%3A//github.com/huggingface/smolagents/tree/main/examples/open_deep_research)
+ [https://huggingface.co/blog/open-deep-research](https://link.zhihu.com/?target=https%3A//huggingface.co/blog/open-deep-research)
+ [https://openai.com/index/introducing-deep-research/](https://link.zhihu.com/?target=https%3A//openai.com/index/introducing-deep-research/)

这个实现主要是基于经典的 [ReAct](https://www.promptingguide.ai/techniques/react) 提示框架，即 Reason + Act——给 Agent 设定好特定的工具集后，让 Agent 自行根据问题触发多工具执行。示例这里封装了两个 Agent：

+ `text_webbrowser_agent`：用于触发浏览器工具 function call 的 ToolCallingAgent(MultiStepAgent) ，封装了谷歌查询、浏览器访问特定地址、页面向下、页面向上、浏览器查询、archive 查询等浏览器相关的工具，还有解析文件中文本信息的工具
+ `manager_agent`： CodeAgent(MultiStepAgent) 实例，封装了 CodeAct 的主要执行框架，这块是 `smolagents` 之前就实现好的，传参这部分主要是传了`text_webbrowser_agent` 智能体。相当于是这个 agent 将另一个 agent 作为工具来驱动它的执行



### [gemini-fullstack-langgraph-quickstart](https://github.com/google-gemini/gemini-fullstack-langgraph-quickstart)
Get started with building Fullstack Agents using Gemini 2.5 and LangGraph

+ Github (🌟17k stars): [https://github.com/google-gemini/gemini-fullstack-langgraph-quickstart](https://t.co/iFIMgBxfeg)
+ huggingface 解读：[https://huggingface.co/blog/lynn-mikami/google-opensource-deepresearch](https://huggingface.co/blog/lynn-mikami/google-opensource-deepresearch)
+ 博客解读：[Gemini开源项目DeepResearch：基于LangGraph的智能研究Agent技术原理与实现](https://mp.weixin.qq.com/s/F_3h7ltPvxYxXJIXIEqf3w)

**谷歌基于Gemini 2.5开源的Deep Research**，可以动态进行<u>网络搜索、反思搜索结果</u>，最终生成包含引用来源的答案。workflow：

1. 初始查询生成：基于用户输入，使用Gemini模型智能生成一组初始搜索查询
2. 网络研究执行：通过Google搜索API获取相关信息
3. 反思性推理：这是最关键的步骤，AI会反思搜索结果，识别知识缺口
4. 迭代优化：根据反思结果，动态调整搜索策略，直到获得充分信息
5. 答案综合：最终将收集到的信息合成为连贯的答案，并提供引用链接



### LangChainAI/OpenDeepResearch ⬅️
Langchain free course [here](https://academy.langchain.com/courses/deep-research-with-langgraph) (and course repo [here](https://github.com/langchain-ai/deep_research_from_scratch)) on building open deep research. 架构简单，外部依赖非常少，一个大模型一个搜索API就完了，是个非常好的学习项目。

+ Github (🌟): [https://github.com/langchain-ai/deep_research_from_scratch](https://github.com/langchain-ai/deep_research_from_scratch)
+ [Agent实战教程：如何从头开始使用LangGraph构建自己的DeepResearch(上)](https://mp.weixin.qq.com/s/H-E-lgF6d-CVMFTwFrcG1Q)
+ [Agent实战教程：如何从头开始使用LangGraph构建自己的DeepResearch(下)](https://mp.weixin.qq.com/s/eJ4ud8BEeLj4xFBMtmIR_Q)
+ Try it out on [Open Agent Platform](https://oap.langchain.com/?ref=blog.langchain.com)



**架构概览：三阶段流程**

Open Deep Research 基于 LangGraph 构建，采用如下三步代理流程执行研究任务：

![](../img/9d97c2f56c0badb7.png)

1. **Scope（界定范围）**
    - 包括用户澄清（User Clarification）和研究简报生成（Brief Generation）。
    - 系统通过对话获取必要背景或示例，并总结成集中且聚焦的研究简报，作为后续整个流程的“北极星”
    - ![Phase 1: Scope](../img/da02b113a8ec1bc9.png)
2. **Research（展开研究）**
    - 在简报的指导下，Supervisor Agent识别 Brief 中可以并行处理的子主题，并委派各子代理去进行特定子课题的搜集与研究。
    - 子代理通过工具调度（如搜索 API、MCP 等）朝着研究目标推进
    - ![Phase 2: Research](../img/8593d45d1841c497.png)
3. **Write（撰写报告）**
    - 最后，基于采集的数据与结构化成果，由代理生成最终研究报告
    - ![Phase 3: Report Writing](../img/f0b722683c896d8f.png)

整个流程可视为一个“监管者 + 多个子代理”的协作体系，由监管者统一协调多个子代理任务，保证目标聚焦与质量一致。支持通过 init_chat_model() API 配置多种任务模型（如 Summarization, Research, Compression, Final Report）

整个流程均可通过 LangGraph Studio UI 可视化配置，也支持在 Open Agent Platform（OAP） 上部署运行

> 经验教训一节也很有参考意义，后面细致再学习下！
>



### Zilliz 开源 DeepSearcher
+ [别搞Graph RAG了，拥抱新一代RAG范式DeepSearcher](https://zhuanlan.zhihu.com/p/1897694329532810299)
+ [前沿重器[69] | 源码拆解：deepSearcher动态子查询+循环搜索优化RAG流程](https://mp.weixin.qq.com/s/mU74l6oTLPhHTpz91nKDig)
+ Github (🌟7k stars): [https://github.com/zilliztech/deep-searcher](https://github.com/zilliztech/deep-searcher)

前段时间向量数据库公司Zilliz开发了DeepSearcher项目，对OpenAI开发的`<font style="color:rgb(25, 27, 31);background-color:rgb(248, 248, 250);">DeepResearch</font>`进行了开源复刻。该方案不仅结合了Deep Research的优势，在此基础上，用户还能自由选择底层大模型，并通过Milvus接入本地数据，更适合企业级场景落地。

<u>Deep Searcher 的实现步骤如下：</u>

1. **问题解析**：在接收到用户提问后，利用 [LLM](https://zhida.zhihu.com/search?content_id=254646698&content_type=Article&match_order=1&q=LLM&zhida_source=entity)（Large Language Model）对问题进行分析，生成多个子问题，并明确每个子问题对应的数据集。
2. **信息检索**：根据 LLM 的分析结果，在向量数据库中检索相关信息。需要注意的是，向量数据库中的数据是离线存储的，因此在执行查询之前，需要先将数据导入数据库。这些数据可以是企业内部数据、在线下载的数据，或者是其他系统中定期导入的数据。
3. **内容判断**：向量数据库检索到相似信息后，将用户的原始问题、子问题及其对应的搜索结果一同提交给大模型进行内容判断。这部分引入了<mark>动态循环迭代机制</mark>**：**每次对向量数据库中内容完成数据查询后，系统都会启动一个反馈（reflection）流程，然后在每一轮迭代结束时，智能体（Agent）会对查询到的知识进行评估，判断其是否足以解答初始提出的问题。若发现仍存在知识缺口，便会触发下一轮迭代查询；若判定已有足够知识来作答，系统就会生成最终报告 。

![](../img/6be86298aa48b72e.png)



### Jina AI DeepResearch
[端到端的训练，怎么复现 Deep ReSearch（中） ：围绕着"Deep"，解构 Jina 项目的实现](https://zhuanlan.zhihu.com/p/1898295379990132543)

使用 Python 语言复现了 Jina AI原始Node.js版本DeepResearch，并将其中的 prompt 内容翻译成了中文版本。有兴趣的朋友可以参考我的项目，Github (77 stars): [python-node-deepresearch](https://github.com/zhoujx4/python-node-deepresearch)

+ 需要 OPENAI_API_KEY 和 JINA_API_KEY

![](../img/6037f30639343af5.png)



### 字节开源 DeerFlow
+ Github (🌟18k stars): [https://github.com/bytedance/deer-flow/blob/main/README_zh.md](https://github.com/bytedance/deer-flow/blob/main/README_zh.md)

**DeerFlow**（**D**eep **E**xploration and **E**fficient **R**esearch **Flow**）是一个社区驱动的深度研究框架，它建立在开源社区的杰出工作基础之上。我们的目标是将语言模型与专业工具（如网络搜索、爬虫和 Python 代码执行）相结合，把过去枯燥重复的“找资料 + 写总结”一键打包成高效流畅的工作流。

一句话总结：<mark>Deer Flow 是一个基于 LangGraph 的开源多智能体框架，专为自动化研究任务打造。</mark>



### 通义 DeepResearch
+ Github (🌟17k stars): [https://github.com/Alibaba-NLP/DeepResearch](https://github.com/Alibaba-NLP/DeepResearch)

通义 DeepResearch 是一个全开源的 Web 智能体 (Agent)，在多个权威基准（benchmark）测试中达到了最先进（SOTA）水平。性能上可与 OpenAI DeepResearch 相媲美！提供了从数据合成、预训练、微调到强化学习（RL）的完整、可落地的方法论与实践流程。



**训练与数据策略**

+ 增量预训练（Agentic Continual Pre-training, CPT）与后训练数据  
利用“AgentFounder”方案构建大规模、持续扩展的预训练数据集。数据来源包括知识文档、爬虫数据、知识图谱、工具调用的轨迹等。  
同时构建多风格的问题-答案对（QA），以及多种“动作（action）”类型的数据：单步推理／规划动作和多步决策动作。
+ 后训练（Fine-tuning）与问答数据生成  
使用自动化流程生成高质量 QA 数据，无需人工干预。采用 WebWalker、WebSailor、WebShaper 等系统来保证数据的真实感、结构性与可验证性。  
引入复杂性升级机制，比如在问答中模糊、混淆信息来增加难度。使用表格、知识图谱等融合真实网络数据。



**推理 / 部署模式 (Rollout 模式)**

+ ReAct 模式  
模型遵循“思考-行动-观察”（think-action-observation）循环，无需提示工程即可展现推理能力。上下文长度长（128K），适合多轮交互。
+ 深度模式（Deep 模式 / IterResearch）  
针对极其复杂、多步的研究任务，引入 IterResearch 范式。将长任务拆分为若干研究回合（rounds），每一轮仅保留上一轮最重要的输出，重建“工作空间”。这样既减轻上下文噪音，也有利于规划与决策。  
还有 Research-Synthesis 框架：并行多个 IterResearch Agent 探索同一问题，最后汇总报告与结论。



**强化学习与训练流程**

+ 训练流程是端到端的：从基座模型 + 增量预训练 → 有监督微调（SFT）冷启动 → 强化学习 (RL) 完整循环。
+ 在 RL 阶段用的是 on-policy 策略，使用类似 GRPO 的算法 + token 级策略梯度损失等。还有负样本的处理、避免“格式崩溃”（format collapse）等。
+ 基础设施支持很关键：包括仿真训练环境、工具沙盒、自动数据管理等，用于提升训练速度、稳定性和可控制性。



**应用场景与影响**

+ 在阿里巴巴内部／外部已有实际应用落地。比如高德地图（导航＋本地生活服务）与通义 DeepResearch 技术合作，为“高德小德”提供复杂查询体验。
+ 法律领域也有专门的智能体（通义法睿），包括法律问答、案例检索、合同审查、文书阅读与起草等功能。对法律用户提供较高专业度与信赖度。



## 参考
+ [大模型应用: 搜索 - 鹤啸九天](https://wqw547243068.github.io/llm_search)
+ [一篇95页最新80种Deep Research系统全面综述！](https://mp.weixin.qq.com/s/L3ldBtUYKJ-VwkxnaihZmw)


