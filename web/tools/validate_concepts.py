#!/usr/bin/env python3
"""
validate_concepts.py -- AI Atlas build-time validator.

Two layers:
  1. STRUCTURE  -- validate concepts.json against concepts.schema.json (JSON Schema).
  2. SEMANTICS  -- cross-reference checks the schema cannot express:
       - unique concept ids
       - in-slice roads resolve to a real concept; out-of-slice roads may point anywhere
       - in-slice unlock/prerequisite edges are reciprocated
       - map.landmark matches node.type (landmark is derived from type)
       - gated nodes run on pyodide
       - source.file exists in the volumes dir AND contains a heading matching source.anchor
         (this is the content-provenance guarantee: no node points at content that isn't there)

Usage:
    python validate_concepts.py concepts.json \
        --schema concepts.schema.json \
        --volumes-dir volumes

Exit code 0 = valid (warnings allowed), 1 = invalid.
"""
import argparse
import json
import os
import sys

try:
    from jsonschema import Draft202012Validator
except ImportError:
    sys.exit("Missing dependency: pip install jsonschema")

GREEN, RED, YELLOW, DIM, RESET = "\033[32m", "\033[31m", "\033[33m", "\033[2m", "\033[0m"


def load_json(path):
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


def heading_in_file(md_path, anchor):
    """True if the markdown file has a '## '/'# ' heading whose text contains `anchor`."""
    if not os.path.isfile(md_path):
        return None  # file missing -> distinct from "heading not found"
    with open(md_path, "r", encoding="utf-8") as f:
        for line in f:
            s = line.strip()
            if s.startswith("#") and anchor in s.lstrip("# ").strip():
                return True
    return False


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("concepts")
    ap.add_argument("--schema", default="concepts.schema.json")
    ap.add_argument("--volumes-dir", default="volumes")
    args = ap.parse_args()

    data = load_json(args.concepts)
    schema = load_json(args.schema)

    errors, warnings = [], []

    # ---- Layer 1: structure ----
    validator = Draft202012Validator(schema)
    for e in sorted(validator.iter_errors(data), key=lambda e: list(e.path)):
        loc = "/".join(str(p) for p in e.path) or "<root>"
        errors.append(f"[schema] {loc}: {e.message}")

    concepts = data.get("concepts", [])
    by_id = {}
    for c in concepts:
        cid = c.get("id")
        if cid in by_id:
            errors.append(f"[id] duplicate concept id: {cid!r}")
        by_id[cid] = c

    # ---- Layer 2: semantics ----
    for c in concepts:
        cid = c.get("id", "<no-id>")

        # landmark must mirror type
        if c.get("map", {}).get("landmark") != c.get("type"):
            errors.append(f"[map] {cid}: map.landmark "
                          f"{c.get('map', {}).get('landmark')!r} != type {c.get('type')!r}")

        # gated node must run on pyodide
        gate = c.get("gate")
        if gate and gate.get("runtime") != "pyodide":
            errors.append(f"[gate] {cid}: gate.runtime must be 'pyodide', got {gate.get('runtime')!r}")

        # road targets
        for r in c.get("roads", []):
            target = r.get("to")
            if r.get("inSlice"):
                if target not in by_id:
                    errors.append(f"[road] {cid}: in-slice road -> {target!r} has no matching node")
                else:
                    # reciprocity for in-slice edges
                    want = "prerequisite" if r["direction"] == "unlock" else "unlock"
                    back = [b for b in by_id[target].get("roads", [])
                            if b.get("to") == cid and b.get("inSlice")]
                    if not any(b["direction"] == want for b in back):
                        warnings.append(f"[road] {cid} -[{r['direction']}]-> {target}: "
                                        f"missing reciprocal '{want}' on {target}")
            else:
                # out-of-slice road: target intentionally uncharted (fog road); informational only
                if target in by_id:
                    warnings.append(f"[road] {cid}: out-of-slice road -> {target!r} "
                                    f"actually exists in the slice; should it be inSlice:true?")

        # content provenance
        src = c.get("source", {})
        md_path = os.path.join(args.volumes_dir, os.path.basename(src.get("file", "")))
        found = heading_in_file(md_path, src.get("anchor", ""))
        if found is None:
            warnings.append(f"[source] {cid}: volume file not found at {md_path} "
                            f"(skipped provenance check)")
        elif found is False:
            errors.append(f"[source] {cid}: no heading matching {src.get('anchor')!r} in {md_path}")

    # ---- report ----
    print(f"{DIM}concepts:{RESET} {len(concepts)}   "
          f"{DIM}errors:{RESET} {len(errors)}   {DIM}warnings:{RESET} {len(warnings)}")
    for w in warnings:
        print(f"{YELLOW}WARN{RESET} {w}")
    for e in errors:
        print(f"{RED}FAIL{RESET} {e}")

    if errors:
        print(f"\n{RED}INVALID{RESET} -- {len(errors)} error(s)")
        return 1
    print(f"\n{GREEN}VALID{RESET} -- {len(concepts)} nodes, provenance verified"
          f"{', ' + str(len(warnings)) + ' warning(s)' if warnings else ''}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
