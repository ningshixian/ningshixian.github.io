# Haystack Agent 实践

> haystack2.0框架 · 语雀
>

**目标： 探索 LLM-Based Agent Planning 在人力多轮场景下的效果**



## 单 Agent 模式
1. 从指定 API 接口动态拉取可用的工具列表
2. 执行【考勤-查询员工信息】工具，提前获取employee_info
3. 根据获取的工具列表 创建工具集 **List[Tool]** 以及执行器 **ToolInvoker**
    1. 工具类`ToolFunction`封装了工具的调用逻辑，通过HTTP POST请求调用外部API。
    2. 每个工具都有一个名称、描述、参数和执行函数。
    3. 工具调用器`ToolInvoker`管理多个工具实例，并负责调用它们。
4. 创建LLM 处理用户的输入消息，生成推理链
5. 定义一个动态工作流，在循环中检查是否需要调用工具，并将工具的结果整合回推理链中。
    1. 当LLM生成包含工具调用的响应时，ToolInvoker会解析这些调用并执行相应的工具函数，然后将结果返回给LLM进行进一步处理。
    2. 工具调用流程：`tool calls + parameters` → `ToolInvoker`→`ToolFunction`

![](../img/e73ac502b6450b76.png)



## 多 Agent 模式
**采用 swarm 架构：创建和编排多智能体系统的轻量级技术**

+ swarm 介绍：[OpenAI’s Swarm: The Future of Multi-Agent AI Systems Explained](https://levelup.gitconnected.com/openais-swarm-the-future-of-multi-agent-ai-systems-explained-7983ab1f15c5)
+ 示例代码：[https://haystack.deepset.ai/cookbook/swarm](https://haystack.deepset.ai/cookbook/swarm)



## Multi-Agent 项目实战
**针对复杂跨流程指令，进行自主规划与与执行，从而将员工从重复性、流程化的工作中解放出来。采用主Agent+子Agent (执行者) 的 **Handoffs **架构，实现了从意图分发、全局状态管理到工具执行的完整闭环，在【HR 考勤助手】业务中实现了员工个人假期信息自助查询和办理。**

****

![](../img/fd7b977e9f3718f0.png)

![哈啰出行助手架构](../img/96c10f8081e5f58b.png)

![swarm: 创建和编排多智能体系统的轻量级技术](../img/8ddcda46c26a0111.png)

### SwarmAgent 类实现
**核心工作流 (**`<font style="color:#DF2A3F;">ReAct</font>`** Loop)**：

1. 输入 -> LLM 生成思考链 -> 工具/路由处理 -> 
2. Case A (转接指令) -> 拦截`<font style="color:rgb(106, 153, 85);">transfer_to_</font>`开头的工具调用 -> 更新next_agent 指针 -> 返回
3. Case B (业务工具调用) -> `<font style="color:rgb(106, 153, 85);">ToolInvoker</font>` 执行 -> 调用底层业务 API -> 工具结果回填至消息流 -> 触发下一次ReAct循环
4. Case C (无工具调用) -> 直接返回文本结果（直接回复）

![https://haystack.deepset.ai/cookbook/swarm](../img/93a82ed6d683b47a.png)



### SwarmSystem 编排实现
**采用主Agent+子Agent (执行者) 的 **Handoffs **架构。主 Agent 负责任务分配，子Agent 负责具体执行：**

+ Triage Agent 负责意图识别与路由，不处理具体业务。
    - 路由目标：闲聊、转人工、或分发给 Worker。
+ 5+ 个 Worker Agents：每个子智能体负责具体的业务逻辑，拥有各自专属的 prompt 和工具集。
    - LeaveAgent（职责: 负责处理员工发起的各种类型的假期申请）
    - StatusQueryAgent（职责: 负责查询员工的个人考勤记录、假期余额、排班信息等）
    - LeaveManagementAgent（职责: 负责管理已提交的请假申请，如撤销申请或提前结束假期）
    - PolicyQueryAgent（职责: 负责解释公司的考勤｜假期相关的政策、计算规则和资格条件）
    - SystemSupportAgent（职责: 负责提供系统故障排查支持）

![](../img/d868c65eaf5b00ff.png)

**具体代码实现逻辑**

1. **资源初始化与工具构建**
    - 从 API 动态拉取工具列表，递归清洗 JSON Schema（修正类型、处理 `ai_required`）以适配 LLM。
    - 集成 RAG 工具用于非结构化政策文档检索。
    - 使用 `ToolFactory` 将 API 配置转换为包含闭包函数的 `Tool` 对象。
    - 实例化 `UserProfile`，加载员工基础信息，作为全局只读上下文。
2. **<u>全局状态管理</u>： **
    1. 通过维护一个全局状态 `State` 来实现跨 Agent 的信息流转和槽位继承。
    2. 特点是全局共享和动态更新，实时将各子 Agent 所需的状态信息动态注入到 System Prompt 中。确保接手的 Agent 知道“发生了什么”，避免重复询问用户。且减少 Token 消耗。
3. **多智能体初始化  
> **提前定义 `SwarmAgent` 基类：实现 ReAct 循环、错误自修正 (Reflection) 及工具调用逻辑。
    - `TriageAgent` (中控)：配置【llm、路由 Prompt、`transfer_to_*`工具】，负责意图识别与任务分发；
    - `Worker Agents` (专家)：每个子智能体配置【llm、任务 Prompt、专属工具集】，并在 Prompt 中动态注入当前时间、用户信息、<u>历史摘要及已知槽位参数</u>。
4. **系统流转控制 (Single Turn)**
    1. Agent 激活：根据 `context.next_agent` 调度对应 Agent。
    2. 执行与更新：执行`agent.run()`开始 ReAct Loop，追加新产生的 User/Assistant 消息到全局历史。
    3. 处理 Agent 切换
        1. if Back to Triage: 清空业务参数 `slots`
        2. if 转接任务 Agent：继承状态
    4. 返回 response


