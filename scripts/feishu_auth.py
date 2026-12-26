#!/usr/bin/env python3
"""
飞书双模式鉴权工具（默认 tenant_access_token，兼容 OAuth user_access_token）。

模式说明（通过环境变量 FEISHU_AUTH_MODE 控制，默认 "tenant"）：
- tenant（推荐）：目标飞书 Wiki 已将自建应用/机器人加为管理员时使用。
  调用 /auth/v3/tenant_access_token/internal 获取应用令牌，永不需要扫码，无需 feishu_token.enc 轮换。
- user：纯个人知识库无法添加机器人管理员时使用。
  走 OAuth v2 首次扫码（--init）+ Fernet 加密 feishu_token.enc 单次轮换 + 7 天保活（--keepalive）。
"""

from __future__ import annotations

import argparse
import asyncio
import datetime as dt
import http.server
import json
import os
import secrets
import sys
import threading
import time
import urllib.parse
import webbrowser
from pathlib import Path
from typing import Any, Optional

import httpx
from cryptography.fernet import Fernet, InvalidToken

FEISHU_API_BASE = "https://open.feishu.cn/open-apis"
FEISHU_AUTHORIZE_URL = "https://accounts.feishu.cn/open-apis/authen/v1/authorize"
FEISHU_OAUTH_TOKEN_URL = f"{FEISHU_API_BASE}/authen/v2/oauth/token"
FEISHU_TENANT_TOKEN_URL = f"{FEISHU_API_BASE}/auth/v3/tenant_access_token/internal"

DEFAULT_SCOPES = "docx:document drive:drive wiki:wiki wiki:wiki:readonly offline_access"
DEFAULT_REDIRECT_URI = "http://localhost:8080/callback"
DEFAULT_TOKEN_FILE = "feishu_token.enc"
DEFAULT_KEEPALIVE_DAYS = 7


class FeishuAuthError(RuntimeError):
    """飞书鉴权、加密读写或续签失败。"""


def _utc_now_iso() -> str:
    return dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def _mask(value: str) -> str:
    if not value:
        return "(empty)"
    if len(value) <= 10:
        return "***"
    return f"{value[:6]}...{value[-4:]}"


def _extract_error(data: dict[str, Any], status_code: int) -> str:
    if "error" in data and data.get("error"):
        desc = data.get("error_description") or data.get("msg") or ""
        return f"HTTP {status_code} | {data.get('error')}: {desc}".strip()
    if data.get("code") not in (None, 0):
        return f"HTTP {status_code} | code={data.get('code')}, msg={data.get('msg')}"
    return f"HTTP {status_code} | {json.dumps(data, ensure_ascii=False)[:300]}"


def _parse_token_response(payload: dict[str, Any], status_code: int) -> dict[str, Any]:
    if status_code >= 400:
        raise FeishuAuthError(f"Token 接口请求失败: {_extract_error(payload, status_code)}")
    if payload.get("error"):
        raise FeishuAuthError(f"Token 接口返回错误: {_extract_error(payload, status_code)}")
    if payload.get("code") not in (None, 0):
        raise FeishuAuthError(f"Token 接口业务错误: {_extract_error(payload, status_code)}")

    body = payload
    if not body.get("access_token") and isinstance(payload.get("data"), dict):
        body = payload["data"]

    access_token = body.get("access_token")
    if not access_token:
        raise FeishuAuthError(f"Token 响应缺少 access_token: {_extract_error(payload, status_code)}")

    return {
        "access_token": access_token,
        "expires_in": int(body.get("expires_in", 7200)),
        "refresh_token": body.get("refresh_token"),
        "refresh_token_expires_in": int(body.get("refresh_token_expires_in", 2592000)),
        "scope": body.get("scope", ""),
    }


def _atomic_write_bytes(path: Path, raw: bytes) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp_path = path.with_suffix(path.suffix + f".tmp.{os.getpid()}")
    with open(tmp_path, "wb") as f:
        f.write(raw)
        f.flush()
        os.fsync(f.fileno())
    os.replace(tmp_path, path)


class FeishuTokenStore:
    """Fernet 加密的 refresh_token 文件存储（仅 user 模式使用）。"""

    def __init__(self, token_path: Path, token_key: str):
        if not token_key:
            raise FeishuAuthError("缺少环境变量 FEISHU_TOKEN_KEY")
        try:
            self._fernet = Fernet(token_key.strip().encode("utf-8"))
        except Exception as exc:
            raise FeishuAuthError(f"FEISHU_TOKEN_KEY 不是合法的 32 字节 Base64 Fernet 密钥: {exc}") from exc
        self.token_path = token_path

    def load(self) -> dict[str, Any]:
        if not self.token_path.exists():
            raise FeishuAuthError(
                f"未找到加密凭证文件 {self.token_path}，请先在本地运行: FEISHU_AUTH_MODE=user python3 scripts/feishu_auth.py --init"
            )
        encrypted = self.token_path.read_bytes().strip()
        try:
            decrypted = self._fernet.decrypt(encrypted)
        except InvalidToken as exc:
            raise FeishuAuthError("解密 feishu_token.enc 失败，请确认本地/云端的 FEISHU_TOKEN_KEY 完全一致") from exc
        data = json.loads(decrypted.decode("utf-8"))
        if not data.get("refresh_token"):
            raise FeishuAuthError("feishu_token.enc 中缺少 refresh_token 字段")
        return data

    def save(
        self,
        refresh_token: str,
        refresh_token_expires_in: int = 2592000,
        scope: str = "",
    ) -> dict[str, Any]:
        now_ts = time.time()
        record = {
            "refresh_token": refresh_token,
            "updated_at": _utc_now_iso(),
            "updated_at_ts": now_ts,
            "refresh_token_expires_in": int(refresh_token_expires_in),
            "scope": scope,
        }
        plaintext = json.dumps(record, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
        encrypted = self._fernet.encrypt(plaintext)
        _atomic_write_bytes(self.token_path, encrypted)
        return record


class FeishuAuthManager:
    """统一鉴权管理器：支持 tenant（默认，永不过期）与 user（OAuth 轮换）双模式。"""

    def __init__(
        self,
        app_id: Optional[str] = None,
        app_secret: Optional[str] = None,
        token_key: Optional[str] = None,
        token_path: Optional[Path] = None,
        auth_mode: Optional[str] = None,
    ):
        self.app_id = (app_id if app_id is not None else os.environ.get("FEISHU_APP_ID", "")).strip()
        self.app_secret = (
            app_secret if app_secret is not None else os.environ.get("FEISHU_APP_SECRET", "")
        ).strip()
        self.auth_mode = (
            auth_mode if auth_mode is not None else os.environ.get("FEISHU_AUTH_MODE", "tenant")
        ).strip().lower()
        if self.auth_mode not in ("tenant", "user"):
            raise FeishuAuthError(f"不支持的 FEISHU_AUTH_MODE={self.auth_mode}，仅允许 tenant 或 user")
        if not self.app_id or not self.app_secret:
            raise FeishuAuthError("缺少环境变量 FEISHU_APP_ID 或 FEISHU_APP_SECRET")

        self.token_key = (
            token_key if token_key is not None else os.environ.get("FEISHU_TOKEN_KEY", "")
        ).strip()
        self.token_path = Path(
            token_path if token_path is not None else os.environ.get("FEISHU_TOKEN_FILE", DEFAULT_TOKEN_FILE)
        )
        self.store: Optional[FeishuTokenStore] = (
            FeishuTokenStore(self.token_path, self.token_key) if self.auth_mode == "user" else None
        )
        self._access_token: Optional[str] = None
        self._expires_at_ts: float = 0.0
        self._lock: Optional[asyncio.Lock] = None

    def _get_lock(self) -> asyncio.Lock:
        if self._lock is None:
            self._lock = asyncio.Lock()
        return self._lock

    def _parse_tenant_response(self, payload: dict[str, Any], status_code: int) -> dict[str, Any]:
        if status_code >= 400 or payload.get("code") != 0 or not payload.get("tenant_access_token"):
            raise FeishuAuthError(
                f"获取 tenant_access_token 失败: {_extract_error(payload, status_code)}"
                "（请检查 App ID/Secret、应用是否已发布、机器人能力是否启用）"
            )
        return {
            "access_token": str(payload["tenant_access_token"]),
            "expires_in": int(payload.get("expire", 7200)),
        }

    def _build_refresh_payload(self, refresh_token: str) -> dict[str, str]:
        return {
            "grant_type": "refresh_token",
            "client_id": self.app_id,
            "client_secret": self.app_secret,
            "refresh_token": refresh_token,
        }

    def _apply_refreshed(self, parsed: dict[str, Any], old_refresh_token: str) -> str:
        assert self.store is not None
        new_refresh = parsed.get("refresh_token") or old_refresh_token
        self.store.save(
            refresh_token=new_refresh,
            refresh_token_expires_in=parsed["refresh_token_expires_in"],
            scope=parsed.get("scope", ""),
        )
        self._access_token = parsed["access_token"]
        self._expires_at_ts = time.time() + max(60, parsed["expires_in"] - 300)
        return self._access_token

    def refresh_sync(self, force: bool = True) -> dict[str, Any]:
        if not force and self._access_token and time.time() < self._expires_at_ts:
            return {"access_token": self._access_token, "refreshed": False, "mode": self.auth_mode}

        with httpx.Client(timeout=20.0) as client:
            if self.auth_mode == "tenant":
                resp = client.post(
                    FEISHU_TENANT_TOKEN_URL,
                    json={"app_id": self.app_id, "app_secret": self.app_secret},
                    headers={"Content-Type": "application/json; charset=utf-8"},
                )
                try:
                    payload = resp.json()
                except Exception as exc:
                    raise FeishuAuthError(f"tenant token 响应非 JSON (HTTP {resp.status_code}): {resp.text[:200]}") from exc
                parsed = self._parse_tenant_response(payload, resp.status_code)
                self._access_token = parsed["access_token"]
                self._expires_at_ts = time.time() + max(60, parsed["expires_in"] - 300)
                return {
                    "access_token": self._access_token,
                    "refreshed": True,
                    "expires_in": parsed["expires_in"],
                    "mode": "tenant",
                }

            assert self.store is not None
            stored = self.store.load()
            old_refresh = stored["refresh_token"]
            resp = client.post(
                FEISHU_OAUTH_TOKEN_URL,
                json=self._build_refresh_payload(old_refresh),
                headers={"Content-Type": "application/json; charset=utf-8"},
            )
        try:
            payload = resp.json()
        except Exception as exc:
            raise FeishuAuthError(f"Token 刷新响应非 JSON (HTTP {resp.status_code}): {resp.text[:200]}") from exc

        parsed = _parse_token_response(payload, resp.status_code)
        token = self._apply_refreshed(parsed, old_refresh)
        return {"access_token": token, "refreshed": True, "expires_in": parsed["expires_in"], "mode": "user"}

    async def ensure_token(self, client: httpx.AsyncClient, force: bool = False) -> str:
        if not force and self._access_token and time.time() < self._expires_at_ts:
            return self._access_token

        async with self._get_lock():
            if not force and self._access_token and time.time() < self._expires_at_ts:
                return self._access_token

            if self.auth_mode == "tenant":
                resp = await client.post(
                    FEISHU_TENANT_TOKEN_URL,
                    json={"app_id": self.app_id, "app_secret": self.app_secret},
                    headers={"Content-Type": "application/json; charset=utf-8"},
                )
                try:
                    payload = resp.json()
                except Exception as exc:
                    raise FeishuAuthError(f"tenant token 响应非 JSON (HTTP {resp.status_code}): {resp.text[:200]}") from exc
                parsed = self._parse_tenant_response(payload, resp.status_code)
                self._access_token = parsed["access_token"]
                self._expires_at_ts = time.time() + max(60, parsed["expires_in"] - 300)
                return self._access_token

            assert self.store is not None
            stored = self.store.load()
            old_refresh = stored["refresh_token"]
            resp = await client.post(
                FEISHU_OAUTH_TOKEN_URL,
                json=self._build_refresh_payload(old_refresh),
                headers={"Content-Type": "application/json; charset=utf-8"},
            )
            try:
                payload = resp.json()
            except Exception as exc:
                raise FeishuAuthError(f"Token 刷新响应非 JSON (HTTP {resp.status_code}): {resp.text[:200]}") from exc

            parsed = _parse_token_response(payload, resp.status_code)
            return self._apply_refreshed(parsed, old_refresh)

    def keepalive(self, max_age_days: float = DEFAULT_KEEPALIVE_DAYS) -> bool:
        if self.auth_mode == "tenant":
            print("[feishu_auth] 当前为 tenant 鉴权模式，使用应用凭证实时换取令牌，无需保活轮换。")
            return False

        assert self.store is not None
        stored = self.store.load()
        updated_at_ts = float(stored.get("updated_at_ts", 0.0))
        age_days = (time.time() - updated_at_ts) / 86400.0
        if age_days < max_age_days:
            print(f"[feishu_auth] refresh_token 上次刷新距今 {age_days:.2f} 天（阈值 {max_age_days} 天），无需保活刷新。")
            return False

        print(f"[feishu_auth] refresh_token 已 {age_days:.2f} 天未刷新，触发自动保活续签...")
        self.refresh_sync(force=True)
        print(f"[feishu_auth] 保活续签成功，已原子更新 {self.token_path}")
        return True


def _run_interactive_oauth(
    app_id: str,
    app_secret: str,
    token_key: str,
    token_path: Path,
    redirect_uri: str = DEFAULT_REDIRECT_URI,
    scopes: str = DEFAULT_SCOPES,
    timeout_sec: int = 180,
) -> None:
    parsed_redirect = urllib.parse.urlparse(redirect_uri)
    host = parsed_redirect.hostname or "127.0.0.1"
    port = parsed_redirect.port or 8080
    callback_path = parsed_redirect.path or "/callback"
    state = secrets.token_urlsafe(24)

    result_box: dict[str, str] = {}
    done_event = threading.Event()

    class CallbackHandler(http.server.BaseHTTPRequestHandler):
        def do_GET(self) -> None:  # noqa: N802
            parsed = urllib.parse.urlparse(self.path)
            if parsed.path != callback_path:
                self.send_response(404)
                self.end_headers()
                return
            qs = urllib.parse.parse_qs(parsed.query)
            err = (qs.get("error") or [""])[0]
            got_state = (qs.get("state") or [""])[0]
            code = (qs.get("code") or [""])[0]

            if err:
                result_box["error"] = f"授权被拒绝或失败: {err} ({(qs.get('error_description') or [''])[0]})"
                body = "<h2>飞书授权失败，请返回终端查看错误信息。</h2>"
                status = 400
            elif got_state != state:
                result_box["error"] = "OAuth state 校验失败，可能存在无效回调请求。"
                body = "<h2>state 校验失败，请重试。</h2>"
                status = 400
            elif not code:
                result_box["error"] = "回调 URL 缺少授权 code。"
                body = "<h2>缺少授权 code。</h2>"
                status = 400
            else:
                result_box["code"] = code
                body = "<h2>飞书授权成功！你可以关闭此页面并返回终端。</h2>"
                status = 200

            self.send_response(status)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.end_headers()
            self.wfile.write(body.encode("utf-8"))
            done_event.set()

        def log_message(self, format: str, *args: Any) -> None:  # noqa: A002
            return

    bind_host = "127.0.0.1" if host in ("localhost", "127.0.0.1") else host
    server = http.server.HTTPServer((bind_host, port), CallbackHandler)
    server_thread = threading.Thread(target=server.serve_forever, daemon=True)
    server_thread.start()

    params = {
        "client_id": app_id,
        "redirect_uri": redirect_uri,
        "response_type": "code",
        "scope": scopes,
        "state": state,
    }
    auth_url = f"{FEISHU_AUTHORIZE_URL}?{urllib.parse.urlencode(params)}"
    print("\n请在浏览器中打开以下链接完成飞书个人账号扫码授权：")
    print(f"\n  {auth_url}\n")
    print(f"正在本地监听回调 {redirect_uri}（超时 {timeout_sec} 秒）...")

    try:
        webbrowser.open(auth_url)
    except Exception:
        pass

    try:
        if not done_event.wait(timeout=timeout_sec):
            raise FeishuAuthError(f"等待飞书授权回调超时（{timeout_sec} 秒），请确认重定向 URL 配置为 {redirect_uri}")
    finally:
        server.shutdown()
        server.server_close()

    if "error" in result_box:
        raise FeishuAuthError(result_box["error"])

    code = result_box["code"]
    with httpx.Client(timeout=20.0) as client:
        resp = client.post(
            FEISHU_OAUTH_TOKEN_URL,
            json={
                "grant_type": "authorization_code",
                "client_id": app_id,
                "client_secret": app_secret,
                "code": code,
                "redirect_uri": redirect_uri,
            },
            headers={"Content-Type": "application/json; charset=utf-8"},
        )
    try:
        payload = resp.json()
    except Exception as exc:
        raise FeishuAuthError(f"换取 Token 响应非 JSON (HTTP {resp.status_code}): {resp.text[:200]}") from exc

    parsed = _parse_token_response(payload, resp.status_code)
    if not parsed.get("refresh_token"):
        raise FeishuAuthError(
            "未返回 refresh_token！请确认飞书开放平台【用户身份权限】已勾选 offline_access 并重新发布应用版本。"
        )

    store = FeishuTokenStore(token_path, token_key)
    record = store.save(
        refresh_token=parsed["refresh_token"],
        refresh_token_expires_in=parsed["refresh_token_expires_in"],
        scope=parsed.get("scope", ""),
    )
    print(f"\n[成功] 已将初始 refresh_token 加密写入: {token_path}")
    print(f"  更新时间: {record['updated_at']}")
    print(f"  授权范围: {record['scope'] or '(默认)'}")
    print("  提示: 请将 feishu_token.enc 提交至 Git 仓库，切勿提交 .env.local 或 FEISHU_TOKEN_KEY。")


def _discover_spaces(auth: FeishuAuthManager) -> None:
    token = auth.refresh_sync(force=True)["access_token"]
    items: list[dict[str, Any]] = []
    page_token: Optional[str] = None
    with httpx.Client(timeout=20.0) as client:
        while True:
            params: dict[str, Any] = {"page_size": 50}
            if page_token:
                params["page_token"] = page_token
            resp = client.get(
                f"{FEISHU_API_BASE}/wiki/v2/spaces",
                params=params,
                headers={"Authorization": f"Bearer {token}"},
            )
            data = resp.json()
            if resp.status_code >= 400 or data.get("code") != 0:
                raise FeishuAuthError(f"查询知识库列表失败: {_extract_error(data, resp.status_code)}")
            body = data.get("data", {})
            items.extend(body.get("items", []))
            if not body.get("has_more"):
                break
            page_token = body.get("page_token")

    if not items:
        print(
            "未查询到任何飞书知识库。\n"
            "提示（tenant 模式）：请确认应用已开通 wiki:wiki:readonly 并被添加为目标 Wiki 管理员；"
            "也可以直接运行: python3 scripts/feishu_auth.py --check-wiki <Wiki节点token>"
        )
        return

    print(f"\n当前鉴权模式 ({auth.auth_mode}) 可访问的知识库列表：")
    for sp in items:
        print(
            f"  - 名称: {sp.get('name')} | space_id: {sp.get('space_id')} | "
            f"类型: {sp.get('space_type')} | 可见性: {sp.get('visibility')}"
        )


def _check_wiki_node(auth: FeishuAuthManager, node_token: str) -> None:
    token = auth.refresh_sync(force=True)["access_token"]
    with httpx.Client(timeout=20.0) as client:
        resp = client.get(
            f"{FEISHU_API_BASE}/wiki/v2/spaces/get_node",
            params={"token": node_token.strip()},
            headers={"Authorization": f"Bearer {token}"},
        )
        data = resp.json()
        if resp.status_code >= 400 or data.get("code") != 0:
            raise FeishuAuthError(
                f"访问 Wiki 节点失败: {_extract_error(data, resp.status_code)}"
                "（请确认该节点 Token 正确且自建应用/机器人已加为该 Wiki 管理员）"
            )
        node = (data.get("data") or {}).get("node") or {}
        print("[feishu_auth] Wiki 节点访问验证成功：")
        print(f"  space_id:   {node.get('space_id')}")
        print(f"  node_token: {node.get('node_token')}")
        print(f"  obj_token:  {node.get('obj_token')}")
        print(f"  obj_type:   {node.get('obj_type')}")
        print(f"  title:      {node.get('title')}")


def _print_status(token_path: Path, token_key: str, auth_mode: str) -> None:
    if auth_mode == "tenant":
        auth = FeishuAuthManager(auth_mode="tenant")
        res = auth.refresh_sync(force=True)
        print("鉴权模式: tenant (tenant_access_token，永不过期、无需扫码)")
        print(f"App ID:   {_mask(auth.app_id)}")
        print(f"连通状态: 正常（本次令牌有效期约 {res['expires_in']} 秒）")
        return

    store = FeishuTokenStore(token_path, token_key)
    data = store.load()
    updated_ts = float(data.get("updated_at_ts", 0.0))
    age_days = (time.time() - updated_ts) / 86400.0
    exp_days = int(data.get("refresh_token_expires_in", 2592000)) / 86400.0
    rt = str(data["refresh_token"])
    print("鉴权模式: user (OAuth user_access_token + feishu_token.enc 轮换)")
    print(f"文件:     {token_path}")
    print(f"Token 掩码: {_mask(rt)}")
    print(f"上次刷新: {data.get('updated_at')}（距今 {age_days:.2f} 天）")
    print(f"刷新周期参考: 约 {exp_days:.0f} 天（剩余约 {max(0.0, exp_days - age_days):.1f} 天）")
    print(f"授权范围: {data.get('scope') or '(未记录)'}")


def main() -> int:
    parser = argparse.ArgumentParser(description="飞书双模式鉴权工具（tenant 默认 / user 兼容）")
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument("--init", action="store_true", help="仅 user 模式：本地扫码授权生成 feishu_token.enc")
    group.add_argument("--keepalive", action="store_true", help="检查保活（tenant 模式自动跳过）")
    group.add_argument("--refresh", action="store_true", help="立即刷新获取一次令牌")
    group.add_argument("--status", action="store_true", help="验证并查看当前鉴权状态（不打印明文密钥）")
    group.add_argument("--discover-space", action="store_true", help="列出可访问的知识库 Space ID")
    group.add_argument("--check-wiki", metavar="NODE_TOKEN", help="校验指定 Wiki 节点是否可被当前应用访问并输出 space_id")

    parser.add_argument("--token-file", default=os.environ.get("FEISHU_TOKEN_FILE", DEFAULT_TOKEN_FILE))
    parser.add_argument("--redirect-uri", default=os.environ.get("FEISHU_REDIRECT_URI", DEFAULT_REDIRECT_URI))
    parser.add_argument("--scopes", default=os.environ.get("FEISHU_OAUTH_SCOPES", DEFAULT_SCOPES))
    parser.add_argument(
        "--max-age-days", type=float, default=float(os.environ.get("FEISHU_KEEPALIVE_DAYS", DEFAULT_KEEPALIVE_DAYS))
    )
    args = parser.parse_args()

    auth_mode = os.environ.get("FEISHU_AUTH_MODE", "tenant").strip().lower()
    token_path = Path(args.token_file)
    token_key = os.environ.get("FEISHU_TOKEN_KEY", "").strip()

    try:
        if args.init:
            if auth_mode != "user":
                print("[feishu_auth] 提示：当前 FEISHU_AUTH_MODE=tenant 无需扫码授权；如确需 OAuth 扫码，请设 FEISHU_AUTH_MODE=user。")
                return 0
            app_id = os.environ.get("FEISHU_APP_ID", "").strip()
            app_secret = os.environ.get("FEISHU_APP_SECRET", "").strip()
            if not app_id or not app_secret or not token_key:
                raise FeishuAuthError("执行 --init 需要设置环境变量: FEISHU_APP_ID, FEISHU_APP_SECRET, FEISHU_TOKEN_KEY")
            _run_interactive_oauth(
                app_id=app_id,
                app_secret=app_secret,
                token_key=token_key,
                token_path=token_path,
                redirect_uri=args.redirect_uri,
                scopes=args.scopes,
            )
        elif args.status:
            _print_status(token_path, token_key, auth_mode)
        elif args.keepalive:
            auth = FeishuAuthManager(token_path=token_path, auth_mode=auth_mode)
            auth.keepalive(max_age_days=args.max_age_days)
        elif args.refresh:
            auth = FeishuAuthManager(token_path=token_path, auth_mode=auth_mode)
            auth.refresh_sync(force=True)
            print(f"[feishu_auth] 令牌获取/刷新成功（模式: {auth_mode}）")
        elif args.discover_space:
            auth = FeishuAuthManager(token_path=token_path, auth_mode=auth_mode)
            _discover_spaces(auth)
        elif args.check_wiki:
            auth = FeishuAuthManager(token_path=token_path, auth_mode=auth_mode)
            _check_wiki_node(auth, args.check_wiki)
        return 0
    except Exception as exc:
        print(f"[feishu_auth] 错误: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
