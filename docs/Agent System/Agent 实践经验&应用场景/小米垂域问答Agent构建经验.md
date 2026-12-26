# 小米垂域问答Agent构建经验

> [小米商品助手、汽车问答垂直领域问答 Agent 建设](https://mp.weixin.qq.com/s/pLnB5Kkh920-TjIyZdVi4w?from=timeline&scene=2&subscene=1&sessionid=1756132078&clicktime=1756132130&enterid=1756132130)
>

具体场景：

+ 商品助手：产品参数查询、售后客服咨询
+ 汽车助手：设置项查询、车辆状态、汽车手册查询

技术方案：

+ <mark>AgentParser </mark><mark>模块：利用大模型进行语义理解，输出 </mark><mark>function code</mark><mark>，实现简单的意图筛选。该模块使用相对轻量级的大模型（量级在 </mark><mark>1B </mark><mark>到 </mark><mark>4B </mark><mark>之间）。</mark>
+ <mark>AgentSkill </mark><mark>模块：基于 </mark><mark>function code </mark><mark>进行执行操作，包括 </mark><mark>RAG </mark><mark>检索、</mark><mark>API </mark><mark>接口调用、本机信号状态查询等。将执行结果信息收集、组装加工成 </mark><mark>prompt</mark><mark>，供大模型调用。</mark>
+ <mark>大模型生成及后处理模块：调用大模型生成结果，并进行后处理，如 Markdown 链接处理、图文混排等。</mark>

![](../img/86ef4e521c8be464.png)



## 意图识别 AgentParser
+ Agent意图预识别：对于小爱线上高频的简单查询需求，通过判断是否需要大模型理解，若不需要则直接生成 function code；
+ 端上的上下文信息非常关键。以汽车载端为例，用户查询设置项操作时，设置项依赖于端上的实时状态，而静态知识库无法跟上端上的实时变化。因此，需要将端上的实时动态信息（如开关状态、玻璃水状态等）通过context 提供给大模型，以帮助其更好地理解用户意图并输出正确的 function code。

![](../img/1615ac5ef8c23973.png)



## 工具选择 AgentSkill
+ <mark>API </mark><mark>接口请求：当用户查询温度、实时价格等信息时，自动调用商品商城的 </mark><mark>API </mark><mark>来获取相应信息。</mark>
+ <mark>端上信号查询：通过 </mark><mark>event </mark><mark>请求链路实时获取端上的上报信息。</mark>
+ <mark>知识检索：涉及检索精排、重排和后处理策略。</mark>
+ <mark>商品检索：在电商购物领域，还包括商品推荐场景，使用 RAG 检索技术和排序来满足用户的推荐需求，最后将多路信号整合，构建大模型调用所需的 prompt。</mark>

![](../img/2b903640197c37ea.png)



垂域 RAG 系统（<mark>与业界上大致相似）</mark>

1. <mark>通过大模型改写、HyDE 改写等模块优化查询语义</mark>
2. <mark>通过向量检索、实体检索及 Web 搜索实现多路召回</mark>
3. <mark>之后进入精排环节，早期采用 bge reranker 模型, 现升级为大模型进行排序</mark>
4. <mark>根据一些策略和技术进行结果重排，完成对多路召回结果的综合排序</mark>
5. <mark>最终生成大模型所需的 Prompt</mark>

![](../img/5cf1f731ffa4ab13.png)



切片策略

当前主流切片方式包括：固定长度切分、标点符号切分、层级索引切分、语义切分；尽管平台提供通用切片能力，但在实际应用中，各领域场景仍需定制化策略，对提升垂域检索效果具有显著作用。



知识库向量化挑战

+ 难点：数据源规模庞大且结构复杂，包含：商品百科数据、客服 QA、运营 QA 等数据。如何用最快速高效的手段把这些数据接进来，同时保证线上业务的效果。

![](../img/b4c9f65c0819bfdb.png)

+ 商品知识向量化（json 结构化数据）：最简且有效的方式是对结构化数据进行字段拼接：即 goods + attr + value 的形式，对各种键值对进行组合，生成多组文本并向量化，能有效辅助召回。

![](../img/8e6f08796b8f474d.png)

+ 静态知识文档解析、索引建设、**多维度组合编码**

![](../img/7f177e5c4f5159ac.png)

+ 动态信号处理：比如汽车动态信号、环境状态。。。。



Query 改写

+ <mark>针对语义不完整（指代问题、信息缺失）和语义不匹配（因果推理问题、用户表述 </mark><mark>gap</mark><mark>、纠错问题）的情况，基于 </mark><mark>LLM </mark><mark>做 </mark><mark>SFT </mark><mark>任务实现 </mark><mark>query </mark><mark>改写，包括多轮 </mark><mark>rewrite </mark><mark>语义补全和 </mark><mark>HyDE </mark><mark>生成潜在 </mark><mark>query</mark><mark>，以增强检索效果。</mark>

  
精排策略

+ <mark>早期方案：初期采用 </mark><mark>bge-reranker </mark><mark>模型，针对小米业务场景进行微调与架构改造：</mark><mark>bge-reranker </mark><mark>通过构建“正样本</mark><mark>-</mark><mark>负样本”对优化相关性排序，能有效区分 </mark><mark>Top-K </mark><mark>结果中头部样本的匹配度，但对尾部冗余样本的过滤能力不足。为解决实时性要求下的知识精简问题，叠加 </mark><mark>MLP </mark><mark>二分类任务，通过判断候选文档是否与 </mark><mark>Query </mark><mark>强相关，进一步过滤尾部样本。</mark>
+ <mark>升级方案：在经典 </mark><mark>RAG </mark><mark>流程（粗召回→精排）后增加大模型重排模块，但因模块层级过多，导致链路延迟增加，最终放弃。</mark>
+ <mark>最终方案：直接以大模型替代排序模块，将粗召回样本量从数千级降至 100 级以内（如 Top-60），通过 Point-wise 排序策略对单个候选文档与 Query 的拼接文本进行独立打分。而使用 pair-wise 会导致 Prompt 过长而导致性能问题因此放弃使用。 最终在复杂测试集上，大模型召回率与 bge-reranker 基本持平，但准确率显著提升，注入文档数从平均5篇降至3篇。</mark>



## <mark>大模型生成及后处理模块</mark>
<mark>小米 对大模型能力做了抽象能力，总结出 7 项基础能力：</mark>

+ <mark>知识总结摘要：对输入知识进行精简提炼，生成符合用户需求的摘要内容； </mark>
+ <mark>特定信息提取：从含噪声或冗余的 </mark><mark>RAG </mark><mark>知识中甄别有效信息，过滤无效数据；</mark>
+ <mark>复杂推理能力：处理带条件的用户需求（如“推荐 </mark><mark>5000 </mark><mark>元左右带呼吸灯的手机”），结合多文档参数进行价格区间筛选、特征匹配等逻辑推理</mark>
+ <mark>多轮交互能力：支持上下文连贯的多轮对话，理解用户后续提问的指代关系；</mark>
+ <mark>指代消歧能力</mark>
+ <mark>兜底回复能力</mark>
+ <mark>其他能力等等</mark>

<mark></mark>

<mark>通过这一层能力定义，再结合线上业务总结划分出 16 种细分能力，完成能力维度归类后，进入 SFT 数据构建阶段。我们采用轻量化迭代策略：针对每个细分能力场景，先构建少量标注数据，逐能力验证效果后再逐步扩展，避免一次性全量建设带来的成本压力。数据构建完成后需进行加权整合，这一环节需结合业务经验设定各类数据比例。整合后通过全量微调提升模型拟合度，实践表明全量微调可使准确率提升 2-3 个百分点。若需进一步优化回复风格，可叠加 DPO 模块，但 SFT 本身已能满足大部分线上需求，DPO 通常仅带来 1-2 个点的效果增益。模型选型上，考虑到线上推理耗时限制，我们采用 7B 轻量级模型，通过知识蒸馏+精标 SFT 数据混合训练，使轻量级模型效果接近千亿级大模型。还有对比全参微调与 LoRa 微调，全参微调的效果优于 LoRa 微调，尽量建议采用全参微调。</mark>

<mark></mark>

<mark>针对回复对齐任务的经验总结有以下几点：</mark>

+ <mark>样本质量比数量更重要：</mark><mark>SFT </mark><mark>数据中的噪声会严重影响模型训练，个别能力的训练数据即使只有 </mark><mark>20 </mark><mark>条左右，只要数据质量高也能取得较好效果。</mark>
+ <mark>无需一次性构造大量数据：可以先用 </mark><mark>100 </mark><mark>条左右的数据进行微调，评估收益后再决定是否扩充数据集。</mark>
+ <mark>prompt </mark><mark>多样性与 </mark><mark>response </mark><mark>收敛：在不影响回复质量的前提下，减少</mark><mark> response </mark><mark>的多样性有利于 </mark><mark>SFT </mark><mark>模型收敛。在垂直领域助手场景下，回复风格相对统一，不需要发散性回答。</mark>
+ <mark>课程学习有助于解决复杂推理任务：将复杂任务拆解成多个简单子任务进行学习，然后组合子任务完成更复杂的任务。</mark>

<mark>在垂直领域问答场景中，品牌舆情管理是不可忽视的环节，核心挑战集中在两点：在信息回复方面，要求信息准确不杜撰，以官方发布为准，不编造事实；价值观对齐，回复内容相对客观，对小米正向。 解决方案包括自研 AI 联网搜索，控制信源质量，以及通过后训练对齐优化（SFT + DPO）。</mark>



## <mark>小结</mark>
<mark>核心内容可归纳为以下四方面：</mark>

+ <mark>知识库构建：多源数据 </mark><mark>Chunk </mark><mark>切分技术构建，并借助大模型辅助构建向量化知识库。</mark>
+ <mark>领域检索模型优化：早期通过 </mark><mark>bge-reranker </mark><mark>模型微调提升检索相关性，后期升级为大模型排序。</mark>
+ <mark>引入多轮改写模块，解决多轮检索问题。</mark>
+ <mark>回复对齐与品牌舆情管理：通过 SFT+DPO 组合优化解决业务场景存在的问题。</mark>

<mark></mark>
