"""Reject incomplete or misleading Archive runs even if the game exited with status zero."""
import argparse
import csv
from pathlib import Path
import re
import subprocess
from route_timings import describe


def require(condition, message):
    if not condition:
        raise ValueError(message)


# here, pending destination, independent clears, next ring example, practice reason
EXPECTED = {
    1: (0, -1, 4, 2, 0),
    2: (4, 2, 0, 2, 2),
    3: (3, -1, 1, 3, 3),
    4: (4, -1, 15, 4, 0),
    5: (0, -1, 15, 4, 0),
    6: (0, -1, 0, 2, 2),
    7: (0, -1, 0, 0, 0),
}
CHECKS = {
    1: ["direct pass without tour", "repeat idempotent"],
    2: ["syntax local", "stale and cancelled", "preview stays local", "quit during rotation"],
    3: ["resume count once", "practice separate from trial", "west bridge unfolded", "equality fade", "count retained"],
    4: ["resume after arrival", "both bridges open", "fall preserves lesson", "fresh trial opens seal",
        "linear ward incomplete", "prediction distinct from action"],
    5: ["reload victory"],
    6: ["lost journal write stays local", "uncommitted travel refused", "fallback keeps evidence"],
    7: ["three clappers no mastery", "free count miss", "ghost grants nothing", "first cool plate",
        "threshold plate no diagnosis", "free threshold miss"],
}


def check(path, mode):
    log = path.read_text(encoding="utf-8", errors="replace")
    for problem in ("ATLAS_FAIL", "Fatal error:", "Ensure condition failed:", "Assertion failed:",
                    "missing usage flag", "Default Material will be used", "Failed to find object 'Material", ": Error:"):
        require(problem not in log, f"{path.name} contains {problem}")
    for marker in ("L_Emberfall", "M4_HALL pieces=", "-RenderOffscreen", "-nosound"):
        require(marker in log, f"Missing {marker} in {path.name}")
    for step in CHECKS[mode] + ["street and journal retained"]:
        require(log.count("M4_CHECK " + step) == 1, f"Missing or repeated {step}")
    records = re.findall(r"M4_ARCHIVE_OK mode=(\d+) here=(\d+) pending=(-?\d+) clears=(\d+) retry=(\d+) "
                         r"remedy=(\d+) flags=(\d+) echo=(\d+) count=(\d+)", log)
    require(len(records) == log.count("ATLAS_ROUTE_OK laps=0 frames=0") == 1, f"Incomplete {path}")
    result = tuple(map(int, records[0]))
    require(result[:6] == (mode,) + EXPECTED[mode], f"Wrong checkpoint {result}")
    require(result[6] & (1 | 64 | 128 | 2048) == 2241, "Street or wisp missing")
    if mode == 2:
        require("M4_DEPART from=4 pending=2 rotate=1" in log and "requested=2" not in log, "Turn already finished")
    if mode == 3:
        require(log.count("M4_ARRIVE requested=2 here=2 pending=-1") == 1, "Loop recovery count")
        require("M4_DEPART from=4 pending=3 rotate=0" in log, "Missing reduced motion")
    if mode == 6:
        require("M4_ARRIVE requested=2 here=1 pending=-1" in log, "Did not fall back to landing")
    print(path.name, *result)
    return result[6:]


def scene(path):
    # A clear sky plus a valid HUD is not evidence of a loaded workshop.
    pixels = subprocess.check_output(["ffmpeg", "-v", "error", "-i", str(path), "-vf", "scale=120:68",
                                      "-pix_fmt", "rgb24", "-frames:v", "1", "-f", "rawvideo", "-"])
    # Allow dark shelves and walls. Require both a luminous detail and colour near the deck.
    lights = sum(max(pixels[i:i+3]) > 165 for i in range(0, 120*46*3, 3))
    deck = sum(max(pixels[i:i+3]) - min(pixels[i:i+3]) > 55 for i in range(120*27*3, 120*46*3, 3))
    require(len(pixels) == 120*68*3 and lights > 30 and deck > 80, f"Empty room capture {path.name}")


def profile(path):
    with path.open(encoding="utf-8-sig", newline="") as stream:
        rows = list(csv.DictReader(stream))
    require(rows and all(float(row["wall_ms"]) > 0 for row in rows), "Invalid timings")
    require(all(int(b["frame"]) == int(a["frame"])+1 for a, b in zip(rows, rows[1:])), "Frame gap")
    print("| View | Frames | Seconds | FPS | Game p50 ms | GPU p50 ms | Frame p95 ms | Max ms | >100 ms |")
    print("| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |")
    combined = []
    for n in range(1, 4):
        window = [r for r in rows if r["step"] == f"landing {n}"]
        require(sum(float(r["wall_ms"]) for r in window) >= 1900, "Missing landing interval")
        describe(f"Landing {n}", window)
        combined.extend(window)
    describe("Combined", combined)
    for row in rows:
        if float(row["wall_ms"]) > 100:
            print(f"Hitch at {row['step']} frame {row['frame']} took {row['wall_ms']} ms")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path)
    root = parser.parse_args().directory
    journal = [check(root / f"{n}.log", n) for n in EXPECTED]
    require(len(set(journal[1:5])) == 1, "Street, Echo or bell count changed through retry")
    if any(root.glob("M4-*.png")):
        for room in ("landing", "loops", "prism", "ring", "vault"):
            scene(root / f"M4-{room}.png")
    if (root / "profile.log").exists() or (root / "archive.csv").exists():
        check(root / "profile.log", 1)
        profile(root / "archive.csv")
    print("M4_VERIFIED   direct, rotation, resume, equality, exit, fall, ward, fallback and free practice")
