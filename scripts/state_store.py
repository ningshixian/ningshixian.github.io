#!/usr/bin/env python3
"""
Fernet 加密同步状态存储 + 本地 WAL 追加日志（保护公开仓库不泄露私有知识库标题与路径）。

设计要点：
- 加密密文落盘为仓库根目录 sync_state.enc（可安全提交进公开仓库）。
- 密钥优先读取环境变量 SYNC_STATE_KEY，回退读取 FEISHU_TOKEN_KEY。
- 运行期断点 WAL 仅写入 .sync_runtime/sync_state.wal.jsonl（已 .gitignore，绝不提交明文）。
- 退出或调用 compact() 时原子加密覆写 sync_state.enc 并清理 WAL 文件。
"""

from __future__ import annotations

import datetime as dt
import json
import os
from pathlib import Path
from typing import Any, Optional

from cryptography.fernet import Fernet, InvalidToken

DEFAULT_ENC_STATE_FILE = "sync_state.enc"
DEFAULT_WAL_FILE = ".sync_runtime/sync_state.wal.jsonl"


class StateStoreError(RuntimeError):
    """加密状态读写或密钥错误。"""


def _utc_now_iso() -> str:
    return dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def _atomic_write_bytes(path: Path, raw: bytes) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp_path = path.with_suffix(path.suffix + f".tmp.{os.getpid()}")
    with open(tmp_path, "wb") as f:
        f.write(raw)
        f.flush()
        os.fsync(f.fileno())
    os.replace(tmp_path, path)


def resolve_state_key(explicit_key: Optional[str] = None) -> str:
    key = (
        explicit_key
        if explicit_key is not None
        else (os.environ.get("SYNC_STATE_KEY") or os.environ.get("FEISHU_TOKEN_KEY") or "")
    )
    return key.strip()


class EncryptedStateWAL:
    """Fernet 加密的 sync_state.enc + 追加写 .sync_runtime/sync_state.wal.jsonl。"""

    def __init__(
        self,
        enc_path: Path = Path(DEFAULT_ENC_STATE_FILE),
        wal_path: Path = Path(DEFAULT_WAL_FILE),
        key: Optional[str] = None,
    ):
        self.enc_path = Path(enc_path)
        self.wal_path = Path(wal_path)
        resolved = resolve_state_key(key)
        if not resolved:
            raise StateStoreError(
                "缺少加密密钥环境变量 FEISHU_TOKEN_KEY（或 SYNC_STATE_KEY），无法读写 sync_state.enc。"
            )
        try:
            self._fernet = Fernet(resolved.encode("utf-8"))
        except Exception as exc:
            raise StateStoreError(f"FEISHU_TOKEN_KEY 不是合法的 32 字节 Base64 Fernet 密钥: {exc}") from exc

        self.state: dict[str, Any] = {
            "version": 2,
            "docs": {},
            "__folders__": {},
            "__toc_snapshot__": {},
        }
        self._load_and_replay()

    def _load_and_replay(self) -> None:
        if self.enc_path.exists():
            raw = self.enc_path.read_bytes().strip()
            if raw:
                try:
                    decrypted = self._fernet.decrypt(raw)
                except InvalidToken as exc:
                    raise StateStoreError(
                        f"解密 {self.enc_path} 失败，请确认本地/云端的 FEISHU_TOKEN_KEY 完全一致。"
                    ) from exc
                loaded = json.loads(decrypted.decode("utf-8"))
                if isinstance(loaded, dict):
                    if "docs" in loaded and isinstance(loaded["docs"], dict):
                        self.state = loaded
                    else:
                        docs_map: dict[str, Any] = {}
                        folders_map = loaded.get("__folders__") if isinstance(loaded.get("__folders__"), dict) else {}
                        for k, v in loaded.items():
                            if not k.startswith("__") and isinstance(v, dict):
                                docs_map[k] = v
                        self.state = {
                            "version": 2,
                            "docs": docs_map,
                            "__folders__": folders_map,
                            "__toc_snapshot__": loaded.get("__toc_snapshot__", {}),
                        }

        if not isinstance(self.state.get("docs"), dict):
            self.state["docs"] = {}
        if not isinstance(self.state.get("__folders__"), dict):
            self.state["__folders__"] = {}
        if not isinstance(self.state.get("__toc_snapshot__"), dict):
            self.state["__toc_snapshot__"] = {}

        if self.wal_path.exists():
            replayed = 0
            for raw_line in self.wal_path.read_text(encoding="utf-8", errors="ignore").splitlines():
                line = raw_line.strip()
                if not line:
                    continue
                try:
                    entry = json.loads(line)
                except json.JSONDecodeError:
                    continue
                op = entry.get("op")
                key = entry.get("key")
                val = entry.get("value")
                if op == "doc" and key and isinstance(val, dict):
                    self.state["docs"][key] = val
                    replayed += 1
                elif op == "folder" and key and isinstance(val, dict):
                    self.state["__folders__"][key] = val
                    replayed += 1
                elif op == "toc_snapshot" and isinstance(val, dict):
                    self.state["__toc_snapshot__"] = val
                    replayed += 1
                elif op == "delete_doc" and key:
                    self.state["docs"].pop(key, None)
                    replayed += 1
            if replayed:
                print(f"[state_store] 已从本地 WAL 重放 {replayed} 条断点状态。")

    def get_doc(self, key: str) -> Optional[dict[str, Any]]:
        val = self.state["docs"].get(key)
        return val if isinstance(val, dict) else None

    def get_folder(self, key: str) -> Optional[dict[str, Any]]:
        val = self.state["__folders__"].get(key)
        return val if isinstance(val, dict) else None

    def all_docs(self) -> dict[str, dict[str, Any]]:
        return dict(self.state["docs"])

    def record_doc(self, key: str, value: dict[str, Any]) -> None:
        self.state["docs"][key] = value
        self._append({"op": "doc", "key": key, "value": value, "ts": _utc_now_iso()})

    def record_folder(self, key: str, value: dict[str, Any]) -> None:
        self.state["__folders__"][key] = value
        self._append({"op": "folder", "key": key, "value": value, "ts": _utc_now_iso()})

    def delete_doc(self, key: str) -> None:
        self.state["docs"].pop(key, None)
        self._append({"op": "delete_doc", "key": key, "ts": _utc_now_iso()})

    def get_toc_snapshot(self) -> dict[str, Any]:
        val = self.state.get("__toc_snapshot__")
        return val if isinstance(val, dict) else {}

    def set_toc_snapshot(self, snapshot: dict[str, Any]) -> None:
        self.state["__toc_snapshot__"] = snapshot
        self._append({"op": "toc_snapshot", "key": "__toc_snapshot__", "value": snapshot, "ts": _utc_now_iso()})

    def _append(self, obj: dict[str, Any]) -> None:
        self.wal_path.parent.mkdir(parents=True, exist_ok=True)
        line = json.dumps(obj, ensure_ascii=False, separators=(",", ":")) + "\n"
        with open(self.wal_path, "a", encoding="utf-8") as f:
            f.write(line)
            f.flush()

    def compact(self) -> None:
        """原子加密归并回 sync_state.enc 并清理本地明文 WAL。"""
        plaintext = json.dumps(self.state, ensure_ascii=False, separators=(",", ":"), sort_keys=True).encode("utf-8")
        encrypted = self._fernet.encrypt(plaintext)
        _atomic_write_bytes(self.enc_path, encrypted)
        if self.wal_path.exists():
            self.wal_path.unlink(missing_ok=True)
