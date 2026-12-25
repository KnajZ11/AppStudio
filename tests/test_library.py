import json
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from backend import config, library, library_app
from backend.errors import NotFoundError, ValidationError


class LibraryTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        root = Path(self.tmp.name)
        self.bases = root / "bases"
        self.bases.mkdir()
        self.app_dir = root / "app-one"
        self.app_dir.mkdir()
        (self.app_dir / "run.vbs").write_text("x", encoding="utf-8")
        (self.app_dir / "main.py").write_bytes(b"print('hi')\n")
        (self.app_dir / "README.md").write_bytes(b"# App\n")
        (self.app_dir / ".env").write_text("SECRET=1\n", encoding="utf-8")
        (self.app_dir / ".env.example").write_text("SECRET=\n", encoding="utf-8")
        (self.app_dir / "secret.key").write_text("key", encoding="utf-8")
        (self.app_dir / "logo.png").write_bytes(b"\x89PNG\r\n\x1a\n" + b"\x00" * 10)
        (self.app_dir / "nul.txt").write_bytes(b"abc\x00def")
        (self.app_dir / "node_modules" / "pkg").mkdir(parents=True)
        (self.app_dir / "node_modules" / "pkg" / "index.js").write_text("x", encoding="utf-8")
        (self.app_dir / "sub").mkdir()
        (self.app_dir / "sub" / "notes.txt").write_text("note\n", encoding="utf-8")
        (self.app_dir / "web").mkdir()
        (self.app_dir / "web" / "index.html").write_text("<h1>preview</h1>", encoding="utf-8")
        (self.app_dir / ".git").mkdir()
        (self.app_dir / ".git" / "config").write_text("secret git config", encoding="utf-8")
        self.missing = root / "missing-app"
        self.projects = root / "projects"
        self.projects.mkdir()
        self.backups = root / "backups"
        self.registry_backups = root / "registry-backups"
        registry = {
            "items": [
                {"id": "one", "name": "Первое", "category": "web", "path": str(self.app_dir), "launch": "run.vbs",
                 "summary": "s", "take": "t", "stack": "st",
                 "preview": {"kind": "images", "files": ["logo.png", "nope.png"]}},
                {"id": "two", "name": "Второе", "category": "desktop", "path": str(self.missing)},
                {"id": "three", "name": "Три", "category": "web", "path": str(self.app_dir),
                 "preview": {"kind": "static", "entry": "web/index.html"}},
                {"id": "four", "name": "Четыре", "category": "desktop", "path": str(self.app_dir),
                 "preview": {"kind": "url", "url": "http://127.0.0.1:1/", "frame": "phone", "label": "Экран"}},
                {"id": "bad id", "name": "Плохое", "path": str(self.app_dir)},
                {"id": "one", "name": "Дубль", "path": str(self.app_dir)},
            ]
        }
        (self.bases / "registry.json").write_text(json.dumps(registry, ensure_ascii=False), encoding="utf-8")
        patcher = mock.patch.object(config, "BASES_DIR", self.bases)
        patcher.start()
        self.addCleanup(patcher.stop)
        backup_patcher = mock.patch.object(config, "BASE_BACKUP_DIR", self.backups)
        backup_patcher.start()
        self.addCleanup(backup_patcher.stop)
        registry_patcher = mock.patch.object(config, "REGISTRY_BACKUP_DIR", self.registry_backups)
        registry_patcher.start()
        self.addCleanup(registry_patcher.stop)
        projects_patcher = mock.patch.object(config, "PROJECTS_DIR", self.projects)
        projects_patcher.start()
        self.addCleanup(projects_patcher.stop)

    def test_list_validates_marks_existing_and_launch(self):
        items = {item["id"]: item for item in library.list_items()}
        self.assertEqual(set(items), {"one", "two", "three", "four"})
        self.assertTrue(items["one"]["exists"])
        self.assertTrue(items["one"]["canLaunch"])
        self.assertFalse(items["two"]["exists"])
        self.assertFalse(items["two"]["canLaunch"])

    def test_previews(self):
        items = {item["id"]: item for item in library.list_items()}
        self.assertEqual(items["one"]["preview"]["kind"], "images")
        self.assertEqual(items["one"]["preview"]["images"][0]["url"], "/base-preview/one/logo.png")
        self.assertEqual(len(items["one"]["preview"]["images"]), 1)
        self.assertEqual(items["three"]["preview"]["kind"], "static")
        self.assertEqual(items["three"]["preview"]["url"], "/base-preview/three/web/index.html")
        self.assertFalse(items["four"]["preview"]["ready"])
        self.assertEqual(items["four"]["preview"]["frame"], "phone")
        self.assertEqual(items["four"]["preview"]["label"], "Экран")
        self.assertIsNone(items["three"]["preview"].get("frame"))
        self.assertEqual(items["two"]["preview"], None)
        self.assertTrue(library.preview_file("three", "web/index.html").is_file())
        self.assertTrue(library.preview_file("one", "logo.png").is_file())
        with self.assertRaises(NotFoundError):
            library.preview_file("one", ".env")
        with self.assertRaises(NotFoundError):
            library.preview_file("one", "../x")
        with self.assertRaises(NotFoundError):
            library.preview_file("one", ".git/config")
        self.assertEqual(library.preview_info("three")["preview"]["kind"], "static")

    def test_hidden_item_stays_for_preview_but_not_in_catalog(self):
        path = self.bases / "registry.json"
        raw = json.loads(path.read_text(encoding="utf-8"))
        raw["items"].append({
            "id": "five", "name": "Скрытое", "category": "mobile", "path": str(self.app_dir),
            "preview": {"kind": "static", "entry": "web/index.html"}, "hidden": True,
        })
        path.write_text(json.dumps(raw, ensure_ascii=False), encoding="utf-8")
        self.assertNotIn("five", {item["id"] for item in library.list_items()})
        preview = library.preview_info("five")["preview"]
        self.assertEqual(preview["kind"], "static")
        self.assertEqual(preview["url"], "/base-preview/five/web/index.html")
        self.assertTrue(library.preview_file("five", "web/index.html").is_file())

    def test_remove_item_keeps_folder_and_backup(self):
        result = library.remove_item("one")
        self.assertTrue(result["ok"])
        self.assertEqual(result["name"], "Первое")
        self.assertEqual(result["remaining"], 4)
        self.assertTrue(result["backup"].endswith("__registry.json"))
        self.assertTrue((self.app_dir / "main.py").is_file())
        self.assertEqual({item["id"] for item in library.list_items()}, {"two", "three", "four"})
        backups = sorted(self.registry_backups.glob("*__registry.json"))
        self.assertEqual(len(backups), 1)
        saved = json.loads(backups[0].read_text(encoding="utf-8"))
        self.assertEqual(len(saved["items"]), 6)
        self.assertEqual(saved["items"][0]["id"], "one")
        with self.assertRaises(NotFoundError):
            library.remove_item("one")
        with self.assertRaises(NotFoundError):
            library.remove_item("bad id")

    def test_open_in_editor_creates_and_reuses_app(self):
        first = library.open_in_editor("one")
        self.assertTrue(first["created"])
        self.assertEqual(first["app"]["kind"], "app")
        self.assertEqual(first["app"]["baseId"], "one")
        blocks = first["app"]["pages"][0]["blocks"]
        self.assertEqual([block["type"] for block in blocks], ["hero", "embed"])
        self.assertEqual(blocks[1]["props"]["url"], "/base-preview/one/logo.png")
        folder = self.projects / first["appId"]
        self.assertTrue((folder / "app.json").is_file())
        self.assertIn("Приложение «Первое»", (folder / "AGENTS.md").read_text(encoding="utf-8"))
        again = library.open_in_editor("one")
        self.assertFalse(again["created"])
        self.assertEqual(again["appId"], first["appId"])
        with self.assertRaises(NotFoundError):
            library.open_in_editor("nope")
        bot = library_app.build_editor_app(
            {"id": "booking-bot", "name": "Бот записи", "category": "bot", "summary": "Запись через Telegram", "take": "Каркас бота"},
            None,
        )
        self.assertEqual(bot["kind"], "bot")
        self.assertEqual(bot["pages"][0]["blocks"][1]["type"], "chat")

    def test_open_folder(self):
        with mock.patch.object(library.os, "startfile") as startfile:
            self.assertEqual(library.open_folder("one"), {"ok": True})
            startfile.assert_called_once()
        with self.assertRaises(ValidationError):
            library.open_folder("two")
        with self.assertRaises(NotFoundError):
            library.open_folder("nope")
        with self.assertRaises(NotFoundError):
            library.open_folder("../x")

    def test_launch_vbs(self):
        with mock.patch.object(library.subprocess, "Popen") as popen:
            self.assertEqual(library.launch("one"), {"ok": True})
            args = popen.call_args[0][0]
            self.assertEqual(args[:2], ["wscript", "//nologo"])
        with self.assertRaises(ValidationError):
            library.launch("two")  # папки нет

    def test_broken_registry_and_empty_folder(self):
        (self.bases / "registry.json").write_text("{не json", encoding="utf-8")
        with self.assertRaises(ValidationError):
            library.list_items()

    def test_list_files_hides_secrets_and_heavy_dirs(self):
        files = library.list_files("one")
        paths = [item["path"] for item in files]
        self.assertIn("main.py", paths)
        self.assertIn(".env.example", paths)
        self.assertIn("sub/notes.txt", paths)
        self.assertNotIn(".env", paths)
        self.assertNotIn("secret.key", paths)
        self.assertFalse(any("node_modules" in path for path in paths))
        by_path = {item["path"]: item for item in files}
        self.assertTrue(by_path["main.py"]["editable"])
        self.assertFalse(by_path["logo.png"]["editable"])

    def test_read_and_write_with_backup(self):
        data = library.read_file("one", "main.py")
        self.assertEqual(data["content"], "print('hi')\n")
        saved = library.write_file("one", "main.py", "print('bye')\n")
        self.assertTrue(saved["ok"])
        self.assertEqual((self.app_dir / "main.py").read_bytes(), b"print('bye')\n")
        backup = self.backups / "one" / saved["backup"]
        self.assertTrue(backup.is_file())
        self.assertEqual(backup.read_bytes(), b"print('hi')\n")
        with self.assertRaises(ValidationError):
            library.read_file("one", ".env")
        with self.assertRaises(ValidationError):
            library.read_file("one", "../x")
        with self.assertRaises(ValidationError):
            library.read_file("one", "nul.txt")
        with self.assertRaises(ValidationError):
            library.write_file("one", "main.py", "a" * (library.MAX_EDIT_BYTES + 1))
        with self.assertRaises(NotFoundError):
            library.read_file("one", "nope.txt")


if __name__ == "__main__":
    unittest.main()
