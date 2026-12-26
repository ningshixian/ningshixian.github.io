# Codex 使用教程

## 前言
2026 年我把大部分工作流从 Claude Code 迁移到了 Codex Desktop，原因有几个：

1. 第一，**模型能力打平**。GPT 5.5 之后，写代码的效果不再是 Claude 一家独大。
2. 第二，**产品体验更顺**。Claude Code 的工程能力很强，但 Codex Desktop 的产品打磨更细致，交互体验、多 Agent 并行、长任务管理都做得很到位。
3. 第三，**Anthropic 经常封号 + 价格贵**。Claude 系列是目前价格最贵的模型，而且账号被封的概率很高。在能力和产品都不分上下的情况下，这是很多开发者转向 Codex 的现实原因。

**站在 2026 年这个时间点，如果你是新手不知道从哪开始，我的建议是：用 Codex Desktop，从使用体验和效果来看都是非常好的选择**。



## 第三方模型接入（Kimi API）
**<mark>Claude Code 换模型靠改环境变量；Codex 换模型靠改配置文件里的「模型提供商」，</mark><mark>认 OpenAI 协议（且力推 Responses API）</mark>**

**<mark>装个第三方代理工具（社区方案）</mark>**

+ [CC Switch](https://github.com/farion1231/cc-switch)（一款免费开源的跨平台桌面工具）：在本机起代理，把 Codex 的请求透明转发到你选的后端，还内置了 DeepSeek 等常见平台的预设，省得你手填。



## <mark>Computer Use</mark>
<mark>Codex 碰图形界面的</mark>**<mark>三条路</mark>**<mark>（内置浏览器 / Chrome 扩展 / 电脑操控）：</mark>

+ **<mark>内置浏览器（</mark>**`<font style="color:rgb(254, 100, 11);">@Browser</font>`**<mark>）</mark>**<mark> ——Codex 窗口里</mark>**<mark>自带的一个浏览器</mark>**<mark>，你和它共享同一个渲染页面的视图。它专管：</mark>**<mark>本地开发服务器（localhost）、文件预览、不用登录的公开页</mark>**<mark>。</mark>
+ **<mark>Chrome 扩展（</mark>**`<font style="color:rgb(254, 100, 11);">@Chrome</font>`**<mark>）</mark>**<mark> ——当任务</mark>**<mark>需要你已经登录好的浏览器状态</mark>**<mark>时才用它。</mark>
+ **<mark>电脑操控（Computer Use）</mark>**<mark> —— </mark>**<mark>让 Codex 像人一样「看屏幕、动鼠标键盘」操作图形界面</mark>**<mark>——它能看你 macOS 上的窗口、菜单、按钮，能点击、能打字、能翻菜单。范围最大，也最慢。</mark>

<mark>一句话分工：</mark>**<mark>本地网页用内置浏览器，登录态网站用 Chrome 扩展，连桌面都得碰才上电脑操控</mark>**<mark>。</mark>



## <mark>命令与配置速查表</mark>
### <mark>斜杠命令（slash command）</mark>
<mark>在输入框打</mark><mark> </mark>`<font style="color:rgb(254, 100, 11);background-color:rgba(64, 160, 43, 0.06);">/</font>`<mark> </mark><mark>会冒出一个列表，这是不离开对话框就能控制 Codex 的快捷开关。</mark>

<mark>目前常用的有几个：</mark>

| **斜杠命令** | **作用** |
| --- | --- |
| `<font style="color:rgb(254, 100, 11);background-color:rgba(64, 160, 43, 0.06);">/init</font>` | <mark>在当前目录生成 </mark>`<font style="color:rgb(254, 100, 11);background-color:rgba(64, 160, 43, 0.06);">AGENTS.md</font>`<mark> 脚手架</mark> |
| `<font style="color:rgb(254, 100, 11);background-color:rgba(64, 160, 43, 0.06);">/status</font>` | 看当前线程 ID、上下文用量、限额情况 |
| `<font style="color:rgb(254, 100, 11);background-color:rgba(64, 160, 43, 0.06);">/compact</font>` | 将当前对话历史进行智能摘要，**压缩上下文** |
| `<font style="color:rgb(254, 100, 11);background-color:rgba(64, 160, 43, 0.06);">/review</font>` | 完成代码改动后，启动代码审查模式，审未提交改动或跟基线分支比 |
| `<font style="color:rgb(254, 100, 11);background-color:rgba(64, 160, 43, 0.06);">/side</font>` | 发起侧边对话，不影响主线，完成后可合并、丢弃或保留 |
| `<font style="color:rgb(254, 100, 11);background-color:rgba(64, 160, 43, 0.06);">/plan</font>` | （计划模式）先出执行计划，你看着顺了再放行，针对大任务。 |
| `<font style="color:rgb(254, 100, 11);background-color:rgba(64, 160, 43, 0.06);">/goal</font>` | （目标模式）不达标不手工（可先用 `<font style="color:rgb(254, 100, 11);background-color:rgba(64, 160, 43, 0.06);">/plan</font>`<mark> </mark>把它捋清楚再设） |
| `<font style="color:rgb(254, 100, 11);background-color:rgba(64, 160, 43, 0.06);">/mcp</font>` | <mark>列出当前会话能调的 MCP 工具（加 </mark>`<font style="color:rgb(254, 100, 11);background-color:rgba(64, 160, 43, 0.06);">verbose</font>`<mark> 看详情）</mark> |
| `<font style="color:rgb(254, 100, 11);background-color:rgba(64, 160, 43, 0.06);">/skills</font>` | 浏览并选用本地 skill |


<mark>补充：在输入框打 </mark>`<font style="color:rgb(254, 100, 11);background-color:rgba(64, 160, 43, 0.06);">$</font>`<mark> 能显式调用 Skills；启用的 Skills 也会出现在斜杠命令列表里。</mark>

**<mark>斜杠命令里 </mark>**`**<font style="color:rgb(254, 100, 11);background-color:rgba(64, 160, 43, 0.06);">/status</font>**`**<mark> 看用量、</mark>**`**<font style="color:rgb(254, 100, 11);background-color:rgba(64, 160, 43, 0.06);">/review</font>**`**<mark> 开审查最值钱；</mark>**

**<mark></mark>**

### <mark>config.toml 常用配置项</mark>
<mark>配置文件在</mark><mark> </mark>`<font style="color:rgb(254, 100, 11);background-color:rgba(64, 160, 43, 0.06);">~/.codex/config.toml</font>`<mark> </mark><mark>（TOML 格式），是 Codex 的「长期记忆」。</mark>

<mark>项目里还能放 </mark>`<font style="color:rgb(254, 100, 11);background-color:rgba(64, 160, 43, 0.06);">.codex/config.toml</font>`<mark> 做项目级覆盖（需先信任该项目）。</mark>

---

<mark>一个Codex 省钱的 </mark>`<font style="color:rgb(254, 100, 11);background-color:rgba(64, 160, 43, 0.06);">~/.codex/config.toml</font>`<mark> 长这样：主模型负责规划，所以使用 Sol；Review 的任务比较明确，交给 Luna 即可。</mark>

```plain
model = "gpt-5.6-sol"
model_reasoning_effort = "high"
review_model = "gpt-5.6-luna"

sandbox_mode = "workspace-write"
approval_policy = "on-request"

[sandbox_workspace_write]
network_access = false
```

在下面的目录中新建 `<font style="color:rgb(30, 30, 30);">~/.codex/agents/worker.toml</font>`，写入：

```plain
model = "gpt-5.6-luna"
model_reasoning_effort = "medium"
```

子 Agent 负责写代码、改文件和跑测试，调用量通常比较大。换成 Luna 后，这部分成本更容易降下来。

<mark></mark>

## 最佳实践
### `AGENTS.md` 该怎么写？
> [项目说明书 AGENTS.md：把规矩焊进 Codex 的开工流程](https://coding.stormzhang.ai/codex/11-agents-md)
>

:::info
**💡 一句话总结：**`**<font style="color:rgb(254, 100, 11);">AGENTS.md</font>**`**是给 AI 看的 README，告诉它你们这儿的规矩、雷区和「干完算数的标准」。是 Codex 每轮开工/每启动一个新会话 必读的交接清单，它跟 Claude Code 的 **`**<font style="color:rgb(254, 100, 11);">CLAUDE.md</font>**`** 是同一个概念，换了个名字。**

:::



写什么？

**<mark>写「Codex 在每一轮里都该保持的事实」（概述 / 技术栈 / 命令 / 约定 / 禁区），</mark><mark>删掉一切 Codex 看代码能自证的东西</mark><mark>；</mark>**

**<mark></mark>**

**<mark>怎么写？</mark><mark></mark>**<mark>官方建议一份好的 </mark>`<font style="color:rgb(254, 100, 11);background-color:rgba(64, 160, 43, 0.06);">AGENTS.md</font>`<mark> 覆盖这几块，照着列就行：</mark>

+ 项目一句话概述
+ 项目技术栈
+ <mark>项目结构和重要目录在哪</mark>
+ <mark>怎么把项目跑起来</mark>
+ <mark>构建、测试、lint 各用什么命令</mark>
+ <mark>工程约定和提 PR 的要求（如“字符串一律用双引号”）</mark>
+ <mark>约束和「绝对别做」的红线</mark>
+ <mark>「干完算数」的标准是什么、怎么验证</mark>

<mark></mark>

<mark>注意事项：</mark>

1. <mark>最快的起步方式是在 CLI 里敲 </mark>`<font style="color:rgb(254, 100, 11);background-color:rgba(64, 160, 43, 0.06);">/init</font>`<mark>，它会在当前目录脚手架一份初始 </mark>`<font style="color:rgb(254, 100, 11);background-color:rgba(64, 160, 43, 0.06);">AGENTS.md</font>`<mark>。</mark>
2. `<font style="color:rgb(254, 100, 11);">AGENTS.md</font>` 还能分层：放在 `<font style="color:rgb(254, 100, 11);">~/.codex/</font>` 里的是你个人默认；放在项目根目录的是团队共享规范；放在子目录里的是局部规则。**离当前目录越近的越优先生效。**
3. <mark>一次性的要求写进提示，「持久的规矩」才写进 </mark>`<font style="color:rgb(254, 100, 11);background-color:rgba(64, 160, 43, 0.06);">AGENTS.md</font>`，**<mark>短、准、真实，比写一长篇空话管用。</mark>**
4. <mark>当 Codex 同一个错误犯了第二次，就让它做个复盘、把教训补进 </mark>`<font style="color:rgb(254, 100, 11);background-color:rgba(64, 160, 43, 0.06);">AGENTS.md</font>`<mark>。</mark>



### <mark>提示词：目标 + 上下文 + 约束 + 验收</mark>
> [Codex 提示词写法：目标、上下文与验收 | AI 编程指南](https://coding.stormzhang.ai/codex/13-prompting#_02-%E5%86%99%E9%9C%80%E6%B1%82%E7%9A%84%E3%80%8C%E5%9B%9B%E4%BB%B6%E5%A5%97%E3%80%8D-%E7%9B%AE%E6%A0%87-%E8%8C%83%E5%9B%B4-%E7%BA%A6%E6%9D%9F-%E9%AA%8C%E8%AF%81)
>

**<mark>Codex 现在很强，你提示写得糙它也能凑合给个结果；但在大项目、高风险的活儿上，提示糊一点，它就得多猜，猜错了你返工。</mark>**

**<mark></mark>**

<mark>官方给的「好提示默认配方」是四件套：目标 + 范围 + 约束 + 验证</mark>

+ <mark>我要它干嘛、相关的上下文材料在哪、有什么不能碰、怎么算干完了。</mark>
+ 示例：「改 `average`（<mark>范围），空列表返 0（目标），别引库（约束），补俩测试跑通（验证）」</mark>

注意<mark>范围约束直接喂料，包括点名文件、IDE 选中、整段贴报错、粘截图</mark>  


### <mark>复杂活儿先出计划，再动手</mark>
1. 对于简单任务/需求，直接上四件套，干就完了；
2. <mark>对于复杂模糊的大任务</mark>**<mark>——别整吞，切成自带验证的小块。</mark><mark>不会拆的可以用 </mark>**`**<font style="color:rgb(254, 100, 11);background-color:rgba(64, 160, 43, 0.06);">/plan</font>**`**<mark> 让 Codex 帮你把它捋清楚</mark>**<mark>，再转成目标；</mark>
3. <mark>想让 Codex「不达标不收工、自己一轮轮改到达标」，用 </mark>`<font style="color:rgb(254, 100, 11);background-color:rgba(64, 160, 43, 0.06);">/goal</font>`<mark> </mark><mark>钉死标准</mark><mark>——</mark><mark>目标得写成它自己能判「是 / 否」的可量化标准</mark><mark>；</mark>
    - <mark>不会定目标先 </mark>`<font style="color:rgb(254, 100, 11);background-color:rgba(64, 160, 43, 0.06);">/plan</font>`<mark> 捋。</mark><mark>让</mark><mark>Codex</mark><mark>反过来「采访」你，帮你拟一个带清晰成功标准的目标。</mark>
    - <mark>想看进度又不想打断主线，用</mark>`<font style="color:rgb(254, 100, 11);background-color:rgba(64, 160, 43, 0.06);">/side</font>`<mark> 加上你想问的话（比如 </mark>`<font style="color:rgb(254, 100, 11);background-color:rgba(64, 160, 43, 0.06);">/side 现在做到哪一步了？</font>`<mark>），Codex 会开一段独立于主线的临时对话，问完回车返回主线，主任务照跑不误；</mark>

```python
/goal 把首页的可交互时间（TTI）降到 1 秒以内
/goal 把这个代码库从 JavaScript 迁到 TypeScript，要求在 strict 模式下编译通过，且不出现显式的 any 类型
```



### <mark>让它自验证：测试+审查，别只让它「写完」</mark>
**<mark>为什么要这么做。</mark>**<mark> 这是我认为含金量最高的一条。</mark>**<mark>别让 Codex 写完代码就停</mark>**<mark>——让它顺手把测试写了、把相关检查跑了、把改动 review 一遍，再交给你。这一步做到位，你省下的是一轮轮「它写、你测、报错、再让它修」的来回。</mark>

<mark>但有个前提：</mark>**<mark>它得知道「好」长什么样。</mark>**<mark> 这份标准从哪来？要么写在提示里，要么写在 </mark>`<font style="color:rgb(254, 100, 11);background-color:rgba(64, 160, 43, 0.06);">AGENTS.md</font>`<mark> 里</mark>

**<mark>怎么做。</mark>**<mark> </mark><mark>官方说的「让它闭环自查」包含这些动作，你可以直接写进要求里：</mark>

+ <mark>给这次改动写或更新测试</mark>
+ <mark>跑对应的测试套件</mark>
+ <mark>跑 lint、格式化、类型检查</mark>
+ <mark>确认最终行为真的对得上你的需求</mark>
+ <mark>把 diff review 一遍，找 bug、找回归、找危险写法</mark>

<mark>CLI 里有个</mark><mark> </mark>`<font style="color:rgb(254, 100, 11);background-color:rgba(64, 160, 43, 0.06);">/review</font>`<mark> </mark><mark>命令特别值这一节：它能按 PR 风格跟基线分支对比着审、审未提交的改动、审某个 commit，或者按你的自定义指令审。如果你们团队有一份</mark><mark> </mark>`<font style="color:rgb(254, 100, 11);background-color:rgba(64, 160, 43, 0.06);">code_review.md</font>`<mark> </mark><mark>并在</mark><mark> </mark>`<font style="color:rgb(254, 100, 11);background-color:rgba(64, 160, 43, 0.06);">AGENTS.md</font>`<mark> </mark><mark>里引用了它，Codex review 时就会照着那份标准走——团队多人协作时，这能让审查口径保持一致。</mark>

<mark></mark>

### <mark>线上任务先拿证据链，再谈修复</mark>
:::info
**线上任务别让 Codex 先猜原因，先让它拿证据链；修完以后从原用户路径复查，脱敏时隐藏敏感值但保留状态码、时间和错误形状。**

:::

**<mark>为什么要这么做。</mark>**<mark> </mark><mark>本地功能开发可以靠测试收口。线上故障还要回答几个硬问题：用户看到的原始症状是什么、你怎么复现、哪条日志对应这次请求、改完以后有没有从同一条用户路径重新验证。</mark>

<mark>我现在把这条写进项目规矩里：</mark>**<mark>线上问题先取证，再判断，再修。</mark>**<mark> </mark><mark>Codex 会顺着线索查代码，但你一上来就说「帮我修一下」，它会把最像原因的地方当原因，把能跑的本地测试当修复完成。线上任务里，这两个判断都不够。</mark>

**<mark>怎么做。</mark>**<mark> </mark><mark>先让它别改代码，只做证据收集。提示可以这么写：</mark>

```markdown
先不要改代码。请按证据链排查这个线上问题：

1. 复现用户路径，记录请求方式、状态码、关键响应摘要和时间。
2. 查对应时间段的应用日志，只摘出相关错误行。
3. 找到涉及的配置、路由、任务或数据表，但不要修改生产状态。
4. 给出「已验证事实 / 待确认假设 / 下一步验证」三段结论。
5. 输出时脱敏，隐藏 token、私有访问链接、邮箱、手机号、订单号和内部地址。
```

<mark>这段话把 Codex 从「直接修」拉回「先证明」。它最后给你的判断，必须能从证据里追回去：哪个请求失败、日志哪一行报错、哪个配置参与了这个路径、下一步要用什么动作证伪假设。</mark>

<mark>我会在</mark><mark> </mark>`<font style="color:rgb(254, 100, 11);background-color:rgba(64, 160, 43, 0.06);">AGENTS.md</font>`<mark> </mark><mark>里放一段长期规则，专门约束这类任务：</mark>

```markdown
## 线上问题处理

- 先复现原问题，记录状态码、关键响应摘要、日志时间和验证路径。
- 未经确认，不要改生产数据、权限、可见性、计费、通知或工单状态。
- 输出内容必须脱敏，不要贴 token、用户信息、私有链接、密钥、完整 IP 或订单号。
- 修复后必须用原用户路径复查；本地测试通过不等于线上恢复。
- 如果不能复查，说明缺哪条证据、为什么缺、下一步谁能补。
```

<mark></mark>

### <mark>小结</mark>
<mark>这一篇没给你正确的废话，给的是八条我自己验证过、能直接改变用法的实践：</mark>

+ **<mark>换心态</mark>**<mark>：把 Codex 当持续调教的队友，是一切的地基。</mark>
+ **<mark>写</mark><mark> </mark>**`**<font style="color:rgb(254, 100, 11);background-color:rgba(64, 160, 43, 0.06);">AGENTS.md</font>**`<mark>：把持久的规矩沉淀进去，短、准、真实。</mark>
+ **<mark>提示四件套</mark>**<mark>：目标 + 上下文 + 约束 + 验收，照着填，别漏验收。</mark>
+ **<mark>先计划后动手</mark>**<mark>：复杂活先</mark><mark> </mark>`<font style="color:rgb(254, 100, 11);background-color:rgba(64, 160, 43, 0.06);">/plan</font>`<mark>，便宜的纠偏机会别省。</mark>
+ **<mark>权限分档</mark>**<mark>：默认从严，看清楚再放行。</mark>
+ **<mark>让它自验证</mark>**<mark>：测、查、审一起干，前提是告诉它「好」的标准。</mark>
+ **<mark>线上先取证</mark>**<mark>：复现、日志、状态码、脱敏、原路径复查，一条都别省。</mark>
+ **<mark>管好线程</mark>**<mark>：一条线程一件事，重活甩给子代理。</mark>

<mark></mark>

---

## <mark>Codex/</mark>ChatGPT Plus 订阅与代充
<mark>Codex 同一个工具有</mark>**<mark>两套完全不同的付费逻辑</mark>**<mark>：用 ChatGPT 账号登录走「订阅 + 额度」，用 API key 登录走「按 token 实时扣费」</mark>

1. **<mark>ChatGPT 订阅</mark>**<mark> 是绝大多数个人开发者该走的路。Codex 就在订阅范围内、跟着限额走，</mark>**<mark>不用单独绑卡、不用盯实时账单</mark>**<mark>，撞到限额了再决定要不要买积分。</mark>
2. **<mark>API key</mark>**<mark> 是给「机器」用的，不是给「人」日常聊天用的。官方明确推荐它用在</mark>**<mark>程序化场景，比如 CI/CD 流水线、</mark>**CLI 自动化或 `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">codex exec</font>` 场景。

具体实操在：ChatGPT Plus 订阅实操

---

## 附录：省 token 习惯
1. **<mark>给 Codex 精确的指令，移除不必要的上下文。</mark>**<mark>比如</mark>「帮我改进下这个项目」→「改 src/auth.ts 的 login 加输入校验」
2. **<mark>给项目说明书 </mark>**`**<font style="color:rgb(254, 100, 11);background-color:rgba(64, 160, 43, 0.06);">AGENTS.md</font>**`**<mark> 瘦身。</mark>**<mark>官方建议大项目用「嵌套」的方式分层放（不同子目录放各自的小 </mark>`<font style="color:rgb(254, 100, 11);background-color:rgba(64, 160, 43, 0.06);">AGENTS.md</font>`<mark>），别在根目录堆一份几百行的巨无霸。</mark>
3. **<mark>少挂 MCP server。</mark>**<mark>用得着才开，别一股脑全挂着。</mark>
4. **<mark>常规任务换小模型：</mark>**<mark>旗舰 </mark>`<font style="color:rgb(254, 100, 11);background-color:rgba(64, 160, 43, 0.06);">sol</font>`<mark> 啃硬活、</mark>`<font style="color:rgb(254, 100, 11);background-color:rgba(64, 160, 43, 0.06);">terra</font>`<mark> 快省跑杂活、</mark>`<font style="color:rgb(254, 100, 11);background-color:rgba(64, 160, 43, 0.06);">luna</font>`<mark> 求秒回</mark>
5. **<mark>降低推理强度（日常 </mark>**`**<font style="color:rgb(254, 100, 11);background-color:rgba(64, 160, 43, 0.06);">medium</font>**`**<mark> 就够了）：</mark>**<mark>嫌笨往上提一档、嫌慢往下降一档，常比换模型更快见效。</mark>



## 附录：飞书等 IM 远程连接 Codex 
> [将你的 IM 机器人连接到 Claude Code 或 Codex 会话](https://x.com/op7418/status/2029563318973952221) 
>

安装[Claude-to-IM Skill](https://github.com/op7418/Claude-to-IM-skill/blob/main/README_CN.md)

```markdown
git clone https://github.com/op7418/Claude-to-IM-skill.git ~/code/Claude-to-IM-skill
bash ~/code/Claude-to-IM-skill/scripts/install-codex.sh
```

安装脚本会把 Skill 放到 `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">~/.codex/skills/claude-to-im</font>`，并自动安装依赖、构建 daemon。

安装完成后，直接对 Codex 说：

```markdown
claude-to-im setup
帮我接飞书/微信桥接
```



## 参考
+ [**Codex 橙皮书**](https://codex.bozhouai.com/)**：**从安装到实战案例的全链路 Codex 使用指南（非官方开源，含可下载 PDF）
+ [**张哥 Codex 小白教程**](https://coding.stormzhang.ai/codex/01-what-is-codex)
+ [OpenAI 如何使用 Codex: How OpenAI Uses Codex](https://cdn.openai.com/pdf/6a2631dc-783e-479b-b1a4-af0cfbd38630/how-openai-uses-codex.pdf)
