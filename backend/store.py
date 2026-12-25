"""Приложения на диске: projects/<id>/{app.json, assets, chat.json}."""
from __future__ import annotations

import base64
import binascii
import json
import os
import re
import shutil
import sys
import uuid
from datetime import datetime
from pathlib import Path

from . import appdocs, config, schema, templates
from .errors import ConflictError, NotFoundError, ValidationError

APP_ID_RE = re.compile(r"^app-[a-f0-9]{6}$")
ASSET_NAME_RE = re.compile(r"^[a-f0-9]{10}\.(png|jpg|gif|webp)$")
TRASH_DIRNAME = "_удалённые"
BAK_NAME = "app.json.bak"


def _projects_dir() -> Path:
    return Path(config.PROJECTS_DIR)


def app_dir(app_id: str) -> Path:
    if not isinstance(app_id, str) or not APP_ID_RE.match(app_id):
        raise NotFoundError("Приложение не найдено.")
    path = _projects_dir() / app_id
    if not path.is_dir():
        raise NotFoundError("Приложение не найдено.")
    return path


def _write_json_atomic(path: Path, data) -> None:
    tmp = path.with_name(path.name + ".tmp")
    tmp.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    os.replace(tmp, path)


def _read_raw_app(app_folder: Path) -> dict:
    path = app_folder / "app.json"
    if not path.is_file():
        raise ValidationError("В папке приложения нет app.json.")
    try:
        raw = json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        raise ValidationError(f"app.json — некорректный JSON (строка {exc.lineno}): {exc.msg}") from exc
    except OSError as exc:
        raise ValidationError("Не удалось прочитать app.json.") from exc
    return raw


def _refresh_docs(app_folder: Path, app_id: str, name: str, kind: str = "site", scope: str = "project") -> None:
    try:
        appdocs.write_agents_doc(app_folder, app_id, name, kind, scope)
    except OSError as exc:
        raise ValidationError("Не удалось записать инструкцию агента (AGENTS.md).") from exc


def list_apps() -> list[dict]:
    pd = _projects_dir()
    if not pd.is_dir():
        return []
    items = []
    for folder in pd.iterdir():
        if not folder.is_dir() or not APP_ID_RE.match(folder.name):
            continue
        app_file = folder / "app.json"
        if not app_file.is_file():
            continue
        name = folder.name
        kind = "site"
        scope = "project"
        base_id = ""
        pages = 0
        valid = True
        try:
            raw = json.loads(app_file.read_text(encoding="utf-8"))
            if isinstance(raw, dict) and isinstance(raw.get("name"), str) and raw["name"].strip():
                name = raw["name"].strip()
            app = schema.validate_app(raw)
            pages = len(app["pages"])
            kind = app["kind"]
            scope = app["scope"]
            base_id = app.get("baseId", "")
        except (OSError, json.JSONDecodeError, ValidationError):
            valid = False
        try:
            updated = int(app_file.stat().st_mtime * 1000)
        except OSError:
            updated = 0
        items.append({"id": folder.name, "name": name, "kind": kind, "scope": scope, "baseId": base_id, "pages": pages, "valid": valid, "updatedAt": updated})
    items.sort(key=lambda a: a["updatedAt"], reverse=True)
    return items


def _new_app_folder() -> tuple[str, Path]:
    pd = _projects_dir()
    try:
        pd.mkdir(parents=True, exist_ok=True)
    except OSError as exc:
        raise ValidationError("Не удалось создать папку проектов.") from exc
    for _ in range(20):
        app_id = "app-" + uuid.uuid4().hex[:6]
        folder = pd / app_id
        if not folder.exists():
            return app_id, folder
    raise ConflictError("Не удалось подобрать свободный id приложения.")


def _drop_folder(folder: Path) -> None:
    try:
        shutil.rmtree(folder)
    except OSError:
        pass  # папку всё равно не используем: приложение не создано


def create_app(name, template_slug: str | None = None, kind: str | None = None, scope: str | None = None) -> tuple[str, dict]:
    clean_name = schema.validate_app_name(name)
    template_app = templates.load_template_app(template_slug) if template_slug else None
    app_id, folder = _new_app_folder()
    try:
        folder.mkdir()
        (folder / "assets").mkdir()
        if template_app is not None:
            app = templates.materialize(template_slug, template_app, app_id, folder)
            app["name"] = clean_name
            if kind:
                app["kind"] = kind
        else:
            app = schema.empty_app(clean_name, kind or "site", scope or "project")
        if scope:
            app["scope"] = scope
        app = schema.validate_app(app)
        _write_json_atomic(folder / "app.json", app)
        _refresh_docs(folder, app_id, clean_name, app["kind"], app["scope"])
    except ValidationError:
        _drop_folder(folder)
        raise
    except OSError as exc:
        _drop_folder(folder)
        raise ValidationError("Не удалось создать приложение на диске.") from exc
    return app_id, app


def create_app_from_payload(payload: dict) -> tuple[str, dict]:
    app = schema.validate_app(payload)
    app_id, folder = _new_app_folder()
    try:
        folder.mkdir()
        (folder / "assets").mkdir()
        _write_json_atomic(folder / "app.json", app)
        _refresh_docs(folder, app_id, app["name"], app["kind"], app["scope"])
    except ValidationError:
        _drop_folder(folder)
        raise
    except OSError as exc:
        _drop_folder(folder)
        raise ValidationError("Не удалось создать приложение на диске.") from exc
    return app_id, app


def duplicate_app(app_id: str) -> tuple[str, dict]:
    source = app_dir(app_id)
    app = schema.validate_app(_read_raw_app(source))
    name = (app["name"] + " (копия)")[: schema.MAX_NAME]
    app["name"] = schema.validate_app_name(name)
    new_id, folder = _new_app_folder()
    try:
        folder.mkdir()
        (folder / "assets").mkdir()
        assets = source / "assets"
        if assets.is_dir():
            shutil.copytree(assets, folder / "assets", dirs_exist_ok=True)
        (folder / "app.json").write_text(json.dumps(app, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        _refresh_docs(folder, new_id, app["name"], app["kind"], app["scope"])
    except OSError as exc:
        _drop_folder(folder)
        raise ValidationError("Не удалось создать копию приложения на диске.") from exc
    return new_id, app


def get_app(app_id: str) -> dict:
    folder = app_dir(app_id)
    return schema.validate_app(_read_raw_app(folder))


def save_app(app_id: str, payload) -> dict:
    folder = app_dir(app_id)
    app = schema.validate_app(payload)
    app_file = folder / "app.json"
    try:
        if app_file.is_file():
            shutil.copyfile(app_file, folder / BAK_NAME)  # предыдущая версия на случай отката вручную
        _write_json_atomic(app_file, app)
        _refresh_docs(folder, app_id, app["name"], app["kind"], app["scope"])
    except OSError as exc:
        raise ValidationError("Не удалось сохранить app.json.") from exc
    return app


def rename_app(app_id: str, name) -> dict:
    folder = app_dir(app_id)
    clean_name = schema.validate_app_name(name)
    app = schema.validate_app(_read_raw_app(folder))
    app["name"] = clean_name
    return save_app(app_id, app)


def delete_app(app_id: str) -> str:
    folder = app_dir(app_id)
    trash_root = _projects_dir() / TRASH_DIRNAME
    try:
        trash_root.mkdir(exist_ok=True)
        stamp = datetime.now().strftime("%Y%m%d-%H%M%S")
        target = trash_root / f"{app_id}_{stamp}"
        suffix = 1
        while target.exists():
            target = trash_root / f"{app_id}_{stamp}_{suffix}"
            suffix += 1
    except OSError as exc:
        raise ValidationError("Не удалось подготовить корзину для приложения.") from exc
    try:
        shutil.move(str(folder), str(target))
        return target.name
    except OSError:
        # На Windows папку может держать процесс OpenCode (у сессии/шелла рабочая папка внутри неё).
        # Тогда копируем всё в корзину и очищаем исходную; пустая занятая папка списку не мешает.
        try:
            shutil.copytree(folder, target, dirs_exist_ok=True)
            if not (target / "app.json").is_file():
                raise OSError("копия в корзине неполная")
        except OSError as exc:
            raise ValidationError("Не удалось скопировать приложение в корзину.") from exc
        try:
            shutil.rmtree(folder)
        except OSError as exc:
            print(f"[store] папка {folder.name} занята другим процессом, копия в корзине сохранена: {exc}", file=sys.stderr)
        return target.name


def _detect_image_ext(data: bytes) -> str | None:
    if data[:8] == b"\x89PNG\r\n\x1a\n":
        return "png"
    if data[:3] == b"\xff\xd8\xff":
        return "jpg"
    if data[:6] in (b"GIF87a", b"GIF89a"):
        return "gif"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "webp"
    return None


def add_asset(app_id: str, data_b64) -> str:
    folder = app_dir(app_id)
    if not isinstance(data_b64, str) or not data_b64.strip():
        raise ValidationError("Пустой файл.")
    payload = data_b64.strip()
    if payload.startswith("data:"):
        payload = payload.split(",", 1)[-1]
    try:
        data = base64.b64decode(payload, validate=True)
    except (binascii.Error, ValueError) as exc:
        raise ValidationError("Файл повреждён: не удалось прочитать данные.") from exc
    if not data:
        raise ValidationError("Пустой файл.")
    if len(data) > config.MAX_ASSET_BYTES:
        raise ValidationError("Картинка больше 6 МБ — сожмите или возьмите меньше.")
    ext = _detect_image_ext(data)
    if ext is None:
        raise ValidationError("Поддерживаются только PNG, JPG, WebP и GIF.")
    filename = uuid.uuid4().hex[:10] + "." + ext
    assets = folder / "assets"
    try:
        assets.mkdir(exist_ok=True)
        (assets / filename).write_bytes(data)
    except OSError as exc:
        raise ValidationError("Не удалось сохранить картинку.") from exc
    return f"/project-assets/{app_id}/{filename}"


def asset_file(app_id: str, name: str) -> Path:
    folder = app_dir(app_id)
    if not ASSET_NAME_RE.match(name or ""):
        raise NotFoundError("Файл не найден.")
    path = folder / "assets" / name
    if not path.is_file():
        raise NotFoundError("Файл не найден.")
    return path


def ensure_agent_docs(app_id: str) -> None:
    folder = app_dir(app_id)
    app = get_app(app_id)
    _refresh_docs(folder, app_id, app["name"], app["kind"], app["scope"])


ASSET_MIME = {"png": "image/png", "jpg": "image/jpeg", "gif": "image/gif", "webp": "image/webp"}


def asset_mime(path: Path) -> str:
    return ASSET_MIME.get(path.suffix.lstrip(".").lower(), "application/octet-stream")
