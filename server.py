"""Мастерская (AppStudio) — локальное приложение для сборки сайтов, программ и чат-ботов из блоков.

Запуск: python server.py [--port 4782] [--no-open]
Собранный exe: Мастерская.exe (данные — рядом с exe, интерфейс — внутри сборки).
Сервер слушает только 127.0.0.1.
"""
from __future__ import annotations

import argparse
import json
import os
import shutil
import subprocess
import sys
import threading
import urllib.error
import urllib.request
import webbrowser
from http.server import ThreadingHTTPServer
from pathlib import Path

if sys.stdout is None:
    sys.stdout = open(os.devnull, "w", encoding="utf-8")
if sys.stderr is None:
    sys.stderr = open(os.devnull, "w", encoding="utf-8")

ROOT = Path(__file__).resolve().parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from backend import config  # noqa: E402
from backend.http_app import Handler  # noqa: E402

BROWSER_CANDIDATES = (
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
)
WINDOW_WIDTH = 1500
WINDOW_HEIGHT = 920
HEALTH_PORTS = 5


def show_error(message: str) -> None:
    print(message, file=sys.stderr)
    if getattr(sys, "frozen", False):
        try:
            import ctypes

            ctypes.windll.user32.MessageBoxW(0, message, "Мастерская", 0x10)
        except Exception:
            pass


def probe_health(port: int) -> bool:
    url = f"http://{config.HOST}:{port}/api/health"
    try:
        with urllib.request.urlopen(url, timeout=0.4) as response:
            payload = json.loads(response.read().decode("utf-8"))
            return response.status == 200 and payload.get("ok") is True
    except (OSError, ValueError):
        return False


def existing_instance(start_port: int) -> str | None:
    for port in range(start_port, start_port + HEALTH_PORTS):
        if probe_health(port):
            return f"http://{config.HOST}:{port}/"
    return None


def ensure_data_layout() -> None:
    for folder in (Path(config.PROJECTS_DIR), Path(config.BASES_DIR), Path(config.TEMPLATES_DIR)):
        folder.mkdir(parents=True, exist_ok=True)
    bundled = Path(config.BUNDLE_DIR) / "templates"
    target = Path(config.TEMPLATES_DIR)
    try:
        same = bundled.resolve() == target.resolve()
    except OSError:
        same = True
    if not same and bundled.is_dir() and not any(target.glob("*.json")):
        shutil.copytree(bundled, target, dirs_exist_ok=True)


def make_server(start_port: int):
    for port in range(start_port, start_port + 20):
        try:
            return ThreadingHTTPServer((config.HOST, port), Handler), port
        except OSError:
            continue
    raise OSError(f"Нет свободного порта в диапазоне {start_port}–{start_port + 19}.")


def open_app_window(url: str):
    profile = Path(os.environ.get("LOCALAPPDATA", str(Path.home()))) / "AppStudio" / "window-profile"
    try:
        profile.mkdir(parents=True, exist_ok=True)
    except OSError:
        profile = None
    for exe in BROWSER_CANDIDATES:
        if not os.path.isfile(exe):
            continue
        args = [exe, f"--app={url}", "--new-window", f"--window-size={WINDOW_WIDTH},{WINDOW_HEIGHT}"]
        if profile is not None:
            args.append(f"--user-data-dir={profile}")
        try:
            return subprocess.Popen(args, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        except OSError:
            continue
    try:
        webbrowser.open(url)
    except Exception:
        pass
    return None


def main() -> int:
    parser = argparse.ArgumentParser(description="Мастерская приложений (локальный сервер)")
    parser.add_argument("--port", type=int, default=config.DEFAULT_PORT)
    parser.add_argument("--no-open", action="store_true", help="не открывать окно приложения")
    args = parser.parse_args()

    running = existing_instance(args.port)
    if running:
        if not args.no_open:
            open_app_window(running)
        return 0

    dist_index = Path(config.WEB_DIST) / "index.html"
    if not dist_index.is_file():
        show_error("Интерфейс не собран. Выполните в папке web: npm install, затем npm run build.")
        return 1
    try:
        ensure_data_layout()
    except OSError as exc:
        show_error(f"Не удалось подготовить папки данных: {exc}")
        return 1
    try:
        server, port = make_server(args.port)
    except OSError as exc:
        show_error(f"Не удалось запустить сервер: {exc}")
        return 1
    url = f"http://{config.HOST}:{port}/"
    print(f"Мастерская запущена: {url}")
    window = None
    if not args.no_open:
        window = open_app_window(url)
        if window is not None:
            def close_with_window() -> None:
                window.wait()
                server.shutdown()

            threading.Thread(target=close_with_window, daemon=True).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nОстановлено.")
    finally:
        server.server_close()
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception as exc:  # последняя страховка для windowed-exe
        show_error(f"Мастерская не смогла запуститься: {exc}")
        sys.exit(1)
