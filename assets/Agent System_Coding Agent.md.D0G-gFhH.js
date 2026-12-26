import{_ as s,o as a,c as e,a2 as p}from"./chunks/framework.BHh_Wo17.js";const C=JSON.parse('{"title":"Coding Agent","description":"","frontmatter":{},"headers":[],"relativePath":"Agent System/Coding Agent.md","filePath":"Agent System/Coding Agent.md"}'),t={name:"Agent System/Coding Agent.md"};function l(i,n,o,g,c,d){return a(),e("div",null,[...n[0]||(n[0]=[p(`<h1 id="coding-agent" tabindex="-1">Coding Agent <a class="header-anchor" href="#coding-agent" aria-label="Permalink to &quot;Coding Agent&quot;">​</a></h1><div class="info custom-block"><p class="custom-block-title">INFO</p><p>Coding Agent 是一种以大型语言模型（LLM）为核心认知引擎，专门用于自主完成软件工程任务（如写代码、Debug、重构、运行测试、部署等）的智能代理系统。它超越了传统的代码补全工具（如早期 Copilot），具备<strong>环境交互</strong>、<strong>自主闭环</strong>和<strong>任务规划</strong>能力。</p></div><h3 id="生产级-coding-agent" tabindex="-1"><strong>生产级 Coding Agent</strong> <a class="header-anchor" href="#生产级-coding-agent" aria-label="Permalink to &quot;**生产级 Coding Agent**&quot;">​</a></h3><p>第一梯队：</p><ul><li>Claude Code（CLI / Harness）</li><li>OpenAI Codex（CLI / Cloud / Harness）</li><li>Cursor（AI IDE）</li></ul><p>开源：</p><ul><li>OpenCode（Coding Agent Harness）</li><li>OpenHands（Autonomous Coding Agent）</li></ul><h3 id="技术原理" tabindex="-1"><strong>技术原理</strong> <a class="header-anchor" href="#技术原理" aria-label="Permalink to &quot;**技术原理**&quot;">​</a></h3><p>**Coding Agent 的运作本质上是一个 ReAct（Reason + Act）的闭环。**生产级 Coding Agent 是在 ReAct 这个骨架之上，针对超长上下文、非平稳环境、巨大状态空间做出的重构与工程演进。</p><p>Coding Agent 提供的不只是模型，而是一整套 harness：</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>LLM</span></span>
<span class="line"><span> +</span></span>
<span class="line"><span>Context Management</span></span>
<span class="line"><span> +</span></span>
<span class="line"><span>Tool Use</span></span>
<span class="line"><span> +</span></span>
<span class="line"><span>Shell</span></span>
<span class="line"><span> +</span></span>
<span class="line"><span>File System</span></span>
<span class="line"><span> +</span></span>
<span class="line"><span>Git</span></span>
<span class="line"><span> +</span></span>
<span class="line"><span>Permission / Sandbox</span></span>
<span class="line"><span> +</span></span>
<span class="line"><span>Agent Loop</span></span>
<span class="line"><span> +</span></span>
<span class="line"><span>MCP</span></span>
<span class="line"><span> +</span></span>
<span class="line"><span>Skills / Rules</span></span></code></pre></div>`,11)])])}const u=s(t,[["render",l]]);export{C as __pageData,u as default};
