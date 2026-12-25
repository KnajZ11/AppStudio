import base64
import shutil
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from backend import config, schema, store, templates
from backend.errors import ValidationError


class TemplateTests(unittest.TestCase):
    def test_list_has_templates(self):
        items = templates.list_templates()
        slugs = {item["slug"] for item in items}
        self.assertIn("specialist", slugs)
        self.assertIn("landing", slugs)
        self.assertIn("bot", slugs)
        self.assertGreaterEqual(len(items), 4)
        bot = next(item for item in items if item["slug"] == "bot")
        self.assertEqual(bot["kind"], "bot")
        specialist = next(item for item in items if item["slug"] == "specialist")
        self.assertEqual(specialist["kind"], "app")
        self.assertEqual(specialist["pages"], 2)

    def test_all_templates_validate(self):
        for item in templates.list_templates():
            app = templates.load_template_app(item["slug"])
            self.assertIn(app["kind"], schema.KINDS)
            self.assertGreaterEqual(len(app["pages"]), 1)

    def test_unknown_template_rejected(self):
        with self.assertRaises(ValidationError):
            templates.load_template_app("нет-такого")
        with self.assertRaises(ValidationError):
            templates.load_template_app("../app")


class CustomBaseTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        root = Path(self.tmp.name)
        self.projects = root / "projects"
        self.projects.mkdir()
        templates_dir = root / "templates"
        shutil.copytree(Path(config.BASE_DIR) / "templates", templates_dir)
        for target, value in (("PROJECTS_DIR", self.projects), ("TEMPLATES_DIR", templates_dir)):
            patcher = mock.patch.object(config, target, value)
            patcher.start()
            self.addCleanup(patcher.stop)

    def test_save_as_base_with_image_and_create_from_it(self):
        png = b"\x89PNG\r\n\x1a\n" + b"\x00" * 24
        app_id, _ = store.create_app("Моя витрина", "landing", "site")
        url = store.add_asset(app_id, base64.b64encode(png).decode("ascii"))
        app = store.get_app(app_id)
        app["pages"][0]["blocks"][0]["props"]["image"] = url
        store.save_app(app_id, app)

        meta = templates.save_from_app(app_id, "Моя основа", "")
        self.assertTrue(meta["custom"])
        self.assertEqual(meta["kind"], "site")
        self.assertTrue(meta["title"] == "Моя основа")
        listed = templates.list_templates()
        self.assertEqual(listed[0]["slug"], meta["slug"])
        self.assertTrue(listed[0]["custom"])
        self.assertFalse(listed[-1]["custom"])

        new_id, new_app = store.create_app("Новый заказ", meta["slug"], None)
        new_url = new_app["pages"][0]["blocks"][0]["props"]["image"]
        self.assertTrue(new_url.startswith(f"/project-assets/{new_id}/"), new_url)
        file_name = new_url.rsplit("/", 1)[-1]
        self.assertEqual((self.projects / new_id / "assets" / file_name).read_bytes(), png)
        self.assertEqual(new_app["name"], "Новый заказ")

        # повторное сохранение того же приложения обновляет ту же основу
        again = templates.save_from_app(app_id, "Моя основа 2", "")
        self.assertEqual(again["slug"], meta["slug"])
        self.assertEqual(again["title"], "Моя основа 2")
        count = sum(1 for path in (Path(config.TEMPLATES_DIR)).glob("*.json")
                    if '"fromApp"' in path.read_text(encoding="utf-8"))
        self.assertEqual(count, 1)


if __name__ == "__main__":
    unittest.main()
