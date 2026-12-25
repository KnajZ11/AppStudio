"""Готовые шаблоны приложений: создают каркас без трат токенов агента."""
from __future__ import annotations

import json
import re
import shutil
from pathlib import Path

from . import config, schema
from .errors import ValidationError

SLUG_RE = re.compile(r"^[a-z0-9-]{2,40}$")
ASSET_REF_RE = re.compile(r"^/project-assets/[^/]+/([^/]+)$")
ASSET_DIR_NAME = "assets"


def _folder() -> Path:
    return Path(config.TEMPLATES_DIR)


def _read(slug: str) -> dict:
    if not isinstance(slug, str) or not SLUG_RE.match(slug):
        raise ValidationError("Неизвестный шаблон приложения.")
    path = _folder() / f"{slug}.json"
    if not path.is_file():
        raise ValidationError("Неизвестный шаблон приложения.")
    try:
        raw = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        raise ValidationError("Шаблон повреждён и не читается.") from exc
    if not isinstance(raw, dict) or raw.get("slug") != slug:
        raise ValidationError("Шаблон повреждён: не совпадает имя.")
    return raw


def list_templates() -> list[dict]:
    folder = _folder()
    if not folder.is_dir():
        return []
    items = []
    for path in sorted(folder.glob("*.json")):
        try:
            raw = _read(path.stem)
            app = schema.validate_app(raw.get("app"))
        except ValidationError:
            continue  # битый шаблон не показываем в меню; остальные работают
        items.append({
            "slug": raw["slug"],
            "kind": app["kind"],
            "custom": bool(raw.get("custom")),
            "title": str(raw.get("title") or path.stem),
            "description": str(raw.get("description") or ""),
            "accent": str(raw.get("accent") or app["theme"]["accent"]),
            "pages": len(app["pages"]),
            "blocks": sum(len(page["blocks"]) for page in app["pages"]),
        })
    # свои основы — первыми, чтобы их было видно сразу
    items.sort(key=lambda item: (0 if item["custom"] else 1, item["title"].lower()))
    return items


def load_template_app(slug: str) -> dict:
    raw = _read(slug)
    app = schema.validate_app(raw.get("app"))
    return app


def template_assets_dir(slug: str) -> Path:
    return _folder() / ASSET_DIR_NAME / slug


def _collect_asset_names(value, out: set[str]) -> None:
    if isinstance(value, str):
        match = ASSET_REF_RE.match(value)
        if match:
            out.add(match.group(1))
    elif isinstance(value, dict):
        for item in value.values():
            _collect_asset_names(item, out)
    elif isinstance(value, list):
        for item in value:
            _collect_asset_names(item, out)


def materialize(slug: str, app: dict, app_id: str, app_folder: Path) -> dict:
    """Скопировать картинки основы в новое приложение и переписать пути /project-assets/<id>/."""
    source_assets = template_assets_dir(slug)
    if not source_assets.is_dir():
        return app
    files = {path.name: path for path in source_assets.iterdir() if path.is_file()}
    if not files:
        return app
    target_dir = Path(app_folder) / ASSET_DIR_NAME
    try:
        target_dir.mkdir(parents=True, exist_ok=True)
        for name, path in files.items():
            shutil.copyfile(path, target_dir / name)
    except OSError as exc:
        raise ValidationError("Не удалось скопировать картинки из основы.") from exc

    def rewrite(value):
        if isinstance(value, str):
            match = ASSET_REF_RE.match(value)
            if match and match.group(1) in files:
                return f"/project-assets/{app_id}/{match.group(1)}"
            return value
        if isinstance(value, dict):
            return {key: rewrite(item) for key, item in value.items()}
        if isinstance(value, list):
            return [rewrite(item) for item in value]
        return value

    return rewrite(app)


def save_from_app(app_id: str, title=None, description=None) -> dict:
    """Сохранить приложение как основу: app.json + картинки лягут в templates/."""
    from . import store  # локальный импорт: store сам импортирует templates

    app = store.get_app(app_id)
    source_folder = store.app_dir(app_id)
    clean_title = " ".join(str(title or "").split()) if title else app["name"]
    clean_title = (clean_title or app["name"])[:60]
    pages = len(app["pages"])
    blocks = sum(len(page["blocks"]) for page in app["pages"])
    clean_desc = " ".join(str(description or "").split()) if description else ""
    if not clean_desc:
        clean_desc = f"Моя основа · {pages} стр., {blocks} блоков"

    # если этот заказ уже сохраняли как основу — обновляем её, а не плодим копии
    existing_slug = None
    for path in sorted(_folder().glob("*.json")):
        try:
            raw = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            continue
        if isinstance(raw, dict) and raw.get("fromApp") == app_id:
            existing_slug = str(raw.get("slug") or path.stem)
            break
    if existing_slug:
        slug = existing_slug
    else:
        base = "base-" + app_id.rsplit("-", 1)[-1]
        slug = base
        counter = 2
        while (_folder() / f"{slug}.json").exists():
            slug = f"{base}-{counter}"
            counter += 1
        if not SLUG_RE.match(slug):
            raise ValidationError("Не удалось подобрать имя основы.")

    names: set[str] = set()
    _collect_asset_names(app, names)
    target_assets = template_assets_dir(slug)
    try:
        if target_assets.exists():
            shutil.rmtree(target_assets)
        if names:
            target_assets.mkdir(parents=True, exist_ok=True)
            for name in sorted(names):
                source = source_folder / ASSET_DIR_NAME / name
                if not source.is_file():
                    raise ValidationError(f"В приложении не хватает картинки {name} — основа не сохранена.")
                shutil.copyfile(source, target_assets / name)
    except OSError as exc:
        raise ValidationError("Не удалось скопировать картинки основы на диск.") from exc

    payload = {
        "slug": slug,
        "title": clean_title,
        "description": clean_desc,
        "accent": app["theme"]["accent"],
        "kind": app["kind"],
        "custom": True,
        "fromApp": app_id,
        "app": app,
    }
    target_file = _folder() / f"{slug}.json"
    tmp = target_file.with_name(target_file.name + ".tmp")
    try:
        tmp.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        tmp.replace(target_file)
    except OSError as exc:
        raise ValidationError("Не удалось сохранить основу на диск.") from exc
    return {
        "slug": slug,
        "kind": app["kind"],
        "custom": True,
        "title": clean_title,
        "description": clean_desc,
        "accent": payload["accent"],
        "pages": pages,
        "blocks": blocks,
    }
