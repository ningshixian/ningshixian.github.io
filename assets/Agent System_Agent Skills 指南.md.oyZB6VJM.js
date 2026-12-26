import{_ as a,o as n,c as p,a4 as l}from"./chunks/framework.CDVCf0yS.js";const i="/assets/93b6b585b493af75.FbPGA1gN.png",t="/assets/e90f3a0bc30e16e3.BTY6Y8XN.png",e="/assets/bd769ecb4cdbb02f.wClFgO6q.png",o="/assets/729fa46f80bc1bed.yC9d3alJ.png",r="/assets/a4e4ff5bacdf8233.Bod34OcB.png",b=JSON.parse('{"title":"Agent Skills 指南","description":"","frontmatter":{},"headers":[],"relativePath":"Agent System/Agent Skills 指南.md","filePath":"Agent System/Agent Skills 指南.md"}'),h={name:"Agent System/Agent Skills 指南.md"};function k(c,s,d,g,u,m){return n(),p("div",null,[...s[0]||(s[0]=[l(`<h1 id="agent-skills-指南" tabindex="-1">Agent Skills 指南 <a class="header-anchor" href="#agent-skills-指南" aria-label="Permalink to &quot;Agent Skills 指南&quot;">​</a></h1><blockquote><p>26 年看过最完整全面、质量最高的 Skills 构建指南，来自 Anthropic 发布的一份 32 页的官方指南——《<a href="https://resources.anthropic.com/hubfs/The-Complete-Guide-to-Building-Skill-for-Claude.pdf" target="_blank" rel="noreferrer">The Complete Guide to Building Skills for Claude</a>》，手把手教你怎么把自己的工作流程、领域知识封装成 AI 能自动执行的&quot;技能包&quot;。</p><ul><li><a href="https://mp.weixin.qq.com/s/BKJHBoqkKqDE_uGN5p4vog" target="_blank" rel="noreferrer">为 Claude 构建 Skills 深度完整指南（中文版）</a></li></ul></blockquote><div class="info custom-block"><p class="custom-block-title">INFO</p><p><strong>Skills 的主要优势</strong>：</p><ul><li><strong>可靠执行特定工作流</strong>：如自动修复 CI 失败、集成任务管理工具等。</li><li>📦 <strong>即插即用</strong>：技能以文件夹形式分发（含 <code>&lt;font style=&quot;color:#060A26;&quot;&gt;SKILL.md&lt;/font&gt;</code> + 脚本），支持跨平台（如从 Claude 迁移到 Codex）。</li><li>🔒 <strong>渐进披露</strong>：模型仅在任务相关时加载完整逻辑，避免上下文污染；</li><li><strong>可扩展</strong>：支持可选脚本、参考文档和资源文件。</li></ul></div><h2 id="一、skill是什么-避免每次都-重新教-ai" tabindex="-1">一、<strong>Skill是什么：避免每次都&quot;重新教&quot;AI</strong> <a class="header-anchor" href="#一、skill是什么-避免每次都-重新教-ai" aria-label="Permalink to &quot;一、**Skill是什么：避免每次都&quot;重新教&quot;AI**&quot;">​</a></h2><blockquote><p>Agent Skills 定义“能力”，MCP 提供“工具”，A2A 实现“协作”。</p></blockquote><p>Skill的诞生源于一个问题：</p><p><strong><u>每次都要“重新教”AI</u></strong></p><p>我们用 AI 的时候，经常会遇到这些麻烦：</p><ul><li>每次都要写长提示词：你想让 Claude 帮你写周报，得告诉它格式、风格、重点……下周又得重新说一遍。</li><li>流程记不住：你有一套固定的数据分析流程，但 Claude 不会主动记住，每次都要重新描述。</li><li>多步骤任务容易乱：比如“先搜索资料，再整理要点，最后生成报告”，得一步步盯着，生怕它跳步骤或者理解错。</li></ul><p>这就像你每次做西红柿炒蛋，都要重新查菜谱一样——<strong>明明是熟练的事，却总要从头来。</strong></p><p><strong><u>解决方案：Skill = 可复用的工作方法</u></strong></p><p><mark>Skill 是一个文件夹，里面装着一套标准化的指令。你把自己的工作方法、团队规范、领域知识写进去，Claude 就能按照你的方式自动执行。</mark></p><p>Anthropic 用了一句话概括：<strong>“Teach Claude once, benefit every time”</strong>（教一次，终身受益）。</p><p>这不是什么高大上的技术概念，就是把<mark>专家经验固化下来</mark>，让每次执行都按最佳实践来。</p><h2 id="二、skill-的核心设计-渐进式披露" tabindex="-1">**二、Skill 的核心设计：**渐进式披露 <a class="header-anchor" href="#二、skill-的核心设计-渐进式披露" aria-label="Permalink to &quot;**二、Skill 的核心设计：**渐进式披露&quot;">​</a></h2><p>Skill 的核心设计思想叫**<mark>渐进式披露</mark>**<mark>（Progressive Disclosure）</mark>，以节省你的上下文窗口。</p><p>什么意思？就是不一股脑把所有内容塞进 AI 的上下文，而是分三层按需加载。</p><p><strong><mark>第一层：YAML fro</mark><mark>ntmatter（</mark><mark>100 tokens</mark><mark>）</mark></strong></p><p><strong>这一层始终驻留在 Claude 的系统提示里。只包含两个字段：</strong><code>&lt;font style=&quot;color:rgba(0, 0, 0, 0.9);background-color:rgba(0, 0, 0, 0.05) !important;&quot;&gt;name&lt;/font&gt;</code> 和 <code>&lt;font style=&quot;color:rgba(0, 0, 0, 0.9);background-color:rgba(0, 0, 0, 0.05) !important;&quot;&gt;description&lt;/font&gt;</code>。</p><p>作用是告诉 Claude：<strong><u>“这个 Skill 是干什么的，什么时候该用。”</u></strong></p><p>举个例子：</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>---</span></span>
<span class="line"><span>name:linear-sprint-planning</span></span>
<span class="line"><span>description:管理Linear项目工作流，包括冲刺规划、任务创建和状态追踪。当用户提到&quot;sprint&quot;、&quot;Linear任务&quot;或&quot;创建ticket&quot;时使用。</span></span>
<span class="line"><span>---</span></span></code></pre></div><p>当智能体启动时，它会扫描所有已安装的技能文件夹，<strong>仅读取每个 <strong><code>**&lt;font style=&quot;color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);&quot;&gt;SKILL.md&lt;/font&gt;**</code></strong> 的 Frontmatter 部分</strong>，将这些元数据加载到系统提示词中。根据实测数据，每个技能的元数据仅消耗约 <strong>100 个 token</strong>。即使你安装了 50 个技能，初始的上下文消耗也只有约 5,000 个 token。</p><p><strong><mark>第二层：SKILL.md 主体</mark></strong></p><p>当 Claude 判断当前任务与这个 Skill 相关时，才会加载这一层。<strong><u>这里包含完整的指令、工作流、示例。</u></strong></p><p><strong><mark>第三层：附加资源（Scripts &amp; References）</mark></strong></p><p>这是按需加载的外部文件。只有当 Skill 被触发，且 Claude 需要执行特定脚本或查阅参考资料时，这些内容才会被读取。</p><p><strong><u>为什么要这样设计？</u></strong></p><p>想象一下，你有 20 个 Skill。如果每个 Skill 的完整内容都常驻上下文，你的 token 窗口早就爆了。</p><p>渐进式披露确保只有相关 Skill 的完整内容会被加载。不相关的 Skill 只占 100 tokens，不会干扰 Claude 的思考。</p><p>智能体按需逐步加载，既节省了上下文 Token，又避免了信息干扰和“上下文腐烂”问题</p><p><strong><mark>另外，这种设计有两个关键优势：</mark></strong></p><ol><li><strong>无限的知识容量</strong>：通过脚本和外部文件，技能可以&quot;携带&quot;远超上下文限制的知识。例如，一个数据分析技能可以附带一个 1GB 的数据文件和一个查询脚本，智能体通过执行脚本来访问数据，而无需将整个数据集加载到上下文中。</li><li><strong>确定性执行</strong>：复杂的计算、数据转换、格式解析等任务交给代码执行，避免了 LLM 生成过程中的不确定性和幻觉问题。</li></ol><p><img src="`+i+`" alt="图 1 Agent Skills 渐进式披露三层架构"></p><h2 id="三、skill的官方构建指南" tabindex="-1">三、Skill的官方构建指南 <a class="header-anchor" href="#三、skill的官方构建指南" aria-label="Permalink to &quot;三、Skill的官方构建指南&quot;">​</a></h2><p>理解了三层加载的设计逻辑，接下来看具体怎么构建。核心就是写好 SKILL.md 文件里的两部分内容。</p><h3 id="第一步-写-yaml-frontmatter" tabindex="-1"><strong><mark>第一步：写 YAML frontmatter</mark></strong> <a class="header-anchor" href="#第一步-写-yaml-frontmatter" aria-label="Permalink to &quot;**&lt;mark&gt;第一步：写 YAML frontmatter&lt;/mark&gt;**&quot;">​</a></h3><p>这是 Skill 的“身份证”，始终驻留在 Claude 的系统提示里。</p><div class="language-markdown vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">markdown</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span style="--shiki-light:#005CC5;--shiki-light-font-weight:bold;--shiki-dark:#79B8FF;--shiki-dark-font-weight:bold;">---</span></span>
<span class="line"><span style="--shiki-light:#005CC5;--shiki-light-font-weight:bold;--shiki-dark:#79B8FF;--shiki-dark-font-weight:bold;"># === 必需字段 ===</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">name: my-skill-name</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">description: 这个技能的作用。什么时候应该使用它。</span></span>
<span class="line"><span style="--shiki-light:#005CC5;--shiki-light-font-weight:bold;--shiki-dark:#79B8FF;--shiki-dark-font-weight:bold;">---</span></span></code></pre></div><p><strong><mark>为什么 description 这么重要？</mark></strong></p><p>Anthropic 给的目标是：90% 的相关查询应该自动触发 Skill。</p><p><strong>如果你的 Skill 触发不准，90% 的问题都出在 description 上。</strong></p><p><strong><u>关键技巧：</u></strong></p><ul><li>包含用户会说的具体短语（“冲刺规划”“创建任务”“设计规范”）</li><li>提到相关的文件类型（.fig、.csv、PDF）</li><li>说清楚适用场景，避免模糊表达</li></ul><h3 id="第二步-写-skill-md-主体指令" tabindex="-1"><strong><mark>第二步：写 SKILL.md 主体指令</mark></strong> <a class="header-anchor" href="#第二步-写-skill-md-主体指令" aria-label="Permalink to &quot;**&lt;mark&gt;第二步：写 SKILL.md 主体指令&lt;/mark&gt;**&quot;">​</a></h3><p>frontmatter 之后，就是完整的工作流指令。Anthropic 推荐的结构：</p><div class="language-markdown vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">markdown</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span style="--shiki-light:#005CC5;--shiki-light-font-weight:bold;--shiki-dark:#79B8FF;--shiki-dark-font-weight:bold;">--- </span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">name: your-skill </span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">description: [</span><span style="--shiki-light:#032F62;--shiki-light-text-decoration:underline;--shiki-dark:#DBEDFF;--shiki-dark-text-decoration:underline;">...</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">]</span></span>
<span class="line"><span style="--shiki-light:#005CC5;--shiki-light-font-weight:bold;--shiki-dark:#79B8FF;--shiki-dark-font-weight:bold;">---</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> </span></span>
<span class="line"><span style="--shiki-light:#005CC5;--shiki-light-font-weight:bold;--shiki-dark:#79B8FF;--shiki-dark-font-weight:bold;"># 技能名称</span></span>
<span class="line"><span style="--shiki-light:#005CC5;--shiki-light-font-weight:bold;--shiki-dark:#79B8FF;--shiki-dark-font-weight:bold;">## 功能描述 </span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">（对技能的详细介绍，包括使用场景、技术背景等）</span></span>
<span class="line"></span>
<span class="line"><span style="--shiki-light:#005CC5;--shiki-light-font-weight:bold;--shiki-dark:#79B8FF;--shiki-dark-font-weight:bold;">## 使用方法/Instructions </span></span>
<span class="line"><span style="--shiki-light:#005CC5;--shiki-light-font-weight:bold;--shiki-dark:#79B8FF;--shiki-dark-font-weight:bold;">### Step 1: [</span><span style="--shiki-light:#032F62;--shiki-light-text-decoration:underline;--shiki-dark:#DBEDFF;--shiki-dark-text-decoration:underline;">第一个主要步骤</span><span style="--shiki-light:#005CC5;--shiki-light-font-weight:bold;--shiki-dark:#79B8FF;--shiki-dark-font-weight:bold;">] </span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">清楚解释发生什么。 </span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">示例： </span></span>
<span class="line"><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">\\\`\\\`\\\`</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">bash </span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">python scripts/fetch_data.py --project-id PROJECT_ID </span></span>
<span class="line"><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">\\\`\\\`\\\`</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> </span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">预期输出：[</span><span style="--shiki-light:#032F62;--shiki-light-text-decoration:underline;--shiki-dark:#DBEDFF;--shiki-dark-text-decoration:underline;">描述成功的样子</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">] </span></span>
<span class="line"><span style="--shiki-light:#005CC5;--shiki-light-font-weight:bold;--shiki-dark:#79B8FF;--shiki-dark-font-weight:bold;">### Step 2: [</span><span style="--shiki-light:#032F62;--shiki-light-text-decoration:underline;--shiki-dark:#DBEDFF;--shiki-dark-text-decoration:underline;">第二个主要步骤</span><span style="--shiki-light:#005CC5;--shiki-light-font-weight:bold;--shiki-dark:#79B8FF;--shiki-dark-font-weight:bold;">] </span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">...（根据需要添加更多步骤） </span></span>
<span class="line"></span>
<span class="line"><span style="--shiki-light:#005CC5;--shiki-light-font-weight:bold;--shiki-dark:#79B8FF;--shiki-dark-font-weight:bold;">## Examples </span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-light-font-weight:bold;--shiki-dark:#E1E4E8;--shiki-dark-font-weight:bold;">**示例 1：[</span><span style="--shiki-light:#032F62;--shiki-light-text-decoration:underline;--shiki-dark:#DBEDFF;--shiki-dark-text-decoration:underline;">常见场景</span><span style="--shiki-light:#24292E;--shiki-light-font-weight:bold;--shiki-dark:#E1E4E8;--shiki-dark-font-weight:bold;">]**</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> </span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">用户说：&quot;Set up a new marketing campaign&quot; </span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">执行动作： </span></span>
<span class="line"><span style="--shiki-light:#E36209;--shiki-dark:#FFAB70;">1.</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> 通过 MCP 获取现有 campaigns </span></span>
<span class="line"><span style="--shiki-light:#E36209;--shiki-dark:#FFAB70;">2.</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> 用提供的参数创建新 campaign </span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">结果：Campaign 创建完成，返回确认链接 </span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">（根据需要添加更多示例） </span></span>
<span class="line"></span>
<span class="line"><span style="--shiki-light:#005CC5;--shiki-light-font-weight:bold;--shiki-dark:#79B8FF;--shiki-dark-font-weight:bold;">## Troubleshooting </span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-light-font-weight:bold;--shiki-dark:#E1E4E8;--shiki-dark-font-weight:bold;">**错误：[</span><span style="--shiki-light:#032F62;--shiki-light-text-decoration:underline;--shiki-dark:#DBEDFF;--shiki-dark-text-decoration:underline;">常见错误信息</span><span style="--shiki-light:#24292E;--shiki-light-font-weight:bold;--shiki-dark:#E1E4E8;--shiki-dark-font-weight:bold;">]**</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> </span></span>
<span class="line"><span style="--shiki-light:#E36209;--shiki-dark:#FFAB70;">-</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> 原因：[</span><span style="--shiki-light:#032F62;--shiki-light-text-decoration:underline;--shiki-dark:#DBEDFF;--shiki-dark-text-decoration:underline;">为什么发生</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">] </span></span>
<span class="line"><span style="--shiki-light:#E36209;--shiki-dark:#FFAB70;">-</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> 解决：[</span><span style="--shiki-light:#032F62;--shiki-light-text-decoration:underline;--shiki-dark:#DBEDFF;--shiki-dark-text-decoration:underline;">如何修复</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">] </span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">（根据需要添加更多错误案例）</span></span></code></pre></div><p><strong><mark>写指令的三个黄金原则：</mark></strong></p><p><strong><u>1. 具体且可执行</u></strong></p><p>❌ 不好：</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>Validate the data before proceeding.</span></span></code></pre></div><p>✅ 好：</p><div class="language-markdown vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">markdown</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">运行 </span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">\`python scripts/validate.py --input {filename}\`</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> 检查数据格式。 </span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> </span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">如果验证失败，常见问题包括： </span></span>
<span class="line"><span style="--shiki-light:#E36209;--shiki-dark:#FFAB70;">-</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> 缺少必填字段（添加到 CSV） </span></span>
<span class="line"><span style="--shiki-light:#E36209;--shiki-dark:#FFAB70;">-</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> 日期格式无效（使用 YYYY-MM-DD）</span></span></code></pre></div><p><strong><u>2. 包含错误处理</u></strong></p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>## 常见问题 </span></span>
<span class="line"><span> </span></span>
<span class="line"><span>### MCP 连接失败 </span></span>
<span class="line"><span> </span></span>
<span class="line"><span>如果看到 &quot;Connection refused&quot;： </span></span>
<span class="line"><span>1. 验证 MCP 服务器正在运行：检查 Settings &gt; Extensions </span></span>
<span class="line"><span>2. 确认 API key 有效 </span></span>
<span class="line"><span>3. 尝试重新连接：Settings &gt; Extensions &gt; [Your Service] &gt; Reconnect</span></span></code></pre></div><p><strong><u>3. 引用外部资源要清晰</u></strong></p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>在编写查询之前，查阅 \`references/api-patterns.md\` 了解： </span></span>
<span class="line"><span>- 速率限制指南 </span></span>
<span class="line"><span>- 分页模式 </span></span>
<span class="line"><span>- 错误代码和处理</span></span></code></pre></div><h3 id="第三步-可选的辅助文件" tabindex="-1"><strong><u>第三步：可选的辅助文件</u></strong> <a class="header-anchor" href="#第三步-可选的辅助文件" aria-label="Permalink to &quot;**&lt;u&gt;第三步：可选的辅助文件&lt;/u&gt;**&quot;">​</a></h3><p><mark>完整的 Skill 文</mark><mark>件夹结构：</mark></p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>your-skill-name/ </span></span>
<span class="line"><span>├── SKILL.md              # 必需 - 主文件 </span></span>
<span class="line"><span>├── scripts/              # 可选 - 可执行代码 </span></span>
<span class="line"><span>│   ├── process_data.py </span></span>
<span class="line"><span>│   └── validate.sh </span></span>
<span class="line"><span>├── references/           # 可选 - 详细参考文档 </span></span>
<span class="line"><span>│   ├── api-guide.md </span></span>
<span class="line"><span>│   └── best-practices.md</span></span>
<span class="line"><span>└── assets/               # 可选 - 产出物模板等 </span></span>
<span class="line"><span>    └── report-template.md</span></span></code></pre></div><p><strong><u>关键规则：</u></strong></p><ul><li><strong>文件必须叫 <strong><code>**&lt;font style=&quot;color:rgb(44, 44, 44) !important;background-color:rgba(0, 0, 0, 0.05) !important;&quot;&gt;SKILL.md&lt;/font&gt;**</code></strong>（大小写敏感）</strong></li><li><strong>文件夹名用 kebab-case</strong></li><li>不要在 Skill 文件夹里放 README.md（会干扰加载）</li></ul><h2 id="四、编写高质量-skills-的原则" tabindex="-1">四、编写高质量 Skills 的原则 <a class="header-anchor" href="#四、编写高质量-skills-的原则" aria-label="Permalink to &quot;四、编写高质量 Skills 的原则&quot;">​</a></h2><blockquote><p><a href="https://github.com/datawhalechina/hello-agents/blob/main/Extra-Chapter/Extra05-AgentSkills%E8%A7%A3%E8%AF%BB.md" target="_blank" rel="noreferrer">hello-agents/Extra-Chapter /Extra05-AgentSkills解读.md</a></p><p><a href="https://github.com/datawhalechina/hello-agents/blob/main/Extra-Chapter/Extra08-%E5%A6%82%E4%BD%95%E5%86%99%E5%87%BA%E5%A5%BD%E7%9A%84Skill.md#%E4%B8%89skill-creator-%E7%9A%84%E6%95%B4%E4%BD%93%E6%A1%86%E6%9E%B6" target="_blank" rel="noreferrer">hello-agents/Extra-Chapter/Extra08-如何写出好的Skill.md</a></p></blockquote><p>根据 Anthropic 官方文档和社区最佳实践，编写有效的 Skills 需要遵循以下原则：</p><h3 id="_1-精准的-description" tabindex="-1">1. 精准的 Description <a class="header-anchor" href="#_1-精准的-description" aria-label="Permalink to &quot;1. 精准的 Description&quot;">​</a></h3><p><code>&lt;font style=&quot;color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);&quot;&gt;description&lt;/font&gt;</code> 是智能体决策的关键。它应该：</p><ul><li><strong>精确定义适用范围</strong>：避免模糊的描述如&quot;帮助处理数据&quot;</li><li><strong>包含触发关键词</strong>：让智能体能够匹配用户意图</li><li><strong>说明独特价值</strong>：与其他技能区分开来</li></ul><p>❌ <strong>不好的 description</strong>：</p><p><mark>description: 处理数据库查询</mark></p><p>✅ <strong>好的 description</strong>：</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>description: &gt;</span></span>
<span class="line"><span>  将中文业务问题转换为 SQL 查询并分析 MySQL employees 示例数据库。</span></span>
<span class="line"><span>  适用于员工信息查询、薪资统计、部门分析、职位变动历史等场景。</span></span>
<span class="line"><span>  当用户询问关于员工、薪资、部门的数据时使用此技能。</span></span></code></pre></div><h3 id="_2-模块化与单一职责" tabindex="-1">2. 模块化与单一职责 <a class="header-anchor" href="#_2-模块化与单一职责" aria-label="Permalink to &quot;2. 模块化与单一职责&quot;">​</a></h3><p>一个 Skill 应该专注于一个明确的领域或任务类型。如果一个 Skill 试图做太多事情，会导致：</p><ul><li>Description 过于宽泛，匹配精度下降</li><li>指令内容过长，浪费上下文</li><li>难以维护和更新</li></ul><p><strong>建议</strong>：与其创建一个&quot;通用数据分析&quot;技能，不如创建多个专门的技能：</p><ul><li><code>&lt;font style=&quot;color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);&quot;&gt;mysql-employees-analysis&lt;/font&gt;</code>：专门分析 employees 数据库</li><li><code>&lt;font style=&quot;color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);&quot;&gt;sales-data-analysis&lt;/font&gt;</code>：专门分析销售数据</li><li><code>&lt;font style=&quot;color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);&quot;&gt;user-behavior-analysis&lt;/font&gt;</code>：专门分析用户行为数据</li></ul><h3 id="_3-确定性优先原则" tabindex="-1">3. 确定性优先原则 <a class="header-anchor" href="#_3-确定性优先原则" aria-label="Permalink to &quot;3. 确定性优先原则&quot;">​</a></h3><p>对于复杂的、需要精确执行的任务，优先使用脚本而不是依赖 LLM 生成。例如，在数据导出场景中，与其让 LLM 生成 Excel 二进制内容（容易出错），不如编写一个专门的脚本来处理这个任务，SKILL.md 中只需要指导智能体何时调用这个脚本即可。</p><h3 id="_4-渐进式披露策略" tabindex="-1">4. 渐进式披露策略 <a class="header-anchor" href="#_4-渐进式披露策略" aria-label="Permalink to &quot;4. 渐进式披露策略&quot;">​</a></h3><p>合理利用三层结构，将信息按重要性和使用频率分层：</p><ul><li><strong>SKILL.md 主体</strong>：放置核心工作流、常用模式</li><li><strong>附加文档</strong>（如 <code>&lt;font style=&quot;color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);&quot;&gt;advanced.md&lt;/font&gt;</code>）：放置高级用法、边缘情况</li><li><strong>数据文件</strong>：放置大型参考数据，通过脚本按需查询</li></ul><h2 id="五、实践" tabindex="-1">五、实践 <a class="header-anchor" href="#五、实践" aria-label="Permalink to &quot;五、实践&quot;">​</a></h2><h3 id="三大场景-看懂-skill-适合做什么" tabindex="-1">三大场景，看懂 Skill 适合做什么 <a class="header-anchor" href="#三大场景-看懂-skill-适合做什么" aria-label="Permalink to &quot;三大场景，看懂 Skill 适合做什么&quot;">​</a></h3><p>Anthropic 总结了三大典型应用场景****</p><p><strong><mark>场景一：文档类型的工作</mark></strong></p><p>不需要外部工具，完全使用 Claude 内置能力。<strong>比如生成前端设计、PPT、合同模板、数据分析报告。</strong></p><p>典型案例：<code>&lt;font style=&quot;color:rgba(0, 0, 0, 0.9);background-color:rgba(0, 0, 0, 0.05) !important;&quot;&gt;frontend-design&lt;/font&gt;</code> skill</p><p>它的 description 是：</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>创建独特的、生产级的前端界面，具有高设计质量。用于构建 Web 组件、页面、工件、海报或应用程序。</span></span></code></pre></div><p><strong><u>关键技术点：</u></strong></p><ul><li>嵌入风格指南和品牌标准</li><li>使用模板结构确保输出一致</li><li>最终输出前有质量检查清单</li></ul><p><strong><mark>场景二：工作流自动化</mark></strong></p><p><strong>多步骤流程，需要一致的方法论。</strong></p><p>典型案例：<code>[&lt;font style=&quot;background-color:rgba(0, 0, 0, 0.05) !important;&quot;&gt;skill-creator&lt;/font&gt;](https://github.com/anthropics/skills/tree/main/skills/skill-creator)</code> skill</p><p>创建 Skill 的工具本身也是个 Skill。</p><p>它的工作流包括：</p><ol><li>引导用户定义使用场景</li><li>生成 frontmatter</li><li>指导编写指令</li><li>验证和迭代</li></ol><p><strong><u>关键技术点：</u></strong></p><ul><li>步骤之间有验证门控</li><li>内置审查和改进建议</li><li>支持迭代优化循环</li></ul><p><strong><mark>场景三：MCP 增强</mark></strong></p><p>这是最有潜力的方向。你已经有 MCP 提供工具访问，Skill 负责封装&quot;怎么用好这些工具&quot;的知识。</p><p>典型案例：Sentry 官方发布的 <code>&lt;font style=&quot;color:rgba(0, 0, 0, 0.9);background-color:rgba(0, 0, 0, 0.05) !important;&quot;&gt;sentry-code-review&lt;/font&gt;</code> skill</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>使用 Sentry 的错误监控数据（通过 MCP 服务器）自动分析和修复 GitHub Pull Request 中检测到的 bug。</span></span></code></pre></div><p>它不只是调用 MCP 工具，而是封装了一整套工作流程：</p><ol><li>从 Sentry 获取错误数据</li><li>分析错误与代码的关联</li><li>在 GitHub PR 中自动生成修复建议</li></ol><p><strong><u>关键技术点：</u></strong></p><ul><li>编排多个 MCP 调用（按顺序、有依赖）</li><li>嵌入领域专家知识（Sentry 的错误分析逻辑）</li><li>处理常见错误和边界情况</li></ul><h3 id="直接套用到你的工作场景" tabindex="-1">直接套用到你的工作场景 <a class="header-anchor" href="#直接套用到你的工作场景" aria-label="Permalink to &quot;直接套用到你的工作场景&quot;">​</a></h3><p>**Anthropic 在指南中总结了五种经过验证的工作流模式。**这些模式可以直接套用到你的场景中。</p><p><strong><mark>模式 1：顺序工作流编排</mark></strong></p><p><strong>适用于有明确先后顺序的多步骤流程。</strong></p><p>示例：客户入职流程</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>Step 1: 创建账户（调用 create_customer）</span></span>
<span class="line"><span>Step 2: 设置支付方式（等待验证）</span></span>
<span class="line"><span>Step 3: 创建订阅（使用 Step 1 的 customer_id）</span></span>
<span class="line"><span>Step 4: 发送欢迎邮件</span></span></code></pre></div><p><strong><u>关键技巧：明确步骤依赖、每步验证、失败时回滚。</u></strong></p><p><strong><mark>模式 2：</mark><mark>多 MCP 协调</mark></strong></p><p><strong>一个工作流跨越多个服务。</strong></p><p>示例：设计到开发的交接流程</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>Phase 1: Figma MCP → 导出设计资源和规格</span></span>
<span class="line"><span>Phase 2: Drive MCP → 存储资源并生成分享链接</span></span>
<span class="line"><span>Phase 3: Linear MCP → 创建开发任务并附加资源链接</span></span>
<span class="line"><span>Phase 4: Slack MCP → 在 #engineering 频道通知团队</span></span></code></pre></div><p><strong><u>关键技巧：清晰划分阶段、数据在服务间传递、每阶段验证后再进入下一阶段。</u></strong></p><p><strong><mark>模式 3：迭代优化</mark></strong></p><p><strong>输出质量可以通过多轮迭代提升的场景。</strong></p><p>示例：报告生成</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>1. 生成初稿</span></span>
<span class="line"><span>2. 运行验证脚本，检查问题（缺失章节、格式不一致、数据错误）</span></span>
<span class="line"><span>3. 针对问题进行修正</span></span>
<span class="line"><span>4. 重新验证</span></span>
<span class="line"><span>5. 重复直到质量达标</span></span></code></pre></div><p><strong><u>关键技巧：明确质量标准、写脚本自动检查、设定停止条件（不能无限迭代）。</u></strong></p><p><strong><mark>模式 4：上下文感知工具选择</mark></strong></p><p><strong>同样的目标，但根据不同上下文选择不同工具。</strong></p><p>示例：智能文件存储</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>根据文件类型和大小决策：</span></span>
<span class="line"><span>- &gt;10MB：云存储 MCP</span></span>
<span class="line"><span>- 协作文档：Notion/Docs MCP</span></span>
<span class="line"><span>- 代码文件：GitHub MCP</span></span>
<span class="line"><span>- 临时文件：本地存储</span></span></code></pre></div><p><strong><u>关键技巧：清晰的决策标准、备选方案、向用户解释为什么选择这个工具。</u></strong></p><p><strong><mark>模式 5：领域专用智能</mark></strong></p><p><strong>在工具调用之外，嵌入领域专业知识。</strong></p><p>示例：金融合规检查</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>调用支付 MCP 之前：</span></span>
<span class="line"><span>1. 检查制裁名单</span></span>
<span class="line"><span>2. 验证管辖区域是否允许</span></span>
<span class="line"><span>3. 评估风险等级</span></span>
<span class="line"><span>4. 记录合规决策</span></span>
<span class="line"><span>通过后：执行支付</span></span>
<span class="line"><span>拒绝后：标记审核、创建合规案例</span></span></code></pre></div><p><strong><u>关键技巧：把领域规则编码进 Skill、合规检查先于行动、完整的审计日志。</u></strong></p><h3 id="mysql-skill-官方示例" tabindex="-1">MySQL Skill 官方示例 <a class="header-anchor" href="#mysql-skill-官方示例" aria-label="Permalink to &quot;MySQL Skill 官方示例&quot;">​</a></h3><p>让我们通过 Anthropic 社区的一个真实案例，了解 Agent Skills 的具体应用。这个技能用于分析 MySQL 官方的 <code>&lt;font style=&quot;color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);&quot;&gt;employees&lt;/font&gt;</code> 示例数据库。</p><p><strong><mark>技能文件结构</mark></strong></p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>skills/mysql-employees-analysis/</span></span>
<span class="line"><span>├── SKILL.md          # 主技能文件（包含元数据和详细指令）</span></span>
<span class="line"><span>└── db_schema.sql     # 数据库结构参考（可选，按需加载）</span></span></code></pre></div><p><strong><mark>SKILL.md 核心内容示例</mark></strong></p><p>这个技能的 Frontmatter（元数据层）：</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>---</span></span>
<span class="line"><span>name: mysql-employees-analysis</span></span>
<span class="line"><span>description: &gt;</span></span>
<span class="line"><span>  将中文业务问题转换为 SQL 查询并分析 MySQL employees 示例数据库。</span></span>
<span class="line"><span>  适用于员工信息查询（如&quot;工号12345的员工信息&quot;）、</span></span>
<span class="line"><span>  薪资统计（如&quot;平均薪资最高的部门&quot;）、</span></span>
<span class="line"><span>  部门分析（如&quot;各部门人数分布&quot;）、</span></span>
<span class="line"><span>  职位变动历史（如&quot;某员工的晋升路径&quot;）等场景。</span></span>
<span class="line"><span>version: 1.0.0</span></span>
<span class="line"><span>allowed_tools: [execute_sql]</span></span>
<span class="line"><span>tags: [database, mysql, sql, employees, analysis]</span></span>
<span class="line"><span>---</span></span>
<span class="line"><span></span></span>
<span class="line"><span># MySQL 员工数据库分析技能</span></span>
<span class="line"><span></span></span>
<span class="line"><span>## 概述</span></span>
<span class="line"><span></span></span>
<span class="line"><span>这个技能专门用于分析 MySQL 官方提供的 \`employees\` 示例数据库。</span></span>
<span class="line"><span>该数据库包含约 300,000 名虚拟员工的记录，涵盖 1985-2000 年的数据。</span></span>
<span class="line"><span></span></span>
<span class="line"><span>**核心能力**：</span></span>
<span class="line"><span>- 理解中文自然语言的业务问题</span></span>
<span class="line"><span>- 转换为高效的 SQL 查询</span></span>
<span class="line"><span>- 执行查询并解读结果</span></span>
<span class="line"><span>- 提供业务洞察和数据解读</span></span>
<span class="line"><span></span></span>
<span class="line"><span>## 数据库结构</span></span>
<span class="line"><span></span></span>
<span class="line"><span>### 核心表结构</span></span>
<span class="line"><span></span></span>
<span class="line"><span>| 表名           | 说明         | 关键字段                                                     |</span></span>
<span class="line"><span>| -------------- | ------------ | ------------------------------------------------------------ |</span></span>
<span class="line"><span>| \`employees\`    | 员工基本信息 | emp_no, birth_date, first_name, last_name, gender, hire_date |</span></span>
<span class="line"><span>| \`salaries\`     | 薪资历史     | emp_no, salary, from_date, to_date                           |</span></span>
<span class="line"><span>| \`titles\`       | 职位历史     | emp_no, title, from_date, to_date                            |</span></span>
<span class="line"><span>| \`dept_emp\`     | 员工部门关系 | emp_no, dept_no, from_date, to_date                          |</span></span>
<span class="line"><span>| \`dept_manager\` | 部门经理     | emp_no, dept_no, from_date, to_date                          |</span></span>
<span class="line"><span>| \`departments\`  | 部门信息     | dept_no, dept_name                                           |</span></span>
<span class="line"><span></span></span>
<span class="line"><span>### 关键约定</span></span>
<span class="line"><span></span></span>
<span class="line"><span>⚠️ **重要**：\`to_date = &#39;9999-01-01&#39;\` 表示&quot;当前有效&quot;的记录。</span></span>
<span class="line"><span>查询&quot;当前&quot;状态时（如现任员工、当前薪资），必须加此过滤条件。</span></span>
<span class="line"><span></span></span>
<span class="line"><span>完整的表结构参见：\`db_schema.sql\`</span></span>
<span class="line"><span></span></span>
<span class="line"><span>## 工作流程</span></span>
<span class="line"><span></span></span>
<span class="line"><span>### 第一步：理解需求</span></span>
<span class="line"><span></span></span>
<span class="line"><span>仔细分析用户的中文描述，识别：</span></span>
<span class="line"><span>- **查询目标**：要查什么数据？（员工、薪资、部门...）</span></span>
<span class="line"><span>- **筛选条件**：有什么限制？（特定部门、时间范围、薪资区间...）</span></span>
<span class="line"><span>- **聚合维度**：需要统计吗？（平均值、总数、排名...）</span></span>
<span class="line"><span>- **时间范围**：是历史数据还是当前状态？</span></span>
<span class="line"><span></span></span>
<span class="line"><span>### 第二步：构建 SQL</span></span>
<span class="line"><span></span></span>
<span class="line"><span>根据需求选择合适的查询模式（见下方&quot;常见查询模式&quot;）。</span></span>
<span class="line"><span></span></span>
<span class="line"><span>**编写原则**：</span></span>
<span class="line"><span>1. 使用明确的表别名（如 \`e\` for employees）</span></span>
<span class="line"><span>2. JOIN 时优先使用主键/外键</span></span>
<span class="line"><span>3. 注意日期过滤（特别是 \`to_date\`）</span></span>
<span class="line"><span>4. 合理使用索引字段</span></span>
<span class="line"><span>5. 大结果集要加 LIMIT</span></span>
<span class="line"><span></span></span>
<span class="line"><span>### 第三步：执行查询</span></span>
<span class="line"><span></span></span>
<span class="line"><span>调用 \`execute_sql\` 工具执行构建好的 SQL。</span></span>
<span class="line"><span></span></span>
<span class="line"><span>\`\`\`python</span></span>
<span class="line"><span># 示例调用（智能体会自动转换为工具调用）</span></span>
<span class="line"><span>result = execute_sql(query=&quot;SELECT ...&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>### 第四步：解读结果</span></span>
<span class="line"><span></span></span>
<span class="line"><span>将查询结果转化为自然语言回答：</span></span>
<span class="line"><span>- 用表格呈现结构化数据</span></span>
<span class="line"><span>- 突出关键数据点</span></span>
<span class="line"><span>- 提供业务洞察（如趋势、异常）</span></span>
<span class="line"><span>- 如果结果为空，说明可能的原因</span></span>
<span class="line"><span></span></span>
<span class="line"><span>## 常见查询模式</span></span>
<span class="line"><span></span></span>
<span class="line"><span>### 模式 1：基础信息查询</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>-- 查询特定员工的基本信息</span></span>
<span class="line"><span>SELECT emp_no, CONCAT(first_name, &#39; &#39;, last_name) AS full_name,</span></span>
<span class="line"><span>       gender, birth_date, hire_date</span></span>
<span class="line"><span>FROM employees</span></span>
<span class="line"><span>WHERE emp_no = &lt;员工号&gt;;</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>### 模式 2：当前状态查询</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>-- 查询当前薪资最高的员工（TOP 10）</span></span>
<span class="line"><span>SELECT e.emp_no,</span></span>
<span class="line"><span>       CONCAT(e.first_name, &#39; &#39;, e.last_name) AS name,</span></span>
<span class="line"><span>       s.salary</span></span>
<span class="line"><span>FROM employees e</span></span>
<span class="line"><span>JOIN salaries s ON e.emp_no = s.emp_no</span></span>
<span class="line"><span>WHERE s.to_date = &#39;9999-01-01&#39;  -- 当前薪资</span></span>
<span class="line"><span>ORDER BY s.salary DESC</span></span>
<span class="line"><span>LIMIT 10;</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>### 模式 3：历史趋势分析</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>-- 查询某员工的薪资变化历史</span></span>
<span class="line"><span>SELECT emp_no, salary, from_date, to_date,</span></span>
<span class="line"><span>       salary - LAG(salary) OVER (ORDER BY from_date) AS increase</span></span>
<span class="line"><span>FROM salaries</span></span>
<span class="line"><span>WHERE emp_no = &lt;员工号&gt;</span></span>
<span class="line"><span>ORDER BY from_date;</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>### 模式 4：跨表关联查询</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>-- 查询各部门的平均薪资（当前）</span></span>
<span class="line"><span>SELECT d.dept_name,</span></span>
<span class="line"><span>       COUNT(DISTINCT de.emp_no) AS emp_count,</span></span>
<span class="line"><span>       ROUND(AVG(s.salary), 2) AS avg_salary</span></span>
<span class="line"><span>FROM departments d</span></span>
<span class="line"><span>JOIN dept_emp de ON d.dept_no = de.dept_no</span></span>
<span class="line"><span>JOIN salaries s ON de.emp_no = s.emp_no</span></span>
<span class="line"><span>WHERE de.to_date = &#39;9999-01-01&#39;  -- 当前在职</span></span>
<span class="line"><span>  AND s.to_date = &#39;9999-01-01&#39;   -- 当前薪资</span></span>
<span class="line"><span>GROUP BY d.dept_name</span></span>
<span class="line"><span>ORDER BY avg_salary DESC;</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>### 模式 5：复杂业务分析</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>-- 分析&quot;话语权&quot;：综合管理层级、薪资、任职时长</span></span>
<span class="line"><span>WITH manager_hierarchy AS (</span></span>
<span class="line"><span>    -- 统计每个经理管理的下属数</span></span>
<span class="line"><span>    SELECT dm.emp_no, COUNT(de.emp_no) AS subordinate_count</span></span>
<span class="line"><span>    FROM dept_manager dm</span></span>
<span class="line"><span>    JOIN dept_emp de ON dm.dept_no = de.dept_no</span></span>
<span class="line"><span>    WHERE dm.to_date = &#39;9999-01-01&#39;</span></span>
<span class="line"><span>      AND de.to_date = &#39;9999-01-01&#39;</span></span>
<span class="line"><span>      AND de.emp_no != dm.emp_no</span></span>
<span class="line"><span>    GROUP BY dm.emp_no</span></span>
<span class="line"><span>),</span></span>
<span class="line"><span>current_salary AS (</span></span>
<span class="line"><span>    -- 当前薪资</span></span>
<span class="line"><span>    SELECT emp_no, salary</span></span>
<span class="line"><span>    FROM salaries</span></span>
<span class="line"><span>    WHERE to_date = &#39;9999-01-01&#39;</span></span>
<span class="line"><span>),</span></span>
<span class="line"><span>tenure AS (</span></span>
<span class="line"><span>    -- 任职时长（年）</span></span>
<span class="line"><span>    SELECT emp_no,</span></span>
<span class="line"><span>           TIMESTAMPDIFF(YEAR, hire_date, CURDATE()) AS years_employed</span></span>
<span class="line"><span>    FROM employees</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span>SELECT e.emp_no,</span></span>
<span class="line"><span>       CONCAT(e.first_name, &#39; &#39;, e.last_name) AS name,</span></span>
<span class="line"><span>       COALESCE(mh.subordinate_count, 0) AS team_size,</span></span>
<span class="line"><span>       cs.salary,</span></span>
<span class="line"><span>       t.years_employed,</span></span>
<span class="line"><span>       -- 简单的话语权评分（可根据业务调整权重）</span></span>
<span class="line"><span>       (COALESCE(mh.subordinate_count, 0) * 10 +</span></span>
<span class="line"><span>        cs.salary / 1000 +</span></span>
<span class="line"><span>        t.years_employed * 5) AS influence_score</span></span>
<span class="line"><span>FROM employees e</span></span>
<span class="line"><span>JOIN current_salary cs ON e.emp_no = cs.emp_no</span></span>
<span class="line"><span>JOIN tenure t ON e.emp_no = t.emp_no</span></span>
<span class="line"><span>LEFT JOIN manager_hierarchy mh ON e.emp_no = mh.emp_no</span></span>
<span class="line"><span>WHERE cs.salary &gt; 60000  -- 过滤低薪员工</span></span>
<span class="line"><span>ORDER BY influence_score DESC</span></span>
<span class="line"><span>LIMIT 20;</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>## 注意事项</span></span>
<span class="line"><span></span></span>
<span class="line"><span>### ⚠️ 时间字段的正确处理</span></span>
<span class="line"><span></span></span>
<span class="line"><span>- &lt;strong&gt;当前状态&lt;/strong&gt;：必须使用 \`to_date = &#39;9999-01-01&#39;\` 过滤</span></span>
<span class="line"><span>- &lt;strong&gt;历史查询&lt;/strong&gt;：注意 \`from_date\` 和 \`to_date\` 的范围</span></span>
<span class="line"><span>- &lt;strong&gt;时间计算&lt;/strong&gt;：使用 \`TIMESTAMPDIFF\`、\`DATEDIFF\` 等函数</span></span>
<span class="line"><span></span></span>
<span class="line"><span>### ⚠️ 性能优化</span></span>
<span class="line"><span></span></span>
<span class="line"><span>- &lt;strong&gt;大表 JOIN&lt;/strong&gt;：优先使用索引字段（emp_no, dept_no）</span></span>
<span class="line"><span>- &lt;strong&gt;聚合查询&lt;/strong&gt;：合理使用 GROUP BY 和 HAVING</span></span>
<span class="line"><span>- &lt;strong&gt;结果限制&lt;/strong&gt;：对于展示类查询，添加 LIMIT 限制</span></span>
<span class="line"><span>- &lt;strong&gt;子查询优化&lt;/strong&gt;：复杂查询使用 WITH (CTE) 提高可读性和性能</span></span>
<span class="line"><span></span></span>
<span class="line"><span>### ⚠️ 数据质量</span></span>
<span class="line"><span></span></span>
<span class="line"><span>- &lt;strong&gt;NULL 值处理&lt;/strong&gt;：使用 COALESCE 或 IFNULL 处理空值</span></span>
<span class="line"><span>- &lt;strong&gt;重复记录&lt;/strong&gt;：注意员工可能多次调岗，查询时考虑去重</span></span>
<span class="line"><span>- &lt;strong&gt;数据范围&lt;/strong&gt;：数据库只包含 1985-2000 年的数据，查询时注意时间边界</span></span>
<span class="line"><span></span></span>
<span class="line"><span>## 故障排查</span></span>
<span class="line"><span></span></span>
<span class="line"><span>&lt;strong&gt;问题 1：查询结果为空&lt;/strong&gt;</span></span>
<span class="line"><span>- 检查是否正确使用了 \`to_date = &#39;9999-01-01&#39;\`</span></span>
<span class="line"><span>- 验证员工号或部门号是否存在</span></span>
<span class="line"><span>- 检查日期范围是否合理</span></span>
<span class="line"><span></span></span>
<span class="line"><span>&lt;strong&gt;问题 2：查询速度慢&lt;/strong&gt;</span></span>
<span class="line"><span>- 检查是否缺少索引字段的 WHERE 条件</span></span>
<span class="line"><span>- 考虑将复杂查询拆分为多步</span></span>
<span class="line"><span>- 使用 EXPLAIN 分析查询计划</span></span>
<span class="line"><span></span></span>
<span class="line"><span>&lt;strong&gt;问题 3：统计数据不准确&lt;/strong&gt;</span></span>
<span class="line"><span>- 注意区分&quot;历史&quot;和&quot;当前&quot;状态</span></span>
<span class="line"><span>- 检查 JOIN 条件是否遗漏</span></span>
<span class="line"><span>- 验证聚合函数的使用是否正确</span></span></code></pre></div><p>这个 SKILL.md 文件展示了一个完整技能的结构：</p><ul><li>清晰的元数据（智能体用于发现和匹配）</li><li>完整的数据库结构说明</li><li>详细的工作流程指导</li><li>丰富的查询模式示例（可直接复用的 SQL 模板）</li><li>实用的注意事项和故障排查</li></ul><p><strong><mark>技能的使用效果</mark></strong></p><p>当用户向支持 Agent Skills 的智能体（如 Claude Desktop、Claude Code）提问时：</p><p><strong>用户问题</strong>：</p><p>&quot;分析公司内部谁的话语权最高？需要综合考虑管理层级、薪资水平和任职时长。&quot;</p><p><img src="`+t+`" alt=""></p><p>图 5 Agent Skills 完整工作流程示意</p><p><strong>输出示例</strong>：</p><table tabindex="0"><thead><tr><th><strong>排名</strong></th><th><strong>员工号</strong></th><th><strong>姓名</strong></th><th><strong>团队规模</strong></th><th><strong>薪资</strong></th><th><strong>任职年限</strong></th><th><strong>影响力评分</strong></th></tr></thead><tbody><tr><td>1</td><td>110022</td><td>Margareta Markovitch</td><td>45</td><td>152,710</td><td>18</td><td>692.71</td></tr><tr><td>2</td><td>110039</td><td>Vishwani Minakawa</td><td>38</td><td>138,273</td><td>16</td><td>598.27</td></tr><tr><td>3</td><td>110085</td><td>Ebru Alpin</td><td>32</td><td>124,054</td><td>15</td><td>519.05</td></tr></tbody></table><p><strong>关键洞察</strong>：</p><ol><li>话语权最高的员工通常管理大团队（30+人）、薪资前1%（&gt;12万）、任职超15年</li><li>部门经理的影响力远超普通员工，管理规模是关键因素</li><li>长期任职的高薪员工即使不担任管理职务，也具有较强的话语权</li></ol><p>整个过程中，技能提供了：</p><ul><li><strong>领域知识</strong>：如何衡量&quot;话语权&quot;（管理规模+薪资+任职时长）</li><li><strong>技术指导</strong>：如何编写高效的 SQL（使用 CTE、窗口函数、多表 JOIN）</li><li><strong>业务理解</strong>：如何解读数据并生成洞察</li></ul><hr><h3 id="agent-skills在货拉拉ai应用尝试" tabindex="-1">Agent Skills在货拉拉AI应用尝试 <a class="header-anchor" href="#agent-skills在货拉拉ai应用尝试" aria-label="Permalink to &quot;Agent Skills在货拉拉AI应用尝试&quot;">​</a></h3><p><a href="https://mp.weixin.qq.com/s?__biz=MzI0MjIxNjE0OQ==&amp;mid=2247507255&amp;idx=1&amp;sn=c3a2b0d247696fc5b609c186dd6ec096&amp;chksm=e88fbffec7b273963f9908f5ed6708fdc156db78bf28a30a963d4ac032f847fc90f42c3d88d0&amp;mpshare=1&amp;scene=24&amp;srcid=0207hIeBL1hFmCPdarCPI1vL&amp;sharer_shareinfo=cf79e655622b2ca3490e9bada871a08c&amp;sharer_shareinfo_first=cf79e655622b2ca3490e9bada871a08c&amp;clicktime=1770947023&amp;enterid=1770947023&amp;ascene=14&amp;devicetype=iOS26.2.1&amp;version=18004434&amp;nettype=3G+&amp;abtest_cookie=AAACAA%3D%3D&amp;lang=zh_TW&amp;countrycode=CN&amp;fontScale=100&amp;exportkey=n_ChQIAhIQv6dqAFvtsGbQfhkEjvv66xLZAQIE97dBBAEAAAAAANvULf%2BkrikAAAAOpnltbLcz9gKNyK89dVj0JlOzECxLzRAwqbDqS92Ad8TbEzUwlHDwXSd%2FpY58EDaDmgFOUlhq%2F0agGlY2WrvjcNLjXOQQTWTo3FuQyC7hsJDI9j1Wn%2FramihIUgn0B1R%2B1ribGmL6g8XqvvCG3nUzVeyS9fxoiyKAzpgHX0yeHfatHqTdKkbteytRlr3fgtP6XIPRx16b5s2cxK3LZU9aW5BO%2FGxXVLXzkFzhrYpb%2BZMRviNIrObV8O7NuNVdHkfuzc8%3D&amp;pass_ticket=Y7vytmbBwoEWme75iii2LaOTQT0fqO0fIAUl7svbnFwrCnecIJaPCsttLtZB9i8Z&amp;wx_header=3" target="_blank" rel="noreferrer">链接</a></p><p>文章详细阐述了 Agent Skills 的概念、优势，并分享了两个在货拉拉大数据场景下的实战案例。</p><ul><li>自然语言查数：解决财务、A/B 实验报告等场景中，业务人员用自然语言查询数据的需求</li><li>指标归因分析：对业务指标（如“配对单量”）的波动进行根因分析。</li></ul><h2 id="使用指南" tabindex="-1">使用指南 <a class="header-anchor" href="#使用指南" aria-label="Permalink to &quot;使用指南&quot;">​</a></h2><h3 id="skill-搜索和搭建" tabindex="-1">Skill 搜索和搭建 <a class="header-anchor" href="#skill-搜索和搭建" aria-label="Permalink to &quot;Skill 搜索和搭建&quot;">​</a></h3><ul><li><code>[find-skills](https://github.com/vercel-labs/skills/tree/main/skills/find-skills)</code>：可完成技能的搜索、安装、管理——无需切换平台、无需复杂操作，解决“找技能难”的问题。</li><li><code>[skill-creator](https://github.com/anthropics/skills/tree/main/skills/skill-creator)</code>：负责基于现有技能改造或从零开发全新技能，解决“技能适配”的问题。</li></ul><h3 id="skill-聚合网站🏠" tabindex="-1">Skill 聚合网站🏠 <a class="header-anchor" href="#skill-聚合网站🏠" aria-label="Permalink to &quot;Skill 聚合网站🏠&quot;">​</a></h3><div class="info custom-block"><p class="custom-block-title">INFO</p><p><a href="https://linkly.ai/zh/skills" target="_blank" rel="noreferrer"><strong>best-skills</strong></a><strong>：每天自动整理 Agent Skills 排行</strong></p></div><ul><li>最热门→ <a href="https://skills.sh/" target="_blank" rel="noreferrer"><strong>skills.sh</strong></a>（npx skills add），35+ 平台通用，生态级包管理器</li><li>最权威→ <a href="https://github.com/VoltAgent/awesome-agent-skills" target="_blank" rel="noreferrer">VoltAgent/awesome-agent-skills</a>，涵盖380+ Skills，来自 Anthropic、Vercel、Cloudflare、HuggingFace 等官方团队。但是数量偏少</li><li><a href="https://t.co/D6tl3Efb7e" target="_blank" rel="noreferrer"><strong><mark>http://skillhub.cn</mark></strong></a>** 界面干净，找起来方便**</li><li><a href="https://t.co/myrjk8IFMu" target="_blank" rel="noreferrer"><mark>http://hub.cocoloop.cn</mark></a> 热门精品多，白嫖党首选</li><li><a href="https://t.co/FA7H1jctft" target="_blank" rel="noreferrer"><mark>http://claudeskills.info</mark></a> 中文界面，下载快</li><li><a href="https://t.co/ljd8oj6fJa" target="_blank" rel="noreferrer"><mark>http://agensi.io</mark></a> 有免费有低价</li></ul><h3 id="skill-安装" tabindex="-1">Skill 安装 <a class="header-anchor" href="#skill-安装" aria-label="Permalink to &quot;Skill 安装&quot;">​</a></h3><ol><li>ClaudeCode 通过**<mark>插件市场 Marketplaces 安装</mark>**</li></ol><div class="language-bash vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">bash</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span style="--shiki-light:#6A737D;--shiki-dark:#6A737D;"># 注册插件市场（非 github 源）</span></span>
<span class="line"><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;">/plugin</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;"> marketplace</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;"> add</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;"> https://gitlab.chehejia.com/ai-market/lixiang-skills-marketplace.git</span></span>
<span class="line"><span style="--shiki-light:#6A737D;--shiki-dark:#6A737D;"># 注册插件市场（GitHub 托管（推荐））</span></span>
<span class="line"><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;">/plugin</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;"> marketplace</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;"> add</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;"> jimliu/baoyu-skills</span></span>
<span class="line"></span>
<span class="line"><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;">/plugin</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;"> marketplace</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;"> update</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;"> lixiang-skills-marketplace</span></span>
<span class="line"><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;">/plugin</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;"> marketplace</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;"> update</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;"> baoyu-skills</span></span>
<span class="line"></span>
<span class="line"><span style="--shiki-light:#6A737D;--shiki-dark:#6A737D;"># 安装指定插件</span></span>
<span class="line"><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;">/plugin</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;"> install</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;"> feishu-all-operations@lixiang-skills-marketplace</span></span>
<span class="line"><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;">/plugin</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;"> install</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;"> utility-skills@baoyu-skills</span></span></code></pre></div><ol start="2"><li>OpenClaw / Codex 通过<mark>终端命令(NPX)安装</mark></li></ol><div class="language-bash vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">bash</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;">npx</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;"> skills</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;"> add</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;"> https://gitlab.chehejia.com/ai-market/lixiang-skills-marketplace/-/tree/master/packages/feishu-all-operations</span></span>
<span class="line"><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;">npx</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;"> skills</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;"> add</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;"> jimliu/baoyu-skills</span></span>
<span class="line"><span style="--shiki-light:#6A737D;--shiki-dark:#6A737D;"># clawhub install github</span></span></code></pre></div><hr><h2 id="faq" tabindex="-1">FAQ <a class="header-anchor" href="#faq" aria-label="Permalink to &quot;FAQ&quot;">​</a></h2><h3 id="skill-不就是长一点的提示词吗" tabindex="-1">Skill 不就是长一点的提示词吗？ <a class="header-anchor" href="#skill-不就是长一点的提示词吗" aria-label="Permalink to &quot;Skill 不就是长一点的提示词吗？&quot;">​</a></h3><p>很多人把 Skill 理解成“一段很长的提示词”，这个理解对了一半。</p><p><code>&lt;font style=&quot;color:rgb(55, 65, 81);&quot;&gt;SKILL.md&lt;/font&gt;</code> 的核心确实是指令文本。但 Skill 不止于此。</p><p><strong>一个 Skill 可以包含三层内容：</strong></p><p><strong>第一层：元数据。</strong> 就是 name 和 description，告诉 Agent 这个 Skill 是干嘛的、什么时候该用。这部分在启动时就加载，但只占几十个 token。</p><p><strong>第二层：指令。</strong> SKILL.md 的主体内容，工作流程、最佳实践、注意事项。只有 Agent 判断需要用这个 Skill 时，才会读取这部分。</p><p><strong>第三层：资源和代码。</strong> 附带的脚本、模板、参考文档。Agent 按需读取，用的时候才加载。</p><p><img src="`+e+`" alt=""></p><div class="language-python vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">python</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span style="--shiki-light:#B31D28;--shiki-light-font-style:italic;--shiki-dark:#FDAEB7;--shiki-dark-font-style:italic;">--</span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">-</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">name: my</span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">-</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">skill</span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">-</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">name</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">description: A clear description of what this skill does </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">and</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> when to use it</span></span>
<span class="line"><span style="--shiki-light:#B31D28;--shiki-light-font-style:italic;--shiki-dark:#FDAEB7;--shiki-dark-font-style:italic;">--</span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">-</span></span>
<span class="line"></span>
<span class="line"><span style="--shiki-light:#6A737D;--shiki-dark:#6A737D;"># My Skill Name</span></span>
<span class="line"></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">[Add your instructions here that Claude will follow when this skill </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">is</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> active]</span></span>
<span class="line"></span>
<span class="line"><span style="--shiki-light:#6A737D;--shiki-dark:#6A737D;">## Examples</span></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">-</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> Example usage </span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">1</span></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">-</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> Example usage </span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">2</span></span>
<span class="line"></span>
<span class="line"><span style="--shiki-light:#6A737D;--shiki-dark:#6A737D;">## Guidelines</span></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">-</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> Guideline </span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">1</span></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">-</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> Guideline </span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">2</span></span></code></pre></div><p>这就是官方说的“渐进式加载”：不是一股脑把所有内容塞进上下文，而是用到什么加载什么。</p><p>所以你可以给一个 Skill 附带几十份参考文档，只要这次任务用不上，它们就不占用上下文窗口。传统提示词做不到这一点。</p><h3 id="agent-skills-与-mcp-智能体能力扩展的两种范式" tabindex="-1">Agent Skills 与 MCP：智能体能力扩展的两种范式 <a class="header-anchor" href="#agent-skills-与-mcp-智能体能力扩展的两种范式" aria-label="Permalink to &quot;Agent Skills 与 MCP：智能体能力扩展的两种范式&quot;">​</a></h3><p><a href="https://github.com/datawhalechina/hello-agents/blob/main/Extra-Chapter/Extra05-AgentSkills%E8%A7%A3%E8%AF%BB.md#agent-skills-vs-mcp%E6%9C%AC%E8%B4%A8%E5%8C%BA%E5%88%AB%E4%B8%8E%E5%8D%8F%E4%BD%9C%E5%85%B3%E7%B3%BB" target="_blank" rel="noreferrer">Agent Skills vs MCP：本质区别与协作关系 ｜ Extra05-AgentSkills解读.md</a></p><p><strong>MCP 与 Agent Skills 的核心区别如下：</strong></p><ul><li><strong>职责定位不同（连接 vs 能力）</strong>：<strong>MCP</strong> 提供标准化的访问接口，让智能体能够&quot;够得着&quot;外部世界的数据和工具，如访问数据库、文件系统、API 服务等各种资源；<strong>Skills</strong> 提供领域专业知识，告诉智能体在特定场景下&quot;如何组合使用这些工具&quot;，像应用程序或“SOP（标准作业程序）”。</li><li><strong>内存/上下文管理（急切加载 vs 惰性加载）</strong>：MCP 传统实现采用急切加载机制，连接时会将所有可用工具的 Schema 全量塞入上下文，导致极高的初始 Token 消耗；Skills 采用了基于三层架构的渐进式披露（惰性加载），初始化时仅挂载极低开销的元数据（YAML Frontmatter），只有在触发路由时才按需将技能主体（Markdown）拉入内存。</li><li><strong>边界扩展（接口声明 vs 资源沙盒）</strong>：MCP 的作用域局限于接口声明；而 Skills 实际上是一个包含了指令集、执行脚本（如 Python 脚本）和外部引用文件（如 PDF 模板、本地数据集）的资源容器，它允许将复杂的、确定性的计算任务交由底层脚本执行，从而突破大模型自身的上下文长度限制并消除幻觉。</li></ul><p><img src="`+o+'" alt="图 2 MCP 与 Agent Skills 设计哲学对比"></p><p><strong>互补而非竞争：Skills + MCP</strong></p><p>理解了两者的差异后，我们会发现：<strong>Skills 和 MCP 不是竞争关系，而是互补关系</strong>。最佳实践是将两者结合，形成分层架构：</p><p><strong>典型工作流</strong>：</p><ol><li>用户问：&quot;分析公司内部谁的话语权最高&quot;</li><li><strong>Skills 层</strong>识别这是一个数据分析任务，加载 <code>&lt;font style=&quot;color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);&quot;&gt;mysql-employees-analysis&lt;/font&gt;</code> 技能</li><li><strong>Skills 层</strong>根据技能指令，将任务分解为子步骤：查询管理关系、薪资对比、任职时长等</li><li><strong>MCP 层</strong>执行具体的 SQL 查询，返回结果</li><li><strong>Skills 层</strong>根据技能中的领域知识，解读数据并生成综合分析</li><li>返回结构化的答案给用户</li></ol><p>这种架构的优势是：</p><ul><li><strong>关注点分离</strong>：MCP 专注于&quot;能力&quot;，Skills 专注于&quot;智慧&quot;</li><li><strong>成本优化</strong>：渐进式加载大幅降低 token 消耗</li><li><strong>可维护性</strong>：业务逻辑（Skills）与基础设施（MCP）解耦</li><li><strong>复用性</strong>：同一个 MCP 服务器可以被多个 Skills 使用</li></ul><p><img src="'+r+'" alt="图 4 Skills + MCP 混合架构设计"></p>',197)])])}const y=a(h,[["render",k]]);export{b as __pageData,y as default};
