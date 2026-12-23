"""Run with python -B tools/test_spells.py from web/."""

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src" / "rpg"))
from spells import LESSONS, TRIALS, check_spell, train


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
                     'for i in range(100): print(i)', 'print("a" * 1000)']:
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
