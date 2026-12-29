"""Compare bounded native results to trusted prologue fixtures only."""
import math
from pathlib import Path
import runpy
import subprocess
import sys

web = runpy.run_path(str(Path(__file__).resolve().parents[2] / "web/src/rpg/spells.py"))
models = [web["train"](n) for n in range(5)]
outputs = subprocess.check_output([sys.argv[1]], text=True).splitlines()
seen = set()
for line in outputs:
    tag, *values = line.split()
    if tag == "ward":
        width, index = map(int, values[:2])
        key = "examples" if index < 4 else "trials"
        expected = models[width][key][index % 4]
        assert tuple(map(float, values[2:5])) == (web["LESSONS"] + web["TRIALS"])[index]
        assert math.isclose(float(values[-1]), expected["score"], abs_tol=1e-11), (line, expected)
        seen.add((tag, width, index))
    elif tag == "swarm":
        assert values[0] == values[1]
        seen.add((tag, int(values[0])))
    elif tag == "floor":
        h = int(values[0])
        assert values[1] == ("jump" if h >= 5 else "walk")
        seen.add((tag, h))
    elif tag == "duel":
        n, k = map(int, values[:2])
        assert values[2:] == ["jump" if i >= k else "walk" for i in range(n)]
        seen.add((tag, n, k))
assert len(seen) == len(outputs) == 56
for quest, code in [("demon", 'print("demon destructo")'), ("echo", "print(rune)"),
                    ("swarm", "for i in range(count):\n    print('spark')"),
                    ("floor", "print('jump' if heat >= 5 else 'walk')"),
                    ("duel", "for i in range(count):\n    print('jump' if i >= limit else 'walk')")]:
    readings = web["check_spell"](code, quest)["readings"]
    for reading in readings:
        assert reading["spoken"] == reading["target"]
        if quest in {"duel", "floor", "swarm"}:
            assert (quest, *reading["values"].values()) in seen
print("M4_CORE_OK 6 duel, 6 heat, 4 loop, 40 ward scores, browser continuity, count-first diagnosis")
