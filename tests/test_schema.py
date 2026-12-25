import copy
import unittest

from backend import schema
from backend.errors import ValidationError


def hero_block(**props):
    block = {
        "id": "b_hero1",
        "type": "hero",
        "props": {"title": "Заголовок", "buttonTarget": {"kind": "page", "pageId": "p_main"}},
        "style": {"background": "surface"},
    }
    block["props"].update(props)
    return block


def make_app(*blocks):
    return {
        "version": 1,
        "name": "Тест",
        "theme": schema.default_theme(),
        "pages": [{"id": "p_main", "title": "Главная", "blocks": list(blocks)}],
    }


class SchemaTests(unittest.TestCase):
    def test_empty_app_is_valid(self):
        app = schema.validate_app(schema.empty_app("Кофейня"))
        self.assertEqual(app["name"], "Кофейня")
        self.assertEqual(app["theme"]["font"], "sans")
        self.assertEqual(app["kind"], "site")
        self.assertEqual(len(app["pages"]), 1)

    def test_kind(self):
        self.assertEqual(schema.validate_app(schema.empty_app("X", "app"))["kind"], "app")
        self.assertEqual(schema.validate_app(schema.empty_app("X", "miniapp"))["kind"], "miniapp")
        raw = schema.empty_app("X")
        raw["kind"] = "game"
        with self.assertRaisesRegex(ValidationError, "site"):
            schema.validate_app(raw)

    def test_scope(self):
        self.assertEqual(schema.validate_app(schema.empty_app("X"))["scope"], "project")
        self.assertEqual(schema.validate_app(schema.empty_app("X", "site", "order"))["scope"], "order")
        raw = schema.empty_app("X")
        raw["scope"] = "client"
        with self.assertRaises(ValidationError):
            schema.validate_app(raw)

    def test_hero_normalized(self):
        app = schema.validate_app(make_app(hero_block(eyebrow="", subtitle="Раз")))
        block = app["pages"][0]["blocks"][0]
        self.assertEqual(block["props"]["buttonTarget"], {"kind": "page", "pageId": "p_main", "url": ""})
        self.assertEqual(block["style"], {"background": "surface"})

    def test_unknown_prop_rejected(self):
        with self.assertRaisesRegex(ValidationError, "неизвестное поле"):
            schema.validate_app(make_app(hero_block(unknown="x")))

    def test_unknown_block_type_rejected(self):
        app = make_app({"id": "b_bad", "type": "script", "props": {}})
        with self.assertRaisesRegex(ValidationError, "неизвестный тип"):
            schema.validate_app(app)

    def test_bad_color_rejected(self):
        app = make_app(hero_block())
        app["theme"]["accent"] = "green"
        with self.assertRaisesRegex(ValidationError, "цвет вида"):
            schema.validate_app(app)

    def test_bad_width_rejected(self):
        app = make_app(hero_block())
        app["pages"][0]["blocks"][0]["style"]["width"] = "huge"
        with self.assertRaisesRegex(ValidationError, "допустимо"):
            schema.validate_app(app)

    def test_duplicate_block_id_across_pages(self):
        app = make_app(hero_block())
        app["pages"].append({"id": "p_two", "title": "Вторая", "blocks": [hero_block()]})
        with self.assertRaisesRegex(ValidationError, "повторяется id блока"):
            schema.validate_app(app)

    def test_target_validation(self):
        app = make_app(hero_block(buttonTarget={"kind": "page"}))
        with self.assertRaisesRegex(ValidationError, "нужен pageId"):
            schema.validate_app(app)
        app = make_app(hero_block(buttonTarget={"kind": "url", "url": "javascript:alert(1)"}))
        with self.assertRaisesRegex(ValidationError, "http://"):
            schema.validate_app(app)
        ok = schema.validate_app(make_app(hero_block(buttonTarget={"kind": "url", "url": "https://example.com"})))
        target = ok["pages"][0]["blocks"][0]["props"]["buttonTarget"]
        self.assertEqual(target, {"kind": "url", "pageId": "", "url": "https://example.com"})

    def test_cards_and_list_edges(self):
        cards = {
            "id": "b_cards1", "type": "cards",
            "props": {"columns": "2", "items": [{"title": "A", "text": "B", "meta": "10 BYN"}]},
        }
        app = schema.validate_app(make_app(cards))
        self.assertEqual(app["pages"][0]["blocks"][0]["props"]["columns"], "2")
        too_many = {"id": "b_cards1", "type": "cards", "props": {"items": [{"title": "x"}] * 9}}
        with self.assertRaisesRegex(ValidationError, "не больше 8"):
            schema.validate_app(make_app(too_many))
        lst = schema.validate_app(make_app({"id": "b_list1", "type": "list", "props": {"items": ["раз", "  ", "два"]}}))
        self.assertEqual(lst["pages"][0]["blocks"][0]["props"]["items"], ["раз", "два"])

    def test_name_and_limits(self):
        with self.assertRaises(ValidationError):
            schema.validate_app_name("   ")
        with self.assertRaises(ValidationError):
            schema.validate_app_name("x" * 61)
        app = make_app(hero_block())
        app["name"] = "x" * 61
        with self.assertRaises(ValidationError):
            schema.validate_app(app)

    def test_divider_has_no_props(self):
        ok = schema.validate_app(make_app({"id": "b_div1", "type": "divider", "props": {}}))
        self.assertEqual(ok["pages"][0]["blocks"][0]["props"], {})
        bad = schema.validate_app(make_app(hero_block()))
        bad = copy.deepcopy(bad)
        bad["pages"][0]["blocks"] = [{"id": "b_div1", "type": "divider", "props": {"text": "x"}}]
        with self.assertRaises(ValidationError):
            schema.validate_app(bad)


    def test_bot_kind_and_new_blocks(self):
        self.assertEqual(schema.validate_app(schema.empty_app("Бот", "bot"))["kind"], "bot")
        blocks = [
            {"id": "b_embed1", "type": "embed", "props": {"title": "SIMDASH", "url": "http://127.0.0.1:4791/", "baseId": "simdash", "frame": "phone"}},
            {"id": "b_short1", "type": "shortcuts", "props": {"title": "Разделы", "columns": "2", "items": [
                {"label": "Меню", "hint": "Открыть", "target": {"kind": "page", "pageId": "p_main"}},
                {"label": "Сайт", "target": {"kind": "url", "url": "https://example.com"}},
            ]}},
            {"id": "b_chat1", "type": "chat", "props": {"title": "Диалог", "botName": "Бот", "greeting": "Привет", "replies": ["Да", "Нет"], "buttonLabel": "Написать", "buttonTarget": {"kind": "url", "url": "https://t.me/example"}}},
        ]
        app = schema.validate_app(make_app(*blocks))
        self.assertEqual(app["pages"][0]["blocks"][0]["props"]["frame"], "phone")
        self.assertEqual(app["pages"][0]["blocks"][1]["props"]["items"][0]["target"]["kind"], "page")
        self.assertEqual(app["pages"][0]["blocks"][2]["props"]["replies"], ["Да", "Нет"])
        bad = make_app({"id": "b_bad1", "type": "embed", "props": {"url": "https://example.com"}})
        with self.assertRaisesRegex(ValidationError, "локальный адрес"):
            schema.validate_app(bad)
        raw = make_app(hero_block())
        raw["baseId"] = "SIMDASH"
        with self.assertRaisesRegex(ValidationError, "baseId"):
            schema.validate_app(raw)
        raw = make_app(hero_block())
        raw["baseId"] = "simdash"
        self.assertEqual(schema.validate_app(raw)["baseId"], "simdash")
        at_limit = make_app({"id": "b_short2", "type": "shortcuts", "props": {"items": [{"label": "x"}] * 9}})
        with self.assertRaisesRegex(ValidationError, "не больше 8"):
            schema.validate_app(at_limit)
        chat_bad = make_app({"id": "b_chat2", "type": "chat", "props": {"replies": ["x"] * 7}})
        with self.assertRaisesRegex(ValidationError, "не больше 6"):
            schema.validate_app(chat_bad)

    def test_backgrounds_and_widgets(self):
        raw = schema.empty_app("Фон", "site")
        raw["theme"]["backgroundImage"] = "/project-assets/app-abcdef/bg.png"
        raw["pages"][0]["blocks"] = [
            {"id": "b_cards1", "type": "cards", "props": {"title": "Товары", "columns": "3", "image": "https://example.com/bg.jpg", "items": [
                {"title": "A", "text": "B", "meta": "", "image": "/project-assets/app-abcdef/a.png"},
            ]}},
            {"id": "b_cart01", "type": "cart", "props": {"title": "Корзина", "currency": "BYN", "items": [
                {"title": "Товар", "price": "20", "note": ""},
            ], "buttonLabel": "Оформить", "buttonTarget": {"kind": "url", "url": "https://t.me/example"}, "emptyText": ""}},
            {"id": "b_timer1", "type": "timer", "props": {"title": "Акция", "subtitle": "", "deadline": "2027-01-01T12:00", "endedText": "Всё", "buttonLabel": "", "buttonTarget": {}}},
            {"id": "b_faq01", "type": "faq", "props": {"title": "Вопросы", "items": [{"question": "Q", "answer": "A"}]}},
        ]
        app = schema.validate_app(raw)
        self.assertEqual(app["theme"]["backgroundImage"], "/project-assets/app-abcdef/bg.png")
        cards = app["pages"][0]["blocks"][0]["props"]
        self.assertEqual(cards["image"], "https://example.com/bg.jpg")
        self.assertEqual(cards["items"][0]["image"], "/project-assets/app-abcdef/a.png")
        self.assertEqual(app["pages"][0]["blocks"][1]["props"]["items"][0]["price"], "20")
        self.assertEqual(app["pages"][0]["blocks"][2]["props"]["deadline"], "2027-01-01T12:00")
        self.assertEqual(app["pages"][0]["blocks"][3]["props"]["items"][0]["answer"], "A")
        bad_theme = schema.empty_app("X")
        bad_theme["theme"]["backgroundImage"] = "javascript:alert(1)"
        with self.assertRaisesRegex(ValidationError, "картинке"):
            schema.validate_app(bad_theme)
        bad_cart = make_app({"id": "b_cart02", "type": "cart", "props": {"items": [{"title": "x"}] * 13}})
        with self.assertRaisesRegex(ValidationError, "не больше 12"):
            schema.validate_app(bad_cart)
        bad_faq = make_app({"id": "b_faq02", "type": "faq", "props": {"items": [{"question": "x"}] * 11}})
        with self.assertRaisesRegex(ValidationError, "не больше 10"):
            schema.validate_app(bad_faq)

    def test_project_tools_blocks(self):
        blocks = [
            {"id": "b_form01", "type": "form", "props": {}},
            {"id": "b_book01", "type": "booking", "props": {"services": ["A", "B"]}},
            {"id": "b_calc01", "type": "calculator", "props": {"price": "20"}},
            {"id": "b_check01", "type": "checklist", "props": {"items": ["a", "b"]}},
            {"id": "b_poll01", "type": "poll", "props": {"question": "Q", "options": ["A", "B"]}},
            {"id": "b_cnt01", "type": "counter", "props": {"unit": "шт."}},
            {"id": "b_note01", "type": "notes", "props": {"placeholder": "x"}},
            {"id": "b_step01", "type": "steps", "props": {"items": [{"title": "1", "text": "x"}]}},
            {"id": "b_rev01", "type": "reviews", "props": {"items": [{"name": "A", "text": "x"}]}},
            {"id": "b_bot01", "type": "botCommands", "props": {"items": ["/start — старт"]}},
        ]
        app = schema.validate_app(make_app(*blocks))
        self.assertEqual(len(app["pages"][0]["blocks"]), 10)
        self.assertEqual(app["pages"][0]["blocks"][1]["props"]["services"], ["A", "B"])
        self.assertEqual(app["pages"][0]["blocks"][7]["props"]["items"][0]["title"], "1")
        bad_booking = make_app({"id": "b_book02", "type": "booking", "props": {"services": ["x"] * 7}})
        with self.assertRaisesRegex(ValidationError, "не больше 6"):
            schema.validate_app(bad_booking)
        bad_poll = make_app({"id": "b_poll02", "type": "poll", "props": {"options": ["x"] * 7}})
        with self.assertRaisesRegex(ValidationError, "не больше 6"):
            schema.validate_app(bad_poll)
        bad_steps = make_app({"id": "b_step02", "type": "steps", "props": {"items": [{"title": "x"}] * 9}})
        with self.assertRaisesRegex(ValidationError, "не больше 8"):
            schema.validate_app(bad_steps)

    def test_nutrition_domain_blocks(self):
        types = ("nutritionNav", "nutritionDate", "nutritionPlate", "nutritionFoodLog", "nutritionMealSupplements",
                 "nutritionDaySummary", "nutritionDiaryMeals", "nutritionSupplements", "nutritionSupplementsDay",
                 "nutritionRemindersForm", "nutritionRemindersList", "nutritionReportControls", "nutritionReportDoc",
                 "nutritionProfileCard", "nutritionLabs", "nutritionDoctor", "nutritionReset", "nutritionDoctorFooter")
        blocks = [{"id": f"b_nutri{i:02d}", "type": kind, "props": {"title": "Раздел"}} for i, kind in enumerate(types)]
        app = schema.validate_app(make_app(*blocks))
        self.assertEqual([block["type"] for block in app["pages"][0]["blocks"]], list(types))
        self.assertEqual(app["pages"][0]["blocks"][0]["props"]["title"], "Раздел")
        nav = schema.validate_app(make_app({"id": "b_nutri99", "type": "nutritionNav", "props": {}}))
        self.assertEqual(nav["pages"][0]["blocks"][0]["props"]["title"], "")
        bad_extra = make_app({"id": "b_nutri9", "type": "nutritionPlate", "props": {"title": "x", "extra": 1}})
        with self.assertRaises(ValidationError):
            schema.validate_app(bad_extra)
        bad_long = make_app({"id": "b_nutri8", "type": "nutritionReportDoc", "props": {"title": "x" * 121}})
        with self.assertRaisesRegex(ValidationError, "длиннее 120"):
            schema.validate_app(bad_long)


if __name__ == "__main__":
    unittest.main()
