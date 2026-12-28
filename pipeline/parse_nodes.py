"""Read the lessons out of the source volumes, for the game's own checks.

The volumes write lesson headings three ways: "## X.Y", "## Chapter N" (Part 4) and "## A.X"
(Appendix A). Depth markers come bare or with a name after them, as in "### L1 -- Intuition".
"""

import re
from pathlib import Path

VOLUMES = Path(__file__).resolve().parent.parent / "volumes"

HEADER = re.compile(
    r"^## (?:(?P<id>(?:\d+|A)\.\d+)|Chapter\s+(?P<chapter>\d+))"
    r"(?:\s*[:\-–—]+\s*|\s+)(?P<title>.+?)\s*$",
    re.M,
)
LEVEL = re.compile(r"^### (L[1-5])(?:\s*[-–—]{1,2}\s*.+)?$", re.M)


def parse_file(path):
    """Every lesson in a volume, in order: its id, its title and the depths that have text."""
    text = path.read_text(encoding="utf-8")
    headers = list(HEADER.finditer(text))
    lessons = []
    for header, after in zip(headers, [*headers[1:], None]):
        body = text[header.end():after.start() if after else len(text)]
        marks = list(LEVEL.finditer(body))
        ends = [mark.start() for mark in marks[1:]] + [len(body)]
        lessons.append({
            "id": header["id"] or "4." + header["chapter"],
            "title": header["title"].strip(),
            "levels": [mark[1] for mark, end in zip(marks, ends) if body[mark.end():end].strip()],
        })
    return lessons
