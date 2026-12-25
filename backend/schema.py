"""Проверка и нормализация app.json — единственное место, где описан формат."""
from __future__ import annotations

import re
from typing import Any

from .errors import ValidationError

HEX_COLOR_RE = re.compile(r"^#[0-9a-fA-F]{6}$")
ID_RE = re.compile(r"^[A-Za-z0-9_-]{3,40}$")

BLOCK_TYPES = (
    "hero", "heading", "text", "image", "button", "cards", "list", "contacts", "divider",
    "embed", "shortcuts", "chat", "cart", "timer", "faq",
    "form", "booking", "calculator", "checklist", "poll", "counter", "notes",
    "steps", "reviews", "botCommands",
    "nutritionNav", "nutritionDate", "nutritionPlate", "nutritionFoodLog", "nutritionMealSupplements",
    "nutritionDaySummary", "nutritionDiaryMeals", "nutritionSupplements", "nutritionSupplementsDay",
    "nutritionRemindersForm", "nutritionRemindersList", "nutritionReportControls", "nutritionReportDoc",
    "nutritionProfileCard", "nutritionLabs", "nutritionDoctor", "nutritionReset", "nutritionDoctorFooter",
)
KINDS = ("site", "app", "miniapp", "bot")
SCOPES = ("project", "order")
FONT_KINDS = ("sans", "serif", "mono")
BG_TOKENS = ("bg", "surface", "ink", "accent")
FG_TOKENS = ("white", "ink", "muted", "accent")
SIZE_TOKENS = ("s", "m", "l")
WIDTH_TOKENS = ("full", "half", "third")
ALIGN_TOKENS = ("left", "center", "right")
TARGET_KINDS = ("", "page", "url")

MAX_NAME = 60
MAX_PAGES = 30
MAX_BLOCKS_PER_PAGE = 120
MAX_CARDS = 8
MAX_LIST_ITEMS = 12
MAX_SHORTCUTS = 8
MAX_CHAT_REPLIES = 6
MAX_CART_ITEMS = 12
MAX_FAQ_ITEMS = 10
MAX_BOOKING_SERVICES = 6
MAX_CHECKLIST_ITEMS = 12
MAX_POLL_OPTIONS = 6
MAX_STEPS = 8
MAX_REVIEWS = 8
MAX_BOT_COMMANDS = 15
BASE_ID_RE = re.compile(r"^[a-z0-9-]{2,40}$")
EMBED_PREFIXES = ("http://127.0.0.1:", "http://localhost:", "/base-preview/")
DEFAULT_FONT = "sans"


def _fail(where: str, message: str):
    raise ValidationError(f"{where}: {message}")


def _is_hex(value: Any) -> bool:
    return isinstance(value, str) and bool(HEX_COLOR_RE.match(value))


def _text(value: Any, where: str, limit: int, *, required: bool = False) -> str:
    if value is None:
        value = ""
    if not isinstance(value, str):
        _fail(where, "нужна строка")
    value = value.strip()
    if required and not value:
        _fail(where, "поле обязательно")
    if len(value) > limit:
        _fail(where, f"длиннее {limit} знаков")
    return value


def _enum(value: Any, where: str, allowed: tuple[str, ...]) -> str:
    if not isinstance(value, str) or value not in allowed:
        _fail(where, "допустимо: " + ", ".join(repr(x) for x in allowed))
    return value


def _check_keys(raw: dict, where: str, allowed: tuple[str, ...]):
    for key in raw:
        if key not in allowed:
            _fail(f"{where}.{key}", "неизвестное поле")


def _image_ref(value: Any, where: str) -> str:
    value = _text(value, where, 500)
    if value and not value.startswith(("/project-assets/", "http://", "https://")):
        _fail(where, "путь к картинке должен начинаться с /project-assets/ или http(s)://")
    return value


def _target(raw: Any, where: str) -> dict:
    if raw is None:
        raw = {}
    if not isinstance(raw, dict):
        _fail(where, "нужен объект {kind, pageId, url}")
    _check_keys(raw, where, ("kind", "pageId", "url"))
    kind = _text(raw.get("kind", ""), f"{where}.kind", 10)
    if kind not in TARGET_KINDS:
        _fail(f"{where}.kind", "допустимо: '', 'page', 'url'")
    page_id = _text(raw.get("pageId", ""), f"{where}.pageId", 40)
    if page_id and not ID_RE.match(page_id):
        _fail(f"{where}.pageId", "недопустимый id страницы")
    url = _text(raw.get("url", ""), f"{where}.url", 500)
    if url and not url.startswith(("http://", "https://", "mailto:", "tel:")):
        _fail(f"{where}.url", "ссылка должна начинаться с http://, https://, mailto: или tel:")
    if kind == "page" and not page_id:
        _fail(f"{where}.pageId", "для kind=page нужен pageId")
    if kind == "url" and not url:
        _fail(f"{where}.url", "для kind=url нужна ссылка")
    if kind == "page":
        return {"kind": "page", "pageId": page_id, "url": ""}
    if kind == "url":
        return {"kind": "url", "pageId": "", "url": url}
    return {"kind": "", "pageId": "", "url": ""}


def validate_theme(raw: Any, where: str) -> dict:
    if not isinstance(raw, dict):
        _fail(where, "нужен объект темы")
    _check_keys(raw, where, ("bg", "text", "surface", "accent", "font", "backgroundImage"))
    out = {}
    for key in ("bg", "text", "surface", "accent"):
        value = raw.get(key)
        if not _is_hex(value):
            _fail(f"{where}.{key}", "нужен цвет вида #RRGGBB")
        out[key] = value.upper()
    font = raw.get("font", DEFAULT_FONT)
    out["font"] = _enum(font, f"{where}.font", FONT_KINDS)
    out["backgroundImage"] = _image_ref(raw.get("backgroundImage", ""), f"{where}.backgroundImage")
    return out


def _style_color(value: Any, where: str, tokens: tuple[str, ...]) -> str:
    if isinstance(value, str) and value in tokens:
        return value
    if _is_hex(value):
        return value.upper()
    _fail(where, "неподдерживаемый цвет")


def validate_style(raw: Any, where: str) -> dict:
    if raw is None:
        return {}
    if not isinstance(raw, dict):
        _fail(where, "нужен объект стиля")
    out: dict[str, str] = {}
    for key, value in raw.items():
        if key not in ("background", "color", "size", "width", "align"):
            _fail(f"{where}.{key}", "неизвестное поле стиля")
        if value is None or value == "":
            continue
        if key == "background":
            out[key] = _style_color(value, f"{where}.{key}", BG_TOKENS)
        elif key == "color":
            out[key] = _style_color(value, f"{where}.{key}", FG_TOKENS)
        elif key == "size":
            out[key] = _enum(value, f"{where}.{key}", SIZE_TOKENS)
        elif key == "width":
            out[key] = _enum(value, f"{where}.{key}", WIDTH_TOKENS)
        else:
            out[key] = _enum(value, f"{where}.{key}", ALIGN_TOKENS)
    return out


def _props_hero(raw: dict, where: str) -> dict:
    allowed = ("eyebrow", "title", "subtitle", "image", "buttonLabel", "buttonTarget")
    _check_keys(raw, where, allowed)
    return {
        "eyebrow": _text(raw.get("eyebrow", ""), f"{where}.eyebrow", 80),
        "title": _text(raw.get("title", ""), f"{where}.title", 140),
        "subtitle": _text(raw.get("subtitle", ""), f"{where}.subtitle", 400),
        "image": _image_ref(raw.get("image", ""), f"{where}.image"),
        "buttonLabel": _text(raw.get("buttonLabel", ""), f"{where}.buttonLabel", 60),
        "buttonTarget": _target(raw.get("buttonTarget"), f"{where}.buttonTarget"),
    }


def _props_heading(raw: dict, where: str) -> dict:
    _check_keys(raw, where, ("text",))
    return {"text": _text(raw.get("text", ""), f"{where}.text", 160)}


def _props_text(raw: dict, where: str) -> dict:
    _check_keys(raw, where, ("text",))
    return {"text": _text(raw.get("text", ""), f"{where}.text", 4000)}


def _props_image(raw: dict, where: str) -> dict:
    _check_keys(raw, where, ("src", "alt", "caption"))
    return {
        "src": _image_ref(raw.get("src", ""), f"{where}.src"),
        "alt": _text(raw.get("alt", ""), f"{where}.alt", 200),
        "caption": _text(raw.get("caption", ""), f"{where}.caption", 200),
    }


def _props_button(raw: dict, where: str) -> dict:
    _check_keys(raw, where, ("label", "target"))
    return {
        "label": _text(raw.get("label", ""), f"{where}.label", 60),
        "target": _target(raw.get("target"), f"{where}.target"),
    }


def _props_cards(raw: dict, where: str) -> dict:
    _check_keys(raw, where, ("title", "columns", "items", "image"))
    columns = raw.get("columns", "3")
    if not isinstance(columns, str) or columns not in ("2", "3"):
        _fail(f"{where}.columns", "допустимо: '2' или '3'")
    items_raw = raw.get("items", [])
    if not isinstance(items_raw, list):
        _fail(f"{where}.items", "нужен массив карточек")
    if len(items_raw) > MAX_CARDS:
        _fail(f"{where}.items", f"не больше {MAX_CARDS} карточек")
    items = []
    for i, item in enumerate(items_raw):
        iw = f"{where}.items[{i}]"
        if not isinstance(item, dict):
            _fail(iw, "нужен объект {title, text, meta, image}")
        _check_keys(item, iw, ("title", "text", "meta", "image"))
        items.append({
            "title": _text(item.get("title", ""), f"{iw}.title", 80),
            "text": _text(item.get("text", ""), f"{iw}.text", 300),
            "meta": _text(item.get("meta", ""), f"{iw}.meta", 30),
            "image": _image_ref(item.get("image", ""), f"{iw}.image"),
        })
    return {
        "title": _text(raw.get("title", ""), f"{where}.title", 120),
        "columns": columns,
        "items": items,
        "image": _image_ref(raw.get("image", ""), f"{where}.image"),
    }


def _props_list(raw: dict, where: str) -> dict:
    _check_keys(raw, where, ("title", "items"))
    items_raw = raw.get("items", [])
    if not isinstance(items_raw, list):
        _fail(f"{where}.items", "нужен массив строк")
    if len(items_raw) > MAX_LIST_ITEMS:
        _fail(f"{where}.items", f"не больше {MAX_LIST_ITEMS} пунктов")
    items = []
    for i, item in enumerate(items_raw):
        text = _text(item, f"{where}.items[{i}]", 200)
        if text:
            items.append(text)
    return {"title": _text(raw.get("title", ""), f"{where}.title", 120), "items": items}


def _props_contacts(raw: dict, where: str) -> dict:
    allowed = ("title", "text", "phone", "telegram", "email", "address")
    _check_keys(raw, where, allowed)
    return {
        "title": _text(raw.get("title", ""), f"{where}.title", 80),
        "text": _text(raw.get("text", ""), f"{where}.text", 400),
        "phone": _text(raw.get("phone", ""), f"{where}.phone", 40),
        "telegram": _text(raw.get("telegram", ""), f"{where}.telegram", 100),
        "email": _text(raw.get("email", ""), f"{where}.email", 120),
        "address": _text(raw.get("address", ""), f"{where}.address", 200),
    }


def _props_cart(raw: dict, where: str) -> dict:
    _check_keys(raw, where, ("title", "currency", "items", "buttonLabel", "buttonTarget", "emptyText"))
    items_raw = raw.get("items", [])
    if not isinstance(items_raw, list):
        _fail(f"{where}.items", "нужен массив товаров")
    if len(items_raw) > MAX_CART_ITEMS:
        _fail(f"{where}.items", f"не больше {MAX_CART_ITEMS} товаров")
    items = []
    for i, item in enumerate(items_raw):
        iw = f"{where}.items[{i}]"
        if not isinstance(item, dict):
            _fail(iw, "нужен объект {title, price, note}")
        _check_keys(item, iw, ("title", "price", "note"))
        items.append({
            "title": _text(item.get("title", ""), f"{iw}.title", 80),
            "price": _text(item.get("price", ""), f"{iw}.price", 20),
            "note": _text(item.get("note", ""), f"{iw}.note", 80),
        })
    return {
        "title": _text(raw.get("title", ""), f"{where}.title", 120),
        "currency": _text(raw.get("currency", "BYN"), f"{where}.currency", 10),
        "items": items,
        "buttonLabel": _text(raw.get("buttonLabel", ""), f"{where}.buttonLabel", 60),
        "buttonTarget": _target(raw.get("buttonTarget"), f"{where}.buttonTarget"),
        "emptyText": _text(raw.get("emptyText", ""), f"{where}.emptyText", 120),
    }


def _props_timer(raw: dict, where: str) -> dict:
    _check_keys(raw, where, ("title", "subtitle", "deadline", "endedText", "buttonLabel", "buttonTarget"))
    return {
        "title": _text(raw.get("title", ""), f"{where}.title", 120),
        "subtitle": _text(raw.get("subtitle", ""), f"{where}.subtitle", 300),
        "deadline": _text(raw.get("deadline", ""), f"{where}.deadline", 40),
        "endedText": _text(raw.get("endedText", ""), f"{where}.endedText", 120),
        "buttonLabel": _text(raw.get("buttonLabel", ""), f"{where}.buttonLabel", 60),
        "buttonTarget": _target(raw.get("buttonTarget"), f"{where}.buttonTarget"),
    }


def _props_faq(raw: dict, where: str) -> dict:
    _check_keys(raw, where, ("title", "items"))
    items_raw = raw.get("items", [])
    if not isinstance(items_raw, list):
        _fail(f"{where}.items", "нужен массив вопросов")
    if len(items_raw) > MAX_FAQ_ITEMS:
        _fail(f"{where}.items", f"не больше {MAX_FAQ_ITEMS} вопросов")
    items = []
    for i, item in enumerate(items_raw):
        iw = f"{where}.items[{i}]"
        if not isinstance(item, dict):
            _fail(iw, "нужен объект {question, answer}")
        _check_keys(item, iw, ("question", "answer"))
        items.append({
            "question": _text(item.get("question", ""), f"{iw}.question", 160),
            "answer": _text(item.get("answer", ""), f"{iw}.answer", 600),
        })
    return {"title": _text(raw.get("title", ""), f"{where}.title", 120), "items": items}


def _list_lines(raw: Any, where: str, limit: int, max_len: int) -> list[str]:
    if not isinstance(raw, list):
        _fail(where, "нужен массив строк")
    if len(raw) > limit:
        _fail(where, f"не больше {limit} пунктов")
    out = []
    for i, item in enumerate(raw):
        text = _text(item, f"{where}[{i}]", max_len)
        if text:
            out.append(text)
    return out


def _props_form(raw: dict, where: str) -> dict:
    keys = ("title", "text", "nameLabel", "phoneLabel", "commentLabel", "buttonLabel", "successText", "buttonTarget")
    _check_keys(raw, where, keys)
    return {
        "title": _text(raw.get("title", ""), f"{where}.title", 120),
        "text": _text(raw.get("text", ""), f"{where}.text", 300),
        "nameLabel": _text(raw.get("nameLabel", ""), f"{where}.nameLabel", 40),
        "phoneLabel": _text(raw.get("phoneLabel", ""), f"{where}.phoneLabel", 40),
        "commentLabel": _text(raw.get("commentLabel", ""), f"{where}.commentLabel", 40),
        "buttonLabel": _text(raw.get("buttonLabel", ""), f"{where}.buttonLabel", 60),
        "successText": _text(raw.get("successText", ""), f"{where}.successText", 200),
        "buttonTarget": _target(raw.get("buttonTarget"), f"{where}.buttonTarget"),
    }


def _props_booking(raw: dict, where: str) -> dict:
    _check_keys(raw, where, ("title", "text", "services", "buttonLabel", "successText", "buttonTarget"))
    return {
        "title": _text(raw.get("title", ""), f"{where}.title", 120),
        "text": _text(raw.get("text", ""), f"{where}.text", 300),
        "services": _list_lines(raw.get("services", []), f"{where}.services", MAX_BOOKING_SERVICES, 60),
        "buttonLabel": _text(raw.get("buttonLabel", ""), f"{where}.buttonLabel", 60),
        "successText": _text(raw.get("successText", ""), f"{where}.successText", 200),
        "buttonTarget": _target(raw.get("buttonTarget"), f"{where}.buttonTarget"),
    }


def _props_calculator(raw: dict, where: str) -> dict:
    _check_keys(raw, where, ("title", "text", "priceLabel", "price", "quantityLabel", "currency", "buttonLabel", "buttonTarget"))
    return {
        "title": _text(raw.get("title", ""), f"{where}.title", 120),
        "text": _text(raw.get("text", ""), f"{where}.text", 300),
        "priceLabel": _text(raw.get("priceLabel", ""), f"{where}.priceLabel", 60),
        "price": _text(raw.get("price", ""), f"{where}.price", 20),
        "quantityLabel": _text(raw.get("quantityLabel", ""), f"{where}.quantityLabel", 60),
        "currency": _text(raw.get("currency", "BYN"), f"{where}.currency", 10),
        "buttonLabel": _text(raw.get("buttonLabel", ""), f"{where}.buttonLabel", 60),
        "buttonTarget": _target(raw.get("buttonTarget"), f"{where}.buttonTarget"),
    }


def _props_checklist(raw: dict, where: str) -> dict:
    _check_keys(raw, where, ("title", "text", "items"))
    return {
        "title": _text(raw.get("title", ""), f"{where}.title", 120),
        "text": _text(raw.get("text", ""), f"{where}.text", 300),
        "items": _list_lines(raw.get("items", []), f"{where}.items", MAX_CHECKLIST_ITEMS, 120),
    }


def _props_poll(raw: dict, where: str) -> dict:
    _check_keys(raw, where, ("title", "question", "options", "note"))
    return {
        "title": _text(raw.get("title", ""), f"{where}.title", 120),
        "question": _text(raw.get("question", ""), f"{where}.question", 200),
        "options": _list_lines(raw.get("options", []), f"{where}.options", MAX_POLL_OPTIONS, 80),
        "note": _text(raw.get("note", ""), f"{where}.note", 200),
    }


def _props_counter(raw: dict, where: str) -> dict:
    _check_keys(raw, where, ("title", "text", "unit", "step"))
    return {
        "title": _text(raw.get("title", ""), f"{where}.title", 120),
        "text": _text(raw.get("text", ""), f"{where}.text", 300),
        "unit": _text(raw.get("unit", ""), f"{where}.unit", 20),
        "step": _text(raw.get("step", "1"), f"{where}.step", 10),
    }


def _props_notes(raw: dict, where: str) -> dict:
    _check_keys(raw, where, ("title", "text", "placeholder"))
    return {
        "title": _text(raw.get("title", ""), f"{where}.title", 120),
        "text": _text(raw.get("text", ""), f"{where}.text", 300),
        "placeholder": _text(raw.get("placeholder", ""), f"{where}.placeholder", 120),
    }


def _props_steps(raw: dict, where: str) -> dict:
    _check_keys(raw, where, ("title", "items"))
    items_raw = raw.get("items", [])
    if not isinstance(items_raw, list):
        _fail(f"{where}.items", "нужен массив шагов")
    if len(items_raw) > MAX_STEPS:
        _fail(f"{where}.items", f"не больше {MAX_STEPS} шагов")
    items = []
    for i, item in enumerate(items_raw):
        iw = f"{where}.items[{i}]"
        if not isinstance(item, dict):
            _fail(iw, "нужен объект {title, text}")
        _check_keys(item, iw, ("title", "text"))
        items.append({
            "title": _text(item.get("title", ""), f"{iw}.title", 80),
            "text": _text(item.get("text", ""), f"{iw}.text", 300),
        })
    return {"title": _text(raw.get("title", ""), f"{where}.title", 120), "items": items}


def _props_reviews(raw: dict, where: str) -> dict:
    _check_keys(raw, where, ("title", "items"))
    items_raw = raw.get("items", [])
    if not isinstance(items_raw, list):
        _fail(f"{where}.items", "нужен массив отзывов")
    if len(items_raw) > MAX_REVIEWS:
        _fail(f"{where}.items", f"не больше {MAX_REVIEWS} отзывов")
    items = []
    for i, item in enumerate(items_raw):
        iw = f"{where}.items[{i}]"
        if not isinstance(item, dict):
            _fail(iw, "нужен объект {name, text, meta}")
        _check_keys(item, iw, ("name", "text", "meta"))
        items.append({
            "name": _text(item.get("name", ""), f"{iw}.name", 60),
            "text": _text(item.get("text", ""), f"{iw}.text", 300),
            "meta": _text(item.get("meta", ""), f"{iw}.meta", 40),
        })
    return {"title": _text(raw.get("title", ""), f"{where}.title", 120), "items": items}


def _props_bot_commands(raw: dict, where: str) -> dict:
    _check_keys(raw, where, ("title", "botName", "items"))
    return {
        "title": _text(raw.get("title", ""), f"{where}.title", 120),
        "botName": _text(raw.get("botName", ""), f"{where}.botName", 60),
        "items": _list_lines(raw.get("items", []), f"{where}.items", MAX_BOT_COMMANDS, 120),
    }


def _props_divider(raw: dict, where: str) -> dict:
    _check_keys(raw, where, ())
    return {}


def _props_embed(raw: dict, where: str) -> dict:
    _check_keys(raw, where, ("title", "url", "baseId", "frame"))
    base_id = _text(raw.get("baseId", ""), f"{where}.baseId", 40)
    if base_id and not BASE_ID_RE.match(base_id):
        _fail(f"{where}.baseId", "недопустимый id основы")
    url = _text(raw.get("url", ""), f"{where}.url", 500)
    if url and not url.startswith(EMBED_PREFIXES):
        _fail(f"{where}.url", "нужен локальный адрес http://127.0.0.1:, http://localhost: или /base-preview/")
    frame = raw.get("frame", "wide")
    if frame not in ("wide", "phone"):
        _fail(f"{where}.frame", "допустимо: 'wide' или 'phone'")
    return {
        "title": _text(raw.get("title", ""), f"{where}.title", 120),
        "url": url,
        "baseId": base_id,
        "frame": frame,
    }


def _props_shortcuts(raw: dict, where: str) -> dict:
    _check_keys(raw, where, ("title", "columns", "items"))
    columns = raw.get("columns", "3")
    if not isinstance(columns, str) or columns not in ("2", "3", "4"):
        _fail(f"{where}.columns", "допустимо: '2', '3' или '4'")
    items_raw = raw.get("items", [])
    if not isinstance(items_raw, list):
        _fail(f"{where}.items", "нужен массив ярлыков")
    if len(items_raw) > MAX_SHORTCUTS:
        _fail(f"{where}.items", f"не больше {MAX_SHORTCUTS} ярлыков")
    items = []
    for i, item in enumerate(items_raw):
        iw = f"{where}.items[{i}]"
        if not isinstance(item, dict):
            _fail(iw, "нужен объект {label, hint, target}")
        _check_keys(item, iw, ("label", "hint", "target"))
        items.append({
            "label": _text(item.get("label", ""), f"{iw}.label", 60),
            "hint": _text(item.get("hint", ""), f"{iw}.hint", 120),
            "target": _target(item.get("target"), f"{iw}.target"),
        })
    return {"title": _text(raw.get("title", ""), f"{where}.title", 120), "columns": columns, "items": items}


def _props_chat(raw: dict, where: str) -> dict:
    _check_keys(raw, where, ("title", "botName", "greeting", "replies", "buttonLabel", "buttonTarget"))
    replies_raw = raw.get("replies", [])
    if not isinstance(replies_raw, list):
        _fail(f"{where}.replies", "нужен массив ответов")
    if len(replies_raw) > MAX_CHAT_REPLIES:
        _fail(f"{where}.replies", f"не больше {MAX_CHAT_REPLIES} ответов")
    replies = []
    for i, item in enumerate(replies_raw):
        text = _text(item, f"{where}.replies[{i}]", 40)
        if text:
            replies.append(text)
    return {
        "title": _text(raw.get("title", ""), f"{where}.title", 120),
        "botName": _text(raw.get("botName", ""), f"{where}.botName", 60),
        "greeting": _text(raw.get("greeting", ""), f"{where}.greeting", 400),
        "replies": replies,
        "buttonLabel": _text(raw.get("buttonLabel", ""), f"{where}.buttonLabel", 60),
        "buttonTarget": _target(raw.get("buttonTarget"), f"{where}.buttonTarget"),
    }


def _props_nutrition(raw: dict, where: str) -> dict:
    _check_keys(raw, where, ("title",))
    return {"title": _text(raw.get("title", ""), f"{where}.title", 120)}


PROP_VALIDATORS = {
    "hero": _props_hero,
    "heading": _props_heading,
    "text": _props_text,
    "image": _props_image,
    "button": _props_button,
    "cards": _props_cards,
    "list": _props_list,
    "contacts": _props_contacts,
    "divider": _props_divider,
    "embed": _props_embed,
    "shortcuts": _props_shortcuts,
    "chat": _props_chat,
    "cart": _props_cart,
    "timer": _props_timer,
    "faq": _props_faq,
    "form": _props_form,
    "booking": _props_booking,
    "calculator": _props_calculator,
    "checklist": _props_checklist,
    "poll": _props_poll,
    "counter": _props_counter,
    "notes": _props_notes,
    "steps": _props_steps,
    "reviews": _props_reviews,
    "botCommands": _props_bot_commands,
    "nutritionNav": _props_nutrition,
    "nutritionDate": _props_nutrition,
    "nutritionPlate": _props_nutrition,
    "nutritionFoodLog": _props_nutrition,
    "nutritionMealSupplements": _props_nutrition,
    "nutritionDaySummary": _props_nutrition,
    "nutritionDiaryMeals": _props_nutrition,
    "nutritionSupplements": _props_nutrition,
    "nutritionSupplementsDay": _props_nutrition,
    "nutritionRemindersForm": _props_nutrition,
    "nutritionRemindersList": _props_nutrition,
    "nutritionReportControls": _props_nutrition,
    "nutritionReportDoc": _props_nutrition,
    "nutritionProfileCard": _props_nutrition,
    "nutritionLabs": _props_nutrition,
    "nutritionDoctor": _props_nutrition,
    "nutritionReset": _props_nutrition,
    "nutritionDoctorFooter": _props_nutrition,
}


def validate_block(raw: Any, where: str) -> dict:
    if not isinstance(raw, dict):
        _fail(where, "нужен объект блока")
    _check_keys(raw, where, ("id", "type", "props", "style"))
    block_id = _text(raw.get("id", ""), f"{where}.id", 40, required=True)
    if not ID_RE.match(block_id):
        _fail(f"{where}.id", "латиница, цифры, _ или -, 3–40 знаков")
    block_type = raw.get("type")
    if block_type not in BLOCK_TYPES:
        _fail(f"{where}.type", "неизвестный тип блока: " + str(block_type))
    props_raw = raw.get("props", {})
    if not isinstance(props_raw, dict):
        _fail(f"{where}.props", "нужен объект")
    props = PROP_VALIDATORS[block_type](props_raw, f"{where}.props")
    style = validate_style(raw.get("style"), f"{where}.style")
    return {"id": block_id, "type": block_type, "props": props, "style": style}


def validate_app(raw: Any) -> dict:
    if not isinstance(raw, dict):
        raise ValidationError("app.json: нужен объект")
    _check_keys(raw, "app.json", ("version", "kind", "scope", "name", "theme", "pages", "baseId"))
    if type(raw.get("version")) is not int or raw.get("version") != 1:
        raise ValidationError("app.json.version: должно быть 1")
    kind = _enum(raw.get("kind", "site"), "app.json.kind", KINDS)
    scope = _enum(raw.get("scope", "project"), "app.json.scope", SCOPES)
    name = _text(raw.get("name"), "app.json.name", MAX_NAME, required=True)
    base_id = _text(raw.get("baseId", ""), "app.json.baseId", 40)
    if base_id and not BASE_ID_RE.match(base_id):
        raise ValidationError("app.json.baseId: латиница, цифры и дефис, 2–40 знаков")
    theme = validate_theme(raw.get("theme"), "app.json.theme")
    pages_raw = raw.get("pages")
    if not isinstance(pages_raw, list) or not (1 <= len(pages_raw) <= MAX_PAGES):
        raise ValidationError(f"app.json.pages: нужно от 1 до {MAX_PAGES} страниц")
    pages = []
    page_ids: set[str] = set()
    block_ids: set[str] = set()
    for pi, page_raw in enumerate(pages_raw):
        pw = f"pages[{pi}]"
        if not isinstance(page_raw, dict):
            _fail(pw, "нужен объект страницы")
        _check_keys(page_raw, pw, ("id", "title", "blocks"))
        page_id = _text(page_raw.get("id", ""), f"{pw}.id", 40, required=True)
        if not ID_RE.match(page_id):
            _fail(f"{pw}.id", "латиница, цифры, _ или -, 3–40 знаков")
        if page_id in page_ids:
            _fail(f"{pw}.id", "повторяется id страницы")
        page_ids.add(page_id)
        title = _text(page_raw.get("title"), f"{pw}.title", 40, required=True)
        blocks_raw = page_raw.get("blocks", [])
        if not isinstance(blocks_raw, list):
            _fail(f"{pw}.blocks", "нужен массив блоков")
        if len(blocks_raw) > MAX_BLOCKS_PER_PAGE:
            _fail(f"{pw}.blocks", f"не больше {MAX_BLOCKS_PER_PAGE} блоков")
        blocks = []
        for bi, block_raw in enumerate(blocks_raw):
            block = validate_block(block_raw, f"{pw}.blocks[{bi}]")
            if block["id"] in block_ids:
                _fail(f"{pw}.blocks[{bi}].id", "повторяется id блока")
            block_ids.add(block["id"])
            blocks.append(block)
        pages.append({"id": page_id, "title": title, "blocks": blocks})
    out = {"version": 1, "kind": kind, "scope": scope, "name": name, "theme": theme, "pages": pages}
    if base_id:
        out["baseId"] = base_id
    return out


def validate_app_name(name: Any) -> str:
    return _text(name, "Название", MAX_NAME, required=True)


def default_theme() -> dict:
    return {"bg": "#FFFFFF", "text": "#1C1B19", "surface": "#F3F0E9", "accent": "#1D5C4A", "font": DEFAULT_FONT}


def empty_app(name: str, kind: str = "site", scope: str = "project") -> dict:
    return {
        "version": 1,
        "kind": kind,
        "scope": scope,
        "name": name,
        "theme": default_theme(),
        "pages": [{"id": "p_main", "title": "Главная", "blocks": []}],
    }
