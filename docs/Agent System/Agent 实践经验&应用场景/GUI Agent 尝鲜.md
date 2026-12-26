# GUI Agent 尝鲜

[https://zhuanlan.zhihu.com/p/1996597648526942839](https://zhuanlan.zhihu.com/p/1996597648526942839)

### 一、前言
什么是GUI Agent？简单来说，就是一个能够"看懂"屏幕（mobile/pc/web）并进行自动操作的AI Agent。比如用户发送指令“整理文件”，PC GUI Agent就可以基于纯GUI界面理解页面内容，进行逐步决策&操作，直到完成用户任务。

![](../img/80cc9b9b08d976e3.png)

随着GUI Agent的应用前景逐渐明朗，GUI Agent在25年的发展很迅猛，其中一个比较明显的新趋势是，通用大模型也在训练GUI上的能力：

![](../img/0c5cee1f0f69b2d6.png)

因此，搭建一个好用的GUI Agent变得越来越简单。本文介绍如何使用`**<font style="color:rgb(25, 27, 31);">Gemini 3 Flash + pyautogui</font>**`，快速从0到1搭建一个可用性强的PC GUI Agent，可以用于自动完成PC任务操作。



### 二、GUI Agent基础原理介绍
一个GUI Agent通常包含以下几个部分：

![](../img/6c5ed30f0b85b44e.png)

1. 设备环境（Environment）：比如手机、电脑这些用来操作的设备，是交互的 “载体“，本文仅以电脑为示例。
2. 感知系统（Preceptor）：负责 “接收信息“，这主要是针对GUI能力较弱的通用大模型。而Gemini 3 Flash这样本身具备较强GUI页面理解能力的大模型通常不再需要单独设计感知系统。
3. 大模型（决策器）：相当于 “大脑”—— 结合知识系统里存的信息，分析感知到的界面内容，决定要完成任务，下一步应该如何操作。
4. 交互系统（Operator）：相当于“手脚” —— 把大模型的决策结果（操作动作+坐标），转化为具体的操作与设备进行交互。  
为了完成一个完整的任务，通常需要进行 “感知->决策->执行” 的多次循环，直到任务完成。下文具体介绍PC GUI Agent的搭建方式。  


### 三、逐步搭建GUI Agent
[https://github.com/ningshixian/gui-agent](https://github.com/ningshixian/gui-agent)

![](../img/49e48f57ec885487.png)  


### 补充：OpenCUA
[**OpenCUA**](https://github.com/xlang-ai/OpenCUA)** **是一个用于扩展 CUA 数据和基础模型的综合性开源框架，包含：

+ [**AgentNet**](https://huggingface.co/datasets/xlangai/AgentNet)：包括 200 多个应用程序和网站的计算机使用代理轨迹数据集，包含 22.6K 人类标注的计算机使用任务，涵盖 Windows、macOS 和 Ubuntu 系统。
    - AgentNet dataset trajectories online via [AgentNet Data Viewer](https://agentnet_data_viewer.xlang.ai/)
+ [**OpenCUA Models**](https://huggingface.co/collections/xlangai/opencua-open-foundations-for-computer-use-agents-6882014ebecdbbe46074a68d%22)：端到端的计算机使用基础模型，能够在计算机环境中生成可执行动作，具有出色的规划和基础能力。在开源模型中确立了新的顶尖水平（SOTA）。

![](../img/0804afc7a8a3a32a.png)

基于 OpenCUA 模型微调一个垂域的 Computer-Use Agents，通过截图迭代感知环境，以反思性长 CoT 作为内心独白，并预测要执行的下一步动作。这里的重点是 **Collecting computer-use agent training data！**

收集 computer-use agent 训练数据需要 3 个步骤：

1. 通过 [**AgentNetTool**](https://agentnet-tool.xlang.ai/) 工具进行 GUI 数据的 Annotation & Verification。
    - AgentNetTool 是一个跨平台的 GUI 录制器，可以在注释员的工作机上无干扰地运行。它捕获同步屏幕视频、鼠标/键盘事件和可访问性树，然后在浏览器中提供用于审查、修剪和提交演示的 UI。
2. 使用 [**data-process**](https://github.com/xlang-ai/OpenCUA/tree/main/data/data-process)** **模块进行「动作简化 & 状态-动作匹配」
    - 原始演示可能包含数千个低级事件，这些事件对于模型训练来说过于密集。	
    - 数据处理器模块（ `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">./data/data-process/</font>` ）执行两个关键步骤：
        1. **Action Reduction** — 将细粒度信号合并为简洁、具有语义意义的 PyAutoGUI 动作（例如，collapsing mouse moves → click, coalescing scrolls, grouping key-press sequences into text or hotkeys）
        2. **State–Action Matching** — 将每个缩减后的动作与动作开始前最后一个视觉上不同的帧对齐，避免未来信息泄露，并生成紧凑的状态-动作对。
3. 对每一步，合成反思性长 CoT （[synthesize reflective long CoT](https://github.com/xlang-ai/OpenCUA/blob/main/data/cot-generator)）
    - 为增强鲁棒性和可解释性，我们为每条轨迹添加反思性长链式思维（CoT）推理
    - CoTGenerator 流程（ `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">./data/cot-generator/</font>` ）合成步骤级反思，包括：
        1. 反思前一步行动，
        2. 解释在当前观察和历史信息下为何选择某个动作，
        3. 注意潜在的替代动作，并
        4. 预测预期的下一个状态。

经验上，使用这些丰富的思维链训练的模型在数据上表现更好，并能泛化到未见过的应用中。


