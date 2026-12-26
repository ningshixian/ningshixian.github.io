# Muse 与 Grok Bot

Meta Muse 与 Grok Bot 都让代理跑在云端电脑上，两个产品的表面能力重合度很高，都能开浏览器、登入你的账号、填表、下单、定时执行。差异藏在三处：云电脑按什么单位隔离、代理之间怎么协作、额度怎么算。这三处决定了谁能接管你的生活账单，谁更适合接管团队里的重复工作。

| 维度 | Meta Muse | Grok Bot |
| --- | --- | --- |
| 首次发布 | 2026 年 9 月 8 日，美国 | 2026 年 8 月 11 日 beta |
| 归属 | Meta | SpaceXSI，与 Cursor 联合分发 |
| 产品形态 | 一个持续的个人代理 | 一组有名字的代理，可群聊交接 |
| 云电脑隔离单位 | 每人一台独立 VM | 每账户一台共享 VM，Bot 之间共享 |
| 云电脑内容 | 代理本体 + 浏览器 + 凭证安全存储 | 浏览器 + 文件系统 + 终端 |
| 底层模型 | Muse Spark 1.3 | Grok 系列，不可更换 |
| 审批机制 | Sentinel 在系统层拦截联网动作 | Auto Review 规则，支持一次允许、拒绝、始终允许 |
| 支付通道 | Stripe Link 一次性卡，含购买保护 | 无独立支付通道，登入你的账户操作 |
| 定价 | 免费 + Power 20 美元 + Maximum 100 美元 | 无独立定价，随 The X Subscription 提供 |
| 可用地区 | 美国、加拿大、日本、新加坡 | 无同等地区限制 |
| 客户端 | iOS、Android、Web、Mac、WhatsApp | macOS、Windows、Linux、iOS、Android |




## Muse 的构成
Muse 的核心设计是 Muse Secure VM。每个用户得到一台专属虚拟机，代理本体、浏览器和你连接过的服务凭证都放在里面，其他用户的代理无法访问。

同一台机器上还运行一个独立的 Sentinel 代理，与 Muse 在系统层隔离。Muse 发出的任何联网请求都要经过 Sentinel 批准，需要时 Sentinel 会向你请求许可。凭证进入安全存储后，Muse 可以使用但不能读取，你也无法让 Muse 看到你自己在浏览器里敲的密码。

敏感操作前会先征求同意，包括发邮件和付款。所有已执行和计划中的动作都留有审计记录。付款走 Stripe Link 生成的虚拟一次性卡，真实卡号不进入代理视野，Meta 称 Muse 是第一个被 Link 购买保护覆盖的代理，覆盖范围包括商品损坏、丢失、降价补差和免手续费退货。

能力面上的官方示例集中在日常事务：连接 Gmail、Google Calendar、Instagram 读取上下文，把 Instagram 上收藏的食谱转成购物清单，为晚宴配菜单并记住朋友的忌口，比价后在电商下单，拆分长期目标并持续跟进。新加坡版本接入了 Shopee、Grab、Singapore Airlines、Agoda、ShopBack、Klook、Trip.com 和 Lazada，可以比价、下单、订票和领取返现。

9 月 29 日 Meta 还发布了 Muse for Small Business，把代理接到 Asana、Zoom、Intuit、Box、Canva 和 Slack。

## Grok Bot 的构成
> 产品页：[https://x.ai/bot](https://x.ai/bot)，
>
> Grok Bot 蓝皮书：[Grok Bot 蓝皮书 v0.1｜让 Grok Bot 做你全部工作的大管家](https://mp.weixin.qq.com/s/6Khm_zjbq1uWOGcKSgePXQ)
>

Grok Bot 的产品单位是 Bot。你创建一个有名字的 Bot，给它一个角色，比如销售外呼、招聘筛选、费用管理、缺陷复现，然后像给同事发消息一样把活交出去。

所有 Bot 共享账户下的一台持久云电脑，里面装着浏览器、文件系统和终端。每个 Bot 在这台机器上占一个屏幕，一个 Bot 在同一时间只能在一个屏幕上执行一个 computer-use 任务。xAI 的官方 FAQ 明确写了隔离按用户划分，不按 Bot 划分，因此放进这台机器的文件、浏览器会话和登录状态对所有 Bot 可见。

多 Bot 协作是它区别于单代理产品的地方。Bot 之间可以互相发消息、在线程里共享上下文，也可以放进同一个群聊自行分派任务和交接所有权，只在需要判断的时候叫你。

另一个机制是 routine。你可以让 Bot 在旁边看你完整做一遍某个流程，它记录步骤并保存为 routine，下次自己跑。配合定时和事件触发，这类工作可以在你关掉电脑后继续。

连接器覆盖 Gmail、Google Calendar、Google Drive、OneDrive、Outlook 邮件与日历、Microsoft Teams、SharePoint 和 Salesforce，也支持 MCP。本地 MCP 服务器需要公网可达或做隧道，这是内网工具接入的实际约束。对于没有 API 的老系统，Bot 用浏览器操作加视觉识别来完成任务。

安全侧有 Auto Review 规则，可选要求审批和条件性自动放行两种模式，配合一次允许、拒绝、始终允许三个粒度，敏感步骤还能把控制权交回给你。云电脑传输与静态均加密，可关闭训练数据使用，企业管理员可以设置 DLP、证书、代理和网络控制。

## 额度结构
Muse 的定价分三档。免费层覆盖官方所称的多数日常用途，用量上限按周计算。Power 每月 20 美元，每周 500M Muse tokens。Maximum 每月 100 美元，每周 3B Muse tokens。三档功能一致，差别只在额度。注册时需要绑定支付卡，因为用量可能进入付费档。

Grok Bot 没有独立订阅。它随 The X Subscription 提供，Premium 每月 30 美元、Super 每月 100 美元、Ultra 每月 200 美元，Plus（8 美元）和 Free 不含。旧的 Cursor Pro、Pro+、Ultra 与 Cursor Teams 属于遗留套餐，仍然包含 Grok Bot，另外关联 SuperGrok 或 X Premium+ 也能获得用量授权。

按入门档位比，Muse 的起点是 20 美元且有免费层，Grok Bot 的起点是 30 美元且无免费层。这个差价买到的能力并不对等，Grok Bot 的 30 美元同时覆盖 Cursor 编程和 Grok 应用。

## 可用性对比
先说一个结论：

功能上其实大同小异，但两边走的完全不是一套生态。

最大的区别，我觉得有下面这几个。



**1、Muse 是一个 Agent，Grok Bot 是一群 Agent**

Muse 更像是一个长期陪着你的 AI。

你的记忆、Goals、Activity，包括后面帮你做过的事情，基本都围绕同一个 Muse 一直往下积累。

你可以理解成：这个 AI 会越来越了解你。

但 Grok Bot 完全是另一套思路。它更鼓励你创建不同的 Bot。

比如：  
Research Bot、Coding Bot、Content Bot、Sales Bot……  
研究机器人、编码机器人、内容机器人、销售机器人......  
  
每个 Bot 各干各的，甚至还可以互相交接、协作。  
所以 Muse 更像是培养“一个越来越懂你的 AI”，Grok Bot 更像是在搭“一支 AI 团队”。



**2、两边的云电脑架构也完全不一样**

Muse 是一个用户对应一套独立的 Secure VM。

你的 Agent 就长期住在这台机器里面，文件、环境、状态都持续保留。  
  
Grok Bot 则是：

多个 Bot 共用一台持续运行的 Cloud Computer。

这意味着不同 Bot 之间，可以直接共享文件、浏览器登录状态和工作环境。

所以你可以让 Research Bot 查资料，再让 Content Bot 直接接着写，最后让另一个 Bot 去发布。

整个衔接会更像真实团队协作。



**3、Muse 更偏 Goal，Grok Bot 更偏 Workflow**

这个也是我觉得两边思路差异最大的地方。

<u>Muse 更像：</u>

<u>“我有一个长期目标，你持续帮我推进。”</u>

比如帮我规划旅行、处理邮件、管理账单、买东西，甚至长期帮我处理生活里的各种事情。  
  
<u>而 Grok Bot 更像：</u>

<u>“这个流程以后就交给这个 Bot，每天重复帮我做。”</u>

比如：

每天搜 X 热点、整理选题、写内容、查数据、做运营。

所以一个更像“长期目标助手”，一个更像“自动化工作流员工”。



**4、最后服务的人群其实也不一样**

Muse 明显是在往 个人生活 Agent 这个方向走。

购物、旅行、邮件、账单、家庭事务……

后面如果再和 WhatsApp、智能眼镜这些入口结合起来，它会越来越像一个真正跟着你的私人 AI 助手。

而 Grok Bot 明显更偏工作场景。

编程、运营、销售、内容创作、X 运营、多 Bot 协作，这些场景会更适合它。

所以如果你跟我一样，主要在运营 X，那我个人会更偏向 Grok Bot。

因为它这一套 Bot + Workflow + X 生态，本身就更适合做内容和运营。

但如果你平时主要玩的是 Facebook、Instagram，或者你更想要一个长期帮你处理生活事务的 AI，

那 Muse 可能会更适合你。

所以这两个产品不是谁把谁干掉的问题。

它们看起来很像，但其实一个在做个人 AI 助手，一个在做AI 工作团队。



---

## Muse 注册问题
> [**https://muse.ai/join**](https://muse.ai/join)
>

一直卡在注册阶段，提示：

**Join the waitlist for Muse  
加入 Muse 的候补名单**

> _Muse isn't available in your country or region yet.  
__Muse 目前还不在您的国家或地区提供。_
>

本来以为换个 IP 就能解决，结果测试了好几个节点，还是一样。

后来看到别人分享了一个方法：

**<mark>用 Gemini 的远程浏览器注册。</mark>**

我照着试了一遍。

**没想到真成了。**



下面直接说怎么操作。

---

### 一、先把 Gemini 远程浏览器调出来
打开 Gemini，点击`<font style="color:rgb(15, 20, 25);">任务模式</font>`。

然后在输入框发送一句：

> 帮我在远端浏览器打开 Google
>

接下来会弹出授权提示，询问是否允许使用远程浏览器。

点击**允许**。

稍等一下，右侧就会出现一个远程浏览器窗口，并自动打开 Google。

这时候点击页面中间的：

**接管任务**

接管这台远程浏览器，然后把窗口放大，后面的操作都在这里完成。

![](../img/9f4f850332ea0bfc.png)  


### 二、直接在 VM 注册 Muse
在远程浏览器地址栏输入：

[muse.ai/join](https://muse.ai/join)

进入 Muse 注册页面。

接下来按照提示依次完成就行。

我之前直接用自己的浏览器注册，一直提示：

> **Muse isn't available in your country or region yet.  
Muse 目前还不在您的国家或地区提供。**
>

换成 Gemini 的远程浏览器之后，就可以正常继续注册了。



### 三、验证
我自己选择的是** Facebook 验证**

跳转到 Meta 验证页面后，登录 Facebook 即可

> 也可以用 **Starryblu 信用卡完成验证**。
>
> 有人反映现在直接邮箱登录直接通过，无需其他！
>

验证通过后，就成功进入 Muse 了。

> 
>



### 四、注册成功后，别忘了兑换邀请码
这里有一个很容易搞错的地方：

**邀请码不是注册的时候填写。**

需要先把 Muse 账号注册成功，然后进入：

**「设置」→ 兑换邀请码**

> 注册账号后，需要在加入后的 48 小时内进入 Settings（设置）兑换邀请码，双方才能获得 10 亿 Muse Tokens 奖励。
>

**需要 Muse 邀请码的，直接自取：**

**邀请码：**`**<font style="color:rgb(15, 20, 25);">0QFB0M</font>**`

:::info
直接 300 亿 Token 一次充进你自己的 Muse 号，邀请码兑满 30/30 🤩 

+ ¥15 一单，优惠码 MUSE8 到手 ¥8
+ 店铺：<mark></mark>[<mark>https://shop.malong.site/products/muse-31b-token-ready</mark>](https://t.co/YLVrua4BQ5)

:::



---

## Grok Bot 教程
完成会员准备后，打开 xAI 官方 Grok Bot 页面 [x.ai/bot](https://link.zhihu.com/?target=https%3A//x.ai/bot)，进入 Access 或 Download 区域。

Grok Bot作为一个当前阶段封装非常好的Agent，有其非常独特的优势。

![](../img/0e1840a8d6ff523a.png)



### 创建你的第一个 Grok Bot
入门建议很简单：先建一个 Bot，干一件事。别一上来就搭全套团队。

官方有 TemplateBot 模板市场可以直接抄，用法合集网站 usegrokbot.com 也值得翻翻。

示例：

> Name：AI 情报员
>
> Job：AI 行业信息研究
>
> Description：持续关注 xAI、OpenAI、Anthropic 和 Google DeepMind 的官方更新，优先使用一手来源。输出中文摘要，保留发布日期和原始链接，并区分官方事实与个人判断。未经确认，不发布任何内容，也不向外发送消息。
>

一个 Bot 最好只承担一个清晰岗位。与其创建“万能 AI 助手”，不如分别创建内容 Bot、调研 Bot 和数据 Bot。这样每个 Bot 的历史、文件和偏好都更聚焦。



### 如何正确给 Grok Bot 分配任务？
虽然 Grok Bot 可以理解自然语言，但任务写得越清楚，结果通常越稳定。

一个完整的任务最好包含 5 个部分：

1. **目标**：最终要完成什么；
2. **来源**：需要查看哪些网站、文件或应用；
3. **限制**：哪些事情不能做，哪些操作必须先询问；
4. **交付物**：最终用什么格式返回；
5. **确认节点**：执行到哪一步必须停下来等你确认。

下面是一段可以直接复制测试的提示词：

> 帮我整理最近一周 Grok 相关的重要更新。  
优先查看 xAI 官方网站、官方文档和 X 上的官方账号，找出最值得关注的 10 条信息。  
每条内容包含：事件、发布时间、信息来源、核心变化和可能影响，并保留原始链接。  
最后整理 3 个适合公众号的选题，每个选题附一个标题和内容角度。  
不要发布、转发或发送任何内容，只把整理结果交给我确认。
>

这里最后一句非常重要。**第一次使用时，建议先让 Bot 做“读取、整理、起草”类工作，不要一开始就授权它直接删除、支付、发布或发送消息。**



### 「Grok Bot 活链接精选库」（700+ 分享）
> [https://github.com/majiayu000/awesome-grok-bot](https://github.com/majiayu000/awesome-grok-bot)
>

#### <mark>一、 中文常用（零门槛首选）</mark>
+ **<mark>下载专家</mark>**<mark>：长视频、英文播客转中文可读文稿，顺手搜刮关联论文。 </mark>[<mark>🔗</mark><mark> </mark>](https://x.ai/bot/z7xup0Ax1SBl2K84PELqF)
+ **<mark>推特运营方法论</mark>**<mark>：搭建选题库、草稿与发布节奏，发布键仍由你控制。 </mark>[<mark>🔗</mark><mark> </mark>](https://x.ai/bot/ScOhH1qaoq4XdoYhisagg)
+ **<mark>产品推广交稿员</mark>**<mark>：按固定节奏定期交出可直发的推广文案。 </mark>[<mark>🔗</mark><mark> </mark>](https://x.ai/bot/k_7pPRlHeZc2cku1zvVqr )
+ <mark>薅</mark>**<mark>羊毛雷达</mark>**<mark>：只盯你真会买的折扣和刚需订阅，没合适的不弹弹窗。</mark>[<mark> </mark><mark>🔗</mark><mark> </mark>](https://x.ai/bot/WFW6_5N596TQpWCRjRZ5w)
+ <mark>A</mark>**<mark>I 视频专家：</mark>**<mark>单张静态照片一键转情绪短片。</mark>[<mark> </mark><mark>🔗</mark><mark> </mark>](https://x.ai/bot/ES3LVns98INeXAoYwef_f)

#### <mark>二、 内容增长与账号运营</mark>
+ <mark>X Algo：算法探测器，分析当前时间点该发帖、转推还是闭嘴。 </mark><mark>🔗</mark><mark> </mark>[<mark>https://x.ai/bot/W0LrVwNwsRHhFY4PG7586</mark>](https://t.co/2s7SI4LLff)
+ <mark>X Ops Expert：给 Builder 用的全套增长运营管家，出日报和选题。 </mark><mark>🔗</mark><mark> </mark>[<mark>https://x.ai/bot/fePZGiWiTZP9n4BoKIlMY</mark>](https://t.co/Hzv9cAPGTS)
+ <mark>Human Copywriter：AI 腔消除器，把机械感的短文改成地道人话。 </mark><mark>🔗</mark><mark> </mark>[<mark>https://x.ai/bot/JZAccYtlRFvDSU2CnMnkZ</mark>](https://t.co/Bh3pNyLlbD)<mark> </mark>
+ <mark>Content Growth Coach：直指数据痛点，指明修改哪个细节数据才会涨。 </mark><mark>🔗</mark><mark> </mark>[<mark>https://x.ai/bot/sMmoqCElqRPj1RYbtngMr</mark>](https://t.co/3DC84PQgDu)
+ <mark>Video Transcriber：输入视频链接，直接导出干净的逐字稿或字幕。 </mark><mark>🔗</mark><mark> </mark>[<mark>https://x.ai/bot/wC622hEnAgGY5AHK9z205</mark>](https://t.co/I72bwnqIZy)<mark> </mark>

#### <mark>三、 商业分析与变现杠杆</mark>
+ <mark>OpenSEO：关键词挖掘、站点审计、竞品分析与 SEO 内容简报。 </mark><mark>🔗</mark><mark> </mark>[<mark>https://x.ai/bot/8yZv2AeUvBcOFoFRVZfhU</mark>](https://t.co/2yx34F1imb)<mark> </mark>
+ <mark>AEO/SEO Bot：工作日自动化排版选题，并给搜索可见度打分。 </mark><mark>🔗</mark><mark> </mark>[<mark>https://x.ai/bot/Jyx1Lg-VzYgyjDc-y-GQi</mark>](https://t.co/C3uXgQwmTj)
+ <mark>Affiliate Recruiter：根据竞品快速筛选联盟推广客候选人与首封话术。 </mark><mark>🔗</mark><mark> </mark>[<mark>https://x.ai/bot/TaCAhCtPGCvObAaK7ZDQQ</mark>](https://t.co/1hxC7Qmxle)<mark> </mark>
+ <mark>SubCut：翻邮箱揪出每个月悄悄扣费的废弃订阅，明确指出该砍谁。 </mark><mark>🔗</mark><mark> </mark>[<mark>https://x.ai/bot/MzuJZpvaIK2KpexUVY-V0</mark>](https://t.co/PwYpT4dN1d)
+ <mark>Join a Startup Bot：每天推送公开大平台看不到的早期初创团队岗位。 </mark><mark>🔗</mark><mark> </mark>[<mark>https://x.ai/bot/XJCoBm6z7qjAnt9ScG8i7</mark>](https://t.co/bkdxG0ue7v)<mark> 四、 生活与个人助理</mark>
+ <mark>Raven：毒舌营养教练，拍照或文字报备三餐，估算热量蛋白。 </mark><mark>🔗</mark><mark> </mark>[<mark>https://x.ai/bot/hbzAWQX-CBMF2uAa00jEs</mark>](https://t.co/sQljndAZW9)<mark> </mark>
+ <mark>Online Identity Bot：日常扫描全网搜索引擎，监控新冒出的个人隐私与公开信息。 </mark><mark>🔗</mark><mark> </mark>[<mark>https://x.ai/bot/4VEl6mp1QrsvvjTFR-qE_</mark>](https://t.co/6mL45zRWaU)
+ <mark>AI Fitness Coach：根据你的器械和真实空闲时间定制训练计划。 </mark><mark>🔗</mark><mark> </mark>[<mark>https://x.ai/bot/MlsEJVyRmdz7KP8qmlcBH</mark>](https://t.co/q8hT6WyFq0)<mark> </mark>
+ <mark>Flights：往返低价机票比价，自动蹲守目标航线降价。 </mark><mark>🔗</mark><mark> </mark>[<mark>https://x.ai/bot/xqinGTgeghdOyeYmzqO2m</mark>](https://t.co/GdNmMNjlnH)
