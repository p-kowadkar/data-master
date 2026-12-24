"""Check every Workshop scroll against the curriculum and its executable fixtures."""

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "pipeline"))
sys.path.insert(0, str(ROOT / "web" / "src" / "workshop"))
from evaluate import check_workshop
from evaluate import call_solution, compile_solution, describe, matches
from parse_nodes import VOLUMES, parse_file
from project import PROJECT_MODULES, run_apprentice


def verify_scrolls(source, expected, all_lessons=False, originals=None):
    verified = {}
    count = 0
    for number, entry in enumerate(source.read_text(encoding="utf-8").splitlines(), start=1):
        if not entry or entry.startswith("#"):
            continue
        key, signature, prompt, body, data = entry.split("|")
        if key in verified or key not in expected:
            raise ValueError(f"Scroll line {number} has a duplicate or unknown lesson ID {key}")
        parameters = signature.split(", ")
        fixtures = json.loads(data)
        if len(fixtures) < 3:
            raise ValueError(f"{key} needs an example and at least two additional cases")
        for args, _ in fixtures:
            if not isinstance(args, list) or len(args) != len(parameters):
                raise ValueError(f"{key} has a fixture whose arguments do not match the signature")
        if len({json.dumps(args, sort_keys=True) for args, _ in fixtures}) != len(fixtures):
            raise ValueError(f"{key} has duplicate input fixtures")
        header = f"def solve({signature}):\n"
        source_code = header + "\n".join("    " + line for line in body.split("\\n"))
        result = check_workshop(source_code, parameters, fixtures)
        if "error" in result or any(not item["ok"] for item in result["checks"]):
            raise ValueError(f"{key} reference solution failed. {result}")
        blank = check_workshop(header + "    return None", parameters, fixtures)
        if all(item["ok"] for item in blank["checks"]):
            raise ValueError(f"{key} accepts an empty spell on every fixture")
        if originals:
            previous = check_workshop(originals[key], parameters, fixtures)
            if "checks" in previous and all(item["ok"] for item in previous["checks"]):
                raise ValueError(f"{key} patrol accepts the unchanged original solution")
        verified[key] = source_code
        count += len(fixtures)
    if all_lessons and (missing := expected - verified.keys()):
        raise ValueError("Missing Workshop lessons " + ", ".join(sorted(missing)))
    return verified, count


def main():
    courses = sorted(VOLUMES.glob("Part*.md")) + sorted(VOLUMES.glob("AppendixA_*.md"))
    expected = {lesson["id"] for volume in courses for lesson in parse_file(volume)}
    folder = ROOT / "web" / "src" / "workshop"
    verified, count = verify_scrolls(folder / "exercises.txt", expected, all_lessons=True)
    patrols, patrol_count = verify_scrolls(folder / "returns.txt", expected, originals=verified)
    patrol_regions = {key.partition(".")[0] for key in patrols}
    if patrol_regions != {key.partition(".")[0] for key in expected}:
        raise ValueError("Every region needs a return patrol")
    modules = {key: verified[key] for key in PROJECT_MODULES}
    infinite = check_workshop("def solve(x):\n    while True:\n        x += 1", ["x"], [[[0], 0]])
    if "too many steps" not in infinite["checks"][0].get("error", ""):
        raise ValueError("A loop exceeded the interpreter budget without being stopped")
    result = run_apprentice(modules, compile_solution, call_solution, matches, describe)
    if "error" in result or any(not check["ok"] for check in result["projectChecks"]):
        raise ValueError(f"The integrated apprentice failed its rescue scenarios. {result}")
    print(f"Verified {len(verified)} Python scrolls and {count} independent fixture expectations.")
    print(f"Verified {len(patrols)} return patrols and {patrol_count} changed cases.")
    print(f"Verified all {len(result['projectChecks'])} apprentice integration scenarios.")


if __name__ == "__main__":
    main()
