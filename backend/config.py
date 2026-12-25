"""Настройки Мастерской. Переменные окружения — для отладки и тестов."""
from __future__ import annotations

import os
import sys
from pathlib import Path

FROZEN = bool(getattr(sys, "frozen", False))
if FROZEN:
    BASE_DIR = Path(sys.executable).resolve().parent
    BUNDLE_DIR = Path(getattr(sys, "_MEIPASS", str(BASE_DIR)))
else:
    BASE_DIR = Path(__file__).resolve().parent.parent
    BUNDLE_DIR = BASE_DIR

WEB_DIST = BUNDLE_DIR / "web" / "dist"
PROJECTS_DIR = Path(os.environ.get("APPSTUDIO_PROJECTS_DIR", str(BASE_DIR / "projects")))
TEMPLATES_DIR = Path(os.environ.get("APPSTUDIO_TEMPLATES_DIR", str(BASE_DIR / "templates")))
BASES_DIR = Path(os.environ.get("APPSTUDIO_BASES_DIR", str(BASE_DIR / "bases")))
BASE_BACKUP_DIR = BASE_DIR / "backups" / "bases"
REGISTRY_BACKUP_DIR = BASE_DIR / "backups" / "registry"

HOST = "127.0.0.1"
DEFAULT_PORT = int(os.environ.get("APPSTUDIO_PORT", "4782"))

MAX_JSON_BYTES = 12 * 1024 * 1024
MAX_ASSET_BYTES = 6 * 1024 * 1024
AGENT_TIMEOUT_SECONDS = 900.0

# Модель, которой отвечает агент. По умолчанию — та же, что в рабочих чатах OpenCode.
# Переопределить: APPSTUDIO_MODEL=providerID/modelID
DEFAULT_MODEL = {"providerID": "opencode-go", "id": "deepseek-v4.1-flash"}


def get_model() -> dict:
    raw = os.environ.get("APPSTUDIO_MODEL", "").strip()
    if "/" in raw:
        provider, model = raw.split("/", 1)
        if provider and model:
            return {"providerID": provider, "id": model}
    return dict(DEFAULT_MODEL)
