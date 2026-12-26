# Agent Skills 指南

> 26 年看过最完整全面、质量最高的 Skills 构建指南，来自 Anthropic 发布的一份 32 页的官方指南——《[The Complete Guide to Building Skills for Claude](https://resources.anthropic.com/hubfs/The-Complete-Guide-to-Building-Skill-for-Claude.pdf)》，手把手教你怎么把自己的工作流程、领域知识封装成 AI 能自动执行的"技能包"。
>
> + [为 Claude 构建 Skills 深度完整指南（中文版）](https://mp.weixin.qq.com/s/BKJHBoqkKqDE_uGN5p4vog)
>



:::info
**Skills 的主要优势**：

+ **可靠执行特定工作流**：如自动修复 CI 失败、集成任务管理工具等。
+ 📦 **即插即用**：技能以文件夹形式分发（含 `<font style="color:#060A26;">SKILL.md</font>` + 脚本），支持跨平台（如从 Claude 迁移到 Codex）。
+ 🔒 **渐进披露**：模型仅在任务相关时加载完整逻辑，避免上下文污染；
+ **可扩展**：支持可选脚本、参考文档和资源文件。

:::

## 一、**Skill是什么：避免每次都"重新教"AI**
> Agent Skills 定义“能力”，MCP 提供“工具”，A2A 实现“协作”。
>

Skill的诞生源于一个问题：

**<u>每次都要“重新教”AI</u>**

我们用 AI 的时候，经常会遇到这些麻烦：

+ 每次都要写长提示词：你想让 Claude 帮你写周报，得告诉它格式、风格、重点……下周又得重新说一遍。
+ 流程记不住：你有一套固定的数据分析流程，但 Claude 不会主动记住，每次都要重新描述。
+ 多步骤任务容易乱：比如“先搜索资料，再整理要点，最后生成报告”，得一步步盯着，生怕它跳步骤或者理解错。

这就像你每次做西红柿炒蛋，都要重新查菜谱一样——**明明是熟练的事，却总要从头来。**

**<u>解决方案：Skill = 可复用的工作方法</u>**

<mark>Skill 是一个文件夹，里面装着一套标准化的指令。你把自己的工作方法、团队规范、领域知识写进去，Claude 就能按照你的方式自动执行。</mark>

Anthropic 用了一句话概括：**“Teach Claude once, benefit every time”**（教一次，终身受益）。

这不是什么高大上的技术概念，就是把<mark>专家经验固化下来</mark>，让每次执行都按最佳实践来。



## **二、Skill 的核心设计：**渐进式披露
Skill 的核心设计思想叫**<mark>渐进式披露</mark>**<mark>（Progressive Disclosure）</mark>，以节省你的上下文窗口。

什么意思？就是不一股脑把所有内容塞进 AI 的上下文，而是分三层按需加载。

**<mark>第一层：YAML fro</mark><mark>ntmatter（</mark><mark>100 tokens</mark><mark>）</mark>**

**这一层始终驻留在 Claude 的系统提示里。只包含两个字段：**`<font style="color:rgba(0, 0, 0, 0.9);background-color:rgba(0, 0, 0, 0.05) !important;">name</font>` 和 `<font style="color:rgba(0, 0, 0, 0.9);background-color:rgba(0, 0, 0, 0.05) !important;">description</font>`。

作用是告诉 Claude：**<u>“这个 Skill 是干什么的，什么时候该用。”</u>**

举个例子：

```plain
---
name:linear-sprint-planning
description:管理Linear项目工作流，包括冲刺规划、任务创建和状态追踪。当用户提到"sprint"、"Linear任务"或"创建ticket"时使用。
---
```

当智能体启动时，它会扫描所有已安装的技能文件夹，**仅读取每个 **`**<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">SKILL.md</font>**`** 的 Frontmatter 部分**，将这些元数据加载到系统提示词中。根据实测数据，每个技能的元数据仅消耗约 **100 个 token**。即使你安装了 50 个技能，初始的上下文消耗也只有约 5,000 个 token。

**<mark>第二层：SKILL.md 主体</mark>**

当 Claude 判断当前任务与这个 Skill 相关时，才会加载这一层。**<u>这里包含完整的指令、工作流、示例。</u>**

**<mark>第三层：附加资源（Scripts & References）</mark>**

这是按需加载的外部文件。只有当 Skill 被触发，且 Claude 需要执行特定脚本或查阅参考资料时，这些内容才会被读取。



**<u>为什么要这样设计？</u>**

想象一下，你有 20 个 Skill。如果每个 Skill 的完整内容都常驻上下文，你的 token 窗口早就爆了。

渐进式披露确保只有相关 Skill 的完整内容会被加载。不相关的 Skill 只占 100 tokens，不会干扰 Claude 的思考。

智能体按需逐步加载，既节省了上下文 Token，又避免了信息干扰和“上下文腐烂”问题

**<mark>另外，这种设计有两个关键优势：</mark>**

1. **无限的知识容量**：通过脚本和外部文件，技能可以"携带"远超上下文限制的知识。例如，一个数据分析技能可以附带一个 1GB 的数据文件和一个查询脚本，智能体通过执行脚本来访问数据，而无需将整个数据集加载到上下文中。
2. **确定性执行**：复杂的计算、数据转换、格式解析等任务交给代码执行，避免了 LLM 生成过程中的不确定性和幻觉问题。

![图 1 Agent Skills 渐进式披露三层架构](./img/93b6b585b493af75.png)



## 三、Skill的官方构建指南
理解了三层加载的设计逻辑，接下来看具体怎么构建。核心就是写好 SKILL.md 文件里的两部分内容。

### **<mark>第一步：写 YAML frontmatter</mark>**
这是 Skill 的“身份证”，始终驻留在 Claude 的系统提示里。

```markdown
---
# === 必需字段 ===
name: my-skill-name
description: 这个技能的作用。什么时候应该使用它。
---
```

**<mark>为什么 description 这么重要？</mark>**

Anthropic 给的目标是：90% 的相关查询应该自动触发 Skill。

**如果你的 Skill 触发不准，90% 的问题都出在 description 上。**

**<u>关键技巧：</u>**

+ 包含用户会说的具体短语（“冲刺规划”“创建任务”“设计规范”）
+ 提到相关的文件类型（.fig、.csv、PDF）
+ 说清楚适用场景，避免模糊表达

### **<mark>第二步：写 SKILL.md 主体指令</mark>**
frontmatter 之后，就是完整的工作流指令。Anthropic 推荐的结构：

```markdown
--- 
name: your-skill 
description: [...]
--- 
# 技能名称
## 功能描述 
（对技能的详细介绍，包括使用场景、技术背景等）

## 使用方法/Instructions 
### Step 1: [第一个主要步骤] 
清楚解释发生什么。 
示例： 
\`\`\`bash 
python scripts/fetch_data.py --project-id PROJECT_ID 
\`\`\` 
预期输出：[描述成功的样子] 
### Step 2: [第二个主要步骤] 
...（根据需要添加更多步骤） 

## Examples 
**示例 1：[常见场景]** 
用户说："Set up a new marketing campaign" 
执行动作： 
1. 通过 MCP 获取现有 campaigns 
2. 用提供的参数创建新 campaign 
结果：Campaign 创建完成，返回确认链接 
（根据需要添加更多示例） 

## Troubleshooting 
**错误：[常见错误信息]** 
- 原因：[为什么发生] 
- 解决：[如何修复] 
（根据需要添加更多错误案例） 
```

**<mark>写指令的三个黄金原则：</mark>**

**<u>1. 具体且可执行</u>**

❌ 不好：

```plain
Validate the data before proceeding.
```

✅ 好：

```markdown
运行 `python scripts/validate.py --input {filename}` 检查数据格式。 
 
如果验证失败，常见问题包括： 
- 缺少必填字段（添加到 CSV） 
- 日期格式无效（使用 YYYY-MM-DD） 
```

**<u>2. 包含错误处理</u>**

```plain
## 常见问题 
 
### MCP 连接失败 
 
如果看到 "Connection refused"： 
1. 验证 MCP 服务器正在运行：检查 Settings > Extensions 
2. 确认 API key 有效 
3. 尝试重新连接：Settings > Extensions > [Your Service] > Reconnect 
```

**<u>3. 引用外部资源要清晰</u>**

```plain
在编写查询之前，查阅 `references/api-patterns.md` 了解： 
- 速率限制指南 
- 分页模式 
- 错误代码和处理 
```

### **<u>第三步：可选的辅助文件</u>**
<mark>完整的 Skill 文</mark><mark>件夹结构：</mark>

```plain
your-skill-name/ 
├── SKILL.md              # 必需 - 主文件 
├── scripts/              # 可选 - 可执行代码 
│   ├── process_data.py 
│   └── validate.sh 
├── references/           # 可选 - 详细参考文档 
│   ├── api-guide.md 
│   └── best-practices.md
└── assets/               # 可选 - 产出物模板等 
    └── report-template.md 
```

**<u>关键规则：</u>**

+ **文件必须叫 **`**<font style="color:rgb(44, 44, 44) !important;background-color:rgba(0, 0, 0, 0.05) !important;">SKILL.md</font>**`**（大小写敏感）**
+ **文件夹名用 kebab-case**
+ 不要在 Skill 文件夹里放 README.md（会干扰加载）



## 四、编写高质量 Skills 的原则
> [hello-agents/Extra-Chapter /Extra05-AgentSkills解读.md](https://github.com/datawhalechina/hello-agents/blob/main/Extra-Chapter/Extra05-AgentSkills%E8%A7%A3%E8%AF%BB.md)
>
> [hello-agents/Extra-Chapter/Extra08-如何写出好的Skill.md](https://github.com/datawhalechina/hello-agents/blob/main/Extra-Chapter/Extra08-%E5%A6%82%E4%BD%95%E5%86%99%E5%87%BA%E5%A5%BD%E7%9A%84Skill.md#%E4%B8%89skill-creator-%E7%9A%84%E6%95%B4%E4%BD%93%E6%A1%86%E6%9E%B6)
>

根据 Anthropic 官方文档和社区最佳实践，编写有效的 Skills 需要遵循以下原则：

### 1. 精准的 Description
`<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">description</font>` 是智能体决策的关键。它应该：

+ **精确定义适用范围**：避免模糊的描述如"帮助处理数据"
+ **包含触发关键词**：让智能体能够匹配用户意图
+ **说明独特价值**：与其他技能区分开来

❌ **不好的 description**：

<mark>description: 处理数据库查询</mark>

✅ **好的 description**：

```plain
description: >
  将中文业务问题转换为 SQL 查询并分析 MySQL employees 示例数据库。
  适用于员工信息查询、薪资统计、部门分析、职位变动历史等场景。
  当用户询问关于员工、薪资、部门的数据时使用此技能。
```

### 2. 模块化与单一职责
一个 Skill 应该专注于一个明确的领域或任务类型。如果一个 Skill 试图做太多事情，会导致：

+ Description 过于宽泛，匹配精度下降
+ 指令内容过长，浪费上下文
+ 难以维护和更新

**建议**：与其创建一个"通用数据分析"技能，不如创建多个专门的技能：

+ `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">mysql-employees-analysis</font>`：专门分析 employees 数据库
+ `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">sales-data-analysis</font>`：专门分析销售数据
+ `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">user-behavior-analysis</font>`：专门分析用户行为数据

### 3. 确定性优先原则
对于复杂的、需要精确执行的任务，优先使用脚本而不是依赖 LLM 生成。例如，在数据导出场景中，与其让 LLM 生成 Excel 二进制内容（容易出错），不如编写一个专门的脚本来处理这个任务，SKILL.md 中只需要指导智能体何时调用这个脚本即可。

### 4. 渐进式披露策略
合理利用三层结构，将信息按重要性和使用频率分层：

+ **SKILL.md 主体**：放置核心工作流、常用模式
+ **附加文档**（如 `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">advanced.md</font>`）：放置高级用法、边缘情况
+ **数据文件**：放置大型参考数据，通过脚本按需查询



## 五、实践
### 三大场景，看懂 Skill 适合做什么
Anthropic 总结了三大典型应用场景****

**<mark>场景一：文档类型的工作</mark>**

不需要外部工具，完全使用 Claude 内置能力。**比如生成前端设计、PPT、合同模板、数据分析报告。**

典型案例：`<font style="color:rgba(0, 0, 0, 0.9);background-color:rgba(0, 0, 0, 0.05) !important;">frontend-design</font>` skill

它的 description 是：

```plain
创建独特的、生产级的前端界面，具有高设计质量。用于构建 Web 组件、页面、工件、海报或应用程序。
```

**<u>关键技术点：</u>**

+ 嵌入风格指南和品牌标准
+ 使用模板结构确保输出一致
+ 最终输出前有质量检查清单

**<mark>场景二：工作流自动化</mark>**

**多步骤流程，需要一致的方法论。**

典型案例：`[<font style="background-color:rgba(0, 0, 0, 0.05) !important;">skill-creator</font>](https://github.com/anthropics/skills/tree/main/skills/skill-creator)` skill

创建 Skill 的工具本身也是个 Skill。

它的工作流包括：

1. 引导用户定义使用场景
2. 生成 frontmatter
3. 指导编写指令
4. 验证和迭代

**<u>关键技术点：</u>**

+ 步骤之间有验证门控
+ 内置审查和改进建议
+ 支持迭代优化循环

**<mark>场景三：MCP 增强</mark>**

这是最有潜力的方向。你已经有 MCP 提供工具访问，Skill 负责封装"怎么用好这些工具"的知识。

典型案例：Sentry 官方发布的 `<font style="color:rgba(0, 0, 0, 0.9);background-color:rgba(0, 0, 0, 0.05) !important;">sentry-code-review</font>` skill

```plain
使用 Sentry 的错误监控数据（通过 MCP 服务器）自动分析和修复 GitHub Pull Request 中检测到的 bug。
```

它不只是调用 MCP 工具，而是封装了一整套工作流程：

1. 从 Sentry 获取错误数据
2. 分析错误与代码的关联
3. 在 GitHub PR 中自动生成修复建议

**<u>关键技术点：</u>**

+ 编排多个 MCP 调用（按顺序、有依赖）
+ 嵌入领域专家知识（Sentry 的错误分析逻辑）
+ 处理常见错误和边界情况

### 直接套用到你的工作场景
**Anthropic 在指南中总结了五种经过验证的工作流模式。**这些模式可以直接套用到你的场景中。

**<mark>模式 1：顺序工作流编排</mark>**

**适用于有明确先后顺序的多步骤流程。**

示例：客户入职流程

```plain
Step 1: 创建账户（调用 create_customer）
Step 2: 设置支付方式（等待验证）
Step 3: 创建订阅（使用 Step 1 的 customer_id）
Step 4: 发送欢迎邮件
```

**<u>关键技巧：明确步骤依赖、每步验证、失败时回滚。</u>**

**<mark>模式 2：</mark><mark>多 MCP 协调</mark>**

**一个工作流跨越多个服务。**

示例：设计到开发的交接流程

```plain
Phase 1: Figma MCP → 导出设计资源和规格
Phase 2: Drive MCP → 存储资源并生成分享链接
Phase 3: Linear MCP → 创建开发任务并附加资源链接
Phase 4: Slack MCP → 在 #engineering 频道通知团队
```

**<u>关键技巧：清晰划分阶段、数据在服务间传递、每阶段验证后再进入下一阶段。</u>**

**<mark>模式 3：迭代优化</mark>**

**输出质量可以通过多轮迭代提升的场景。**

示例：报告生成

```plain
1. 生成初稿
2. 运行验证脚本，检查问题（缺失章节、格式不一致、数据错误）
3. 针对问题进行修正
4. 重新验证
5. 重复直到质量达标
```

**<u>关键技巧：明确质量标准、写脚本自动检查、设定停止条件（不能无限迭代）。</u>**

**<mark>模式 4：上下文感知工具选择</mark>**

**同样的目标，但根据不同上下文选择不同工具。**

示例：智能文件存储

```plain
根据文件类型和大小决策：
- >10MB：云存储 MCP
- 协作文档：Notion/Docs MCP
- 代码文件：GitHub MCP
- 临时文件：本地存储
```

**<u>关键技巧：清晰的决策标准、备选方案、向用户解释为什么选择这个工具。</u>**

**<mark>模式 5：领域专用智能</mark>**

**在工具调用之外，嵌入领域专业知识。**

示例：金融合规检查

```plain
调用支付 MCP 之前：
1. 检查制裁名单
2. 验证管辖区域是否允许
3. 评估风险等级
4. 记录合规决策
通过后：执行支付
拒绝后：标记审核、创建合规案例
```

**<u>关键技巧：把领域规则编码进 Skill、合规检查先于行动、完整的审计日志。</u>**



### MySQL Skill 官方示例
让我们通过 Anthropic 社区的一个真实案例，了解 Agent Skills 的具体应用。这个技能用于分析 MySQL 官方的 `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">employees</font>` 示例数据库。

**<mark>技能文件结构</mark>**

```plain
skills/mysql-employees-analysis/
├── SKILL.md          # 主技能文件（包含元数据和详细指令）
└── db_schema.sql     # 数据库结构参考（可选，按需加载）
```

**<mark>SKILL.md 核心内容示例</mark>**

这个技能的 Frontmatter（元数据层）：

```plain
---
name: mysql-employees-analysis
description: >
  将中文业务问题转换为 SQL 查询并分析 MySQL employees 示例数据库。
  适用于员工信息查询（如"工号12345的员工信息"）、
  薪资统计（如"平均薪资最高的部门"）、
  部门分析（如"各部门人数分布"）、
  职位变动历史（如"某员工的晋升路径"）等场景。
version: 1.0.0
allowed_tools: [execute_sql]
tags: [database, mysql, sql, employees, analysis]
---

# MySQL 员工数据库分析技能

## 概述

这个技能专门用于分析 MySQL 官方提供的 `employees` 示例数据库。
该数据库包含约 300,000 名虚拟员工的记录，涵盖 1985-2000 年的数据。

**核心能力**：
- 理解中文自然语言的业务问题
- 转换为高效的 SQL 查询
- 执行查询并解读结果
- 提供业务洞察和数据解读

## 数据库结构

### 核心表结构

| 表名           | 说明         | 关键字段                                                     |
| -------------- | ------------ | ------------------------------------------------------------ |
| `employees`    | 员工基本信息 | emp_no, birth_date, first_name, last_name, gender, hire_date |
| `salaries`     | 薪资历史     | emp_no, salary, from_date, to_date                           |
| `titles`       | 职位历史     | emp_no, title, from_date, to_date                            |
| `dept_emp`     | 员工部门关系 | emp_no, dept_no, from_date, to_date                          |
| `dept_manager` | 部门经理     | emp_no, dept_no, from_date, to_date                          |
| `departments`  | 部门信息     | dept_no, dept_name                                           |

### 关键约定

⚠️ **重要**：`to_date = '9999-01-01'` 表示"当前有效"的记录。
查询"当前"状态时（如现任员工、当前薪资），必须加此过滤条件。

完整的表结构参见：`db_schema.sql`

## 工作流程

### 第一步：理解需求

仔细分析用户的中文描述，识别：
- **查询目标**：要查什么数据？（员工、薪资、部门...）
- **筛选条件**：有什么限制？（特定部门、时间范围、薪资区间...）
- **聚合维度**：需要统计吗？（平均值、总数、排名...）
- **时间范围**：是历史数据还是当前状态？

### 第二步：构建 SQL

根据需求选择合适的查询模式（见下方"常见查询模式"）。

**编写原则**：
1. 使用明确的表别名（如 `e` for employees）
2. JOIN 时优先使用主键/外键
3. 注意日期过滤（特别是 `to_date`）
4. 合理使用索引字段
5. 大结果集要加 LIMIT

### 第三步：执行查询

调用 `execute_sql` 工具执行构建好的 SQL。

```python
# 示例调用（智能体会自动转换为工具调用）
result = execute_sql(query="SELECT ...")


### 第四步：解读结果

将查询结果转化为自然语言回答：
- 用表格呈现结构化数据
- 突出关键数据点
- 提供业务洞察（如趋势、异常）
- 如果结果为空，说明可能的原因

## 常见查询模式

### 模式 1：基础信息查询


-- 查询特定员工的基本信息
SELECT emp_no, CONCAT(first_name, ' ', last_name) AS full_name,
       gender, birth_date, hire_date
FROM employees
WHERE emp_no = <员工号>;


### 模式 2：当前状态查询


-- 查询当前薪资最高的员工（TOP 10）
SELECT e.emp_no,
       CONCAT(e.first_name, ' ', e.last_name) AS name,
       s.salary
FROM employees e
JOIN salaries s ON e.emp_no = s.emp_no
WHERE s.to_date = '9999-01-01'  -- 当前薪资
ORDER BY s.salary DESC
LIMIT 10;


### 模式 3：历史趋势分析


-- 查询某员工的薪资变化历史
SELECT emp_no, salary, from_date, to_date,
       salary - LAG(salary) OVER (ORDER BY from_date) AS increase
FROM salaries
WHERE emp_no = <员工号>
ORDER BY from_date;


### 模式 4：跨表关联查询


-- 查询各部门的平均薪资（当前）
SELECT d.dept_name,
       COUNT(DISTINCT de.emp_no) AS emp_count,
       ROUND(AVG(s.salary), 2) AS avg_salary
FROM departments d
JOIN dept_emp de ON d.dept_no = de.dept_no
JOIN salaries s ON de.emp_no = s.emp_no
WHERE de.to_date = '9999-01-01'  -- 当前在职
  AND s.to_date = '9999-01-01'   -- 当前薪资
GROUP BY d.dept_name
ORDER BY avg_salary DESC;


### 模式 5：复杂业务分析


-- 分析"话语权"：综合管理层级、薪资、任职时长
WITH manager_hierarchy AS (
    -- 统计每个经理管理的下属数
    SELECT dm.emp_no, COUNT(de.emp_no) AS subordinate_count
    FROM dept_manager dm
    JOIN dept_emp de ON dm.dept_no = de.dept_no
    WHERE dm.to_date = '9999-01-01'
      AND de.to_date = '9999-01-01'
      AND de.emp_no != dm.emp_no
    GROUP BY dm.emp_no
),
current_salary AS (
    -- 当前薪资
    SELECT emp_no, salary
    FROM salaries
    WHERE to_date = '9999-01-01'
),
tenure AS (
    -- 任职时长（年）
    SELECT emp_no,
           TIMESTAMPDIFF(YEAR, hire_date, CURDATE()) AS years_employed
    FROM employees
)
SELECT e.emp_no,
       CONCAT(e.first_name, ' ', e.last_name) AS name,
       COALESCE(mh.subordinate_count, 0) AS team_size,
       cs.salary,
       t.years_employed,
       -- 简单的话语权评分（可根据业务调整权重）
       (COALESCE(mh.subordinate_count, 0) * 10 +
        cs.salary / 1000 +
        t.years_employed * 5) AS influence_score
FROM employees e
JOIN current_salary cs ON e.emp_no = cs.emp_no
JOIN tenure t ON e.emp_no = t.emp_no
LEFT JOIN manager_hierarchy mh ON e.emp_no = mh.emp_no
WHERE cs.salary > 60000  -- 过滤低薪员工
ORDER BY influence_score DESC
LIMIT 20;


## 注意事项

### ⚠️ 时间字段的正确处理

- <strong>当前状态</strong>：必须使用 `to_date = '9999-01-01'` 过滤
- <strong>历史查询</strong>：注意 `from_date` 和 `to_date` 的范围
- <strong>时间计算</strong>：使用 `TIMESTAMPDIFF`、`DATEDIFF` 等函数

### ⚠️ 性能优化

- <strong>大表 JOIN</strong>：优先使用索引字段（emp_no, dept_no）
- <strong>聚合查询</strong>：合理使用 GROUP BY 和 HAVING
- <strong>结果限制</strong>：对于展示类查询，添加 LIMIT 限制
- <strong>子查询优化</strong>：复杂查询使用 WITH (CTE) 提高可读性和性能

### ⚠️ 数据质量

- <strong>NULL 值处理</strong>：使用 COALESCE 或 IFNULL 处理空值
- <strong>重复记录</strong>：注意员工可能多次调岗，查询时考虑去重
- <strong>数据范围</strong>：数据库只包含 1985-2000 年的数据，查询时注意时间边界

## 故障排查

<strong>问题 1：查询结果为空</strong>
- 检查是否正确使用了 `to_date = '9999-01-01'`
- 验证员工号或部门号是否存在
- 检查日期范围是否合理

<strong>问题 2：查询速度慢</strong>
- 检查是否缺少索引字段的 WHERE 条件
- 考虑将复杂查询拆分为多步
- 使用 EXPLAIN 分析查询计划

<strong>问题 3：统计数据不准确</strong>
- 注意区分"历史"和"当前"状态
- 检查 JOIN 条件是否遗漏
- 验证聚合函数的使用是否正确
```

这个 SKILL.md 文件展示了一个完整技能的结构：

+ 清晰的元数据（智能体用于发现和匹配）
+ 完整的数据库结构说明
+ 详细的工作流程指导
+ 丰富的查询模式示例（可直接复用的 SQL 模板）
+ 实用的注意事项和故障排查

**<mark>技能的使用效果</mark>**

当用户向支持 Agent Skills 的智能体（如 Claude Desktop、Claude Code）提问时：

**用户问题**：

"分析公司内部谁的话语权最高？需要综合考虑管理层级、薪资水平和任职时长。"

![](./img/e90f3a0bc30e16e3.png)

图 5 Agent Skills 完整工作流程示意

**输出示例**：

| **排名** | **员工号** | **姓名** | **团队规模** | **薪资** | **任职年限** | **影响力评分** |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 110022 | Margareta Markovitch | 45 | 152,710 | 18 | 692.71 |
| 2 | 110039 | Vishwani Minakawa | 38 | 138,273 | 16 | 598.27 |
| 3 | 110085 | Ebru Alpin | 32 | 124,054 | 15 | 519.05 |


**关键洞察**：

1. 话语权最高的员工通常管理大团队（30+人）、薪资前1%（>12万）、任职超15年
2. 部门经理的影响力远超普通员工，管理规模是关键因素
3. 长期任职的高薪员工即使不担任管理职务，也具有较强的话语权

整个过程中，技能提供了：

+ **领域知识**：如何衡量"话语权"（管理规模+薪资+任职时长）
+ **技术指导**：如何编写高效的 SQL（使用 CTE、窗口函数、多表 JOIN）
+ **业务理解**：如何解读数据并生成洞察

****

### Agent Skills在货拉拉AI应用尝试
[链接](https://mp.weixin.qq.com/s?__biz=MzI0MjIxNjE0OQ==&mid=2247507255&idx=1&sn=c3a2b0d247696fc5b609c186dd6ec096&chksm=e88fbffec7b273963f9908f5ed6708fdc156db78bf28a30a963d4ac032f847fc90f42c3d88d0&mpshare=1&scene=24&srcid=0207hIeBL1hFmCPdarCPI1vL&sharer_shareinfo=cf79e655622b2ca3490e9bada871a08c&sharer_shareinfo_first=cf79e655622b2ca3490e9bada871a08c&clicktime=1770947023&enterid=1770947023&ascene=14&devicetype=iOS26.2.1&version=18004434&nettype=3G+&abtest_cookie=AAACAA%3D%3D&lang=zh_TW&countrycode=CN&fontScale=100&exportkey=n_ChQIAhIQv6dqAFvtsGbQfhkEjvv66xLZAQIE97dBBAEAAAAAANvULf%2BkrikAAAAOpnltbLcz9gKNyK89dVj0JlOzECxLzRAwqbDqS92Ad8TbEzUwlHDwXSd%2FpY58EDaDmgFOUlhq%2F0agGlY2WrvjcNLjXOQQTWTo3FuQyC7hsJDI9j1Wn%2FramihIUgn0B1R%2B1ribGmL6g8XqvvCG3nUzVeyS9fxoiyKAzpgHX0yeHfatHqTdKkbteytRlr3fgtP6XIPRx16b5s2cxK3LZU9aW5BO%2FGxXVLXzkFzhrYpb%2BZMRviNIrObV8O7NuNVdHkfuzc8%3D&pass_ticket=Y7vytmbBwoEWme75iii2LaOTQT0fqO0fIAUl7svbnFwrCnecIJaPCsttLtZB9i8Z&wx_header=3)

文章详细阐述了 Agent Skills 的概念、优势，并分享了两个在货拉拉大数据场景下的实战案例。

+ 自然语言查数：解决财务、A/B 实验报告等场景中，业务人员用自然语言查询数据的需求
+ 指标归因分析：对业务指标（如“配对单量”）的波动进行根因分析。



## 使用指南
### Skill 搜索和搭建
+ `[find-skills](https://github.com/vercel-labs/skills/tree/main/skills/find-skills)`：可完成技能的搜索、安装、管理——无需切换平台、无需复杂操作，解决“找技能难”的问题。
+ `[skill-creator](https://github.com/anthropics/skills/tree/main/skills/skill-creator)`：负责基于现有技能改造或从零开发全新技能，解决“技能适配”的问题。

### Skill 聚合网站🏠
:::info
[**best-skills**](https://linkly.ai/zh/skills)**：每天自动整理 Agent Skills 排行**

:::

+ 最热门→ [**skills.sh**](https://skills.sh/)（npx skills add），35+ 平台通用，生态级包管理器
+ 最权威→ [VoltAgent/awesome-agent-skills](https://github.com/VoltAgent/awesome-agent-skills)，涵盖380+ Skills，来自 Anthropic、Vercel、Cloudflare、HuggingFace 等官方团队。但是数量偏少
+ [**<mark>http://skillhub.cn</mark>**](https://t.co/D6tl3Efb7e)** 界面干净，找起来方便**
+ [<mark>http://hub.cocoloop.cn</mark>](https://t.co/myrjk8IFMu) 热门精品多，白嫖党首选
+ [<mark>http://claudeskills.info</mark>](https://t.co/FA7H1jctft) 中文界面，下载快
+ [<mark>http://agensi.io</mark>](https://t.co/ljd8oj6fJa) 有免费有低价

### Skill 安装
1. ClaudeCode 通过**<mark>插件市场 Marketplaces 安装</mark>**

```bash
# 注册插件市场（非 github 源）
/plugin marketplace add https://gitlab.chehejia.com/ai-market/lixiang-skills-marketplace.git
# 注册插件市场（GitHub 托管（推荐））
/plugin marketplace add jimliu/baoyu-skills

/plugin marketplace update lixiang-skills-marketplace
/plugin marketplace update baoyu-skills

# 安装指定插件
/plugin install feishu-all-operations@lixiang-skills-marketplace
/plugin install utility-skills@baoyu-skills
```

2. OpenClaw / Codex 通过<mark>终端命令(NPX)安装</mark>

```bash
npx skills add https://gitlab.chehejia.com/ai-market/lixiang-skills-marketplace/-/tree/master/packages/feishu-all-operations
npx skills add jimliu/baoyu-skills
# clawhub install github
```

---

## FAQ
### Skill 不就是长一点的提示词吗？
很多人把 Skill 理解成“一段很长的提示词”，这个理解对了一半。

`<font style="color:rgb(55, 65, 81);">SKILL.md</font>` 的核心确实是指令文本。但 Skill 不止于此。

**一个 Skill 可以包含三层内容：**

**第一层：元数据。** 就是 name 和 description，告诉 Agent 这个 Skill 是干嘛的、什么时候该用。这部分在启动时就加载，但只占几十个 token。

**第二层：指令。** SKILL.md 的主体内容，工作流程、最佳实践、注意事项。只有 Agent 判断需要用这个 Skill 时，才会读取这部分。

**第三层：资源和代码。** 附带的脚本、模板、参考文档。Agent 按需读取，用的时候才加载。

![](./img/bd769ecb4cdbb02f.png)



```python
---
name: my-skill-name
description: A clear description of what this skill does and when to use it
---

# My Skill Name

[Add your instructions here that Claude will follow when this skill is active]

## Examples
- Example usage 1
- Example usage 2

## Guidelines
- Guideline 1
- Guideline 2
```

这就是官方说的“渐进式加载”：不是一股脑把所有内容塞进上下文，而是用到什么加载什么。

所以你可以给一个 Skill 附带几十份参考文档，只要这次任务用不上，它们就不占用上下文窗口。传统提示词做不到这一点。



### Agent Skills 与 MCP：智能体能力扩展的两种范式
[Agent Skills vs MCP：本质区别与协作关系 ｜ Extra05-AgentSkills解读.md](https://github.com/datawhalechina/hello-agents/blob/main/Extra-Chapter/Extra05-AgentSkills%E8%A7%A3%E8%AF%BB.md#agent-skills-vs-mcp%E6%9C%AC%E8%B4%A8%E5%8C%BA%E5%88%AB%E4%B8%8E%E5%8D%8F%E4%BD%9C%E5%85%B3%E7%B3%BB)

**MCP 与 Agent Skills 的核心区别如下：**

+ **职责定位不同（连接 vs 能力）**：**MCP** 提供标准化的访问接口，让智能体能够"够得着"外部世界的数据和工具，如访问数据库、文件系统、API 服务等各种资源；**Skills** 提供领域专业知识，告诉智能体在特定场景下"如何组合使用这些工具"，像应用程序或“SOP（标准作业程序）”。
+ **内存/上下文管理（急切加载 vs 惰性加载）**：MCP 传统实现采用急切加载机制，连接时会将所有可用工具的 Schema 全量塞入上下文，导致极高的初始 Token 消耗；Skills 采用了基于三层架构的渐进式披露（惰性加载），初始化时仅挂载极低开销的元数据（YAML Frontmatter），只有在触发路由时才按需将技能主体（Markdown）拉入内存。
+ **边界扩展（接口声明 vs 资源沙盒）**：MCP 的作用域局限于接口声明；而 Skills 实际上是一个包含了指令集、执行脚本（如 Python 脚本）和外部引用文件（如 PDF 模板、本地数据集）的资源容器，它允许将复杂的、确定性的计算任务交由底层脚本执行，从而突破大模型自身的上下文长度限制并消除幻觉。

![图 2 MCP 与 Agent Skills 设计哲学对比](./img/729fa46f80bc1bed.png)

**互补而非竞争：Skills + MCP**

理解了两者的差异后，我们会发现：**Skills 和 MCP 不是竞争关系，而是互补关系**。最佳实践是将两者结合，形成分层架构：

**典型工作流**：

1. 用户问："分析公司内部谁的话语权最高"
2. **Skills 层**识别这是一个数据分析任务，加载 `<font style="color:rgb(31, 35, 40);background-color:rgba(129, 139, 152, 0.12);">mysql-employees-analysis</font>` 技能
3. **Skills 层**根据技能指令，将任务分解为子步骤：查询管理关系、薪资对比、任职时长等
4. **MCP 层**执行具体的 SQL 查询，返回结果
5. **Skills 层**根据技能中的领域知识，解读数据并生成综合分析
6. 返回结构化的答案给用户

这种架构的优势是：

+ **关注点分离**：MCP 专注于"能力"，Skills 专注于"智慧"
+ **成本优化**：渐进式加载大幅降低 token 消耗
+ **可维护性**：业务逻辑（Skills）与基础设施（MCP）解耦
+ **复用性**：同一个 MCP 服务器可以被多个 Skills 使用

![图 4 Skills + MCP 混合架构设计](./img/a4e4ff5bacdf8233.png)




