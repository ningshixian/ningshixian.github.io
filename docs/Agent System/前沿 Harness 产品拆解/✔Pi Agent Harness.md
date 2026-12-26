# ✔Pi Agent Harness

> 资源：
>
> + **PiAgent 中文课程：**[**https://dg-ai-notes.pages.dev/**](https://dg-ai-notes.pages.dev/)**✅**
> + [how-pi-agent-works.vercel.app](https://t.co/LUq9fZ52om) 用工程化视角拆解 Pi 的核心思想：模型流、Agent Loop、工具调用、会话树、资源加载与上下文压缩。最后实现一个 React + Node + TypeScript 的教学版 Agent，保留 Pi 的核心设计味道。
> + [https://github.com/ArronAI007/agent-framework-insights](https://github.com/ArronAI007/agent-framework-insights) 系统性拆解六个真实开源 Agent Harness 项目的架构（先会用，再懂原理，最后能扩展）
>

:::info
从「会用」走到「懂原理」，最终具备阅读、扩展、甚至改造这套编码 Agent 引擎的能力

:::

## 什么是 Pi
Pi 是一个**极简终端编码 Agent 项目**，对外提供一个可交互的命令行工具 `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">pi</font>`。它的定位不是"又一个 AI 聊天客户端"，而是一套可编程、可扩展的 **Agent 运行时（Agent Harness）**：

+ 核心保持精简，几乎所有能力（工具、命令、UI、主题）都通过 扩展、Skills、Prompt 模板等机制挂载；
+ 支持 OpenAI、Anthropic、Google、Amazon Bedrock 等多家模型厂商，统一在一层 API 之上；
+ 既可以作为终端里的交互式工具直接使用，也可以通过 SDK、RPC、JSON 事件流等方式被其他程序编程调用；
+ 采用 npm workspaces 管理的 monorepo，代码按职责拆分为 `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">agent</font>`（运行时）、`<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">ai</font>`（多模型层）、`<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">coding-agent</font>`（CLI 与内置工具）、`<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">tui</font>`（终端渲染）、`<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">protocol</font>`/`<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">server</font>`/`<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">client</font>`（服务化能力）、`<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">telemetry</font>`（遥测）等十余个包。



**Pi 的哲学是"内核最小化 + 扩展可编程化"**，走的是与重型  CLI 完全相反的设计路线：核心只内置四个工具——`<font style="color:rgb(221, 17, 68);">Read</font>`、`<font style="color:rgb(221, 17, 68);">Write</font>`、`<font style="color:rgb(221, 17, 68);">Edit</font>`、`<font style="color:rgb(221, 17, 68);">Bash</font>`——其他 Plan Mode、MCP、Sub-Agent、Todo 等功能，需要时再通过 Skill、Extension 或 Pi Package 添加。

![](../img/5eed82d04fb2429e.png)

:::info
企业做 Agent 落地，可以用 Pi Agent 作为底层架构来交付的

:::



Databricks 在自家数百万行代码库中测试不同 Coding Agent：使用相同模型和思考强度时，部分 Claude Code/Codex 与 Pi 组合的单任务成本相差超过两倍，任务质量却保持相同。

这不能证明 Pi 永远更强，却说明了一个经常被忽略的事实：<u>决定 Coding Agent 表现的，不只有模型，还有模型外面的 Agent Harness</u>。

---

## Pi 使用指南
Pi 是一个用 TypeScript 编写、以 npm 包形式分发的终端编码 Agent（coding agent，即能自主调用工具、读写文件、执行命令来完成编码任务的智能体）。它的 CLI 名字叫 `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">pi</font>`，发布为 npm 包 `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">@earendil-works/pi-coding-agent</font>`。无论你之后是想学习它的运行时原理、扩展系统，还是多模型 API 层，第一步永远是把可执行文件装好、跑起来看看效果。

### 安装
> [https://x.com/ai_suxiaole/status/2092815138785247436](https://x.com/ai_suxiaole/status/2092815138785247436)
>

npm 全局安装

```bash
# 先检查 Node.js 版本
node --version

# 安装
npm install -g --ignore-scripts @earendil-works/pi-coding-agent
# 卸载
npm uninstall -g @earendil-works/pi-coding-agent
```

curl 一键安装脚本（macOS / Linux）

```bash
# macOS 或 Linux 也可以使用官网安装脚本：
curl -fsSL https://pi.dev/install.sh | sh
```

确认安装成功和 pi 版本

```bash
pi --version          查看版本
pi --help             查看参数
pi --list-models      查看模型目录
```

安装完成后，进入你想让 Pi 工作的项目目录并启动：

```bash
cd ~/projects/my-app
pi
```

Pi 会以当前工作目录为上下文运行，并且可以修改该目录下的文件



### Quick Start
Pi 本身不内置模型，它是一个"壳"，需要连接到某个大语言模型 provider（模型提供方，如 Anthropic、OpenAI、Google 等）才能工作。连接前必须完成认证，Pi 支持两条路径：

**方式一：订阅登录（**`**<font style="color:#0f4c81;">/login</font>**`**）**

```bash
# 订阅登录 or API 按量付费
/login

# 登录完成后,打开模型选择器
/model
# Shift + Tab 可以循环切换当前模型支持的思考强度。
```

然后从列表中选择一个 provider。Pi 内置支持的订阅制登录包括 Claude Pro/Max、ChatGPT Plus/Pro（Codex）、GitHub Copilot 等。这类登录走的是 OAuth 流程，凭证会保存在 `<font style="color:#0f4c81;">~/.pi/agent/auth.json</font>` 中，过期后自动刷新。



**方式二：API Key（环境变量或凭证文件）**

在启动 Pi 之前设置环境变量：

```plain
export ANTHROPIC_API_KEY=sk-ant-...
pi
```

这种方式按 API 调用量直接计费到你的 API Key 账户，和订阅制的额度体系是两套完全独立的账单。除了环境变量，你也可以在交互模式下运行 `<font style="color:#0f4c81;">/login</font>` 并选择一个"API Key 类型"的 provider，把密钥保存进 `<font style="color:#0f4c81;">~/.pi/agent/auth.json</font>`（该文件权限被设置为 `<font style="color:#0f4c81;">0600</font>`，仅当前用户可读写）。**凭证文件中的配置优先级高于环境变量**——如果两者都设置了同一个 provider 的密钥，Pi 会优先使用 `<font style="color:#0f4c81;">auth.json</font>` 里的那份。



### 开始第一个任务
假设你已经完成安装和认证，现在进入某个项目目录并启动；

启动后，Pi 会展示一个交互式界面，直接输入你的请求并回车即可，例如：

```bash
先不要改代码。

请阅读 README、package.json 和 src 目录，完成以下调查：
1. 这个项目做什么；
2. 如何启动、测试和构建；
3. 当前 Git 工作区是否干净；
4. 最值得先处理的三个问题，以及判断依据。

输出调查结果后停下来。
```

**结束后继续**：Pi 的会话会自动保存，下次可以直接接着聊：

```plain
pi -c                  # 继续最近一次会话
pi -r                  # 浏览并选择历史会话
pi --name "my task"    # 启动时指定会话显示名称
pi --session <path|id> # 打开指定会话文件
```

会话内还可以用 `<font style="color:#0f4c81;">/resume</font>`、`<font style="color:#0f4c81;">/new</font>`、`<font style="color:#0f4c81;">/tree</font>`、`<font style="color:#0f4c81;">/fork</font>`、`<font style="color:#0f4c81;">/clone</font>` 等命令管理会话分支——这些属于「会话」这个更大的主题，本篇不展开，完整机制见后续章节。



### 让 Pi 了解你的项目：AGENTS.md
Pi 在启动时会自动加载"上下文文件"，用来获取项目级别的行为准则。最简单的用法是在项目根目录放一个 `<font style="color:#0f4c81;">AGENTS.md</font>`

+ **AGENTS.md**：[源码 README 的 Project Context Files](https://github.com/badlogic/pi-mono/blob/main/packages/coding-agent/README.md) 明确写了加载顺序——全局 `<font style="color:rgb(26, 26, 26);">~/.pi/agent/AGENTS.md</font>` → 逐级向上遍历父目录 → 当前目录 `<font style="color:rgb(26, 26, 26);">./AGENTS.md</font>`（也兼容 CLAUDE.md）。Pi 会在启动时自动加载 AGENTS.md 文件，作为系统提示词的一部分。



### CLI 命令行备忘录
[LLM之Agent（六十四）｜PI（三）交互模式与 CLI 命令](https://mp.weixin.qq.com/s/hpQYsA8iDbsfMwiZ6VSelg)

```plain
pi                    启动交互模式
pi -c                 继续最近 Session
pi -r                 选择历史 Session
pi -p "任务"          一次性执行
pi config             管理 Package 资源

/login                登录模型提供商
/model                选择模型
/thinking             选择思考强度
/scoped-models        管理常用模型范围
/new                  新建 Session
/resume               恢复 Session
/name 名称             命名 Session
/session              查看 Session 信息
/tree                 打开会话树
/fork                 从历史消息创建新 Session
/clone                复制当前活动分支
/compact              压缩旧上下文
/reload               重载扩展、Skills 和上下文文件
/hotkeys              查看快捷键

Ctrl + L              打开模型选择器
Shift + Tab           切换思考强度
Ctrl + G              打开外部编辑器
Ctrl + V              粘贴图片/文本（Windows/WSL 默认 Alt + V）
Enter                 提交；工作中作为 Steering 排队
Alt/Option + Enter    Follow-up（Windows Terminal 需解除全屏快捷键冲突）
Escape                中止当前任务
Ctrl + O              展开或折叠工具输出
Ctrl + T              展开或折叠思考内容
```

---

## 核心发布包一览
[pi-mono](https://github.com/badlogic/pi-mono) 项目用一个 npm workspaces monorepo 管理十几个包；

**<mark>核心发布包及其一句话职责：</mark>**

+ [**@earendil-works/pi-coding-agent**](https://github.com/earendil-works/pi/blob/main/packages/coding-agent)：交互式编码代理 CLI（整车），在“引擎”之上，把工具、系统提示词构建、会话持久化、扩展系统、TUI 渲染都组装起来，变成一个可以在终端里跑的编码助手。
+ [**@earendil-works/pi-agent-core**](https://github.com/earendil-works/pi/blob/main/packages/agent)：**Agent Runtime / Agent Loop**（引擎），负责工具调用循环、状态管理和产出事件流；
+ [**@earendil-works/pi-ai**](https://github.com/earendil-works/pi/blob/main/packages/ai)：统一的多提供商 LLM API（OpenAI、Anthropic、Google 等）
+ [**@earendil-works/pi-tui**](https://github.com/earendil-works/pi/blob/main/packages/tui)**：**终端 UI 库，支持差分渲染

你平时用的 `<font style="color:rgb(51, 51, 51);">pi</font>` 命令，只是最上层那个包提供的入口。

![](../img/833f9fc6031b7d69.svg)

还有很多其他社区包：

| 包名 | 一句话 |
| :--- | :--- |
| `<font style="color:rgb(221, 17, 68);">pi-mom</font>` | Slack Bot（将消息委托给 Pi coding agent） |
| `<font style="color:rgb(221, 17, 68);">pi-web-ui</font>` | Web 端的交互组件 |
| `<font style="color:rgb(221, 17, 68);">pi-pods</font>` | 管理 GPU pod 上 vLLM 部署的 CLI |




## Agent 核心原理/组件
### Agent Loop (运行时/流水线)
<mark>你每发一条消息，Pi 就会启动一个 agent 循环。理解这个循环，就理解了 Pi 的工作方式。</mark>

<mark>Pi 和所有 coding agent 一样，本质是"推理 → 工具执行 → 观察 → 再推理"的 while 循环。值得注意的不是这个循环本身，而是 Pi </mark><u><mark>对循环外层的处理</mark></u><mark>：它把上下文管理这件事，从循环内部的"压缩"扩展到了循环之外的"控制"。</mark>

![](../img/41972024b2960817.svg)



Pi Agent 的主循环位于 `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">packages/agent/src/agent-loop.ts</font>`（上图 turn 循环），是整个 agent 框架的核心引擎。它采用 **双层 while 循环** 结构：外层等待排队消息（steering / follow-up），内层处理 LLM 调用与工具执行的往返。直到模型不再调用工具、给出最终回复。

```plain
外层: while(true) { 等新消息 → 注入 }
  内层: while(hasMoreToolCalls) { LLM→解析→工具执行→注入 }
```

Agent Loop 只关心"给定一段对话上下文和一组工具,如何驱动模型对话、执行工具、产出<u>事件流</u>"。

![一张图：事件流骨架](../img/bdce6e7e59d40c47.png)

### Tool Calling
工具以带 schema 的声明式方式注册，模型返回结构化的工具调用请求后由运行时负责派发执行、回收结果、拼接进下一轮对话。

<mark>Pi 默认只给模型四个工具，覆盖了编码最核心的读写和执行能力。</mark>

| 工具 | 作用 | 是否默认启用 |
| --- | --- | --- |
| `<font style="color:rgb(51, 51, 51);">read</font>` | 读取文件内容 | 是 |
| `<font style="color:rgb(51, 51, 51);">write</font>` | 创建或覆盖文件 | 是 |
| `<font style="color:rgb(51, 51, 51);">edit</font>` | 对文件做局部补丁修改 | 是 |
| `<font style="color:rgb(51, 51, 51);">bash</font>` | 运行 shell 命令 | 是 |
| `<font style="color:rgb(51, 51, 51);">grep</font>` | 搜索文件内容 | 否（需通过工具选项开启） |
| `<font style="color:rgb(51, 51, 51);">find</font>` | 按条件查找文件 | 否（需通过工具选项开启） |
| `<font style="color:rgb(51, 51, 51);">ls</font>` | 列出目录内容 | 否（需通过工具选项开启） |




### <mark>工具子系统：技能与扩展</mark>
> 技能按需加载 + 扩展全生命周期钩子
>

<mark>不内置所有功能，要让功能可以被添加。</mark>

<mark>Pi 的"工具"分两层：</mark>

+ **<mark>技能（Skills）</mark>**<mark>：</mark>[源码 README 的 Skills 一节](https://github.com/badlogic/pi-mono/blob/main/packages/coding-agent/README.md)<mark>定义得很明确——"self-contained capability packages that the agent loads on-demand"，即按需加载的能力包，包含指令和工具，遵循 Agent Skills 标准。渐进式披露让技能详情只在被触发时才进入上下文，</mark>**<mark>不打爆提示缓存（prompt cache）</mark>**<mark>。这是成本角度的 harness 设计：上下文里每多一个 token，每次推理都要为它付费；把技能做成按需加载，就是"给地图，不给说明书"的另一种表达。</mark>
+ **<mark>扩展（Extensions）</mark>**<mark>：挂在内置生命周期事件上的 TypeScript 钩子——</mark>[源码 README 的 Hooks 一节](https://github.com/badlogic/pi-mono/blob/main/packages/coding-agent/README.md)<mark>给了四个官方示例用途：拦截危险命令（权限门）、任务切换时 checkpoint 代码状态、保护路径（禁止写 </mark>`<font style="color:rgb(26, 26, 26);background-color:rgb(250, 249, 245);">.env</font>`<mark> 等）、修改工具输出后再交给模型、以及从外部（文件监听/Webhook/CI）注入消息唤醒 agent。这些钩子 API 也在 </mark>`<font style="color:rgb(26, 26, 26);background-color:rgb(250, 249, 245);">@mariozechner/pi-coding-agent/hooks</font>`<mark> 里导出。社区 harness（</mark>[pi-agent-harness](https://github.com/LabidySabidy/pi-agent-harness)<mark>）则把钩子面进一步封装成 skill-router、session-summary、extract-patterns、telemetry 等现成扩展。</mark>



Armin 分享了他日常使用的几个扩展。

> 值得注意的是：**这些扩展全部不是他自己手写的，而是他让 Pi 按照自己的要求写出来的。**
>

| 扩展 | 解决什么问题 |
| :--- | :--- |
| `<font style="color:rgb(221, 17, 68);">/answer</font>` | Agent 回复里的问题散落各处？提取出来，变成清爽的输入框 |
| `<font style="color:rgb(221, 17, 68);">/todos</font>` | 在 `<font style="color:rgb(221, 17, 68);">.pi/todos</font>` 目录维护待办，会话可以认领任务，不会被对话滚动冲掉 |
| `<font style="color:rgb(221, 17, 68);">/review</font>` | 展示 diff、未提交改动、新增依赖——让"能跑"变成"敢让它跑" |
| `<font style="color:rgb(221, 17, 68);">/files</font>` | 列出会话里引用过的文件，支持在 Finder/VSCode 中打开或对比 |
| `<font style="color:rgb(221, 17, 68);">/control</font>` | 让一个 Agent 给另一个 Agent 发提示，做轻量的分工实验 |




### Session Management（会话管理）
pi 的会话文件不是一份"聊天记录导出"，而是一棵用 JSONL 追加写入实现的树，天然支持分支、回溯、压缩，而不需要任何数据库。避免了单一大 JSON 文件在并发写入/部分损坏场景下的脆弱性。



对话以 JSONL 格式存储，每个消息有 id 和 parentId，形成树状结构；

会话文件存放在 `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">~/.pi/agent/sessions/--<编码后的cwd>--/<timestamp>_<uuid>.jsonl</font>`,每一行是一个 JSON 对象。

```json
{"type":"session","version":3,"id":"019...","timestamp":"2024-12-03T14:00:00.000Z","cwd":"/path/to/project"}
{"type":"message","id":"a1b2c3d4","parentId":null,"timestamp":"...","message":{"role":"user","content":"Hello"}}
{"type":"message","id":"b2c3d4e5","parentId":"a1b2c3d4","timestamp":"...","message":{"role":"assistant","content":[...],"stopReason":"stop"}}
{"type":"message","id":"c3d4e5f6","parentId":"b2c3d4e5","timestamp":"...","message":{"role":"toolResult","toolCallId":"call_123",...}}
```

每一行独立可解析,行与行之间除了 `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">parentId</font>` 的引用关系外没有别的耦合——这正是选用 JSONL 而不是一个大 JSON 数组的第一个原因,下文详细展开。

这意味着：

+ 你可以分支——从会话的任意一个点创建一个新的分支，探索不同的可能性，而不影响主分支。
+ 你可以回溯——回到之前的任意一个点，从那里继续。
+ 你可以导航——在树中自由跳转，比较不同分支的结果。

`<font style="color:rgb(30, 107, 184);">/tree</font>` 命令可视化显示对话树，`<font style="color:rgb(30, 107, 184);">/fork</font>` 创建分支，长对话触发自动压缩。支持在 AI 工作时插话：Enter 发送 steering 消息中断剩余工具调用；Alt+Enter 发送 follow-up 消息等待完成后处理。



### Context Management（上下文管理）
<mark>Pi 的上下文工程值得重点拆，因为它把课程里"上下文连续性""防止上下文腐化"这些概念落成了具体机制：</mark>

**<mark>1. 压缩（Compaction）可编程化。</mark>**<mark> </mark><mark>接近上下文上限时自动把旧消息摘要化——</mark>[pi.dev 官方文档](https://pi.dev/docs/usage/sessions)<mark>里讲压缩策略本身是</mark>**<mark>可定制</mark>**<mark>的：你可以用扩展实现基于话题的压缩、代码感知的摘要，甚至换一个不同的模型来干摘要。源码 README 里也能看到默认机制的细节：自动压缩在两种情况下触发（上下文溢出恢复 / 超过保留阈值），切割点保留最近约 2 万 token，之前的消息被摘要成 "context handoff" 并逐级链式压缩。也就是说，Pi 不把"怎么压缩"当做一个不可改的常数，而是当作 harness 的一部分。</mark>

**<mark>2. 动态上下文（Dynamic context）。</mark>**<mark> </mark>[pi.dev 官方文档](https://pi.dev/docs/usage/extensions)<mark>里说扩展可以在每一轮推理前注入消息、过滤消息历史、实现 RAG、构建长期记忆。这比"上下文满了再压缩"更进一步：它让你在上下文进入窗口之前就决定放什么、不放什么。对应课程里"让 agent 的运行过程可观测、可调试"和"保持上下文连续性"，Pi 把这两件事下沉到了扩展面。</mark>

**<mark>3. 会话树（Session tree）。</mark>**<mark> </mark>[pi.dev 首页](https://pi.dev/)<mark>明确写"会话以树状结构存储（sessions are stored as trees），</mark>`<font style="color:rgb(26, 26, 26);background-color:rgb(250, 249, 245);">/tree</font>`<mark> 可以回到任意历史节点继续，所有分支都保存在同一个文件里"。这解决了课程反复强调的"跨会话上下文断裂"问题——不是靠摘要硬接，而是靠结构化的历史重放。分支可以导出为 HTML，或上传为 gist 分享，可观测性也顺带解决了。</mark>



## 长程任务的 context 管理
> [https://mp.weixin.qq.com/s/Kv_783C69NMZ7aAbZgKAPQ](https://mp.weixin.qq.com/s/Kv_783C69NMZ7aAbZgKAPQ)
>
> [[已移除外部语雀链接])
>

:::info
Q: 到底什么是context， agent 中是怎么做context管理？

A: 以 Pi Agent 为例，看看 Prompt、Skill、Tool Result、Message 等信息是如何被组织，并在 Agent 执行过程中逐步形成模型实际看到的 Context。

:::

![](../img/8fc22fc63ba72af3.png)

上下文（Context）可以理解为 Agent 在每个决策点能够看到的全部信息。它就像 Agent 当前的“视野”，决定模型基于哪些信息进行下一步推理。

Model 负责基于当前 Context 决定下一步；Harness 负责组装和管理 Context、校验并执行工具；Environment 则负责承载真实状态，并产生新的执行结果和观察。

三者不断循环，Context 也会随着 Agent 的执行持续变化。

为了使得上下文是kv cache 友好型，尽量遵守以下三点：

+ • **保持前缀稳定**：System Prompt、Tool Definitions 等静态内容尽量固定，避免频繁修改导致缓存失效。
+ • **动态信息向后追加**：时间、状态、工具结果等变化内容放到 Context 尾部，不要回头修改已有前缀。
+ • **使用标准消息结构**：优先使用 API 原生的 `<font style="color:#fa5151;">system / user / assistant / tool</font>` 等结构化格式，避免自行拼接 Prompt。



### Context 数据结构
pi 中context 数据结构如下

```json
Context = {
systemPrompt // 当前 agent 的完整系统提示词。来源包括基础 prompt、项目规则、skills 列表、AGENTS/context files、工具说明等。
messages // 是一个列表，当前会话里模型可见的消息历史
tools // 是一个列表，当前这轮模型可调用的工具列表
}
```

其中大模型 API 的核心是messages，主要包含三种类型：

+ **UserMessage**：用户消息。表示用户输入的内容，可以是文本，也可以包含图片。
+ **AssistantMessage**：模型消息。表示模型返回的结果，既可以包含文本，也可以包含 Tool Call、停止原因和 Token 使用量等信息
+ **ToolResultMessage**：工具执行结果。Agent Loop 根据配置决定 Tool Call **串行或并行执行**，并将执行结果包装成 ToolResultMessage 追加回 messages，作为模型下一轮推理的输入。



systemPrompt 除了定义 Agent 的身份、规则和工作方式，也可能包含 Memory、环境信息等。它不会进入 messages 数组，而是作为独立字段传给底层模型适配层。其中 skill 是渐进式展示，在提示词中仅告知当前有哪些 Skill、分别适合什么任务，以及需要时去哪里读取。

Skill 通常分两个阶段进入 Context：

```json
阶段 1：Skill 索引
System Prompt
→ name / description / location

阶段 2：Skill 正文
任务匹配
→ Model 调用 read
→ 读取 SKILL.md
→ 内容进入后续 Context
```



### loop 机制中的context 管理
沿着执行流程看，Context 在 `<font style="color:#fa5151;">runLoop</font>` 运行期间会持续增长：

```plain
_runAgentPrompt(用户输入)
│
├─ agent.prompt()
│    └─ runLoop
│         ├─ 模型回复 → 工具执行 → 结果写回 Context
│         ├─ 模型回复 → 工具执行 → 结果继续写回 Context
│         └─ 模型 stop → agent_end
│
├─ _handlePostAgentRun()
│    └─ 可能执行 retry / compaction，进一步调整 Context
│
└─ finally
└─ 清理本轮临时状态，不清空消息历史
```

在 `<font style="color:#fa5151;">runLoop</font>` 内，每完成一轮模型调用和工具执行，产生的 `<font style="color:#fa5151;">AssistantMessage</font>`、`<font style="color:#fa5151;">ToolResultMessage</font>` 都会进入 `<font style="color:#fa5151;">agent.state.messages</font>`。

当下一个用户 Prompt 到来时，Agent 会基于当前 state 创建新的 Context Snapshot：

```plain
上一个 Run 沉淀的 messages
+
新的 UserMessage
↓
新的 Context
↓
进入下一次 runLoop
```

也就是说，同一个 Session 内，新 Prompt 默认不是从零开始，而是站在之前已经积累的会话历史之上。只要还是同一个 Session，`<font style="color:#fa5151;">agent.state.messages</font>` 就会继续作为后续 Run 的历史来源。



不过，历史也不会无限增长。

当 Context 超过阈值时，会触发 compaction，把较早的消息折叠成摘要。因此更准确地说，下一个 Prompt 拿到的是：

```plain
未发生 compaction：
完整历史 + 新 UserMessage

发生过 compaction：
历史摘要 + 压缩后新增消息 + 新 UserMessage
```

所以从 Context 管理的角度，可以把整个 Session 理解成：

```plain
Run 1
Context 持续增长
↓
沉淀到 state

Run 2
从已有 state 创建 Context
↓
继续增长
↓
再次沉淀

Run 3
...
```



### context 预算管理
工具调用是 Context 增长的重要来源，其中 bash 尤其明显。一次命令可能产生大量日志、测试结果甚至完整文件内容，如果全部写进 Context，很容易迅速撑满窗口，而且其中大部分信息模型其实并不需要。

所以这里的核心问题是：

> <mark>如何把工具输出限制在可控的 Context 预算内，同时又不真正丢失信息。</mark>
>

Pi 的策略可以概括成三步：

1、 **预算内，全量保留**  
输出较小时，直接进入 Context。

2、**超过预算，只保留预览**  
超出部分不再进入 Context，只给模型保留有限的尾部内容。

3、 **完整输出落盘，按需读取**  
完整结果写入临时文件，并把文件路径一起返回给模型。模型如果需要更多细节，可以再通过 `<font style="color:#fa5151;">read</font>` 获取。

整体上就是：

```plain
Tool Output
↓
是否超过预算？
├─ 否 → 全量进入 Context
└─ 是 → 截断预览进入 Context
+
完整内容落盘
↓
模型按需读取
```

本质上，这是把工具结果从 **“全部推入 Context”** 改成了 **“有限预览 + 按需读取”**，从而把工具输出对 Context 的影响控制在一个可预测的范围内。



### 上下文压缩 compact
Pi Agent 的 Context 压缩不发生在 `<font style="color:#fa5151;">runLoop</font>` 内，而是由 Session 层统一管理。

> <mark>RunLoop 负责不断产生和积累 Context，Session 层则负责在 Run 之间或新 Prompt 到来前检查 Context，并在必要时进行 Compaction。</mark>
>

**compact 实现**

```json
Context 持续增长
↓
逼近 / 超过窗口预算
↓
按 token 预算选择切点
↓
旧历史生成 Summary
│
├─ previous summary 增量合并
├─ split-turn 补足因果
└─ 文件操作程序化保留
↓
Summary + Recent Messages
↓
重建 Context
↓
Agent 继续运行
```

Compaction 本质上不是简单的“截断历史”，而是一种 Context representation transformation：

> 把远端历史从高成本的原始消息表示，转换成低成本的结构化摘要表示，同时尽可能保留继续完成任务所需要的状态。
>

如果说 RunLoop 负责的是 **Context 的增长**，那么 Compaction 负责的就是 **Context 的降维与重建**。

1. 按 token 预算划定切点，压缩旧历史，原样保留近期消息，并避免切在 Tool Result 上。
2. 若切点打断一轮执行，补充 split-turn 摘要，保留后续推理需要的上下文。
3. 再次压缩时，将上一轮摘要与新增历史合并，增量更新摘要。
4. 为摘要设置独立的 token 上限，防止摘要本身持续膨胀。
5. 摘要聚焦任务目标、约束、进度、决策、问题和下一步行动。
6. 读过、写过和修改过的文件等确定性事实，由程序提取并保留。
7. 摘要通过独立的单次 LLM 调用生成，不进入 Agent 工具循环。
8. 压缩后重建 Context，形成“历史摘要＋近期原始消息”。
9. 持久化压缩记录，保存摘要、边界和元数据，供后续压缩与追踪使用。



## 可以提炼的通用设计原则
1. **核心小、外围可插拔**：Agent 运行时本身只做"循环 + 工具调用"的最小闭环，几乎所有具体能力都通过扩展点接入。这种分层让核心足够稳定，同时不限制上层的想象力。
2. **把厂商差异隔离在一层**：多模型支持不是在业务代码里到处 if-else 判断 provider，而是收敛成统一的抽象层，新增一个 provider 只需要实现适配器接口。
3. **持久化格式服务于将来的操作，而不仅仅是保存数据**：会话用 JSONL 而不是单一 JSON，是因为要支持追加写入、分支、部分读取等操作模式，格式选择是数据要如何被使用倒推出来的。
4. **把不确定的外部依赖（真实模型 API）从测试关键路径上拿掉**：faux provider 的存在让核心逻辑测试可以又快又稳定地跑在 CI 里。
5. **安全边界靠组合而不是靠内置**：不把权限系统做成核心的一部分，而是让用户按需选择容器化方案，避免核心复杂度膨胀，也避免"一刀切"的沙箱策略不适配所有场景。


