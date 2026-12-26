# 多 Agent 编程工作台选型

> 并排运行 Codex、Claude Code、OpenCode 或 Pi，相互隔离不影响，并统一跟踪。
>

## 一、三大核心基建
现代多 Agent 编程工作台的「三大核心基建」——**多 CLI**、**worktree**、**图形化 Diff**——它们分别解决：“谁来干活”、“怎么隔离不打架”、“干完怎么安全验收”。

三个工程痛点：

1. **多 CLI（Multi-CLI Support）—— 多工种统一调度台**
    - **概念**：CLI（命令行工具）指本地安装的各类 AI 编程助手本体（如 Claude Code、Codex CLI、Gemini CLI、OpenCode、Pi、Aider，以及 Qwen / Kimi 等 CLI）。工作台本身不绑定特定大模型，而是<mark>作为统一控制面收编本地所有 CLI</mark>。
    - **价值**：在同一界面内按任务特性异构派发（如后端交由 Claude Code、前端交由 Codex、单测交由 Gemini CLI），并支持在单任务执行中途切换模型或跨 Agent 接力。
2. **Worktree（Git Worktree）—— 物理级任务隔离沙箱**
    - **概念**：`<font style="color:rgb(31, 35, 40);">git worktree</font>` 允许在不重新克隆完整仓库的前提下，将同一 Git 仓库的不同分支同时挂载到多个独立本地目录（共享底层 `<font style="color:rgb(31, 35, 40);">.git</font>` 对象库，工作区文件与进程环境物理隔离）。
    - **价值**：彻底避免多 Agent 并行修改同一项目时的文件覆盖、分支错乱与构建缓存冲突。工作台通常将「<mark>新建任务 → 自动拉取新分支与 Worktree → 分配独立终端与端口 → 合并后自动清理目录</mark>」全流程自动化。
3. **图形化 Diff（Visual Side-by-Side Diff）—— 交互式验收闭环**
    - **概念**：将底层枯燥的命令行 `<font style="color:rgb(31, 35, 40);">git diff</font>` 转化为类似 GitHub Pull Request（PR）的左右分屏对照视图，高亮标出增删改代码块。
    - **价值**：在多 Agent 时代，开发者的核心角色转变为 Code Reviewer。图形化 Diff 支持逐文件审查、行级批注打回返工，以及一键 Accept / Reject 与发起 PR，构成完整的安全审批闭环。



**典型并行工作流闭环：**

![](../img/547c36503b522684.png)

---

## 二、主流多 Agent 工作台横向对比
| 产品 | 一句话 | 强项 | 短板 |
| --- | --- | --- | --- |
| ### [orca](https://github.com/stablyai/orca) | worktree 优先的并行 Agent 舰队 | 30+ 家 CLI（含 Pi、Hermes、Kimi、Qwen）；每任务独立 Worktree + 终端 + 浏览器；支持 SSH 远程、手机伴侣、Orca CLI 可被 Agent 反向驱动 | Electron 壳，体量大；默认预填跳过审批的启动参数（破坏人工审批防线，安装后需第一时间手动修改） | |
| **T3 Code** | Theo 做的开源控制面，颜值和传播最强 | 支持 Pi 和任意 ACP Agent，中途换模型/跨 Agent 交棒不断上下文，worktree+一键 PR | 还在 pre-1.0 快速迭代、夜版一天好几个，Electron+本地 server，<u>最近遥测翻车事件</u> |
| [**Orkas**](https://github.com/Orkas-AI/Orkas) | **指挥官** 带 16 个专家 Agent 的桌面 AI 团队 | 能调度 Claude / Code / Codex / Hermes，带定时自动化、连接器、非代码任务（调研/文档/视频） | 它想做的是 personal agent 本体；编码 worktree 不是它的主线；打包版要登录、免费版有使用分析上报 |
|  | **** |  |  |
| **Bencra** | 专注「谁在等你」的 Mac 多项目看板 | Hook 级等待状态识别 + 飞书消息推送；终端旁内置 Diff 审阅与真机/设备运行验证；审批闭环完整、文档合规齐全 | 仅支持两三家主力 CLI，扩展性受限；商业付费且仅限 macOS 平台 |
| **One** | Rust 原生高性能工作台 | Rust 原生开发无 Electron 沉重感；支持五家主流 CLI 与严格多账号隔离；拥有最精细的 Token 用量与缓存命中率 Dashboard | 偏重底层执行引擎与资源账本，外围生态与泛用自动化能力相对克制 |


---

## 三、 设计哲学与产品流派分类
按架构取舍与解决的核心痛点，上述工作台可划分为 **三大流派（四种典型形态）**：

### 重型全能：「一个软件管所有 Agent、所有设备、所有场景」
+ **代表产品**：`**Orca**`、`**T3 Code**`、`**Superset**`
+ **核心特征**：普遍基于 Electron 构建，追求在一个桌面壳内囊括所有 CLI、浏览器预览、终端与工作流。
+ **代偿代价**：资源占用高；部分产品为了追求「全自动爽感」默认绕过人工审批（如预填跳过权限参数），或在快速商业化过程中引入遥测数据上报。

### 专注原生**终端派 ADE：**「保留 CLI 原生 TUI」
这类工具拒绝臃肿的全家桶，专注打磨编程工作流中的关键卡点，商业模式清晰，无静默遥测包袱：

+ `**Bencra**`：解决「多 Agent 并行时漏掉审批导致算力空转」的问题，强调状态感知、即时推送与顺手的 Diff 验收。
+ `**One**`：用 Rust 保证多开流畅度，死磕多账号隔离防串号，并通过精细的缓存命中率与用量监控控制算力成本。

### 「通用桌面 AI 团队」（非纯代码开发路线）
+ **代表产品**：`**Orkas**`
+ **核心特征**：以「人类指挥官 + 预设专家角色」为核心隐喻，覆盖信息调研、文档撰写、音视频处理与定时任务。与专注 Git 仓库隔离的编程工作台处于不同赛道。

---

## 四、 综合选型建议🔥
| **你的核心痛点/倾向** | **最佳推荐工具** | **推荐理由与取舍** |
| --- | --- | --- |
| **既要多 CLI 兼容极限，又要远程/反向驱动** | `**<font style="color:#601BDE;">Orca</font>**` | **极客舰队首选**。功能最顶、能调度 30+ 种 Agent 的超级旗舰；⚠️**Electron 内存黑洞** |
| **追求原生流畅、强账号隔离与 <u>Token 账本监控</u>** | `**<font style="color:#601BDE;">One</font>**` | **Rust 原生首选**。无 Electron 笨重感，自带最细的缓存命中率 Dashboard，适合核心使用主流 CLI 的效率派。 |
| **Mac 平台，爱看顺手 Diff + 怕漏掉审批导致 Agent 挂机空转** | `**<font style="color:#601BDE;">Bencra</font>**`**✅** | 1、**Hook 精准识别** `<font style="background-color:#f0f4f9;">Waiting</font>` 状态并联动**飞书推送**，解决卡在审批或报错等待；   2、**终端旁审 Diff**，高频小步的 Code Review   3、**原生 macOS 体验**与工程克制 |
| **坚决要求 100% 开源无遥测 + 图形化 Diff 审阅** | `**<font style="color:#601BDE;">Superset</font>**`  | **开源生态首选**。Superset 支持一键切回本地 IDE（VS Code/Cursor）审阅；Nimbalyst 纯 MIT 无账号墙带 iOS 伴侣。 |
| **极致极简、零内存开销、绝对尊重本地安全策略** | `**<font style="color:#601BDE;">Claude Squad</font>**` | **纯终端 TUI 首选**。Go + tmux 驱动，不改任何启动参数，零侵入，老派黑客最爱。 |


当前的技术栈：Mac + Python 开发， 多模型混编（Antigravity 付费主力 + Codex / Gemini / DeepSeek 免费额度），需要 Worktree 并行隔离，要解决「看不过来、审核麻烦」。**如果愿意花钱，最省心就是 **`**<font style="color:#601BDE;">Bencra</font>**`**！ **<mark>使用建议：</mark>

+ **算力分工** ：Antigravity（付费主力）：日常的主战力，负责核心架构设计、强上下文关联的复杂 Python 业务逻辑以及深度重构；**Bencra + 免费额度**： 付费额度用完，或者独立功能模块、数据处理脚本等。DeepSeek 额度可以通过 Claude Code 这类支持自定义 API 端点的 CLI 接入，伪装成主力 CLI 挂进 Bencra 里跑白嫖任务。
+ **验收闭环：** 启用后第一时间把终端状态 Hook 和飞书 Webhook 通知接好，派发完多个并发任务后即可放心切走，只在收到「等待审批 / 任务完成」的提醒时再切回处理。保留 CLI 默认的权限确认策略，收到提醒后先通过 Bencra 的终端旁审 Diff 面板扫一遍增删改，确认没有误删代码或幻觉逻辑后，直接在隔离终端里跑一遍 `<font style="background-color:#f0f4f9;">pytest</font>` 局部测试，绿灯通过再执行合并。
+ **优化 Python 多任务并发环境与颗粒度：** 由于多个并发任务会同时拉起独立的 Worktree 工作目录，切忌在每个新任务里重复执行 `<font style="background-color:#f0f4f9;">pip install</font>`，建议项目统一使用 `<font style="background-color:#f0f4f9;">uv</font>` 依赖管理工具实现秒级硬链接环境初始化，或在任务启动脚本中自动将主仓库的 `<font style="background-color:#f0f4f9;">.venv</font>` 软链接到临时目录。同时在派活时尽量按独立文件或独立模块拆分任务边界（例如一个 Agent 写接口路由、另一个写对应单测），从源头上避免多路并行修改同一文件导致的合并冲突。

---

## ps: Orca 保姆级从 0 到 1 教程
[https://x.com/Pluvio9yte/status/2128488283781116005](https://x.com/Pluvio9yte/status/2128488283781116005)




