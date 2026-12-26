# LangChain ChatBot Agent实践经验

原文标题：《[Why We Rebuilt LangChain’s Chatbot and What We Learned](https://blog.langchain.com/rebuilding-chat-langchain/)》

访问页面：[chat.langchain.com](https://chat.langchain.com/)

Github: [https://github.com/langchain-ai/chat-langchain](https://github.com/langchain-ai/chat-langchain)

![](../img/25e689922302bb67.png)

## 背景
一个成功的平台离不开可靠的支持服务，但我们发现，团队成员常常需要花费大量时间去查找技术问题的答案。这不仅影响了工程师的工作效率，更成为用户体验的**重大瓶颈**。

为了解决这个难题，我们尝试运用自己所倡导的工具——**LangChain、LangGraph 和 LangSmith**。最初，我们把 [chat.langchain.com](https://chat.langchain.com/) 作为原型开发，目标很明确，主要有两个用途：

1. **产品问答功能：**帮助用户和团队成员迅速获得准确的产品相关解答。
2. **客户原型功能：**向大家展示，如何用 LangChain 技术栈构建高效、可靠的智能体。

虽然目标清晰，产品也能正常使用。但我们必须承认：我们的支持工程师并没有经常用 LangChain Chatbot。也正是在这个过程中，我们收获了更多经验。<mark>这篇文章就是讲述我们</mark>**<mark>改进智能体</mark>**<mark>的过程，以及在开发真正可靠、可供客户实际使用的生产级应用时得到的启示。</mark>

其实，团队成员之所以没有积极使用 Chat LangChain，并不是因为系统有故障，也不是因为不信任它。问题在于，碰到类似“_为什么流式传输功能在实际环境里不能工作？_”这种问题时，仅靠文档远远不够。众所周知，任何产品的文档都难以覆盖所有细节。

于是，大家形成了一套自己的解决流程：

+ 第一步：先在官方文档（docs.langchain.com）中查找功能说明，了解设计意图；
+ 第二步：到知识库（support.langchain.com）查看其他用户的真实反馈和解决方法；
+ 第三步：打开 `Claude Code`，直接搜索相关代码，确认实际实现情况。

**可以说，文档展示的是官方信息，知识库涵盖了实际问题，而代码库才是最终的事实依据。**

## 我们决定自动化整个流程
这套三步流程效果非常好。我们每天都看到同事们重复地执行这一套操作几十次，于是我们不禁想：如果把这样一整套流程全部自动化，会发生什么？

为此，我们开发了一个内部使用的 [Deep Agent](https://docs.langchain.com/oss/python/deepagents/overview?ref=blog.langchain.com&ajs_aid=89855e59-ff57-43bb-9118-50289eaeef26&ajs_uid=ningshixian1994%40gmail.com)（Deep Agent 是一个用于构建可以解决复杂多步任务的智能体库），并在其中设置了三个专门的子智能体，分别负责处理文档、知识库和代码库的检索。每个子智能体在把自己的分析结果传递给主控智能体之前，都会提出后续问题，并对搜索结果进行筛选。

![](../img/7f829f81436ccde6.png)

主控智能体会将所有信息综合起来，并最终给出一个综合性的答案，like this：

```markdown
Example output:

"To stream from subgraphs, set subgraphs: true in your stream config according to the LangGraph streaming docs. There's a support article titled ['Why is token streaming not working after upgrade](https://support.langchain.com/articles/7150806184-Why-is-token-by-token-streaming-not-working-after-upgrading-LangGraph?)[?](https://www.notion.so/263808527b1780db9f26fa75aed5e7e3?pvs=21)' that explains this exact issue — you need to enable subgraph streaming to get token-level updates from nested agents. The implementation is in pregel/main.py lines 3373-3279, where the subgraphs flag controls whether nested graph outputs are included in the stream."
```

我们的工程师们非常喜欢这个工具。

它帮助他们每周在处理复杂调试时节省了数小时的工作。当他们描述一个生产环境中的问题时，系统会给出详细的解答，引用相关文档，参考已有的解决方法，并精确指出涉及到的代码行。

## 后知后觉
这时有人提出了一个显而易见的问题：**if this works so well for us, why doesn't our public Chat LangChain work this way?**

这个疑问很合理。我们公开的工具，是先把文档分割成小片段，生成嵌入向量，再存到向量数据库里。但每当文档内容有更新时，我们就得反复重新建立索引。虽然用户能得到答案，但引用和上下文经常不够准确、整体还是被割裂的。

其实，我们只是照搬行之有效的办法，无意间在公司内部搭建了一个更优的方案。现在，是时候把这个经验应用到我们的公开产品上了。

我们着手重新设计，很快意识到其实要结合两种架构，因为用户的问题主要分为两类。大多数疑问只需要查阅文档或知识库，剩下的则需要深入分析底层代码才能解答。

## 我们是怎样打造全新智能体的
### For Simple Docs: Create Agent
We chose [createAgent](https://docs.langchain.com/oss/python/langchain/overview#create-an-agent) (Agent abstraction in [langchain](https://docs.langchain.com/oss/javascript/langchain/overview?ref=blog.langchain.com&ajs_aid=89855e59-ff57-43bb-9118-50289eaeef26&ajs_uid=ningshixian1994%40gmail.com)) for [chat.langchain.com](https://chat.langchain.com/?ref=blog.langchain.com&ajs_aid=89855e59-ff57-43bb-9118-50289eaeef26&ajs_uid=ningshixian1994%40gmail.com) as the default mode because it's best for **speed**.

这个模式省去了繁琐的规划和编排环节，能够迅速调用相关工具并给出答案。智能体可以先检索文档内容，必要时查询知识库，如果结果不够清晰，会进一步优化检索问题，最终返回答案。一般来说，处理文档类问答只需 **3-6 次工具调用**，Create Agent 能在短时间内完成整个流程。

**模型选择方面：**

我们为用户开放了多种模型，包括 `Claude Haiku 4.5`、`GPT-4o Mini` 和 `GPT-4o-nano`。实践发现 **Haiku 4.5 在工具调用上的表现格外高效**，同时保证了较高的准确率。Create Agent 配合 Haiku 4.5，几乎所有文档查询都能在 **15 秒内完成**，满足了文档问答对响应速度的要求。

**优化过程如下：**

我们利用 [LangSmith](https://smith.langchain.com/?ref=blog.langchain.com&ajs_aid=89855e59-ff57-43bb-9118-50289eaeef26&ajs_uid=ningshixian1994%40gmail.com) 记录每次对话过程，从中找出智能体多余的工具调用，并不断调整提示词。通过这些数据，我们发现只要让智能体学会更合适地追问，绝大多数问题都能用 3-6 次工具调用解决。借助 [LangSmith](https://smith.langchain.com/?ref=blog.langchain.com&ajs_aid=89855e59-ff57-43bb-9118-50289eaeef26&ajs_uid=ningshixian1994%40gmail.com) 的评测套件，我们对不同的提示策略进行 A/B 测试，有效提升了问答的速度和准确度。

![](../img/60078557ac4be975.png)

_This 30-second trace includes 7 tool calls: 4 doc searches, a knowledge-base article lookup, and 2 article reads, with 20 seconds devoted to streaming the final response. _[_View Here_](https://smith.langchain.com/public/c1059a52-d045-4013-a17f-3bdc07ef3f0d/r/67669d45-0065-47de-b0ee-0b4ca2687060?ref=blog.langchain.com&ajs_aid=89855e59-ff57-43bb-9118-50289eaeef26&ajs_uid=ningshixian1994%40gmail.com)

### For answering using code: Deep Agent with Subgraphs
在解答需要代码支撑的问题时，我们常常不仅要查阅文档、知识库和已知问题，还需要深入我们的代码库，去验证各种实现细节。

**系统架构：**

为此，我们设计了一个 [Deep Agent](https://docs.langchain.com/oss/python/deepagents/overview?ref=blog.langchain.com&ajs_aid=89855e59-ff57-43bb-9118-50289eaeef26&ajs_uid=ningshixian1994%40gmail.com) 系统，内部包含**多个专门的子图**，每个子图用于不同类型的信息检索，包括**文档搜索、知识库搜索和代码库搜索**。

这些子智能体各自独立工作，它们能主动提出后续问题，筛选和处理获取到的信息，并只把最关键的见解传递给主智能体。这样不仅能防止主智能体被大量信息淹没，还能让每个“领域专家”深入挖掘自己负责的内容。

**代码库搜索的优势：**

其中，负责代码库查询的子智能体尤其强大。它能够在我们的私有代码仓库中，通过模式匹配快速定位信息，浏览文件结构把握上下文，甚至能精确到具体行号阅读实现细节。

**权衡：**

需要注意的是，这样的深度智能体架构在处理复杂查询时会耗时更久——通常需要 1-3 分钟——但获得的全面分析能带来更高的价值。当初始结果没有真正解决问题时，我们会选择调用 DeepAgent。

特别说明：目前该模式只对部分用户开放，预计几天后将全面上线。

## 为什么我们放弃了向量嵌入
过去，文档搜索的常规做法是：把文档切分成小块，生成嵌入（embedding）向量，存进向量数据库，再通过相似度来查找。这一方式处理像 PDF 这样无结构的内容还算有效。然而，当我们尝试用它来搜索结构化的产品文档时，却总是遇到三大难题。

首先，**分块让原有的结构丢失了**。当我们将文档按 500 个 Token 一段进行切割，章节标题、子部分甚至上下文信息都会被切断。于是，智能体会给出类似“`set streaming=True`”的指令，却很难告诉你为什么要用它、该在什么时候用。用户往往需要自己逐页翻查，才能拼凑出完整答案。

其次，**我们的文档几乎每天都会多次更新**。每次变动，都要从头再分块、重新生成嵌入向量并上传数据库，不仅繁琐，还严重影响效率。

还有，**引用来源太模糊**。用户难以确认答案的准确性，也没办法溯源信息出处。

真正的转折点，是我们意识到：其实我们并没有选对问题。<mark>文档、知识库、代码库都已经有很清晰的结构和分类。我们不需要更聪明的检索方法，而是应该让智能体能够直接读取和利用这些现成的结构。</mark>

## 更优方案：直接 API 调用与智能提示
与传统的分块和嵌入不同，我们让智能体直接获取原始信息。对于文档部分，我们利用 `Mintlify's API`，获取包括全部标题、子章节和代码示例在内的**完整页面内容**。在知识库查询时，智能体会先按标题检索支持文章，再深入阅读全文以筛选最具价值的内容。代码库方面，我们将**代码上传到 LangGraph Cloud**，并用 `ripgrep` 进行模式匹配，通过目录遍历了解代码结构，借助文件读取精准找到具体实现。

这种智能体的检索方式并不是依靠相似度评分，**而是像人一样**通过关键词搜索、逐步优化和追加提问不断完善结果。

关键之处在于，我们不会只让智能体简单地查找一次就结束。每次检索后，它都会主动思考信息是否充分。如果搜索结果模糊或不完整，智能体会调整自己的查询再次查找。若文档中提到某个概念却没有解释，智能体会单独针对这一概念进行搜索。如果面对多种可能性，智能体则会进一步缩小范围，筛选出最贴切的答案。

## 工具设计：以人类实际工作流程为中心
我们的工具设计理念，是尽可能模拟人们在日常搜索信息时的真实方式，而不是以检索算法的逻辑为依据。

### Documentation Search: Full Pages, Not Fragments
文档搜索工具会直接调用 `Mintlify's API`，并完整返回**一整页文档内容**。如果你咨询流式传输相关问题，智能体不会只从不同部分抽取几个不连贯的段落，而是提供整份流式传输的文档页面，让你像平时阅读文档一样获取信息。

```python
@tool
def SearchDocsByLangChain(query: str, page_size: int = 5, language: Optional[str] = None) -> str:
    """Search LangChain documentation via Mintlify API"""
    params = {"query": query, "page_size": page_size}
    if language:
        params["language"] = language
    response = requests.get(MINTLIFY_API_URL, params=params)
    return _format_search_results(response.json())
```

但我们的过程还没有结束。我们还会让智能体判断最初搜索得到的答案是否真正回应了用户的问题。比如，这部分内容是否合适？有没有和问题相关但还没有解释清楚的概念？或者，换用更具体的搜索词是否会得到更好的答案？

每次，智能体最多可以**调用 4-6 次工具**。我们鼓励它合理规划这些调用次数，在正式回答之前，充分查找和完善自己的理解。

**实际情况是这样的：**

有用户提问：“_我如何为我的__智能体__添加记忆？_”

此时，智能体首先搜索“`memory`”，发现相关结果包括 checkpointing、conversation history 以及 Store API。但是，智能体并没有随意选择其中一个结果，而是注意到“memory”这个说法其实不够明确 —— 它既可能指将会话状态保存在同一个对话线程里，也可能指在多个对话之间长期保存一些事实。

于是，它又用“`checkpointing`”作为关键词进行搜索，进一步聚焦在线程级的数据持久化，并查找到一篇相关支持文章“How do I configure checkpointing in LangGraph?”。这时候，智能体发现这篇文章并没有涉及怎样在多个对话之间保存 memory。

接下来，它又搜索了“`store API`”，以补充查找跨线程保存 memory 的相关内容。

最终，智能体的回答同时解释了如何用 checkpointing 来保存会话历史，以及如何通过 Store API 管理长期 memory，并精准引用了涉及的支持文章和官方文档作为参考。

这个迭代式的搜索过程在 Create Agent 中只需要几秒钟就能完成，但却彻底提升了回复的质量。此时，智能体不仅是在检索资料，更是在思考用户真正的需求。

### Knowledge Base Search: Scan, Then Read
我们之所以把知识库（Pylon 驱动）搜索设计成两步流程，是因为这与人们实际使用知识库的方法一致。

首先，智能体会先检索出一批可能相关的文章标题——有时会多达几十个，然后快速浏览这些标题，以找出哪些内容值得深入。接下来，它才会选出这些真正相关的文章，进行完整的阅读。

```python
@tool
def search_support_articles(collections: str = "all", limit: int = 50) -> str:
    """Step 1: Get article titles to scan"""
    articles = pylon_client.list_articles(collections=collections, limit=limit)
    return json.dumps([{
        "id": a["id"],
        "title": a["title"],
        "url": a["url"]
    } for a in articles])

@tool
def get_article_content(article_ids: List[str]) -> str:
    """Step 2: Read the most relevant articles"""
    articles = pylon_client.get_articles(article_ids)
    return "\\n\\n---\\n\\n".join([
        f"# {a['title']}\\n\\n{a['content']}\\n\\nSource: {a['url']}"
        for a in articles
    ])
```

**为什么这样做有效：**

这种方法能帮助智能体避免被海量信息淹没。它不会一下子处理 30 篇完整的文章，而是主动筛选出真正相关的 2 到 3 篇，仔细阅读，最后提炼出关键的见解。

提示词的设计也起到了重要作用：引导智能体优先考虑信息质量而不是数量，必要时缩小搜索范围，只提供能直接回答问题的信息。

### Codebase Search: Search, Navigate, Verify
这正是 Deep Agent 最擅长的环节。

我们为智能体配备了三种工具，这些工具与前文描述的工程师在使用 Claude Code 时的操作流程保持一致：

```python
@tool
def search_public_code(pattern: str, path: Optional[str] = None) -> str:
    """Step 1: Find code matching a pattern"""
    cmd = ["rg", pattern, str(path or search_path)]
    return subprocess.run(cmd, capture_output=True, text=True).stdout

@tool
def list_public_directory(path: str, max_depth: int = 2) -> str:
    """Step 2: Understand the file structure"""
    cmd = ["tree", "-L", str(max_depth), str(path)]
    return subprocess.run(cmd, capture_output=True, text=True).stdout

@tool
def read_public_file(file_path: str, start_line: int = 1, num_lines: int = 100) -> str:
    """Step 3: Read the actual implementation"""
    with open(file_path, "r") as f:
        lines = f.readlines()
    return "\\n".join(lines[start_line-1:start_line-1+num_lines])
```

**它的工作流程如下：**

首先，它会用 `ripgrep` 在代码库里查找相关的内容模式。接着，它会整理出文件的目录结构，以了解项目是如何组织的。最后，它会打开具体的文件，定位到需要关注的片段，把相关实现和对应的行号都展示出来。

**举个真实的例子：**

有用户反馈，在生产环境下使用流式 Token 时出现了卡顿。docs 子智能体发现，流式设置和缓冲设置息息相关；知识库子智能体则查找到了一篇关于升级后流式 Token 出现问题的支持文章。

而代码库子智能体才真的找出了问题的源头——它查找“`streaming buffer`”，定位到 `callbacks/streaming.py` 文件，并把**第 47-83 行**中默认缓冲区大小是如何硬编码的展现出来。

这种调查方式，就是解决实际问题所需要的深度挖掘。

**为什么不同？** `Deep Agent` 可以同时在这三个领域开展调查，并把过程中的发现整合为一个有条理的答案。

## How Deep Agent and Subgraphs Solve Context Overload
在最初设计 deep agent 时，我们让这个系统能够同时使用三种工具，但结果是它会把所有搜集到的信息一股脑地返回给主智能体，比如五份文档、十二篇知识库文章，甚至还有二十段代码片段。

这样一来，信息量陡然增大，context window 很快被塞满，最终生成的回复要么杂乱冗余，让人找不到重点，要么反而忽略了最关键的信息。

为了解决这个问题，我们引入了专门的 subgraph，对系统进行了重构。

**工作原理如下：**

<mark>每个 subagent 都独立负责各自擅长的领域。它们会在指定领域内搜索资料，对于不明确的地方主动追问澄清，并对检索结果进行筛选，最终只保留最有价值的内容，包括关键信息、引用资料和必要的上下文，用于辅助回答问题。</mark>

<mark>主 orchestrator agent 并不会直接获取各 subagent 的所有原始搜索结果，而是只会收到各个领域“专家”挑选出的精华要点。你可以在这里查看完整的操作流程和 prompt 示例</mark> → [here](https://smith.langchain.com/public/c1059a52-d045-4013-a17f-3bdc07ef3f0d/r/67669d45-0065-47de-b0ee-0b4ca2687060?ref=blog.langchain.com&ajs_aid=89855e59-ff57-43bb-9118-50289eaeef26&ajs_uid=ningshixian1994%40gmail.com).

**为什么这样设计很重要：**

docs subagent 可能查阅了五页文档，最终只挑出两个重点段落；knowledge base subagent 扫描了二十个文章标题后，只返回三个与问题最相关的摘要；codebase subagent 甚至会搜索五十个文件，最后只给出带有具体行号的实现代码。

主智能体得到的是经过精选和梳理的重要信息，从而能够生成高质量、全面且准确的最终答案。

## **Making It Production-Ready**
即便拥有设计精良的智能体，要真正应用到实际环境中，仍需借助专业的生产基础设施来应对真实用户的挑战。为此，我们开发了模块化的中间件 [middleware](https://docs.langchain.com/oss/javascript/langchain/middleware?ref=blog.langchain.com&ajs_aid=89855e59-ff57-43bb-9118-50289eaeef26&ajs_uid=ningshixian1994%40gmail.com#middleware)，专门用于管理那些如果直接写在提示词中会让系统变得复杂的实际运行问题。

```python
middleware = [
    guardrails_middleware,      # Filter off-topic queries
    model_retry_middleware,     # Retry on API failures
    model_fallback_middleware,  # Switch models if needed
    anthropic_cache_middleware  # Cache expensive calls
]
```

**What each layer does:**

+ **Guardrails **会自动拦截无关的问题，让智能体始终聚焦于 LangChain 相关的领域。
+ **Retry middleware **能够在遇到临时的 API 故障时自动重试，这样用户就不会遇到难以理解的错误提示。
+ **Fallback middleware **则在 Haiku、GPT-4o Mini 和 Gemini Nano 等模型无法使用时，自动切换到其他可用的模型。
+ **Caching** 通过对重复查询的结果进行复用，进一步降低运行成本。

这些功能层虽然对于用户来说是“隐形”的，但它们却是确保整个系统可靠运行的关键。正是有了这些中间件的支持，智能体才能专注于推理和问题解决，而故障应对、成本控制和质量把关等工作，则都交给了底层的基础设施来负责。

## Getting the Agent to Users
打造出色的智能体只是任务的一半，更重要的是让它以流畅、智能的方式为用户所用。

我们借助 **LangGraph SDK**，轻松实现了复杂的流式响应和状态管理。

### **Loading User Threads:**
当用户打开 Chat LangChain 时，我们会用 LangGraph SDK 调取他们过往的聊天记录。

```python
const userThreads = await client.threads.search({
    metadata: { user_id: userId },
    limit: THREAD_FETCH_LIMIT,
})
```

每次会话的用户 ID 都会被保存在元数据中，这样即使多个会话切换，用户的聊天内容依然私密并且持续存在。而筛选和隔离等工作也都自动完成。

### 实时流式响应：
只要用户发送消息，LangGraph SDK 就会一边生成、一边实时推送智能体的回复内容。

typescript

```python
const streamResponse = client.runs.stream(threadId, "docs_agent", {
    input: { messages: [{ role: "user", content: userMessage }] },
    streamMode: ["values", "updates", "messages"],
    streamSubgraphs: true,
})

for await (const chunk of streamResponse) {
    if (chunk.event === "messages/partial") {
    setMessages(prev => updateWithPartialContent(chunk.data.content))
}
}
```

**用户体验到的是：**

三种流式显示方式，完整展现智能体的思考轨迹：

+ `messages` —— 智能体生成内容时，Token 随着输出逐步展现
+ `updates` —— 工具调用环节，用户可以看到智能体正在检索的信息
+ `values` —— 最终则呈现一次完整处理后的全部结果

整个过程中，用户可以实时看到智能体如何思考、查阅资料、核对知识库，回复内容也会一个 Token 一个 Token 地不断补充，不再需要死板的加载动画。

### 对话记忆
每条消息都关联同一个 `thread_id`，剩下的工作就交给 LangGraph 的检查点机制吧。它会帮你保存聊天历史、提取每一步所需的上下文，并保证不管何时进入，状态都能保持连贯。我们设定了 7 天的保存期限，就是这么简单。

## 结论
自从新系统上线后，我们的表现有了显著提升。

在公共 Chat LangChain 上，用户可以在不超过 15 秒内收到包含准确引用的信息回复。因为每个答案都直接链接至相关的文档页或知识库文章，用户可以立即自行核查内容。此外，文档也能自动更新，我们无需再花费大量时间反复重新索引。

在公司内部，我们的支持工程师借助 `Deep Agent` 处理最复杂的支持请求。这个智能体会检索各类文档，结合已知问题，并深入公司的私有代码库，找到真正解释问题的实现细节。**Deep Agent 并非取代工程师，而是赋能他们——它负责繁琐的资料查找，工程师可以更专注于实际解决问题**。

## 核心要点
+ **遵循用户的实际操作流程：**不要重复造轮子，要自动化那些优秀用户或内部专家已经习惯的操作方式。比如在 LangChain 中，就是模拟大家常用的三步走流程——先查阅文档，再查知识库，最后查代码库。
+ **判断向量嵌入是否合适：**针对像产品文档或代码这样的结构化内容，使用向量嵌入有可能破坏原有结构，造成引用不精确、还可能导致频繁重建索引。相比之下，向量嵌入更适合应对非结构化内容、短文本块或用于聚类相关用途。
+ **让智能体直接访问内容结构：**这种方法为智能体开放 API，可以让它像人一样用关键词搜索并进行筛选和细化，大大提升搜索效率。
+ **让推理优先于简单检索：**工具设计应贴近人的习惯——比如先浏览标题、再决定阅读全文，查代码时用目录导航或模式匹配方法。当初步结果并不理想时，应引导智能体主动追问、细化提问，以保证最终答案真正解决用户的需求。
+ **用 Deep Agent 结合子图管理上下文：**面对复杂、跨多个领域的问题，可以让 Deep Agent 调用不同的专业子图，各自只提取领域内最有价值的数据，随后再统一汇总，这样就能避免主控智能体被庞杂的原始检索结果“淹没”。
+ **生产环境需要配备中间件：**即使智能体设计得很完善，也要有坚实的工程基础做后盾。为提升可靠性、控制成本和管理质量，应构建模块化中间件，包括用于过滤无关问题的护栏机制、接口失败时的重试、自动切换模型的回退机制，以及高效的缓存系统。

## 下一步
公共代码库搜索（功能即将在几天内上线）——当文档或知识库查找不到答案时，智能体会直接从我们的公共代码仓库检索相关实现，并给出精确的代码行数作为引用。

## Try It Yourself
Chat LangChain已在[**chat.langchain.com**](https://chat.langchain.com/?ref=blog.langchain.com&ajs_aid=4807242a-b532-4f30-9c28-f1b88686f256&ajs_uid=12bd4fa8-78b2-4c82-9971-2b81967f99d2)上线。可以搭配`Claude Haiku 4.5`试用，以获得最快的响应速度，也可以尝试使用`GPT-5 Mini`和`GPT-5 Nano`，看看不同模型的表现如何。


