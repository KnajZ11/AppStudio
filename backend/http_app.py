"""HTTP-слой Мастерской: JSON API и раздача собранного интерфейса. Только 127.0.0.1."""
from __future__ import annotations

import json
import mimetypes
import os
import re
import sys
import time
import traceback
from http.server import BaseHTTPRequestHandler
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlparse

from . import chat, config, library, store, templates
from .errors import AppError, NotFoundError, ValidationError

APP_ID = r"(app-[a-f0-9]{6})"
LIBRARY_ID = r"([a-z0-9-]{2,40})"

ROUTES = [
    ("GET", re.compile(r"^/api/health$"), "health"),
    ("GET", re.compile(r"^/api/templates$"), "templates_list"),
    ("GET", re.compile(r"^/api/library$"), "library_list"),
    ("POST", re.compile(rf"^/api/library/{LIBRARY_ID}/open$"), "library_open"),
    ("POST", re.compile(rf"^/api/library/{LIBRARY_ID}/launch$"), "library_launch"),
    ("POST", re.compile(rf"^/api/library/{LIBRARY_ID}/open-editor$"), "library_open_editor"),
    ("GET", re.compile(rf"^/api/library/{LIBRARY_ID}/files$"), "library_files"),
    ("GET", re.compile(rf"^/api/library/{LIBRARY_ID}/file$"), "library_file_get"),
    ("PUT", re.compile(rf"^/api/library/{LIBRARY_ID}/file$"), "library_file_save"),
    ("DELETE", re.compile(rf"^/api/library/{LIBRARY_ID}$"), "library_remove"),
    ("GET", re.compile(rf"^/api/library/{LIBRARY_ID}/preview$"), "library_preview"),
    ("GET", re.compile(rf"^/base-preview/{LIBRARY_ID}/(.+)$"), "base_preview_file"),
    ("GET", re.compile(r"^/api/apps$"), "apps_list"),
    ("POST", re.compile(r"^/api/apps$"), "apps_create"),
    ("GET", re.compile(rf"^/api/apps/{APP_ID}$"), "app_get"),
    ("PUT", re.compile(rf"^/api/apps/{APP_ID}$"), "app_save"),
    ("PATCH", re.compile(rf"^/api/apps/{APP_ID}$"), "app_rename"),
    ("DELETE", re.compile(rf"^/api/apps/{APP_ID}$"), "app_delete"),
    ("POST", re.compile(rf"^/api/apps/{APP_ID}/duplicate$"), "app_duplicate"),
    ("POST", re.compile(rf"^/api/apps/{APP_ID}/save-template$"), "app_save_template"),
    ("POST", re.compile(rf"^/api/apps/{APP_ID}/assets$"), "asset_add"),
    ("GET", re.compile(rf"^/api/apps/{APP_ID}/chat$"), "chat_get"),
    ("POST", re.compile(rf"^/api/apps/{APP_ID}/chat$"), "chat_send"),
    ("POST", re.compile(rf"^/api/apps/{APP_ID}/chat/stop$"), "chat_stop"),
    ("POST", re.compile(rf"^/api/apps/{APP_ID}/chat/new$"), "chat_new"),
    ("GET", re.compile(rf"^/project-assets/{APP_ID}/([A-Za-z0-9_.-]+)$"), "asset_get"),
]

CHAT = chat.ChatManager()
ALLOWED_HOSTS = ("127.0.0.1", "localhost")


class Handler(BaseHTTPRequestHandler):
    server_version = "AppStudio/0.1"
    protocol_version = "HTTP/1.1"

    def do_GET(self):
        self._handle("GET")

    def do_POST(self):
        self._handle("POST")

    def do_PUT(self):
        self._handle("PUT")

    def do_PATCH(self):
        self._handle("PATCH")

    def do_DELETE(self):
        self._handle("DELETE")

    # --- общий разбор ---

    def _handle(self, method: str) -> None:
        path = urlparse(self.path).path
        try:
            host = (self.headers.get("Host") or "").rsplit(":", 1)[0].strip("[]").lower()
            if host not in ALLOWED_HOSTS:
                raise ValidationError("Недопустимый адрес запроса.")
            if path.startswith("/api/") or path.startswith("/project-assets/") or path.startswith("/base-preview/"):
                self._api(method, path)
                return
            if method == "GET":
                self._static(path)
                return
            raise NotFoundError("Не найдено.")
        except AppError as exc:
            self._json(exc.status, {"error": str(exc)})
        except (BrokenPipeError, ConnectionResetError):
            pass  # клиент закрыл вкладку раньше, чем пришёл ответ — это не ошибка сервера
        except Exception:
            traceback.print_exc()
            self._json(500, {"error": "Внутренняя ошибка сервера."})

    def _api(self, method: str, path: str) -> None:
        for route_method, pattern, name in ROUTES:
            if route_method != method:
                continue
            match = pattern.match(path)
            if not match:
                continue
            getattr(self, "api_" + name)(*match.groups())
            return
        raise NotFoundError("Не найдено.")

    # --- обработчики API ---

    def api_health(self):
        self._json(200, {"ok": True})

    def api_templates_list(self):
        self._json(200, {"templates": templates.list_templates()})

    def api_library_list(self):
        self._json(200, {"items": library.list_items()})

    def api_library_open(self, item_id):
        self._json(200, library.open_folder(item_id))

    def api_library_launch(self, item_id):
        self._json(200, library.launch(item_id))

    def api_library_files(self, item_id):
        self._json(200, {"files": library.list_files(item_id)})

    def api_library_file_get(self, item_id):
        rel = parse_qs(urlparse(self.path).query).get("path", [""])[0]
        self._json(200, library.read_file(item_id, rel))

    def api_library_file_save(self, item_id):
        body = self._json_body()
        self._json(200, library.write_file(item_id, body.get("path"), body.get("content")))

    def api_library_remove(self, item_id):
        self._json(200, library.remove_item(item_id))

    def api_library_open_editor(self, item_id):
        self._json(200, library.open_in_editor(item_id))

    def api_library_preview(self, item_id):
        self._json(200, library.preview_info(item_id))

    def api_base_preview_file(self, item_id, rel):
        path = library.preview_file(item_id, unquote(rel))
        content_type = mimetypes.guess_type(str(path))[0] or "application/octet-stream"
        if content_type.startswith("text/") or content_type in ("application/javascript", "application/json", "image/svg+xml"):
            content_type += "; charset=utf-8"
        self._send_file(path, content_type, "no-cache")

    def api_apps_list(self):
        self._json(200, {"apps": store.list_apps()})

    def api_apps_create(self):
        body = self._json_body()
        template_slug = body.get("template")
        if template_slug in ("", "blank"):
            template_slug = None
        kind = body.get("kind")
        if kind == "":
            kind = None
        scope = body.get("scope")
        if scope == "":
            scope = None
        app_id, app = store.create_app(body.get("name"), template_slug, kind, scope)
        self._json(201, {"id": app_id, "app": app})

    def api_app_get(self, app_id):
        self._json(200, {"app": store.get_app(app_id)})

    def api_app_save(self, app_id):
        body = self._json_body()
        payload = body.get("app") if "app" in body else body
        self._json(200, {"app": store.save_app(app_id, payload)})

    def api_app_rename(self, app_id):
        body = self._json_body()
        self._json(200, {"app": store.rename_app(app_id, body.get("name"))})

    def api_app_delete(self, app_id):
        self._json(200, {"ok": True, "trash": store.delete_app(app_id)})

    def api_app_duplicate(self, app_id):
        new_id, app = store.duplicate_app(app_id)
        self._json(201, {"id": new_id, "app": app})

    def api_app_save_template(self, app_id):
        body = self._json_body()
        meta = templates.save_from_app(app_id, body.get("title"), body.get("description"))
        self._json(201, {"template": meta})

    def api_asset_add(self, app_id):
        body = self._json_body()
        self._json(201, {"url": store.add_asset(app_id, body.get("data"))})

    def api_chat_get(self, app_id):
        self._json(200, CHAT.get(app_id))

    def api_chat_send(self, app_id):
        body = self._json_body()
        CHAT.send(app_id, body.get("text"))
        self._json(202, {"status": "working"})

    def api_chat_stop(self, app_id):
        self._json(200, CHAT.stop(app_id))

    def api_chat_new(self, app_id):
        self._json(200, CHAT.new_chat(app_id))

    def api_asset_get(self, app_id, name):
        path = store.asset_file(app_id, name)
        self._send_file(path, store.asset_mime(path), "private, max-age=3600")

    # --- ввод и вывод ---

    def _json_body(self) -> dict:
        try:
            length = int(self.headers.get("Content-Length") or "0")
        except ValueError as exc:
            raise ValidationError("Некорректный заголовок Content-Length.") from exc
        if length <= 0:
            raise ValidationError("Пустое тело запроса.")
        if length > config.MAX_JSON_BYTES:
            raise ValidationError("Слишком большой запрос.")
        raw = self.rfile.read(length)
        try:
            data = json.loads(raw.decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError) as exc:
            raise ValidationError("Некорректный JSON в запросе.") from exc
        if not isinstance(data, dict):
            raise ValidationError("Ожидается JSON-объект.")
        return data

    def _json(self, status: int, payload) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        self.wfile.write(body)

    def _send_file(self, path: Path, content_type: str, cache: str) -> None:
        try:
            data = path.read_bytes()
        except OSError as exc:
            raise NotFoundError("Файл не найден.") from exc
        self.send_response(200)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", cache)
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        self.wfile.write(data)

    def _static(self, path: str) -> None:
        dist = Path(config.WEB_DIST).resolve()
        if not (dist / "index.html").is_file():
            raise NotFoundError("Интерфейс не собран: выполните в папке web команду npm run build.")
        rel = "index.html" if path in ("", "/") else path.lstrip("/")
        candidate = (dist / rel).resolve()
        if candidate != dist and not str(candidate).startswith(str(dist) + os.sep):
            raise NotFoundError("Не найдено.")
        cache = "no-cache"
        asset_dir = dist / "assets"
        is_built_asset = candidate != dist and str(candidate).startswith(str(asset_dir) + os.sep)
        if is_built_asset:
            cache = "public, max-age=31536000, immutable"
        elif not candidate.is_file():
            if "." in rel.rsplit("/", 1)[-1]:
                raise NotFoundError("Не найдено.")
            candidate = dist / "index.html"
        content_type = mimetypes.guess_type(str(candidate))[0] or "application/octet-stream"
        if content_type.startswith("text/") or content_type in ("application/javascript", "application/json", "image/svg+xml"):
            content_type += "; charset=utf-8"
        self._send_file(candidate, content_type, cache)

    def log_message(self, fmt, *args):
        # Пишем только действия (не GET) и ошибки: опрос чата каждую секунду не должен засорять консоль.
        status = str(args[1]) if len(args) > 1 else ""
        try:
            ok = int(status) < 400
        except ValueError:
            ok = True
        if self.command != "GET" or not ok:
            print(f"[{time.strftime('%H:%M:%S')}] {self.command} {urlparse(self.path).path} -> {status or '?'}", flush=True)
