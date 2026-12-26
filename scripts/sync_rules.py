#!/usr/bin/env python3
"""
双口径同步规则引擎与公开仓库脱敏硬门禁（融合自 yuque-to-feishu/y2f/rules.py、publish.py 与 SYNC-RULES.md）。

核心职责：
1. 同一语雀源，两套口径：
   - feishu（私有全量镜像）：排除 日常经验/job，敏感命中只出清单不拦。
   - github（公开脱敏子集）：按库、年份、指定白名单标题、排除标题与 8 类敏感正则过滤。
2. 将公开子集安全导出至 docs/（保护未变更文件 mtime，自动改写/剥离语雀链接，仅拷贝公开文档引用的本地图片）。
3. 脱敏硬门禁（assert_public_clean）：扫描 docs/（及可选构建产物 dist/）中的 scrub_keywords 与残留 yuque.com 链接；
   任一命中直接抛出 PublicGateError（CLI 返回非零退出码），中止构建与推送。
"""

from __future__ import annotations

import argparse
import html
import json
import os
import re
import sys
import urllib.parse
from pathlib import Path
from typing import Any, Optional

RULES_FILENAME = "sync_rules.json"

SENSITIVE_PATTERNS: list[tuple[str, re.Pattern[str]]] = [
    ("手机号", re.compile(r"(?<![\dA-Za-z_])1[3-9]\d{9}(?![\dA-Za-z_])")),
    ("邮箱", re.compile(r"[\w.+-]+@[\w-]+\.[\w.]+")),
    ("身份证号", re.compile(r"(?<![\dA-Za-z_])\d{17}[\dXx](?![\dA-Za-z_])")),
    ("求职备考", re.compile(r"求职|离职|备考|面试经验|面经|投递简历|跳槽")),
    ("代理/VPN", re.compile(r"科学上网|梯子|翻墙|Clash|Proxifier|VPN\s*配置|代理配置", re.I)),
    ("内网飞书链接", re.compile(r"https?://[\w.-]*\.feishu\.cn/\S+")),
    (
        "疑似凭据",
        re.compile(r"(api[_-]?key|secret|password|passwd|token)\s*[:=]\s*['\"]?[\w\-]{16,}", re.I),
    ),
    ("家庭住址", re.compile(r"(住址|家庭地址|收货地址)\s*[:：]")),
]

FENCE_RE = re.compile(r"^\s{0,3}(`{3,}|~{3,})")
MD_LINK_RE = re.compile(r"(!?)\[([^\]]*)\]\(([^)\s]+)(?:\s+\"[^\"]*\")?\)")
HTML_IMG_RE = re.compile(r'(<img\b[^>]*\bsrc=["\'])([^"\']+)(["\'])', re.I)
BARE_YUQUE_URL_RE = re.compile(r"https?://(?:www\.)?yuque\.com/[^\s)<>\"']+", re.I)
HTML_CODE_BLOCK_RE = re.compile(r"<pre\b[^>]*>.*?</pre>|<code\b[^>]*>.*?</code>", re.I | re.S)


class PublicGateError(RuntimeError):
    """公开仓库脱敏硬门禁命中违规内容。"""


def _norm(s: str) -> str:
    return (s or "").strip().lower()


def load_rules(repo_root: Path) -> dict[str, Any]:
    path = repo_root / RULES_FILENAME
    if not path.exists():
        raise FileNotFoundError(f"未找到同步规则文件: {path}")
    return json.loads(path.read_text(encoding="utf-8"))


class TargetRules:
    """单目标过滤与脱敏规则。"""

    def __init__(self, raw: Optional[dict[str, Any]] = None):
        raw = raw or {}
        inc = raw.get("include_books", "all")
        self.include_books_all = (inc == "all")
        self.include_books = {_norm(x) for x in inc} if isinstance(inc, list) else set()
        self.exclude_books = {_norm(x) for x in (raw.get("exclude_books") or [])}
        self.book_years: dict[str, dict[str, Any]] = {
            _norm(k): v for k, v in (raw.get("book_years") or {}).items() if isinstance(v, dict)
        }
        self.book_only_titles: dict[str, set[str]] = {
            _norm(k): {str(t).strip() for t in v}
            for k, v in (raw.get("book_only_titles") or {}).items()
            if isinstance(v, list)
        }
        self.exclude_titles = {str(t).strip() for t in (raw.get("exclude_titles") or []) if str(t).strip()}
        self.exclude_title_contains = [str(k) for k in (raw.get("exclude_title_contains") or []) if str(k)]
        self.include_titles = {str(t).strip() for t in (raw.get("include_titles") or []) if str(t).strip()}
        self.exclude_flagged = bool(raw.get("exclude_flagged", True))
        self.scrub_keywords = [str(k) for k in (raw.get("scrub_keywords") or []) if str(k)]
        self.block_yuque_links = bool(raw.get("block_yuque_links", False))
        self.sort_order = str(raw.get("sort_order") or "").strip()

    def _book_keys(self, book_name: str, book_slug: str = "") -> set[str]:
        return {k for k in (_norm(book_name), _norm(book_slug)) if k}

    def book_included(self, book_name: str, book_slug: str = "") -> bool:
        keys = self._book_keys(book_name, book_slug)
        if keys & self.exclude_books:
            return False
        if self.include_books_all:
            return True
        return bool(keys & self.include_books)

    def doc_included(
        self,
        book_name: str,
        title: str,
        created_date: Optional[str] = None,
        book_slug: str = "",
    ) -> bool:
        t = (title or "").strip()
        if t in self.include_titles:
            return True
        if not self.book_included(book_name, book_slug):
            return False
        if t in self.exclude_titles:
            return False
        if any(k in t for k in self.exclude_title_contains):
            return False

        keys = self._book_keys(book_name, book_slug)
        for bk in keys:
            allowed_titles = self.book_only_titles.get(bk)
            if allowed_titles is not None and t not in allowed_titles:
                return False

        for bk in keys:
            yf = self.book_years.get(bk)
            if yf and created_date and len(created_date) >= 4 and created_date[:4].isdigit():
                year = int(created_date[:4])
                if "only_year" in yf and year != int(yf["only_year"]):
                    return False
                if "since_year" in yf and year < int(yf["since_year"]):
                    return False
        return True


def sensitive_scan(title: str, text: str) -> list[tuple[str, str]]:
    """
    8 类敏感内容扫描，返回 [(类别, 脱敏截断位置说明)]。
    """
    hits: list[tuple[str, str]] = []
    combined = f"{title or ''}\n{text or ''}"
    for cat, pat in SENSITIVE_PATTERNS:
        m = pat.search(combined)
        if m:
            matched = m.group(0)
            if cat in ("手机号", "身份证号", "疑似凭据", "邮箱"):
                masked = f"{matched[:3]}***{matched[-2:]}" if len(matched) > 6 else "***"
            else:
                masked = matched[:16]
            hits.append((cat, f"命中特征[{masked}]"))
    return hits


def _to_vitepress_link(rel_path: str) -> str:
    without_docs = rel_path.replace("docs/", "", 1)
    if without_docs.lower().endswith(".md"):
        without_docs = without_docs[:-3]
    encoded = "/".join(urllib.parse.quote(seg) for seg in without_docs.split("/"))
    return f"/{encoded}"


def strip_yuque_font_tags(md_text: str) -> str:
    """跳过代码块，将语雀高亮 <font background-color> 转为 <mark>，移除其余 <font> 冗余标签。"""
    lines = md_text.splitlines()
    out: list[str] = []
    in_fence = False
    fence_char = ""
    fence_len = 0
    for line in lines:
        fm = FENCE_RE.match(line)
        if fm:
            marker = fm.group(1)
            if not in_fence:
                in_fence = True
                fence_char = marker[0]
                fence_len = len(marker)
            elif marker[0] == fence_char and len(marker) >= fence_len and line[fm.end() :].strip() == "":
                in_fence = False
            out.append(line)
            continue
        if in_fence:
            out.append(line)
            continue
        chunks = re.split(r"(`[^`\n]+`)", line)
        for idx in range(0, len(chunks), 2):
            # 仅对不含 Markdown 链接边界的纯文本背景色 font 转 <mark>，避免交错标签炸 Vue 编译
            seg = re.sub(
                r"<font[^>]*background-color:[^>]*>([^<>\[\]]*)</font>",
                r"<mark>\1</mark>",
                chunks[idx],
                flags=re.I,
            )
            seg = re.sub(r"</?font[^>]*>", "", seg, flags=re.I)
            chunks[idx] = seg
        out.append("".join(chunks))
    result = "\n".join(out)
    if md_text.endswith("\n"):
        result += "\n"
    return result


def rewrite_yuque_links(md_text: str, slug_to_vitepress_link: dict[str, str]) -> str:
    """
    跳过代码块，改写/剥离正文中的语雀链接。
    """
    lines = md_text.splitlines()
    out: list[str] = []
    in_fence = False
    fence_char = ""
    fence_len = 0

    for line in lines:
        fm = FENCE_RE.match(line)
        if fm:
            marker = fm.group(1)
            if not in_fence:
                in_fence = True
                fence_char = marker[0]
                fence_len = len(marker)
            elif marker[0] == fence_char and len(marker) >= fence_len and line[fm.end() :].strip() == "":
                in_fence = False
            out.append(line)
            continue
        if in_fence:
            out.append(line)
            continue

        def _repl_md_link(m: re.Match[str]) -> str:
            bang, label, url = m.group(1), m.group(2), m.group(3)
            if bang == "!" or "yuque.com" not in url.lower():
                return m.group(0)
            slug = url.split("?")[0].split("#")[0].rstrip("/").rsplit("/", 1)[-1]
            target = slug_to_vitepress_link.get(slug)
            return f"[{label}]({target})" if target else label

        chunks = re.split(r"(`[^`\n]+`)", line)
        for idx in range(0, len(chunks), 2):
            seg = MD_LINK_RE.sub(_repl_md_link, chunks[idx])
            if "yuque.com" in seg.lower():
                seg = BARE_YUQUE_URL_RE.sub("[已移除外部语雀链接]", seg)
            chunks[idx] = seg
        out.append("".join(chunks))

    result = "\n".join(out)
    if md_text.endswith("\n"):
        result += "\n"
    return result


def _strip_code_from_md(text: str) -> str:
    lines = text.splitlines()
    out: list[str] = []
    in_fence = False
    fence_char = ""
    fence_len = 0
    for line in lines:
        fm = FENCE_RE.match(line)
        if fm:
            marker = fm.group(1)
            if not in_fence:
                in_fence = True
                fence_char = marker[0]
                fence_len = len(marker)
            elif marker[0] == fence_char and len(marker) >= fence_len and line[fm.end() :].strip() == "":
                in_fence = False
            continue
        if not in_fence:
            out.append(re.sub(r"`[^`\n]+`", "", line))
    return "\n".join(out)


def _strip_code_from_html(text: str) -> str:
    cleaned = HTML_CODE_BLOCK_RE.sub(" ", text)
    return html.unescape(cleaned)


def assert_public_clean(repo_root: Path, github_rules: TargetRules, check_dist: bool = False) -> dict[str, int]:
    """
    脱敏硬门禁：任一公开 Markdown 或构建产物 HTML 命中 scrub_keywords 或残留 yuque.com 链接立即抛错。
    """
    docs_dir = repo_root / "docs"
    violations: list[str] = []
    scanned_md = 0
    scanned_html = 0

    if docs_dir.exists():
        for md_file in sorted(docs_dir.rglob("*.md")):
            if ".vitepress" in md_file.parts or "node_modules" in md_file.parts:
                continue
            rel = md_file.relative_to(repo_root).as_posix()
            if rel == "docs/index.md":
                continue
            content = md_file.read_text(encoding="utf-8", errors="replace")
            scanned_md += 1
            for kw in github_rules.scrub_keywords:
                if kw and kw in content:
                    violations.append(f"{rel}: 命中脱敏禁用词「{kw}」")
            if github_rules.block_yuque_links:
                stripped = _strip_code_from_md(content)
                if "yuque.com" in stripped.lower():
                    violations.append(f"{rel}: 残留语雀链接 (yuque.com)")

    if check_dist:
        dist_dir = docs_dir / ".vitepress" / "dist"
        if not dist_dir.exists():
            raise PublicGateError(f"未找到 VitePress 构建产物目录: {dist_dir}")
        for html_file in sorted(dist_dir.rglob("*.html")):
            rel = html_file.relative_to(repo_root).as_posix()
            raw = html_file.read_text(encoding="utf-8", errors="replace")
            scanned_html += 1
            for kw in github_rules.scrub_keywords:
                if kw and kw in raw:
                    violations.append(f"{rel}: 构建产物命中脱敏禁用词「{kw}」")
            if github_rules.block_yuque_links:
                stripped = _strip_code_from_html(raw)
                if "yuque.com" in stripped.lower():
                    violations.append(f"{rel}: 构建产物残留语雀链接 (yuque.com)")

    if violations:
        detail = "\n  - ".join(violations[:20])
        suffix = f"\n  （共 {len(violations)} 处违规）" if len(violations) > 20 else ""
        raise PublicGateError(f"公开仓库脱敏硬门禁未通过，已中止构建/推送：\n  - {detail}{suffix}")

    return {"scanned_md": scanned_md, "scanned_html": scanned_html}


def _write_text_if_changed(path: Path, content: str) -> bool:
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


def _copy_file_if_changed(src: Path, dst: Path) -> bool:
    dst.parent.mkdir(parents=True, exist_ok=True)
    raw = src.read_bytes()
    if dst.exists():
        try:
            if dst.read_bytes() == raw:
                return False
        except Exception:
            pass
    tmp = dst.with_suffix(dst.suffix + f".tmp.{os.getpid()}")
    tmp.write_bytes(raw)
    os.replace(tmp, dst)
    return True


def _collect_local_images(md_text: str, raw_doc_dir: Path, raw_root: Path) -> list[tuple[Path, Path]]:
    pairs: list[tuple[Path, Path]] = []
    seen: set[Path] = set()
    img_only_re = re.compile(r"!\[[^\]]*\]\(([^)\s]+)(?:\s+\"[^\"]*\")?\)")
    for pat in (img_only_re, HTML_IMG_RE):
        for m in pat.finditer(md_text):
            ref = urllib.parse.unquote(m.group(1) if pat is img_only_re else m.group(2)).strip("<>").strip()
            if not ref or ref.lower().startswith(("http://", "https://", "data:", "//")):
                continue
            clean = ref.split("?")[0].split("#")[0]
            src = (raw_doc_dir / clean).resolve()
            try:
                rel_from_raw = src.relative_to(raw_root.resolve())
            except ValueError:
                continue
            if src.exists() and src.is_file() and src not in seen:
                seen.add(src)
                pairs.append((src, rel_from_raw))
    return pairs


def export_public_docs(
    repo_root: Path,
    raw_root: Path,
    full_entries: list[dict[str, Any]],
    rules_cfg: dict[str, Any],
) -> dict[str, Any]:
    """
    从 .sync_runtime/yuque_raw 导出通过 github 规则且未命中敏感扫描的公开子集至 docs/。
    """
    github_rules = TargetRules(rules_cfg.get("github"))
    docs_dir = repo_root / "docs"
    runtime_dir = repo_root / ".sync_runtime"
    runtime_dir.mkdir(parents=True, exist_ok=True)

    included_docs: list[dict[str, Any]] = []
    excluded_docs: list[dict[str, str]] = []
    flagged_docs: list[dict[str, Any]] = []

    for entry in full_entries:
        if entry.get("node_kind") != "doc":
            continue
        raw_rel = entry.get("raw_rel_path") or entry.get("rel_path", "").replace("docs/", "", 1)
        src_path = raw_root / raw_rel
        if not src_path.exists():
            continue
        text = src_path.read_text(encoding="utf-8", errors="replace")
        book_name = entry.get("book_name", "")
        book_slug = entry.get("namespace", "").split("/", 1)[-1] if entry.get("namespace") else ""
        title = entry.get("title", "")
        created_at = entry.get("yuque_created_at", "")

        if not github_rules.doc_included(book_name, title, created_date=created_at, book_slug=book_slug):
            excluded_docs.append({"book": book_name, "title": title, "reason": "rule_filter"})
            continue

        hits = sensitive_scan(title, text)
        if hits:
            flagged_docs.append(
                {
                    "book": book_name,
                    "title": title,
                    "slug": entry.get("slug", ""),
                    "created_at": created_at,
                    "hits": [{"category": c, "evidence": e} for c, e in hits],
                }
            )
            if github_rules.exclude_flagged:
                continue

        included_docs.append(entry)

    (runtime_dir / "flagged_github.json").write_text(
        json.dumps({"count": len(flagged_docs), "flagged": flagged_docs}, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    (runtime_dir / "public_filter_report.json").write_text(
        json.dumps(
            {
                "included_count": len(included_docs),
                "excluded_count": len(excluded_docs),
                "flagged_count": len(flagged_docs),
                "undated_included": sum(1 for e in included_docs if not e.get("yuque_created_at")),
            },
            ensure_ascii=False,
            indent=2,
        )
        + "\n",
        encoding="utf-8",
    )

    if github_rules.sort_order == "created_desc":
        dated = sorted([e for e in included_docs if e.get("yuque_created_at")], key=lambda e: e["yuque_created_at"], reverse=True)
        undated = [e for e in included_docs if not e.get("yuque_created_at")]
        included_docs = []
        for idx, e in enumerate(dated + undated):
            item = dict(e)
            item["order"] = idx
            included_docs.append(item)

    slug_to_link: dict[str, str] = {}
    for e in included_docs:
        if e.get("slug") and e.get("rel_path"):
            slug_to_link[str(e["slug"])] = _to_vitepress_link(e["rel_path"])

    expected_md_paths: set[Path] = set()
    expected_asset_paths: set[Path] = set()
    md_written = 0
    assets_copied = 0

    for e in included_docs:
        raw_rel = e.get("raw_rel_path") or e.get("rel_path", "").replace("docs/", "", 1)
        src_md = raw_root / raw_rel
        dst_md = repo_root / e["rel_path"]
        raw_text = src_md.read_text(encoding="utf-8", errors="replace")
        rewritten = strip_yuque_font_tags(rewrite_yuque_links(raw_text, slug_to_link))
        if _write_text_if_changed(dst_md, rewritten):
            md_written += 1
        expected_md_paths.add(dst_md.resolve())

        for src_img, rel_from_raw in _collect_local_images(raw_text, src_md.parent, raw_root):
            dst_img = (docs_dir / rel_from_raw).resolve()
            if _copy_file_if_changed(src_img, dst_img):
                assets_copied += 1
            expected_asset_paths.add(dst_img)

    removed_files = 0
    if docs_dir.exists():
        for p in sorted(docs_dir.rglob("*"), reverse=True):
            if ".vitepress" in p.parts or "node_modules" in p.parts or p.name.startswith("."):
                continue
            if p.is_file():
                resolved = p.resolve()
                if p.relative_to(docs_dir).as_posix() == "index.md":
                    continue
                if p.suffix.lower() == ".md":
                    if resolved not in expected_md_paths:
                        p.unlink(missing_ok=True)
                        removed_files += 1
                else:
                    if resolved not in expected_asset_paths:
                        p.unlink(missing_ok=True)
                        removed_files += 1
            elif p.is_dir():
                try:
                    if not any(p.iterdir()):
                        p.rmdir()
                except OSError:
                    pass

    included_keys = {e["key"] for e in included_docs}
    included_order = {e["key"]: e.get("order", 0) for e in included_docs}
    needed_folder_keys: set[str] = set()
    by_key = {e["key"]: e for e in full_entries}
    for e in included_docs:
        pk = e.get("parent_key", "")
        seen: set[str] = set()
        while pk and pk in by_key and pk not in seen:
            seen.add(pk)
            if by_key[pk].get("node_kind") == "folder":
                needed_folder_keys.add(pk)
            pk = by_key[pk].get("parent_key", "")

    public_entries: list[dict[str, Any]] = []
    for e in full_entries:
        if e["key"] in needed_folder_keys or e["key"] in included_keys:
            pub_item = {k: v for k, v in e.items() if k not in ("book_url", "raw_rel_path")}
            if pub_item["key"] in included_keys and github_rules.sort_order == "created_desc":
                pub_item["order"] = included_order[pub_item["key"]]
            public_entries.append(pub_item)

    public_toc = {
        "version": 2,
        "sort_order": github_rules.sort_order,
        "entries": public_entries,
    }
    _write_text_if_changed(docs_dir / ".yuque_toc.json", json.dumps(public_toc, ensure_ascii=False, indent=2) + "\n")

    gate_stats = assert_public_clean(repo_root, github_rules, check_dist=False)

    return {
        "included": len(included_docs),
        "excluded": len(excluded_docs),
        "flagged": len(flagged_docs),
        "md_written": md_written,
        "assets_copied": assets_copied,
        "removed_files": removed_files,
        "gate": gate_stats,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="双口径同步规则与公开仓库脱敏硬门禁")
    parser.add_argument("--repo-root", default=".", help="仓库根目录")
    parser.add_argument("--assert-public", action="store_true", help="校验 docs/（及可选 dist/）不含脱敏禁用词或语雀链接")
    parser.add_argument("--dist", action="store_true", help="同时校验 docs/.vitepress/dist 构建产物")
    args = parser.parse_args()

    repo_root = Path(args.repo_root).resolve()
    try:
        rules_cfg = load_rules(repo_root)
        gh_rules = TargetRules(rules_cfg.get("github"))
        if args.assert_public:
            stats = assert_public_clean(repo_root, gh_rules, check_dist=args.dist)
            print(
                f"[sync_rules] 脱敏硬门禁通过：扫描 Markdown {stats['scanned_md']} 篇"
                + (f"，HTML {stats['scanned_html']} 页" if args.dist else "")
            )
        else:
            parser.print_help()
        return 0
    except Exception as exc:
        print(f"[sync_rules] 拦截: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
