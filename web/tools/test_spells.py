"""Run with python -B tools/test_spells.py from web/."""

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src" / "rpg"))
from spells import LESSONS, TRIALS, check_spell, train
from road import check_road


class BellwoodTests(unittest.TestCase):
    def readings(self, quest, code):
        return check_road(code, quest)["roadReadings"]

    def test_lookup_uses_the_current_fixture(self):
        self.assertTrue(all(case["ok"] for case in self.readings("sign", "print(stops[len(stops) - 1])")))
        bad_index = self.readings("sign", "print(stops[2])")[-1]
        self.assertIn("no stop", bad_index["issue"])
        self.assertTrue(all(case["ok"] for case in self.readings("tree", "print(owners[tag])")))
        missing = self.readings("tree", 'print(owners["wolf"])')[-1]
        self.assertIn("fox, owl", missing["issue"])

    def test_lamps_and_empty_wagon_list(self):
        correct = 'for light in lamps:\n    if light < limit:\n        print("oil")'
        readings = self.readings("lamps", correct)
        self.assertTrue(all(case["ok"] for case in readings))
        self.assertEqual(readings[1]["actual"], "")
        self.assertFalse(self.readings("lamps", correct.replace("<", "<="))[-1]["ok"])

    def test_till_distinguishes_speech_and_a_return(self):
        header = "def fare(passengers):\n    "
        spoken = self.readings("fare", header + "print(2 * passengers + 1)")[0]
        self.assertEqual(spoken["spoken"], "9")
        self.assertIsNone(spoken["actual"])
        self.assertFalse(self.readings("fare", header + "return True")[0]["ok"])
        self.assertTrue(all(case["ok"] for case in self.readings("fare", header + "return 1 + passengers * 2")))

    def test_toll_trace_and_changed_delivery_rule(self):
        loop = ("def toll(arrivals, fares):\n    total = 0\n    for tag in arrivals:\n"
                "        total += fares.get(tag, 0)\n    return total")
        unique = ("def toll(arrivals, fares):\n    total = 0\n    for tag in set(arrivals):\n"
                  "        total += fares.get(tag, 0)\n    return total")
        self.assertEqual([step["total"] for step in self.readings("toll", loop)[0]["trace"]], [3, 12, 15])
        self.assertTrue(all(case["ok"] for case in self.readings("toll", unique)))
        self.assertFalse(self.readings("bakery", unique)[0]["ok"])
        self.assertTrue(all(case["ok"] for case in self.readings("bakery", loop)))

    def test_invalid_spell_stays_in_its_scroll(self):
        for code in ("import os", "print(stops.__class__)", "while True: print(stops[0])", "# comment"):
            self.assertIn("error", check_road(code, "sign"))


class EmberfallTests(unittest.TestCase):
    def passes(self, source, quest):
        readings = check_spell(source, quest)["readings"]
        return all(case["spoken"] == case["target"] for case in readings)

    def test_output_not_source(self):
        self.assertTrue(self.passes("print('demon', 'destructo')", "demon"))
        self.assertTrue(self.passes('print("demon destructo")', "demon"))
        for code in ('"demon destructo"', 'print("DEMON DESTRUCTO")', 'print("spark")'):
            self.assertFalse(self.passes(code, "demon"))

    def test_errors_and_limits(self):
        for code in ['print(spark)', 'print("x"', 'import os', 'while True: pass',
                     'for i in range(100): print(i)', 'print("a" * 1000)',
                     'a = "ab"\nfor i in range(9):\n    a = a + a\nprint(a)']:
            self.assertIn("error", check_spell(code, "demon"), code)

    def test_value_changes(self):
        self.assertTrue(self.passes('print(rune)', "echo"))
        self.assertFalse(self.passes('print("rune")', "echo"))
        self.assertFalse(self.passes('print("frost")', "echo"))
        self.assertTrue(self.passes('for i in range(count):\n    print("spark")', "swarm"))
        self.assertFalse(self.passes('for i in range(3):\n    print("spark")', "swarm"))

    def test_boundary(self):
        spell = 'if heat > 5:\n    print("jump")\nelse:\n    print("walk")'
        miss = check_spell(spell, "floor")["readings"][-1]
        self.assertEqual(miss["values"], {"heat": 5})
        self.assertTrue(self.passes(spell.replace(">", ">="), "floor"))

    def test_last_spell_needs_both_names(self):
        spell = 'for i in range(count):\n    if i >= limit:\n        print("jump")\n    else:\n        print("walk")'
        self.assertTrue(self.passes(spell, "duel"))
        self.assertTrue(self.passes(spell.replace(">= limit", "> limit - 1"), "duel"))
        for old, new in ((">=", ">"), (">= limit", ">= 2"), ("count", "4"), ("count", "count + 1"), ("i >=", "limit >=")):
            self.assertFalse(self.passes(spell.replace(old, new), "duel"), f"{old} to {new}")

    def test_python_errors_read_as_one_sentence(self):
        for code in ('print("print("spark")")', "print(1 2)", "for i in range(3) print(i)"):
            error = check_spell(code, "demon")["error"]
            self.assertRegex(error, r"^Line 1 needs a fix: [^.]+\. Check quotes, parentheses and colons\.$")

    def test_ward(self):
        self.assertTrue(set(LESSONS).isdisjoint(TRIALS))
        for hidden, expected in enumerate([2, 3, 4, 4, 4]):
            model = train(hidden)
            hits = [s["trap"] == s["actual"] for s in model["trials"]]
            self.assertEqual(sum(hits), expected)
            if hidden == 2:
                for example in model["examples"]:
                    lit = sum(example["gems"])
                    self.assertEqual([v > 0 for v in example["signals"]], [lit >= 1, lit <= 1])
            if expected < 4:
                continue
            for row in model["bridge"]:
                self.assertEqual(sum(not stone["trap"] for stone in row), 1)
                for stone in row:
                    self.assertEqual(stone["trap"], sum(x > 0.5 for x in stone["gems"]) == 1)


if __name__ == "__main__":
    unittest.main()
