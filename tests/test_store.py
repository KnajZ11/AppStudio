import base64
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from backend import config, schema, store
from backend.errors import NotFoundError, ValidationError

# Минимальный набор байт с сигнатурой PNG — для проверки распознавания формата.
PNG_BYTES = b"\x89PNG\r\n\x1a\n" + b"\x00" * 32


class StoreTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        patcher = mock.patch.object(config, "PROJECTS_DIR", Path(self.tmp.name))
        patcher.start()
        self.addCleanup(patcher.stop)

    def test_create_list_get(self):
        app_id, app = store.create_app("Кофейня")
        self.assertRegex(app_id, r"^app-[a-f0-9]{6}$")
        self.assertEqual(app["name"], "Кофейня")
        folder = Path(self.tmp.name) / app_id
        self.assertTrue((folder / "app.json").is_file())
        self.assertTrue((folder / "assets").is_dir())
        self.assertIn(app_id, (folder / "AGENTS.md").read_text(encoding="utf-8"))
        listing = store.list_apps()
        self.assertEqual(len(listing), 1)
        self.assertEqual(listing[0]["name"], "Кофейня")
        self.assertTrue(listing[0]["valid"])
        self.assertEqual(store.get_app(app_id)["pages"][0]["id"], "p_main")

    def test_save_makes_backup_and_validates(self):
        app_id, app = store.create_app("Кофейня")
        app["pages"][0]["blocks"].append({
            "id": "b_hero1", "type": "hero", "props": {"title": "Привет"}, "style": {},
        })
        saved = store.save_app(app_id, app)
        self.assertEqual(saved["pages"][0]["blocks"][0]["props"]["title"], "Привет")
        folder = Path(self.tmp.name) / app_id
        self.assertTrue((folder / "app.json.bak").is_file())
        broken = dict(app)
        broken["pages"] = []
        with self.assertRaises(ValidationError):
            store.save_app(app_id, broken)
        # битый вариант не затёр сохранённый файл
        self.assertEqual(len(store.get_app(app_id)["pages"]), 1)

    def test_rename_and_delete_to_trash(self):
        app_id, _ = store.create_app("Старое имя")
        renamed = store.rename_app(app_id, "Новое имя")
        self.assertEqual(renamed["name"], "Новое имя")
        trash_name = store.delete_app(app_id)
        self.assertTrue(trash_name.startswith(app_id))
        self.assertFalse((Path(self.tmp.name) / app_id).exists())
        trash = Path(self.tmp.name) / store.TRASH_DIRNAME / trash_name
        self.assertTrue((trash / "app.json").is_file())
        self.assertEqual(store.list_apps(), [])
        with self.assertRaises(NotFoundError):
            store.get_app(app_id)
        with self.assertRaises(NotFoundError):
            store.get_app("app-zzzzzz")

    def test_delete_falls_back_to_copy_when_move_fails(self):
        from unittest import mock as umock
        app_id, _ = store.create_app("Занятая папка")
        with umock.patch.object(store.shutil, "move", side_effect=PermissionError(32, "locked")):
            trash_name = store.delete_app(app_id)
        self.assertFalse((Path(self.tmp.name) / app_id).exists())
        trash_app = Path(self.tmp.name) / store.TRASH_DIRNAME / trash_name / "app.json"
        self.assertTrue(trash_app.is_file())
        self.assertEqual(store.list_apps(), [])

    def test_create_from_template_and_duplicate(self):
        app_id, app = store.create_app("Программа для специалиста", "specialist", "app")
        self.assertEqual(app["kind"], "app")
        self.assertEqual(len(app["pages"]), 2)
        folder = Path(self.tmp.name) / app_id
        doc = (folder / "AGENTS.md").read_text(encoding="utf-8")
        self.assertIn("Тип приложения: Программа", doc)
        self.assertIn('"kind": "app"', doc)
        # картинка, чтобы проверить перенос ассетов в копию
        store.add_asset(app_id, base64.b64encode(PNG_BYTES).decode("ascii"))
        copy_id, copy_app = store.duplicate_app(app_id)
        self.assertEqual(copy_app["name"], "Программа для специалиста (копия)")
        self.assertEqual(copy_app["kind"], "app")
        assets = Path(self.tmp.name) / copy_id / "assets"
        self.assertEqual(len(list(assets.iterdir())), 1)
        listed = {item["id"]: item for item in store.list_apps()}
        self.assertEqual(listed[app_id]["kind"], "app")
        self.assertEqual(listed[copy_id]["kind"], "app")
        with self.assertRaises(ValidationError):
            store.create_app("Плохой тип", None, "game")
        with self.assertRaises(ValidationError):
            store.create_app("Нет шаблона", "missing", None)

    def test_scope_order_and_project(self):
        order_id, order = store.create_app("Первый заказ", "specialist", "app", "order")
        self.assertEqual(order["scope"], "order")
        folder = Path(self.tmp.name) / order_id
        doc = (folder / "AGENTS.md").read_text(encoding="utf-8")
        self.assertIn("Назначение: Заказ (`order`)", doc)
        project_id, project = store.create_app("Мой проект")
        self.assertEqual(project["scope"], "project")
        listed = {item["id"]: item for item in store.list_apps()}
        self.assertEqual(listed[order_id]["scope"], "order")
        self.assertEqual(listed[project_id]["scope"], "project")
        with self.assertRaises(ValidationError):
            store.create_app("Плохое назначение", None, None, "client")

    def test_assets(self):
        app_id, _ = store.create_app("Картинки")
        url = store.add_asset(app_id, base64.b64encode(PNG_BYTES).decode("ascii"))
        self.assertTrue(url.startswith(f"/project-assets/{app_id}/"))
        name = url.rsplit("/", 1)[-1]
        path = store.asset_file(app_id, name)
        self.assertEqual(path.read_bytes(), PNG_BYTES)
        self.assertEqual(store.asset_mime(path), "image/png")
        with self.assertRaisesRegex(ValidationError, "PNG, JPG, WebP и GIF"):
            store.add_asset(app_id, base64.b64encode(b"plain text file").decode("ascii"))
        with self.assertRaises(ValidationError):
            store.add_asset(app_id, "%%%не-base64%%%")
        with self.assertRaises(ValidationError):
            store.add_asset(app_id, "")
        with self.assertRaises(NotFoundError):
            store.asset_file(app_id, "../app.json")
        with mock.patch.object(config, "MAX_ASSET_BYTES", 10):
            with self.assertRaisesRegex(ValidationError, "больше 6 МБ"):
                store.add_asset(app_id, base64.b64encode(PNG_BYTES).decode("ascii"))


if __name__ == "__main__":
    unittest.main()
