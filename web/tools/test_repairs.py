"""Check that every broken story spell fails, can be fixed, and resists shortcuts.

Set QUESTS=r4a,r4b to check only those folders.
"""

import ast
import json
import os
import re
import unittest

from spell_results import QUESTS, WEB, load_scrolls

from evaluate import calculate, check_workshop, explain_syntax, extend, update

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

    def test_a_lambda_can_order_a_list(self):
        body = ("    rows = [['b', 4, 2], ['a', 9, 3], ['c', 1, 1]]\n"
                "    best = sorted(rows, key=lambda row: (-row[1] / row[2], row[0]))\n"
                "    rows.sort(key=lambda row: row[1])\n"
                "    return [row[0] for row in best] + [rows[0][0], max(a, key=lambda x: -x)]")
        self.assertTrue(self.check(body, ["a", "b", "c", "c", 1])["checks"][0]["ok"])
        endless = "    return sorted(range(400), key=lambda x: sum([x + i for i in range(400)]))"
        self.assertIn("too many steps", self.check(endless)["checks"][0]["error"])

    def test_a_lambda_opens_no_way_out(self):
        for body, word in [
            ("    f = lambda x: x\n    return f(1)", "can't be called"),
            ("    return sorted(a, key=lambda _calculate: 1 + 1)", "letter"),
            ("    return sorted(a, key=lambda x: x.__class__)", "__class__"),
            ("    return sorted(a, key=lambda *x: 1)", "plain names"),
            ("    return sorted(a, key=lambda x, y=2: y)", "plain names"),
            ("    return (lambda x: x)(1)", "by its name"),
            ("    len = lambda x: len(x)\n    return len(a)", "Rename"),
        ]:
            with self.subTest(body):
                self.assertIn(word, self.check(body)["error"])

    def test_extend_keeps_its_limit_as_a_sort_key(self):
        for body in ("    return sorted([a] * 3, key=a.extend)", "    grow = a.extend\n    return sorted([a] * 3, key=grow)"):
            with self.subTest(body):
                self.assertIn("extend(...)", self.check(body)["error"])
        inside = "    return sorted([a] * 34, key=lambda x: x.extend(x))"
        self.assertIn("4,096", self.check(inside)["checks"][0]["error"])

    def test_a_spell_that_calls_itself_is_stopped(self):
        # In the browser this overflowed the JavaScript stack and took Python down with it.
        for body in ("    f = lambda x: max([x], key=f)\n    return max(a, key=f)",
                     "    f = [lambda x: len(sorted([x], key=f[0]))]\n    return max(a, key=f[0])",
                     "    return max([a], key=solve)"):
            with self.subTest(body):
                self.assertIn("calling itself", self.check(body)["checks"][0]["error"])
        ends = "    f = lambda x: max([x - 1], key=f) if x else 0\n    return max([40], key=f)"
        self.assertTrue(self.check(ends, 40)["checks"][0]["ok"])

    def test_a_long_loop_stops_wherever_the_count_runs_out(self):
        # Python hides an error raised while any() closes its generator, and the count used to end there.
        for line in ("any(x for x in a)", "max(a, key=lambda x: any(y for y in a))"):
            for before in range(16):
                body = "    n = 1\n" * before + "    for _ in range(400):\n        for _ in range(100):\n            " + line
                with self.subTest(line, before=before):
                    self.assertIn("too many steps", self.check(body)["checks"][0].get("error", "never stopped"))

    def test_a_name_kept_inside_a_comprehension_hides_no_helper(self):
        for body, wanted in [
            ("    lows = [min for min, max in [[1, 5], [2, 7]]]\n    return min(lows)", 1),
            ("    return sum([sum * 2 for sum in a])", 6),
            ("    return [max for max in [max(a), 1]]", [2, 1]),
            ("    return sorted(a, key=lambda round: -round)[0] - round(1.2)", 1),
        ]:
            with self.subTest(body):
                result = self.check(body, wanted)
                self.assertTrue("checks" in result and result["checks"][0]["ok"], result)
        for body in ("    len = 3\n    return [len(x) for x in [a]]", "    return [len(x) for len in a for x in [a]]",
                     "    return sorted(a, key=lambda len: len(a))", "    n = len(a)\n    len = 0\n    return n"):
            with self.subTest(body):
                self.assertIn("Rename", self.check(body)["error"])

    def test_a_spell_too_deep_or_too_big_gets_an_answer(self):
        self.assertIn("nests too deeply", self.check("    s = 'x'\n    return s" + ".strip()" * 200)["error"])
        joined = "    s = 'x' * 4000\n    for _ in range(3):\n        s = s.join([s] * 4000)\n    return 1"
        self.assertTrue(self.check(joined)["checks"][0]["error"])

    def test_nothing_can_be_left_on_a_helper(self):
        for body in ("range.items = a", "del range.items", "a.count += 1", "for range.items in a:\n        pass"):
            with self.subTest(body):
                self.assertIn("with brackets", self.check("    " + body + "\n    return 1")["error"])

    def test_everyday_methods_and_del_work(self):
        body = ("    d = {}\n    for x in a:\n        d.setdefault('k', []).append(x)\n    d['j'] = 1\n    del d['j']\n"
                "    b = a.copy()\n    b.extend([3, 4])\n    b.remove(3)\n    del b[0]\n"
                "    return [d['k'], b, 'Ab'.lower().endswith('b'), {1}.issubset(a)]")
        self.assertTrue(self.check(body, [[1, 2], [2, 4], True, True])["checks"][0]["ok"])
        self.assertIn("no key", self.check("    d = {}\n    del d['j']\n    return 1")["checks"][0]["error"])
        self.assertIn("4,096", self.check("    for _ in range(40):\n        a.extend(a)\n    return 1")["checks"][0]["error"])
        self.assertIn("list", self.check("    {1}.extend(a)\n    return 1")["checks"][0]["error"])
        with self.assertRaisesRegex(ValueError, "4,096"):
            extend(list(range(4000)), range(100))

    def test_a_refusal_names_the_line_and_the_word(self):
        for body, line, word in [
            ("    x = 1\n    return a.popleft()", 3, ".popleft"),
            ("    import math\n    return 1", 2, "import"),
            ("    return math.sqrt(4)", 2, "sqrt on its own"),
            ("    def rise(x):\n        return x\n    return rise(1)", 2, "second function"),
            ("    try:\n        return 1\n    except KeyError:\n        return 2", 2, "try"),
            ("    print(a)\n    return 1", 2, "print"),
            ("    if (n := len(a)) > 1:\n        return n", 2, ":="),
            ("    return list(map(str, a))", 2, "map"),
            ("    return a @ a", 2, "@"),
            ("    x = 1\n    return x << 2", 3, "something else"),
            ("    x: int = 1\n    return x", 2, "type after the colon"),
            ("    sum = 0\n    return sum(a)", 3, "Rename"),
            ("    a[0:1] += [3]\n    return a", 2, "slice"),
            ("    return 2(a[0] + 1)", 2, "write *"),
            ("    return a(0)", 2, "[ ] to pick an item"),
            ("    return math.floor(a[0] / 2)", 2, "//"),
            ("    best = math.inf\n    return best", 2, "float('inf')"),
            ("    best = 10000000000\n    return best", 2, "float('inf')"),
            ("    return '{} gold'.format(a[0])", 2, "f-string"),
            ("    return 'a-b'.replace('-', ' ')", 2, "split and join"),
            ("    return next(x for x in a)", 2, "xs[0]"),
            ("    count = Counter(a)\n    return count", 2, "seen.get"),
            ("    found = defaultdict(list)\n    return found", 2, "setdefault"),
            ("    return input()", 2, "brackets after solve"),
        ]:
            with self.subTest(body):
                error = self.check(body)["error"]
                self.assertTrue(error.startswith(f"Line {line}. ") and word in error, error)
                self.assertRegex(error, r"^[A-Z].*\.$")
                self.assertLess(len(error), 180)

    def test_the_header_and_helpers_are_explained(self):
        def error(source):
            return check_workshop(source, ["a"], [[[[1]], 1]])["error"]
        self.assertIn("def solve(a):", error("def answer(a):\n    return 1"))
        self.assertIn("def solve(a):", error("def solve(b):\n    return 1"))
        self.assertIn("second function", error("def rise(x):\n    return x\ndef solve(a):\n    return 1"))
        self.assertIn("second function", error("def solve(a):\n    return 1\ndef solve(a):\n    return 2"))
        self.assertIn("import", error("import math\ndef solve(a):\n    return 1"))
        self.assertIn("top level", error("x = 1\ndef solve(a):\n    return 1"))
        self.assertIn("Line 4. Only solve", error("def solve(a):\n    return 1\n\nprint(solve([1]))"))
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
            ("    if a:\n        return 1\n    elseif b:\n        return 2", 4, "elif"),
            ("    a++\n    return a", 2, "+= 1"),
            ("    print a", 2, "no print"),
            ("    return a b", 2, "missing symbol"),
            ("    return “a”", 2, "Curly quotes"),
        ]:
            with self.subTest(body):
                text = self.advice(body)
                self.assertIn(f"line {line}", text)
                self.assertIn(advice, text)


if __name__ == "__main__":
    unittest.main()
