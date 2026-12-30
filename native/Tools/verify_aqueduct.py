"""Audit the packaged Aqueduct routes, Echo targeting and uncapped swarm timings."""
import argparse
import csv
from pathlib import Path
import re
from route_timings import describe
from verify_archive import require, scene


# Station, wheel, completed rows, courier, reached vault, defeats, Archive clears, Echo revision.
EXPECTED = {
    1: (6, 1, 1, 0, 0, 0, 4, 1),
    2: (7, 1, 2, 1, 1, 0, 4, 1),
    3: (0, 1, 2, 1, 1, 0, 4, 1),
    4: (7, 0, 0, 0, 1, 0, 4, 0),
    5: (6, 0, 0, 0, 0, 2, 4, 1),
    6: (6, 1, 0, 0, 0, 0, 4, 0),
    7: (0, 1, 0, 0, 1, 0, 15, 1),
}
CHECKS = {
    1: ["wet triple in first person", "arc recovery", "shield blocks frontal spark", "dry single",
        "rain cost once", "rain to relay", "rain expired", "three cannot open two", "prepared once", "two moving locks"],
    2: ["first row restored", "five moving locks same revision"],
    3: ["saved courier warning", "return to ring", "home with progress"],
    4: ["empty bar no spend", "dry zero mana"],
    5: ["echo stagger", "ordinary defeat keeps spell", "fall to bank"],
    6: ["investigates sound", "unguarded back", "street sluice powers relay"],
    7: ["upgraded home", "hand crank no spell", "upgraded return"],
}


def check(path, mode, profile=False):
    log = path.read_text(encoding="utf-8", errors="replace")
    for issue in ("ATLAS_FAIL", "Fatal error:", "Ensure condition failed:", "Assertion failed:",
                  "missing usage flag", "Default Material will be used", "Failed to find object 'Material", ": Error:"):
        require(issue not in log, f"{path.name} contains {issue}")
    for marker in ("L_Emberfall", "M5_KIT pieces=", "-RenderOffscreen", "-nosound"):
        require(marker in log, f"Missing {marker} in {path.name}")
    labels = list(CHECKS[mode]) + ["durable checkpoint"]
    if mode in (1, 4, 5, 6):
        labels.extend(["sealed before pass", "bank beyond seal"])
    for label in labels:
        require(log.count("M5_CHECK " + label) == 1, f"Missing or repeated {label}")
    results = re.findall(r"M5_WATER_OK mode=(\d+) here=(\d+) wheel=(\d+) rows=(\d+) courier=(\d+) "
                         r"vault=(\d+) retry=(\d+) clears=(\d+) echo=(\d+)", log)
    require(len(results) == log.count("ATLAS_ROUTE_OK laps=0 frames=0") == 1, f"Incomplete {path.name}")
    record = tuple(map(int, results[0]))
    require(record == (mode,) + EXPECTED[mode], f"Invalid checkpoint {record}")
    if mode in (1, 2):
        count = 2 if mode == 1 else 5
        require(log.count(f"M5_RELEASE wave={mode} courier={mode-1} saved=1") == 1, "Unsaved rescue")
        pulses = re.findall(r"M5_PULSE cages=1 id=(\d+) world=([\d.]+) y=(-?[\d.]+)", log)
        require([int(p[0]) for p in pulses] == list(range(count)), "Missed or repeated lock")
        times = [float(p[1]) for p in pulses]
        require(all(.24 <= b-a <= .28 for a, b in zip(times, times[1:])), "Echo cadence")
        # Remove the 168 cm spacing so a row of static locks cannot pass this test.
        shifts = [float(y) - 168*int(i) for i, _, y in pulses]
        require(max(shifts)-min(shifts) > 1, "No lateral movement during Echo")
    if profile:
        require("-AtlasProfile" in log and "-UseFixedTimeStep" not in log and "-AtlasScreens" not in log,
                "Expected a real-time profile without screenshots")
        for axis, size in (("x", "1920"), ("y", "1080")):
            values = re.findall(rf'systemresolution.res{axis}="(\d+)"', log)
            require(values and values[-1] == size, f"Check profile resolution on {axis}")
        for group in ("ViewDistance", "Shadow", "Texture", "Effects"):
            require(f"[{group}Quality@1]" in log, f"Expected Medium {group}")
        require(log.count("M5_ARC links=3") == 3, "Incomplete swarm exercise")
    print(path.name, *record)


def timings(path, step="swarm"):
    with path.open(encoding="utf-8-sig", newline="") as stream:
        rows = list(csv.DictReader(stream))
    require(rows and all(float(r["wall_ms"]) > 0 for r in rows), "Invalid timings")
    require(all(int(b["frame"]) == int(a["frame"])+1 for a, b in zip(rows, rows[1:])), "Frame gap")
    print("| View | Frames | Seconds | FPS | Game p50 ms | GPU p50 ms | Frame p95 ms | Max ms | >100 ms |")
    print("| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |")
    combined = []
    for n in range(1, 4):
        window = [r for r in rows if r["step"] == f"{step} {n}"]
        require(sum(float(r["wall_ms"]) for r in window) >= 1900, "Missing swarm interval")
        describe(f"Swarm {n}", window)
        combined.extend(window)
    describe("Combined", combined)
    for row in rows:
        if float(row["wall_ms"]) > 100:
            print(f"Hitch at {row['step']} frame {row['frame']} took {row['wall_ms']} ms")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path)
    parser.add_argument("--upgrade", type=Path, help="Separate mode 7 log from a copy of a completed M4 profile")
    args = parser.parse_args()
    for n in range(1, 7):
        check(args.directory / f"{n}.log", n)
    if args.upgrade:
        check(args.upgrade, 7)
    check(args.directory / "profile.log", 6, profile=True)
    if any(args.directory.glob("M5-*.png")):
        for shot in ("bank", "arc", "rain", "two", "high", "five", "courier", "vault", "danger"):
            scene(args.directory / f"M5-{shot}.png")
    timings(args.directory / "aqueduct.csv")
