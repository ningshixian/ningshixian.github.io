#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

if [ ! -f ".env.local" ]; then
  echo "[local_sync] 未找到 .env.local，请先复制 .env.local.example 为 .env.local 并填写凭证。" >&2
  exit 1
fi

set -a
# shellcheck source=/dev/null
source .env.local
set +a

echo "[local_sync] 拉取远端最新状态（含加密 sync_state.enc）..."
git pull --rebase origin main

# 1. 元数据门控 + 并发增量拉取至 .sync_runtime/yuque_raw + 双口径导出公开子集 docs/（含脱敏硬门禁）
set +e
python3 scripts/toc_gate.py --direct-only --local-exit-on-empty
GATE_EXIT=$?
set -e

if [ "$GATE_EXIT" -eq 10 ]; then
  echo "[local_sync] 语雀无新变更，本地热路径已秒退。"
  exit 0
elif [ "$GATE_EXIT" -ne 0 ]; then
  echo "[local_sync] 门控拉取或脱敏门禁失败（退出码 $GATE_EXIT），请检查日志或 _yuque_session Cookie。" >&2
  exit "$GATE_EXIT"
fi

# 2. 按需预处理公开 Markdown（保护 VitePress mtime 缓存与公式 + 二次脱敏硬门禁）
node scripts/prepare_vitepress.mjs

# 3. 并行执行：飞书异步四级流水线 & 本地缓存态 VitePress 构建
STATUS_FEISHU=0
STATUS_VITE=0

python3 scripts/sync_feishu.py &
PID_FEISHU=$!

npx --no-install vitepress build docs &
PID_VITE=$!

wait "$PID_FEISHU" || STATUS_FEISHU=$?
wait "$PID_VITE" || STATUS_VITE=$?

# 4. 构建产物脱敏硬门禁（任一 HTML 命中关键词或残留语雀链接立即中止，严禁提交/推送！）
if [ "$STATUS_VITE" -eq 0 ]; then
  python3 scripts/sync_rules.py --assert-public --dist
fi

# 5. 仅提交公开子集 docs/、加密状态 sync_state.enc（及 user 模式下的 feishu_token.enc）；绝不提交 .sync_runtime/
git pull --rebase origin main || true
git add -A -- docs/ sync_rules.json
if [ -f sync_state.enc ]; then
  git add -- sync_state.enc
fi
if [ -f feishu_token.enc ]; then
  git add -- feishu_token.enc
fi
git diff --cached --quiet || git commit -m "chore(sync): local fast sync [skip ci]"
git push origin main

if [ "$STATUS_FEISHU" -ne 0 ] || [ "$STATUS_VITE" -ne 0 ]; then
  echo "[local_sync] 警告: 存在失败项 (feishu=$STATUS_FEISHU, vitepress=$STATUS_VITE)，加密进度已安全提交。" >&2
  exit 1
fi

# 6. 可选：若将仓库 GitHub Pages Source 切为 gh-pages 分支，开启 LOCAL_PUSH_GH_PAGES=true 可秒推静态站点
if [ "${LOCAL_PUSH_GH_PAGES:-false}" = "true" ]; then
  echo "[local_sync] 直推 docs/.vitepress/dist 至 gh-pages 分支..."
  npx --yes gh-pages -d docs/.vitepress/dist -m "chore(pages): local deploy [skip ci]"
fi

echo "[local_sync] 本地热路径同步完成：公开站点备份与飞书私有镜像已更新。"
