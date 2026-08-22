#!/usr/bin/env python3
"""
validate_depths.py -- confirm every public/depths/<id>.json is byte-identical
to a FRESH re-parse of its source markdown. Guards the Sprint A non-negotiable:
depth content must be verified against the source, not eyeballed -- if someone
hand-edits a depths/*.json file (or the source markdown changes underneath it)
without re-running extract_depths.py, this fails loudly instead of silently
shipping stale content.

Usage:
    python tools/validate_depths.py public/concepts.json --volumes-dir ../volumes --depths-dir public/depths
"""
import argparse
import json
import sys
from pathlib import Path

WEB = Path(__file__).resolve().parent.parent
ROOT = WEB.parent
sys.path.insert(0, str(ROOT / "pipeline"))
from parse_nodes import parse_file  # noqa: E402

GREEN, RED, DIM, RESET = "\033[32m", "\033[31m", "\033[2m", "\033[0m"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("concepts")
    ap.add_argument("--volumes-dir", default="volumes")
    ap.add_argument("--depths-dir", default="public/depths")
    args = ap.parse_args()

    data = json.loads(Path(args.concepts).read_text(encoding="utf-8"))
    concepts_by_id = {c["id"]: c for c in data["concepts"]}
    depths_dir = Path(args.depths_dir)
    volumes_root = Path(args.volumes_dir).resolve()

    checked, errors = 0, []
    files = sorted(depths_dir.glob("*.json")) if depths_dir.is_dir() else []
    for depth_file in files:
        cid = depth_file.stem
        concept = concepts_by_id.get(cid)
        if not concept:
            errors.append(f"{cid}: depths/{cid}.json exists but no matching concept in concepts.json")
            continue

        committed = json.loads(depth_file.read_text(encoding="utf-8"))
        src = concept["source"]
        md_path = volumes_root / Path(src["file"]).name
        if not md_path.is_file():
            errors.append(f"{cid}: source file not found at {md_path}")
            continue

        nodes = parse_file(md_path)
        fresh = next((n for n in nodes if n["raw_header"] == src["anchor"]), None)
        if fresh is None:
            errors.append(f"{cid}: could not re-locate {src['anchor']!r} in {src['file']}")
            continue

        for level in ("L1", "L2", "L3", "L4", "L5"):
            if committed["levels"].get(level) != fresh["levels"].get(level):
                errors.append(
                    f"{cid}.{level}: depths/{cid}.json has drifted from the source markdown "
                    f"-- re-run: python tools/extract_depths.py {cid}"
                )
        checked += 1

    print(f"{DIM}depths files checked:{RESET} {checked}   {DIM}errors:{RESET} {len(errors)}")
    for e in errors:
        print(f"{RED}FAIL{RESET} {e}")

    if errors:
        print(f"\n{RED}INVALID{RESET} -- {len(errors)} error(s)")
        return 1
    print(f"\n{GREEN}VALID{RESET} -- depth content matches source markdown exactly"
          f"{' (0 depths files yet)' if checked == 0 else ''}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
