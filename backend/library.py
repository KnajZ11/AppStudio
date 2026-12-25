"""Готовые приложения-основы AppStudio: реестр bases/registry.json, открытие папок и запуск."""
from __future__ import annotations

import json
import os
import re
import shutil
import socket
import subprocess
import time
from pathlib import Path
from urllib.parse import urlparse

from . import config
from .errors import AppError, NotFoundError, ValidationError

ID_RE = re.compile(r"^[a-z0-9-]{2,40}$")
CATEGORIES = ("web", "mobile", "bot", "desktop", "plugin")
EXCLUDED_DIRS = {
    ".git", "node_modules", ".venv", "venv", "env", "__pycache__", ".pytest_cache", ".mypy_cache",
    ".ruff_cache", ".gradle", ".expo", "dist", "build", "cache", ".cache", "backups", "backup",
    "artifacts", "coverage", "session", "sessions", "runtimes", "assets", "bin",
}
SECRET_FILE_NAMES = {".env"}
SKIP_FILE_EXTS = {".db", ".sqlite", ".sqlite3", ".session", ".pem", ".key", ".p12", ".pfx"}
BINARY_EXTS = {
    ".png", ".jpg", ".jpeg", ".gif", ".webp", ".bmp", ".ico", ".mp3", ".wav", ".ogg", ".mp4", ".webm",
    ".mov", ".avi", ".zip", ".rar", ".7z", ".gz", ".tar", ".apk", ".exe", ".dll", ".so", ".dylib",
    ".pdf", ".woff", ".woff2", ".ttf", ".otf", ".jar", ".class", ".pyc", ".o", ".a", ".lib", ".bin",
    ".dat", ".wasm",
}
MAX_EDIT_BYTES = 400_000
MAX_FILES = 400
ALLOWED_DOT_FILES = {".gitignore", ".gitattributes", ".editorconfig", ".env.example"}


def _registry_file() -> Path:
    return Path(config.BASES_DIR) / "registry.json"


def _read_items() -> list[dict]:
    path = _registry_file()
    if not path.is_file():
        return []
    try:
        raw = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        raise ValidationError("Не удалось прочитать реестр основ (bases\\registry.json).") from exc
    items = raw.get("items") if isinstance(raw, dict) else None
    if not isinstance(items, list):
        raise ValidationError("Реестр основ повреждён: нет списка items.")
    clean = []
    seen: set[str] = set()
    for item in items:
        if not isinstance(item, dict):
            continue
        item_id = item.get("id")
        name = item.get("name")
        folder = item.get("path")
        if not isinstance(item_id, str) or not ID_RE.match(item_id) or item_id in seen:
            continue
        if not isinstance(name, str) or not name.strip():
            continue
        if not isinstance(folder, str) or not folder.strip():
            continue
        seen.add(item_id)
        category = item.get("category") if item.get("category") in CATEGORIES else "desktop"
        clean.append({
            "id": item_id,
            "name": name.strip(),
            "category": category,
            "stack": str(item.get("stack") or ""),
            "summary": str(item.get("summary") or ""),
            "take": str(item.get("take") or ""),
            "path": folder.strip(),
            "launch": str(item.get("launch") or ""),
            "source": str(item.get("source") or ""),
            "preview": item.get("preview") if isinstance(item.get("preview"), dict) else None,
            "hidden": bool(item.get("hidden")),
        })
    return clean


def _normalize_preview(item_id: str, folder: Path, raw) -> dict | None:
    if not isinstance(raw, dict):
        return None
    kind = raw.get("kind")
    try:
        root = folder.resolve()
    except OSError:
        return None
    if kind == "url":
        url = raw.get("url")
        if not isinstance(url, str) or not url.startswith(("http://127.0.0.1:", "http://localhost:")):
            return None
        parsed = urlparse(url)
        host = parsed.hostname or "127.0.0.1"
        port = parsed.port or 80
        ready = False
        try:
            with socket.create_connection((host, port), timeout=0.3):
                ready = True
        except OSError:
            ready = False
        frame = "phone" if raw.get("frame") == "phone" else ""
        return {"kind": "url", "url": url, "ready": ready, "label": str(raw.get("label") or ""), "frame": frame}
    if kind == "static":
        rel = raw.get("entry")
        if not isinstance(rel, str) or not rel.strip():
            return None
        try:
            target = (root / rel).resolve()
        except OSError:
            return None
        if target.is_file() and str(target).startswith(str(root) + os.sep):
            safe = rel.replace("\\", "/").lstrip("/")
            return {"kind": "static", "url": f"/base-preview/{item_id}/{safe}", "ready": True, "label": str(raw.get("label") or "")}
        return None
    if kind == "images":
        files = raw.get("files") if isinstance(raw.get("files"), list) else []
        images = []
        for rel in files:
            if not isinstance(rel, str) or not rel.strip():
                continue
            try:
                target = (root / rel).resolve()
            except OSError:
                continue
            ext = target.suffix.lower()
            if target.is_file() and str(target).startswith(str(root) + os.sep) and ext in (".png", ".jpg", ".jpeg", ".webp", ".gif"):
                images.append({"path": rel.replace("\\", "/"), "url": f"/base-preview/{item_id}/{rel.replace(os.sep, '/').lstrip('/')}"})
        if images:
            return {"kind": "images", "images": images, "ready": True, "label": str(raw.get("label") or "")}
        return None
    return None


def open_in_editor(item_id: str) -> dict:
    item, folder = _find(item_id)
    preview = _normalize_preview(item_id, folder, item.get("preview"))
    from . import library_app, store

    for existing in store.list_apps():
        if existing.get("baseId") != item_id or not existing.get("valid"):
            continue
        try:
            app = store.get_app(existing["id"])
        except AppError:
            continue
        return {"appId": existing["id"], "created": False, "app": app}
    payload = library_app.build_editor_app(item, preview)
    app_id, app = store.create_app_from_payload(payload)
    return {"appId": app_id, "created": True, "app": app}


def remove_item(item_id: str) -> dict:
    if not isinstance(item_id, str) or not ID_RE.match(item_id):
        raise NotFoundError("Приложение не найдено в каталоге.")
    path = _registry_file()
    if not path.is_file():
        raise NotFoundError("Приложение не найдено в каталоге.")
    try:
        raw = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        raise ValidationError("Не удалось прочитать реестр основ (bases\\registry.json).") from exc
    items = raw.get("items") if isinstance(raw, dict) else None
    if not isinstance(items, list):
        raise ValidationError("Реестр основ повреждён: нет списка items.")
    matches = [i for i, item in enumerate(items) if isinstance(item, dict) and item.get("id") == item_id]
    if not matches:
        raise NotFoundError("Приложение не найдено в каталоге.")
    backup_dir = Path(config.REGISTRY_BACKUP_DIR)
    try:
        backup_dir.mkdir(parents=True, exist_ok=True)
        stamp = time.strftime("%Y%m%d-%H%M%S")
        backup_path = backup_dir / f"{stamp}__registry.json"
        counter = 2
        while backup_path.exists():
            backup_path = backup_dir / f"{stamp}__registry_{counter}.json"
            counter += 1
        shutil.copyfile(path, backup_path)
    except OSError as exc:
        raise ValidationError("Не удалось сделать резервную копию реестра — запись не удалена.") from exc
    removed = items[matches[0]]
    drop = set(matches)
    items[:] = [item for i, item in enumerate(items) if i not in drop]
    try:
        tmp = path.with_name(path.name + ".tmp")
        tmp.write_text(json.dumps(raw, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        os.replace(tmp, path)
    except OSError as exc:
        raise ValidationError("Не удалось обновить реестр основ.") from exc
    return {
        "ok": True,
        "id": item_id,
        "name": str(removed.get("name") or ""),
        "backup": backup_path.name,
        "remaining": len(items),
    }

def preview_info(item_id: str) -> dict:
    item, folder = _find(item_id)
    return {"preview": _normalize_preview(item_id, folder, item.get("preview"))}


def preview_file(item_id: str, rel) -> Path:
    _, folder = _find(item_id)
    if not isinstance(rel, str) or not rel.strip():
        raise NotFoundError("Файл не найден.")
    normalized = rel.replace("\\", "/").strip()
    if normalized.startswith("/") or ":" in normalized or "\x00" in normalized:
        raise NotFoundError("Файл не найден.")
    parts = [part for part in normalized.split("/") if part]
    if not parts or ".." in parts or any(part in EXCLUDED_DIRS for part in parts[:-1]):
        raise NotFoundError("Файл не найден.")
    if parts[-1].startswith(".") and parts[-1] not in ALLOWED_DOT_FILES:
        raise NotFoundError("Файл не найден.")
    root = folder.resolve()
    try:
        target = (root / "/".join(parts)).resolve()
    except OSError as exc:
        raise NotFoundError("Файл не найден.") from exc
    if not str(target).startswith(str(root) + os.sep) or not target.is_file():
        raise NotFoundError("Файл не найден.")
    if target.name in SECRET_FILE_NAMES or target.suffix.lower() in SKIP_FILE_EXTS:
        raise NotFoundError("Файл не найден.")
    return target


def _launch_target(item: dict, folder: Path) -> Path | None:
    name = item.get("launch") or ""
    if not name:
        return None
    try:
        root = folder.resolve()
        target = (folder / name).resolve()
    except OSError:
        return None
    if target.is_file() and str(target).startswith(str(root) + os.sep):
        return target
    return None


def list_items() -> list[dict]:
    result = []
    for item in _read_items():
        if item.get("hidden"):
            continue
        folder = Path(item["path"])
        exists = folder.is_dir()
        result.append({
            **item,
            "preview": _normalize_preview(item["id"], folder, item.get("preview")) if exists else None,
            "exists": exists,
            "canLaunch": _launch_target(item, folder) is not None,
        })
    order = {name: index for index, name in enumerate(CATEGORIES)}
    result.sort(key=lambda x: (order.get(x["category"], 99), x["name"].lower()))
    return result


def _find(item_id: str) -> tuple[dict, Path]:
    if not isinstance(item_id, str) or not ID_RE.match(item_id):
        raise NotFoundError("Основа не найдена.")
    for item in _read_items():
        if item["id"] != item_id:
            continue
        folder = Path(item["path"])
        if not folder.is_dir():
            raise ValidationError("Папка приложения не найдена: " + item["path"])
        return item, folder
    raise NotFoundError("Основа не найдена.")


def open_folder(item_id: str) -> dict:
    _, folder = _find(item_id)
    try:
        os.startfile(str(folder))
    except OSError as exc:
        raise ValidationError("Не удалось открыть папку в проводнике.") from exc
    return {"ok": True}


def launch(item_id: str) -> dict:
    item, folder = _find(item_id)
    target = _launch_target(item, folder)
    if target is None:
        if not item.get("launch"):
            raise ValidationError("У этого приложения нет команды запуска — откройте папку.")
        raise ValidationError("Файл запуска не найден в папке приложения.")
    try:
        if target.suffix.lower() == ".vbs":
            subprocess.Popen(["wscript", "//nologo", str(target)], cwd=str(folder))
        else:
            os.startfile(str(target))
    except OSError as exc:
        raise ValidationError("Не удалось запустить приложение.") from exc
    return {"ok": True}


# --- файлы приложений из каталога: просмотр и правка ---

def _editable_by_name(name: str, size: int) -> bool:
    ext = Path(name).suffix.lower()
    if ext in SKIP_FILE_EXTS or ext in BINARY_EXTS:
        return False
    return size <= MAX_EDIT_BYTES


def list_files(item_id: str) -> list[dict]:
    _, folder = _find(item_id)
    root = folder.resolve()
    found: list[dict] = []
    for current, dirs, names in os.walk(root):
        dirs[:] = sorted(d for d in dirs if d not in EXCLUDED_DIRS and not d.startswith("."))
        for name in sorted(names):
            if name in SECRET_FILE_NAMES:
                continue
            if name.startswith(".") and name not in ALLOWED_DOT_FILES:
                continue
            if Path(name).suffix.lower() in SKIP_FILE_EXTS:
                continue
            path = Path(current) / name
            try:
                size = path.stat().st_size
            except OSError:
                continue
            found.append({
                "path": path.relative_to(root).as_posix(),
                "size": size,
                "editable": _editable_by_name(name, size),
            })
            if len(found) >= MAX_FILES:
                break
        if len(found) >= MAX_FILES:
            break
    found.sort(key=lambda item: (item["path"].count("/"), item["path"].lower()))
    return found


def _resolve_file(folder: Path, rel) -> Path:
    if not isinstance(rel, str) or not rel.strip():
        raise ValidationError("Не указан файл.")
    normalized = rel.replace("\\", "/").strip()
    if (
        normalized.startswith("/")
        or ":" in normalized
        or normalized.startswith("..")
        or "/../" in normalized
        or normalized.endswith("/..")
        or "\x00" in normalized
    ):
        raise ValidationError("Недопустимый путь к файлу.")
    root = folder.resolve()
    try:
        target = (root / normalized).resolve()
    except OSError as exc:
        raise ValidationError("Недопустимый путь к файлу.") from exc
    if not str(target).startswith(str(root) + os.sep):
        raise ValidationError("Недопустимый путь к файлу.")
    if target.name in SECRET_FILE_NAMES or target.suffix.lower() in SKIP_FILE_EXTS:
        raise ValidationError("Этот файл закрыт для редактирования.")
    if not target.is_file():
        raise NotFoundError("Файл не найден.")
    return target


def read_file(item_id: str, rel) -> dict:
    _, folder = _find(item_id)
    target = _resolve_file(folder, rel)
    try:
        size = target.stat().st_size
        if size > MAX_EDIT_BYTES:
            raise ValidationError("Файл больше 400 КБ — откройте его в другом редакторе.")
        data = target.read_bytes()
    except OSError as exc:
        raise ValidationError("Не удалось прочитать файл.") from exc
    if b"\x00" in data[:8000]:
        raise ValidationError("Файл бинарный — редактор его не откроет.")
    try:
        text = data.decode("utf-8-sig")
    except UnicodeDecodeError as exc:
        raise ValidationError("Файл не в кодировке UTF-8 — редактирование недоступно.") from exc
    return {"path": target.relative_to(folder.resolve()).as_posix(), "content": text, "size": size}


def write_file(item_id: str, rel, content) -> dict:
    _, folder = _find(item_id)
    target = _resolve_file(folder, rel)
    if not isinstance(content, str):
        raise ValidationError("Нет текста файла.")
    try:
        data = content.encode("utf-8")
    except UnicodeEncodeError as exc:
        raise ValidationError("Текст нельзя сохранить в UTF-8.") from exc
    if len(data) > MAX_EDIT_BYTES:
        raise ValidationError("Файл больше 400 КБ — сохраните его в другом редакторе.")
    root = folder.resolve()
    rel_path = target.relative_to(root).as_posix()
    backup_name = ""
    try:
        backup_dir = Path(config.BASE_BACKUP_DIR) / item_id
        backup_dir.mkdir(parents=True, exist_ok=True)
        stamp = time.strftime("%Y%m%d-%H%M%S")
        flat = rel_path.replace("/", "__")
        if len(flat) > 90:
            flat = flat[-90:]
        backup_path = backup_dir / f"{stamp}__{flat}"
        counter = 2
        while backup_path.exists():
            backup_path = backup_dir / f"{stamp}__{flat}_{counter}"
            counter += 1
        shutil.copyfile(target, backup_path)
        backup_name = backup_path.name
        tmp = target.with_name(target.name + ".appstudio.tmp")
        tmp.write_bytes(data)
        os.replace(tmp, target)
    except OSError as exc:
        raise ValidationError("Не удалось сохранить файл.") from exc
    return {"ok": True, "path": rel_path, "backup": backup_name}
