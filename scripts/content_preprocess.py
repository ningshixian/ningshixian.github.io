#!/usr/bin/env python3
"""
语雀导出内容与公式共享预处理模块（融合自 yuque-to-feishu 的 preprocess.py 与 formula.py）。

职责：
1. Markdown 预处理（跳过 YAML frontmatter、围栏代码块与行内代码）：
   - 公式双重反斜杠清洗：$...$ 内 \\\\ → \\（如 \\\\frac → \\frac）
   - KaTeX / 飞书公式兼容修复：\\[ \\] \\( \\) 改普通括号、\\color{c}{x} → \\textcolor{c}{x}、
     去 \\label{}、行内去 \\tag{}、修尾随单反斜杠（保留双反斜杠换行）
   - 清理语雀占位残留：[yuqueinline]( → [语雀内链](、[bookmarkInline]( → [外链](、
     独立行 [hr] → ---、删除 ****
   - 开公式 $ 前补空格（前一字符非空白非 $ 时）
   - 默认保留 **text** 加粗（strip_bold=False）
2. 图片防压扁：将非 attachments/ 下的 .webp / .tif / .tiff 自动转为 .png 并同步更新引用。
3. 飞书 Docx block 级公式修复辅助函数（供 feishu_guard.py 的 verify / repair 复用）。
"""

from __future__ import annotations

import copy
import os
import re
import shutil
import subprocess
from collections import Counter
from pathlib import Path
from typing import Any, Optional

MD_IMG_REF_RE = re.compile(r"(!\[[^\]]*\]\()([^)\s]+)((?:\s+\"[^\"]*\")?\))")
HTML_IMG_REF_RE = re.compile(r'(<img\b[^>]*\bsrc=["\'])([^"\']+)(["\'])', re.I)
BOLD_RE = re.compile(r"\*\*([^*\n]{1,120})\*\*")
INLINE_FORMULA_RE = re.compile(r"(?<!\$)\$(?!\$)([^$\n]+?)(?<!\$)\$(?!\$)")
FENCE_RE = re.compile(r"^\s{0,3}(`{3,}|~{3,})")

FORMULA_RE = re.compile(r"\$([^$\n]+)\$")
KNOWN_ELEMENTS = {"text_run", "equation", "mention_user", "mention_doc", "inline_block", "reminder"}
CONVERTIBLE_EXTS = (".webp", ".tif", ".tiff")


def is_bad_equation(content: str) -> bool:
    """判定公式内容是否以孤立单反斜杠结尾（飞书会报无效公式）。"""
    s = (content or "").rstrip()
    return s.endswith("\\") and not s.endswith("\\\\")


def fix_tex(tex: str, display: bool = False) -> str:
    """语雀导出公式的已知兼容问题（GitHub/KaTeX 与飞书通用）。"""
    s = tex or ""
    s = s.replace(r"\[", "[").replace(r"\]", "]")
    s = s.replace(r"\(", "(").replace(r"\)", ")")
    s = re.sub(r"\\color(\{[^}]*\})(\{)", r"\\textcolor\1\2", s)
    s = re.sub(r"\\label\{[^}]*\}", "", s)
    if not display:
        s = re.sub(r"\\tag\*?\{[^}]*\}", "", s)
    return s


def fix_equation_content(content: str) -> str:
    """修复飞书 equation 块/元素内容：KaTeX 兼容 + 去除尾随单反斜杠。"""
    s = fix_tex((content or "").strip())
    if s.endswith("\\") and not s.endswith("\\\\"):
        s = s[:-1].rstrip()
    return s


def _add_space_before_opening_dollar(line: str) -> str:
    """仅给开公式的单个 $ 前补空格（跳过 $$ 块定界符）。"""
    out: list[str] = []
    i = 0
    in_inline_math = False
    n = len(line)
    while i < n:
        ch = line[i]
        if ch == "$" and (i + 1 < n and line[i + 1] == "$"):
            out.append("$$")
            i += 2
            continue
        if ch == "$" and (i == 0 or line[i - 1] != "\\"):
            if not in_inline_math:
                if i > 0 and not line[i - 1].isspace() and line[i - 1] != "$":
                    out.append(" ")
                in_inline_math = True
            else:
                in_inline_math = False
            out.append(ch)
            i += 1
            continue
        out.append(ch)
        i += 1
    return "".join(out)


def _process_plain_segment(seg: str, strip_bold: bool, stats: Counter[str]) -> str:
    orig = seg
    seg = seg.replace("[yuqueinline](", "[语雀内链](")
    seg = seg.replace("[bookmarkInline](", "[外链](")
    seg = seg.replace("****", "")
    if strip_bold:
        seg = BOLD_RE.sub(r"\1", seg)

    def _clean_inline_formula(match: re.Match[str]) -> str:
        inner = match.group(1).replace("\\\\", "\\")
        cleaned = fix_tex(inner, display=False)
        if cleaned != match.group(1):
            stats["formulas_fixed"] += 1
        return f"${cleaned}$"

    seg = INLINE_FORMULA_RE.sub(_clean_inline_formula, seg)
    if seg != orig:
        stats["segments_changed"] += 1
    return seg


def _process_line_outside_code(line: str, strip_bold: bool, stats: Counter[str]) -> str:
    if line.strip() == "[hr]":
        stats["hr_fixed"] += 1
        return "---"

    parts: list[str] = []
    i = 0
    buf: list[str] = []
    n = len(line)
    while i < n:
        if line[i] == "`":
            if buf:
                parts.append(_process_plain_segment("".join(buf), strip_bold, stats))
                buf.clear()
            tick_end = i
            while tick_end < n and line[tick_end] == "`":
                tick_end += 1
            ticks = line[i:tick_end]
            close_idx = line.find(ticks, tick_end)
            if close_idx != -1:
                parts.append(line[i : close_idx + len(ticks)])
                i = close_idx + len(ticks)
                continue
            parts.append(ticks)
            i = tick_end
            continue
        buf.append(line[i])
        i += 1
    if buf:
        parts.append(_process_plain_segment("".join(buf), strip_bold, stats))

    rebuilt = "".join(parts)
    if "`" not in rebuilt and "$" in rebuilt:
        spaced = _add_space_before_opening_dollar(rebuilt)
        if spaced != rebuilt:
            stats["dollar_spaces_added"] += 1
            rebuilt = spaced
    return rebuilt


def preprocess_markdown(text: str, strip_bold: bool = False) -> tuple[str, dict[str, int]]:
    """
    对 Markdown 全文做语雀兼容清洗，跳过 frontmatter、围栏代码块和行内代码。
    返回 (清洗后文本, 统计字典)。
    """
    stats: Counter[str] = Counter()
    eol = "\r\n" if "\r\n" in text else "\n"
    lines = text.splitlines()
    out: list[str] = []

    i = 0
    if lines and lines[0].strip() == "---":
        out.append(lines[0])
        i = 1
        while i < len(lines):
            out.append(lines[i])
            if lines[i].strip() in ("---", "..."):
                i += 1
                break
            i += 1

    in_fence = False
    fence_char = ""
    fence_len = 0
    in_display_math = False

    for line in lines[i:]:
        if not in_display_math:
            fm = FENCE_RE.match(line)
            if fm:
                marker = fm.group(1)
                if not in_fence:
                    in_fence = True
                    fence_char = marker[0]
                    fence_len = len(marker)
                elif (
                    marker[0] == fence_char
                    and len(marker) >= fence_len
                    and line[fm.end() :].strip() == ""
                ):
                    in_fence = False
                    fence_char = ""
                    fence_len = 0
                out.append(line)
                continue

        if in_fence:
            out.append(line)
            continue

        stripped = line.strip()
        if in_display_math:
            if "$$" in line:
                end_idx = line.find("$$")
                before = line[:end_idx]
                after = line[end_idx + 2 :]
                fixed_before = fix_tex(before, display=True)
                if fixed_before != before:
                    stats["display_formulas_fixed"] += 1
                fixed_after = _process_line_outside_code(after, strip_bold, stats) if after else ""
                out.append(f"{fixed_before}$${fixed_after}")
                in_display_math = False
            else:
                fixed = fix_tex(line, display=True)
                if fixed != line:
                    stats["display_formulas_fixed"] += 1
                out.append(fixed)
            continue

        if stripped.startswith("$$"):
            if stripped == "$$":
                in_display_math = True
                out.append(line)
                continue
            rest = stripped[2:]
            if "$$" in rest:
                end_idx = rest.find("$$")
                inner = rest[:end_idx]
                tail = rest[end_idx + 2 :]
                fixed_inner = fix_tex(inner, display=True)
                if fixed_inner != inner:
                    stats["display_formulas_fixed"] += 1
                fixed_tail = _process_line_outside_code(tail, strip_bold, stats) if tail else ""
                indent = line[: len(line) - len(line.lstrip())]
                out.append(f"{indent}$${fixed_inner}$${fixed_tail}")
                continue
            fixed_rest = fix_tex(rest, display=True)
            if fixed_rest != rest:
                stats["display_formulas_fixed"] += 1
            indent = line[: len(line) - len(line.lstrip())]
            out.append(f"{indent}$${fixed_rest}")
            in_display_math = True
            continue

        new_line = _process_line_outside_code(line, strip_bold, stats)
        if new_line != line:
            stats["lines_changed"] += 1
        out.append(new_line)

    result = eol.join(out)
    if text.endswith(("\n", "\r\n")) and not result.endswith(("\n", "\r\n")):
        result += eol
    return result, dict(stats)


def convert_image_to_png(src: Path, dst: Path) -> bool:
    """将 WebP / TIF / TIFF 转为 PNG。优先 Pillow，其次 macOS sips，最后 ImageMagick。"""
    if not src.exists():
        return False
    dst.parent.mkdir(parents=True, exist_ok=True)
    try:
        from PIL import Image

        with Image.open(src) as img:
            img.save(dst, format="PNG")
        if dst.exists() and dst.stat().st_size > 0:
            return True
    except Exception:
        pass

    for cmd in (
        ["sips", "-s", "format", "png", str(src), "--out", str(dst)],
        ["magick", str(src), str(dst)],
        ["convert", str(src), str(dst)],
    ):
        if shutil.which(cmd[0]):
            res = subprocess.run(cmd, capture_output=True, check=False)
            if res.returncode == 0 and dst.exists() and dst.stat().st_size > 0:
                return True
    return False


def rewrite_image_extensions(md_text: str, md_dir: Path) -> tuple[str, int]:
    """当同名 .png 文件已存在时，将 Markdown/HTML 中的 .webp/.tif/.tiff 引用改为 .png。"""
    fixed = 0

    def _replace_ref(ref: str) -> str:
        nonlocal fixed
        low = ref.lower()
        clean = ref.split("?")[0].split("#")[0]
        if low.startswith(("http://", "https://", "data:", "//")):
            return ref
        if clean.lower().endswith(CONVERTIBLE_EXTS):
            stem_ref = ref[: len(clean)].rsplit(".", 1)[0]
            png_ref = f"{stem_ref}.png"
            candidate = (md_dir / png_ref).resolve()
            if candidate.exists():
                fixed += 1
                return png_ref
        return ref

    out = MD_IMG_REF_RE.sub(lambda m: f"{m.group(1)}{_replace_ref(m.group(2))}{m.group(3)}", md_text)
    out = HTML_IMG_REF_RE.sub(lambda m: f"{m.group(1)}{_replace_ref(m.group(2))}{m.group(3)}", out)
    return out, fixed


def preprocess_directory_images(root_dir: Path) -> dict[str, int]:
    """扫描目录（跳过 attachments/），把 .webp/.tif/.tiff 转为 .png 并同步更新全部 .md 引用。"""
    stats: Counter[str] = Counter()
    if not root_dir.exists():
        return dict(stats)

    for dirpath, dirs, files in os.walk(root_dir):
        dirs[:] = [d for d in dirs if d not in ("attachments", ".git", "node_modules")]
        cur_dir = Path(dirpath)
        for fn in files:
            if fn.lower().endswith(CONVERTIBLE_EXTS):
                src = cur_dir / fn
                dst = src.with_suffix(".png")
                if dst.exists() and dst.stat().st_size > 0:
                    src.unlink(missing_ok=True)
                    stats["images_already_png"] += 1
                elif convert_image_to_png(src, dst):
                    src.unlink(missing_ok=True)
                    stats["images_converted"] += 1
                else:
                    stats["images_convert_failed"] += 1

    for dirpath, dirs, files in os.walk(root_dir):
        dirs[:] = [d for d in dirs if d not in ("attachments", ".git", "node_modules")]
        cur_dir = Path(dirpath)
        for fn in files:
            if not fn.endswith(".md"):
                continue
            md_path = cur_dir / fn
            original = md_path.read_text(encoding="utf-8", errors="replace")
            updated, img_refs = rewrite_image_extensions(original, cur_dir)
            if img_refs:
                stats["image_refs_fixed"] += img_refs
            if updated != original:
                tmp = md_path.with_suffix(md_path.suffix + f".tmp.{os.getpid()}")
                tmp.write_text(updated, encoding="utf-8")
                os.replace(tmp, md_path)
                stats["md_refs_updated"] += 1
    return dict(stats)


def _clean_none(v: Any) -> Any:
    if isinstance(v, dict):
        return {k: _clean_none(val) for k, val in v.items() if val is not None}
    if isinstance(v, list):
        return [_clean_none(x) for x in v]
    return v


def rebuild_elements(elements: list[Any]) -> tuple[Optional[list[dict[str, Any]]], int]:
    """
    修复一个飞书 Docx 块的 elements：
    - equation 尾随孤立单反斜杠
    - text_run 中字面残留的 $...$（带链接文本整块中止交人工）
    返回 (新 elements 或 None, 修复处数)。
    """
    out: list[dict[str, Any]] = []
    fixed = 0
    for el in elements:
        if not isinstance(el, dict):
            return None, 0
        keys = [k for k in el if k in KNOWN_ELEMENTS]
        if len(keys) != 1 or set(el.keys()) != {keys[0]} or not isinstance(el[keys[0]], dict):
            return None, 0
        k = keys[0]
        v = _clean_none(copy.deepcopy(el[k]))
        style = v.get("text_element_style")
        if k != "text_run" and isinstance(style, dict) and style.get("link") is not None:
            return None, 0
        if k == "equation":
            if is_bad_equation(v.get("content", "")):
                v["content"] = fix_equation_content(v["content"])
                fixed += 1
            out.append({k: v})
            continue
        if k != "text_run":
            out.append({k: v})
            continue
        content = v.get("content") or ""
        if not isinstance(content, str):
            return None, 0
        matches = [m for m in FORMULA_RE.finditer(content) if "\\" in m.group(1)]
        if not matches:
            if content:
                out.append({k: v})
            continue
        if isinstance(style, dict) and style.get("link") is not None:
            return None, 0
        pos = 0
        for m in matches:
            if m.start() > pos:
                seg = copy.deepcopy(v)
                seg["content"] = content[pos : m.start()]
                out.append({"text_run": seg})
            eq = fix_equation_content(m.group(1))
            if not eq:
                return None, 0
            out.append({"equation": {"content": eq}})
            fixed += 1
            pos = m.end()
        if pos < len(content):
            seg = copy.deepcopy(v)
            seg["content"] = content[pos:]
            out.append({"text_run": seg})
    if not out:
        return None, 0
    return (out, fixed) if fixed else (elements, 0)


def scan_block(block: dict[str, Any]) -> tuple[int, int]:
    """统计一个块的公式问题：(无效 equation 数, 字面残留数)。代码块(block_type=14)恒为 (0, 0)。"""
    if block.get("block_type") == 14:
        return 0, 0
    bad = 0
    literal = 0
    eq = block.get("equation")
    if isinstance(eq, dict) and is_bad_equation(eq.get("content", "")):
        bad += 1
    for val in block.values():
        if not (isinstance(val, dict) and isinstance(val.get("elements"), list)):
            continue
        for el in val["elements"]:
            if not isinstance(el, dict):
                continue
            if isinstance(el.get("equation"), dict) and is_bad_equation(el["equation"].get("content", "")):
                bad += 1
            tr = el.get("text_run")
            if isinstance(tr, dict):
                literal += sum(1 for m in FORMULA_RE.finditer(tr.get("content") or "") if "\\" in m.group(1))
    return bad, literal


def block_element_arrays(block: dict[str, Any]) -> list[list[Any]]:
    return [
        val["elements"]
        for val in block.values()
        if isinstance(val, dict) and isinstance(val.get("elements"), list)
    ]
