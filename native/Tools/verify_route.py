"""Treat gameplay assertions as the success condition, even if Unreal exits with zero."""
import argparse
from pathlib import Path
import re


def verify(data, laps, clean=False, profile=False, frames=0):
    expected = [str(n) for n in range(1, laps+1)]
    failures = [line for line in data.splitlines() if "ATLAS_FAIL" in line or "Fatal error:" in line]
    if failures:
        raise ValueError("\n".join(failures))
    if "L_Emberfall" not in data:
        raise ValueError("Wrong map or missing map log")
    if not (clean or profile) and "ATLAS_EDGE_OK" not in data:
        raise ValueError("Missing traversal checks")
    if data.count("ATLAS_LADDER_DROP parts=15") != 1 or "ATLAS_SPARK_OK" not in data:
        raise ValueError("Expected one ladder drop and successful Spark checks")
    if re.findall(r"ATLAS_LAP_OK (\d+)", data) != expected:
        raise ValueError("Incomplete or out-of-order laps")
    climbs = [] if profile else expected[1::3]
    if re.findall(r"ATLAS_SHORTCUT_OK lap=(\d+)", data) != climbs:
        raise ValueError("Unexpected shortcut count")
    if re.findall(r"ATLAS_ROUTE_OK laps=(\d+) frames=(\d+)", data) != [(str(laps), str(frames))]:
        raise ValueError("Missing or incorrect route result")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("log", type=Path)
    parser.add_argument("--laps", type=int, default=10)
    parser.add_argument("--frames", type=int, default=0)
    parser.add_argument("--clean", action="store_true")
    parser.add_argument("--profile", action="store_true")
    args = parser.parse_args()
    verify(args.log.read_text(encoding="utf-8", errors="replace"), args.laps, args.clean, args.profile, args.frames)
    print("Verified", args.laps, "laps and", args.frames, "recorded frames")
