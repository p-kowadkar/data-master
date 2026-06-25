"""
AI Atlas — content parser (Sprint 1a, lean seed).

Walks volumes/Part*.md + AppendixA_*.md (skips legacy Volume_*.md), parses every
node into a structured record, and emits pipeline/out/atlas.json.

This is the lean version that drives the throwaway preview. It already handles the
real format variants (## X.Y / ## Chapter N / ## A.X headers, bare vs suffixed
### L1..L5 markers, optional metadata block). The full Sprint-1 pipeline layers
structured papers/misconceptions, L5 stdout capture, geometry and journeys on top.
"""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
VOLUMES = ROOT / "volumes"
OUT = ROOT / "pipeline" / "out"

# Part id -> (fantasy territory name, slug). Mirrors the reference-art world map.
TERRITORY = {
    "0":  ("Prerequisites & Tooling", "tooling-coast"),
    "1":  ("Mathematics Plains", "math-plains"),
    "2":  ("Machine Learning Highlands", "ml-highlands"),
    "3":  ("Deep Learning Peaks", "deep-learning-peaks"),
    "4":  ("Foundation Model Empire", "foundation-model-empire"),
    "5":  ("Language Modeling Reach", "language-reach"),
    "6":  ("Alignment Frontier", "alignment-frontier"),
    "7":  ("Inference & Serving Coast", "inference-coast"),
    "8":  ("Efficiency Expanse", "efficiency-expanse"),
    "9":  ("Knowledge Retrieval Basin", "knowledge-basin"),
    "10": ("Multimodal Expanse", "multimodal-expanse"),
    "11": ("Evaluation Province", "evaluation-province"),
    "12": ("Frontier Isles", "frontier-isles"),
    "A":  ("Agent Frontier", "agent-frontier"),
}

NODE_HEADER = re.compile(
    r"^## (?:"
    r"(?P<dotted>\d+\.\d+)"
    r"|(?P<appendix>A\.\d+)"
    r"|Chapter\s+(?P<chapter>\d+)"
    r")(?:\s*[:\-–—]+\s*|\s+)(?P<title>.+?)\s*$",
    re.M,
)
LEVEL = re.compile(r"^### L([1-5])(?:\s*[-–—]{1,2}\s*.+)?$", re.M)
WIKILINK = re.compile(r"\[\[([^\]]+)\]\]")
PYBLOCK = re.compile(r"```python\n(.*?)```", re.S)
TAGS = re.compile(r"\[([^\]]+)\]")


def part_of(filename: str) -> str:
    m = re.match(r"Part(\d+)_", filename)
    if m:
        return m.group(1)
    if filename.startswith("AppendixA"):
        return "A"
    return "?"


def split_links(line: str):
    out = []
    for raw in WIKILINK.findall(line):
        tok = raw.strip().split(None, 1)
        nid = tok[0]
        text = tok[1] if len(tok) > 1 else ""
        out.append({"id": nid, "text": text})
    return out


def first_sentence(md: str) -> str:
    text = re.sub(r"\s+", " ", md.strip())
    text = re.sub(r"[*_`#>\[\]]", "", text)
    m = re.search(r"(.+?[.!?])(\s|$)", text)
    return (m.group(1) if m else text[:160]).strip()


def parse_node(part, syn_id, raw_header, title, body):
    # metadata block = lines before the first ### heading
    head = body[: body.find("\n###")] if "\n###" in body else body
    tags, prereqs, builds = [], [], []
    for line in head.splitlines():
        if line.startswith("**Tags:**"):
            tags = [t.strip() for t in TAGS.findall(line)]
        elif line.startswith("**Prerequisites:**"):
            prereqs = split_links(line)
        elif line.startswith("**Builds toward:**"):
            builds = split_links(line)

    # levels
    marks = [(m.start(), int(m.group(1))) for m in LEVEL.finditer(body)]
    levels = {f"L{i}": None for i in range(1, 6)}
    for idx, (pos, lvl) in enumerate(marks):
        seg_start = body.find("\n", pos) + 1
        seg_end = marks[idx + 1][0] if idx + 1 < len(marks) else len(body)
        # stop a level at the first trailing-section heading after it
        nxt = re.search(r"^### (?!L[1-5]\b)", body[seg_start:seg_end], re.M)
        if nxt:
            seg_end = seg_start + nxt.start()
        levels[f"L{lvl}"] = body[seg_start:seg_end].strip()

    code = None
    if levels.get("L5"):
        cm = PYBLOCK.search(levels["L5"])
        if cm:
            code = cm.group(1).rstrip()

    tname, tslug = TERRITORY.get(part, (f"Part {part}", f"part-{part}"))
    tagline = first_sentence(levels.get("L1") or title)
    return {
        "id": syn_id,
        "title": title.strip(),
        "raw_header": raw_header,
        "territory_id": tslug,
        "territory": tname,
        "part": part,
        "tags": tags,
        "tagline": tagline,
        "prerequisites": prereqs,
        "builds_toward": builds,
        "available_depths": [k for k, v in levels.items() if v],
        "levels": levels,
        "code": code,
    }


def parse_file(path: Path):
    text = path.read_text(encoding="utf-8")
    matches = list(NODE_HEADER.finditer(text))
    part = part_of(path.name)
    nodes = []
    for i, m in enumerate(matches):
        end = matches[i + 1].start() if i + 1 < len(matches) else len(text)
        body = text[m.end():end]
        title = m.group("title")
        if m.group("dotted"):
            syn_id = m.group("dotted")
        elif m.group("appendix"):
            syn_id = m.group("appendix")
        else:
            syn_id = f"4.{m.group('chapter')}"  # Part4 chapters -> 4.N
        raw_header = m.group(0)[3:].strip()
        nodes.append(parse_node(part, syn_id, raw_header, title, body))
    return nodes


def main():
    files = sorted(
        [p for p in VOLUMES.glob("Part*.md")]
        + [p for p in VOLUMES.glob("AppendixA_*.md")]
    )
    all_nodes, per_file = [], {}
    for f in files:
        nodes = parse_file(f)
        per_file[f.name] = len(nodes)
        all_nodes.extend(nodes)

    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "atlas.json").write_text(
        json.dumps(all_nodes, ensure_ascii=False, indent=2), encoding="utf-8"
    )

    print(f"parsed {len(all_nodes)} nodes from {len(files)} files\n")
    for name, n in per_file.items():
        print(f"  {n:3d}  {name}")
    missing = [n["id"] for n in all_nodes if len(n["available_depths"]) < 5]
    nocode = [n["id"] for n in all_nodes if not n["code"]]
    print(f"\n  nodes missing a level: {len(missing)} {missing[:10]}")
    print(f"  nodes with no L5 code: {len(nocode)} {nocode[:10]}")
    print(f"\n  -> {OUT / 'atlas.json'}")


if __name__ == "__main__":
    main()
