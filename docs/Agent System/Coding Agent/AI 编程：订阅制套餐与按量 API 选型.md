# AI 编程：订阅制套餐与按量 API 选型

## 一、Coding Plan / Token Plan（订阅制）全面对比
### 1. 核心机制与 2026 年底新变化
+ **计费形态分化**：目前存在三种形态——**按次计费**（如火山方舟 Coding Plan、阿里云旧版 Coding Plan，注意单次复杂任务可能触发 5–30 次底层调用）、**按积分/Credits 折算 Token**（2026 年新主流，如阿里云 Token Plan、腾讯云 Token Plan、智谱、MiniMax，同一额度通常可同时跑 IDE/CLI 与 Claw 类 Agent）、**会员共享额度池**（如 Kimi，Kimi Code 与办公/研究共享月度池）。
+ **限额窗口**：多数套餐仍采用「**5 小时滚动限额** + **周/月额度上限**」双层或三层约束，但重置机制各异（如每 5 小时滚动释放、每周一 0 点重置或按订阅日重置，并非统一每天 0 点重置）。
+ **工具兼容与模型边界**：普遍兼容 Claude Code、Codex、Cursor（现亦称 Grok Build）、Cline、OpenCode、OpenClaw 等主流工具。**特别注意：所有国产套餐均不提供 Anthropic 的 Claude 模型**，标注「支持 Claude Code」仅代表可在该客户端内接入国产模型。



### 2. 六大主流套餐横向对比（2026 年 12 月刊例价）
| **平台与产品名** | **计费模式** | **常规月付档位** | **核心覆盖模型** |
| --- | --- | --- | --- |
| [**阿里云百炼 Token Plan**](https://help.aliyun.com/zh/model-studio/token-plan-personal-overview)<br/> | 积分（Credits） | Lite 39 元 / Essential 79 元<br/>Standard 139 元 / Pro 312 元 | Qwen4-Max、Qwen3.8 系列、DeepSeek-V4.1-Flash / V4-Pro、GLM-5.4 / 5.3 等 20+ 模型 |
| [**字节火山方舟 Coding Plan**](https://www.volcengine.com/article/37937) | 请求次数<br/>_(5h / 周 / 月)_ | Lite 40 元<br/>Pro 200 元 | 豆包、DeepSeek、GLM、Kimi、MiniMax 等 + Auto 智能路由 |
| **腾讯云 Token Plan**<br/>（已迁至 TokenHub） | 积分 | 通用线：39 / 99 / 299 / 599 元<br/>Hy 线：28 / 78 / 238 / 468 元 | 通用线含 DeepSeek-V4.1-Flash-1017、GLM-5.4、Kimi K3.1 Pro、MiniMax-M3.1-Flash 等 |
| [**智谱 GLM Coding Plan**](https://docs.bigmodel.cn/cn/coding-plan/overview) | 周度积分 | Lite 118 元<br/>Pro 538 元 / Max 1,078 元<br/>_(包季 8 折 / 包年 7 折)_ | 仅 GLM 系：**GLM-5.4**（1M 上下文）、GLM-5.3、GLM-5.3-Flash |
| **MiniMax Token Plan** | Token 额度 | Plus 49 元<br/>Max 119 元 / Ultra 469 元 | 仅 MiniMax 系：M3（1M 上下文）、M2.7、图像与语音 |
| [**Kimi 会员（含 Kimi Code）**](https://www.kimi.com/help/membership/membership-pricing) | 会员共享额度池 | Go 49 元 _(不含 Code)_<br/>Plus 99 元 / Pro 199 元<br/>Max 699 元 / Ultra 1,399 元 | 仅 Kimi 系：**Kimi K3.1 Pro**、**Kimi K2.7 Code** |


**极简/零成本补充**：如果仅需轻量体验或超低门槛，2026 年底还可关注**商汤 SenseNova Token Plan**（公测档 0 元/月，含轻量模型与 20 个 Key）、**华为云码道体验版**（0 元/月 500 积分）及**联通云元景 Token Plan**（15 元/月起）。（资料交叉参考：[Datawhale AI Wiki 2026-12 核查](https://github.com/datawhalechina/ai-wiki/blob/main/docs/chapter02/02-coding-plan.md)）

---

## 二、Token API（按量付费与统一网关）
按 Token 消耗量实时结算，适合低频测试、自动化脚本、CI/CD 批处理及重度并发场景，可避免订阅制「5 小时窗口锁死」的问题。

### 1. [OpenRouter](https://openrouter.ai/docs/faq)
+ **定位与特点**：全球最大的去中心化 AI 模型路由平台，聚合 400+ 主流与开源模型，按上游厂商原价透传不加价（仅收充值手续费，标准账户约 5.5%）。各大厂商在正式官宣前，仍习惯以匿名别名方式在 OpenRouter 上灰度测试。
+ **免费模型规则**：新用户有少量测试额度；平台提供多个免费模型（`openrouter/free`），但未充值账户每天限 50 次请求，充值至少 $10 Credits 后可提升至 1,000 次/天，且延迟和稳定性不适合生产环境。
+ **支付与网络**：支持全球信用卡、**支付宝（Alipay）** 与 **USDC 加密货币**（注意：**官方目前并未原生支持微信支付**；若需同时支持支付宝与微信直充，可考虑支持双币种的同类网关）。建议在海外网络环境下使用。

### 2. [TeamoRouter](https://teamorouter.com) 🍄
+ **定位与特点**：面向国内开发者与企业团队的 Agentic LLM 统一网关，主打**官方直连合规渠道 + 最高 1 折（up to 90% off）** 的 API 折扣，支持按低价渠道（Low-price）与高优渠道（Premium）灵活路由。
+ **核心能力**：
    1. **一个 Key 接全主流模型**：原生兼容 OpenAI API（`https://api.teamorouter.com/v1`）、Anthropic Messages API 与 Gemini API。目前已上线 **GPT-6.2 Astra / Sol（84% off）**、**Claude Fable 5.2（66% off）/ Opus 5.5（70% off）/ Sonnet 5.5（71% off）**、**Gemini 4 Neon（86% off）/ Hydrogen（82% off）/ 3.8 Flash（90% off）**、**Grok 4.6（85% off）**、**DeepSeek V4.1 Flash（15% off）**、**MiniMax M4（50% off）** 等，并支持 Midjourney 绘图任务。
    2. **成本与稳定性优化**：支持 Prompt Caching（缓存命中计费可大幅压低 Agent 多轮对话成本）与自动故障转移（Auto Fallbacks），统一账单结算，避免多平台注册与并发限流焦虑。
    3. **三步快速接入**：[获取 API Key](https://teamorouter.cn/dashboard?tab=api-keys) → 配置 Base URL（或查阅接入文档）→ 下载官方桌面工具 **Teamo 客户端**，一键将其注入 Claude Code、Codex、CC Switch、Antigravity 等 10+ 编程客户端，免去手动配置环境变量。[TeamoRouter API 接入文档](https://teamorouter.cn/zh/docs/api-integration)

---

## 三、实战使用建议与模型选型策略
### 1. 账目隔离原则：人机交互走订阅，自动化走 API Key
+ **终端/IDE 手动交互**：优先使用订阅账号（如 ChatGPT Plus/Pro、或国内 Token Plan）登录，享受固定月费与交互式上下文优势，防止失控账单。
+ **CI/CD、定时脚本、夜间批处理**：严格切换为按量付费 API Key（OpenRouter / TeamoRouter / 官方直连）。两套账目物理隔离，既不挤占白天写代码的 5 小时交互额度，也方便按项目核算成本（且国内多数订阅套餐协议禁止将订阅 Key 用于自动化 API 跑批）。

### 2. 工具与模型搭配更新（截至 2026 年 12 月）
+ **关于 ChatGPT Plus 与 Codex Desktop 额度焦虑**：
    - 此前初代 **GPT-6 Astra** 虽然智力登顶，但在 Plus 订阅下确实极易烧穿额度；不过 OpenAI 已于 2026 年 9–11 月陆续推出 **GPT-6.1 Sol** 与 [**GPT-6.2 Astra / Sol**](https://openai.com/ja-JP/index/introducing-gpt-6-2-astra-sol/)。新一代 **GPT-6.2 系列**不仅 API 单价下调约 20%，且在复杂 Agent 任务中输出 token 消耗减少了 34%–62%，耐烧度显著提升。
    - 若仍希望彻底摆脱单一订阅束缚，[**Pi（Pi Agent）**](https://composio.dev/content/pi-agent-vs-codex) 是极佳的替代方案——作为极简开源编码 Agent，它支持 20+ 模型供应商并允许在会话中途随时热切换模型，可无缝挂载 TeamoRouter 或国产 Token Plan 的 Key。
+ **<mark>分场景模型推荐</mark>**<mark>：</mark>
    - **高难推理与长程复杂重构**：升级使用 **GPT-6.2 Astra**（替代此前过渡用的 GPT-5.6 Sol，处理跨文件架构调整与复杂 Debug 更稳、token 利用率更高）。
    - **日常高频主力开发**：**<u>GPT-6.2 Sol</u>**（日常效率最优解）或 **<u>Grok 4.6</u>**（500K 上下文，速度快、量大管饱，TeamoRouter 折后输入/输出低至 $0.3 /$0.9 每百万 tokens）。
    - **系统自动化、后端脚本与办公批处理**：全面切换至 **DeepSeek V4.1-Flash**（1M 上下文，227 tokens/s 极速输出，官方及云平台折后极具性价比，阿里云夜间可享 5 折）与 **GLM-5.3-Flash / GLM-5.4**（在智谱 Coding Plan 及各大聚合网关中均有极高性价比）。


