# AGENTS.md

:::info
**一句话总结：**`**<font style="color:rgb(254, 100, 11);">AGENTS.md</font>**`**是给 AI 看的 README，告诉它你们这儿的规矩、雷区和「干完算数的标准」。是 Codex 每轮开工/每启动一个新会话 必读的交接清单，它跟 Claude Code 的 **`**<font style="color:rgb(254, 100, 11);">CLAUDE.md</font>**`** 是同一个概念，换了个名字。**

:::

****

**写什么？**

写「Codex 在每一轮里都该保持的事实」（概述 / 技术栈 / 命令 / 约定 / 禁区），删掉一切 Codex 看代码能自证的东西；

**<mark></mark>**

**怎么写？**

官方建议一份好的 `<font style="color:rgb(254, 100, 11);background-color:rgba(64, 160, 43, 0.06);">AGENTS.md</font>`<mark> </mark> 覆盖这几块，照着列就行：

+ 项目一句话概述
+ 项目技术栈
+ 项目结构和重要目录在哪
+ 怎么把项目跑起来
+ 构建、测试、lint 各用什么命令
+ 工程约定和提 PR 的要求（如“字符串一律用双引号”）
+ 约束和「绝对别做」的红线
+ 「干完算数」的标准是什么、怎么验证

<mark></mark>

**<mark>注意事项：</mark>**

1. <mark>最快的起步方式是在 CLI 里敲 </mark>`<font style="color:rgb(254, 100, 11);background-color:rgba(64, 160, 43, 0.06);">/init</font>`<mark>，它会在当前目录脚手架一份初始 </mark>`<font style="color:rgb(254, 100, 11);background-color:rgba(64, 160, 43, 0.06);">AGENTS.md</font>`<mark>。</mark>
2. `<font style="color:rgb(254, 100, 11);">AGENTS.md</font>` 还能分层：放在 `<font style="color:rgb(254, 100, 11);">~/.codex/</font>` 里的是你个人默认；放在项目根目录的是团队共享规范；放在子目录里的是局部规则。**离当前目录越近的越优先生效。**
3. <mark>一次性的要求写进提示，「持久的规矩」才写进 </mark>`<font style="color:rgb(254, 100, 11);background-color:rgba(64, 160, 43, 0.06);">AGENTS.md</font>`，**<mark>短、准、真实，比写一长篇空话管用。</mark>**
4. <mark>当 Codex 同一个错误犯了第二次，就让它做个复盘、把教训补进 </mark>`<font style="color:rgb(254, 100, 11);background-color:rgba(64, 160, 43, 0.06);">AGENTS.md</font>`<mark>。</mark>

****

---

## 克制和隐忍
每个用 AI 编程的人都躲不开的一件小事：给 Agent 写规则文件。可能遇到的问题是：随着你手上的 AGENTS.md 越写越长，越写越厚，Agent 为什么反而可能越来越不听话？



A：AGENTS.md 的价值从来不在厚度，而在治理：规则要有证据、有作用域、有长期价值，细节要按需披露。这些听起来像个人修养的东西，其实可以被沉淀为可执行的规则——AgentsMD-GEN 就是这样一次尝试，它把「认真维护一份配置文件」从自觉变成了流程：不需要记住多少条原则，只需要在每次写入时回答那三个问题——有证据吗？作用域对吗？值得长期留下吗？



Matt Pocock 的《A Complete Guide To AGENTS.md》给了一整套诊断和药方：

1. 第一，AGENTS.md 是配置，不是项目百科。配置层的价值在于克制——它应该只放能改变 Agent 行为的指令，而不是把项目背景、目录结构、历史决策全塞进去。什么都往里写，等于什么都没配置。
2. 第二，真正稀缺的是上下文和注意力，不是磁盘空间。每一条常驻指令都会附着在每一次请求上；指令预算这个概念提醒我，规则的条数本身就是成本。一条规则要想进根文件，必须证明自己有长期驻留的价值。这条认识也解释了一个反直觉的现象：为什么精心补充的规则越多，Agent 的表现反而越不稳定。
3. 第三，好指令要有证据、有作用域、有长期价值。这是我从原文的减法建议里提炼出的三重判据：规则应该能对应仓库里当前可验证的事实（证据），只在它适用的范围内生效（作用域），并且值得长期占着预算（长期价值）。
4. 第四，按需加载是方向，但不是免费午餐。渐进披露解决的是「常驻太多」的问题，但发现和读取本身有成本，所以理想形态不是把文件拆成一百份，而是让入口足够精简、同时让细节能被可靠地找到。拆文件本身从来不是目标，可靠的入口才是。



## AgentsMD-GEN Skill
> AgentsMD-GEN Skill：[https://github.com/Niall-Young/AgentsMD-GEN](https://github.com/Niall-Young/AgentsMD-GEN)
>

[AgentsMD-GEN](https://github.com/Niall-Young/AgentsMD-GEN) 提供 `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">agents-gen</font>` Agent Skill。它既能响应“帮我创建 AGENTS.md”这类直接请求，也会在项目文件发生变化后执行一次强制影响检查：需要时创建或更新最小根文件和独立子项目的嵌套文件，没有长期规则变化时明确报告无需更新。

它把 `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">AGENTS.md</font>` 当作稀缺的常驻上下文，而不是项目百科或文件系统地图。每条规则必须有仓库证据、正确作用域和长期价值。




