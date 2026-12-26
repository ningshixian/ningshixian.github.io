# Dive into LangGraph

:::info
待学习资料：

+ [Dive into LangGraph | LangGraph 1.0 完全指南](https://www.luochang.ink/dive-into-langgraph/)
+ [LLM之Agent（三十）｜使用 LangGraph 构建可用于生产环境的智能聊天机器人：完整工程指南](https://mp.weixin.qq.com/s/8PMnEyECJo-csoHtn5_jQw)
+ [ReAct 范式深度解析：从理论到 LangGraph 实践 | BestBlogs.dev](https://www.bestblogs.dev/article/a8347476)

:::

## [LangGraph](https://datawhalechina.github.io/hello-agents/#/./chapter6/%E7%AC%AC%E5%85%AD%E7%AB%A0%20%E6%A1%86%E6%9E%B6%E5%BC%80%E5%8F%91%E5%AE%9E%E8%B7%B5?id=_65-%e6%a1%86%e6%9e%b6%e5%9b%9b%ef%bc%9alanggraph)
> [第六章-框架开发实践-langgraph](https://datawhalechina.github.io/hello-agents/#/./chapter6/%E7%AC%AC%E5%85%AD%E7%AB%A0%20%E6%A1%86%E6%9E%B6%E5%BC%80%E5%8F%91%E5%AE%9E%E8%B7%B5?id=_65-%e6%a1%86%e6%9e%b6%e5%9b%9b%ef%bc%9alanggraph)
>

### LangGraph 是什么？
LangGraph 作为 LangChain 生态系统的重要扩展，代表了智能体框架设计的一个全新方向。与基于“对话”的框架（如 AutoGen 和 CAMEL）不同，LangGraph 将智能体的执行流程建模为一种**状态机（State Machine）**，并将其表示为**有向图（Directed Graph）**，去显式地控制 Agent 间的消息流与执行路径。

+ **Node（节点）**：一个“动作”或“思考步骤”（如调用 LLM、执行工具）。
+ **Edge（连线）**：节点之间的跳转条件（比如“如果需要检索就去检索节点”）。
+ **AgentState（状态）**：全局共享的字典：input、retrieved_docs、memory、决策结果。
+ **Tools（工具）**：向外部系统发请求的封装（检索、数据库、API、计算器）。
+ **Graph（图）**：由节点和连线组成的执行计划。

在传统的链式结构中，信息只能单向流动。而 LangGraph 将每一步操作（如调用LLM、执行工具）定义为图中的一个节点 (Node)，并用边 (Edge) 来定义节点之间的跳转逻辑。这种设计天然支持循环 (Cycles)，使得实现如 Reflection 这样的迭代、修正、自我反思的复杂工作流变得异常简单和直观。



### [LangGraph 的主要优势](https://datawhalechina.github.io/hello-agents/#/./chapter6/%E7%AC%AC%E5%85%AD%E7%AB%A0%20%E6%A1%86%E6%9E%B6%E5%BC%80%E5%8F%91%E5%AE%9E%E8%B7%B5?id=_653-langgraph-%e7%9a%84%e4%bc%98%e5%8a%bf%e4%b8%8e%e5%b1%80%e9%99%90%e6%80%a7%e5%88%86%e6%9e%90)
+ 状态管理：跨对话回合保持状态持久化
+ 条件逻辑：基于对话上下文的动态路由
+ 多智能体编排：协调多个专业智能体
+ 人机协同：无缝整合人工监督
+ 容错性：内置错误处理和恢复机制



### LangGraph 的局限性
+ 对于简单任务而言，开发过程显得更为繁琐。
+ 工作流的方式固然确定和可靠，但缺少了灵活性和自主性；
+ 调试过程同样存在挑战。这要求开发者对整个图的运行机制有全局性的理解，能够清晰判断异常点。



### [LangGraph 核心概念和架构](https://datawhalechina.github.io/hello-agents/#/./chapter6/%E7%AC%AC%E5%85%AD%E7%AB%A0%20%E6%A1%86%E6%9E%B6%E5%BC%80%E5%8F%91%E5%AE%9E%E8%B7%B5?id=_651-langgraph-%e7%9a%84%e7%bb%93%e6%9e%84%e6%a2%b3%e7%90%86)
要理解 LangGraph，我们需要先掌握它的三个基本构成要素。

**首先，是<mark>全局状态（State）</mark>**。整个图的执行过程都围绕一个共享的状态对象进行。这个状态通常被定义为一个 `<font style="color:rgb(233, 105, 0);background-color:rgb(248, 248, 248);">TypedDict</font>`类型，它可以<u>包含任何你需要追踪的信息，如对话历史、中间结果、迭代次数等</u>。所有的节点都能读取和更新这个中心状态。

```python
from typing import TypedDict, List

# 定义全局状态的数据结构
class AgentState(TypedDict):
    # chatbot类信息
    messages: List[dict]
    user_context: dict
    current_task: str                        # 当前任务/intent
    final_answer: Optional[str]              # 最终答案，可以是 None 表示尚未生成
    
    # # 任务处理相关
    # intermediate_results: Dict[str, Any]     # 中间结果（例如某个节点的计算结果）
    # iteration_count: int                     # 当前迭代次数
    # task_status: str                         # 任务状态，如 'pending', 'in_progress', 'completed'

    # # 外部服务或工具交互
    # api_responses: Dict[str, Any]             # 存储各外部 API 的返回
    # tool_usage: List[str]                     # 已使用的工具列表
    
    # 其他自定义信息
    metadata: Optional[Dict[str, Any]]        # 其他元数据，例如模型版本、用户信息等
    
    # ... 任何其他需要追踪的状态
```

**其次，是<mark>节点（Nodes）</mark>**。每个节点都是一个<u>接收当前状态作为输入、并返回一个更新后的状态作为输出</u>的 Python 函数。节点是执行具体工作的单元。

```python
# 定义一个“规划者”节点函数
def planner_node(state: AgentState) -> AgentState:
    """根据当前任务制定计划，并更新状态。"""
    current_task = state["current_task"]
    # ... 调用LLM生成计划 ...
    plan = f"为任务 '{current_task}' 生成的计划..."

    # 将新消息追加到状态中
    state["messages"].append(plan)
    return state

# 定义一个“执行者”节点函数
def executor_node(state: AgentState) -> AgentState:
    """执行最新计划，并更新状态。"""
    latest_plan = state["messages"][-1]
    # ... 执行计划并获得结果 ...
    result = f"执行计划 '{latest_plan}' 的结果..."

    state["messages"].append(result)
    return state
```

**最后，是<mark>边（Edges）</mark>**。边负责连接节点，定义工作流的方向。最简单的边是常规边，它指定了一个节点的输出总是流向另一个固定的节点。而 LangGraph 最强大的功能在于**<u>条件边（Conditional Edges）</u>**，<u>通过一个函数来判断当前的状态，然后动态地决定下一步应该跳转到哪个节点</u>。这正是实现循环和复杂逻辑分支的关键。

```python
def should_continue(state: AgentState) -> str:
    """条件函数：根据状态决定下一步路由。"""
    # 假设如果消息少于3条，则需要继续规划
    if len(state["messages"]) < 3:
        # 返回的字符串需要与添加条件边时定义的键匹配
        return "continue_to_planner"
    else:
        state["final_answer"] = state["messages"][-1]
        return "end_workflow"
```

**<mark>有向</mark><mark>图结构</mark>**

+ 节点代表处理和修改状态的函数
+ 边定义了节点之间的流
+ 条件边支持基于状态的动态路由

```python
from langgraph.graph import StateGraph, END

# 初始化一个状态图，并绑定我们定义的状态结构
workflow = StateGraph(AgentState)

# 将节点函数添加到图中
workflow.add_node("planner", planner_node)
workflow.add_node("executor", executor_node)

# 设置图的入口点
workflow.set_entry_point("planner")

# 添加常规边，连接 planner 和 executor
workflow.add_edge("planner", "executor")

# 添加条件边，实现动态路由
workflow.add_conditional_edges(
    # 起始节点
    "executor",
    # 判断函数
    should_continue,
    # 路由映射：将判断函数的返回值映射到目标节点
    {
        "continue_to_planner": "planner", # 如果返回"continue_to_planner"，则跳回planner节点
        "end_workflow": END               # 如果返回"end_workflow"，则结束流程
    }
)

# 编译图，生成可执行的应用
app = workflow.compile()

# 运行图
inputs = {"current_task": "分析最近的AI行业新闻", "messages": []}
for event in app.stream(inputs):
    print(event)
```



## 实操
###  公司 FAQ 问答示例
**目标**：做一个能回答公司 FAQ 的 LangGraph Agent（最小可运行原型）

**方法**：LangGraph Agentic RAG (分步 + memory + tool) [LangChain 文档](https://docs.langchain.com/oss/python/langgraph/agentic-rag?utm_source=chatgpt.com)

**指标**：Accuracy, HallucinationRate (人工标注), ResponseTime, Precision@5。



**🗂 data.txt（最小 FAQ 示例，可自行替换）**

```plain
LangGraph是什么？ 
LangGraph 是一个用图结构来构建 Agent 流程的框架。

LangGraph能做什么？
它可以做多步骤决策、使用工具、带记忆的智能代理。

LangGraph和RAG有什么关系？
LangGraph 可以让 RAG 变成“可控的、多步骤的 Agent 结构”。
```

🧰 tools.py — 简易工具（计算器 + 假天气查询）

```python
# tools.py
def tool_calculator(expression: str):
    try:
        return str(eval(expression))
    except:
        return "表达式错误"

def tool_weather(city: str):
    # 假的天气工具，用于演示
    return f"{city} 今天 20°C，多云。"

def tool_retrieve(q):
    import faiss
    import numpy as np
    from langchain_openai import OpenAIEmbeddings

    # 读取文本库
    with open("data.txt", "r", encoding="utf8") as f:
        docs = f.read().split("\n\n")

    # 简易 embedding
    embed = OpenAIEmbeddings()

    doc_vectors = embed.embed_documents(docs)
    index = faiss.IndexFlatL2(len(doc_vectors[0]))
    index.add(np.array(doc_vectors).astype("float32"))
    
    q_vec = np.array(embed.embed_query(q), dtype="float32").reshape(1, -1)
    scores, ids = index.search(q_vec, 1)
    return scores, ids
```

🛠️ 定义“共享记事本” (State)

```python
# 导入工具包
from typing import TypedDict, Annotated, Sequence
from pydantic import BaseModel
from langgraph.graph.message import add_messages
import operator

# ---- State ----
class AgentState(BaseModel):
    question: str
    controller_decision: str = ""
    tool_result: str = ""
    final_answer: str = ""
    memory: str = ""
    messages: Annotated[Sequence[BaseMessage], add_messages]

    # 比如你做研究机器人，还可以加几栏：
    # task: str  # 当前的任务是啥
    # report: str # 写好的报告草稿
```

🧠 nodes.py（最关键部分 — 多轮对话 + 工具调度 + Memory）

必须接受“记事本” (state) 作为输入，然后返回一个**字典**，告诉“记事本”要**更新**什么内容。

```python
# nodes.py
import json
from tools import tool_calculator, tool_weather
from langchain_openai import ChatOpenAI

llm = ChatOpenAI(model="gpt-4o-mini")  # 你可换成任何兼容模型

# ---- Node 1：判断是否需要检索 ----
def node_decide(state):
    prompt = f"""
你是一个智能管控器，需要决定下一步动作。
用户的问题：{state["question"]}

历史记忆：
{state["memory"]}

你只能输出 JSON，不要解释：
{{
  "action": "tool" 或 "chat" 或 "memorize",
  "tool_name": "calculator/weather/retrieve",
  "tool_args": "...",
  "chat_response": "...",
  "memory_to_write": "..."
}}
    """
    decision = llm.invoke(prompt).content.strip()
    return {"controller_decision": decision}

# ---- Node2: 检索 FAQ ----
def node_retrieve(state):
    question = state["question"]
    scores, ids = tool_retrieve(question)
    best_doc = docs[ids[0][0]]
    return {"retrieved": best_doc}

# ---- Node3: 工具执行 ----
def node_tool(state):
    decision = json.loads(state["controller_decision"])
    tool = decision["tool_name"]
    args = decision["tool_args"]

    if tool == "calculator":
        result = tool_calculator(args)
    elif tool == "weather":
        result = tool_weather(args)
    else:
        result = "未知工具"

    return {"tool_result": result}

# ---- Node 3：最终回答 ----
def node_answer(state):
    question = state["question"]
    doc = state.get("retrieved", "")

    prompt = f"""
你是一个简易回答机器人。
如果我给了你参考资料，请结合回答，如果没有参考资料，就依靠常识回答。

问题：{question}

参考资料：
{doc}

现在给出最终回答（不要解释流程）。
    """
    answer = llm.invoke(prompt).content
    return {"answer": answer}

# ---- Node: 写入记忆 ----
def node_memory(state):
    decision = json.loads(state["controller_decision"])
    if decision["memory_to_write"]:
        save_memory(decision["memory_to_write"])
    return {"memory_written": "ok"}
```

🛠️定义“条件边” (Conditional Edge)

仍然是“记事本” (state) 作为输入，然后返回一个**字符串**，告诉流程图“下一步去哪”。

```python
# 路由
def route_after_decide(state):
    last_message = state["messages"][-1]
    act = json.loads(state["controller_decision"])["action"]
    return act
```

🚀 main.py（组装“工厂流水线” Graph）

```python
# main.py
from langgraph.graph import StateGraph, END
from nodes import node_decide, node_retrieve, node_answer

# ---- 图定义 ----
workflow = StateGraph(AgentState)

workflow.add_node("decide_node", node_decide)
workflow.add_node("retrieve_node", node_retrieve)
workflow.add_node("tool", node_tool)
workflow.add_node("answer_node", node_answer)
workflow.add_node("memory", node_memory)

# 设置“起点”
workflow.set_entry_point("decide_node")

# 设置状态转移条件
workflow.add_conditional_edges(
    start_key="decide_node",
    condition=route_after_decide, 
    path_map={
        "retrieve": "retrieve_node",
        "tool": "tool",        # 如果喊 "call_tool"，就去 "action" 工人
        "retrieve": "retrieve_node", 
        "answer": "answer_node",       # 如果喊 "end"，就去 END (结束)
        "memorize": "memory"
    }
)

# 检索后 → 回答
workflow.add_edge("retrieve_node", "answer_node")
workflow.add_edge("tool", "chat")  # 工具后 → 回答
workflow.add_edge("memory", "chat")
# 结束
workflow.add_edge("chat", END)
workflow.add_edge("answer_node", END)

# ---- 编译 ----
app = workflow.compile()

# ---- 运行 ----
if __name__ == "__main__":
    question = input("请输入你的问题：")
    result = app.invoke({"question": question, "memory": load_memory()})
    print("\n=== 最终回答 ===")
    print(result["final_answer"])
```



### Agentic RAG
+ [LangChain AI - langgraph_agentic_rag](https://langchain-ai.github.io/langgraph/tutorials/rag/langgraph_agentic_rag/)  
LangGraph 框架实现具备自主检索和反思的代理 RAG
    - [langgraph_adaptive_rag.ipynb](https://github.com/langchain-ai/langgraph/blob/main/docs/docs/tutorials/rag/langgraph_adaptive_rag.ipynb)
    - [langgraph_adaptive_rag_local.ipynb](https://github.com/langchain-ai/langgraph/blob/main/docs/docs/tutorials/rag/langgraph_adaptive_rag_local.ipynb)
    - [langgraph_agentic_rag.md](https://github.com/langchain-ai/langgraph/blob/main/docs/docs/tutorials/rag/langgraph_agentic_rag.md)
    - [langgraph_crag.ipynb](https://github.com/langchain-ai/langgraph/blob/main/docs/docs/tutorials/rag/langgraph_crag.ipynb)
    - [langgraph_crag_local.ipynb](https://github.com/langchain-ai/langgraph/blob/main/docs/docs/tutorials/rag/langgraph_crag_local.ipynb)
    - [langgraph_self_rag.ipynb](https://github.com/langchain-ai/langgraph/blob/main/docs/docs/tutorials/rag/langgraph_self_rag.ipynb)
    - [langgraph_self_rag_local.ipynb](https://github.com/langchain-ai/langgraph/blob/main/docs/docs/tutorials/rag/langgraph_self_rag_local.ipynb)



### Customer Support 示例（完整 workflow）
+ [mayooear/ai-pdf-chatbot-langchain](https://github.com/mayooear/ai-pdf-chatbot-langchain)  
PDF chatbot template with LangChain/LangGraph and vector storage
+ [LangChain AI - Build a Customer Support Bot¶](https://langchain-ai.github.io/langgraph/tutorials/customer-support/customer-support/?utm_source=chatgpt.com)  
借助 LangGraph 构建一个航空公司的客服机器人，帮助用户研究和安排旅行。
+ [sales-ai-agent-langgraph](https://github.com/lucasboscatti/sales-ai-agent-langgraph)  
使用 LangGraph 模拟客户交互的虚拟销售代理。该代理可以回答产品问题、创建订单、检查订单状态并提供个性化推荐。这些工具被分为安全和敏感两类。对于敏感工具（如创建订单），实现了人工审核机制，在继续操作前需要批准或拒绝。



### DeepResearch（研究型 agent）
+ [Building a Deep Research Agent with LangGraph And Exa](https://www.siddharthbharath.com/build-deep-research-agent-langgraph/?utm_source=chatgpt.com)  
如何使用 LangGraph 创建深度研究代理 - 智能体。
+ [Gemini Fullstack LangGraph Quickstart](https://mp.weixin.qq.com/s/F_3h7ltPvxYxXJIXIEqf3w)  
Gemini DeepResearch采用了基于状态图（StateGraph）的多节点协作架构，通过LangGraph框架实现了一个完整的研究工作流。
+ [LangChain Course - Deep Research with LangGraph](https://academy.langchain.com/courses/deep-research-with-langgraph)  
【LangGraph的免费课程】架构简单，外部依赖非常少，一个大模型一个搜索API就完了。
    - 项目链接：[https://github.com/langchain-ai/deep_research_from_scratch](https://github.com/langchain-ai/deep_research_from_scratch)
    - [Agent实战教程：如何从头开始使用LangGraph构建自己的DeepResearch(上)](https://mp.weixin.qq.com/s/H-E-lgF6d-CVMFTwFrcG1Q)
    - [Agent实战教程：如何从头开始使用LangGraph构建自己的DeepResearch(下)](https://mp.weixin.qq.com/s/eJ4ud8BEeLj4xFBMtmIR_Q)



### [三步问答助手](https://datawhalechina.github.io/hello-agents/#/./chapter6/%E7%AC%AC%E5%85%AD%E7%AB%A0%20%E6%A1%86%E6%9E%B6%E5%BC%80%E5%8F%91%E5%AE%9E%E8%B7%B5?id=_652-%e4%b8%89%e6%ad%a5%e9%97%ae%e7%ad%94%e5%8a%a9%e6%89%8b)
在理解了 LangGraph 的核心概念之后，我们将通过一个实战案例来巩固所学。我们将构建一个简化的问答对话助手，它会遵循一个清晰、固定的三步流程来回答用户的问题：

1. **理解 (Understand)**：首先，分析用户的查询意图。
2. **搜索 (Search)**：然后，模拟搜索与意图相关的信息。
3. **回答 (Answer)**：最后，基于意图和搜索到的信息，生成最终答案。

这个案例将清晰地展示如何定义状态、创建节点以及将它们线性地连接成一个完整的工作流。我们将代码分解为四个核心步骤：定义状态、创建节点、构建图、以及运行应用。

<mark>（1）定义全局状态</mark>

首先，我们需要定义一个贯穿整个工作流的全局状态。**这是一个共享的数据结构，它在图的每个节点之间传递，作为工作流的持久化上下文。** 每个节点都可以读取该结构中的数据，并对其进行更新。

```python
from typing import TypedDict, Annotated
from langgraph.graph.message import add_messages

class SearchState(TypedDict):
    messages: Annotated[list, add_messages]
    user_query: str      # 经过LLM理解后的用户需求总结
    search_query: str    # 优化后用于Tavily API的搜索查询
    search_results: str  # Tavily搜索返回的结果
    final_answer: str    # 最终生成的答案
    step: str            # 标记当前步骤
```

我们创建了 `<font style="color:rgb(233, 105, 0);background-color:rgb(248, 248, 248);">SearchState</font>` 这个 `<font style="color:rgb(233, 105, 0);background-color:rgb(248, 248, 248);">TypedDict</font>`，为状态对象定义了一个清晰的数据模式（Schema）。一个关键的设计是同时包含了 `<font style="color:rgb(233, 105, 0);background-color:rgb(248, 248, 248);">user_query</font>` 和 `<font style="color:rgb(233, 105, 0);background-color:rgb(248, 248, 248);">search_query</font>` 字段。这允许智能体先将用户的自然语言提问，优化成更适合搜索引擎的精炼关键词，从而显著提升搜索结果的质量。

<mark>（2）定义工作流节点</mark>

定义好状态结构后，下一步是创建构成我们工作流的各个节点。在 LangGraph 中，每个节点都是一个执行具体任务的 Python 函数。这些函数接收当前的状态对象作为输入，并返回一个包含更新后字段的字典。

在开始定义节点之前，我们先完成项目的初始化设置，包括加载环境变量和实例化大语言模型。

```python
import os
from dotenv import load_dotenv
from langchain_openai import ChatOpenAI
from langchain_core.messages import HumanMessage, AIMessage, SystemMessage
from tavily import TavilyClient

# 加载 .env 文件中的环境变量
load_dotenv()

# 初始化模型
# 我们将使用这个 llm 实例来驱动所有节点的智能
llm = ChatOpenAI(
    model=os.getenv("LLM_MODEL_ID", "gpt-4o-mini"),
    api_key=os.getenv("LLM_API_KEY"),
    base_url=os.getenv("LLM_BASE_URL", "https://api.openai.com/v1"),
    temperature=0.7
)
# 初始化Tavily客户端
tavily_client = TavilyClient(api_key=os.getenv("TAVILY_API_KEY"))
```

现在，我们来逐一创建三个核心节点。

（1） 理解与查询节点

此节点是工作流的第一步，此节点的职责是理解用户意图，并为其生成一个最优化的搜索查询。

```python
def understand_query_node(state: SearchState) -> dict:
    """步骤1：理解用户查询并生成搜索关键词"""
    user_message = state["messages"][-1].content

    understand_prompt = f"""分析用户的查询："{user_message}"
请完成两个任务：
1. 简洁总结用户想要了解什么
2. 生成最适合搜索引擎的关键词（中英文均可，要精准）

格式：
理解：[用户需求总结]
搜索词：[最佳搜索关键词]"""

    response = llm.invoke([SystemMessage(content=understand_prompt)])
    response_text = response.content

    # 解析LLM的输出，提取搜索关键词
    search_query = user_message # 默认使用原始查询
    if "搜索词：" in response_text:
        search_query = response_text.split("搜索词：")[1].strip()

    return {
        "user_query": response_text,
        "search_query": search_query,
        "step": "understood",
        "messages": [AIMessage(content=f"我将为您搜索：{search_query}")]
    }
```

该节点通过一个结构化的提示，要求 LLM 同时完成“意图理解”和“关键词生成”两个任务，并将解析出的专用搜索关键词更新到状态的 `<font style="color:rgb(233, 105, 0);background-color:rgb(248, 248, 248);">search_query</font>` 字段中，为下一步的精确搜索做好准备。

（2）搜索节点

该节点负责执行智能体的“工具使用”能力，它将调用 Tavily API 进行真实的互联网搜索，并具备基础的错误处理功能。

```python
def tavily_search_node(state: SearchState) -> dict:
    """步骤2：使用Tavily API进行真实搜索"""
    search_query = state["search_query"]
    try:
        print(f"🔍 正在搜索: {search_query}")
        response = tavily_client.search(
            query=search_query, search_depth="basic", max_results=5, include_answer=True
        )
        # ... (处理和格式化搜索结果) ...
        search_results = ... # 格式化后的结果字符串

        return {
            "search_results": search_results,
            "step": "searched",
            "messages": [AIMessage(content="✅ 搜索完成！正在整理答案...")]
        }
    except Exception as e:
        # ... (处理错误) ...
        return {
            "search_results": f"搜索失败：{e}",
            "step": "search_failed",
            "messages": [AIMessage(content="❌ 搜索遇到问题...")]
        }
```

此节点通过 `<font style="color:rgb(233, 105, 0);background-color:rgb(248, 248, 248);">tavily_client.search</font>` 发起真实的 API 调用。它被包裹在 `<font style="color:rgb(233, 105, 0);background-color:rgb(248, 248, 248);">try...except</font>` 块中，用于捕获可能的异常。如果搜索失败，它会更新 `<font style="color:rgb(233, 105, 0);background-color:rgb(248, 248, 248);">step</font>` 状态为 `<font style="color:rgb(233, 105, 0);background-color:rgb(248, 248, 248);">"search_failed"</font>`，这个状态将被下一个节点用来触发备用方案。

（3）回答节点

最后的回答节点能够根据上一步的搜索是否成功，来选择不同的回答策略，具备了一定的弹性。

```python
def generate_answer_node(state: SearchState) -> dict:
    """步骤3：基于搜索结果生成最终答案"""
    if state["step"] == "search_failed":
        # 如果搜索失败，执行回退策略，基于LLM自身知识回答
        fallback_prompt = f"搜索API暂时不可用，请基于您的知识回答用户的问题：\n用户问题：{state['user_query']}"
        response = llm.invoke([SystemMessage(content=fallback_prompt)])
    else:
        # 搜索成功，基于搜索结果生成答案
        answer_prompt = f"""基于以下搜索结果为用户提供完整、准确的答案：
用户问题：{state['user_query']}
搜索结果：\n{state['search_results']}
请综合搜索结果，提供准确、有用的回答..."""
        response = llm.invoke([SystemMessage(content=answer_prompt)])

    return {
        "final_answer": response.content,
        "step": "completed",
        "messages": [AIMessage(content=response.content)]
    }
```

该节点通过检查 `<font style="color:rgb(233, 105, 0);background-color:rgb(248, 248, 248);">state["step"]</font>` 的值来执行条件逻辑。如果搜索失败，它会利用 LLM 的内部知识回答并告知用户情况。如果搜索成功，它则会使用包含实时搜索结果的提示，来生成一个有时效性且有据可依的回答。

<mark>（4）构建图</mark>

我们将所有节点连接起来。

```python
from langgraph.graph import StateGraph, START, END
from langgraph.checkpoint.memory import InMemorySaver

def create_search_assistant():
    workflow = StateGraph(SearchState)

    # 添加节点
    workflow.add_node("understand", understand_query_node)
    workflow.add_node("search", tavily_search_node)
    workflow.add_node("answer", generate_answer_node)

    # 设置线性流程
    workflow.add_edge(START, "understand")
    workflow.add_edge("understand", "search")
    workflow.add_edge("search", "answer")
    workflow.add_edge("answer", END)

    # 编译图
    memory = InMemorySaver()
    app = workflow.compile(checkpointer=memory)
    return app
```

<mark>（5）运行案例展示</mark>

运行此脚本后，您可以提出一些需要实时信息的问题，例如我们第一章中的案例：`<font style="color:rgb(233, 105, 0);background-color:rgb(248, 248, 248);">明天我要去北京，天气怎么样？有合适的景点吗</font>`

您会看到终端清晰地展示出智能体的“思考”过程：

```python
🔍 智能搜索助手启动！
我会使用Tavily API为您搜索最新、最准确的信息
支持各种问题：新闻、技术、知识问答等
(输入 'quit' 退出)

🤔 您想了解什么: 明天我要去北京，天气怎么样？有合适的景点吗

============================================================
🧠 理解阶段: 我理解您的需求：理解：用户想了解明天北京的天气情况以及合适的景点推荐。  
搜索词：北京 明天 天气 景点推荐 Beijing weather tomorrow attractions
🔍 正在搜索: 北京 明天 天气 景点推荐 Beijing weather tomorrow attractions
🔍 搜索阶段: ✅ 搜索完成！找到了相关信息，正在为您整理答案...

💡 最终回答:
明天（2025年9月17日）北京的天气预报显示，预计将是多云，气温范围在17°C（62°F）到25°C（77°F）之间。这种温和的天气非常适合户外活动。

### 合适的景点推荐：
1. **长城**：作为中国最著名的历史遗址之一，长城是必游之地。你可以选择八达岭或慕田峪这些较为受欢迎的段落进行游览。

2. **故宫**：故宫是明清两代的皇宫，拥有丰富的历史和文化，适合对中国历史感兴趣的游客。

3. **天安门广场**：这是中国的象征之一，广场上有许多重要的建筑和纪念碑，适合拍照留念。

4. **颐和园**：一个非常美丽的皇家园林，适合漫步和欣赏自然风光，尤其是湖泊和古建筑。

5. **798艺术区**：如果你对现代艺术感兴趣，798艺术区是一个集艺术、文化和创意于一体的地方，适合探索和拍摄。

### 小贴士：
- 由于明天天气良好，建议提前规划出行路线，并准备一些水和小吃，以便在游览时保持充足的体力。
- 由于天气变化可能会影响游览体验，建议查看实时天气更新。

希望这些信息能帮助你安排一个愉快的北京之旅！如果你需要更多关于景点的信息或者旅行建议，欢迎随时询问。

============================================================

🤔 您想了解什么:
```

并且他是一个可以持续交互的助手，你也可以继续向他发问。



### 多智能体医疗健康服务
+ [Smart Health Agent](https://github.com/jayrodge/ai-agents/tree/main/smart_health_agent)（多智能体健康服务）  
基于 LangGraph 的轻量级项目、结构清晰、实现一整套健康服务链路。   
user 提出健康查询 → 意图识别 agent → 触发后续的指标监测、数据解析、异常提醒、建议生成 agent → 最后串起来反馈给用户。 每个 agent 各司其职，用 memory 和 routing 串起整个链路，很简单的方式实现了一个轻量版健康助手流水线。你要做宠物版、老年版、员工健康监测版，换 agent 就行，套娃一样扩。



## 更多代码资源
+ LangGraph 官方 repo + examples（Customer Support, Agentic RAG, Quickstart）→ [**GitHub**](https://github.com/langchain-ai/langgraph/tree/main/examples)
+ 精选项目列表 [Awesome LangGraph](https://github.com/von-development/awesome-LangGraph)
+ 社区模板（FastAPI + LangGraph production template）可直接拿来做 demo。
    - [https://github.com/wassim249/fastapi-langgraph-agent-production-ready-template](https://github.com/wassim249/fastapi-langgraph-agent-production-ready-template) 一个用于构建集成LangGraph的AI代理应用程序的生产就绪FastAPI模板。
    - [Full toolkit for running an AI agent service built with LangGraph, FastAPI and Streamlit](https://github.com/JoshuaC215/agent-service-toolkit) 一个使用LangGraph、FastAPI和Streamlit构建的AI代理服务完整工具包
+ [Deep Agents（LangChain 深度 Agent 工具包）](https://github.com/langchain-ai/deepagents)：基于LangGraph支持复杂长远任务的深度AI代理，支持多工具调用、子代理任务分解及虚拟文件系统，提升任务规划与执行能力。 提供完整示例涵盖深度调研型代理，设计理念源自 Claude Code



## 常见错误和陷阱
1. **把所有逻辑塞进一个超长 prompt** → 容易出错且不可控。LangGraph 就是为了解耦。[LangChain 文档](https://docs.langchain.com/oss/python/langgraph/thinking-in-langgraph?utm_source=chatgpt.com)
2. **检索（embedding）质量差** → 检索差，RAG 就没用。一定要调好 chunk size、embedding model。
3. **忽视人工评估** → 自动指标不够，人工标注是必须的。
4. **工具接口不稳定 / 无错误处理** → 在 Node 加上超时和异常处理。LangGraph 支持 checkpointers/interrupts 用来处理长流程。[LangChain AI](https://langchain-ai.github.io/langgraph/tutorials/customer-support/customer-support/?utm_source=chatgpt.com)


