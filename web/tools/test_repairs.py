"""Check that every broken story spell fails, can be fixed, and resists shortcuts."""

import ast
import json
import sys
import unittest
from pathlib import Path

WEB = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(WEB / "src" / "workshop"))
from evaluate import check_workshop, explain_syntax

REPAIRS = json.loads((WEB / "src" / "campaign" / "repairs.json").read_text(encoding="utf-8"))
SCROLLS = {}
for line in (WEB / "src" / "workshop" / "exercises.txt").read_text(encoding="utf-8").splitlines():
    if line and not line.startswith("#"):
        key, signature, _, _, fixtures = line.split("|")
        SCROLLS[key] = (signature, json.loads(fixtures))

# Spells that look plausible and still have to fail.
SHORTCUTS = {
    "3.1": ["return left != right", "return left + right == 1", "return left + right > 1.5",
            "return left + right >= 1 and not left + right >= 2", "return True", "return False",
            "return left > 0.5", "return int(left + right > 0.5) - int(left + right > 1.5)"],
}
# Different routes to a working spell.
ALTERNATIVES = {
    "3.1": ["return round(left) != round(right)", "return 0.5 < left + right < 1.5",
            "if left > 0.5:\n        return right <= 0.5\n    return right > 0.5"],
}


def run(key, source):
    signature, known = SCROLLS[key]
    result = check_workshop(source, signature.split(", "), known + REPAIRS[key]["cases"])
    if "error" in result:
        raise AssertionError(f"{key} {result['error']}")
    return result["checks"]


def wrap(key, body):
    return f"def solve({SCROLLS[key][0]}):\n    {body}"


class RepairTests(unittest.TestCase):
    def test_starter_is_broken_but_close(self):
        for key, scroll in REPAIRS.items():
            with self.subTest(key):
                checks = run(key, scroll["starter"])
                self.assertTrue(any(check["ok"] for check in checks), "The starter should get something right")
                self.assertFalse(all(check["ok"] for check in checks), "The starter should be broken")
                self.assertFalse([check for check in checks if "error" in check], "The starter should run")

    def test_answer_and_alternatives_pass(self):
        for key, scroll in REPAIRS.items():
            for source in [scroll["answer"], *(wrap(key, body) for body in ALTERNATIVES[key])]:
                with self.subTest(key, source=source):
                    self.assertTrue(all(check["ok"] for check in run(key, source)))

    def test_shortcuts_fail(self):
        for key in REPAIRS:
            for body in SHORTCUTS[key]:
                with self.subTest(key, body=body):
                    self.assertFalse(all(check["ok"] for check in run(key, wrap(key, body))))

    def test_scrolls_are_complete(self):
        for key, scroll in REPAIRS.items():
            with self.subTest(key):
                self.assertEqual(len(scroll["hints"]), 2)
                for field in ("prompt", "nudge", "skill", "insight", "victory"):
                    self.assertTrue(scroll[field].strip())
                inputs = [json.dumps(args) for args, _ in SCROLLS[key][1] + scroll["cases"]]
                self.assertEqual(len(set(inputs)), len(inputs), "Repeated case")


class SyntaxAdviceTests(unittest.TestCase):
    def advice(self, body):
        source = "def solve(a, b):\n" + body
        with self.assertRaises(SyntaxError) as caught:
            ast.parse(source)
        return explain_syntax(caught.exception, source)

    def test_common_slips_name_the_line_and_the_change(self):
        for body, line, advice in [
            ("    if a\n        return b", 2, "colon"),
            ("    if a = b:\n        return 1", 2, "=="),
            ("    return (a + b", 2, "Close the ("),
            ("    return a + b)", 2, "extra )"),
            ("    return 'a", 2, "quote"),
            ("return a", 2, "Indent it four spaces more than line 1"),
            ("    if a:", 2, "Add a line under it"),
            ("    x = 1\n      return a", 3, "Line up"),
            ("    x = 1\n  return a", 3, "Line up"),
            ("    return a && b", 2, "and, or and not"),
            ("    return a and !b", 2, "and, or and not"),
            ("    if a:\n        return 1\n    else if b:\n        return 2", 4, "elif"),
            ("    return a b", 2, "missing symbol"),
            ("    return “a”", 2, "Curly quotes"),
        ]:
            with self.subTest(body):
                text = self.advice(body)
                self.assertIn(f"line {line}", text)
                self.assertIn(advice, text)


if __name__ == "__main__":
    unittest.main()
