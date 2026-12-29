"""Require observed street transitions as well as a clean engine exit."""
import argparse
import csv
from pathlib import Path
import re
import subprocess

from route_timings import describe


def require(condition, message):
    if not condition:
        raise ValueError(message)


def check(path, mode, returning):
    log = path.read_text(encoding="utf-8", errors="replace")
    for problem in ("ATLAS_FAIL", "Fatal error:", "Ensure condition failed:", "Assertion failed:",
                    "missing usage flag", "Default Material will be used", ": Error:",
                    "Street progress remains", "Failed to find object 'Material"):
        require(problem not in log, f"{path.name} contains {problem}")
    require("L_Emberfall" in log and "M3_MARKET parts=" in log, "Missing Emberfall market")
    events = re.findall(r"M3_VANISH entrance=(\w+)", log)
    expect = ["well", "drain", "roof"][mode-1]
    require(events == ([] if returning else [expect]), f"Wrong disappearance count or entrance {events}")
    observed = re.findall(r"M3_CHECK (.+?) flags=\d+", log)
    steps = ["seller remembers", "single loss", "Archive threshold", "end state"]
    if returning:
        steps += ["reloaded"]
    else:
        steps += ["fresh street", "wisp joins", "wisp dismissed", "wisp returns"]
        steps += [["left lesson", "recap lights lamp", "changed rune", "spoken clue"],
                  ["sluice approach", "sluice open"], ["roof approach", "tower decoy"]][mode-1]
    for step in steps:
        require(observed.count(step) == 1, f"{path.name} missing or repeated {step}")
    records = re.findall(r"M3_STREET_OK mode=(\d+) return=(\d+) events=(\d+) flags=(\d+) sequence=(\d+)", log)
    require(len(records) == 1 and log.count("ATLAS_ROUTE_OK laps=0 frames=0") == 1, "Missing scene completion")
    actual, reload, count, flags, sequence = map(int, records[0])
    require((actual, reload, count) == (mode, int(returning), len(events)), "Wrong profile")
    required = 1 | 64 | 128 | 2048 | (8, 4, 2)[mode-1] | (32 if mode == 2 else 16)
    require(flags & ~(256 | 512) == required and sequence > 0, "Unexpected final state")
    print(f"{path.name}   {expect}   events={count} flags={flags} save={sequence}")
    return flags, sequence


def check_capture(path):
    # Sample the counter below the horizon but above dialogue. A HUD over an empty scene can still be a valid PNG.
    gray = subprocess.check_output(["ffmpeg", "-v", "error", "-i", str(path), "-vf",
                                    "crop=iw*0.6:ih*0.22:iw*0.2:ih*0.48,scale=80:30",
                                    "-pix_fmt", "gray", "-frames:v", "1", "-f", "rawvideo", "-"])
    require(len(gray) == 2400 and sum(v > 35 for v in gray) > 400, f"Empty market view in {path.name}")


def profile(path):
    with path.open(encoding="utf-8-sig", newline="") as stream:
        rows = list(csv.DictReader(stream))
    print("| Counter | Frames | Seconds | FPS | Game p50 ms | GPU p50 ms | Frame p95 ms | Max ms | >100 ms |")
    print("| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |")
    combined = []
    for n in range(1, 4):
        window = [r for r in rows if r["step"] == f"tea {n}"]
        require(window and sum(float(r["wall_ms"]) for r in window) >= 1900, "Missing stall interval")
        require(all(int(b["frame"]) == int(a["frame"])+1 for a,b in zip(window, window[1:])), "Frame gap")
        describe(f"Market {n}", window)
        combined.extend(window)
    describe("Combined", combined)
    for row in rows:
        if float(row["wall_ms"]) > 100:
            print(f"Hitch at {row['step']} frame {row['frame']} took {row['wall_ms']} ms")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path)
    args = parser.parse_args()
    root = args.directory
    for n in range(1, 4):
        initial = check(root / f"{n}-first.log", n, False)
        restored = check(root / f"{n}-return.log", n, True)
        require(restored == initial, f"Scene replayed or progress lost on route {n}")
        folder = root / f"{n}-return"
        if folder.is_dir():
            check_capture(folder / ("M3-soot.png" if n == 2 else "M3-patch.png"))
            check_capture(folder / "M3-counter.png")
    if (root / "market.csv").exists():
        check(root / "profile.log", 1, False)
        profile(root / "market.csv")
    print("M3_RETURN_OK")
