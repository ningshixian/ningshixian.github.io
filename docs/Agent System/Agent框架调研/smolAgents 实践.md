# smolAgents 实践

## HuggingFace smolagents
HuggingFace于2024年12月31日发布了一款全新的AI代理框架SmolAgents，这是一个极简但功能强大的AI Agents库，可以让开发者用最少的代码快速构建智能代理系统。https://huggingface.co/learn/agents-course/unit1/what-are-agents



> _An Agent is a system that leverages an AI model to interact with its environment in order to achieve a user-defined objective. It combines reasoning, planning, and the execution of actions (often via external tools) to fulfill tasks._
>

## Thought-Action-Observation Cycle
Agents work in a continuous cycle of: thinking (Thought) → acting (Act) and observing (Observe).

![](../img/783b9ceadac0afb0.gif)

## 使用 smolagents 创建第一个Agent
> https://huggingface.co/learn/agents-course/unit1/tutorial
>
> https://huggingface.co/spaces/ningshixian/First_agent_template
>

In short, `smolagents` is a library that focuses on codeAgent, a kind of agent that performs “Actions” through code blocks, and then “Observes” results by executing the code.

1. It uses `[<u>Qwen/Qwen2.5-Coder-32B-Instruct</u>](https://huggingface.co/Qwen/Qwen2.5-Coder-32B-Instruct)` as the LLM engine
2. smolagents 提供了一些默认工具`default_tools`，也可利用`load_tool`_Import tool from Hub_，亦或通过`@tool`自定义工具函数

![](../img/a9338acc4196cbb4.png)

## smolagents 核心优势
`smolagents` 强调简单直接、以代码为中心的设计，尽量减少抽象。

+ 安全的Python解释器和E2B沙箱环境
+ 原生支持工具调用功能
+ 支持多种LLM模型集成（[ollama](https://zhida.zhihu.com/search?content_id=252305653&content_type=Article&match_order=1&q=ollama&zhida_source=entity)、ChatGPT、Claude等）
+ 支持搜索引擎等实用工具集成
+ 支持自定义工具开发
+ 通过CodeAgent类实现直观高效的代码形式工具调用，也支持使用 ToolCallingAgent 执行基于 JSON 的工具调用
+ 支持Python代码直接执行工具函数
+ 可通过[Hugging Face](https://zhida.zhihu.com/search?content_id=252305653&content_type=Article&match_order=1&q=Hugging+Face&zhida_source=entity) Hub轻松共享和加载工具

## 使用[smolagents](https://github.com/huggingface/smolagents)构建Agent
https://huggingface.co/spaces/ningshixian/nsx_agent

![](../img/3d4eef0f7f9eaf8a.png)

### CodeAgent 工作原理
CodeAgent 使用的 ReAct 模式，包括迭代推理和代码执行。

`additional_authorized_imports` 导入 python 其他三方包

It cycles through writing internal thoughts, generating Python code, executing the code, and logging the results until it arrives at a final answer

![](../img/68430958f51a5d46.png)

**ToolCallingAgent** outputs JSON instructions specifying tool calls and arguments, which get parsed and executed

```python
from smolagents import ToolCallingAgent, DuckDuckGoSearchTool
from smolagents import InferenceClientModel, OpenAIServerModel
# from smolagents import HfApiModel  # smolagents库旧版本中的类名

model = OpenAIServerModel(
    model_id=model_id,
    api_key=api_key, 
    api_base=api_base
)

agent = ToolCallingAgent(tools=[DuckDuckGoSearchTool()], model=model)
agent.run("Search for the best music recommendations for a party at the Wayne's mansion.")
```

### Inference LLM 选型
```plain
available_inferences = ["hf_api", "hf_api_provider", "transformers", "ollama", "litellm", "openai"]
chosen_inference = "hf_api"
# Hugging Face's [Inference API]，默认是`"Qwen/Qwen2.5-Coder-32B-Instruct"`
```

### Tools
In `smolagents`, 有两种自定义 tools 的方式:

1. Using the `**@tool**` decorator for simple function-based tools
2. Creating a subclass of `**Tool**` for more complex functionality

此外，也可以直接 **Importing a Hugging Face Space as a Tool**

```plain
from smolagents import Tool
#Loaded as API: https://black-forest-labs-flux-1-schnell.hf.space
image_generation_tool = Tool.from_space(
    "black-forest-labs/FLUX.1-schnell",
    name="image_generator",
    description="Generate an image from a prompt"
)
```

**The **[**<u>default toolbox</u>**](https://huggingface.co/docs/smolagents/guided_tour?build-a-tool=Decorate+a+function+with+%40tool#default-toolbox)** includes:**

https://github.com/huggingface/smolagents/blob/main/src/smolagents/default_tools.py

+ PythonInterpreterTool：在安全环境中运行 LLM 生成的 Python 代码
+ FinalAnswerTool：输出最终答案
+ UserInputTool：Asks for user's input on a specific question
+ DuckDuckGoSearchTool：使用 DuckDuckGo 执行网络搜索。
+ GoogleSearchTool：使用 谷歌 执行网络搜索，返回 top 结果
+ VisitWebpageTool：访问制定 URL 网页，并将其内容读取为 markdown 字符串。使用它来浏览网页
+ SpeechToTextTool: 基于 Whisper-Turbo 将音频转录为文本。

### [Agentic RAG](https://huggingface.co/learn/agents-course/unit2/smolagents/retrieval_agents)
传统的 RAG 的两个主要限制：

1. 只能使用单一知识源
2. 一次性检索，不支持多步骤迭代搜索
    1. 缺乏推理和验证能力，没有来自 LLM 的任何反馈循环；
    2. 检索的上下文一旦提供，无法更改和扩展

Agentic RAG 允许系统自主制定搜索查询、评价检索到的结果并执行多个检索步骤以获得更加定制化和全面的输出来解决这些问题。优势在于，

1. 在提供最终答案之前，多步检索代理可以执行多次搜索，使用初始结果去提示后续查询，以收集更多有用的信息；
2. 可以根据查询类型和上下文在可用工具之间进行选择
3. 能够访问多样化的信息源（如网络搜索和本地文档）
4. 结果验证：在将检索到的内容纳入响应之前，可以对其进行相关性和准确性分析

![](../img/cb04483e9dac1707.png)

#### Retrieval Agent
单 Agent 架构

+ 作为简单的路由
+ 可以处理多个知识源
+ 能够使用各种外部工具

```python
from langchain_community.retrievers import BM25Retriever
from smolagents import InferenceClientModel, OpenAIServerModel
# from smolagents import HfApiModel  # smolagents库旧版本中的类名

model = OpenAIServerModel(
    model_id=model_id,
    api_key=api_key, 
    api_base=api_base
)

class RetrieverTool(Tool):
    name = ""
    description = "Uses semantic search to retrieve relevant document."
    inputs = {
        "query": {
            "type": "string",
            "description": "The query to perform. This should be a query related to xxx.",
        }
    }
    output_type = "string"

    def __init__(self, docs, **kwargs):
        super().__init__(**kwargs)
        self.retriever = BM25Retriever.from_documents(
            docs, k=5  # Retrieve the top 5 documents
        )

    def forward(self, query: str) -> str:
        assert isinstance(query, str), "Your search query must be a string"

        docs = self.retriever.invoke(
            query,
        )
        return ...

retriever = RetrieverTool(docs_processed)
agent = CodeAgent(tools=[retriever], model=model)
response = agent.run()
```

#### Multi-Agent
包含一个主控 Agent 和多个专门的检索 Agent

+ 用于浏览互联网的Web 代理。
+ 从知识库中获取信息的检索代理。
+ 用于生成视觉效果的图像生成代理。

```python
model = InferenceClientModel(model_id="Qwen/Qwen2.5-Coder-32B-Instruct", provider="hf-inference")
model2 = InferenceClientModel("deepseek-ai/DeepSeek-R1", provider="together", max_tokens=8096)

web_agent = CodeAgent(
    model=model,
    tools=[
        GoogleSearchTool(provider="serper"),
        VisitWebpageTool(),
        calculate_cargo_travel_time,
    ],
    name="web_agent",
    description="Browses the web to find information",
    verbosity_level=0,
    max_steps=10,
)

manager_agent = CodeAgent(
    model=model2,
    tools=[calculate_cargo_travel_time],
    managed_agents=[web_agent],
    additional_authorized_imports=[
        "geopandas",
        "plotly",
        "shapely",
        "json",
        "pandas",
        "numpy",
    ],
    planning_interval=5,
    verbosity_level=2,
    final_answer_checks=[check_reasoning_and_plot],
    max_steps=15,
)
manager_agent.visualize()
manager_agent.run()
```
