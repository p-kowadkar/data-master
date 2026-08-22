#!/usr/bin/env python3
"""
extract_depths.py -- generate public/depths/<id>.json from the real source markdown.

Reuses pipeline/parse_nodes.py's chapter/node parser (already handles Part4's
"## Chapter N:" format and the dotted "## X.Y" format alike, plus bare vs.
suffixed "### L1..L5" markers) so depth content is derived by the same logic
already proven across the full 115-node corpus -- not a second parser.

Usage:
    python tools/extract_depths.py attention
    python tools/extract_depths.py --all      # every concept in concepts.json
"""
import argparse
import json
import sys
from pathlib import Path

WEB = Path(__file__).resolve().parent.parent
ROOT = WEB.parent
sys.path.insert(0, str(ROOT / "pipeline"))
from parse_nodes import parse_file  # noqa: E402

CONCEPTS = WEB / "public" / "concepts.json"
DEPTHS_DIR = WEB / "public" / "depths"


def find_node(concept):
    """Re-parse the concept's source file fresh and return its raw node record."""
    src = concept["source"]
    path = ROOT / src["file"]
    nodes = parse_file(path)
    exact = [n for n in nodes if n["raw_header"] == src["anchor"]]
    if exact:
        return exact[0]
    loose = [n for n in nodes if src["anchor"] in n["raw_header"] or n["raw_header"] in src["anchor"]]
    return loose[0] if loose else None


def extract(concept_id, concepts_by_id):
    concept = concepts_by_id.get(concept_id)
    if not concept:
        print(f"FAIL  no concept with id {concept_id!r}")
        return False
    node = find_node(concept)
    if not node:
        print(f"FAIL  {concept_id}: could not locate {concept['source']['anchor']!r} "
              f"in {concept['source']['file']}")
        return False
    missing = [f"L{i}" for i in range(1, 6) if not node["levels"].get(f"L{i}")]
    if missing:
        print(f"FAIL  {concept_id}: missing depth levels {missing}")
        return False

    DEPTHS_DIR.mkdir(parents=True, exist_ok=True)
    out_path = DEPTHS_DIR / f"{concept_id}.json"
    payload = {"id": concept_id, "source": concept["source"], "levels": node["levels"]}
    out_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")

    sizes = {k: len(v) for k, v in node["levels"].items()}
    print(f"OK    {concept_id} -> {out_path.relative_to(ROOT)}  chars={sizes}")
    return True


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("ids", nargs="*", help="concept ids to extract")
    ap.add_argument("--all", action="store_true", help="extract every concept in concepts.json")
    args = ap.parse_args()

    data = json.loads(CONCEPTS.read_text(encoding="utf-8"))
    concepts_by_id = {c["id"]: c for c in data["concepts"]}

    targets = list(concepts_by_id) if args.all else args.ids
    if not targets:
        ap.error("give one or more concept ids, or --all")

    ok = all([extract(cid, concepts_by_id) for cid in targets])
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()
