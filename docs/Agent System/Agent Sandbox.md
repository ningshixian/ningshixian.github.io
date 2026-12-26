# Agent Sandbox

## 快速了解
### Why use sandboxes?  
沙盒用于安全目的。它们允许代理执行任意代码、访问文件和使用网络，而不会泄露您的凭证、本地文件或主机系统。这种隔离在代理自主运行时至关重要。

### 提供哪些能力？
agent sandbox 需要满足以下几个核心需求。首先是冷启动时间要快，理想情况下在 100ms 以内。其次是安全性要高，能够有效隔离不可信代码，防止越权访问和攻击。第三是要能支持 python 这种主流的 agent 开发语言，能够兼容常见的 python 库和工具。第四是要有一个方便的镜像构建流程，能够让用户快速构建和部署自己的 agent 镜像。

### 典型应用场景
+ 编程代理：可以使用 shell、git、克隆仓库（许多提供者提供原生的 git API，例如 Daytona 的 git 操作），实现"生成-执行-反馈-修正"闭环
+ 浏览器自动化：可以使用 chrome 和 playwright，实现网页数据采集、自动化测试等
+ 强化学习训练：管理的沙箱生命周期和资源控制

## 业界沙箱方案对比
### E2B / (Manus 的底层)
**GitHub**: [<mark>https://github.com/e2b-dev/E2B</mark>](https://link.zhihu.com/?target=https%3A//github.com/e2b-dev/E2B)

+ **定位**: 基于 Firecracker 的 microVM 平台
+ **优点**: 冷启动快，近 VM 级隔离强
+ **缺点**: 管理微VM 的复杂度和成本高于纯容器
+ **适用**: 生产环境想兼顾隔离和启动延迟

e2b 是最近比较火的一个 agent sandbox 方案，它的设计目标是为 agent 提供一个轻量级、安全的运行环境，支持快速启动和高密度部署。我们来看看它是怎么构建 sandbox 的。

```python
from e2b_code_interpreter import Sandbox

sbx = Sandbox.create()
print('Sandbox created', sbx.sandbox_id)

# Pause the sandbox
# You can save the sandbox ID in your database to resume the sandbox later
sbx.beta_pause()
print('Sandbox paused', sbx.sandbox_id)

# Connect to the sandbox (it will automatically resume the sandbox, if paused)
same_sbx = sbx.connect()
print('Connected to the sandbox', same_sbx.sandbox_id)
```

配合LLM使用

```python
# pip install openai e2b-code-interpreter
from openai import OpenAI
from e2b_code_interpreter import Sandbox

# Create OpenAI client
client = OpenAI()
system = "You are a helpful assistant that can execute python code in a Jupyter notebook. Only respond with the code to be executed and nothing else. Strip backticks in code blocks."
prompt = "Calculate how many r's are in the word 'strawberry'"

# Send messages to OpenAI API
response = client.chat.completions.create(
    model="gpt-4o",
    messages=[
        {"role": "system", "content": system},
        {"role": "user", "content": prompt}
    ]
)

# Extract the code from the response
code = response.choices[0].message.content

# Execute code in E2B Sandbox
if code:
    with Sandbox() as sandbox:
        execution = sandbox.run_code(code)
        result = execution.text

    print(result)
```



### k7（kata）
看完 e2b 基于自己维护的 docker image 转 kernel image 用 firecracker 和自己的 orchestrator 来管理 sandbox 的方案，再来看一个基于 kata 的实现 [k7](https://link.zhihu.com/?target=https%3A//github.com/Katakate/k7)。国内也有很多大厂的 agent sandbox 方案也是基于 kata 来实现的，我们可以把 k7 作为一个代表来分享一下观点。

k7 的实现相对简单了很多。它的 sandbox 镜像构建流程也非常简单，基本上就是基于 dockerfile 来构建一个 docker 镜像，然后直接用这个镜像来启动 sandbox 就好了。相比 e2b 那种需要把 docker 镜像 extract 成 ext4 rootfs 的方式，k7 的方式要简单很多了。

```python
from katakate import Client

k7 = Client(
    endpoint='https://<your-endpoint>', 
    api_key='your-key')

# Create sandbox
sb = k7.create({
    "name": "my-sandbox",
    "image": "alpine:latest"
})

# Execute code
result = sb.exec('echo "Hello World"')
print(result['stdout'])

# List all sandboxes
sandboxes = k7.list()

# Delete sandbox
sb.delete()
```



### Anthropic — sandbox-runtime
+ **GitHub**: [https://github.com/anthropics/anthropic-quickstarts/tree/main/sandbox-runtime](https://link.zhihu.com/?target=https%3A//github.com/anthropic-experimental/sandbox-runtime)
+ **定位**: OS 原生隔离（Linux 用 bubblewrap，macOS 用 sandbox-exec）
+ **优点**: 本地运行延迟极低、开源、易集成
+ **缺点**: 隔离强度不如 microVM，默认配置网络权限太宽松
+ **适用**: 本地开发、低延迟场景

```python
npm install -g @anthropic-ai/sandbox-runtime

# Network restrictions
$ srt "curl anthropic.com"
Running: curl anthropic.com
<html>...</html>  # Request succeeds

$ srt "curl example.com"
Running: curl example.com
Connection blocked by network allowlist  # Request blocked

# Filesystem restrictions
$ srt "cat README.md"
Running: cat README.md
# Anthropic Sandb...  # Current directory access allowed

$ srt "cat ~/.ssh/id_rsa"
Running: cat ~/.ssh/id_rsa
cat: /Users/ollie/.ssh/id_rsa: Operation not permitted  # Specific file blocked
```



### LangChain — Sandboxes for Deep Agents
+ **官方文档**: [<mark>https://docs.langchain.com/oss/python/deepagents/sandboxes</mark>](https://docs.langchain.com/oss/python/deepagents/sandboxes)
+ **定位**: 为 Deep Agents 提供远程沙箱执行环境
+ **特点**: 支持多种沙箱后端（Docker、E2B、自定义）
+ **适用**: 需要灵活切换沙箱后端的场景

```python
from langchain_deepagents import SandboxedAgent

agent = SandboxedAgent(
    sandbox_type="e2b",
    setup_script="pip install numpy pandas"
)

result = agent.run("分析这个 CSV 文件")
```



### 阿里 OpenSandbox
+ **GitHub**: [<mark>https://github.com/alibaba/OpenSandbox</mark>](https://link.zhihu.com/?target=https%3A//github.com/alibaba/OpenSandbox)
+ **定位**: 面向 AI 应用场景的通用沙箱平台，专注 LLM 和 AI Agent 安全执行。为编程智能体、图形界面Agent、AI代码执行、强化学习训练等场景提供了完整的隔离环境。
+ **特点**: 多语言 SDK、Docker 和 K8s 支持、统一沙箱协议、**内置**shell/文件系统/浏览器自动化（ Chrome+Playwright）
+ **适用**: 企业内部部署、生产环境沙箱调度、多租户隔离

| 方案 | 技术路线 | 成本 | 隔离强度 | <mark>OpenSandbox优势</mark> |
| --- | --- | --- | --- | --- |
| E2B | Firecracker microVM | $0.10/小时 | 高 | 自托管，无持续费用 |
| Anthropic | 本地运行时 | 免费 | 弱 | 生产级隔离，K8s原生 |
| K8s Agent | 原生K8s | 运维成本高 | 高 | 开箱即用，中文支持 |
| Byte AIO | Docker | 免费 | 中 | 统一协议，多语言SDK |




### 字节 AIO Sandbox / All-in-One
+ **GitHub**: [<mark>https://github.com/agent-infra/sandbox</mark>](https://link.zhihu.com/?target=https%3A//github.com/agent-infra/sandbox)
+ **定位**: 集成浏览器、VSCode Server、VNC、终端的一体化沙箱，
+ **优点**: 快速上手、演示/PoC 与开发体验完整
+ **缺点**: 隔离仅容器级，生产场景需再套 VM
+ **适用**: 演示、本地开发

**我的体验**：做 Demo 神器，但别直接上生产。容器隔离对生产环境来说不够硬。

![](./img/8642d706dec956b8.png)



## 实践建议
别一开始就上 K8s + Kata + 分布式调度。我的建议：

1. **PoC 阶段**：用 Anthropic sandbox-runtime 或 Docker，验证核心功能
2. **小规模测试**：
    1. 需要强隔离 → 接入 E2B 或 OpenSandbox
    2. 快速迭代 → 选 LangChain Sandboxes + OpenSandbox
3. **生产环境**：根据 QPS 和隔离要求，选方案 A/B/C


