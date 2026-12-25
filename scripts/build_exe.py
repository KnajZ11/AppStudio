"""Сборка Мастерская.exe (PyInstaller, onefile, windowed).

Запуск: python scripts\\build_exe.py
Результат: Мастерская.exe в корне папки AppStudio.
"""
from __future__ import annotations

import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def main() -> int:
    out = Path(tempfile.mkdtemp(prefix="appstudio-build-"))
    try:
        cmd = [
            sys.executable,
            "-m",
            "PyInstaller",
            "--noconfirm",
            "--clean",
            "--onefile",
            "--windowed",
            "--icon",
            str(ROOT / "app.ico"),
            "--name",
            "Мастерская",
            "--distpath",
            str(out / "dist"),
            "--workpath",
            str(out / "work"),
            "--specpath",
            str(out / "spec"),
            "--add-data",
            f"{ROOT / 'web' / 'dist'};web/dist",
            "--add-data",
            f"{ROOT / 'templates'};templates",
            str(ROOT / "server.py"),
        ]
        subprocess.run(cmd, check=True)
        built = out / "dist" / "Мастерская.exe"
        target = ROOT / "Мастерская.exe"
        shutil.copyfile(built, target)
        print("Готово:", target, f"({round(target.stat().st_size / 1024 / 1024, 1)} МБ)")
    finally:
        shutil.rmtree(out, ignore_errors=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
