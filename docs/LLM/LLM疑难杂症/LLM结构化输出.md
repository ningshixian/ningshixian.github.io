# LLM结构化输出

## 概述
结构化输出指的是LLMs生成符合特定、预定义格式的响应的能力，而非仅仅是自由格式的文本。这种格式可以是JSON、XML、表格数据、填充模板或特定答案格式（如多选题、是非题）。结构化输出的核心优势在于其可机器读取性，这使得LLM的输出能够无缝集成到其他软件系统和数据库中。   

![](../img/911f87c4c9252313.png)

从 LLMs 生成结构化输出有多种技术。本文将深入探讨 6 大技术路线：

+ 模式引导生成（Prompt-Guided Generation）： 最基础的方法，通过精心设计的提示词进行软性引导。
+ 验证与修复： 在生成后进行“事后”保障，确保输出合规。
+ 约束解码（Constrained Decoding）： 从根本上限制模型生成过程，进行“事前”的硬性约束。
+ 监督式微调（Supervised Fine-Tuning, SFT）： 通过数据集训练，使模型内化结构化输出的规则。
+ 强化学习优化（Reinforcement Learning Optimization）： 采用奖励机制，突破SFT的性能瓶颈。
+ 接口化能力（API Capabilities）： 将复杂技术抽象为简单易用的API功能。

## 基于提示的模式引导生成
模式引导生成是实现结构化输出最直接、最广泛应用的方法。其核心原理是<mark>利用精心设计的提示词（Prompt），向模型提供明确的指令、具体的格式要求以及 few-shot 示例，来引导模型生成符合预期结构的内容</mark> 。大语言模型本质上是基于概率的逐令牌（token-by-token）预测器。Prompt的作用是为模型提供一种“情境”，从而在海量可能的令牌序列中，将生成符合特定模式的序列的概率大大提高。这是一种通过“软约束”来影响模型行为的有效手段。   

**局限性：**根据研究，单纯依赖Prompt工程的可靠性可能仅能达到约85.1% 。

+ 这种非确定性源于模型的本质。大语言模型基于概率预测下一个令牌，Prompt只是一个强烈的“建议”，而非一个硬性的“规则”。在生成长序列时，任何一个令牌预测的微小偏差都可能像多米诺骨牌一样导致整个输出结构失效。这种内在的概率不确定性是其根本局限。

### [Instructor](https://github.com/567-labs/instructor) 库
Instructor 的魅力在于它的简洁性。您只需定义一个 Pydantic 类，并绑定一个 LLM 提供商API。

+ 使用 Pydantic 定义响应模型并自动校验输出。
+ 内置重试、校验错误处理与嵌套对象解析，兼容多种 LLM 提供商的 API。

使用场景：从自然语言中稳定提取结构化信息（用户信息、产品数据、表单等）

```python
# pip install instructor
import instructor
from pydantic import BaseModel
from openai import OpenAI


class Person(BaseModel):
    name: str
    age: int
    occupation: str


client = instructor.from_provider("openai/gpt-4o", api_key="sk-...")
person = client.chat.completions.create(
    model="gpt-4o-mini",
    response_model=Person,
    messages=[
        {
          "role": "user",
          "content": "Extract: John is a 30-year-old software engineer"
        }
    ],
)
print(person)  # Person(name='John', age=30, occupation='software engineer')
```

## 验证与修复
鉴于模式引导生成的非确定性，验证与修复框架在模型生成响应之后，守卫对象会根据预先定义的结构规范对输出进行自动验证。如果发现输出格式无效、字段缺失、或内容不符合要求，它将自动执行纠正措施。这种“事后”保障机制与“事前”的约束解码技术形成了互补，共同构筑了LLM结构化输出的稳固防线。   

## 约束解码 🔥
与提示不同，约束解码不需要重试即可一次生成有效的、符合结构的输出。

与“事后”验证不同，约束解码在模型的生成过程中进行“事前”干预。

### 核心机制：在生成时强制约束
其核心技术原理是在大语言模型生成每个令牌（Token）时，<mark>通过一个外部的、预定义的规则集或语法（如有限状态机，FSM）来动态地约束模型的输出空间</mark>。   

> 关键在于softmax扩展阶段。通过将所有不在有效token集合中的token的logits归零，我们将只计算有效token的概率，从而强制模型生成遵循该模式的token序列。
>



例如，在生成JSON对象时，约束解码可以确保所有括号、引号和逗号都出现在正确的位置，从而保证最终输出是一个有效的、可解析的JSON字符串。

![](../img/74da47931400f90e.png)

**Constrained Decoding 的一般步骤如下：**

1. 定义约束规则：可以是正则表达式、上下文无关文法（CFG）等形式化的语法规则，或者是一些自定义的逻辑规则（前缀树（Trie）、FSM）
2. LLM 生成候选 Token：基于当前上下文（即已经生成的 Token 序列），LLM 会生成一个候选 Token 列表，并为每个 Token 赋予一个概率值。
3. 约束检查（Mask Gen）：根据预定义的约束规则，检查候选 Token 列表中的每个 Token，确保它们符合设定的规则。
4. 过滤（Apply Mask）：将不符合规则的 Token 的概率值设置为 0（或极小值），从而排除这些 Token。
5. 采样：根据过滤后的概率分布，从剩余的候选 Token 中随机采样一个 Token，作为下一个生成的 Token。
6. 重复步骤 2-5，直到生成完整的文本序列。



**可以执行哪些约束条件？**

1）词汇约束：限制输出必须包含/排除特定词或短语。

示例：生成必须包含“可持续发展”的句子。

2）格式约束：强制符合模板（如JSON、表格、诗歌等）。

示例：生成符合“问题-答案”对结构的内容。

3）逻辑约束：确保数值、时间等符合逻辑关系。

示例：生成的日期必须晚于前文提到的日期。

4）长度约束：控制生成文本的token数量或句子长度。



### Outlines 库：基于有限状态机解码
[Outlines](https://github.com/dottxt-ai/outlines) 通过将 JSON Schema 转换成正则表达式，然后基于该正则表达式构建有限状态机（FSM, Finite State Machine），引导 LLM 的生成。在 FSM 的每个状态下，我们可以计算允许的转换，并确定可接受的下一个 Token。这样，我们可以在解码过程中跟踪当前状态，并通过对输出应用 logit 偏置来过滤掉无效的 Token。具体可以参见论文：《Efficient Guided Generation for Large Language Models》。

![](../img/4897db4bad9c5a46.png)

基于 FSM 的方法利用广义正则表达式来定义低层次的规则，这些规则可以应用于多种语法，如 JSON 架构、IP 地址和电子邮件等。

**局限性：**

+ 由于有限状态机是在 Token 级别构建的，它在每一步只能通过一个 Token 来转换状态。因此，它一次只能解码一个 Token，这导致解码过程较为缓慢。

****

**使用示例：**

可以使用 Pydantic 类定义模式，该库负责处理 RegEx 转换，或者直接使用 RegEx 模式。

```python
from pydantic import BaseModel
from typing import Literal
import outlines
from transformers import AutoTokenizer, AutoModelForCausalLM

class Customer(BaseModel):
    name: str
    urgency: Literal["high", "medium", "low"]
    issue: str


MODEL_NAME = "microsoft/Phi-3-mini-4k-instruct"
model = outlines.from_transformers(
    AutoModelForCausalLM.from_pretrained(MODEL_NAME, device_map="auto"),
    AutoTokenizer.from_pretrained(MODEL_NAME)
)

customer = model(
    "Alice needs help with login issues ASAP",
    Customer
)
# ✓ Always returns valid Customer object
# ✓ No parsing, no errors, no retries
```

[上面来自文档](https://dottxt-ai.github.io/outlines/latest/)的代码片段  展示了使用 Outlines 的简便性。有关该库的更多信息，您可以查看 [文档](https://dottxt-ai.github.io/outlines/latest/) 和 [dottxt 博客](https://blog.dottxt.ai/)。



## SFT结构化输出
监督式微调（SFT）是一种通过在特定任务或领域的高质量有标签数据集上进一步训练预训练模型，来调整其内部权重，使其永久性地学会生成特定模式输出的技术。这是一种深入的“行为编程”，它通过向模型提供大量正确的输入-输出配对示例，使其将结构化输出的规则内化到模型的参数中。   

SFT在文本分类、命名实体识别、问答和摘要等需要特定格式化输出的任务中表现出色。   

优点：不再依赖于对提示词的反复调优，能够更稳定、更可靠地直接生成符合预期的结构化输出

瓶颈：“SFT高原”现象。即使在增加了大规模的有标签数据集之后，模型的性能提升也微乎其微。SFT在这些任务中显得力不从心，这表明它在某些复杂场景下存在固有的性能瓶颈。   



## Schema强化学习（SRL）
面对SFT在复杂任务中遇到的性能瓶颈（即“SFT高原”），强化学习（RL）提供了一种有效的解决方案。与SFT单纯依赖静态有标签数据不同，RL通过奖励机制（Reward Mechanism）对模型生成结构化输出的正确性进行细粒度、动态的反馈。RL允许模型通过试错来学习，即使某个输出不完美，只要它比之前的尝试更接近目标，就能获得正向奖励。这种机制能够有效地优化模型在复杂结构生成任务中的表现，从而突破SFT所无法企及的性能天花板 。   

### SRL框架详解
SRL框架通常包含以下三个核心阶段：   

+ 采样（Sampling）： 模型根据其当前策略（policy）为给定的架构生成多个候选响应。在这一阶段，可以应用<u>“结构化思维”</u>等概念，引导模型在生成前对输出的结构进行内部推理，从而提高生成质量。   
+ 奖励（Rewarding）： 每个生成的响应都会由架构验证器和奖励模型进行质量评估。奖励模型会根据一个“正确性比例”（correctness ratio）来分配奖励，该比例衡量了输出中符合架构要求的令牌数量。   
+ 更新（Updating）： 利用奖励阶段的反馈，对策略模型和奖励模型进行更新。研究通常采用近端策略优化（Proximal Policy Optimization, PPO）等算法来确保训练的稳定性和可靠性，避免剧烈的策略更新。

![](../img/7b0120a24b7df27c.png)

### 结构化思维（ToS）
在Schema强化学习框架中，一个独特的概念是“结构化思维”（Thoughts of Structure, ToS）。这一概念受到“思维链”（Chain-of-Thought, CoT）推理的启发，旨在鼓励模型在生成特定JSON字符串之前，对其输出结构进行更深层次的内部推理。<mark>ToS通过引导模型生成评论来概述其对JSON输出的推理过程，从而帮助其更好地理解和导航复杂的架构 。   </mark>

ToS的提出代表了一种将自然语言推理与编程逻辑相结合的前沿探索。它意味着我们不仅在教模型“如何做”（生成正确格式），更在教它“如何思考结构”（推理结构生成的逻辑）。这种方法从根本上解决了SFT在复杂推理任务中的泛化难题，并体现了结构化输出技术在处理复杂逻辑和数据表示方面的最高水平。研究表明，通过SRL方法训练的模型，其在复杂JSON字符串有效性方面的表现比传统SFT方法提高了高达16%。   



## 接口化能力：从JSON Mode到CFG生成
近年来，主流大语言模型提供商（如OpenAI、Grok等）已将结构化输出作为其核心API能力进行内化：

+ 早期Prompt引导： 开发者需要在Prompt中手动编写复杂的指令来引导模型生成JSON格式。
+ JSON模式（JSON Mode）： 2023年，OpenAI等平台推出了JSON Mode，通过一个简单的参数设置，强制模型只输出JSON格式。然而，这种模式无法保证输出遵循特定的架构（schema）。
+ 完整结构化输出（Structured Outputs）： 随着GPT-4o和Grok等新一代模型的发布，接口化能力得到了极大提升。开发者现在可以直接通过API调用，将Pydantic模型或JSON Schema作为参数传入，由模型保证返回的响应完全符合预定义的架构。这项能力将底层的**约束解码**等复杂技术抽象化，为开发者提供了端到端的类型安全（Type-safe）和一致性保障。



函数调用是与结构化输出紧密相关的一种高级接口能力。其核心机制是：模型在接收用户请求后，不再生成自由文本响应，而是根据用户的意图，生成一个包含函数名和参数的结构化JSON对象。例如，当用户说“帮我查一下旧金山的天气”，模型会生成一个JSON对象，其中包含"function_name": "get_weather"和"location": "San Francisco"。这个JSON对象可以被直接传递给外部工具或API来执行任务。



## 参考
+ [万字长文｜大语言模型结构化输出（Structured Output）的技术原理和实现 | BestBlogs.dev](https://www.bestblogs.dev/article/d9562323)


