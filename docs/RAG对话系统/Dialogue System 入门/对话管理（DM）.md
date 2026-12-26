# 对话管理（DM）

## 多轮语义现象
<mark>在多轮交互中，</mark>**<mark>当前话术的含义无法独立理解，必须引入“上下文依赖”和“状态管理”</mark>**<mark>才能完整解析的语言现象。</mark>

与“单轮对话”（用户问一句，系统答一句，互不相关）不同，多轮对话要求系统具有**记忆**和**推理**能力。

在多轮对话中，<mark>常见的语义现象</mark>主要包括以下几种：

+ **指代：**用户使用代词（如“他”、“那”、“这个”）来指代上文中出现过的实体或事件。
+ **省略：**用户在后续对话中省略了已经提到过的成分（主语、谓语或宾语），因为在人类交流中这些是默认已知的。
+ **意图转换与修正**（Intent Shift / Correction）：用户中途改变主意，或者否定之前的输入。
+ **话题转换**（Topic Switch）：用户突然结束当前话题，开启一个全新的话题。系统需要判断何时“忘记”上下文，何时“保持”上下文。

## DM 是如何管理“多轮”对话的？
:::info
聊天和问答等场景中如何实现多轮对话？

:::

多轮对话的核心挑战在于**上下文管理**和**逻辑连贯**。DM 模块通过状态跟踪、策略决策，将一系列独立的“单轮”问答串联成一个有逻辑、有记忆、能完成复杂任务的连贯对话。

1. **显式状态管理（State Machine / Frame）**  
每一轮输入更新状态（frame filling），然后按策略跳转到下一个状态。  
可以将其理解为对话的“短期记忆”。
2. **对话策略规则 + 模板回复**  
“如果槽位未填，则询问槽位；如果全齐，则调用API并确认。”
3. **上下文依赖与指代消解**
    1. **上下文依赖（如省略）：**意味着 DM 需要继承上一轮的状态。
    2. **指代消解（如用户口中的“它”究竟指代什么）：**意味着 DM 需要引用上一轮状态中的某个具体事物。



### 一个典型的多轮示例流程（实践步骤）
左下是一段订机票的任务型对话，这段任务型对话其实并不复杂，目标很明确，就是要引导用户把所有信息都填充清楚后，进行订机票的操作，列举下来就这几件事：

+ 开头的意图识别，识别为订机票的意图（任务型），进入任务多轮。
+ 拉出需要填写的信息列表，并且引导用户填写这些信息：
    - Query理解持续解析和提取做需要的信息。
    - 对话状态记录用户的填表信息。
    - 对话策略确认仍然缺少的信息，选择追问策略和完成策略，当然还包括一些打断后的策略。

Q：我要订机票。  
A：要定从哪里出发的机票呢？  
Q：从深圳，到北京的。  
A：好的。希望什么时候出发？  
Q：明天上午10点左右吧。  
A：好的，系统给你找到XXX航班，明天10点05分起飞，预计13点到达，请问是否合适？  
Q：可以的。  
A：已经为您预定XXX航班，请点击付款完成最终操作。记得提前办理值机手续哟。

![](../img/087eacde475a689f.png)

显然，这种方式是非常规则化简单化的，而随着逐渐复杂，对话策略也就会逐步复杂，逐步迭代为一些类似类似用树或者用有限状态自动机来对这些规则进行合理化管理。



## DM 核心组件详解
对话管理 DM 承担了多轮对话中信息的记录和使用，所谓的记录，就是对话过程的跟踪，一般被成为"Dialog State Tracking"，**"DST"对话状态跟踪**，而所谓的使用，有一个跟有意思的说法，叫做对话策略，**"Dialog Policy"，DP**。这点和我们日常的聊天很像，我们在对话过程中，一方面是能接收双方交换的信息，另一方面也会根据自己的目标或者想法制定不同的对话策略，从而达到自己的目标。

:::info
+ <u>对话状态追踪DST</u>，负责动态地追踪和记录对话的的上下文信息，包括用户历史意图、槽位值的变化情况以及完整的对话历史记录等。Tracker 需要支持高效的状态更新策略。在每一轮对话后，正确地更新对话状态且保持信息的一致性。
+ <u>对话策略DP</u>，根据当前的对话状态和用户的意图，为系统分配合理的行为策略 (Action)。比如缺失了某个槽位，那就应该产生一个询问的 action。

:::

### 对话状态追踪（DST）
任务：**DST（Dialogue State Tracking）负责在每一轮对话后，根据用户的最新输入（Utterance）和上一轮的系统行为，更新当前的对话状态。可以将其理解为对话的“短期记忆”。**

+ **显式状态管理**
    - **意图锁定**：确定用户当前想要做什么（如：`**Intent=BookFlight**`）。
    - **槽位填充 (Slot Filling)**：提取并维护关键参数（如：`**Date=明天**`, `**Dest=北京**`）。
    - **信念状态 (Belief State)**：维护当前状态的置信度分布（例如：系统有80%把握用户说的是“北京”，20%是“南京”）。
    - **上下文管理**：记录对话轮次、历史实体引用（指代消解）。
+ 🧩** 实现技术演进**：
    - **规则/框架式 (Frame-based)**：预定义好需要的槽位（Slot），通过规则填空。
    - **LLM-based DST (未来主流)**：输入历史对话，输出结构化的 JSON State。
        * _优势_：泛化能力强，能处理复杂的上下文修正（如用户说：“不对，是后天”）。

#### 12种基础对话状态
| 状态编号 | 状态名称 | 功能描述 |
| --- | --- | --- |
| S1 | 欢迎 / 引导 | 问候、建立情感连结，设定对话氛围 |
| S2 | 识别用户意图 | 解析输入，进入正确业务分支 |
| S3 | 提供初步方案 | 根据意图给出初级答复 |
| S4 | 澄清意图 | 当信息不足或超时触发此状态 |
| S5 | 深入解决 | 详细解答，给出行动建议，追问槽位 |
| S6 | 推荐下一步行动 | 售后、二次转化、外部链接等 |
| S7 | 异常处理 | 接口失败、信息冲突时进入 |
| S8 | 情绪安抚 | 如果用户情绪负面或困惑 |
| S9 | 重定向话题 | 用户话题偏离主要任务时引导回正轨 |
| S10 | 结束对话 | 确认完成目标，友好收尾 |
| S11 | 闲聊过渡 | 业务逻辑间的小范围闲聊，避免突兀 |
| S12 | 回访/跟进 | 一定时间后发起新的交流 |


#### DST 详解
<mark>DST 在工作过程中维护了一个系统状态，记录了哪些槽位已经被填充、之前的 action 等，并根据每一轮对话更新当前的对话状态。一般来说通过简单的槽状态替换即可实现。</mark>

> **{  
  "destination": "北京",  
  "originator": "深圳",  
  "takeoff_time_date": ""  
}**
>

在进一步理解DST之前，需要先理解对话状态 **state**的具体含义。简单来说，我们可以认为state St是一种包含0时刻到t时刻的对话历史、意图和槽值对的数据结构，这种数据结构可以供DPL阶段学习策略。一般情况下我们说要维护更新state，更多情况下是就是指更新slot-value。

既然明确了DST的state还是指slot-value，那么对于DST其实需要做什么就不难理解了，<u>答案</u>就是根据 ①当前轮的系统状态 state（一般是指NLU的输出 new intent和slot）；② 对话历史（一般是指上一轮的state和action）；以及 ③ 本轮对话过程中的用户动作 action，来记录和更新 state 表（slot）。

> 至于这个action是什么，我觉得涉及的范围其实挺广的，比如说对一个订机票的系统，这个action可以是根据用户需求在数据库中查询机票信息，可以是询问用户提供订机票所需要的信息，对一个知识问答系统，这个action可以是根据用户的提问在知识库中匹配答案，所以说，对于不同的系统，根据不同的业务和实际情况这个action做的东西都有可能不同。
>

参考资料：

+ 任务型对话系统中状态追踪（DST）：[cstghitpku：一文看懂任务型对话系统中的状态追踪（DST）](https://zhuanlan.zhihu.com/p/51476362)
+ 一起来看看最新的对话状态追踪(DST)模型：[AI论道：一起来看看最新的对话状态追踪(DST)模型](https://zhuanlan.zhihu.com/p/115019681)
+ 多轮对话状态追踪（DST）--模型介绍篇：[呜呜哈：多轮对话状态追踪（DST）--模型介绍篇](https://zhuanlan.zhihu.com/p/40988001)
+ [【DST系列】DST在贝壳咨询助手中的应用](https://mp.weixin.qq.com/s/OB-1hJ-lWlKdwtXMRhmYrw)



### 对话策略模块（DP）
任务：**DP 根据 DST 输出的当前状态（State），决定系统下一步执行什么动作（Action）。**

+ **策略**
    - **动作选择**：如 决定是“追问信息”、“请求确认”、“调用API”还是“结束对话”。
    - **API 参数生成**：为下游工具调用准备参数。
+ **🧩 实现范式：**
    - **基于规则 (Rule-based)**：`**if 缺少时间 then 追问时间**`。简单、可控，但僵化。**槽位继承**
    - **基于FSM (Finite State Machine)：**以图的方式来编排状态转移规则。可解释、容易实现
    - **强化学习 (RL-based)**：将对话建模为 POMDP（部分可观测马尔可夫决策过程）。通过训练智能体（Agent）最大化长期奖励（Reward），优化任务完成率和交互轮数。
    - **LLM 驱动 (ReAct/Agent)**：LLM 根据当前状态和工具描述，自动推理出下一步行动（Thought -> Action -> Observation）。

#### 关键对话策略
🧠 根据不同的使用场景，会设计多种策略/动作以应对不同情况：

<details class="lake-collapse"><summary id="u3bc049a7"><strong><span class="ne-text">常见的一些多轮对话策略</span></strong></summary><ul class="ne-ul"><li id="u1688e65c" data-lake-index-type="0"><strong><span class="ne-text">追问槽位策略</span></strong><span class="ne-text" style="color: rgb(48, 48, 48)">，追踪并补全对话中遗漏的关键槽位信息。<br /></span><span class="ne-text" style="color: rgb(48, 48, 48)">假设用户想要查询订单，</span></li></ul><ul class="ne-list-wrap"><ul ne-level="1" class="ne-ul"><li id="u2b9c2375" data-lake-index-type="0"><span class="ne-text" style="color: rgb(48, 48, 48)">显示追问：直接询问缺失槽位（“请输入订单号”、“请输入手机号”、“请输入验证码”）</span></li><li id="ubed4f00a" data-lake-index-type="0"><span class="ne-text" style="color: rgb(48, 48, 48)">侧面引导：理想的方式是结合上下文，用自然、友好的对话引导（“麻烦您提供一下订单号，我好帮您查查物流详情？”）</span></li><li id="u28746a6a" data-lake-index-type="0"><span class="ne-text" style="color: rgb(48, 48, 48)">推荐/选项：基于用户画像预判，通过预填（如用户登录状态下自动关联部分信息）、选项引导（“您是想查询订单A123456还是B789012？”）来减轻用户负担。</span></li></ul></ul><ul class="ne-ul"><li id="u613f2a2e" data-lake-index-type="0"><strong><span class="ne-text">确认与纠错策略，</span></strong><span class="ne-text" style="color: rgb(48, 48, 48)">为应对 NLU 模块中存在的不确定性，需要引入意图和槽位确认策略。</span></li></ul><ul class="ne-list-wrap"><ul ne-level="1" class="ne-ul"><li id="u87551266" data-lake-index-type="0"><strong><span class="ne-text">显式确认</span></strong><span class="ne-text">：当置信度 &lt; 阈值 A 时，发起反问和用户确认回复</span><span class="ne-text" style="color: rgb(48, 48, 48)">，以保证chatbot正确理解语义</span></li><li id="u2d02ca85" data-lake-index-type="0"><strong><span class="ne-text">隐式确认</span></strong><span class="ne-text">：当置信度 &gt; 阈值 B 时，在回复中带上关键信息，“好的，为您查询</span><strong><span class="ne-text">北京</span></strong><span class="ne-text">的天气...”</span></li><li id="u14dfd0b1" data-lake-index-type="0"><strong><span class="ne-text">拒绝/澄清</span></strong><span class="ne-text">：当置信度极低时，“抱歉我没听清，请您再说一遍。”</span></li></ul></ul><ul class="ne-ul"><li id="u9e3af1f3" data-lake-index-type="0"><strong><span class="ne-text">异常处理与兜底策略 (Fallback &amp; Transfer)</span></strong><span class="ne-text"><br /></span><span class="ne-text">用户意图超出机器人能力范围，或情绪激动。</span></li></ul><ul class="ne-list-wrap"><ul ne-level="1" class="ne-ul"><li id="u172cc1c1" data-lake-index-type="0"><strong><span class="ne-text">人工转接</span></strong><span class="ne-text">：检测到负面情绪或连续 N 次无法解决问题，无缝转接人工客服，并同步 DST 中的槽位信息（避免用户重复描述）。</span></li><li id="u8529d443" data-lake-index-type="0"><strong><span class="ne-text">拒识回复</span></strong><span class="ne-text">：礼貌告知能力边界，并引导用户回到支持的业务线。</span></li></ul></ul><ul class="ne-ul"><li id="uf9a901dc" data-lake-index-type="0"><strong><span class="ne-text">对话终止策略</span></strong><span class="ne-text" style="color: rgb(48, 48, 48)">，任务完成或用户离开。</span></li></ul><ul class="ne-list-wrap"><ul ne-level="1" class="ne-ul"><li id="ucac17bb5" data-lake-index-type="0"><span class="ne-text">1️⃣</span><span class="ne-text" style="color: rgb(48, 48, 48)">用户长时间无响应（Session Timeout）、明确表达结束意图或关闭对话界面等，均可视为终止对话的触发条件。合理的终止策略可以避免不必要的冗长交互，提升用户体验。</span></li><li id="u5957af11" data-lake-index-type="0"><span class="ne-text">2️⃣</span><span class="ne-text" style="color: rgb(48, 48, 48)">超出预设范围、过于复杂或用户情绪激烈，则需要平滑、及时地转接人工，并尽可能将已收集的信息和对话上下文传递给人工客服，避免用户重复描述，提升人工处理效率。</span></li></ul></ul><ul class="ne-ul"><li id="ue75acf3d" data-lake-index-type="0"><strong><span class="ne-text">触发下游动作策略</span></strong><code class="ne-code"><strong><span class="ne-text">call_api</span></strong></code></li></ul><ul class="ne-list-wrap"><ul ne-level="1" class="ne-ul"><li id="u3a756d28" data-lake-index-type="0"><span class="ne-text" style="color: rgb(48, 48, 48)">根据特定的对话状态、用户意图等条件，为 chatbot 分配合适的下游行为如向后端系统发起请求、生成特定响应、执行一系列复杂操作等。</span></li><li id="u9663dd86" data-lake-index-type="0"><span class="ne-text" style="color: rgb(48, 48, 48)">通过明确的策略规则，可确保 chatbot 及时执行正确的下游行为，提高系统效率。</span></li></ul></ul></details>
#### DPL 详解
<mark>DP就是对话策略，根据 DST 中的对话状态state，产生系统行为action，决定下一步应该做什么。比如缺失了某个槽位，那就应该产生一个询问的 action.</mark>

常见的对话策略都还比较简单，例如上面的任务型，其实就是比较简单的用一些规则，根据缺失的信息制定回复策略进行追问即可，这里甚至不需要很多复杂的操作，规则即可，但这也就仅限在一些比较简单任务了，对于复杂的任务，进行复杂的策略分析和预测就显得非常必要，**DPL（对话策略学习）应运而生**。

考虑到很多对话策略的文章直接就本着强化学习去聊了，但是我个人其实并不太想直奔那块，而是想把对话策略先当成分类来去聊，即在现有信息下，我们把策略的选择当成是一个分类问题来去看，有了消息，我们该采取哪种策略，这点来看他实打实就是一个分类问题，主要原因是，它涉及的信息很多，最重要把他们综合起来，在各种策略中找到一个比较好的，这无疑就是一个分类问题，再升级一下，可能就是一个召回+TOP1排序的问题......

而后，由于本身DP就是一个决策问题，甚至是一个多次决策的问题，因此把问题交给**强化学习**可能更好，于是强化学习就开始成为DP的重要手段了。说到强化学习，必须提到的就是强化学习本身需要的元素，即状态、动作、奖励，在多轮对话里，状态就可以理解为DST中的信息，动作就是采取的对话策略，奖励就是采取行动会得到的奖励，我们所希望的就是全局，也就是整次对话下来，奖励最高，多轮对话无疑是符合这个模式的。

和DST一样，我这里不展开说，有兴趣大家可以自己进行深入阅读，我这里放一些我觉得比较好的文章吧：

+ 一文看懂任务型对话中的对话策略学习（DPL）：[cstghitpku：一文看懂任务型对话中的对话策略学习（DPL）](https://zhuanlan.zhihu.com/p/52692962)
+ 深度学习对话系统理论篇--Deep Reinforcement Learning for Dialogue Generation：[呜呜哈：深度学习对话系统理论篇--Deep Reinforcement Learning for Dialogue Generation](https://zhuanlan.zhihu.com/p/31829823)



<mark>基于强化学习的 DPL 详解</mark>

> [CIPS_SSATT_2019_任务型对话系统_车万翔_张伟男.pdf](about:blank)
>

![](../img/e6f13efe8baeb122.png)

![](../img/1f945a7c4c164c99.png)

![](../img/bc0c2ee763a206ff.png)

![](../img/d362f8b85950315b.png)

......



## DM 三种主流实现模式
> **对话管理：DSL + LLM 双轨**
>

| **模式** | **核心逻辑** | **适用场景** | **优缺点** |
| :--- | :--- | :--- | :--- |
| **A. 有限状态机 (FSM)** | **强流程控制**。预定义所有状态节点和跳转条件（如：身份验证→查单→结果）。 | **高风险、强规范业务**。<br>例：银行转账、密码重置、故障排查工单。 | ✅ **优点**：绝对可控、可审计、逻辑清晰。<br>❌ **缺点**：灵活性差，无法处理未定义的路径。 |
| **B. LLM + ReAct (Agent)** | **目标导向**。LLM 根据用户目标自动规划路径，动态调用工具 (Function Call)。 | **开放域、长尾复杂任务**。<br>例：智能助理、跨系统数据分析、旅行规划。 | ✅ **优点**：极其灵活，无需穷举流程。<br>❌ **缺点**：幻觉风险，不可控，Token成本高。 |
| **C. 混合模式 (Hybrid)** | **工作流 + 智能节点**。整体框架由工作流引擎（SOP）控制，关键节点由 LLM 决策。 | **企业级复杂应用**。<br>例：售后客服（标准流程中内嵌智能安抚或复杂意图判断）。 | ✅ **优点**：兼顾可控性与灵活性。<br>💡 **实现**：FSM 处理关键步骤，LLM 处理意图跳转和参数提取。 |




**<mark>不同任务型场景下的使用示例：</mark>**

1. 对话流程大多较为稳定、可预先枚举（例如“身份验证 → 获取手机号 → 查询订单 → 返回结果”），且对“每一步是怎么走的”需要严格可控与可审计。因此，**模式 A (FSM) 足矣**。业务人员清晰定义高频场景的对话流程（树状结构），足够覆盖80%的日常咨询。
2. 对于用户诉求多样、对话路径不固定，且需要一定的推理与工具组合的任务（如跨多个系统的查询与分析、智能助理类场景），优先使**用混合模式**，在模式 B 将用户导流到某些关键环节的 FSM 流程（模式 A）中执行关键业务步骤；或在 FSM 某些节点内嵌调用 Agent 能力，处理开放问答或复杂决策。



---

## 补充：有限状态机详解
**<mark>目前工业应用还是以有限状态机为主流</mark>**，根据多维状态的组合输出对应策略，规则简单也比较适用于冷启动。

下图是以用户提问为载体的智能客服状态机。

![](../img/9178c207ce91090a.png)



### **什么是有限状态机？**
> [关于有限状态机(FSM)的一些思考](https://cloud.tencent.com/developer/article/2332679)
>

有限状态机（Finite-state machine, FSM），简称为状态机。

+ <u><mark>状态 States</mark></u><mark>：FSM 中的状态是表示特定条件的节点。到达节点时，将触发其关联</mark>**<mark>事件 </mark>**<mark>。</mark>
+ <u><mark>转移 Transitions</mark></u><mark>：转移定义从一种状态移动到另一种状态所需的</mark>**<mark>条件 </mark>**<mark>。</mark>



**举例：使用有限状态机实现一个下载器**

下载器存在很多状态，而这些状态是有限的，并且每一次只处于一个状态中，状态之间的迁移需要在特定条件才会发生，所以它是满足有限状态机的三个特征的，我们可以考虑通过有限状态机来实现一个高质量下载器。基于前面学习到的状态机描述方式（状态转移图），分析下载器的状态转移可以画出以下状态转移图：

![](../img/aea3cc4362c18b56.png)

为什么是这些状态，我们可以考虑以下下载场景：

+ 初始未开始下载时，下载任务的初始状态应该处于**待开始**状态
+ 用户发起下载动作，下载状态从**待开始**转移至**已开始**状态，这个时候会往数据库插入一条记录
+ 接着执行网络请求动作，下载状态从**已开始**转移至**下载中**状态，并且在循环写入文件的同时更新下载进度
+ 如果下载过程中出现异常（比如I/O异常，网络异常等），这个时候会从**下载中**转移至**下载失败**状态
+ 主动或者被动触发暂停动作，**下载中**转移至**已暂停**状态，如未恢复，状态转移结束
+ 如果文件写入成功，则会从**下载中**转移至**下载成功**状态，最后状态结束



### FSM 实现框架
1. Python版的[transitions库](https://github.com/pytransitions/transitions)（使用教程→[https://blog.csdn.net/JENREY/article/details/128607990](https://blog.csdn.net/JENREY/article/details/128607990)）✔
2. [baidu/unit-dmkit](https://github.com/baidu/unit-dmkit) 是一个开源的对话管理工具包，它是专门为了与百度 UNIT模块 进行无缝对接而设计的。
3. [Rasa Core](https://github.com/RasaHQ/rasa_core) 是框架中的对话管理模块，它负责维护对话状态、选择合适的动作并生成响应。
4. [https://chatfaq.readthedocs.io/en/latest/modules/sdk/index.html#fsm-definition](https://chatfaq.readthedocs.io/en/latest/modules/sdk/index.html#fsm-definition)



### 有限状态机 优缺点
| 分类 | 描述 |
| --- | --- |
| 优点 | ① 用户表达限制在预定词汇、短语 → 易于 ASR/NLU 识别   ② 对话逻辑结构化，简单可控，易开发，适合流程稳定的任务 |
| 缺点 | ① 用户表达受限 → 无法处理复杂对话逻辑   ② 学习成本，需要团队内成员同样理解什么是状态机，有一定的学习曲线   ③维护成本，除非状态机是自己写的，其他成员如果想全盘理解会比较困难 |
| 适合场景 | 1. 扁平结构、选项少的简单任务   2. 订票、天气预报、订餐、银行交易等 |
| 不适合场景 | 1. 路径不确定的子任务   2. 需要灵活处理用户请求（纠错、越界）   3. 对话过程不确定   4. 存在复杂依赖 |




![](../img/6808dec5e1a4249f.png)



### **补充材料：状态机代码可视化**
我们可以思考一个问题，目前我们实现状态机的思路，基本是先画状态转移图，然后再根据状态转移图去实现代码。这里可能带来一个问题是，我们既要维护状态转移图，也要维护代码，那我们有没有办法实现**状态机代码可视化**，帮助我们解决状态机维护的问题。

+ 参考[**XState**](https://github.com/statelyai/xstate-python)，根据代码生成状态转移图实现可视化

![](../img/dc57588fe6f183d9.png)



## 参考
+ [前沿重器[21-25] 合集：2w字系统聊聊对话系统](https://zhuanlan.zhihu.com/p/638538866)
+ [前沿重器[25] | 聊聊对话系统：多轮对话](https://developer.volcengine.com/articles/7389835639439261707)
+ [从 0到1搭建AI智能客服系统：踩坑经验与实战架构选型指南](https://www.woshipm.com/pd/6229811.html)
+ 任务型对话系统中状态追踪（DST）：[https://zhuanlan.zhihu.com/p/51476362](https://zhuanlan.zhihu.com/p/51476362)
+ 一起来看看最新的对话状态追踪(DST)模型：[https://zhuanlan.zhihu.com/p/115019681](https://zhuanlan.zhihu.com/p/115019681)
+ 多轮对话状态追踪（DST）--模型介绍篇：[https://zhuanlan.zhihu.com/p/40988001](https://zhuanlan.zhihu.com/p/40988001)


