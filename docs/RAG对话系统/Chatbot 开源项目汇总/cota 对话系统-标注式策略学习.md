# cota 对话系统-标注式策略学习

### CotaAI/cota
**Chain of Thought Agent Platform for Industrial-Grade Dialogue Systems**

> [**项目地址**](https://github.com/CotaAI/cota?tab=readme-ov-file#%E7%AE%80%E4%BD%93%E4%B8%AD%E6%96%87) | [**Documentation**](https://cotaai.github.io/cota/) | [**知乎专栏**](https://www.zhihu.com/column/c_1804161563009093633)
>

****

通用大模型在特定业务场景中面临**诸多痛点**：

1. **领域知识融合难** 通用LLM缺乏垂直领域专业能力，如何低成本注入领域知识？
2. **业务逻辑执行不可靠** 复杂业务流程无法准确执行，AI决策缺乏可追溯性
3. **开发成本高** 传统Agent框架概念复杂（状态机、图编排），需要深度理解AI系统

****

**<mark>1️⃣</mark><mark> COTA可以做什么</mark>**

COTA采用**标注式策略学习**，将领域知识以思维链的形式注入：

```plain
1. 用户编写对话示例 → 标注思维过程 (thought)
2. COTA学习思维模式 → 构建决策策略 (DPL)
3. 新对话触发 → 检索相似思维 → 执行可靠决策
```

**无需学习Agent复杂概念，只需编辑对话！**COTA自动学习业务策略，构建可靠的领域AI助理。

**<mark>2️⃣</mark><mark> </mark>**[**<mark>cota</mark>**](https://github.com/CotaAI/cota)**<mark> 的核心优势：</mark>**

| **特性** | **传统Agent框架** | **COTA** |
| --- | --- | --- |
| **学习成本** | 需要理解状态机、图编排 | ✅ 只需要写对话示例即可定义业务策略 |
| **开发周期** | 需要设计复杂系统 | ✅ 标注思维链即可 |
| **DPL** | 需要微调模型 | ✅ 编写对话示例中的`<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">thought</font>`字段 |
| **可追溯性** | 黑盒决策 | ✅ 思维链可追踪 |
| **可靠性** | 需要大量测试 | ✅ 基于DST框架，稳定可靠 |


**<mark>📚</mark><mark> 相关文档</mark>**

+ [**📖 完整文档**](https://cotaai.github.io/cota/) - 详细使用指南和API文档
+ [**📝 知乎专栏**](https://www.zhihu.com/column/c_1804161563009093633) - 智能体框架深度解析和实践案例
+ [**🚀 5分钟快速入门**](https://cotaai.github.io/cota/tutorial/quick_start.html) - 从零开始构建你的第一个AI助手
+ [**⚙️ 配置详解**](https://cotaai.github.io/cota/configuration/overview.html) - 了解agent.yml、endpoints.yml配置
+ [**🚀 生产部署**](https://cotaai.github.io/cota/deployment/) - 部署到生产环境的最佳实践



[**<mark>🎓</mark><mark> DST状态维护</mark>**](https://cotaai.github.io/cota/concepts/dst.html)<mark> - 负责跟踪和更新对话状态</mark>

DST在多轮对话中扮演着“记忆“的角色，传统的DST设计主要通过Slots显示维护状态，依赖于预定义的槽位结构和更新逻辑；**Cota的DST设计哲学：从”显式状态维护器”转变为”LLM上下文组装器”**

[1. 状态维护](https://cotaai.github.io/cota/concepts/dst.html#1-%E7%8A%B6%E6%80%81%E7%BB%B4%E6%8A%A4)

+ **Action序列**: 维护完整的Action执行顺序和结构（核心）
+ 对话历史: 记录用户和智能体的完整交互历史
+ 槽位状态: 跟踪Form动作中的槽位填充状态
+ 会话持久化: 支持跨会话的状态保存和恢复

[2. 状态提供](https://cotaai.github.io/cota/concepts/dst.html#2-%E7%8A%B6%E6%80%81%E6%8F%90%E4%BE%9B)

DST为Action的prompt提供丰富的状态变量，通过`{{}}`模板语法使用：

+ 覆盖「任务描述、对话历史、当前状态、动作相关状态、Form相关状态」等多个维度
+ 除了固定的状态变量，Cota还支持动态内容生成`<font style="color:rgb(25, 27, 31);">{{knowledge}}</font>`（知识相关状态）

**DST状态变量在对话过程中动态更新：**

1. 会话开始: 初始化基本状态，加载历史（如果有）
2. 用户输入: 更新`latest_user_query`、`history_messages`等
3. Action执行: 更新`current_action_name`、action历史等
4. Form处理: 更新Form相关的所有状态变量
5. 会话结束: 序列化状态到存储系统



[**<mark>🎓</mark><mark> DPL策略学习</mark>**](https://cotaai.github.io/cota/concepts/dpl.html)<mark> - 学习如何通过标注思维链构建可靠策略</mark>

DPL 在 COTA框架中**提供两个主要功能：**

[1. 思维链生成](https://cotaai.github.io/cota/concepts/dpl.html#1-%E6%80%9D%E7%BB%B4%E9%93%BE%E7%94%9F%E6%88%90-thought-generation)：为即将执行的动作生成思考过程，提升对话的连贯性和解释性

[2. 动作预测](https://cotaai.github.io/cota/concepts/dpl.html#2-%E5%8A%A8%E4%BD%9C%E9%A2%84%E6%B5%8B-action-prediction)：基于对话历史预测下一步应该执行的动作，实现自主决策

**COTA支持三种不同类型的DPL策略：**

[1. TriggerDPL - 触发式策略](https://cotaai.github.io/cota/concepts/dpl.html#1-triggerdpl---%E8%A7%A6%E5%8F%91%E5%BC%8F%E7%AD%96%E7%95%A5)：适用于有明确动作流程的场景（TOD / 表单填写 / SOP流程）

[2. MatchDPL - 匹配式策略](https://cotaai.github.io/cota/concepts/dpl.html#2-matchdpl---%E5%8C%B9%E9%85%8D%E5%BC%8F%E7%AD%96%E7%95%A5)：适用于复杂决策场景（需要详细推理过程的对话）

[3. LLMDPL - 基于LLM推理策略](https://cotaai.github.io/cota/concepts/dpl.html#3-llmdpl---%E5%9F%BA%E4%BA%8Ellm%E6%8E%A8%E7%90%86%E7%AD%96%E7%95%A5)：基于 LLM 进行动态推理，适用于开放场景（开放域/创造性对话）

**DPL通过分析用户话语（UserUtter）之间的动作序列来进行决策：**

```plain
UserUtter -> BotUtter -> FormAction -> UserUtter -> [预测下一个动作]
    ↑                                      ↑
   起点                                   当前位置
```



**设计对比**

| **维度** | **传统DST (Rasa)** | **Cota DST** |
| --- | --- | --- |
| 状态存储 | 显式存储slots字典 | Action序列记录（隐式） |
| 状态获取 | 固定的slot字段 | 动态observe方法 |
| Slot维护 | 规则+ML模型 | LLM动态生成 |
| 扩展性 | 修改代码添加slot | 添加observe方法 |
| 上下文 | 有限预定义变量 | 动态丰富的上下文 |
| 策略决策 | 规则 / RL | Prompt决策 / Function calling |
| 数据依赖 | 标注数据 | Few-shot / In-context Learning |



