"""Редактируемое приложение Мастерской из записи «Мои приложения» (обёртка вокруг основы)."""
from __future__ import annotations

from . import schema

EMPTY_TARGET = {"kind": "", "pageId": "", "url": ""}


def _clip(value, limit: int) -> str:
    return " ".join(str(value or "").split())[:limit]


def _main_block(item: dict, preview: dict | None, kind: str, name: str, summary: str) -> dict:
    if kind == "bot":
        return {
            "id": "b_chat01",
            "type": "chat",
            "props": {
                "title": "Как работает бот",
                "botName": name,
                "greeting": summary or "Здравствуйте! Чем помочь?",
                "replies": ["Записаться", "Свободное время", "Задать вопрос"],
                "buttonLabel": "",
                "buttonTarget": dict(EMPTY_TARGET),
            },
            "style": {},
        }
    if preview and preview.get("kind") in ("url", "static") and preview.get("url"):
        frame = preview.get("frame") or ("phone" if item.get("category") == "mobile" else "wide")
        if frame not in ("wide", "phone"):
            frame = "wide"
        return {
            "id": "b_embed01",
            "type": "embed",
            "props": {"title": name, "url": preview["url"], "baseId": str(item.get("id") or ""), "frame": frame},
            "style": {},
        }
    if preview and preview.get("kind") == "images" and preview.get("images"):
        url = preview["images"][0].get("url") or ""
        frame = "phone" if item.get("category") == "mobile" else "wide"
        return {
            "id": "b_embed01",
            "type": "embed",
            "props": {"title": name, "url": url, "baseId": str(item.get("id") or ""), "frame": frame},
            "style": {},
        }
    parts = []
    if summary:
        parts.append(summary)
    if item.get("take"):
        parts.append("Что взять: " + str(item["take"]).strip())
    if item.get("stack"):
        parts.append("Стек: " + str(item["stack"]).strip())
    if item.get("source"):
        parts.append("Источник: " + str(item["source"]).strip())
    fallback = "\n\n".join(parts)[:4000] or "У этой основы пока нет готового интерфейса — добавьте блоки и оформите экран."
    return {"id": "b_text01", "type": "text", "props": {"text": fallback}, "style": {}}


def build_editor_app(item: dict, preview: dict | None) -> dict:
    name = _clip(item.get("name") or "Приложение", schema.MAX_NAME) or "Приложение"
    summary = _clip(item.get("summary") or "", 400)
    kind = "bot" if item.get("category") == "bot" else "app"
    hero = {
        "id": "b_hero01",
        "type": "hero",
        "props": {
            "eyebrow": "Мои приложения",
            "title": name,
            "subtitle": summary,
            "image": "",
            "buttonLabel": "О приложении",
            "buttonTarget": {"kind": "page", "pageId": "p_about", "url": ""},
        },
        "style": {},
    }
    about_parts = []
    if summary:
        about_parts.append(summary)
    if item.get("take"):
        about_parts.append("Что взять: " + str(item["take"]).strip())
    if item.get("stack"):
        about_parts.append("Стек: " + str(item["stack"]).strip())
    if item.get("source"):
        about_parts.append("Источник: " + str(item["source"]).strip())
    about_text = "\n\n".join(about_parts)[:4000] or "Основу можно использовать как код для нового приложения."
    pages = [
        {"id": "p_main", "title": "Главная", "blocks": [hero, _main_block(item, preview, kind, name, summary)]},
        {
            "id": "p_about",
            "title": "О приложении",
            "blocks": [
                {"id": "b_about01", "type": "heading", "props": {"text": "О приложении"}, "style": {}},
                {"id": "b_about02", "type": "text", "props": {"text": about_text}, "style": {}},
                {
                    "id": "b_back01",
                    "type": "button",
                    "props": {"label": "На главную", "target": {"kind": "page", "pageId": "p_main", "url": ""}},
                    "style": {},
                },
            ],
        },
    ]
    return {
        "version": 1,
        "kind": kind,
        "scope": "project",
        "name": name,
        "baseId": str(item.get("id") or ""),
        "theme": schema.default_theme(),
        "pages": pages,
    }
