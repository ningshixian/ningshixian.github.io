# VeRL

## 介绍
+ 代码：[https://github.com/volcengine/verl](https://github.com/volcengine/verl)
+ 文档：[verl.readthedocs.io/en/latest/index.html](https://verl.readthedocs.io/en/latest/index.html)
+ 火山引擎机器学习平台（[veMLP](https://www.volcengine.com/docs/6459/1463942)）深度集成 veRL 框架，方便快速进行 RL 训练；

![](../img/d85a8a708c4b33e4.png)

+ **核心能力**：
    - **算法支持**：极其丰富，包括 PPO, GRPO, GSPO, ReMax, REINFORCE++, RLOO, PRIME, DAPO, DrGRPO 等。
    - **架构**：采用 HybridFlow 控制器，支持多轮训练和工具调用，目前生成与训练耦合，后续规划会支持异步解耦。
    - **集成**：支持 vLLM 和 SGLang 等作为推理后端。
    - **训练后端**：同时支持 FSDP/FSDP2和 Megatron-LM。
    - **奖励**：支持模型奖励和函数/规则奖励（如数学/代码）。
    - **特点**：追求“全能”，几乎涵盖了当前所有主流RL算法和应用场景。是进行前沿算法研究和复杂任务（如多模态、多智能体）实验的理想选择。相比 TRL/OpenRLHF等，配置更复杂



## verl 框架解析
+ [verl 框架 | 李乾坤的博客](https://qiankunli.github.io/2025/03/30/verl.html)
+ **重点文章→ **[**从零开始的verl框架解析 - 知乎**](https://zhuanlan.zhihu.com/p/30876678559)
+ [[AI Infra] VeRL 框架入门&代码带读 - 知乎 ](https://zhuanlan.zhihu.com/p/27676081245)
+ [veRL：All in RL元年的必修课](https://zhuanlan.zhihu.com/p/1899957007240372319)
+ 字节 veRL 的核心开发者分享《[verl: Flexible and Efficient Infrastructures for Post-training LLMs](https://www.youtube.com/watch?v=Vd79NmmqY3Q)》



## verl agent 训练
+ [SGLang & veRL: 开创性的端到端多轮 RLHF 实现](https://mp.weixin.qq.com/s/6nhGaqO066TzOSZaBQWOUg) 在 Agentic RL 中实现异步多轮对话和工具调用 [verl/pull/1037](https://github.com/volcengine/verl/pull/1037)
+ [verl的多轮工具调用（agent_loop） ](https://zhuanlan.zhihu.com/p/1932122767123264318)弥补了 verl 中 [vllm](https://zhida.zhihu.com/search?content_id=260829017&content_type=Article&match_order=1&q=vllm&zhida_source=entity) 无法使用多轮 rollout 的不足


