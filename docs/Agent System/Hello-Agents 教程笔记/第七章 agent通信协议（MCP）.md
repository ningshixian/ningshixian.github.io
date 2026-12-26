# 第七章 agent通信协议（MCP）

> `Datawhale` [第十章 智能体通信协议](https://datawhalechina.github.io/hello-agents/#/./chapter10/%E7%AC%AC%E5%8D%81%E7%AB%A0%20%E6%99%BA%E8%83%BD%E4%BD%93%E9%80%9A%E4%BF%A1%E5%8D%8F%E8%AE%AE)
>
> [100行代码讲透MCP原理](https://mp.weixin.qq.com/s/UM6PwoBGhRGvJbvUYggObw)
>

## [智能体通信协议基础](https://datawhalechina.github.io/hello-agents/#/./chapter10/%E7%AC%AC%E5%8D%81%E7%AB%A0%20%E6%99%BA%E8%83%BD%E4%BD%93%E9%80%9A%E4%BF%A1%E5%8D%8F%E8%AE%AE?id=_101-%e6%99%ba%e8%83%bd%e4%bd%93%e9%80%9a%e4%bf%a1%e5%8d%8f%e8%ae%ae%e5%9f%ba%e7%a1%80)
### [为何需要通信协议](https://datawhalechina.github.io/hello-agents/#/./chapter10/%E7%AC%AC%E5%8D%81%E7%AB%A0%20%E6%99%BA%E8%83%BD%E4%BD%93%E9%80%9A%E4%BF%A1%E5%8D%8F%E8%AE%AE?id=_1011-%e4%b8%ba%e4%bd%95%e9%9c%80%e8%a6%81%e9%80%9a%e4%bf%a1%e5%8d%8f%e8%ae%ae)
智能体工作得很好，但它面临着三个根本性的限制。首先是**工具集成的困境**：每当需要访问新的外部服务（如 GitHub API、数据库、文件系统），我们都必须编写专门的 Tool 类。这不仅工作量大，而且不同开发者编写的工具无法互相兼容。其次是**能力扩展的瓶颈**：智能体的能力被限制在预先定义的工具集内，无法动态发现和使用新的服务。最后是**协作的缺失**：当任务复杂到需要多个专业智能体协作时（如研究员+撰写员+编辑），我们只能通过手动编排来协调它们的工作。

让我们通过一个更具体的例子来理解这些限制。假设你要构建一个智能研究助手，它需要：

```python
# 传统方式：手动集成每个服务
class GitHubTool(BaseTool):
    """需要手写GitHub API适配器"""
    def run(self, repo_url):
        # 大量的API调用代码...
        pass

class DatabaseTool(BaseTool):
    """需要手写数据库适配器"""
    def run(self, query):
        # 数据库连接和查询代码...
        pass

class WeatherTool(BaseTool):
    """需要手写天气API适配器"""
    def run(self, location):
        # 天气API调用代码...
        pass

# 每个新服务都需要重复这个过程
agent.add_tool(GitHubTool())
agent.add_tool(DatabaseTool())
agent.add_tool(WeatherTool())
```

这种方式存在明显的问题：代码重复（每个工具都要处理 HTTP 请求、错误处理、认证等），难以维护（API 变更需要修改所有相关工具），无法复用（其他开发者的工具无法直接使用），扩展性差（添加新服务需要大量编码工作）。

**通信协议的核心价值**正是解决这些问题。它提供了一套标准化的接口规范，让智能体能够以统一的方式访问各种外部服务，而无需为每个服务编写专门的适配器。这就像互联网的 TCP/IP 协议，它让不同的设备能够相互通信，而不需要为每种设备编写专门的通信代码。

有了通信协议，上面的代码可以简化为：

```python
from hello_agents.tools import MCPTool

# 连接到MCP服务器，自动获得所有工具
mcp_tool = MCPTool()  # 内置服务器提供基础工具

# 或者连接到专业的MCP服务器
github_mcp = MCPTool(server_command=["npx", "-y", "@modelcontextprotocol/server-github"])
database_mcp = MCPTool(server_command=["python", "database_mcp_server.py"])

# 智能体自动获得所有能力，无需手写适配器
agent.add_tool(mcp_tool)
agent.add_tool(github_mcp)
agent.add_tool(database_mcp)
```

通信协议带来的改变是根本性的：**标准化接口**让不同服务提供统一的访问方式，**互操作性**使得不同开发者的工具可以无缝集成，**动态发现**允许智能体在运行时发现新的服务和能力，**可扩展性**让系统能够轻松添加新的功能模块。



### MCP：智能体与工具的桥梁
MCP（Model Context Protocol）由 Anthropic 团队提出<sup>[1]</sup>，其核心设计理念是**标准化智能体与外部工具/资源的通信方式**。想象一下，你的智能体需要访问文件系统、数据库、GitHub、Slack 等各种服务。传统做法是为每个服务编写专门的适配器，这不仅工作量大，而且难以维护。MCP 通过定义统一的协议规范，让所有服务都能以相同的方式被访问。正如 USB-C 提供了一种标准化的方式将设备连接到各种外围设备和配件一样，MCP 也提供了一种标准化的方式将 AI 模型连接到不同的数据源和工具。

![](../img/6c01f9bf6b70785a.png)

MCP 的设计哲学是"上下文共享"。它不仅仅是一个 RPC（远程过程调用）协议，更重要的是它允许智能体和工具之间共享丰富的上下文信息。如图 10.1 所示，当智能体访问一个代码仓库时，MCP 服务器不仅能提供文件内容，还能提供代码结构、依赖关系、提交历史等上下文信息，让智能体能够做出更智能的决策。

![图 10.1 MCP 设计思想](../img/57da4fe92baddb14.png)

### [HelloAgents 通信协议架构设计](https://datawhalechina.github.io/hello-agents/#/./chapter10/%E7%AC%AC%E5%8D%81%E7%AB%A0%20%E6%99%BA%E8%83%BD%E4%BD%93%E9%80%9A%E4%BF%A1%E5%8D%8F%E8%AE%AE?id=_1013-helloagents-%e9%80%9a%e4%bf%a1%e5%8d%8f%e8%ae%ae%e6%9e%b6%e6%9e%84%e8%ae%be%e8%ae%a1)
如图 10.4 所示，HelloAgents 的通信协议架构采用三层设计，从底层到上层分别是：协议实现层、工具封装层和智能体集成层。

![图 10.4 HelloAgents 通信协议设计](../img/91c9c147a9af7d72.png)

**（1）协议实现层**：这一层包含了三种协议的具体实现。MCP 基于 FastMCP 库实现，提供客户端和服务器功能；A2A 基于 Google 官方的 a2a-sdk 实现；ANP 是我们自研的轻量级实现，提供服务发现和网络管理功能，当然目前也有官方的[实现](https://github.com/agent-network-protocol/AgentConnect)，考虑到后期的迭代，因此这里只做概念的模拟。

**（2）工具封装层**：这一层将协议实现封装成统一的 Tool 接口。MCPTool、A2ATool 和 ANPTool 都继承自 BaseTool，提供一致的`<font style="color:rgb(233, 105, 0);background-color:rgb(248, 248, 248);">run()</font>`方法。这种设计让智能体能够以相同的方式使用不同的协议。

**（3）智能体集成层**：这一层是智能体与协议的集成点。所有的智能体（ReActAgent、SimpleAgent 等）都通过 Tool System 来使用协议工具，无需关心底层的协议细节。



## [MCP 协议实战](https://datawhalechina.github.io/hello-agents/#/./chapter10/%E7%AC%AC%E5%8D%81%E7%AB%A0%20%E6%99%BA%E8%83%BD%E4%BD%93%E9%80%9A%E4%BF%A1%E5%8D%8F%E8%AE%AE?id=_102-mcp-%e5%8d%8f%e8%ae%ae%e5%ae%9e%e6%88%98)
对于这一章的内容，主要是应用为主，学习目标是能拥有在自己项目中应用协议的能力。并且协议目前发展处于早期，所以无需花费太多精力去造轮子。在开始实战之前，让我们先准备好开发环境：

```python
# 安装HelloAgents框架（第10章版本）
pip install "hello-agents[protocol]==0.2.2"

# 安装NodeJS, 可以参考Additional-Chapter中的文档
```

### [MCP 协议概念介绍](https://datawhalechina.github.io/hello-agents/#/./chapter10/%E7%AC%AC%E5%8D%81%E7%AB%A0%20%E6%99%BA%E8%83%BD%E4%BD%93%E9%80%9A%E4%BF%A1%E5%8D%8F%E8%AE%AE?id=_1021-mcp-%e5%8d%8f%e8%ae%ae%e6%a6%82%e5%bf%b5%e4%bb%8b%e7%bb%8d)
**（1）MCP：智能体的"USB-C"**

想象一下，你的智能体可能需要同时做很多事情，例如：

+ 读取本地文件系统的文档
+ 查询 PostgreSQL 数据库
+ 搜索 GitHub 上的代码
+ 发送 Slack 消息
+ 访问 Google Drive

传统方式下，你需要为每个服务编写适配器代码，处理不同的 API、认证方式、错误处理等。这不仅工作量大，而且难以维护。更重要的是，不同 LLM 平台的 function call 实现差异巨大，切换模型时需要重写大量代码。

MCP 的出现改变了这一切。它就像 USB-C 统一了各种设备的连接方式一样，**MCP 统一了智能体与外部工具的交互方式**。无论你使用 Claude、GPT 还是其他模型，只要它们支持 MCP 协议，就能无缝访问相同的工具和资源。

**（2）MCP 架构**

**MCP 协议采用 Host、Client、Servers 三层架构设计**，让我们通过图 10.5 的场景来理解这些组件如何协同工作。

假设你正在使用 Claude Desktop 询问："我桌面上有哪些文档？"

![图 10.5 MCP 案例演示](../img/5701f8ac8aed67db.png)

**三层架构的职责：**

1. **Host（宿主层）**：Claude Desktop 作为 Host，负责接收用户提问并与 Claude 模型交互。Host 是用户直接交互的界面，它管理整个对话流程。
2. **Client（客户端层）**：当 Claude 模型决定需要访问文件系统时，Host 中内置的 MCP Client 被激活。Client 负责与适当的 MCP Server 建立连接，发送请求并接收响应。
3. **Server（服务器层）**：文件系统 MCP Server 被调用，执行实际的文件扫描操作，访问桌面目录，并返回找到的文档列表。

**完整的交互流程：**_用户问题 → Claude Desktop(Host) → Claude 模型分析 → 需要文件信息 → MCP Client 连接 → 文件系统 MCP Server → 执行操作 → 返回结果 → Claude 生成回答 → 显示在 Claude Desktop 上_

这种架构设计的优势在于**关注点分离**：<mark>Host 专注于用户体验，Client 专注于协议通信，Server 专注于具体功能实现。开发者只需专注于开发对应的 MCP Server，无需关心 Host 和 Client 的实现细节。</mark>



**（3）MCP 的核心能力**

如表 10.2 所示，MCP 协议提供了三大核心能力，构成完整的工具访问框架：

![表 10.2 MCP 核心能力](../img/c3a49ad38317db50.png)

这三种能力的区别在于：**Tools 是主动的**（执行操作），**Resources 是被动的**（提供数据），**Prompts 是指导性的**（提供模板）。

**（4）MCP 的工作流程**

让我们通过一个具体例子来理解 MCP 的完整工作流程，如图 10.6 所示：

![图 10.6 MCP 案例演示](../img/47482bc38f3e3508.png)

一个关键问题是：**Claude（或其他 LLM）是如何决定使用哪些工具的？**

当用户提出问题时，完整的工具选择流程如下：

1. **工具发现阶段**：MCP Client 连接到 Server 后，首先调用`<font style="color:rgb(233, 105, 0);background-color:rgb(248, 248, 248);">list_tools()</font>`获取所有可用工具的描述信息（包括工具名称、功能说明、参数定义）
2. **上下文构建**：Client 将工具列表转换为 LLM 能理解的格式，添加到系统提示词中。例如：

```python
你可以使用以下工具：
- read_file(path: str): 读取指定路径的文件内容
- search_code(query: str, language: str): 在代码库中搜索
```

3. **模型推理**：LLM 分析用户问题和可用工具，决定是否需要调用工具以及调用哪个工具。这个决策基于工具的描述和当前对话上下文
4. **工具执行**：如果 LLM 决定使用工具，Client 通过 MCP Server 执行所选工具，获取结果
5. **结果整合**：工具执行结果被送回给 LLM，LLM 结合结果生成最终回答

这个过程是**完全自动化**的，LLM 会根据工具描述的质量来决定是否使用以及如何使用工具。因此，编写清晰、准确的工具描述至关重要。

**（5）<mark>MCP 与 Function Calling 的差异</mark>**

很多开发者会问：**我已经在用 Function Calling 了，为什么还需要 MCP？** 让我们通过表 10.3 来理解它们的区别。

![表 10.3 Function Calling 与 MCP 对比](../img/c018b292e5a756b1.png)

这里我们以智能体需要访问 GitHub 仓库和本地文件系统为例子来详细对比同一个任务的两种实现

**方式 1：使用 Function Calling**

```python
# 步骤1：为每个LLM提供商定义函数
# OpenAI格式
openai_tools = [
    {
        "type": "function",
        "function": {
            "name": "search_github",
            "description": "搜索GitHub仓库",
            "parameters": {
                "type": "object",
                "properties": {
                    "query": {"type": "string", "description": "搜索关键词"}
                },
                "required": ["query"]
            }
        }
    }
]

# Claude格式
claude_tools = [
    {
        "name": "search_github",
        "description": "搜索GitHub仓库",
        "input_schema": {  # 注意：不是parameters
            "type": "object",
            "properties": {
                "query": {"type": "string", "description": "搜索关键词"}
            },
            "required": ["query"]
        }
    }
]

# 步骤2：自己实现工具函数
def search_github(query):
    import requests
    response = requests.get(
        "https://api.github.com/search/repositories",
        params={"q": query}
    )
    return response.json()

# 步骤3：处理不同模型的响应格式
# OpenAI的响应
if response.choices[0].message.tool_calls:
    tool_call = response.choices[0].message.tool_calls[0]
    result = search_github(**json.loads(tool_call.function.arguments))

# Claude的响应
if response.content[0].type == "tool_use":
    tool_use = response.content[0]
    result = search_github(**tool_use.input)
```

**方式 2：使用 MCP**

```python
from hello_agents.protocols import MCPClient

# 步骤1：连接到社区提供的MCP服务器（无需自己实现）
github_client = MCPClient([
    "npx", "-y", "@modelcontextprotocol/server-github"
])

fs_client = MCPClient([
    "npx", "-y", "@modelcontextprotocol/server-filesystem", "."
])

# 步骤2：统一的调用方式（与模型无关）
async with github_client:
    # 自动发现工具
    tools = await github_client.list_tools()

    # 调用工具（标准化接口）
    result = await github_client.call_tool(
        "search_repositories",
        {"query": "AI agents"}
    )

# 步骤3：任何支持MCP的模型都能使用
# OpenAI、Claude、Llama等都使用相同的MCP客户端
```

首先需要明确的是，Function Calling 与 MCP 并非竞争关系，而是相辅相成的。Function Calling 是大语言模型的一项核心能力，它体现了模型内在的智能，使模型能够理解何时需要调用函数，并精准生成相应的调用参数。相对地，MCP 则扮演着基础设施协议的角色，它在工程层面解决了工具与模型如何连接的问题，通过标准化的方式来描述和调用工具。

我们可以用一个简单的类比来理解：<mark>Function Calling 相当于你学会了“如何打电话”这项技能，包括何时拨号、如何与对方沟通、何时挂断。而 MCP 则是那个全球统一的“电话通信标准”，确保了任何一部电话都能顺利地拨通另一部。</mark>

了解了它们之间的互补关系后，我们接下来看看如何在 HelloAgents 中使用 MCP 协议。



### [使用 MCP 客户端](https://datawhalechina.github.io/hello-agents/#/./chapter10/%E7%AC%AC%E5%8D%81%E7%AB%A0%20%E6%99%BA%E8%83%BD%E4%BD%93%E9%80%9A%E4%BF%A1%E5%8D%8F%E8%AE%AE?id=_1022-%e4%bd%bf%e7%94%a8-mcp-%e5%ae%a2%e6%88%b7%e7%ab%af)
HelloAgents 基于 FastMCP 2.0 实现了完整的 MCP 客户端功能。我们提供了异步和同步两种 API，以适应不同的使用场景。对于大多数应用，推荐使用异步 API，它能更好地处理并发请求和长时间运行的操作。下面我们将提供一个拆解的操作演示。

**（1）连接到 MCP 服务器**

MCP 客户端支持多种连接方式，最常用的是 Stdio 模式（通过标准输入输出与本地进程通信）：

```python
import asyncio
from hello_agents.protocols import MCPClient

async def connect_to_server():
    # 方式1：连接到社区提供的文件系统服务器
    # npx会自动下载并运行@modelcontextprotocol/server-filesystem包
    client = MCPClient([
        "npx", "-y",
        "@modelcontextprotocol/server-filesystem",
        "."  # 指定根目录
    ])

    # 使用async with确保连接正确关闭
    async with client:
        # 在这里使用client
        tools = await client.list_tools()
        print(f"可用工具: {[t['name'] for t in tools]}")

    # 方式2：连接到自定义的Python MCP服务器
    client = MCPClient(["python", "my_mcp_server.py"])
    async with client:
        # 使用client...
        pass

# 运行异步函数
asyncio.run(connect_to_server())
```

**（2）发现可用工具**

连接成功后，第一步通常是查询服务器提供了哪些工具：

```python
async def discover_tools():
    client = MCPClient(["npx", "-y", "@modelcontextprotocol/server-filesystem", "."])

    async with client:
        # 获取所有可用工具
        tools = await client.list_tools()

        print(f"服务器提供了 {len(tools)} 个工具：")
        for tool in tools:
            print(f"\n工具名称: {tool['name']}")
            print(f"描述: {tool.get('description', '无描述')}")

            # 打印参数信息
            if 'inputSchema' in tool:
                schema = tool['inputSchema']
                if 'properties' in schema:
                    print("参数:")
                    for param_name, param_info in schema['properties'].items():
                        param_type = param_info.get('type', 'any')
                        param_desc = param_info.get('description', '')
                        print(f"  - {param_name} ({param_type}): {param_desc}")

asyncio.run(discover_tools())

# 输出示例：
# 服务器提供了 5 个工具：
#
# 工具名称: read_file
# 描述: 读取文件内容
# 参数:
#   - path (string): 文件路径
#
# 工具名称: write_file
# 描述: 写入文件内容
# 参数:
#   - path (string): 文件路径
#   - content (string): 文件内容
```

**（3）调用工具**

调用工具时，只需提供工具名称和符合 JSON Schema 的参数：

```python
async def use_tools():
    client = MCPClient(["npx", "-y", "@modelcontextprotocol/server-filesystem", "."])

    async with client:
        # 读取文件
        result = await client.call_tool("read_file", {"path": "my_README.md"})
        print(f"文件内容：\n{result}")

        # 列出目录
        result = await client.call_tool("list_directory", {"path": "."})
        print(f"当前目录文件：{result}")

        # 写入文件
        result = await client.call_tool("write_file", {
            "path": "output.txt",
            "content": "Hello from MCP!"
        })
        print(f"写入结果：{result}")

asyncio.run(use_tools())
```

在这里提供一种更为安全的方式来调用 MCP 服务，可供参考：

```python
async def safe_tool_call():
    client = MCPClient(["npx", "-y", "@modelcontextprotocol/server-filesystem", "."])

    async with client:
        try:
            # 尝试读取可能不存在的文件
            result = await client.call_tool("read_file", {"path": "nonexistent.txt"})
            print(result)
        except Exception as e:
            print(f"工具调用失败: {e}")
            # 可以选择重试、使用默认值或向用户报告错误

asyncio.run(safe_tool_call())
```

**（4）访问资源**

除了工具，MCP 服务器还可以提供资源（Resources）：

```python
# 列出可用资源
resources = client.list_resources()
print(f"可用资源：{[r['uri'] for r in resources]}")

# 读取资源
resource_content = client.read_resource("file:///path/to/resource")
print(f"资源内容：{resource_content}")
```

**（5）使用提示模板**

MCP 服务器可以提供预定义的提示模板（Prompts）：

```python
# 列出可用提示
prompts = client.list_prompts()
print(f"可用提示：{[p['name'] for p in prompts]}")

# 获取提示内容
prompt = client.get_prompt("code_review", {"language": "python"})
print(f"提示内容：{prompt}")
```

**（6）完整示例：使用 GitHub MCP 服务**

让我们通过一个完整的例子来看如何使用社区提供的 GitHub MCP 服务，我们将采用封装好的 MCP Tools 来：

```python
"""
GitHub MCP 服务示例

注意：需要设置环境变量
    Windows: $env:GITHUB_PERSONAL_ACCESS_TOKEN="your_token_here"
    Linux/macOS: export GITHUB_PERSONAL_ACCESS_TOKEN="your_token_here"
"""

from hello_agents.tools import MCPTool

# 创建 GitHub MCP 工具
github_tool = MCPTool(
    server_command=["npx", "-y", "@modelcontextprotocol/server-github"]
)

# 1. 列出可用工具
print("📋 可用工具：")
result = github_tool.run({"action": "list_tools"})
print(result)

# 2. 搜索仓库
print("\n🔍 搜索仓库：")
result = github_tool.run({
    "action": "call_tool",
    "tool_name": "search_repositories",
    "arguments": {
        "query": "AI agents language:python",
        "page": 1,
        "perPage": 3
    }
})
print(result)
```

  


### [MCP 传输方式详解](https://datawhalechina.github.io/hello-agents/#/./chapter10/%E7%AC%AC%E5%8D%81%E7%AB%A0%20%E6%99%BA%E8%83%BD%E4%BD%93%E9%80%9A%E4%BF%A1%E5%8D%8F%E8%AE%AE?id=_1023-mcp-%e4%bc%a0%e8%be%93%e6%96%b9%e5%bc%8f%e8%af%a6%e8%a7%a3)
MCP 协议的一个重要特性是**传输层无关性**（Transport Agnostic）。这意味着 MCP 协议本身不依赖于特定的传输方式，可以在不同的通信通道上运行。HelloAgents 基于 FastMCP 2.0，提供了完整的传输方式支持，让你可以根据实际场景选择最合适的传输模式。

**（1）传输方式概览**

HelloAgents 的`<font style="color:rgb(233, 105, 0);background-color:rgb(248, 248, 248);">MCPClient</font>`支持五种传输方式，每种都有不同的使用场景，如表 10.4 所示：

![表 10.4 MCP 传输方式对比](../img/93d6ae493022b93d.png)



### [MCP 社区生态](https://datawhalechina.github.io/hello-agents/#/./chapter10/%E7%AC%AC%E5%8D%81%E7%AB%A0%20%E6%99%BA%E8%83%BD%E4%BD%93%E9%80%9A%E4%BF%A1%E5%8D%8F%E8%AE%AE?id=_1025-mcp-%e7%a4%be%e5%8c%ba%e7%94%9f%e6%80%81)
MCP 协议的一个巨大优势是**丰富的社区生态**。Anthropic 和社区开发者已经创建了大量现成的 MCP 服务器，涵盖文件系统、数据库、API 服务等各种场景。这意味着你不需要从零开始编写工具适配器，可以直接使用这些经过验证的服务器。

这里给出 MCP 社区的三个资源库：

1. **Awesome MCP Servers** ([https://github.com/punkpeye/awesome-mcp-servers](https://github.com/punkpeye/awesome-mcp-servers))
    - 社区维护的 MCP 服务器精选列表
    - 包含各种第三方服务器
    - 按功能分类，易于查找
2. **MCP Servers Website** ([https://mcpservers.org/](https://mcpservers.org/))
    - 官方 MCP 服务器目录网站
    - 提供搜索和筛选功能
    - 包含使用说明和示例
3. **Official MCP Servers** ([https://github.com/modelcontextprotocol/servers](https://github.com/modelcontextprotocol/servers))
    - Anthropic 官方维护的服务器
    - 质量最高、文档最完善
    - 包含常用服务的实现



表 10.5 和 10.6 给出常用的官方 MCP 服务器和社区热门 MCP 服务器：

![表 10.5 常用官方 MCP 服务器](../img/701a2170bfe6fd5c.png)

![表 10.6 社区热门 MCP 服务器](../img/7c7175ee48c61ddb.png)



### [创建你的第一个 MCP 服务器](https://datawhalechina.github.io/hello-agents/#/./chapter10/%E7%AC%AC%E5%8D%81%E7%AB%A0%20%E6%99%BA%E8%83%BD%E4%BD%93%E9%80%9A%E4%BF%A1%E5%8D%8F%E8%AE%AE?id=_1051-%e5%88%9b%e5%bb%ba%e4%bd%a0%e7%9a%84%e7%ac%ac%e4%b8%80%e4%b8%aa-mcp-%e6%9c%8d%e5%8a%a1%e5%99%a8)
[10.5 构建自定义 MCP 服务器](https://datawhalechina.github.io/hello-agents/#/./chapter10/%E7%AC%AC%E5%8D%81%E7%AB%A0%20%E6%99%BA%E8%83%BD%E4%BD%93%E9%80%9A%E4%BF%A1%E5%8D%8F%E8%AE%AE?id=_105-%e6%9e%84%e5%bb%ba%e8%87%aa%e5%ae%9a%e4%b9%89-mcp-%e6%9c%8d%e5%8a%a1%e5%99%a8)



## 为什么要为AI代理和基于LLM的应用程序采用MCP？
答：直接给工具配备AI助手并非不可行，只是对于由多个执行不同任务（如读取和回复邮件、网页数据抓取、财务分析、获取实时天气信息等）的多代理构成的AI代理系统而言，管理起来会变得异常复杂。

### 具有工具集成的AI代理
![](../img/7efe994170d4176a.png)

在上图中，三个外部工具连接到LLM。如果工具数量增加到100多个，管理和保障它们的安全会让人焦头烂额。改进方法是通过MCP注册表访问同样多甚至更多的工具，下一部分会详细说明。

### 具有MCP集成的AI代理
![](../img/bf15a2818927337b.png)

在此图中，我们整合了代理系统所需的工具，并通过MCP服务器访问它们，以提供更有凝聚力的用户体验。MCP方法使通过中心位置保护和管理这些工具变得更加容易。

## Function Call vs. MCP
从概念上讲，MCP 和 Function Call 都是为了让 AI 应用能够轻松地调用外部服务，但它们的工作方式有所不同。让我们通过一个具体示例——访问 Google Translate API——的工作流程来了解这两种方法的区别。

| ** ** | Function Call | **MCP** |
| :--- | :--- | :--- |
| 对 AI 应用程序（配置）的先验知识 | **<mark>确切的函数名称和参数</mark>** | **<mark>MCP 服务器地址</mark>** |
| AI 应用程序可以使用的功能 | 静态，仅预配置功能 | **<mark>动态的</mark>**，MCP 服务器通过`<font style="color:rgb(51, 51, 51);">list_tools</font>`接口暴露的所有功能 |
| 灵活性 | low | high |
| token 消费 | low | high。构建提示时，可能会包含太多函数描述 |


### Function Call
![图：访问 Google 翻译的函数调用工作流程。](../img/4cefcbf56f5316c4.png)

步骤：

1. AI app：`**<font style="color:rgb(0, 0, 0);background-color:rgb(255, 255, 0);">build prompt</font>**`，包括提示中的 Google 翻译 API `**<font style="color:rgb(0, 0, 0);background-color:rgb(255, 255, 0);">function information</font>**`；
2. AI app：`**<font style="color:rgb(0, 0, 0);background-color:rgb(255, 255, 0);">call LLM with the prompt</font>**`；
3. LLM：模型响应，包括`**<font style="color:rgb(0, 0, 0);background-color:rgb(255, 255, 0);">selected function</font>**`;
4. AI app：使用（HTTP/HTTPS）`**<font style="color:rgb(0, 0, 0);background-color:rgb(255, 255, 0);">calling into the Google Translate API</font>**`；

### MCP
MCP 的情况相同：

![图：访问 Google 翻译的 MCP 工作流程。](../img/388921cde7414c31.png)

步骤：

1. AI app: `**<font style="color:rgb(0, 0, 0);background-color:rgb(255, 255, 0);">init MCP client with the MCP server address</font>**` of Google Translate service;
2. MCP client: get the capabilities of Google Translate MCP server via MCP server’s built-in `**<font style="color:rgb(0, 0, 0);background-color:rgb(255, 255, 0);">list_tools</font>**` API;
3. AI app: `**<font style="color:rgb(0, 0, 0);background-color:rgb(255, 255, 0);">build prompt</font>**`, include all the `**<font style="color:rgb(0, 0, 0);background-color:rgb(255, 255, 0);">function information</font>**` of the Google Translate API (got from step 2) in the prompt;
4. AI app: `**<font style="color:rgb(0, 0, 0);background-color:rgb(255, 255, 0);">call LLM with the prompt</font>**`;
5. LLM: model response, with the `**<font style="color:rgb(0, 0, 0);background-color:rgb(255, 255, 0);">selected function</font>**` included;
6. AI app: `**<font style="color:rgb(0, 0, 0);background-color:rgb(255, 255, 0);">calling into the proper Google Translate API</font>**` with MCP.



## MCP服务器的种类
![](../img/d780c4b8fa967198.png)

Anthropic的MCP规范定义了两种服务器类型，方便为代理和AI项目添加工具：

+ **服务器发送事件（SSE）**：通过HTTP协议连接远程服务。
+ **STDIO**：支持通过标准输入/输出执行本地命令和通信。

构建AI应用时选用的框架，会提供连接这些服务器所需的类。



## MCP 框架
[https://github.com/punkpeye/awesome-mcp-servers](https://github.com/punkpeye/awesome-mcp-servers)

| 工具描述 | 链接 |
| --- | --- |
| **MCPServers：已经集成了不少的大模型可用SDK** | [**https://github.com/modelcontextprotocol/servers**](https://github.com/modelcontextprotocol/servers) |
| PPL-MCP：Perplexity推出的MCP Server | [https://github.com/ppl-ai/modelcontextprotocol](https://github.com/ppl-ai/modelcontextprotocol) |
| Microsoft-MCP：微软推出的MCP | [https://learn.microsoft.com/en-us/microsoft-copilot-studio/agent-extend-action-mcp](https://learn.microsoft.com/en-us/microsoft-copilot-studio/agent-extend-action-mcp) |
| Composio: 已集成100+ MCP Tools | [https://github.com/ComposioHQ/composio](https://github.com/ComposioHQ/composio) |
| MCP-playwright: 网页UI交互的MCP Tool | [https://github.com/executeautomation/mcp-playwright](https://github.com/executeautomation/mcp-playwright) |
| Desktop-MCP：和电脑文件、桌面交互的MCP | [https://desktopcommander.app/](https://desktopcommander.app/) |
| Browser-use:适配Langchain,基于playwright的web use 框架 | [https://github.com/browser-use/browser-use](https://github.com/browser-use/browser-use) |




6大MCP资源库！

+ ** **[**https://mcp.so/servers**](https://link.zhihu.com/?target=https%3A//mcp.so/servers)** 已经收录了接近 7000 个 MCP Server 了**
+  [https://smithery.ai/](https://link.zhihu.com/?target=https%3A//smithery.ai/) 新手友好，一键安装！
+ [https://www.pulsemcp.com/](https://www.pulsemcp.com/) 不仅收录了大量的 MCP Server（数量也很可观，3582+），而且还有一个独特的版块叫做“MCP Clients”，专门整理了目前支持 MCP 协议的 AI 工具（比如 Cursor、Claude 桌面版、Continue 等）。
+ [github.com/modelcontextprotocol](https://link.zhihu.com/?target=https%3A//github.com/modelcontextprotocol/servers) 最权威、最官方的 MCP 资源，那还得是 MCP 协议提出者 [Anthropic](https://zhida.zhihu.com/search?content_id=256347202&content_type=Article&match_order=1&q=Anthropic&zhida_source=entity)（也就是开发 Claude 的那家公司）自己在 GitHub 上维护的这个官方仓库。
+ [mcpservers.org/](https://link.zhihu.com/?target=https%3A//mcpservers.org/) 界面非常简洁，收录的 MCP Server 数量可能不算最多，但感觉都是经过一定筛选的，更像是一个精选列表。
