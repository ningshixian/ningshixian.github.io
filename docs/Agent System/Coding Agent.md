# Coding Agent

:::info
Coding Agent 是一种以大型语言模型（LLM）为核心认知引擎，专门用于自主完成软件工程任务（如写代码、Debug、重构、运行测试、部署等）的智能代理系统。它超越了传统的代码补全工具（如早期 Copilot），具备**环境交互**、**自主闭环**和**任务规划**能力。

:::

### **生产级 Coding Agent**
第一梯队：

+ Claude Code（CLI / Harness）
+ OpenAI Codex（CLI / Cloud / Harness）
+ Cursor（AI IDE）

开源：

+ OpenCode（Coding Agent Harness）
+ OpenHands（Autonomous Coding Agent）



### **技术原理**
**Coding Agent 的运作本质上是一个 ReAct（Reason + Act）的闭环。**生产级 Coding Agent 是在 ReAct 这个骨架之上，针对超长上下文、非平稳环境、巨大状态空间做出的重构与工程演进。

Coding Agent 提供的不只是模型，而是一整套 harness：

```plain
LLM
 +
Context Management
 +
Tool Use
 +
Shell
 +
File System
 +
Git
 +
Permission / Sandbox
 +
Agent Loop
 +
MCP
 +
Skills / Rules
```




