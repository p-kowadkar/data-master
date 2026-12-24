"""Check curriculum coverage in the campaign catalogue and encounter cases."""

import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "pipeline"))
from parse_nodes import VOLUMES, parse_file

REGION = re.compile(r"^### (\d+|A) · ")
LESSON = re.compile(r"^(\d+|A)\.\d+$")


def check(catalogue, sources):
    errors = []
    lessons = {}
    for path in sources:
        for node in parse_file(path):
            key = node["id"]
            if key in lessons:
                errors.append(f"Duplicate source lesson {key}")
            lessons[key] = (node["title"].split(" -- ")[0], path.name)

    seen, names, story, regions, paths = set(), set(), set(), set(), set()
    region = volume = None
    for number, line in enumerate(catalogue.splitlines(), 1):
        where = f"CAMPAIGN.md line {number}"
        if match := REGION.match(line):
            region = match[1]
            volume = None
            if region in regions:
                errors.append(f"{where} repeats region {region}")
            regions.add(region)
        elif line.startswith("**Story path**"):
            if region in paths:
                errors.append(f"{where} repeats the story path for {region}")
            paths.add(region)
            for key in line.split(" · ")[-1].split(". ")[0].split(" → "):
                if key in story or key.split(".")[0] != region or key not in lessons:
                    errors.append(f"{where} invalid story stop {key}")
                story.add(key)
        elif match := re.fullmatch(r"\[Source volume\]\(\.\./volumes/([^)]+)\)", line):
            volume = match[1]
        elif line.startswith("| ") and not line.startswith(("| Lesson ", "| ---")):
            columns = [s.strip() for s in line.strip("|").split("|")]
            if len(columns) != 4 or not all(columns):
                errors.append(f"{where} needs a lesson, quest, action and check")
                continue
            lesson, name, _, _ = columns
            key, _, title = lesson.partition(" ")
            if not LESSON.fullmatch(key) or key.split(".")[0] != region:
                errors.append(f"{where} invalid lesson for region {region}")
            if key in seen or name.casefold() in names:
                errors.append(f"{where} repeats a lesson or quest name")
            if lessons.get(key) != (title, volume):
                errors.append(f"{where} check title, ID and source volume for {key}")
            seen.add(key)
            names.add(name.casefold())

    if missing := lessons.keys() - seen:
        errors.append("Missing lessons " + ", ".join(sorted(missing)))
    if not lessons or regions != paths or regions != {key.split(".")[0] for key in lessons}:
        errors.append("Every volume needs a region and a story path")
    if errors:
        raise ValueError("\n".join(errors))
    return len(regions), len(seen), len(story)


def check_cases(path, sources):
    expected = {node["id"] for source in sources for node in parse_file(source)}
    found = set()
    for number, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
        if not line or line.startswith("#"):
            continue
        fields = [field.strip() for field in line.split("|")]
        if len(fields) != 6 or not all(fields):
            raise ValueError(f"{path.name}:{number} needs an ID, incident, two moves and both outcomes")
        key = fields[0]
        if key not in expected or key in found:
            raise ValueError(f"{path.name}:{number} repeats or uses an unknown lesson ID {key}")
        if fields[2] == fields[4] or fields[3] == fields[5]:
            raise ValueError(f"{path.name}:{number} needs distinct moves and outcomes")
        found.add(key)
    if missing := expected - found:
        raise ValueError("Missing encounter cases for " + ", ".join(sorted(missing)))


if __name__ == "__main__":
    catalogue = (ROOT / "plan" / "CAMPAIGN.md").read_text(encoding="utf-8")
    sources = sorted(VOLUMES.glob("Part*.md")) + sorted(VOLUMES.glob("AppendixA_*.md"))
    try:
        regions, total, story = check(catalogue, sources)
        check_cases(ROOT / "web" / "src" / "campaign" / "cases.txt", sources)
    except ValueError as exc:
        sys.exit(str(exc))
    print(f"Campaign catalogue and encounter cases verified for {regions} regions and {total} full lessons "
          f"({story} story, {total - story} optional).")
