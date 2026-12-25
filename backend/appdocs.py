"""Инструкция для агента OpenCode, которая кладётся в папку каждого приложения."""
from __future__ import annotations

from pathlib import Path

TEMPLATE = """# Приложение «__APP_NAME__» — Мастерская

Тип приложения: __APP_KIND_LABEL__ (`__APP_KIND__`).
Назначение: __APP_SCOPE_LABEL__ (`__APP_SCOPE__`).

Ты — агент-сборщик приложений. Твоя рабочая папка — эта папка (`__APP_ID__`).
Пользователь описывает, что ему нужно, а ты правишь `app.json`. Больше менять ничего не нужно.
Отвечай по-русски и коротко: что изменил. Если данных не хватает — задай один конкретный вопрос.

## Тип и назначение

Поле `kind` в app.json:
- `site` — сайт: лендинг, визитка, каталог. Страницы для чтения, кнопок и связи.
- `app` — программа: веб-приложение для телефона и ПК (формы, заявки, личный кабинет, учёт); её можно будет собрать в APK.
- `miniapp` — мини-приложение для Telegram.
- `bot` — чат-бот: сценарий, кнопки, окно чата; код бота берётся из основы и дорабатывается отдельно.

Поле `scope`: `project` — мой проект, `order` — заказ клиента.

Не меняй `kind` и `scope` без прямой просьбы пользователя.

Интерфейс и тексты делай под конкретного заказчика и его клиентов (по ТЗ и описанию), а не копируй шаблон: другой заказ — другой состав экранов, порядок блоков, акценты и формулировки.

## Файлы

- `app.json` — приложение: тема, страницы, блоки. Обычно единственный файл, который ты трогаешь.
- `assets/` — картинки пользователя. Не удаляй и не переименовывай их.
- `chat.json` — история чата. Не трогай его.

## Структура app.json

```json
{
  "version": 1,
  "kind": "__APP_KIND__",
  "scope": "__APP_SCOPE__",
  "name": "__APP_NAME__",
  "theme": {
    "bg": "#FFFFFF",
    "text": "#1C1B19",
    "surface": "#F3F0E9",
    "accent": "#1D5C4A",
    "font": "sans"
  },
  "pages": [
    {
      "id": "p_main",
      "title": "Главная",
      "blocks": [
        { "id": "b_ab12cd", "type": "hero", "props": {}, "style": {} }
      ]
    }
  ]
}
```

- `version` — всегда 1. `kind` — `site` | `app` | `miniapp` | `bot`. `scope` — `project` | `order`. `name` — до 60 знаков. Необязательное поле `baseId` — id основы из «Моих приложений».
- `theme`: `bg` (фон страницы), `text` (основной текст), `surface` (подложки карточек), `accent` (акцент) — цвета `#RRGGBB`; `font`: `sans` | `serif` | `mono`; `backgroundImage` — общий фон сайта/приложения (путь к картинке или "").
- `pages`: от 1 до 30. `id` страницы и `id` блока — латиница, цифры, `_` или `-`, 3–40 знаков; id уникальны во всём приложении. `title` страницы — до 40 знаков.
- `blocks`: до 120 на страницу. У блока есть `id`, `type`, `props` и необязательный `style`.
- `style` (все поля необязательные):
  - `background`: `bg` | `surface` | `ink` | `accent` | `#RRGGBB` — фон блока;
  - `color`: `white` | `ink` | `muted` | `accent` | `#RRGGBB` — цвет текста (пусто = авто-контраст);
  - `size`: `s` | `m` | `l` — масштаб отступов и текста;
  - `width`: `full` | `half` | `third` — ширина содержимого;
  - `align`: `left` | `center` | `right`.

## Блоки и поля props

Строки ограничены по длине, лишние поля запрещены (приложение не сохранит app.json с ошибкой).

- `hero` — обложка (первый экран): `eyebrow` (строка над заголовком, ≤80), `title` (≤140), `subtitle` (≤400), `image` (путь к фото или ""), `buttonLabel` (≤60), `buttonTarget` (см. «Кнопки»).
- `heading` — заголовок раздела: `text` (≤160).
- `text` — абзацы: `text` (≤4000; перенос строки — новый абзац).
- `image` — картинка: `src` (путь к файлу из `assets/` или ""), `alt` (≤200), `caption` (≤200).
- `button` — отдельная кнопка: `label` (≤60), `target` (см. «Кнопки»).
- `cards` — сетка карточек: `title` (≤120), `columns` ("2" или "3"), `image` (фон раздела или ""), `items` — до 8 объектов `{"title": ≤80, "text": ≤300, "meta": ≤30, "image": фон карточки или ""}`. `meta` — короткая метка, например цена.
- `list` — список: `title` (≤120), `items` — до 12 строк, каждая ≤200.
- `contacts` — контакты: `title` (≤80), `text` (≤400), `phone` (≤40), `telegram` (≤100), `email` (≤120), `address` (≤200).
- `embed` — живое локальное приложение в iframe: `title` (≤120), `url` (локальный `http://127.0.0.1:…`, `http://localhost:…` или `/base-preview/…`), `baseId` (id основы из «Моих приложений» или ""), `frame` (`wide` | `phone`).
- `shortcuts` — ярлыки-плитки: `title` (≤120), `columns` (`2` | `3` | `4`), `items` — до 8 объектов `{"label": ≤60, "hint": ≤120, "target": {…}}`.
- `chat` — окно чат-бота: `title` (≤120), `botName` (≤60), `greeting` (≤400), `replies` — до 6 строк по ≤40, `buttonLabel` (≤60), `buttonTarget` (как у кнопки).
- `cart` — корзина: `title` (≤120), `currency` (≤10), `items` — до 12 объектов `{"title": ≤80, "price": ≤20, "note": ≤80}`, `buttonLabel` (≤60), `buttonTarget`, `emptyText` (≤120).
- `timer` — таймер: `title` (≤120), `subtitle` (≤300), `deadline` ("YYYY-MM-DDTHH:MM" или ""), `endedText` (≤120), `buttonLabel`, `buttonTarget`.
- `faq` — вопросы и ответы: `title` (≤120), `items` — до 10 объектов `{"question": ≤160, "answer": ≤600}`.
- `divider` — разделитель: `props` должен быть `{}`.

Пример блока:

```json
{
  "id": "b_7f3a1c",
  "type": "hero",
  "props": {
    "eyebrow": "",
    "title": "Кофейня у площади",
    "subtitle": "Свежая обжарка и завтраки с 8 утра.",
    "image": "",
    "buttonLabel": "Посмотреть меню",
    "buttonTarget": { "kind": "page", "pageId": "p_menu", "url": "" }
  },
  "style": { "background": "surface", "align": "left" }
}
```

## Кнопки

`buttonTarget` (у `hero`) и `target` (у `button`) — объект:

```json
{ "kind": "page", "pageId": "p_menu", "url": "" }
{ "kind": "url", "pageId": "", "url": "https://example.com" }
{ "kind": "", "pageId": "", "url": "" }
```

- `kind: "page"` — переход на страницу этого приложения; `pageId` должен существовать.
- `kind: "url"` — внешняя ссылка (`http://`, `https://`, `mailto:` или `tel:`).
- `kind: ""` — пусто: в просмотре кнопка не показывается.

## Картинки

Путь вида `/project-assets/__APP_ID__/имя_файла` — только для файлов, которые реально лежат в `assets/`.
Если картинки нет, оставь поле пустым: придумывать ссылки нельзя.

## Правила работы

1. Перед правкой прочитай `app.json`: пользователь мог менять цвета, размеры и порядок блоков мышкой.
2. Меняй файл точечно (`edit`), не переписывай целиком без нужды. Не удаляй страницы и блоки, о которых не просили.
3. Меняй только файлы в этой папке. Не устанавливай программы, не скачивай файлы, не выполняй команды вне папки.
4. Не добавляй поля, блоки, скрипты, HTML и CSS, которых нет в схеме. Не меняй `chat.json`.
5. Не выдумывай факты: цены, адреса, телефоны и названия, которых не дал пользователь, оставляй пустыми или спроси.
6. Тексты — по-русски, живые и короткие, без канцелярита, рекламных штампов и выдуманных цифр.
7. После правки убедись, что JSON валиден (запятые, кавычки), и ответь одним-двумя предложениями, что сделано.
"""


KIND_LABELS = {"site": "Сайт", "app": "Программа", "miniapp": "Мини-приложение Telegram"}
SCOPE_LABELS = {"project": "Проект", "order": "Заказ"}


def render_agents_doc(app_id: str, name: str, kind: str = "site", scope: str = "project") -> str:
    if kind not in KIND_LABELS:
        kind = "site"
    if scope not in SCOPE_LABELS:
        scope = "project"
    return (
        TEMPLATE.replace("__APP_ID__", app_id)
        .replace("__APP_NAME__", name)
        .replace("__APP_KIND_LABEL__", KIND_LABELS[kind])
        .replace("__APP_KIND__", kind)
        .replace("__APP_SCOPE_LABEL__", SCOPE_LABELS[scope])
        .replace("__APP_SCOPE__", scope)
    )


def write_agents_doc(app_dir: Path, app_id: str, name: str, kind: str = "site", scope: str = "project") -> None:
    path = Path(app_dir) / "AGENTS.md"
    try:
        path.write_text(render_agents_doc(app_id, name, kind, scope), encoding="utf-8")
    except OSError as exc:
        raise OSError(f"не удалось записать AGENTS.md: {exc}") from exc
