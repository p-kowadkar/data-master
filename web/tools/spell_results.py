"""Run spells through the game's own checker. Also the shared loader for the quest tests.

As a script it reads [{"parameters": [...], "spell": "...", "cases": [...]}] on stdin
and writes one check_workshop result per request.
"""

import json
import sys
from pathlib import Path

sys.dont_write_bytecode = True
WEB = Path(__file__).resolve().parents[1]
QUESTS = WEB / "src" / "campaign" / "quests"
sys.path.insert(0, str(WEB / "src" / "workshop"))
from evaluate import check_workshop


def load_scrolls():
    """Every scroll, with the Workshop's signature and cases filled in where it has none of its own."""
    lessons = {}
    for line in (WEB / "src" / "workshop" / "exercises.txt").read_text(encoding="utf-8").splitlines():
        if line and not line.startswith("#"):
            key, signature, _, _, fixtures = line.split("|")
            lessons[key] = (signature.split(", "), json.loads(fixtures))
    scrolls = {}
    for path in sorted(QUESTS.glob("*/scrolls.json")):
        for key, scroll in json.loads(path.read_text(encoding="utf-8")).items():
            parameters, known = lessons.get(key, (None, None))
            scrolls[key] = {**scroll, "parameters": scroll.get("parameters", parameters),
                            "known": scroll.get("known", known), "folder": path.parent.name}
    return scrolls


if __name__ == "__main__":
    requests = json.load(sys.stdin)
    json.dump([check_workshop(r["spell"], r["parameters"], r["cases"]) for r in requests], sys.stdout)
