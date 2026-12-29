"""Check what quests teach with: every worked example is true, and every sentence is short.

Set QUESTS=r4a,r4b to check only those folders.
"""

import math
import os
import re
import unittest

from spell_results import load_scrolls

from evaluate import check_workshop

ONLY = [name for name in os.environ.get("QUESTS", "").split(",") if name]
CHOSEN = {key: scroll for key, scroll in load_scrolls().items() if not ONLY or scroll["folder"] in ONLY}
LONGEST = 20


def agrees(shown, actual):
    """An example may round a long decimal to three places or more."""
    if isinstance(shown, float) and type(actual) in (int, float):
        return math.isclose(shown, actual, abs_tol=5.1e-4)
    if isinstance(shown, list):
        return isinstance(actual, (list, tuple)) and len(shown) == len(actual) and all(map(agrees, shown, actual))
    if isinstance(shown, dict):
        return isinstance(actual, dict) and shown.keys() == actual.keys() and all(agrees(shown[k], actual[k]) for k in shown)
    return type(shown) is type(actual) and shown == actual


def sentences(text):
    return [part for part in re.split(r"(?<=[.!?:])[”’\")]*\s+", text) if part]


class ExampleTests(unittest.TestCase):
    def test_every_example_is_true(self):
        for key, scroll in CHOSEN.items():
            with self.subTest(key):
                example = scroll["example"]
                self.assertEqual(len(example["inputs"]), len(scroll["parameters"]))
                result = check_workshop(scroll["answer"], scroll["parameters"], [[example["inputs"], None]])
                self.assertIn("checks", result, result)
                check = result["checks"][0]
                self.assertNotIn("error", check)
                self.assertTrue(agrees(example["result"], check["value"]), check["value"])

    def test_sentences_are_short(self):
        for key, scroll in CHOSEN.items():
            texts = {name: scroll[name] for name in ("story", "job", "nudge", "insight", "victory")}
            texts["example"] = scroll["example"]["text"]
            texts.update({f"rule {i + 1}": rule for i, rule in enumerate(scroll.get("rules", []))})
            texts.update({f"hint {i + 1}": hint for i, hint in enumerate(scroll["hints"])})
            for name, text in texts.items():
                self.assertNotIn("—", text)
                for sentence in sentences(text):
                    with self.subTest(key, part=name, sentence=sentence):
                        self.assertLessEqual(len(sentence.split()), LONGEST)


if __name__ == "__main__":
    unittest.main()
