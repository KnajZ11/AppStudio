"""Чат с агентом по каждому приложению.

Сессия OpenCode живёт в папке приложения; история — в chat.json рядом с app.json.
Сейчас один ход = одно сообщение пользователя + один ответ агента.
"""
from __future__ import annotations

import json
import os
import sys
import threading
import time

from . import config, opencode, store
from .errors import ConflictError, OpenCodeError, ValidationError

MAX_MESSAGE_CHARS = 3000
MAX_TRANSCRIPT_MESSAGES = 200
EMPTY_TRANSCRIPT = {"ocSessionId": None, "messages": [], "usage": None}


def _clean_usage(raw) -> dict | None:
    if not isinstance(raw, dict):
        return None
    cost = raw.get("cost")
    out = {"cost": round(float(cost), 6) if isinstance(cost, (int, float)) else 0.0}
    for key in ("input", "output", "reasoning", "cacheRead", "cacheWrite"):
        value = raw.get(key)
        out[key] = int(value) if isinstance(value, (int, float)) else 0
    return out


def _now_ms() -> int:
    return int(time.time() * 1000)


class ChatManager:
    def __init__(self) -> None:
        self._state_lock = threading.Lock()
        self._io_lock = threading.Lock()
        self._states: dict[str, dict] = {}

    # --- состояние в памяти ---

    def _get_state(self, app_id: str) -> dict:
        with self._state_lock:
            state = self._states.setdefault(app_id, {"status": "idle", "error": None})
            return dict(state)

    def _set_state(self, app_id: str, **changes) -> None:
        with self._state_lock:
            state = self._states.setdefault(app_id, {"status": "idle", "error": None})
            state.update(changes)

    # --- история на диске ---

    def _transcript_file(self, app_id: str):
        return store.app_dir(app_id) / "chat.json"

    def _load(self, app_id: str) -> dict:
        path = self._transcript_file(app_id)
        with self._io_lock:
            if not path.is_file():
                return {"ocSessionId": None, "messages": [], "usage": None}
            try:
                raw = json.loads(path.read_text(encoding="utf-8"))
            except (OSError, json.JSONDecodeError) as exc:
                print(f"[chat] chat.json не прочитан ({exc}); начинаю новую историю", file=sys.stderr)
                return {"ocSessionId": None, "messages": [], "usage": None}
        if not isinstance(raw, dict):
            return {"ocSessionId": None, "messages": [], "usage": None}
        session_id = raw.get("ocSessionId") if isinstance(raw.get("ocSessionId"), str) else None
        messages = []
        for item in raw.get("messages") if isinstance(raw.get("messages"), list) else []:
            if not isinstance(item, dict):
                continue
            if item.get("role") not in ("user", "assistant") or not isinstance(item.get("text"), str):
                continue
            at = item.get("at")
            messages.append({"role": item["role"], "text": item["text"], "at": int(at) if isinstance(at, (int, float)) else 0})
        return {
            "ocSessionId": session_id,
            "messages": messages[-MAX_TRANSCRIPT_MESSAGES:],
            "usage": _clean_usage(raw.get("usage")),
        }

    def _write(self, app_id: str, transcript: dict) -> None:
        path = self._transcript_file(app_id)
        transcript = dict(transcript)
        transcript["messages"] = transcript.get("messages", [])[-MAX_TRANSCRIPT_MESSAGES:]
        with self._io_lock:
            tmp = path.with_name("chat.json.tmp")
            try:
                tmp.write_text(json.dumps(transcript, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
                os.replace(tmp, path)
            except OSError as exc:
                raise ValidationError("Не удалось сохранить историю чата.") from exc

    def _append(self, app_id: str, role: str, text: str) -> None:
        transcript = self._load(app_id)
        transcript["messages"].append({"role": role, "text": text, "at": _now_ms()})
        self._write(app_id, transcript)

    # --- публичные операции ---

    def get(self, app_id: str) -> dict:
        store.app_dir(app_id)
        state = self._get_state(app_id)
        transcript = self._load(app_id)
        return {
            "messages": transcript["messages"],
            "status": state["status"],
            "error": state["error"],
            "usage": transcript["usage"],
        }

    def send(self, app_id: str, text) -> dict:
        store.app_dir(app_id)
        if not isinstance(text, str) or not text.strip():
            raise ValidationError("Напишите, что сделать.")
        message = text.strip()
        if len(message) > MAX_MESSAGE_CHARS:
            raise ValidationError(f"Сообщение длиннее {MAX_MESSAGE_CHARS} знаков.")
        with self._state_lock:
            state = self._states.setdefault(app_id, {"status": "idle", "error": None})
            if state["status"] == "working":
                raise ConflictError("Агент уже работает над этим приложением — дождитесь ответа или нажмите «Стоп».")
            state["status"] = "working"
            state["error"] = None
        self._append(app_id, "user", message)
        threading.Thread(target=self._run_turn, args=(app_id, message), daemon=True, name=f"chat-{app_id}").start()
        return {"status": "working"}

    def stop(self, app_id: str) -> dict:
        store.app_dir(app_id)
        if self._get_state(app_id)["status"] != "working":
            return {"ok": True}
        session_id = self._load(app_id)["ocSessionId"]
        if session_id:
            opencode.interrupt(session_id)
        return {"ok": True}

    def new_chat(self, app_id: str) -> dict:
        """Закрыть текущий контекст: старую переписку — в архив, новую сессию создадим при следующем сообщении."""
        store.app_dir(app_id)
        if self._get_state(app_id)["status"] == "working":
            raise ConflictError("Агент ещё работает — сначала нажмите «Стоп» или дождитесь ответа.")
        transcript = self._load(app_id)
        if transcript["messages"] or transcript["ocSessionId"]:
            folder = store.app_dir(app_id)
            stamp = time.strftime("%Y%m%d-%H%M%S")
            archive = folder / f"chat-archive-{stamp}.json"
            suffix = 1
            while archive.exists():
                archive = folder / f"chat-archive-{stamp}_{suffix}.json"
                suffix += 1
            try:
                archive.write_text(json.dumps(transcript, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
            except OSError as exc:
                raise ValidationError("Не удалось сохранить архив чата.") from exc
            if transcript["ocSessionId"]:
                opencode.delete_session(transcript["ocSessionId"])
        self._write(app_id, {"ocSessionId": None, "messages": [], "usage": None})
        self._set_state(app_id, error=None)
        return {"ok": True}

    def _refresh_usage(self, app_id: str, session_id: str) -> None:
        info = opencode.get_session(session_id)
        tokens = info.get("tokens") if isinstance(info.get("tokens"), dict) else {}
        cache = tokens.get("cache") if isinstance(tokens.get("cache"), dict) else {}
        usage = _clean_usage({
            "cost": info.get("cost"),
            "input": tokens.get("input"),
            "output": tokens.get("output"),
            "reasoning": tokens.get("reasoning"),
            "cacheRead": cache.get("read"),
            "cacheWrite": cache.get("write"),
        })
        transcript = self._load(app_id)
        transcript["usage"] = usage
        self._write(app_id, transcript)

    # --- фоновый ход ---

    def _run_turn(self, app_id: str, text: str) -> None:
        error = None
        reply = None
        try:
            app = store.get_app(app_id)
            folder = store.app_dir(app_id)
            store.ensure_agent_docs(app_id)
            transcript = self._load(app_id)
            session_id = transcript.get("ocSessionId")
            if not session_id or not opencode.session_exists(session_id):
                session_id = opencode.create_session(f"Мастерская: {app['name']}", folder)
                transcript = self._load(app_id)
                transcript["ocSessionId"] = session_id
                self._write(app_id, transcript)
            since_ms = opencode.send_prompt(session_id, text)
            opencode.wait_session(session_id, timeout=config.AGENT_TIMEOUT_SECONDS)
            result = opencode.extract_turn(opencode.list_messages(session_id), since_ms)
            if result["outcome"] == "failed" or result["error"]:
                error = result["error"] or "агент не смог выполнить запрос"
                reply = (result["text"] + "\n\n" if result["text"] else "") + "Ошибка: " + error
            elif result["outcome"] == "interrupted":
                reply = result["text"] or "Остановлено."
            else:
                reply = result["text"] or "Готово."
            try:
                self._refresh_usage(app_id, session_id)
            except OpenCodeError as exc:
                print(f"[chat] не удалось прочитать расход токенов: {exc}", file=sys.stderr)
        except OpenCodeError as exc:
            error = str(exc)
            reply = "Ошибка: " + error
        except ValidationError as exc:
            error = str(exc)
            reply = "Ошибка: " + error
        except Exception as exc:  # непредвиденное — подробности только в консоль, не в UI
            print(f"[chat] сбой обработки {app_id}: {type(exc).__name__}: {exc}", file=sys.stderr)
            error = "внутренняя ошибка"
            reply = "Ошибка: что-то пошло не так. Попробуйте ещё раз."
        finally:
            if reply is not None:
                try:
                    self._append(app_id, "assistant", reply)
                except ValidationError as exc:
                    print(f"[chat] ответ не сохранён: {exc}", file=sys.stderr)
            self._set_state(app_id, status="idle", error=error)
