# ning 的技术空间

个人静态技术站点，部署于 GitHub Pages：<https://ningshixian.github.io>

## 目录结构

所有技术文档统一存放在 `posts/` 目录下：

```text
ningshixian.github.io/
├── .gitignore              # 基础忽略规则
├── .nojekyll               # 禁用 GitHub Pages Jekyll 处理
├── README.md               # 仓库说明
├── index.html              # 站点首页（ning 的技术空间）
├── 404.html                # 自定义 404 页面
├── assets/
│   └── legacy/             # 历史 Hexo 归档文章所需的静态资源
│       ├── css/
│       ├── img/
│       └── js/
└── posts/                  # 全部技术文档统一入口
    ├── llm/                # LLM 专题（116 篇）
    ├── dialogue/           # 对话系统 / RAG 专题（64 篇）
    ├── agent/              # Agent 专题（45 篇）
    ├── leetcode/           # 21 天算法挑战（41 篇）
    ├── aiinfra/            # AI Infra 专题（18 篇）
    └── archive/            # 2018–2023 历史 Hexo 归档（154 篇 + 588 附件）
        ├── index.html      # 归档目录页（按年份倒序，支持关键词筛选）
        ├── 2018/
        ├── 2019/
        ├── 2020/
        ├── 2021/
        ├── 2022/
        └── 2023/
```

## 目录约定

- **所有技术文档**统一放入 `posts/` 下对应专题子目录；历史 Hexo 文章统一保留在 `posts/archive/`。
- `assets/legacy/` 仅用于支撑 `posts/archive/` 中 2018–2023 旧版 HTML 页面的样式、脚本与图片。
- 仓库保持纯静态结构，无前端构建步骤，推送后由 GitHub Pages 直接发布。

## 本地预览

```bash
python3 -m http.server 8000
```

浏览器打开：
- 首页：<http://localhost:8000/>
- 历史归档：<http://localhost:8000/posts/archive/>
