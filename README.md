# 语雀知识库自动同步工具包（v3 极速架构）

将语雀知识库同步备份至 GitHub 个人主页（`ningshixian/ningshixian.github.io`）和现有个人飞书知识库。

## 文件清单

### 4 个核心脚本
- `scripts/feishu_auth.py`：飞书个人账号 OAuth v2 首次扫码授权、`feishu_token.enc` Fernet 加密轮换与 7 天保活
- `scripts/toc_gate.py`：语雀 TOC 元数据前置门控（0 变更秒退）+ 少量变更 `asyncio` / `httpx` HTTP/2 并发直拉 + 大批量回退 `yuque-dl --incremental`
- `scripts/prepare_vitepress.mjs`：保护 `mtime` 的 Markdown 安全转义（裸尖括号 / `{{ }}`）与自动侧边栏生成
- `scripts/sync_feishu.py`：飞书异步四级流水线（纯文本跳过 Pandoc、多核 Pandoc 打包 `.docx`、批量投递与异步轮询、BFS 层级挂载、AIMD 自适应限流、父节点带正文保护、WAL 断点续传）

### 配套配置与流水线
- `scripts/local_sync.sh`：macOS 本地热路径一键同步脚本
- `docker/Dockerfile` & `.github/workflows/build-image.yml`：预构建 GHCR 镜像消除云端安装耗时
- `.github/workflows/sync.yml`：每 2 小时云端兜底（门控 + 7 天保活 + 并行部署 Pages 与同步飞书 + 失败告警）
- `docs/.vitepress/config.mjs`、`docs/.vitepress/sidebar.json`、`docs/index.md`
- `package.json`、`requirements.txt`、`sync_state.json`、`.gitignore`、`.env.local.example`

## 快速上手步骤

### 1. 解压并放入仓库
```bash
cp -r yuque-sync-kit/. /path/to/ningshixian.github.io/
cd /path/to/ningshixian.github.io
```

### 2. 安装本地依赖并生成 `package-lock.json`
```bash
# macOS 安装 pandoc（如未安装）
brew install pandoc

# 安装 Node 与 Python 依赖，建议锁定 package-lock.json 一并提交
npm install
pip3 install -r requirements.txt
```
> 建议在首次 `npm install` 后检查 `package.json` 中 `yuque-dl` 的实际版本，将其固定为精确版本号再推送，以便云端构建长期稳定。

### 3. 配置本地 `.env.local` 与飞书首次 OAuth 授权
```bash
cp .env.local.example .env.local
# 生成 32 字节 Fernet 密钥并填入 .env.local 的 FEISHU_TOKEN_KEY
python3 -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"
```
在飞书开放平台（个人账号创建的自建应用）中：
1. **安全设置 -> 重定向 URL** 添加：`http://localhost:8080/callback`
2. **权限管理 -> 用户身份权限** 开通：`docx:document`、`drive:drive`、`wiki:wiki`、`wiki:wiki:readonly`、`offline_access`
3. 发布一次应用版本
4. 在你现有个人飞书知识库根目录下新建空节点 **“已归档”**，记录 URL 中 `/wiki/` 后的 `node_token`

随后在终端执行：
```bash
set -a && source .env.local && set +a
python3 scripts/feishu_auth.py --init
python3 scripts/feishu_auth.py --discover-space   # 查出你的 FEISHU_SPACE_ID 后填回 .env.local
```

### 4. 首次本地同步与推送
先用 `--direct-only` 或正常模式跑通全量同步并提交 `feishu_token.enc`、`sync_state.json` 与 `docs/`：
```bash
chmod +x scripts/local_sync.sh
./scripts/local_sync.sh
```
建议在 `~/.zshrc` 中添加别名：
```bash
alias sync-yuque="/path/to/ningshixian.github.io/scripts/local_sync.sh"
```

### 5. 配置 GitHub Secrets 与 GHCR 镜像
在仓库 **Settings -> Secrets and variables -> Actions** 中添加：
- `YUQUE_BOOK_URL`
- `YUQUE_TOKEN`（私有库必填）
- `FEISHU_APP_ID`
- `FEISHU_APP_SECRET`
- `FEISHU_TOKEN_KEY`（与 `.env.local` 完全一致）
- `FEISHU_SPACE_ID`
- `FEISHU_ARCHIVE_NODE_TOKEN`
- `FEISHU_ALERT_WEBHOOK`（建议）

推送代码后：
1. 在 **Actions** 中确认 `Build GHCR Sync Image` 运行成功，并在仓库右侧 **Packages -> yuque-sync -> Package settings** 中将镜像可见性设为 **Public**（确保 `sync.yml` 可免额外鉴权直接拉取镜像）。
2. 在 **Settings -> Pages** 中将 Build and deployment 的 Source 设为 **GitHub Actions**（若希望本地 `sync-yuque` 直接秒推静态页面，可改为 `gh-pages` 分支并在 `.env.local` 中设置 `LOCAL_PUSH_GH_PAGES="true"`）。
3. 在 **Actions** 中手动触发一次 `Yuque Sync v3 (Gated & Parallel)` 做端到端验收。

## 已知边界与排查提示
- **语雀内部接口变动**：`toc_gate.py` 基于语雀 Web 页 `window.appData` 和 `/api/docs`、`/markdown` 导出端点实现；若未来语雀改版导致直拉失败，可传入 `--force-yuque-dl` 切换回 `yuque-dl` 通道。
- **飞书导入与频控**：飞书对单次上传 `.docx` 存在体积上限（脚本按 20MB 做前置提示），并会返回 HTTP 429 或业务频控码（如 `99991400`），`AIMDLimiter` 会自动降速并指数退避重试。
- **双轨刷新防冲突**：本地与云端均在启动前执行 `git pull --rebase origin main`，并在退出时回写 `feishu_token.enc`；若极小概率发生双端同时刷新导致 `refresh_token` 失效，收到飞书告警后本地重跑 `python3 scripts/feishu_auth.py --init` 并推送 `feishu_token.enc` 即可恢复。
- **删除保护**：默认不物理删除语雀已删文档（保留 Git 历史和飞书现有节点），避免因临时拉取异常误删资料。
