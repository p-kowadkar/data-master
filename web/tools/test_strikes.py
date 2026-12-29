"""Every small enemy in Emberfall asks one question with exactly one right answer, and Sage's slate never lies.

Real Python decides both.

    python -B tools/test_strikes.py
"""

import io
import json
import re
import sys
import unittest
from contextlib import redirect_stdout
from pathlib import Path

WEB = Path(__file__).resolve().parents[1]
STRIKES = json.loads((WEB / "src" / "rpg" / "strikes.json").read_text(encoding="utf-8"))
LECTURES = json.loads((WEB / "src" / "rpg" / "lectures.json").read_text(encoding="utf-8"))
LESSONS = ["demon", "echo", "swarm", "floor", "ward"]
SAFE = {"print": print, "range": range}


def say(code, values=None):
    """What the wand says, or None when Python stops with an error."""
    out = io.StringIO()
    try:
        with redirect_stdout(out):
            exec(compile(code, "<strike>", "exec"), {"__builtins__": SAFE, **(values or {})})
    except Exception:
        return None
    return out.getvalue().removesuffix("\n")


def works(code, cases):
    return all(say(code, values) == want for values, want in cases)


def edits(line):
    """Small changes a player could argue for: another sign, number or name, quotes on or off, or more or fewer spaces."""
    found = {line.strip(), "    " + line.strip(), line.replace("print", "Print"), line.replace("Print", "print")}
    for sign in (">=", "<=", ">", "<"):
        found |= {re.sub(r"[<>]=?", other, line) for other in (">=", "<=", ">", "<") if sign in line}
    for number in re.findall(r"\d+", line):
        found |= {line.replace(number, str(int(number) + step)) for step in (-2, -1, 1, 2)}
    for name in ("gem", "gen", "rune", "count", "i", "temp", "keys", "out", "door"):
        found |= {re.sub(r"\((\w+)\)", f"({name})", line), re.sub(r'\("\w+"\)', f"({name})", line),
                  re.sub(r"^\w+ =", f"{name} =", line)}
    found |= {re.sub(r"\((\w+)\)", r'("\1")', line), line.rstrip(":"), line.rstrip(":") + ":"}
    for word in ("hot", "fine", "pass", "no", "halt", "ruby", "ember", "ready", "zap", "done"):
        found |= {re.sub(r'"\w+"', f'"{word}"', line)}
    return found - {line}


class StrikeTests(unittest.TestCase):
    def each(self, *kinds):
        return [s for s in STRIKES if s["kind"] in kinds and "code" in s]

    def test_every_lesson_has_two_of_each_kind(self):
        self.assertEqual(len({s["id"] for s in STRIKES}), len(STRIKES))
        for lesson in LESSONS:
            for kind in ("predict", "spot", "fill"):
                self.assertEqual(sum(s["lesson"] == lesson and s["kind"] == kind for s in STRIKES), 2, (lesson, kind))

    def test_predictions_match_python(self):
        for strike in self.each("predict"):
            self.assertEqual(say(strike["code"]), strike["options"][0], strike["id"])

    def test_options_are_different_and_explained(self):
        for strike in self.each("predict", "fill"):
            self.assertEqual(len(set(strike["options"])), 3, strike["id"])
            self.assertEqual(len(strike["why"]), 2, strike["id"])

    def test_only_one_option_fills_the_gap(self):
        for strike in self.each("fill"):
            self.assertEqual(strike["code"].count("___"), 1, strike["id"])
            passing = [o for o in strike["options"] if works(strike["code"].replace("___", o), strike["cases"])]
            self.assertEqual(passing, strike["options"][:1], strike["id"])

    def test_only_one_line_is_broken(self):
        for strike in self.each("spot"):
            lines = strike["code"].split("\n")
            self.assertFalse(works(strike["code"], strike["cases"]), strike["id"])
            # The first case is the one on the screen, so it has to go wrong there.
            self.assertFalse(works(strike["code"], strike["cases"][:1]), strike["id"])
            swap = lambda at, line: "\n".join([*lines[:at], line, *lines[at + 1:]])
            self.assertTrue(works(swap(strike["line"], strike["fix"]), strike["cases"]), strike["id"])
            for at, line in enumerate(lines):
                if at != strike["line"]:
                    for other in edits(line) | {""}:
                        self.assertFalse(works(swap(at, other), strike["cases"]), f"{strike['id']}: line {at + 1} as {other!r} works too")

    def test_only_one_stone_is_called_wrong(self):
        for strike in STRIKES:
            if "stones" in strike:
                wrong = [at for at, (left, right, call) in enumerate(strike["stones"]) if (left != right) != (call == "Trap")]
                self.assertEqual(wrong, [strike["line"]], strike["id"])

    def test_the_slate_shows_what_python_does(self):
        self.assertEqual(list(LECTURES), LESSONS)
        for lesson, beats in LECTURES.items():
            for beat in beats:
                if "code" not in beat:
                    self.assertFalse({"at", "out", "boxes"} & set(beat), beat["say"])
                    continue
                lines, boxes, out = beat["code"].split("\n"), beat.get("boxes", {}), beat.get("out", [])
                self.assertLessEqual(beat.get("at", 1), len(lines))
                # Boxes the spell doesn't fill itself are given to it, like the coins at the inn.
                given = {name: value for name, value in boxes.items() if name != "i" and f"{name} = " not in beat["code"]}
                seen, spoken = [], io.StringIO()

                def watch(frame, event, _):
                    seen.append((dict(frame.f_locals), spoken.getvalue().split("\n")[:-1]))
                    return watch

                if out or "i" in boxes:
                    code = compile(beat["code"], "<slate>", "exec")
                    sys.settrace(watch)
                    try:
                        with redirect_stdout(spoken):
                            exec(code, {"__builtins__": SAFE}, given)
                    finally:
                        sys.settrace(None)
                    # The slate shows one real moment of the run: these boxes, with this much said.
                    self.assertTrue(any(said == out and all(state.get(name) == value for name, value in boxes.items())
                                        for state, said in seen), (lesson, beat["say"]))

    def test_the_words_are_simple(self):
        spoken = [text for s in STRIKES for text in [s["ask"], s["because"], *s.get("why", [])]]
        for text in spoken + [beat["say"] for beats in LECTURES.values() for beat in beats]:
            self.assertEqual(text.count("`") % 2, 0, text)
            self.assertNotIn("\u2014", text)
            for sentence in re.split(r"(?<=[.!?])\s+", text):
                self.assertLessEqual(len(sentence.split()), 20, sentence)


if __name__ == "__main__":
    unittest.main()
