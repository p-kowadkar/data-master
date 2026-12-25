"""Check that every broken story spell fails, can be fixed, and resists shortcuts.

Set QUESTS=r4a,r4b to check only those folders.
"""

import ast
import json
import os
import re
import unittest

from spell_results import QUESTS, WEB, load_scrolls

from evaluate import calculate, check_workshop, explain_syntax, update

ONLY = [name for name in os.environ.get("QUESTS", "").split(",") if name]
SCROLLS = load_scrolls()
CHECKS = {}
for path in sorted(QUESTS.glob("*/checks.json")):
    CHECKS.update(json.loads(path.read_text(encoding="utf-8")))
CHOSEN = {key: scroll for key, scroll in SCROLLS.items() if not ONLY or scroll["folder"] in ONLY}


def run(key, source):
    scroll = CHOSEN[key]
    result = check_workshop(source, scroll["parameters"], scroll["known"] + scroll["cases"])
    if "error" in result:
        raise AssertionError(f"{key} {result['error']}")
    return result["checks"]


def wrap(key, body):
    indented = "\n".join("    " + line for line in body.split("\n"))
    return f"def solve({', '.join(CHOSEN[key]['parameters'])}):\n{indented}"


class RepairTests(unittest.TestCase):
    def test_starter_is_broken_but_close(self):
        for key, scroll in CHOSEN.items():
            with self.subTest(key):
                checks = run(key, scroll["starter"])
                self.assertFalse([check for check in checks if "error" in check], "The starter should run")
                self.assertTrue(any(check["ok"] for check in checks), "The starter should get something right")
                self.assertFalse(all(check["ok"] for check in checks), "The starter should be broken")

    def test_known_cases_show_the_fault(self):
        for key, scroll in CHOSEN.items():
            with self.subTest(key):
                checks = run(key, scroll["starter"])[:len(scroll["known"])]
                self.assertFalse(all(check["ok"] for check in checks), "A visible case should already fail")

    def test_answer_and_alternatives_pass(self):
        for key, scroll in CHOSEN.items():
            alternatives = CHECKS.get(key, {}).get("alternatives", [])
            with self.subTest(key):
                self.assertGreaterEqual(len(alternatives), 1, "Add a different working spell to checks.json")
            for source in [scroll["answer"], *(wrap(key, body) for body in alternatives)]:
                with self.subTest(key, source=source):
                    self.assertTrue(all(check["ok"] for check in run(key, source)), run(key, source))

    def test_shortcuts_fail(self):
        for key in CHOSEN:
            shortcuts = CHECKS.get(key, {}).get("shortcuts", [])
            with self.subTest(key):
                self.assertGreaterEqual(len(shortcuts), 3, "Add plausible wrong spells to checks.json")
            for body in shortcuts:
                with self.subTest(key, body=body):
                    self.assertFalse(all(check["ok"] for check in run(key, wrap(key, body))))

    def test_scrolls_are_complete(self):
        for key, scroll in CHOSEN.items():
            with self.subTest(key):
                self.assertEqual(len(scroll["hints"]), 2)
                for field in ("prompt", "nudge", "skill", "insight", "victory"):
                    self.assertTrue(scroll[field].strip(), field)
                for text in (scroll[f] for f in ("prompt", "nudge", "insight", "victory")):
                    self.assertNotIn("—", text, "Use a comma or a period instead of an em dash")
                self.assertGreaterEqual(len(scroll["known"]), 2)
                self.assertGreaterEqual(len(scroll["cases"]), 3)
                inputs = [json.dumps(args) for args, _ in scroll["known"] + scroll["cases"]]
                self.assertEqual(len(set(inputs)), len(inputs), "Repeated case")
                if "first" in scroll:
                    self.assertIn(scroll["first"], SCROLLS)

    def test_every_lesson_has_a_repair(self):
        plan = (WEB.parent / "plan" / "CAMPAIGN.md").read_text(encoding="utf-8")
        lessons = re.findall(r"^\| ((?:\d+|A)\.\d+) ", plan, re.M)
        self.assertGreaterEqual(len(lessons), 115)
        self.assertEqual([key for key in [*lessons, "capstone", "ferry-return"] if key not in SCROLLS], [])

    def test_scroll_names_are_unique(self):
        names = [key for path in QUESTS.glob("*/scrolls.json")
                 for key in json.loads(path.read_text(encoding="utf-8"))]
        self.assertEqual(len(names), len(set(names)))


class SandboxTests(unittest.TestCase):
    def check(self, body, wanted=1):
        return check_workshop("def solve(a):\n" + body, ["a"], [[[[1, 2]], wanted]])

    def test_pop_and_throwaway_names_are_allowed(self):
        self.assertTrue(self.check("    for _ in range(1):\n        a.pop(1)\n    return a.pop()")["checks"][0]["ok"])

    def test_sorting_in_place_works_and_leaves_the_fixture_alone(self):
        body = "    b = a.copy()\n    b.sort(reverse=True)\n    b.reverse()\n    a.sort()\n    return b[0]"
        self.assertTrue(self.check(body)["checks"][0]["ok"])

    def test_items_can_be_changed_in_place(self):
        body = ("    b = a.copy()\n    d = {'k': 1}\n    b[1] += 3\n    b[b.pop()] -= 1\n"
                "    d['k'] *= 4\n    return b[0] + d['k']")
        self.assertTrue(check_workshop("def solve(a):\n" + body, ["a"], [[[[5, 9, 0]], 8]])["checks"][0]["ok"])
        self.assertIn("slice", self.check("    a[0:1] += [3]\n    return 1")["error"])
        self.assertIn("list", self.check("    b = 'ab'\n    b[0] += 'c'\n    return 1")["checks"][0]["error"])
        self.assertIn("small", self.check("    a[0] += 10 ** 60\n    a[0] *= a[0]\n    return 1")["checks"][0]["error"])

    def test_f_strings_and_insert_are_allowed(self):
        body = "    b = a.copy()\n    b.insert(0, 7)\n    return f'{b[0]}-{a[1]:03d} {sum(a) / 2:.2f} {{}}'"
        self.assertTrue(self.check(body, "7-002 1.50 {}")["checks"][0]["ok"])

    def test_an_f_string_stays_bounded(self):
        doubled = "    s = 'ab'\n    for _ in range(40):\n        s = f'{s}{s}'\n    return 1"
        self.assertIn("4,096", self.check(doubled)["checks"][0]["error"])
        self.assertIn("exponent", self.check("    return f'{a[0] ** 100}'")["checks"][0]["error"])
        for spec in ("f'{a[0]:999999999}'", "f'{a[0]:.999999f}'", "f'{a[0]:{a[1]}}'"):
            with self.subTest(spec):
                self.assertIn("short format", self.check("    return " + spec)["error"])

    def test_sets_can_be_combined(self):
        body = ("    x = set(a)\n    y = {2, 3}\n    x |= y\n    x &= {1, 2, 3}\n"
                "    both = {'k': 1}.keys() | {'j': 2}.keys()\n"
                "    return sorted((x - {1}) ^ {9}) + sorted(both.union(y - x).difference(['j']))")
        self.assertTrue(self.check(body, [2, 3, 9, "k"])["checks"][0]["ok"])
        self.assertIn("numbers", self.check("    return set(a) - a")["checks"][0]["error"])
        with self.assertRaisesRegex(ValueError, "4,096"):
            calculate("BitOr", set(range(4000)), set(range(4000, 5000)))

    def test_dictionaries_can_be_merged(self):
        body = ("    old = {'k': 1}\n    both = old | {'j': 2}\n    both |= {'i': 3}\n"
                "    both.update({'k': 4}, h=5)\n    seen = set()\n    seen.update(a)\n"
                "    return [old['k'], sum(both.values()), len(seen)]")
        self.assertTrue(self.check(body, [1, 14, 2])["checks"][0]["ok"])
        self.assertIn("dictionary", self.check("    a.update([1])\n    return 1")["checks"][0]["error"])
        wide, more = {i: 0 for i in range(4000)}, {i: 0 for i in range(4000, 5000)}
        with self.assertRaisesRegex(ValueError, "4,096"):
            calculate("BitOr", wide, more)
        with self.assertRaisesRegex(ValueError, "4,096"):
            update(wide, more)

    def test_a_missing_helper_is_named(self):
        self.assertIn("log2", self.check("    return log2(a[0])")["error"])
        self.assertIn("call itself", self.check("    return solve(a)")["error"])

    def test_an_unknown_method_says_so(self):
        self.assertIn("methods", self.check("    return a.clear()")["error"])
        self.assertIn("letter", self.check("    _calculate = 1\n    return 1")["error"])

    def test_only_a_real_none_reads_as_nothing_sent(self):
        self.assertIsNone(self.check("    return None")["checks"][0]["value"])
        self.assertNotIn("value", self.check("    return range(3)")["checks"][0])
        self.assertNotIn("value", self.check("    return reversed(a)")["checks"][0])
        for body in ("set(a)", "[1, set(a)]", "{'k': set(a)}"):
            with self.subTest(body):
                self.assertNotIn("value", self.check("    return " + body)["checks"][0])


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
