#!/usr/bin/env python3
"""
飞书正式知识库对账、公式修复与云盘副产品清理护栏（融合自 yuque-to-feishu/y2f/stages.py 与 feishu.py）。

已验证的飞书接口约束（切勿修改）：
- Wiki 节点分页 page_size 上限 50，Docx blocks 上限 500。
- 删除文档走 DELETE /drive/v1/files/{obj_token}?type={obj_type}（Wiki 节点 DELETE 不可用）。
- Wiki 根节点不可用删文档接口删除（1061001）。
- DELETE 网络异常结果未知（unknown），严禁盲目重试，靠复跑干跑对账。

安全原则：
- verify 只读扫描。
- repair / cleanup 默认均为干跑出清单，显式传 --yes 才会执行写/删。
- 执行前先落盘 manifest 至 .sync_runtime/manifests/。
- 正式库文档 ID（obj_token）全集永久排除在删除目标外。
- 计数异常熔断（expected_docs_total * min_formal_ratio 与 max_root_items）。
"""

from __future__ import annotations

import argparse
import collections
import datetime as dt
import json
import os
import sys
import time
import urllib.parse
from pathlib import Path
from typing import Any, Optional

import httpx

SCRIPT_DIR = Path(__file__).resolve().parent
if str(SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPT_DIR))

from content_preprocess import block_element_arrays, is_bad_equation, rebuild_elements, scan_block
from feishu_auth import FEISHU_API_BASE, FeishuAuthManager
from sync_rules import load_rules

KNOWN_TYPES = {"doc", "docx", "sheet", "bitable", "file", "folder", "mindnote", "slides"}
RATE_LIMIT_CODES = {99991400, 99991403, 99991429}


class GuardError(RuntimeError):
    """对账或清理接口异常。"""


def _stamp() -> str:
    return dt.datetime.now().strftime("%Y%m%d-%H%M%S")


def _write_manifest(repo_root: Path, stage: str, data: dict[str, Any]) -> Path:
    mdir = repo_root / ".sync_runtime" / "manifests"
    mdir.mkdir(parents=True, exist_ok=True)
    path = mdir / f"{stage}-{_stamp()}-{os.getpid()}.json"
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2, default=str) + "\n", encoding="utf-8")
    return path


class SyncFeishuGuardClient:
    """同步版轻量飞书护栏客户端（复用 FeishuAuthManager 的 tenant / user 双模式）。"""

    def __init__(self, auth: FeishuAuthManager):
        self.auth = auth
        self.token = auth.refresh_sync(force=True)["access_token"]
        self.http = httpx.Client(timeout=30.0)

    def close(self) -> None:
        self.http.close()

    def request(
        self,
        method: str,
        path: str,
        *,
        json_body: Optional[dict[str, Any]] = None,
        retry_unsafe: bool = True,
        timeout: float = 30.0,
        _refreshed: bool = False,
    ) -> dict[str, Any]:
        url = f"{FEISHU_API_BASE}{path}"
        last: dict[str, Any] = {}
        for attempt in range(4):
            headers = {"Authorization": f"Bearer {self.token}"}
            try:
                resp = self.http.request(method, url, headers=headers, json=json_body, timeout=timeout)
            except Exception as exc:
                if retry_unsafe and attempt < 3:
                    time.sleep(2 ** attempt)
                    continue
                raise GuardError(f"网络异常 {method} {path}: {exc}") from exc
            try:
                last = resp.json()
            except Exception:
                last = {"code": -resp.status_code, "msg": resp.text[:200]}

            code = last.get("code", 0)
            if retry_unsafe and attempt < 3 and (resp.status_code == 429 or code in RATE_LIMIT_CODES or resp.status_code >= 500):
                time.sleep(2 ** attempt)
                continue
            if not _refreshed and code in (99991661, 99991663, 99991664, 99991665, 99991668):
                self.token = self.auth.refresh_sync(force=True)["access_token"]
                return self.request(method, path, json_body=json_body, retry_unsafe=retry_unsafe, timeout=timeout, _refreshed=True)
            return last
        return last

    def paged(self, path: str, key: str = "items") -> list[dict[str, Any]]:
        page_size = 50 if "/wiki/" in path else 500
        out: list[dict[str, Any]] = []
        page = ""
        seen: set[str] = set()
        for _ in range(10000):
            sep = "&" if "?" in path else "?"
            params: dict[str, Any] = {"page_size": page_size}
            if page:
                params["page_token"] = page
            d = self.request("GET", f"{path}{sep}{urllib.parse.urlencode(params)}")
            if d.get("code") != 0:
                raise GuardError(f"GET {path} 失败: {d.get('code')} {d.get('msg')}")
            data = d.get("data") or {}
            out.extend(data.get(key) or [])
            if not data.get("has_more"):
                return out
            page = data.get("page_token") or data.get("next_page_token") or ""
            if not page or page in seen:
                raise GuardError(f"GET {path} 分页异常")
            seen.add(page)
        raise GuardError(f"GET {path} 分页超限")

    def collect_space_nodes(self, space_id: str, root_token: str = "") -> list[dict[str, Any]]:
        alln: list[dict[str, Any]] = []
        seen: set[str] = set()
        stack: list[tuple[str, int]] = []

        if root_token:
            d = self.request("GET", f"/wiki/v2/spaces/get_node?token={urllib.parse.quote(root_token, safe='')}")
            root = (d.get("data") or {}).get("node") or {}
            if d.get("code") != 0 or not root.get("space_id"):
                raise GuardError(f"解析 Wiki 根节点失败: {d.get('code')} {d.get('msg')}")
            space_id = str(root["space_id"])
            root = dict(root, _depth=0, _parent="")
            alln.append(root)
            seen.add(root_token)
            stack.append((root_token, 0))
        else:
            stack.append(("", 0))

        while stack:
            parent, depth = stack.pop()
            if parent:
                path = f"/wiki/v2/spaces/{space_id}/nodes?parent_node_token={urllib.parse.quote(parent, safe='')}"
            else:
                path = f"/wiki/v2/spaces/{space_id}/nodes"
            for n in self.paged(path):
                nt = n.get("node_token")
                if not nt or nt in seen:
                    continue
                seen.add(nt)
                n_copy = dict(n, _depth=depth + (1 if root_token else 0), _parent=parent)
                alln.append(n_copy)
                if n.get("has_child"):
                    stack.append((str(nt), n_copy["_depth"]))
        return alln

    def doc_blocks(self, obj_token: str) -> list[dict[str, Any]]:
        return self.paged(f"/docx/v1/documents/{urllib.parse.quote(obj_token, safe='')}/blocks")

    def drive_root_files(self) -> list[dict[str, Any]]:
        out: list[dict[str, Any]] = []
        page = ""
        seen: set[str] = set()
        while True:
            q = "/drive/v1/files?page_size=200" + (
                "&page_token=" + urllib.parse.quote(page, safe="") if page else ""
            )
            d = self.request("GET", q)
            if d.get("code") != 0:
                raise GuardError(f"列云盘根目录失败: {d.get('code')} {d.get('msg')}")
            data = d.get("data") or {}
            out.extend(data.get("files") or [])
            if not data.get("has_more"):
                return out
            page = data.get("next_page_token") or ""
            if not page or page in seen:
                raise GuardError("云盘分页异常")
            seen.add(page)

    def delete_file(self, token: str, typ: str) -> tuple[str, str]:
        path = f"/drive/v1/files/{urllib.parse.quote(token, safe='')}?type={urllib.parse.quote(typ)}"
        try:
            r = self.request("DELETE", path, retry_unsafe=False, timeout=10.0)
        except Exception as exc:
            return "unknown", f"网络异常结果未知（禁止重试）: {exc}"
        if r.get("code") == 0 and not (r.get("data") or {}).get("task_id"):
            return "ok", ""
        if r.get("code") == 0:
            return "unknown", "异步删除任务，需复跑干跑确认"
        return "fail", f"{r.get('code')} {r.get('msg', '')}"

    def patch_block_elements(self, doc: str, block: str, elements: list[dict[str, Any]]) -> tuple[bool, str]:
        r = self.request(
            "PATCH",
            f"/docx/v1/documents/{urllib.parse.quote(doc, safe='')}/blocks/{urllib.parse.quote(block, safe='')}",
            json_body={"update_text_elements": {"elements": elements}},
            retry_unsafe=False,
        )
        return r.get("code") == 0, f"{r.get('code')} {r.get('msg', '')}"


def _collect_targets(rules_cfg: dict[str, Any]) -> list[tuple[str, str, str]]:
    """返回 [(label, space_id, root_node_token)]。"""
    targets: list[tuple[str, str, str]] = []
    seen: set[tuple[str, str]] = set()
    default_space = os.environ.get("FEISHU_SPACE_ID", "").strip()
    if default_space:
        targets.append(("default", default_space, ""))
        seen.add((default_space, ""))
    book_targets = (rules_cfg.get("feishu") or {}).get("book_targets") or {}
    for label, cfg in book_targets.items():
        if not isinstance(cfg, dict):
            continue
        sp = str(cfg.get("space_id") or default_space).strip()
        rt = str(cfg.get("parent_node_token") or "").strip()
        if sp and (sp, rt) not in seen:
            targets.append((label, sp, rt))
            seen.add((sp, rt))
    return targets


def _attachments_subtree(nodes: list[dict[str, Any]]) -> list[dict[str, Any]]:
    by_parent: dict[str, list[dict[str, Any]]] = collections.defaultdict(list)
    for n in nodes:
        by_parent[n.get("_parent", "")].append(n)
    bad: list[dict[str, Any]] = []
    stack = [n for n in nodes if (n.get("title") or "").strip().lower() == "attachments"]
    seen: set[str] = set()
    while stack:
        n = stack.pop()
        nt = n.get("node_token", "")
        if nt in seen:
            continue
        seen.add(nt)
        bad.append(n)
        stack.extend(by_parent.get(nt, []))
    return sorted(bad, key=lambda n: -int(n.get("_depth", 0)))


def _circuit_break(guard_cfg: dict[str, Any], total: int, executing: bool) -> Optional[str]:
    expected = int(guard_cfg.get("expected_docs_total") or 0)
    min_ratio = float(guard_cfg.get("min_formal_ratio") or 0.5)
    if executing and expected <= 0:
        return (
            "sync_rules.json 中 guard.expected_docs_total 未填写（当前 0）："
            "缺少对账基准拒绝真执行删除/修复。请填妥预期篇数后再跑 --yes。"
        )
    if expected > 0 and total < expected * min_ratio:
        return f"正式库仅 {total} 节点，低于预期 {expected} 的 {min_ratio:.0%}，触发熔断中止。"
    if total == 0:
        return "正式库节点数为 0，触发熔断中止。"
    return None


def _collect_formal(cli: SyncFeishuGuardClient, targets: list[tuple[str, str, str]]) -> tuple[dict[str, list[dict[str, Any]]], set[str], set[str], int]:
    per_target: dict[str, list[dict[str, Any]]] = {}
    objs: set[str] = set()
    titles: set[str] = set()
    total = 0
    for label, space_id, root_tok in targets:
        nodes = cli.collect_space_nodes(space_id, root_tok)
        per_target[label] = nodes
        total += len(nodes)
        for n in nodes:
            if n.get("obj_token"):
                objs.add(str(n["obj_token"]))
            if n.get("title"):
                titles.add(str(n["title"]).strip())
        print(f"  [{label}] {len(nodes)} 节点")
    return per_target, objs, titles, total


def cmd_verify(repo_root: Path, cli: SyncFeishuGuardClient, rules_cfg: dict[str, Any], strict: bool) -> int:
    print("== verify（正式库对账 + 污染/公式只读扫描）==")
    targets = _collect_targets(rules_cfg)
    if not targets:
        raise GuardError("未配置 FEISHU_SPACE_ID 或 sync_rules.json feishu.book_targets")
    per_target, _objs, _titles, _total = _collect_formal(cli, targets)
    report: dict[str, Any] = {}
    problems = 0
    for label, nodes in per_target.items():
        pollution = _attachments_subtree(nodes)
        pol_tokens = {n["node_token"] for n in pollution}
        docs = [n for n in nodes if n.get("obj_type") == "docx" and n.get("obj_token") and n["node_token"] not in pol_tokens]
        bad_eq = 0
        literal = 0
        for n in docs:
            for blk in cli.doc_blocks(str(n["obj_token"])):
                x, y = scan_block(blk)
                bad_eq += x
                literal += y
        title_counts = collections.Counter((n.get("title") or "").strip() for n in docs)
        dups = {t: c for t, c in title_counts.items() if c > 1}
        report[label] = {
            "nodes": len(nodes),
            "docs": len(docs),
            "attachments_pollution": len(pollution),
            "invalid_equations": bad_eq,
            "literal_formulas": literal,
            "duplicate_titles": dups,
        }
        print(
            f"  [{label}] 节点={len(nodes)} 文档={len(docs)} 污染={len(pollution)} "
            f"无效公式={bad_eq} 字面残留={literal} 重名={len(dups)}"
        )
        problems += len(pollution) + bad_eq + literal
    mpath = _write_manifest(repo_root, "verify", report)
    print(f"  报告已落盘: {mpath}")
    return 1 if (strict and problems) else 0


def cmd_repair(repo_root: Path, cli: SyncFeishuGuardClient, rules_cfg: dict[str, Any], yes: bool, one: bool) -> int:
    print("== repair（公式修复 + attachments 污染清理）==" + ("" if (yes or one) else "（干跑）"))
    guard_cfg = rules_cfg.get("guard") or {}
    targets = _collect_targets(rules_cfg)
    if not targets:
        raise GuardError("未配置 FEISHU_SPACE_ID 或 sync_rules.json feishu.book_targets")
    per_target, _objs, _titles, total = _collect_formal(cli, targets)
    if msg := _circuit_break(guard_cfg, total, executing=(yes or one)):
        print(f"✗ {msg}", file=sys.stderr)
        return 2

    patch_jobs: list[dict[str, Any]] = []
    delete_jobs: list[dict[str, Any]] = []
    skipped: list[Any] = []
    for label, nodes in per_target.items():
        pollution = _attachments_subtree(nodes)
        pol_tokens = {n["node_token"] for n in pollution}
        for n in pollution:
            if int(n.get("_depth", 0)) == 0:
                continue
            delete_jobs.append(
                {
                    "target": label,
                    "title": n.get("title"),
                    "node_token": n["node_token"],
                    "obj_token": n.get("obj_token"),
                    "obj_type": n.get("obj_type"),
                    "depth": int(n.get("_depth", 0)),
                }
            )
        for n in nodes:
            if n.get("obj_type") != "docx" or not n.get("obj_token") or n["node_token"] in pol_tokens:
                continue
            for blk in cli.doc_blocks(str(n["obj_token"])):
                if blk.get("block_type") == 14:
                    continue
                if isinstance(blk.get("equation"), dict) and is_bad_equation(blk["equation"].get("content", "")):
                    skipped.append((label, n.get("title"), blk.get("block_id")))
                    continue
                arrays = block_element_arrays(blk)
                if len(arrays) != 1:
                    if any(scan_block(blk)):
                        skipped.append((label, n.get("title"), blk.get("block_id")))
                    continue
                new_els, fixed = rebuild_elements(arrays[0])
                if new_els is None and any(scan_block(blk)):
                    skipped.append((label, n.get("title"), blk.get("block_id")))
                elif fixed:
                    patch_jobs.append(
                        {
                            "target": label,
                            "title": n.get("title"),
                            "doc": n["obj_token"],
                            "block": blk["block_id"],
                            "fixed": fixed,
                            "original": arrays[0],
                            "new": new_els,
                        }
                    )

    print(f"  公式待修 {sum(j['fixed'] for j in patch_jobs)} 处 / {len(patch_jobs)} 块；污染节点待删 {len(delete_jobs)}；跳过 {len(skipped)}")
    if not (yes or one):
        mpath = _write_manifest(repo_root, "repair-dryrun", {"patch": patch_jobs, "delete": delete_jobs, "skipped": skipped})
        print(f"  干跑清单已落盘: {mpath}（未作任何修改；先 --one 验一块，确认后 --yes 全修）")
        return 0

    todo_patch = patch_jobs[:1] if one else patch_jobs
    todo_delete = [] if one else delete_jobs
    mpath = _write_manifest(repo_root, "repair", {"patch": todo_patch, "delete": todo_delete, "skipped": skipped})
    print(f"  执行清单已落盘: {mpath}")
    ok = fail = unknown = 0
    for j in todo_patch:
        good, msg = cli.patch_block_elements(str(j["doc"]), str(j["block"]), j["new"])
        if good:
            ok += 1
        else:
            fail += 1
            print(f"  修块失败《{j['title']}》: {msg}", file=sys.stderr)
            if ok == 0:
                print("  首块即失败，中止其余。", file=sys.stderr)
                break
        time.sleep(0.4)
    for j in sorted(todo_delete, key=lambda x: -x["depth"]):
        if j.get("obj_token") and j.get("obj_type") in KNOWN_TYPES:
            status, msg = cli.delete_file(str(j["obj_token"]), str(j["obj_type"]))
        else:
            status, msg = "fail", "未知类型节点"
        if status == "ok":
            ok += 1
        elif status == "unknown":
            unknown += 1
        else:
            fail += 1
            print(f"  删除失败《{j['title']}》: {msg}", file=sys.stderr)
        time.sleep(0.1)
    print(f"  结果: 成功={ok} 失败={fail} 待复查={unknown} 跳过={len(skipped)}")
    return 3 if (fail or skipped) else 0


def cmd_cleanup(repo_root: Path, cli: SyncFeishuGuardClient, rules_cfg: dict[str, Any], yes: bool) -> int:
    print("== cleanup（云盘根目录副产品对账清理）==" + ("" if yes else "（干跑）"))
    guard_cfg = rules_cfg.get("guard") or {}
    max_root_items = int(guard_cfg.get("max_root_items") or 5000)
    dup_keywords = [str(k) for k in (guard_cfg.get("duplicate_title_keywords") or []) if str(k).strip()]
    delete_all_md = bool(guard_cfg.get("delete_all_root_md", False))

    targets = _collect_targets(rules_cfg)
    if not targets:
        raise GuardError("未配置 FEISHU_SPACE_ID 或 sync_rules.json feishu.book_targets")
    _per, formal_objs, formal_titles, total = _collect_formal(cli, targets)
    print(f"  正式库共 {total} 节点，排除文档 ID 全集 {len(formal_objs)} 个（永不删除）")
    if msg := _circuit_break(guard_cfg, total, executing=yes):
        print(f"✗ {msg}", file=sys.stderr)
        return 2

    files = cli.drive_root_files()
    print(f"  云盘根目录共 {len(files)} 项")
    if len(files) > max_root_items:
        print(f"✗ 根目录项数超过熔断线 {max_root_items}，中止。", file=sys.stderr)
        return 2

    del_targets: list[dict[str, Any]] = []
    keep_count = 0
    excluded_count = 0
    for f in files:
        token, name, typ = f.get("token"), str(f.get("name") or ""), str(f.get("type") or "")
        if token in formal_objs:
            excluded_count += 1
            continue
        cat: Optional[str] = None
        if typ == "file" and name.lower().endswith(".md") and (
            delete_all_md or name[:-3].strip() in formal_titles or name.strip().lower() == "attachments.md"
        ):
            cat = "md源文件"
        elif name.startswith("wandao-import") and typ in ("doc", "docx", "file"):
            cat = "中间导入文档"
        elif typ in ("doc", "docx") and (
            name.strip() in formal_titles
            or name.strip().lower() == "attachments"
            or any(k in name for k in dup_keywords)
        ):
            cat = "重复文档"
        if cat and token and typ in KNOWN_TYPES:
            del_targets.append({"token": str(token), "name": name, "type": typ, "cat": cat})
        else:
            keep_count += 1

    cats = dict(collections.Counter(t["cat"] for t in del_targets))
    print(f"  待删={len(del_targets)} {cats}；排除正式库={excluded_count}；保留={keep_count}")
    if not yes:
        mpath = _write_manifest(repo_root, "cleanup-dryrun", {"root": del_targets, "excluded_formal": excluded_count, "kept": keep_count})
        print(f"  干跑清单已落盘: {mpath}（未删除任何文件；核对无误后显式传 --yes 执行）")
        return 0

    mpath = _write_manifest(repo_root, "cleanup", {"root": del_targets})
    print(f"  删除清单已落盘: {mpath}")
    ok = fail = unknown = 0
    for t in del_targets:
        status, msg = cli.delete_file(t["token"], t["type"])
        if status == "ok":
            ok += 1
        elif status == "unknown":
            unknown += 1
            print(f"  待复查: {t['name']} -> {msg}", file=sys.stderr)
        else:
            fail += 1
            print(f"  删除失败: {t['name']} -> {msg}", file=sys.stderr)
        time.sleep(0.1)
    print(f"  删除结果: 成功={ok} 失败={fail} 待复查={unknown} / 共={len(del_targets)}")
    return 3 if fail else 0


def main() -> int:
    parser = argparse.ArgumentParser(description="飞书知识库对账、公式修复与云盘副产品清理护栏")
    parser.add_argument("--repo-root", default=".")
    sub = parser.add_subparsers(dest="cmd", required=True)

    p_ver = sub.add_parser("verify", help="只读对账扫描")
    p_ver.add_argument("--strict", action="store_true")

    p_rep = sub.add_parser("repair", help="公式修复与污染清理（默认干跑）")
    p_rep.add_argument("--one", action="store_true")
    p_rep.add_argument("--yes", action="store_true")

    p_cln = sub.add_parser("cleanup", help="云盘根目录副产品清理（默认干跑）")
    p_cln.add_argument("--yes", action="store_true")

    args = parser.parse_args()
    repo_root = Path(args.repo_root).resolve()
    cli: Optional[SyncFeishuGuardClient] = None
    try:
        rules_cfg = load_rules(repo_root)
        auth = FeishuAuthManager()
        cli = SyncFeishuGuardClient(auth)
        if args.cmd == "verify":
            return cmd_verify(repo_root, cli, rules_cfg, strict=args.strict)
        if args.cmd == "repair":
            return cmd_repair(repo_root, cli, rules_cfg, yes=args.yes, one=args.one)
        if args.cmd == "cleanup":
            return cmd_cleanup(repo_root, cli, rules_cfg, yes=args.yes)
        return 1
    except Exception as exc:
        print(f"[feishu_guard] 错误: {exc}", file=sys.stderr)
        return 1
    finally:
        if cli is not None:
            cli.close()


if __name__ == "__main__":
    sys.exit(main())
