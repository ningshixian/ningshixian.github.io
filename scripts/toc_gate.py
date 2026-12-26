#!/usr/bin/env python3
"""
语雀元数据前置门控、三级分流增量拉取与双口径公开脱敏导出器（v3 + 护栏融合版）。

工作流程：
1. 支持 --discover-books（或 YUQUE_BOOK_URL=auto）只读发现账号下全部语雀知识库。
2. 所有原始语雀文档严格落地到 .sync_runtime/yuque_raw/（已 .gitignore，私有原文绝不进入公开仓库 docs/）。
3. 抓取 /api/docs 同时记录 yuque_created_at（创建年份，用于按年筛选与时间逆序排序）和 yuque_updated_at。
4. 拉取后自动运行 content_preprocess（公式双反斜杠清洗、KaTeX 兼容、WebP/TIF 转 PNG、[yuqueinline] 清理）。
5. 全量 TOC 快照加密存入 sync_state.enc（via EncryptedStateWAL），明文运行态写入 .sync_runtime/toc_full.json。
6. 调用 sync_rules.export_public_docs 仅将符合 sync_rules.json github 口径且未命中敏感扫描的子集导出至 docs/，
   并立即执行 scrub_keywords 与语雀链接硬门禁。
"""

from __future__ import annotations

import argparse
import asyncio
import hashlib
import json
import mimetypes
import os
import posixpath
import re
import shutil
import subprocess
import sys
import urllib.parse
from pathlib import Path
from typing import Any, Optional

import aiofiles
import httpx

SCRIPT_DIR = Path(__file__).resolve().parent
if str(SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPT_DIR))

from content_preprocess import preprocess_directory_images, preprocess_markdown
from state_store import EncryptedStateWAL
from sync_rules import TargetRules, export_public_docs, load_rules

USER_AGENT = (
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
    "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
)

INVALID_FILENAME_RE = re.compile(r'[\\/:*?"<>|\x00-\x1f]')
APPDATA_ENCODED_RE = re.compile(
    r'window\.appData\s*=\s*JSON\.parse\(decodeURIComponent\("([^"]+)"\)\)'
)
APPDATA_RAW_RE = re.compile(r"window\.appData\s*=\s*(\{.*?\});\s*</script>", re.S)
MD_IMAGE_RE = re.compile(r"!\[([^\]]*)\]\((https?://[^)\s]+)(?:\s+\"[^\"]*\")?\)")
HTML_IMAGE_RE = re.compile(r'(<img\b[^>]*\bsrc=["\'])(https?://[^"\']+)(["\'])', re.I)
YUQUE_ANCHOR_RE = re.compile(r'<a\s+name="[^"]*">\s*</a>', re.I)

EXIT_NO_CHANGES_LOCAL = 10
RAW_SUBDIR = ".sync_runtime/yuque_raw"


class YuqueGateError(RuntimeError):
    """语雀门控或拉取异常（含 Cookie 过期）。"""


def redact(text: str, token: str) -> str:
    return text.replace(token, "<yuque_cookie>") if token else text


def sanitize_name(name: str, fallback: str = "untitled") -> str:
    cleaned = INVALID_FILENAME_RE.sub("_", (name or "").strip())
    cleaned = re.sub(r"\s+", " ", cleaned).strip(" .")
    if not cleaned:
        return fallback
    return cleaned[:100]


def parse_book_urls(raw: str) -> list[str]:
    parts = re.split(r"[\r\n,;]+", raw or "")
    urls = []
    for p in parts:
        u = p.strip().rstrip("/")
        if u and u.lower() != "auto":
            urls.append(u.split("?")[0].split("#")[0].rstrip("/"))
    return urls


def extract_namespace_from_url(book_url: str) -> tuple[str, str]:
    parsed = urllib.parse.urlparse(book_url)
    segments = [s for s in parsed.path.split("/") if s]
    if len(segments) < 2:
        raise YuqueGateError(f"无法从语雀知识库 URL 解析 namespace: {book_url}")
    return f"{segments[0]}/{segments[1]}", segments[1]


def extract_app_data(html: str) -> dict[str, Any]:
    m = APPDATA_ENCODED_RE.search(html)
    if m:
        decoded = urllib.parse.unquote(m.group(1))
        return json.loads(decoded)
    m2 = APPDATA_RAW_RE.search(html)
    if m2:
        return json.loads(m2.group(1))
    if "passport" in html.lower() or "登录语雀" in html:
        raise YuqueGateError("语雀返回登录页面，请检查 _yuque_session (YUQUE_TOKEN) 是否已过期或未填写。")
    raise YuqueGateError("未在语雀页面中找到 window.appData，可能是页面结构变化或 Cookie 失效。")


def build_headers(yuque_token: str) -> dict[str, str]:
    headers = {
        "User-Agent": USER_AGENT,
        "Referer": "https://www.yuque.com/",
        "Accept": "text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8",
        "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
    }
    if yuque_token:
        headers["Cookie"] = f"_yuque_session={yuque_token}"
    return headers


def load_json_if_exists(path: Path, default: Any) -> Any:
    if not path.exists():
        return default
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        return default


def write_text_if_changed(path: Path, content: str) -> bool:
    path.parent.mkdir(parents=True, exist_ok=True)
    if path.exists():
        try:
            if path.read_text(encoding="utf-8") == content:
                return False
        except Exception:
            pass
    tmp = path.with_suffix(path.suffix + f".tmp.{os.getpid()}")
    tmp.write_text(content, encoding="utf-8")
    os.replace(tmp, path)
    return True


async def discover_yuque_books(client: httpx.AsyncClient, yuque_token: str) -> list[dict[str, Any]]:
    """通过语雀内部 API 只读发现账号下全部知识库。"""
    if not yuque_token:
        raise YuqueGateError("使用 --discover-books 或 YUQUE_BOOK_URL=auto 必须先设置环境变量 YUQUE_TOKEN（_yuque_session）。")
    resp = await client.get(
        "https://www.yuque.com/api/books",
        headers=build_headers(yuque_token),
        follow_redirects=True,
    )
    if resp.status_code in (401, 403):
        raise YuqueGateError(f"查询语雀知识库列表返回 HTTP {resp.status_code}，请更新 _yuque_session Cookie。")
    try:
        body = resp.json()
    except Exception as exc:
        raise YuqueGateError("语雀 /api/books 返回非 JSON（Cookie 失效或被风控）。") from exc
    raw_books = body.get("data") if isinstance(body, dict) else body
    if not isinstance(raw_books, list):
        raise YuqueGateError("语雀 /api/books 响应格式异常。")

    out: list[dict[str, Any]] = []
    for b in raw_books:
        ns = str(b.get("namespace") or "").strip()
        slug = str(b.get("slug") or "").strip()
        user_login = str((b.get("user") or {}).get("login") or "").strip()
        if not ns and user_login and slug:
            ns = f"{user_login}/{slug}"
        url = f"https://www.yuque.com/{ns}" if ns else ""
        out.append(
            {
                "id": b.get("id"),
                "name": str(b.get("name") or slug).strip(),
                "slug": slug,
                "namespace": ns,
                "docs_count": int(b.get("items_count") or b.get("docs_count") or 0),
                "url": url,
            }
        )
    return out


def build_toc_entries(
    book_url: str,
    book_data: dict[str, Any],
    docs_meta_by_slug: dict[str, dict[str, Any]],
    docs_meta_by_id: dict[str, dict[str, Any]],
) -> list[dict[str, Any]]:
    namespace, book_slug = extract_namespace_from_url(book_url)
    book_name = sanitize_name(book_data.get("name") or book_slug, fallback=book_slug)
    toc_raw = book_data.get("toc") or []

    by_uuid: dict[str, dict[str, Any]] = {}
    for node in toc_raw:
        uuid = node.get("uuid")
        if uuid:
            by_uuid[uuid] = node

    root_prefix = book_name or book_slug
    sibling_used_names: dict[str, set[str]] = {}
    node_rel_dir: dict[str, str] = {}
    node_key_map: dict[str, str] = {}
    entries: list[dict[str, Any]] = []

    def resolve_unique_name(parent_key: str, base_title: str, slug_or_id: str) -> str:
        used = sibling_used_names.setdefault(parent_key, set())
        candidate = sanitize_name(base_title, fallback=slug_or_id or "doc")
        if candidate.lower() in used:
            suffix = sanitize_name(slug_or_id[-6:], fallback="dup")
            candidate = f"{candidate}_{suffix}"
        counter = 2
        final = candidate
        while final.lower() in used:
            final = f"{candidate}_{counter}"
            counter += 1
        used.add(final.lower())
        return final

    def get_ancestors(node: dict[str, Any]) -> list[str]:
        chain: list[str] = []
        seen = set()
        parent_uuid = node.get("parent_uuid") or ""
        while parent_uuid and parent_uuid in by_uuid and parent_uuid not in seen:
            seen.add(parent_uuid)
            chain.append(parent_uuid)
            parent_uuid = by_uuid[parent_uuid].get("parent_uuid") or ""
        chain.reverse()
        return chain

    indexed_nodes = [(idx, n) for idx, n in enumerate(toc_raw)]
    indexed_nodes.sort(key=lambda pair: (len(get_ancestors(pair[1])), pair[0]))
    for order_idx, node in indexed_nodes:
        ntype = str(node.get("type") or "").upper()
        if ntype not in ("DOC", "TITLE"):
            continue
        uuid = str(node.get("uuid") or f"idx_{order_idx}")
        parent_uuid = str(node.get("parent_uuid") or "")
        doc_id = str(node.get("id") or node.get("doc_id") or "")
        slug = str(node.get("url") or node.get("slug") or "")
        title = str(node.get("title") or slug or "未命名文档").strip()

        meta = docs_meta_by_id.get(doc_id) or docs_meta_by_slug.get(slug) or {}
        if meta:
            doc_id = str(meta.get("id") or doc_id)
            slug = str(meta.get("slug") or slug)
            title = str(meta.get("title") or title).strip()

        created_at = str(
            meta.get("created_at")
            or meta.get("first_published_at")
            or node.get("created_at")
            or ""
        )[:10]
        updated_at = str(
            meta.get("content_updated_at")
            or meta.get("updated_at")
            or node.get("content_updated_at")
            or node.get("updated_at")
            or ""
        )

        parent_rel_dir = node_rel_dir.get(parent_uuid, root_prefix) if parent_uuid else root_prefix
        parent_key = node_key_map.get(parent_uuid, f"folder:{root_prefix}" if not parent_uuid else "")
        depth = len(get_ancestors(node)) + 1

        safe_name = resolve_unique_name(parent_key or root_prefix, title, slug or uuid)
        is_doc = (ntype == "DOC" and bool(slug))
        has_children = bool(node.get("child_uuid")) or any(
            str(n.get("parent_uuid") or "") == uuid for n in toc_raw
        )

        if is_doc:
            raw_rel = posixpath.join(parent_rel_dir, f"{safe_name}.md")
            rel_md = posixpath.join("docs", raw_rel)
            node_key = rel_md
            child_dir = posixpath.join(parent_rel_dir, safe_name)
        else:
            raw_rel = ""
            rel_md = ""
            child_dir = posixpath.join(parent_rel_dir, safe_name)
            node_key = f"folder:{child_dir}"

        node_rel_dir[uuid] = child_dir
        node_key_map[uuid] = node_key

        entries.append(
            {
                "order": order_idx,
                "key": node_key,
                "node_kind": "doc" if is_doc else "folder",
                "title": title,
                "raw_rel_path": raw_rel,
                "rel_path": rel_md,
                "folder_rel_path": child_dir if (not is_doc or has_children) else "",
                "parent_key": parent_key,
                "parent_uuid": parent_uuid,
                "uuid": uuid,
                "depth": depth,
                "has_children": has_children,
                "book_url": book_url,
                "book_id": str(book_data.get("id") or ""),
                "book_name": book_name,
                "namespace": namespace,
                "slug": slug,
                "doc_id": doc_id,
                "yuque_created_at": created_at,
                "yuque_updated_at": updated_at,
            }
        )

    root_entry = {
        "order": -1,
        "key": f"folder:{root_prefix}",
        "node_kind": "folder",
        "title": book_name,
        "raw_rel_path": "",
        "rel_path": "",
        "folder_rel_path": root_prefix,
        "parent_key": "",
        "parent_uuid": "",
        "uuid": f"root_{book_slug}",
        "depth": 0,
        "has_children": bool(entries),
        "book_url": book_url,
        "book_id": str(book_data.get("id") or ""),
        "book_name": book_name,
        "namespace": namespace,
        "slug": book_slug,
        "doc_id": "",
        "yuque_created_at": "",
        "yuque_updated_at": "",
    }
    return [root_entry] + entries


async def fetch_book_toc(
    client: httpx.AsyncClient,
    book_url: str,
    yuque_token: str,
) -> list[dict[str, Any]]:
    resp = await client.get(book_url, headers=build_headers(yuque_token), follow_redirects=False)
    if resp.status_code in (401, 403):
        raise YuqueGateError(f"访问语雀知识库返回 HTTP {resp.status_code}，请更新 _yuque_session Cookie: {book_url}")
    if resp.status_code in (301, 302, 303, 307, 308):
        loc = resp.headers.get("location", "")
        if "login" in loc.lower():
            raise YuqueGateError(f"访问语雀知识库被重定向至登录页，Cookie 可能已过期: {book_url}")
        resp = await client.get(
            urllib.parse.urljoin(book_url, loc),
            headers=build_headers(yuque_token),
            follow_redirects=True,
        )
    if resp.status_code >= 400:
        raise YuqueGateError(f"拉取语雀知识库首页失败 HTTP {resp.status_code}: {book_url}")

    app_data = extract_app_data(resp.text)
    book_data = app_data.get("book") or {}
    book_id = book_data.get("id")
    if not book_id:
        raise YuqueGateError(f"window.appData 中未找到 book.id: {book_url}")

    docs_by_slug: dict[str, dict[str, Any]] = {}
    docs_by_id: dict[str, dict[str, Any]] = {}
    parsed = urllib.parse.urlparse(book_url)
    base_origin = f"{parsed.scheme}://{parsed.netloc}"
    offset = 0
    limit = 200
    while True:
        api_url = f"{base_origin}/api/docs?book_id={book_id}&limit={limit}&offset={offset}"
        api_resp = await client.get(api_url, headers=build_headers(yuque_token), follow_redirects=True)
        if api_resp.status_code in (401, 403):
            raise YuqueGateError(f"访问语雀文档列表接口返回 HTTP {api_resp.status_code}，请检查 Cookie。")
        if api_resp.status_code != 200:
            print(f"[toc_gate] 提示: {api_url} 返回 HTTP {api_resp.status_code}，仅使用 appData.toc。", file=sys.stderr)
            break
        try:
            body = api_resp.json()
        except Exception:
            break
        data_list = body.get("data") if isinstance(body, dict) else None
        if not isinstance(data_list, list) or not data_list:
            break
        for doc in data_list:
            if doc.get("slug"):
                docs_by_slug[str(doc["slug"])] = doc
            if doc.get("id") is not None:
                docs_by_id[str(doc["id"])] = doc
        if len(data_list) < limit:
            break
        offset += limit
        if offset > 5000:
            break

    return build_toc_entries(book_url, book_data, docs_by_slug, docs_by_id)


def guess_image_ext(url: str, content_type: str) -> str:
    clean_url = url.split("?")[0].split("#")[0]
    ext = posixpath.splitext(clean_url)[1].lower()
    if ext in (".png", ".jpg", ".jpeg", ".gif", ".webp", ".tif", ".tiff", ".svg", ".bmp", ".avif"):
        return ext
    ct = (content_type or "").split(";")[0].strip().lower()
    guessed = mimetypes.guess_extension(ct) or ""
    if guessed == ".jpe":
        return ".jpg"
    if guessed in (".png", ".jpg", ".jpeg", ".gif", ".webp", ".tif", ".tiff", ".svg", ".bmp", ".avif"):
        return guessed
    return ".png"


TRUSTED_IMG_HOSTS = ("nlark.com", "yuque.com")


async def download_image(
    client: httpx.AsyncClient,
    img_url: str,
    img_dir: Path,
    yuque_token: str,
    sem: asyncio.Semaphore,
    dead_hosts: Optional[dict[str, int]] = None,
) -> Optional[Path]:
    url_hash = hashlib.sha256(img_url.encode("utf-8")).hexdigest()[:16]
    existing = list(img_dir.glob(f"{url_hash}.*"))
    if existing and existing[0].stat().st_size > 0:
        return existing[0]

    host = urllib.parse.urlparse(img_url).netloc.lower()
    is_trusted = any(h in host for h in TRUSTED_IMG_HOSTS)
    if dead_hosts is not None and not is_trusted and dead_hosts.get(host, 0) >= 5:
        return None

    headers = {"User-Agent": USER_AGENT, "Referer": "https://www.yuque.com/"}
    if yuque_token and "yuque.com" in host:
        headers["Cookie"] = f"_yuque_session={yuque_token}"

    timeout = httpx.Timeout(8.0, connect=5.0)
    async with sem:
        for attempt in range(2):
            try:
                resp = await client.get(img_url, headers=headers, follow_redirects=True, timeout=timeout)
                if resp.status_code == 200 and resp.content:
                    ext = guess_image_ext(img_url, resp.headers.get("content-type", ""))
                    target = img_dir / f"{url_hash}{ext}"
                    img_dir.mkdir(parents=True, exist_ok=True)
                    async with aiofiles.open(target, "wb") as f:
                        await f.write(resp.content)
                    return target
                if resp.status_code in (429, 500, 502, 503, 504):
                    if attempt == 0:
                        await asyncio.sleep(0.4)
                        continue
                if dead_hosts is not None and not is_trusted:
                    dead_hosts[host] = dead_hosts.get(host, 0) + 1
                print(f"[toc_gate] 警告: 图片下载失败 HTTP {resp.status_code} ({host})", file=sys.stderr)
                return None
            except Exception as exc:
                if dead_hosts is not None and not is_trusted:
                    dead_hosts[host] = dead_hosts.get(host, 0) + 1
                if attempt == 0 and (dead_hosts is None or is_trusted or dead_hosts.get(host, 0) < 5):
                    await asyncio.sleep(0.3)
                    continue
                print(f"[toc_gate] 警告: 图片下载异常: {type(exc).__name__} ({host})", file=sys.stderr)
                return None
    return None


async def fetch_single_doc_markdown(
    client: httpx.AsyncClient,
    entry: dict[str, Any],
    yuque_token: str,
) -> str:
    parsed = urllib.parse.urlparse(entry["book_url"])
    base_origin = f"{parsed.scheme}://{parsed.netloc}"
    namespace = entry["namespace"]
    slug = entry["slug"]
    book_id = entry["book_id"]

    md_url = (
        f"{base_origin}/{namespace}/{slug}/markdown"
        "?attachment=true&latexcode=true&anchor=false&linebreak=false"
    )
    resp = await client.get(md_url, headers=build_headers(yuque_token), follow_redirects=False, timeout=30.0)
    if resp.status_code in (401, 403):
        raise YuqueGateError(f"拉取文档返回 HTTP {resp.status_code}，请检查 Cookie: {namespace}/{slug}")
    if resp.status_code == 200:
        ctype = (resp.headers.get("content-type") or "").lower()
        text = resp.text
        if "text/html" not in ctype and not text.lstrip().startswith("<!DOCTYPE html"):
            return text

    api_url = f"{base_origin}/api/docs/{slug}?book_id={book_id}"
    api_resp = await client.get(api_url, headers=build_headers(yuque_token), follow_redirects=True, timeout=30.0)
    if api_resp.status_code == 200:
        try:
            body = api_resp.json().get("data") or {}
            md = body.get("body_markdown") or body.get("body") or ""
            if md:
                return md
        except Exception:
            pass
    raise YuqueGateError(
        f"无法拉取文档 Markdown（HTTP {resp.status_code} / 兜底 {api_resp.status_code}）: {namespace}/{slug}"
    )


async def direct_pull_docs(
    client: httpx.AsyncClient,
    changed_entries: list[dict[str, Any]],
    yuque_token: str,
    raw_root: Path,
) -> list[str]:
    doc_sem = asyncio.Semaphore(12)
    img_sem = asyncio.Semaphore(24)
    dead_hosts: dict[str, int] = {}
    written_paths: list[str] = []

    async def process_one(entry: dict[str, Any]) -> None:
        async with doc_sem:
            raw_md = await fetch_single_doc_markdown(client, entry, yuque_token)

        cleaned_md = YUQUE_ANCHOR_RE.sub("", raw_md)
        cleaned_md, _ = preprocess_markdown(cleaned_md, strip_bold=False)
        raw_rel = entry["raw_rel_path"]
        doc_path = raw_root / raw_rel
        img_dir = raw_root / entry["book_name"] / "img"

        remote_urls = set()
        for m in MD_IMAGE_RE.finditer(cleaned_md):
            remote_urls.add(m.group(2))
        for m in HTML_IMAGE_RE.finditer(cleaned_md):
            remote_urls.add(m.group(2))

        url_to_rel: dict[str, str] = {}
        if remote_urls:
            results = await asyncio.gather(
                *[download_image(client, u, img_dir, yuque_token, img_sem, dead_hosts=dead_hosts) for u in remote_urls]
            )
            doc_dir_posix = posixpath.dirname(raw_rel)
            for u, local_file in zip(remote_urls, results):
                if local_file is not None:
                    local_posix = local_file.relative_to(raw_root).as_posix()
                    rel = posixpath.relpath(local_posix, start=doc_dir_posix)
                    if not rel.startswith("."):
                        rel = f"./{rel}"
                    url_to_rel[u] = rel

        if url_to_rel:
            cleaned_md = MD_IMAGE_RE.sub(
                lambda m: f"![{m.group(1)}]({url_to_rel.get(m.group(2), m.group(2))})",
                cleaned_md,
            )
            cleaned_md = HTML_IMAGE_RE.sub(
                lambda m: f"{m.group(1)}{url_to_rel.get(m.group(2), m.group(2))}{m.group(3)}",
                cleaned_md,
            )

        stripped = cleaned_md.lstrip()
        if entry["title"] and not stripped.startswith("# ") and not stripped.startswith("---\n"):
            cleaned_md = f"# {entry['title']}\n\n{cleaned_md}"

        write_text_if_changed(doc_path, cleaned_md)
        written_paths.append(raw_rel)

    await asyncio.gather(*[process_one(e) for e in changed_entries])
    return written_paths


def run_yuque_dl_fallback(book_urls: list[str], yuque_token: str, raw_root: Path) -> None:
    npx_cmd = shutil.which("npx")
    if not npx_cmd:
        raise YuqueGateError("未找到 npx，无法回退调用 yuque-dl；请安装 Node.js 或使用 --direct-only。")
    raw_root.mkdir(parents=True, exist_ok=True)
    for url in book_urls:
        cmd = [npx_cmd, "--no-install", "yuque-dl", url, "-d", str(raw_root), "--incremental"]
        if yuque_token:
            cmd.extend(["-t", yuque_token])
        print(f"[toc_gate] 大批量/首次拉取，调用 yuque-dl -> {RAW_SUBDIR}: {redact(' '.join(cmd), yuque_token)}")
        res = subprocess.run(cmd, check=False)
        if res.returncode != 0:
            raise YuqueGateError(f"yuque-dl 执行失败 (exit={res.returncode})，请检查 _yuque_session Cookie。")


def reconcile_yuque_dl_paths(entries: list[dict[str, Any]], raw_root: Path) -> None:
    md_files = [
        p.relative_to(raw_root).as_posix()
        for p in raw_root.rglob("*.md")
        if p.name != "index.md" and "attachments" not in p.parts
    ]
    by_norm_stem: dict[str, list[str]] = {}
    for rel in md_files:
        stem = Path(rel).stem.strip().lower()
        by_norm_stem.setdefault(stem, []).append(rel)

    old_to_new_key: dict[str, str] = {}
    for entry in entries:
        if entry["node_kind"] != "doc":
            continue
        if (raw_root / entry["raw_rel_path"]).exists():
            continue
        safe_title = sanitize_name(entry["title"]).lower()
        candidates = by_norm_stem.get(safe_title) or by_norm_stem.get(entry["title"].strip().lower()) or []
        chosen = None
        if len(candidates) == 1:
            chosen = candidates[0]
        elif len(candidates) > 1:
            matched = [c for c in candidates if entry["book_name"] in c]
            chosen = matched[0] if matched else candidates[0]
        if chosen:
            old_key = entry["key"]
            entry["raw_rel_path"] = chosen
            entry["rel_path"] = posixpath.join("docs", chosen)
            entry["key"] = entry["rel_path"]
            old_to_new_key[old_key] = entry["key"]

    if old_to_new_key:
        for entry in entries:
            pk = entry.get("parent_key", "")
            if pk in old_to_new_key:
                entry["parent_key"] = old_to_new_key[pk]


def set_github_output(key: str, value: str) -> None:
    gh_out = os.environ.get("GITHUB_OUTPUT")
    if gh_out:
        with open(gh_out, "a", encoding="utf-8") as f:
            f.write(f"{key}={value}\n")


async def async_main(args: argparse.Namespace) -> int:
    repo_root = Path(args.repo_root).resolve()
    runtime_dir = repo_root / ".sync_runtime"
    raw_root = repo_root / RAW_SUBDIR
    toc_full_path = runtime_dir / "toc_full.json"
    changed_manifest_path = runtime_dir / "changed_docs.json"
    yuque_token = os.environ.get("YUQUE_TOKEN", "").strip()

    async with httpx.AsyncClient(
        http2=True,
        timeout=httpx.Timeout(20.0, connect=10.0),
        limits=httpx.Limits(max_connections=40, max_keepalive_connections=20),
    ) as client:
        if args.discover_books:
            books = await discover_yuque_books(client, yuque_token)
            print(f"\n语雀账号下共发现 {len(books)} 个知识库：")
            for b in books:
                print(f"  - {b['name']} | slug={b['slug']} | 篇数={b['docs_count']} | {b['url']}")
            print("\n提示：cookie 用完请退出语雀重新登录以轮换旧 _yuque_session。")
            return 0

        raw_book_env = os.environ.get("YUQUE_BOOK_URL", "").strip()
        book_urls = parse_book_urls(raw_book_env)
        if not book_urls:
            if raw_book_env.lower() == "auto":
                discovered = await discover_yuque_books(client, yuque_token)
                rules_cfg = load_rules(repo_root)
                feishu_rules = TargetRules(rules_cfg.get("feishu"))
                github_rules = TargetRules(rules_cfg.get("github"))
                book_urls = [
                    b["url"]
                    for b in discovered
                    if b.get("url")
                    and (
                        feishu_rules.book_included(b["name"], b["slug"])
                        or github_rules.book_included(b["name"], b["slug"])
                    )
                ]
                print(f"[toc_gate] 自动发现并按 sync_rules.json 过滤，待巡检 {len(book_urls)} 个知识库。")
            else:
                raise YuqueGateError("缺少环境变量 YUQUE_BOOK_URL（支持逗号分隔 URL 或 auto）")

        state_wal = EncryptedStateWAL(
            enc_path=repo_root / "sync_state.enc",
            wal_path=runtime_dir / "sync_state.wal.jsonl",
        )
        prev_toc = state_wal.get_toc_snapshot() or load_json_if_exists(toc_full_path, {})
        prev_entries_by_id: dict[str, dict[str, Any]] = {}
        for item in prev_toc.get("entries", []):
            if item.get("node_kind") == "doc":
                uid = f"{item.get('namespace')}:{item.get('doc_id') or item.get('slug')}"
                prev_entries_by_id[uid] = item

        all_entries: list[dict[str, Any]] = []
        toc_lists = await asyncio.gather(*[fetch_book_toc(client, u, yuque_token) for u in book_urls])
        for lst in toc_lists:
            all_entries.extend(lst)

        doc_entries = [e for e in all_entries if e["node_kind"] == "doc"]
        changed_entries: list[dict[str, Any]] = []

        for entry in doc_entries:
            uid = f"{entry['namespace']}:{entry['doc_id'] or entry['slug']}"
            prev = prev_entries_by_id.get(uid)
            raw_file = raw_root / entry["raw_rel_path"]
            if not raw_file.exists() and prev and prev.get("raw_rel_path"):
                prev_file = raw_root / prev["raw_rel_path"]
                if prev_file.exists():
                    entry["raw_rel_path"] = prev["raw_rel_path"]
                    entry["rel_path"] = prev["rel_path"]
                    entry["key"] = prev["rel_path"]
                    raw_file = prev_file

            state_rec = state_wal.get_doc(entry["rel_path"]) or {}
            is_changed = False
            if not raw_file.exists():
                is_changed = True
            elif prev is None:
                if args.resume and raw_file.stat().st_size > 0:
                    is_changed = False
                else:
                    is_changed = True
            elif entry["yuque_updated_at"] and entry["yuque_updated_at"] != prev.get("yuque_updated_at"):
                is_changed = True
            elif (
                entry["yuque_updated_at"]
                and state_rec.get("yuque_updated_at")
                and entry["yuque_updated_at"] != state_rec.get("yuque_updated_at")
            ):
                is_changed = True
            elif entry["title"] != prev.get("title") or entry["parent_uuid"] != prev.get("parent_uuid"):
                is_changed = True

            if is_changed:
                changed_entries.append(entry)

        prev_sig = [(e.get("key"), e.get("title"), e.get("parent_key")) for e in prev_toc.get("entries", [])]
        curr_sig = [(e.get("key"), e.get("title"), e.get("parent_key")) for e in all_entries]
        structure_changed = (prev_sig != curr_sig)

        if not changed_entries and not structure_changed and not args.force_yuque_dl:
            print(f"[toc_gate] 门控通过：共巡检 {len(doc_entries)} 篇文档，0 篇变更。")
            set_github_output("has_changes", "false")
            set_github_output("changed_count", "0")
            runtime_dir.mkdir(parents=True, exist_ok=True)
            changed_manifest_path.write_text(json.dumps({"changed": [], "count": 0}), encoding="utf-8")
            return EXIT_NO_CHANGES_LOCAL if args.local_exit_on_empty else 0

        print(
            f"[toc_gate] 检测到变更：{len(changed_entries)} 篇文档变更"
            f"（结构变化={structure_changed}），总文档 {len(doc_entries)} 篇。"
        )

        is_first_run = (not prev_toc) and (len(state_wal.all_docs()) == 0)
        direct_limit = int(os.environ.get("TOC_DIRECT_LIMIT", str(args.direct_limit)))

        if args.direct_only or (
            not args.force_yuque_dl and not is_first_run and len(changed_entries) <= direct_limit
        ):
            if changed_entries:
                print(f"[toc_gate] 走快速通道：asyncio + httpx (HTTP/2) 并发直拉 {len(changed_entries)} 篇 -> {RAW_SUBDIR}")
                await direct_pull_docs(client, changed_entries, yuque_token, raw_root)
        else:
            run_yuque_dl_fallback(book_urls, yuque_token, raw_root)
            reconcile_yuque_dl_paths(all_entries, raw_root)
            # 对 yuque-dl 产物补做一遍公式/占位符预处理
            for e in doc_entries:
                p = raw_root / e["raw_rel_path"]
                if p.exists():
                    orig = p.read_text(encoding="utf-8", errors="replace")
                    cleaned, _ = preprocess_markdown(orig, strip_bold=False)
                    if cleaned != orig:
                        write_text_if_changed(p, cleaned)

        # 统一执行 WebP/TIF -> PNG 转码并同步更新引用
        img_stats = preprocess_directory_images(raw_root)
        if img_stats:
            print(f"[toc_gate] 图片预处理统计: {img_stats}")

        toc_payload = {"version": 2, "books": book_urls, "entries": all_entries}
        runtime_dir.mkdir(parents=True, exist_ok=True)
        write_text_if_changed(toc_full_path, json.dumps(toc_payload, ensure_ascii=False, indent=2) + "\n")

        # 加密保存全量 TOC 快照到 sync_state.enc（不泄露私有标题到公开仓库）
        compact_snapshot = {
            "entries": [
                {
                    "key": e["key"],
                    "node_kind": e["node_kind"],
                    "title": e["title"],
                    "rel_path": e["rel_path"],
                    "raw_rel_path": e["raw_rel_path"],
                    "parent_key": e["parent_key"],
                    "parent_uuid": e["parent_uuid"],
                    "namespace": e["namespace"],
                    "doc_id": e["doc_id"],
                    "slug": e["slug"],
                    "yuque_created_at": e.get("yuque_created_at", ""),
                    "yuque_updated_at": e.get("yuque_updated_at", ""),
                }
                for e in all_entries
            ]
        }
        state_wal.set_toc_snapshot(compact_snapshot)
        state_wal.compact()

        # 双口径隔离导出公开子集至 docs/ + 脱敏硬门禁
        rules_cfg = load_rules(repo_root)
        pub_stats = export_public_docs(repo_root, raw_root, all_entries, rules_cfg)
        print(
            f"[toc_gate] 公开子集导出完成：上站 {pub_stats['included']} 篇，"
            f"规则排除 {pub_stats['excluded']} 篇，敏感拦截 {pub_stats['flagged']} 篇，"
            f"新写 {pub_stats['md_written']} 篇，图片拷贝 {pub_stats['assets_copied']} 张，"
            f"清理旧文件 {pub_stats['removed_files']} 个（脱敏硬门禁已通过）。"
        )

        changed_manifest_path.write_text(
            json.dumps(
                {
                    "changed": [e["rel_path"] for e in changed_entries],
                    "count": len(changed_entries),
                    "structure_changed": structure_changed,
                },
                ensure_ascii=False,
                indent=2,
            )
            + "\n",
            encoding="utf-8",
        )
        set_github_output("has_changes", "true")
        set_github_output("changed_count", str(len(changed_entries)))
        return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="语雀 TOC 元数据门控、并发增量拉取与双口径导出")
    parser.add_argument("--repo-root", default=".", help="仓库根目录")
    parser.add_argument("--direct-limit", type=int, default=20, help="走 asyncio 直拉的最大变更文档数")
    parser.add_argument("--direct-only", action="store_true", help="强制全程使用 Python asyncio 直拉")
    parser.add_argument("--force-yuque-dl", action="store_true", help="强制回退调用 yuque-dl")
    parser.add_argument("--discover-books", action="store_true", help="只读列出语雀账号下全部知识库")
    parser.add_argument("--resume", action="store_true", help="断点续拉：跳过 .sync_runtime/yuque_raw 中已存在的非空文档")
    parser.add_argument(
        "--local-exit-on-empty",
        action="store_true",
        help="无变更时返回退出码 10（供 local_sync.sh 快速跳过后续构建）",
    )
    args = parser.parse_args()

    try:
        return asyncio.run(async_main(args))
    except Exception as exc:
        print(f"[toc_gate] 错误: {exc}", file=sys.stderr)
        set_github_output("has_changes", "false")
        return 1


if __name__ == "__main__":
    sys.exit(main())
