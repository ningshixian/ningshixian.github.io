# Ningshixian Notes

个人技术知识库（纯静态 GitHub Pages 站点）：**<https://ningshixian.github.io/>**

本仓库**仅存放构建完成的纯静态 HTML/CSS/JS 与图片资源**，不含任何同步脚本、构建配置、GitHub Actions 或 Secrets，由 GitHub Pages 直接托管发布。

---

## 技术架构与解耦设计

内容与构建工具完全分离：

```mermaid
flowchart LR
    Y["语雀知识库 (唯一数据源)"] --> T["本地工具仓\nningshixian/yuque-sync"]
    T --> F["飞书 Wiki (私有全量镜像)"]
    T -->|"过滤脱敏 + VitePress 构建 + 安全门禁"| B["本仓库\nningshixian.github.io (纯静态)"]
    B -->|"main / + .nojekyll"| P["GitHub Pages\nhttps://ningshixian.github.io/"]
```

- **内容源与同步引擎**：由独立工具仓 [ningshixian/yuque-sync](https://github.com/ningshixian/yuque-sync) 管理（负责增量拉取、双口径脱敏过滤、VitePress 静态构建、安全校验与推送）。
- **站点纯净度保证**：每次发布前自动校验不包含 `.py` / `.sh` / `package.json` / `.env*` / 加密状态文件及脱敏禁用词。
- **发布方式**：GitHub Pages 默认读取 `main` 分支根目录 + `.nojekyll`，零构建流水线。

### 面向学习者的站点特性

- **推荐学习路径**：首页按「算法筑基 → LLM 核心原理 → Agent & RAG → AI Infra 工程」组织 4 阶段入口与 7 大专题卡片。
- **专题隔离侧边栏（Multi-Sidebar）**：每个专题拥有独立侧边栏与教材式目录总览页（`/LLM/`、`/AI%20Infra/` 等），按原生章节顺序编排，翻页仅在当前专题内推进。
- **最近更新与年份归档**：[`/recent.html`](https://ningshixian.github.io/recent.html) 按发布时间倒序展示全部笔记，支持按专题胶囊一键筛选。
- **长文阅读体验**：全文本地搜索、MathJax 数学公式渲染、顶部阅读进度条、文章面包屑（专题/日期/预计阅读时长）、点击图片全屏放大预览与深浅双色模式。

---

## 目录结构

```text
ningshixian.github.io/
├── .nojekyll               # 禁用 Jekyll，直出 VitePress 静态资源
├── README.md               # 本说明文档（发布镜像时自动保留）
├── index.html              # 首页（学习路径、专题卡片、最近更新）
├── recent.html             # 最近更新与年份时间线归档页
├── 404.html                # 自定义 404 页面
├── hashmap.json            # VitePress 路由映射
├── vp-icons.css            # 图标样式
├── assets/                 # 打包后的 JS / CSS / 字体 / 本地化图片
├── LLM/                    # LLM 专题（含专题总览页）
├── AI Infra/               # AI Infra 专题
├── Agent System/           # Agent System 专题
├── RAG对话系统/             # RAG 与对话系统专题
├── 21 天算法挑战/           # 数据结构与 LeetCode 算法专题
├── 文本匹配&Embedding/      # 向量检索、重排与 Embedding 专题
└── 技术积累/                # 工程工具与效率积累
```

---

## 快速使用指南

### 在线阅读

- **首页与学习路线**：<https://ningshixian.github.io/>
- **最近更新与年份归档**：<https://ningshixian.github.io/recent.html>
- **全文本地搜索**：点击右上角「搜索文档」或按 `/`（`Ctrl+K` / `Cmd+K`）。
- **查看架构大图**：在任意文章页点击图片即可全屏放大，按 `Esc` 或点击遮罩关闭。

### 本地预览纯静态站点

无需安装 Node.js 或任何前端依赖，直接用 Python 起静态服务即可：

```bash
git clone https://github.com/ningshixian/ningshixian.github.io
cd ningshixian.github.io
python3 -m http.server 8000
```

浏览器打开 <http://localhost:8000/> 预览。

### 更新内容与调整布局

> 请勿直接手动修改本仓库中已编译的 HTML 文件，下次同步时会被覆盖（根目录 `README.md` 与 `CNAME` 会自动保留）。

所有内容更新与主题布局调整均在工具仓 [ningshixian/yuque-sync](https://github.com/ningshixian/yuque-sync) 中完成：

```bash
# 日常增量同步语雀 -> 飞书 + 自动重编并推送纯静态博客
sync-yuque

# 仅重建并推送本仓库纯静态站点
sync-yuque --pages-only --force-pages

# 仅镜像到本地工作区预览，不推送远端
sync-yuque --pages-only --force-pages --no-push
```
