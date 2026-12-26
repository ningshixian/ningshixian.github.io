# ✔DeepAgent 与 Claude Agent SDK

:::info
**Agent Harness**

**智能体工具套件，智能体系统**

:::

当我们谈论 AI Agent 时，大多数开发者想到的是一个简单的工具调用循环：LLM 生成工具调用，执行工具，将结果返回给 LLM，继续下一轮。这种浅层架构在处理简单任务时表现良好，但面对复杂的多步骤工作流时，就会暴露出致命缺陷：无法有效规划、上下文管理混乱、缺乏质量审查机制。



## 为什么关注这两个框架
过去一年，做 Agent 开发的团队普遍经历了一个阶段：自己写规划模块、自己管理工具调用循环、自己处理上下文溢出、自己搭文件读写能力。这些"基础设施"工作占了大量工程时间，却跟业务逻辑无关。

[deepagents](https://github.com/langchain-ai/deepagents)（LangChain 团队）和 [claude-agent-sdk-python](https://github.com/anthropics/claude-agent-sdk-python)（Anthropic 团队）在 2025 年中相继发布，思路一致：**把通用的 Agent 能力内置，开发者只需要关注业务逻辑和工具扩展**。



## 一、与传统 Agent 框架的设计思路差异
### 1.1 传统做法的痛点
此前主流的 Agent 框架（包括早期的 LangChain Agent、AutoGPT、CrewAI 等）基本遵循一个模式：框架提供编排能力，开发者自己组装每一块积木。

+ **规划模块**要自己写: ReAct、Plan-and-Execute、Tree of Thought，选哪个、怎么实现，都是开发者的活
+ **工具调用循环**要自己管: LLM 输出 → 解析 action → 调用工具 → 拼接结果 → 再送给 LLM，每一步都可能出错
+ **上下文管理**要自己做: 对话太长怎么截断、工具返回太大怎么处理、历史消息怎么压缩，全靠各团队自己摸索
+ **文件操作**要自己封装: 读写文件、搜索代码、执行命令，这些跟业务无关的基础工具也得自己造  
结果是大家花了 70% 的时间在搭"脚手架"，只有 30% 的时间在做真正有区分度的业务逻辑。

### 1.2 新一代框架的转变
Deep Agent 和 Claude Agent SDK 的共同转变在于：**不再让开发者从零搭建 Agent 的基础能力，而是直接提供一个已经可以工作的完整 Agent，开发者在此基础上做定制和扩展。**

具体来说，以下能力从"需要开发者实现"变成了"框架内置"：

| 能力 | 传统框架 | Deep Agent / Claude Agent SDK |
| --- | --- | --- |
| 任务规划 | 开发者选型并实现 | 内置 Todo List，Agent 自主规划  |
| 工具调用循环 | 手动编排 | 内置 tool-calling loop，自动多轮执行  |
| 上下文管理 | 手动截断/压缩 | 自动摘要、大结果驱逐  |
| 文件系统操作 | 自行封装工具 | 内置 read/write/edit/glob/grep  |
| 子任务委托 | 自行设计多 Agent 编排 | 内置 SubAgent 机制  |
| 防无限循环 | 自行设置递归限制 | 内置保护机制  |


**换句话说，这两个框架的定位不是"给你一套零件让你拼"，而是"给你一辆已经能开的车，你来决定往哪开、装什么货"。**

→`Agent Harness`

## 二、共性：两个框架内置的 Agent 能力
Deep Agent 和 Claude Agent SDK 在内置能力上的覆盖面相当接近。如果只看"能做什么"，两者的识别度其实差不多。

### 2.1 任务规划
两个框架都内置了 Todo List 工具。Agent 可以自主将复杂任务拆解为子任务，跟踪 `pending → in_progress → completed` 的状态流转。开发者不需要手写 Plan-Execute 模式。

### 2.2 长链路循环调度
"LLM 推理 → 工具调用 → 结果注入 → 再推理"这个循环在两个框架中都已封装为内部机制，支持多轮自动循环直到任务完成，内置防止无限循环的保护。

### 2.3 文件系统操作
两者都将文件操作作为重要组件：

| **操作类型** | **Deep Agent** | **Claude Agent SDK** |
| --- | --- | --- |
| **文件操作** | `<font style="color:rgb(68, 71, 70);">read_file</font>`/ `<font style="color:rgb(68, 71, 70);">write_file</font>`/ `<font style="color:rgb(68, 71, 70);">edit_file</font>` | `<font style="color:rgb(68, 71, 70);">Read</font>`/ `<font style="color:rgb(68, 71, 70);">Write</font>`/ `<font style="color:rgb(68, 71, 70);">Edit</font>` |
| **文件搜索** | `<font style="color:rgb(68, 71, 70);">glob</font>`/ `<font style="color:rgb(68, 71, 70);">grep</font>` | `<font style="color:rgb(68, 71, 70);">Glob</font>`/ `<font style="color:rgb(68, 71, 70);">Grep</font>` |
| **目录浏览** | `<font style="color:rgb(68, 71, 70);">ls</font>` | `<font style="color:rgb(68, 71, 70);">Bash</font>` (ls) 或 `<font style="color:rgb(68, 71, 70);">Glob</font>` |
| **系统命令执行** | `<font style="color:rgb(68, 71, 70);">execute</font>` (依赖沙箱) | `<font style="color:rgb(68, 71, 70);">Bash</font>` |


### 2.4 上下文窗口自动管理
两者都会在对话历史接近模型上下文窗口上限时，自动压缩旧消息。Deep Agent 在到达 85% 容量时触发摘要，Claude Agent SDK 在 CLI 内部自动处理。

### 2.5 SubAgent 委托
两者都支持主 Agent 将子任务委派给独立的SubAgent 执行。SubAgent 拥有独立的上下文空间，执行完毕后将结果压缩返回主 Agent。

> 为什么需要子智能体？
>
> 子智能体解决了上下文膨胀问题，实现任务委托与上下文隔离。当智能体使用大输出工具（如多次 Web 搜索）时，主智能体的上下文会迅速填满中间结果。子智能体通过隔离详细工作，让主智能体只接收最终结果，而非生成该结果的几十次工具调用。
>

### 2.6 能力扩展：Skill 与 MCP
**两者在能力扩展机制上的覆盖面也是接近的**。

+ Deep Agent 支持通过 LangChain Tool（Python 函数）和 MCP Server 扩展能力，同样支持Skill注入
+ Claude Agent SDK 支持通过 `@tool` 装饰器和 MCP Server（Stdio/SSE/HTTP/进程内）扩展能力

两者都支持 MCP 协议，都可以接入外部工具服务。所以在"能不能扩展"这个问题上，它们没有本质差异。差异更多体现在扩展的实现方式和灵活程度上（后面会讨论）。

---

## 三、关键差异
虽然内置能力覆盖面相近，但两个框架在架构设计、开放程度、工程化支持上存在明显分歧。

| **维度** | **Deep Agent** | **Claude Agent SDK** |
| --- | --- | --- |
| **架构设计** | **进程内状态图**，逻辑流转完全透明 | **CLI 子进程**，黑盒化程度较高 |
| **模型支持** | **多厂商/模型无关** | **Claude 系列** (其他模型适配度显著下降) |
| **扩展深度** | **中间件深度介入**推理过程，可干预 Graph | **Hook 机制**，主要用于安全拦截与审计 |
| **可追溯性** | **LangSmith 端到端** + 状态快照 (Snapshot) | **事件流** + 自建审计日志 |
| **状态持久化** | **Checkpointer** 跨实例共享，可查/可改 | **session_id** 恢复上下文，对分布式不友好 |
| **长期记忆** | 内置 **MemoryMiddleware + Store** | 无原生支持，需开发者自行实现 |
| **安全控制** | 工具/沙箱层防护 + **人工审批流** | 多层权限 + Hook + 沙箱 + **文件回滚** |


### 3.1 架构本质
**Deep Agent** 是一个 Python 进程内的状态图（基于 LangGraph）。所有逻辑: LLM 调用、工具执行、状态管理: 都在你的应用进程里运行，状态完全透明可检查。  
**Claude Agent SDK** 是 Claude Code CLI 的编程接口。SDK 启动一个外部子进程，通过 JSON 协议通信。Agent 的核心逻辑在 CLI 进程内部执行，对开发者来说更接近黑盒。

### 3.2 开放性与模型绑定
| **维度** | **Deep Agent (多模型通用型)** | **Claude Agent SDK (原生深度集成型)** |
| --- | --- | --- |
| **支持模型范围** | **全平台兼容**：闭源、开源模型均可 | **独占支持**：仅限 Claude 系列 |
| **SubAgent 模型** | 可混用不同厂商模型 | 仅限于 Sonnet, Opus, Haiku  |
| **架构开放度** | **中间件栈**可任意插拔与重组 | 通过 Options 参数和 Hook 配置 |


Claude Agent SDK 的封闭性是一把双刃剑：一方面意味着对 Claude 模型有更深度的优化（比如原生 prompt caching），另一方面在供应商锁定和灵活性上存在限制。对于有多模型需求或不希望绑定单一供应商的企业，这是一个重要考量。

### 3.3 扩展机制的深度
虽然两者都支持 MCP 和自定义工具，但**扩展的深度不同**。

+ **Deep Agent 的中间件栈**允许开发者深度介入 Agent 的推理过程: 可以在每次 LLM 调用前后修改请求和响应、改写 system prompt、拦截工具结果、注入额外上下文。中间件本身也可以向 Agent 注入新工具。
+ **Claude Agent SDK 的 Hook 系统**在特定事件点（工具调用前/后、用户提交时、停止时）触发回调，主要用于安全拦截和审计。它能做到"允许或拒绝某个操作"，但无法像中间件那样改写 Agent 的推理链路。

### 3.4 可追溯性与可观测性
这是 Deep Agent 明显更强的领域。

**Deep Agent** 构建在 LangGraph 之上，天然对接 LangSmith 追踪平台。每一步推理、每次工具调用、每个状态变更都有完整的 trace，可以回放执行过程、检查中间状态。通过 `get_state()` 可以获取任意检查点的完整快照，包括对话历史、任务列表、虚拟文件系统的内容。这套可观测性在生产环境的调试和审计中非常实用。

**Claude Agent SDK** 的追踪能力相对有限：

+ `ResultMessage` 包含执行统计（耗时、token 用量、成本、轮次数）
+ `StreamEvent` 可以实时获取 API 事件流
+ PostToolUse Hook 可以构建自定义审计日志

但它缺少像 LangSmith 那样的端到端追踪可视化工具，需要开发者自行搭建审计链路。对于企业场景中常见的"这个 Agent 为什么做了这个决策"的追溯需求，Deep Agent 的方案更现成。

### 3.5 连续对话与状态持久化
**Deep Agent** 通过 LangGraph 的 Checkpointer 机制实现状态持久化。每次执行后自动将完整状态序列化存储。生产环境使用 PostgresSaver，多个无状态服务实例可以共享同一个数据库，任何实例都能通过 `thread_id` 恢复任意会话的完整状态。开发者还可以用 `get_state()` 查看状态、用 `update_state()` 手动修改状态。

**Claude Agent SDK** 提供 `ClaudeSDKClient` 维持进程内会话，跨请求通过 `session_id` 恢复。但目前 session 状态由 CLI 进程管理，无法跨机器共享，也无法从外部检查或修改内部状态。

对于需要部署为无状态微服务的企业场景，Deep Agent 的方案更成熟。

### 3.6 长期记忆（Memory）
Deep Agent 内置了 `MemoryMiddleware`，配合 LangGraph Store（支持 PostgresStore）可以实现**跨会话的长期记忆**。Agent 可以将用户偏好、学到的知识等信息写入持久化存储，在后续的不同对话中调取使用。结合 `CompositeBackend` 的路径路由，可以实现"会话内文件走内存，长期记忆走数据库"的混合策略。

Claude Agent SDK 目前没有原生的长期记忆支持。会话历史保留在 `session_id` 对应的进程状态中，跨会话的记忆需要开发者自行通过 MCP Server 或外部服务实现。

### 3.7 安全控制
这是 Claude Agent SDK 的强项。它提供了多层防御：

+ **权限模式**：从 `default`（逐一审批）到 `bypassPermissions`（完全放开），渐进式控制
+ **can_use_tool 回调**：每次工具调用都可经过自定义授权逻辑
+ **沙箱配置**：命令执行隔离、网络访问控制、Unix 套接字限制
+ **文件检查点**：可以回滚 Agent 对文件的修改
+ **设置来源隔离**：默认不加载文件系统设置，避免配置污染

Deep Agent 的安全哲学是"Trust the LLM": 安全边界在存储后端和沙箱层实现，提供 `human_in_the_loop` 做人工审批，但整体安全控制的细粒度不如 Claude Agent SDK。

## 四、DeepAgent 使用示例
`DeepAgent`采用模块化的中间件，每个中间件负责一个独立的能力域。 

```python
from deepagents import create_deep_agent
from deepagents.middleware import TodoListMiddleware, FilesystemMiddleware, SubAgentMiddleware

# 默认情况下，create_deep_agent 会自动附加三大核心中间件
agent = create_deep_agent(
    model="claude-sonnet-4-5-20250929",
    # 以下中间件会自动启用：
    # - TodoListMiddleware: 提供 write_todos 规划工具
    # - FilesystemMiddleware: 提供 6 个文件系统工具
    # - SubAgentMiddleware: 提供 task 工具用于子智能体委托
)
```

## 五、Claude Agent SDK 使用示例
...

## 六、优劣势分析
### 6.1 Deep Agent 的优势
**灵活扩展**。中间件栈、多模型支持、可插拔的存储后端，使得 Deep Agent 在技术选型上几乎没有硬性约束。想换模型、想加一层自定义逻辑、想接入已有的基础设施，都不需要跟框架做太多对抗。  
**深度定制**。中间件不仅能拦截和审计，还能改写 system prompt、修改 LLM 请求参数、注入额外上下文、甚至替换工具返回结果。对于需要在 Agent 行为上做精细控制的企业场景（比如行业知识注入、合规性约束），这种深度介入能力很有价值。  
**链路透明**。从 LangSmith 的端到端 trace，到 `get_state()` 随时查看完整状态快照，再到每个 super-step 自动保存的检查点: Agent 的每一步决策、每一次工具调用、每一个中间状态都可以追溯和审查。在生产环境中排查问题时，这种透明度能省掉大量猜测时间。

### 6.2 Claude Agent SDK 的优势
**原生集成 Anthropic 内核**。Claude Agent SDK 不是简单地封装了 API 调用，而是直接基于 Claude Code 的核心引擎构建。这意味着 prompt 组织、工具调用策略、上下文管理等底层逻辑都是 Anthropic 团队针对 Claude 模型深度调优过的，开箱即用的效果天花板比较高。  
**调度能力充分发挥 Claude 模型优势**。因为框架与模型同源，Agent 的调度策略可以利用 Claude 系列模型的特性: 比如原生 prompt caching、extended thinking、模型之间的自动降级（主任务用 sonnet、子任务用 haiku）。这些优化在通用框架中需要开发者自己摸索和实现。  
**当前能力上限可能更高**。从实际使用体验看，依赖 Claude Code 内核的 SDK 在复杂任务上的综合表现目前可能略强一些: 毕竟 Claude Code 本身已经是一个经过大量实际使用验证的产品。但 Deep Agent 的架构设计留出了很大的二次开发空间，随着社区生态和中间件的丰富，这个差距有可能被逐步填平。

---

## 总结
Deep Agent 和 Claude Agent SDK 代表了新一代 Agent 框架的共同方向：把规划、调度、文件操作、上下文管理等通用能力内置，让开发者聚焦在业务逻辑上。在"能做什么"这个维度上，两者的识别度相当接近。

+ **Deep Agent** 灵活、透明、链路清晰，适合需要深度定制和多模型灵活性的团队，二次开发潜力大。
+ **Claude Agent SDK** 与 Claude 模型深度耦合，调度能力和开箱即用的效果上限高，适合以 Claude 为主力且追求即时产出的团队。


