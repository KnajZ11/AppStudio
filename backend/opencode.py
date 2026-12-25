"""Мост к локальному серверу OpenCode через `opencode-cli api`.

Используются только операции, описанные в OpenAPI сервера (V2):
  POST /api/session                                  — создать сессию в папке приложения
  POST /api/session/{id}/prompt                      — отправить сообщение
  POST /api/experimental/session/{id}/wait           — дождаться, пока агент закончит
  GET  /api/session/{id}/message?order=desc&limit=N  — прочитать сообщения
  POST /api/session/{id}/interrupt                   — остановить
  DELETE /api/session/{id}                           — удалить сессию
"""
from __future__ import annotations

import json
import os
import shutil
import subprocess
import time
from pathlib import Path

from . import config
from .errors import OpenCodeError

DEFAULT_TIMEOUT = 60.0
MAX_ERROR_CHARS = 320


def find_cli() -> Path:
    env = os.environ.get("APPSTUDIO_OPENCODE_CLI", "").strip()
    if env and Path(env).is_file():
        return Path(env)
    appdata = os.environ.get("APPDATA")
    if appdata:
        root = Path(appdata) / "ai.opencode.desktop" / "cli"
        if root.is_dir():
            candidates = sorted(root.glob("*/opencode-cli.exe"), key=lambda p: p.stat().st_mtime, reverse=True)
            if candidates:
                return candidates[0]
    for name in ("opencode-cli.exe", "opencode-cli", "opencode.exe"):
        hit = shutil.which(name)
        if hit:
            return Path(hit)
    raise OpenCodeError("Не найден opencode-cli.exe. Нужен установленный OpenCode Desktop.")


def _short_error(text: str) -> str:
    clean = " ".join((text or "").split())
    if not clean:
        return "без подробностей"
    return clean[:MAX_ERROR_CHARS]


def _cli(method: str, path: str, data=None, timeout: float = DEFAULT_TIMEOUT):
    cli = find_cli()
    args = [str(cli), "api", method, path]
    if data is not None:
        # ensure_ascii=True: кириллица уходит в аргументы как \uXXXX и не бьётся кодировкой консоли Windows.
        args += ["--data", json.dumps(data, ensure_ascii=True)]
    try:
        proc = subprocess.run(
            args, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=timeout
        )
    except subprocess.TimeoutExpired as exc:
        raise OpenCodeError("OpenCode не ответил вовремя.") from exc
    except OSError as exc:
        raise OpenCodeError(f"Не удалось запустить OpenCode: {exc}") from exc
    if proc.returncode != 0:
        detail = _short_error(proc.stderr) if (proc.stderr or "").strip() else _short_error(proc.stdout)
        raise OpenCodeError("OpenCode вернул ошибку: " + detail)
    out = (proc.stdout or "").strip()
    if not out:
        return None
    try:
        return json.loads(out)
    except json.JSONDecodeError as exc:
        raise OpenCodeError("OpenCode вернул неожиданный ответ.") from exc


def create_session(title: str, directory: Path) -> str:
    payload = {"title": title, "location": {"directory": str(directory)}, "model": config.get_model()}
    res = _cli("post", "/api/session", payload)
    session_id = ((res or {}).get("data") or {}).get("id")
    if not session_id:
        raise OpenCodeError("OpenCode не вернул id сессии.")
    return session_id


def get_session(session_id: str) -> dict:
    res = _cli("get", f"/api/session/{session_id}", timeout=20.0)
    data = (res or {}).get("data")
    return data if isinstance(data, dict) else {}


def session_exists(session_id: str) -> bool:
    try:
        _cli("get", f"/api/session/{session_id}", timeout=15.0)
        return True
    except OpenCodeError:
        return False


def send_prompt(session_id: str, text: str) -> int:
    res = _cli("post", f"/api/session/{session_id}/prompt", {"text": text})
    created = ((res or {}).get("data") or {}).get("time", {}).get("created")
    if isinstance(created, (int, float)):
        return int(created)
    return int(time.time() * 1000)


def wait_session(session_id: str, timeout: float = config.AGENT_TIMEOUT_SECONDS) -> None:
    _cli("post", f"/api/experimental/session/{session_id}/wait", timeout=timeout)


def list_messages(session_id: str, limit: int = 100) -> list:
    res = _cli("get", f"/api/session/{session_id}/message?order=desc&limit={int(limit)}")
    data = (res or {}).get("data")
    return data if isinstance(data, list) else []


def interrupt(session_id: str) -> None:
    _cli("post", f"/api/session/{session_id}/interrupt", timeout=20.0)


def delete_session(session_id: str) -> bool:
    try:
        _cli("delete", f"/api/session/{session_id}", timeout=20.0)
        return True
    except OpenCodeError:
        return False


def extract_turn(messages: list, since_ms: int) -> dict:
    """Собрать текст ответа агента и итог хода из списка сообщений сессии."""
    fresh = []
    for message in messages or []:
        if not isinstance(message, dict):
            continue
        created = (message.get("time") or {}).get("created")
        if isinstance(created, (int, float)) and created >= since_ms:
            fresh.append(message)
    fresh.sort(key=lambda m: (m.get("time") or {}).get("created") or 0)

    texts: list[str] = []
    outcome = None
    error = None
    for message in fresh:
        kind = message.get("type")
        if kind == "assistant":
            for part in message.get("content") or []:
                if isinstance(part, dict) and part.get("type") == "text":
                    text = (part.get("text") or "").strip()
                    if text:
                        texts.append(text)
        elif kind == "idle":
            outcome = message.get("outcome")
            err = message.get("error")
            if isinstance(err, dict):
                error = err.get("message") or err.get("type") or "неизвестная ошибка"
                if isinstance(error, str):
                    error = _short_error(error)
    return {"text": "\n\n".join(texts).strip(), "outcome": outcome, "error": error}
