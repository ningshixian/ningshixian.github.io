#!/usr/bin/env python3
"""
飞书知识库异步四级流水线同步脚本（v3 极速版 + 加密状态 + 双口径护栏融合）。

核心特性：
1. 复用 feishu_auth.py（默认 tenant_access_token，兼容 user_access_token）。
2. 状态加密存储至 sync_state.enc（via EncryptedStateWAL），公开仓库不泄露任何私有标题/路径。
3. 数据源读取自 .sync_runtime/yuque_raw/ 与 .sync_runtime/toc_full.json，按 sync_rules.json 的 feishu 口径过滤（排除 日常经验/job，敏感命中只出清单不拦）。
4. Stage 1：正则检测本地图片；纯文本跳过 Pandoc 直传 .md，含本地图片多核并行打包 .docx（含 WebP/TIF->PNG 后资源路径）。
5. Stage 2/3/4：异步 upload_all + import_tasks -> 非阻塞批量轮询 -> BFS 层级挂载 + AIMD 自适应限流 + 父节点子节点无损迁移保护。
"""

from __future__ import annotations

import argparse
import asyncio
import concurrent.futures
import datetime as dt
import hashlib
import json
import os
import posixpath
import re
import shutil
import signal
import subprocess
import sys
import tempfile
import time
import urllib.parse
from collections import defaultdict
from pathlib import Path
from typing import Any, Optional

import httpx

SCRIPT_DIR = Path(__file__).resolve().parent
if str(SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPT_DIR))

from feishu_auth import FEISHU_API_BASE, FeishuAuthManager
from state_store import DEFAULT_ENC_STATE_FILE, DEFAULT_WAL_FILE, EncryptedStateWAL
from sync_rules import TargetRules, load_rules, sensitive_scan

RATE_LIMIT_CODES = {99991400, 99991403, 99991429, 131008, 131009}
TOKEN_EXPIRED_CODES = {99991661, 99991663, 99991668, 99991677}

FENCE_RE = re.compile(r"^\s{0,3}(`{3,}|~{3,})")
INLINE_CODE_RE = re.compile(r"`[^`\n]+`")
MD_IMG_RE = re.compile(r"!\[[^\]]*\]\(([^)\s]+)(?:\s+\"[^\"]*\")?\)")
HTML_IMG_RE = re.compile(r'<img\b[^>]*\bsrc=["\']([^"\']+)["\']', re.I)

RAW_SUBDIR = ".sync_runtime/yuque_raw"
TOC_FULL_FILE = ".sync_runtime/toc_full.json"


def _utc_now_iso() -> str:
    return dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def _sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def has_local_images(md_text: str) -> bool:
    in_fence = False
    fence_char = ""
    fence_len = 0
    for line in md_text.splitlines():
        m = FENCE_RE.match(line)
        if m:
            marker = m.group(1)
            if not in_fence:
                in_fence = True
                fence_char = marker[0]
                fence_len = len(marker)
            elif marker[0] == fence_char and len(marker) >= fence_len:
                in_fence = False
            continue
        if in_fence:
            continue
        stripped = INLINE_CODE_RE.sub("", line)
        for im in MD_IMG_RE.finditer(stripped):
            target = urllib.parse.unquote(im.group(1).strip("<>").strip())
            if target and not target.lower().startswith(("http://", "https://", "data:", "//")):
                return True
        for hm in HTML_IMG_RE.finditer(stripped):
            target = urllib.parse.unquote(hm.group(1).strip())
            if target and not target.lower().startswith(("http://", "https://", "data:", "//")):
                return True
    return False


def _pandoc_worker(args: tuple[str, str, str]) -> tuple[str, str]:
    md_path_str, out_docx_str, resource_paths = args
    cmd = [
        "pandoc",
        md_path_str,
        "-o",
        out_docx_str,
        "--from=gfm",
        f"--resource-path={resource_paths}",
    ]
    res = subprocess.run(cmd, capture_output=True, text=True, check=False)
    if res.returncode != 0 or not Path(out_docx_str).exists():
        raise RuntimeError(f"Pandoc 转换失败 ({md_path_str}): {res.stderr.strip()[:400]}")
    return md_path_str, out_docx_str


class AIMDLimiter:
    def __init__(self, initial: int = 5, minimum: int = 1, maximum: int = 18):
        self.window = max(minimum, min(initial, maximum))
        self.minimum = minimum
        self.maximum = maximum
        self._in_flight = 0
        self._success_streak = 0
        self._cooldown_until = 0.0
        self._cond = asyncio.Condition()

    async def acquire(self) -> None:
        while True:
            wait_s = 0.0
            async with self._cond:
                now = time.monotonic()
                if now < self._cooldown_until:
                    wait_s = self._cooldown_until - now
                elif self._in_flight < self.window:
                    self._in_flight += 1
                    return
                else:
                    await self._cond.wait()
                    continue
            if wait_s > 0:
                await asyncio.sleep(wait_s)

    async def release_success(self) -> None:
        async with self._cond:
            self._in_flight = max(0, self._in_flight - 1)
            self._success_streak += 1
            if self._success_streak >= max(3, self.window) and self.window < self.maximum:
                self.window += 1
                self._success_streak = 0
            self._cond.notify_all()

    async def release_throttle(self, retry_after: float = 1.0) -> None:
        async with self._cond:
            self._in_flight = max(0, self._in_flight - 1)
            self._success_streak = 0
            new_win = max(self.minimum, self.window // 2)
            if new_win != self.window:
                print(f"[AIMD] 触发飞书频控，并发窗口下调: {self.window} -> {new_win}", file=sys.stderr)
                self.window = new_win
            self._cooldown_until = max(self._cooldown_until, time.monotonic() + min(retry_after, 15.0))
            self._cond.notify_all()

    async def release_error(self) -> None:
        async with self._cond:
            self._in_flight = max(0, self._in_flight - 1)
            self._cond.notify_all()


class FeishuWikiClient:
    def __init__(
        self,
        auth: FeishuAuthManager,
        http_client: httpx.AsyncClient,
        limiter: AIMDLimiter,
        default_space_id: str,
        archive_node_token: str,
    ):
        self.auth = auth
        self.client = http_client
        self.limiter = limiter
        self.default_space_id = default_space_id
        self.archive_node_token = archive_node_token

    async def request_json(
        self,
        method: str,
        path: str,
        *,
        params: Optional[dict[str, Any]] = None,
        json_body: Optional[dict[str, Any]] = None,
        data: Optional[dict[str, Any]] = None,
        files: Optional[dict[str, Any]] = None,
        max_retries: int = 6,
    ) -> dict[str, Any]:
        url = f"{FEISHU_API_BASE}{path}"
        token_forced_once = False

        for attempt in range(max_retries):
            token = await self.auth.ensure_token(self.client)
            headers = {"Authorization": f"Bearer {token}"}
            await self.limiter.acquire()
            try:
                resp = await self.client.request(
                    method,
                    url,
                    headers=headers,
                    params=params,
                    json=json_body,
                    data=data,
                    files=files,
                    timeout=60.0,
                )
            except (httpx.TimeoutException, httpx.TransportError) as exc:
                await self.limiter.release_error()
                if attempt == max_retries - 1:
                    raise RuntimeError(f"飞书请求网络异常 {method} {path}: {exc}") from exc
                await asyncio.sleep(min(10.0, 0.6 * (2 ** attempt)))
                continue

            try:
                payload = resp.json()
            except Exception:
                payload = {"code": -1, "msg": resp.text[:200]}

            code = payload.get("code", 0)
            if resp.status_code == 429 or code in RATE_LIMIT_CODES:
                ra_raw = resp.headers.get("Retry-After", "")
                try:
                    retry_after = float(ra_raw) if ra_raw else (0.8 * (2 ** attempt))
                except ValueError:
                    retry_after = 0.8 * (2 ** attempt)
                await self.limiter.release_throttle(retry_after)
                if attempt == max_retries - 1:
                    raise RuntimeError(f"飞书限流重试耗尽 {method} {path}: HTTP {resp.status_code} {payload}")
                continue

            if (resp.status_code == 401 or code in TOKEN_EXPIRED_CODES) and not token_forced_once:
                await self.limiter.release_error()
                token_forced_once = True
                await self.auth.ensure_token(self.client, force=True)
                continue

            if resp.status_code >= 500:
                await self.limiter.release_error()
                if attempt == max_retries - 1:
                    raise RuntimeError(f"飞书服务端错误 {method} {path}: HTTP {resp.status_code} {payload}")
                await asyncio.sleep(min(10.0, 0.6 * (2 ** attempt)))
                continue

            if resp.status_code >= 400 or code != 0:
                await self.limiter.release_error()
                raise RuntimeError(f"飞书 API 失败 {method} {path}: HTTP {resp.status_code} code={code} msg={payload.get('msg')}")

            await self.limiter.release_success()
            return payload

        raise RuntimeError(f"飞书请求意外结束 {method} {path}")

    async def upload_for_import(self, file_path: Path, upload_name: str, file_ext: str) -> str:
        raw = file_path.read_bytes()
        if len(raw) > 20 * 1024 * 1024:
            raise RuntimeError(f"文件超过 20MB 导入建议上限 ({len(raw)/1024/1024:.1f} MB): {file_path.name}")
        mime = (
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            if file_ext == "docx"
            else "text/markdown"
        )
        form_data = {
            "file_name": upload_name,
            "parent_type": "ccm_import_open",
            "size": str(len(raw)),
            "extra": json.dumps({"obj_type": "docx", "file_extension": file_ext}),
        }
        files = {"file": (upload_name, raw, mime)}
        resp = await self.request_json("POST", "/drive/v1/medias/upload_all", data=form_data, files=files)
        file_token = resp.get("data", {}).get("file_token")
        if not file_token:
            raise RuntimeError(f"upload_all 未返回 file_token: {resp}")
        return str(file_token)

    async def create_import_task(self, file_token: str, file_ext: str, doc_title: str) -> str:
        body = {
            "file_extension": file_ext,
            "file_token": file_token,
            "type": "docx",
            "file_name": (doc_title or "未命名文档")[:100],
            "point": {"mount_type": 1, "mount_key": ""},
        }
        resp = await self.request_json("POST", "/drive/v1/import_tasks", json_body=body)
        ticket = resp.get("data", {}).get("ticket")
        if not ticket:
            raise RuntimeError(f"import_tasks 未返回 ticket: {resp}")
        return str(ticket)

    async def get_import_task(self, ticket: str) -> dict[str, Any]:
        resp = await self.request_json("GET", f"/drive/v1/import_tasks/{ticket}")
        return resp.get("data", {}).get("result", {})

    async def create_folder_node(self, space_id: str, title: str, parent_node_token: str = "") -> dict[str, str]:
        body: dict[str, Any] = {
            "obj_type": "docx",
            "node_type": "origin",
            "title": (title or "未命名目录")[:100],
        }
        if parent_node_token:
            body["parent_node_token"] = parent_node_token
        resp = await self.request_json("POST", f"/wiki/v2/spaces/{space_id}/nodes", json_body=body)
        node = resp.get("data", {}).get("node", {})
        if not node.get("node_token"):
            raise RuntimeError(f"创建知识库目录节点未返回 node_token: {resp}")
        return {"node_token": str(node["node_token"]), "obj_token": str(node.get("obj_token", ""))}

    async def move_doc_to_wiki(
        self, space_id: str, obj_token: str, parent_node_token: str = ""
    ) -> tuple[Optional[str], Optional[str]]:
        body: dict[str, Any] = {"obj_type": "docx", "obj_token": obj_token, "apply": False}
        if parent_node_token:
            body["parent_wiki_token"] = parent_node_token
        resp = await self.request_json("POST", f"/wiki/v2/spaces/{space_id}/nodes/move_docs_to_wiki", json_body=body)
        data = resp.get("data", {})
        wiki_token = data.get("wiki_token")
        task_id = data.get("task_id")
        if wiki_token:
            return str(wiki_token), None
        if task_id:
            return None, str(task_id)
        raise RuntimeError(f"move_docs_to_wiki 未返回 wiki_token 或 task_id: {resp}")

    async def wait_move_task(self, task_id: str, timeout_sec: float = 120.0) -> str:
        delay = 0.5
        deadline = time.monotonic() + timeout_sec
        while time.monotonic() < deadline:
            resp = await self.request_json("GET", f"/wiki/v2/tasks/{task_id}", params={"task_type": "move"})
            results = resp.get("data", {}).get("task", {}).get("move_result", [])
            if results:
                first = results[0]
                node = first.get("node") or {}
                if first.get("status") == 0 and node.get("node_token"):
                    return str(node["node_token"])
                status_msg = str(first.get("status_msg") or "")
                if first.get("status") not in (0, None) and "process" not in status_msg.lower() and "pend" not in status_msg.lower():
                    raise RuntimeError(f"异步挂载失败 task_id={task_id}: {first}")
            await asyncio.sleep(delay)
            delay = min(2.0, delay * 1.35)
        raise TimeoutError(f"等待异步挂载超时 task_id={task_id}")

    async def list_child_nodes(self, space_id: str, parent_node_token: str) -> list[dict[str, Any]]:
        children: list[dict[str, Any]] = []
        page_token: Optional[str] = None
        while True:
            params: dict[str, Any] = {"parent_node_token": parent_node_token, "page_size": 50}
            if page_token:
                params["page_token"] = page_token
            resp = await self.request_json("GET", f"/wiki/v2/spaces/{space_id}/nodes", params=params)
            data = resp.get("data", {})
            children.extend(data.get("items", []))
            if not data.get("has_more"):
                break
            page_token = data.get("page_token")
        return children

    async def move_node(self, space_id: str, node_token: str, target_parent_token: str) -> None:
        body = {"target_parent_token": target_parent_token, "target_space_id": space_id}
        await self.request_json("POST", f"/wiki/v2/spaces/{space_id}/nodes/{node_token}/move", json_body=body)

    async def protect_parent_and_archive(
        self, space_id: str, old_node_token: str, new_node_token: str, archive_node_token: Optional[str] = None
    ) -> None:
        if not old_node_token or old_node_token == new_node_token:
            return
        children = await self.list_child_nodes(space_id, old_node_token)
        child_tokens = [
            str(c["node_token"])
            for c in children
            if c.get("node_token") and str(c["node_token"]) != new_node_token
        ]
        if child_tokens:
            results = await asyncio.gather(
                *[self.move_node(space_id, ct, new_node_token) for ct in child_tokens],
                return_exceptions=True,
            )
            failures = [(ct, r) for ct, r in zip(child_tokens, results) if isinstance(r, Exception)]
            if failures:
                detail = "; ".join(f"{ct}: {err}" for ct, err in failures[:3])
                raise RuntimeError(
                    f"父节点 {old_node_token} 有 {len(failures)}/{len(child_tokens)} 个子节点迁移失败，"
                    f"已中止归档以保护子树！详情: {detail}"
                )
        target_archive = (archive_node_token if archive_node_token is not None else self.archive_node_token).strip()
        if target_archive:
            await self.move_node(space_id, old_node_token, target_archive)


def _resolve_book_target(
    book_name: str,
    book_slug: str,
    book_targets: dict[str, Any],
    default_space_id: str,
    default_archive_token: str,
) -> dict[str, Any]:
    for key in (book_name, book_slug):
        if key and isinstance(book_targets.get(key), dict):
            cfg = book_targets[key]
            return {
                "space_id": str(cfg.get("space_id") or default_space_id).strip(),
                "parent_node_token": str(cfg.get("parent_node_token") or "").strip(),
                "archive_node_token": str(cfg.get("archive_node_token") or default_archive_token).strip(),
                "skip_book_root_folder": bool(cfg.get("skip_book_root_folder", False)),
            }
    return {
        "space_id": default_space_id,
        "parent_node_token": "",
        "archive_node_token": default_archive_token,
        "skip_book_root_folder": False,
    }


def _norm_title(title: str) -> str:
    return re.sub(r"\s+", " ", (title or "").strip()).lower()


def _safe_title_key(title: str) -> str:
    s = re.sub(r'[\\/:*?"<>|\x00-\x1f_\-]+', " ", (title or "").strip())
    return re.sub(r"\s+", " ", s).strip().lower()


def load_doc_inventory(
    repo_root: Path,
    raw_root: Path,
    toc_file_path: Path,
    feishu_rules: TargetRules,
    book_targets: dict[str, Any],
    default_space_id: str,
    default_archive_token: str,
    books_filter: Optional[set[str]] = None,
    override_space: str = "",
    override_parent: str = "",
    override_archive: str = "",
) -> tuple[list[dict[str, Any]], dict[str, dict[str, Any]], list[dict[str, Any]]]:
    if not toc_file_path.exists():
        fallback = repo_root / "docs" / ".yuque_toc.json"
        if not fallback.exists():
            return [], {}, []
        toc_file_path = fallback

    folders: list[dict[str, Any]] = []
    docs_by_key: dict[str, dict[str, Any]] = {}
    flagged: list[dict[str, Any]] = []
    skipped_root_keys: set[str] = set()
    skipped_unmapped: set[str] = set()

    toc = json.loads(toc_file_path.read_text(encoding="utf-8"))
    for e in toc.get("entries", []):
        book_name = e.get("book_name", "")
        book_slug = e.get("namespace", "").split("/", 1)[-1] if e.get("namespace") else ""
        if books_filter:
            if book_name.strip().lower() not in books_filter and book_slug.strip().lower() not in books_filter:
                continue

        target = _resolve_book_target(book_name, book_slug, book_targets, default_space_id, default_archive_token)
        space_id = override_space or target["space_id"]
        root_parent_tok = override_parent or target["parent_node_token"]
        archive_tok = override_archive or target["archive_node_token"]
        skip_root = True if override_parent else target["skip_book_root_folder"]

        if not space_id:
            if feishu_rules.book_included(book_name, book_slug):
                skipped_unmapped.add(book_name or book_slug)
            continue

        if e.get("node_kind") == "folder":
            if not feishu_rules.book_included(book_name, book_slug):
                continue
            if skip_root and int(e.get("depth", 0)) == 0:
                skipped_root_keys.add(e["key"])
                continue
            pk = "" if e.get("parent_key", "") in skipped_root_keys else e.get("parent_key", "")
            folders.append(
                {
                    "key": e["key"],
                    "title": e["title"],
                    "parent_key": pk,
                    "depth": int(e.get("depth", 0)),
                    "space_id": space_id,
                    "root_parent_token": root_parent_tok,
                    "archive_node_token": archive_tok,
                    "book_name": book_name,
                }
            )
        elif e.get("node_kind") == "doc" and e.get("rel_path"):
            raw_rel = e.get("raw_rel_path") or e["rel_path"].replace("docs/", "", 1)
            full = raw_root / raw_rel
            if not full.exists():
                continue
            title = e.get("title", "")
            created_at = e.get("yuque_created_at", "")
            if not feishu_rules.doc_included(book_name, title, created_date=created_at, book_slug=book_slug):
                continue
            text = full.read_text(encoding="utf-8", errors="replace")
            hits = sensitive_scan(title, text)
            if hits:
                flagged.append(
                    {
                        "book": book_name,
                        "title": title,
                        "hits": [{"category": c, "evidence": ev} for c, ev in hits],
                    }
                )
                if feishu_rules.exclude_flagged:
                    continue
            pk = "" if e.get("parent_key", "") in skipped_root_keys else e.get("parent_key", "")
            docs_by_key[e["rel_path"]] = {
                "key": e["rel_path"],
                "rel_path": e["rel_path"],
                "raw_rel_path": raw_rel,
                "src_path": full,
                "title": title,
                "parent_key": pk,
                "depth": int(e.get("depth", 1)),
                "yuque_updated_at": e.get("yuque_updated_at", ""),
                "space_id": space_id,
                "root_parent_token": root_parent_tok,
                "archive_node_token": archive_tok,
                "book_name": book_name,
            }

    if skipped_unmapped:
        print(f"[sync_feishu] 跳过尚未配置目标 space_id 的库 ({len(skipped_unmapped)} 个): {', '.join(sorted(skipped_unmapped))}")

    return folders, docs_by_key, flagged


async def _collect_all_nodes_async(
    wiki: FeishuWikiClient,
    space_id: str,
    root_token: str = "",
    exclude_tokens: Optional[set[str]] = None,
) -> list[dict[str, Any]]:
    excluded = exclude_tokens or set()
    alln: list[dict[str, Any]] = []
    seen: set[str] = set()
    stack = [root_token] if root_token else [""]
    while stack:
        parent = stack.pop()
        if parent and parent in excluded:
            continue
        params: dict[str, Any] = {"page_size": 50}
        if parent:
            params["parent_node_token"] = parent
        page_token: Optional[str] = None
        while True:
            p = dict(params)
            if page_token:
                p["page_token"] = page_token
            resp = await wiki.request_json("GET", f"/wiki/v2/spaces/{space_id}/nodes", params=p)
            data = resp.get("data") or {}
            for n in data.get("items") or []:
                nt = str(n.get("node_token") or "")
                if not nt or nt in seen or nt in excluded:
                    continue
                seen.add(nt)
                alln.append(n)
                if n.get("has_child"):
                    stack.append(nt)
            if not data.get("has_more"):
                break
            page_token = data.get("page_token")
    return alln


async def adopt_existing_nodes(
    wiki: FeishuWikiClient,
    wal: EncryptedStateWAL,
    folders: list[dict[str, Any]],
    docs_by_key: dict[str, dict[str, Any]],
) -> int:
    spaces_needed: dict[str, str] = {}
    exclude_by_space: dict[str, set[str]] = defaultdict(set)
    for d in docs_by_key.values():
        if d.get("space_id"):
            spaces_needed.setdefault(d["space_id"], d.get("root_parent_token", ""))
            if d.get("archive_node_token"):
                exclude_by_space[d["space_id"]].add(str(d["archive_node_token"]))
    for f in folders:
        if f.get("space_id"):
            spaces_needed.setdefault(f["space_id"], f.get("root_parent_token", ""))
            if f.get("archive_node_token"):
                exclude_by_space[f["space_id"]].add(str(f["archive_node_token"]))

    adopted_docs = 0
    adopted_folders = 0
    for sid, root_tok in spaces_needed.items():
        nodes = await _collect_all_nodes_async(wiki, sid, root_tok, exclude_tokens=exclude_by_space.get(sid))
        by_exact: dict[str, list[dict[str, Any]]] = defaultdict(list)
        by_safe: dict[str, list[dict[str, Any]]] = defaultdict(list)
        for n in nodes:
            t = n.get("title", "")
            by_exact[_norm_title(t)].append(n)
            by_safe[_safe_title_key(t)].append(n)

        def _pick_node(title: str) -> Optional[dict[str, Any]]:
            cands = by_exact.get(_norm_title(title)) or []
            if len(cands) == 1:
                return cands[0]
            if len(cands) > 1:
                return None
            safe_cands = by_safe.get(_safe_title_key(title)) or []
            if len(safe_cands) == 1:
                return safe_cands[0]
            return None

        for d in docs_by_key.values():
            if d.get("space_id") != sid or wal.get_doc(d["rel_path"]):
                continue
            n = _pick_node(d["title"])
            if n is not None:
                raw_bytes = d["src_path"].read_bytes()
                wal.record_doc(
                    d["rel_path"],
                    {
                        "content_hash": _sha256_bytes(raw_bytes),
                        "yuque_updated_at": d.get("yuque_updated_at", ""),
                        "space_id": sid,
                        "feishu_node_token": str(n["node_token"]),
                        "feishu_obj_token": str(n.get("obj_token", "")),
                        "title": d["title"],
                        "adopted": True,
                        "updated_at": _utc_now_iso(),
                    },
                )
                adopted_docs += 1

        for f in folders:
            if f.get("space_id") != sid or wal.get_folder(f["key"]):
                continue
            n = _pick_node(f["title"])
            if n is not None:
                wal.record_folder(
                    f["key"],
                    {
                        "feishu_node_token": str(n["node_token"]),
                        "feishu_obj_token": str(n.get("obj_token", "")),
                        "space_id": sid,
                        "title": f["title"],
                        "adopted": True,
                        "updated_at": _utc_now_iso(),
                    },
                )
                adopted_folders += 1

    print(f"[adopt] 存量认领完成：本轮新认领文档 {adopted_docs} 篇，目录节点 {adopted_folders} 个（零上传、零修改飞书）。")
    return adopted_docs


async def run_sync(args: argparse.Namespace) -> int:
    repo_root = Path(args.repo_root).resolve()
    raw_root = (repo_root / args.raw_dir).resolve()
    toc_file_path = (repo_root / args.toc_file).resolve()
    runtime_dir = repo_root / ".sync_runtime"
    enc_path = repo_root / args.state_file
    wal_path = repo_root / args.wal_file
    books_filter = (
        {x.strip().lower() for x in args.books.split(",") if x.strip()}
        if args.books
        else None
    )

    default_space_id = args.override_space or os.environ.get("FEISHU_SPACE_ID", "").strip()
    archive_node_token = args.override_archive or os.environ.get("FEISHU_ARCHIVE_NODE_TOKEN", "").strip()

    rules_cfg = load_rules(repo_root)
    feishu_raw = rules_cfg.get("feishu") or {}
    feishu_rules = TargetRules(feishu_raw)
    book_targets = feishu_raw.get("book_targets") or {}

    if not default_space_id and not book_targets:
        raise RuntimeError("缺少环境变量 FEISHU_SPACE_ID（或在 sync_rules.json 的 feishu.book_targets 中配置目标库）")

    max_docs = int(os.environ.get("MAX_DOCS_PER_RUN", str(args.max_docs)))
    init_conc = int(os.environ.get("FEISHU_INIT_CONCURRENCY", "5"))
    max_conc = int(os.environ.get("FEISHU_MAX_CONCURRENCY", "18"))

    wal = EncryptedStateWAL(enc_path=enc_path, wal_path=wal_path)
    stop_event = asyncio.Event()

    def _handle_signal(signum: int) -> None:
        print(f"\n[sync_feishu] 捕获信号 {signum}，正在优雅停止并加密归并 WAL...", file=sys.stderr)
        stop_event.set()

    loop = asyncio.get_running_loop()
    for sig in (signal.SIGINT, signal.SIGTERM):
        try:
            loop.add_signal_handler(sig, _handle_signal, sig)
        except NotImplementedError:
            pass

    folders, docs_by_key, flagged = load_doc_inventory(
        repo_root,
        raw_root,
        toc_file_path,
        feishu_rules,
        book_targets,
        default_space_id,
        archive_node_token,
        books_filter=books_filter,
        override_space=args.override_space,
        override_parent=args.override_parent,
        override_archive=args.override_archive,
    )
    if args.adopt_existing:
        auth = FeishuAuthManager()
        limiter = AIMDLimiter(initial=init_conc, minimum=1, maximum=max_conc)
        try:
            async with httpx.AsyncClient(
                http2=True, limits=httpx.Limits(max_connections=30, max_keepalive_connections=20)
            ) as client:
                wiki = FeishuWikiClient(auth, client, limiter, default_space_id, archive_node_token)
                await auth.ensure_token(client)
                await adopt_existing_nodes(wiki, wal, folders, docs_by_key)
            return 0
        finally:
            wal.compact()
    if flagged:
        runtime_dir.mkdir(parents=True, exist_ok=True)
        (runtime_dir / "flagged_feishu.json").write_text(
            json.dumps({"count": len(flagged), "flagged": flagged}, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )
        print(f"[sync_feishu] 敏感扫描标记 {len(flagged)} 篇（清单: .sync_runtime/flagged_feishu.json；私有镜像默认照常同步）。")

    changed_docs: list[dict[str, Any]] = []
    for rel_path, meta in sorted(docs_by_key.items()):
        raw_bytes = meta["src_path"].read_bytes()
        content_hash = _sha256_bytes(raw_bytes)
        prev = wal.get_doc(rel_path)
        if prev and prev.get("content_hash") == content_hash and prev.get("feishu_node_token"):
            continue
        item = dict(meta)
        item["content_hash"] = content_hash
        item["raw_text"] = raw_bytes.decode("utf-8", errors="replace")
        item["old_node_token"] = prev.get("feishu_node_token", "") if prev else ""
        changed_docs.append(item)

    if not changed_docs:
        print(f"[sync_feishu] 共检测 {len(docs_by_key)} 篇飞书口径文档，0 篇变更，跳过同步。")
        wal.compact()
        return 0

    if max_docs > 0 and len(changed_docs) > max_docs:
        changed_docs.sort(key=lambda d: (d["depth"], d["rel_path"]))
        print(f"[sync_feishu] 待同步 {len(changed_docs)} 篇，受 MAX_DOCS_PER_RUN={max_docs} 限制，本轮处理前 {max_docs} 篇。")
        changed_docs = changed_docs[:max_docs]

    folder_map = {f["key"]: f for f in folders}
    needed_folder_keys: set[str] = set()
    for d in changed_docs:
        pk = d.get("parent_key", "")
        seen: set[str] = set()
        while pk and pk.startswith("folder:") and pk in folder_map and pk not in seen:
            seen.add(pk)
            needed_folder_keys.add(pk)
            pk = folder_map[pk].get("parent_key", "")

    auth = FeishuAuthManager()
    limiter = AIMDLimiter(initial=init_conc, minimum=1, maximum=max_conc)
    errors: list[str] = []
    tmpdir_obj = tempfile.TemporaryDirectory(prefix="yuque_feishu_")
    tmpdir = Path(tmpdir_obj.name)

    try:
        t0 = time.monotonic()
        pandoc_jobs: list[tuple[str, str, str]] = []
        doc_upload_plan: dict[str, tuple[Path, str]] = {}
        skipped_pandoc = 0

        for d in changed_docs:
            md_path: Path = d["src_path"]
            if has_local_images(d["raw_text"]):
                if not shutil.which("pandoc"):
                    raise RuntimeError("检测到文档包含本地图片，但未安装 pandoc！")
                out_docx = tmpdir / f"{d['content_hash'][:16]}.docx"
                res_paths = os.pathsep.join([str(md_path.parent), str(raw_root)])
                pandoc_jobs.append((str(md_path), str(out_docx), res_paths))
                doc_upload_plan[d["rel_path"]] = (out_docx, "docx")
            else:
                doc_upload_plan[d["rel_path"]] = (md_path, "md")
                skipped_pandoc += 1

        if pandoc_jobs:
            workers = max(1, min(os.cpu_count() or 2, len(pandoc_jobs)))
            print(f"[Stage 1] {skipped_pandoc} 篇纯文本跳过 Pandoc；{len(pandoc_jobs)} 篇含图文档使用 {workers} 核并行打包 .docx...")
            with concurrent.futures.ProcessPoolExecutor(max_workers=workers) as pool:
                future_to_doc = {pool.submit(_pandoc_worker, job): job[0] for job in pandoc_jobs}
                src_to_rel = {str(d["src_path"]): d["rel_path"] for d in changed_docs}
                for fut in concurrent.futures.as_completed(future_to_doc):
                    src = future_to_doc[fut]
                    try:
                        fut.result()
                    except Exception as exc:
                        rel = src_to_rel.get(src, Path(src).name)
                        errors.append(f"Stage1({rel}): {exc}")
                        doc_upload_plan.pop(rel, None)
        else:
            print(f"[Stage 1] 全部 {skipped_pandoc} 篇均为纯文本，零耗时跳过 Pandoc。")

        active_docs = [d for d in changed_docs if d["rel_path"] in doc_upload_plan]
        if not active_docs:
            raise RuntimeError("全部变更文档均在 Stage 1 转换失败: " + "; ".join(errors[:3]))

        async with httpx.AsyncClient(
            http2=True, limits=httpx.Limits(max_connections=30, max_keepalive_connections=20)
        ) as client:
            wiki = FeishuWikiClient(auth, client, limiter, default_space_id, archive_node_token)
            await auth.ensure_token(client)

            print(f"[Stage 2] 异步并发上传并投递 {len(active_docs)} 个飞书导入任务（鉴权模式: {auth.auth_mode}）...")
            pending_tickets: dict[str, dict[str, Any]] = {}

            async def upload_and_submit(d: dict[str, Any]) -> None:
                if stop_event.is_set():
                    return
                rel = d["rel_path"]
                file_path, ext = doc_upload_plan[rel]
                safe_name = f"{re.sub(r'[^A-Za-z0-9_.-]+', '_', Path(rel).stem)[:40]}_{d['content_hash'][:6]}.{ext}"
                try:
                    file_token = await wiki.upload_for_import(file_path, safe_name, ext)
                    ticket = await wiki.create_import_task(file_token, ext, d["title"])
                    pending_tickets[ticket] = d
                except Exception as exc:
                    errors.append(f"Stage2({rel}): {exc}")

            await asyncio.gather(*[upload_and_submit(d) for d in active_docs])

            print(f"[Stage 3] 非阻塞轮询 {len(pending_tickets)} 个导入任务...")
            imported_objs: dict[str, str] = {}
            poll_delay = 0.5
            deadline = time.monotonic() + 300.0
            remaining = dict(pending_tickets)

            while remaining and not stop_event.is_set() and time.monotonic() < deadline:
                items = list(remaining.items())

                async def poll_one(ticket: str, doc: dict[str, Any]) -> tuple[str, str, Optional[str], Optional[str]]:
                    try:
                        res = await wiki.get_import_task(ticket)
                    except Exception as exc:
                        return ticket, doc["rel_path"], None, str(exc)
                    status = res.get("job_status")
                    if status == 0 and res.get("token"):
                        return ticket, doc["rel_path"], str(res["token"]), None
                    if status in (1, 2, None):
                        return ticket, doc["rel_path"], None, None
                    return ticket, doc["rel_path"], None, f"job_status={status} {res.get('job_error_msg', '')}"

                batch_results = await asyncio.gather(*[poll_one(tk, doc) for tk, doc in items])
                for ticket, rel, obj_token, err in batch_results:
                    if obj_token:
                        imported_objs[rel] = obj_token
                        remaining.pop(ticket, None)
                    elif err:
                        errors.append(f"Stage3({rel}): {err}")
                        remaining.pop(ticket, None)

                if remaining:
                    await asyncio.sleep(poll_delay)
                    poll_delay = min(2.0, poll_delay * 1.3)

            for tk, doc in remaining.items():
                errors.append(f"Stage3({doc['rel_path']}): 轮询超时/中断 ticket={tk}")

            print(f"[Stage 4] 按树深度 BFS 并发挂载（就绪文档 {len(imported_objs)} 篇）...")
            folders_by_depth: dict[int, list[dict[str, Any]]] = defaultdict(list)
            for fk in needed_folder_keys:
                f_info = folder_map[fk]
                folders_by_depth[int(f_info.get("depth", 0))].append(f_info)

            for depth in sorted(folders_by_depth.keys()):
                if stop_event.is_set():
                    break
                to_create = [f for f in folders_by_depth[depth] if not wal.get_folder(f["key"])]

                async def create_one_folder(f_info: dict[str, Any]) -> None:
                    space_id = f_info["space_id"]
                    if not space_id:
                        errors.append(f"Folder({f_info['key']}): 未配置目标 space_id")
                        return
                    pk = f_info.get("parent_key", "")
                    parent_tok = f_info.get("root_parent_token", "")
                    if pk:
                        p_rec = wal.get_folder(pk) or wal.get_doc(pk)
                        parent_tok = p_rec.get("feishu_node_token", "") if p_rec else ""
                        if not parent_tok:
                            errors.append(f"Folder({f_info['key']}): 父目录节点尚未就绪 ({pk})，已跳过")
                            return
                    try:
                        created = await wiki.create_folder_node(space_id, f_info["title"], parent_tok)
                        wal.record_folder(
                            f_info["key"],
                            {
                                "feishu_node_token": created["node_token"],
                                "feishu_obj_token": created["obj_token"],
                                "space_id": space_id,
                                "title": f_info["title"],
                                "updated_at": _utc_now_iso(),
                            },
                        )
                    except Exception as exc:
                        errors.append(f"Folder({f_info['key']}): {exc}")

                if to_create:
                    await asyncio.gather(*[create_one_folder(f) for f in to_create])

            docs_by_depth: dict[int, list[dict[str, Any]]] = defaultdict(list)
            for d in active_docs:
                if d["rel_path"] in imported_objs:
                    docs_by_depth[int(d["depth"])].append(d)

            synced_count = 0
            for depth in sorted(docs_by_depth.keys()):
                if stop_event.is_set():
                    break

                async def mount_one_doc(d: dict[str, Any]) -> None:
                    nonlocal synced_count
                    if stop_event.is_set():
                        return
                    rel = d["rel_path"]
                    space_id = d["space_id"]
                    if not space_id:
                        errors.append(f"Stage4({rel}): 未配置目标 space_id")
                        return
                    obj_token = imported_objs[rel]
                    pk = d.get("parent_key", "")
                    parent_tok = d.get("root_parent_token", "")
                    if pk:
                        p_rec = wal.get_doc(pk) or wal.get_folder(pk)
                        parent_tok = p_rec.get("feishu_node_token", "") if p_rec else ""
                        if not parent_tok:
                            errors.append(f"Stage4({rel}): 父节点尚未就绪 ({pk})，已跳过以防错挂根目录")
                            return

                    try:
                        wiki_tok, move_task_id = await wiki.move_doc_to_wiki(space_id, obj_token, parent_tok)
                        new_node_token = wiki_tok if wiki_tok else await wiki.wait_move_task(move_task_id)  # type: ignore[arg-type]

                        old_tok = d.get("old_node_token", "")
                        if old_tok:
                            await wiki.protect_parent_and_archive(
                                space_id, old_tok, new_node_token, archive_node_token=d.get("archive_node_token", "")
                            )

                        wal.record_doc(
                            rel,
                            {
                                "content_hash": d["content_hash"],
                                "yuque_updated_at": d.get("yuque_updated_at", ""),
                                "space_id": space_id,
                                "feishu_node_token": new_node_token,
                                "feishu_obj_token": obj_token,
                                "title": d["title"],
                                "updated_at": _utc_now_iso(),
                            },
                        )
                        synced_count += 1
                    except Exception as exc:
                        errors.append(f"Stage4({rel}): {exc}")

                await asyncio.gather(*[mount_one_doc(d) for d in docs_by_depth[depth]])

        elapsed = time.monotonic() - t0
        print(
            f"[sync_feishu] 本轮完成：成功 {synced_count}/{len(changed_docs)} 篇，"
            f"失败 {len(errors)} 项，耗时 {elapsed:.2f}s，最终 AIMD 窗口={limiter.window}。"
        )
        if errors:
            for e in errors[:15]:
                print(f"  [失败] {e}", file=sys.stderr)
            return 1
        return 0
    finally:
        wal.compact()
        tmpdir_obj.cleanup()


def main() -> int:
    parser = argparse.ArgumentParser(description="飞书知识库异步四级流水线同步脚本（加密状态版）")
    parser.add_argument("--repo-root", default=".", help="仓库根目录")
    parser.add_argument("--state-file", default=DEFAULT_ENC_STATE_FILE, help="加密状态文件相对路径")
    parser.add_argument("--wal-file", default=DEFAULT_WAL_FILE, help="本地 WAL 日志相对路径")
    parser.add_argument("--max-docs", type=int, default=0, help="单次最多同步篇数（0 表示不限制）")
    parser.add_argument("--raw-dir", default=RAW_SUBDIR, help="原始 Markdown 目录（相对仓库根）")
    parser.add_argument("--toc-file", default=TOC_FULL_FILE, help="全量 TOC JSON 文件（相对仓库根）")
    parser.add_argument("--books", default="", help="仅处理指定知识库（逗号分隔名称或 slug）")
    parser.add_argument("--override-space", default="", help="测试用：强制写入指定 space_id")
    parser.add_argument("--override-parent", default="", help="测试用：强制挂载到指定父 node_token")
    parser.add_argument("--override-archive", default="", help="测试用：强制归档到指定 node_token")
    parser.add_argument("--adopt-existing", action="store_true", help="只读认领现有飞书空间内已有节点并写入加密状态（防重复导入）")
    args = parser.parse_args()

    try:
        return asyncio.run(run_sync(args))
    except Exception as exc:
        print(f"[sync_feishu] 致命错误: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
