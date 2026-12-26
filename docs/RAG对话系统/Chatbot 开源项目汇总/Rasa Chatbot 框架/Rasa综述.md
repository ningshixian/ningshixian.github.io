# Rasa综述

[【Rasa】自定义对话机器人教程_哔哩哔哩_bilibili](https://www.bilibili.com/video/BV1tk4y1v73u/?spm_id_from=333.337.search-card.all.click&vd_source=6bc100acb5625cb3d2875a55797d34bc)

[多轮对话 - Core篇](https://www.jianshu.com/p/bd1bb573511c)

[对话机器人 Rasa 中文系列教程 - AI - 大象笔记](https://www.sunzhongwei.com/rasa-chinese-dialogue-robot-series-tutorial)

# Rasa 基本操作
安装虚拟环境并命名：

```plain
conda create -name  rasa3  python=3.10.0 #虚拟环境名叫rasa3，限定Python版本
conda activate rasa #激活rasa3
```

安装rasa：

```plain
pip install rasa -i https://pypi.tuna.tsinghua.edu.cn/simple
```

创建初始项目：

```plain
rasa init #创建新项目
```

### NLU模块：
#### 简介：
Rasa中的NLU（自然语言理解）模块用于处理用户输入，从中提取意图（intents）和实体（entities）

#### 基础知识和操作：
+ 用户意图（User Intents）： 描述用户可能发送的不同消息和其对应的意图
+ 实体（Entities）： 描述消息中可能包含的具体信息，例如日期、地点等。
+ demo：

```plain
- intent: car
  examples: |
    - [理想](car)有哪些车型
    - 你可以给我介绍一下[理想](car)的车型吗
    - 我想了解一下[理想](car)主打的车型
```

#### 训练 NLU 模型：
```plain
rasa train nlu. ##该命令将使用你在NLU文件中定义的数据来训练NLU模型,包括意图分类器和实体提取器。
```

#### 交互式训练：
```plain
rasa interactive #通过使用以下命令启动交互式训练，与训练后的NLU模型进行实时对话，并根据模型的预测进行实时修正
```

#### NLU 组件：
+ Tokenizer： 将用户输入的文本切分成标记，通常是jieba
+ Intent Classifier： 识别用户输入的意图，例如"greet"、"goodbye"等。
+ Entity Extractor： 从用户输入中识别实体，例如日期、地点等。

#### NLU 模型评估：
```plain
rasa test nlu #该命令将使用测试数据集评估模型的准确性。
```

### Story模块：
#### 简介：
在Rasa中，对话故事（Stories）用于定义聊天机器人与用户之间的交互场景。它描述了用户和机器人之间的对话流程，包括用户输入、机器人动作以及可能的对话路径。

#### 基础知识和操作：
+ 用户意图（User Intents）： 描述用户发送的消息及其对应的意图
+ 对话动作（Bot Actions）： 描述机器人在收到特定意图后采取的动作
+ 实体（Entities）： 描述在对话中可能涉及的实体信息。
+ demo：

```plain
- story: happy path
   steps:
   - intent: greet
   - action: utter_greet
   - intent: mood_great
   - action: utter_happy
```

### Rule模块：
#### 简介：
在 Rasa 中，Rule 是用于定义对话策略的一种方式。与 Stories 类似，Rules 描述用户和聊天机器人之间的交互，但与 Stories 不同的是，Rules 是基于对话中的用户意图和槽位的匹配条件，而不涉及实际对话流程

#### 基础知识和操作：
+ Rule 的名称： 定义 Rule 的名称。

```plain
- rule: Follow-up on weather inquiry
```

+ 条件（Conditions）： 定义触发 Rule 的条件，通常是用户意图和槽位的组合。

```plain
conditions:
- intent: inform
- entities:
  - service: weather
```

+ 响应（Responses）： 定义满足条件时聊天机器人应该执行的动作。

```plain
steps:
- action: action_check_weather
- action: utter_display_weather
```

#### 多条件的 Rule：
```plain
- rule: Flight inquiry with date
  conditions:
  - intent: inform
  - entities:
    - service: flight
    - date
  steps:
  - action: action_check_flight_with_date
  - action: utter_display_flight_options
```

#### Rule 的优先级：
在 Rule 文件中，按照文件中的顺序检查条件。因此，如果有多个 Rule 的条件都被满足，将按照文件中的先后顺序触发第一个满足条件的 Rule。

#### Rule 文件示例：
```plain
# rules.yml

- rule: Follow-up on weather inquiry
  conditions:
  - intent: inform
  - entities:
    - service: weather
  steps:
  - action: action_check_weather
  - action: utter_display_weather

- rule: Flight inquiry with date
  conditions:
  - intent: inform
  - entities:
    - service: flight
    - date
  steps:
  - action: action_check_flight_with_date
  - action: utter_display_flight_options
```

### Actions 模块：
#### 简介：
Actions 是聊天机器人执行的动作，它们用于响应用户的输入、执行特定的任务，或与外部系统进行交互。Rasa Action 是一个 Python 类，通过继承 `Action` 类并实现特定的方法，你可以定义自己的动作。

#### Action 类的导入：
```plain
from rasa_sdk import Action, Tracker
from rasa_sdk.executor import CollectingDispatcher
from typing import Any, Text, List
```

#### Action 类的定义：
```plain
class MyCustomAction(Action):

    def name(self) -> Text:
        return "my_custom_action"
```

#### 执行动作的主体：
在 Action 类中，主要的执行逻辑通常在 `run()` 方法中定义。这个方法接受 `Tracker` 和 `Dispatcher` 作为参数，分别用于访问对话跟踪信息和执行响应动作。

```plain
class MyCustomAction(Action):

    def name(self) -> Text:
        return "my_custom_action"

    def run(self, dispatcher: CollectingDispatcher, tracker: Tracker, domain: dict) -> List[Dict[Text, Any]]:
        # 在这里定义你的动作逻辑
        dispatcher.utter_message(text="Hello, I'm your custom action!")
        #向用户发送消息，可以包括文本消息、图像、按钮等。
        return []
```

#### 访问对话跟踪信息：
在 `run()` 方法中，使用 `tracker` 对象访问对话跟踪信息，如用户意图、实体、槽位等。

```plain
intent = tracker.latest_message['intent'].get('name')
entities = tracker.latest_message['entities']
slots = tracker.slots
```

#### 向槽位中写入信息：
如果动作需要更新槽位信息，可以使用 `tracker` 对象的 `set_slot()` 方法。

```plain
tracker.set_slot("my_slot", "new_value")
```

### Domain模块：
#### 定义意图（Intents）：
```plain
intents:
  - greet
  - goodbye
  - affirm
  - deny
  - mood_great
  - mood_unhappy
  - bot_challenge
  - car_type
  - praise
  - car
```

#### 定义实体（Entities）：
```plain
entities:
  - service
  - city
  - car
```

#### 定义动作（Actions）：
```plain
actions:
  - utter_greet
  - utter_cheer_up
  - utter_did_that_help
  - utter_happy
  - utter_goodbye
  - utter_iamabot
  - utter_car
  - utter_praise
```

#### 定义响应模板（Response）:
```plain
responses:
  utter_greet:
  - text: "你好！吃了么？"

  utter_cheer_up:
  - text: "Here is something to cheer you up:"
    image: "https://i.imgur.com/nGF1K8f.jpg"

  utter_did_that_help:
  - text: "Did that help you?"

  utter_happy:
  - text: "Great, carry on!"

  utter_goodbye:
  - text: "再见"
  
  utter_car:
  - text: "理想的车型主要有： 理想one 理想l7 理想l8 理想l9"
```

#### 定义槽位（Slots）：
```plain
slots:
  service:
    type: unfeaturized
  city:
    type: text
  car:
    type: text
```

#### 定义参数（config）：
```plain
session_config:
  session_expiration_time: 60  
  carry_over_slots_to_new_session: true
```

### Test 模块：
#### 简介：
`rasa test` 是一个用于测试聊天机器人模型性能的命令行工具。测试包括两个主要方面：对话故事的回放测试和 NLU 意图识别性能测试。通过运行测试，你可以评估你的模型在已知对话故事和意图上的表现，并确保模型在不同场景下的一致性。

#### 对话故事回放测试：
```plain
rasa test
```

默认情况下，`rasa test` 将使用 `data/test/stories` 目录中的测试对话故事文件。你可以通过提供 `-u` 或 `--stories` 参数来指定其他的测试文件或目录：

```plain
rasa test -u path/to/your/test_stories.md
```

#### NLU 意图识别性能测试：
```plain
rasa test nlu
```

### Config 模块：
```plain
recipe: default.v1

language: zh

pipeline:
  - name: JiebaTokenizer
  - name: LanguageModelFeaturizer
    model_name: "bert"
    model_weight: "bert-base-chinese"
  - name: "DIETClassifier"
```
