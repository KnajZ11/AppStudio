import unittest

from backend import opencode


class ExtractTurnTests(unittest.TestCase):
    def test_collects_text_and_ignores_reasoning_and_old_messages(self):
        messages = [
            {"type": "user", "time": {"created": 50}, "text": "старое"},
            {"type": "assistant", "time": {"created": 60}, "content": [{"type": "text", "text": "старый ответ"}]},
            {"type": "user", "time": {"created": 100}, "text": "новое"},
            {"type": "assistant", "time": {"created": 101}, "content": [
                {"type": "reasoning", "text": "думаю"}, {"type": "tool", "name": "edit"},
            ]},
            {"type": "assistant", "time": {"created": 102}, "content": [{"type": "text", "text": "  Сделал.  "}]},
            {"type": "idle", "time": {"created": 103}, "outcome": "succeeded"},
        ]
        result = opencode.extract_turn(messages, 100)
        self.assertEqual(result, {"text": "Сделал.", "outcome": "succeeded", "error": None})

    def test_failure_reports_error(self):
        messages = [
            {"type": "idle", "time": {"created": 200}, "outcome": "failed",
             "error": {"type": "provider.free-limit", "message": "Free usage limit reached"}},
        ]
        result = opencode.extract_turn(messages, 100)
        self.assertEqual(result["outcome"], "failed")
        self.assertIn("Free usage limit", result["error"])
        self.assertEqual(result["text"], "")

    def test_empty_or_garbage(self):
        self.assertEqual(opencode.extract_turn([], 1), {"text": "", "outcome": None, "error": None})
        self.assertEqual(opencode.extract_turn(None, 1)["text"], "")
        self.assertEqual(opencode.extract_turn(["строка", {"type": "assistant", "content": "не список"}], 1)["text"], "")

    def test_order_by_time_not_input_order(self):
        messages = [
            {"type": "assistant", "time": {"created": 20}, "content": [{"type": "text", "text": "второй"}]},
            {"type": "assistant", "time": {"created": 10}, "content": [{"type": "text", "text": "первый"}]},
        ]
        self.assertEqual(opencode.extract_turn(messages, 5)["text"], "первый\n\nвторой")


if __name__ == "__main__":
    unittest.main()
