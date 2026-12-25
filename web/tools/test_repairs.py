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
# A boss's opening phase has no lesson of its own, so it brings its signature and cases.
SCROLLS.update({key: (", ".join(scroll["parameters"]), scroll["known"]) for key, scroll in REPAIRS.items() if "known" in scroll})

FADE = "{}\n    for gain in layer_gains:\n        {}\n        if signal < floor:\n            return layer\n        layer += 1\n    return -1"
CHAIN = "signal = 1\n    for gain in layer_gains:\n        signal *= gain\n    "

# Spells that look plausible and still have to fail.
SHORTCUTS = {
    "3.1": ["return left != right", "return left + right == 1", "return left + right > 1.5",
            "return left + right >= 1 and not left + right >= 2", "return True", "return False",
            "return left > 0.5", "return int(left + right > 0.5) - int(left + right > 1.5)"],
    # A fixed slope, a pull that flips sign, a slope on both sides, no bend at all.
    "3.2": ["return x if x > 0 else 0.1 * x", "return x if x > 0 else -slope * x", "return slope * x",
            "return x", "return x if x > 0 else -slope", "return tanh(x)"],
    # Dividing y by w1 looks right until the first crystal is at 0.
    "3.3": ["return w2 * w1 * x / w1", "return w1 * x", "return w2 * w1", "return w2", "return x", "return w2 + x"],
    # Either bug fixed alone still has to fail.
    "3.7": ["grad = 0\n    for target in batches:\n        grad += 2 * (weight - target)\n        weight -= rate * grad\n    return weight",
            "for target in batches:\n        grad = 0\n        weight -= rate * grad\n        grad += 2 * (weight - target)\n    return weight",
            "for target in batches:\n        weight = target\n    return weight",
            "return sum(batches) / len(batches) if batches else weight", "return weight"],
    # No starting value, a start inside the loop, subtracting, counting a layer too early, the weakest layer.
    "3.8a": [FADE.format("layer = 0", "signal *= gain"), FADE.format("layer = 0", "signal = 1\n        signal *= gain"),
             FADE.format("signal = 1\n    layer = 0", "signal -= 1 - gain"), FADE.format("signal = 1\n    layer = 1", "signal *= gain"),
             "low = min(layer_gains)\n    return layer_gains.index(low) if low < floor else -1", "return 1", "return -1"],
    # Replacing the call instead of adding to it, adding when there is no path, doubling the start.
    "3.8": [CHAIN + "return max(signal, int(skip))", CHAIN + "return 1 if skip else signal", CHAIN + "return signal + 1",
            CHAIN + "return signal * 2 if skip else signal", "return int(skip)"],
}
# Different routes to a working spell.
ALTERNATIVES = {
    "3.1": ["return round(left) != round(right)", "return 0.5 < left + right < 1.5",
            "if left > 0.5:\n        return right <= 0.5\n    return right > 0.5"],
    "3.2": ["return max(x, slope * x)", "return x if x >= 0 else x * slope", "return x * (1 if x > 0 else slope)"],
    "3.3": ["return w2 * x", "return x * w2 * 1", "return w2 * (w1 + 1) * x - w2 * w1 * x",
            "return (w2 * (w1 + 0.001) * x - w2 * w1 * x) / 0.001"],
    "3.7": ["for target in batches:\n        weight -= rate * 2 * (weight - target)\n    return weight",
            "grad = 0\n    for target in batches:\n        grad += 2 * (weight - target)\n        weight -= rate * grad\n        grad = 0\n    return weight",
            "for target in batches:\n        weight = weight + rate * 2 * (target - weight)\n    return weight"],
    "3.8a": ["signal = 1\n    for i, gain in enumerate(layer_gains):\n        signal = signal * gain\n        if signal < floor:\n            return i\n    return -1",
             "signal = 1\n    layer = 0\n    while layer < len(layer_gains):\n        signal *= layer_gains[layer]\n        if signal < floor:\n            return layer\n        layer += 1\n    return -1"],
    "3.8": [CHAIN + "return signal + skip", CHAIN + "return signal + int(skip)", CHAIN + "return signal + 1 if skip else signal"],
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
