"""Check two complete Traptrix journeys, the optional M5 migration and the real-time profile."""
import argparse
from pathlib import Path
import re
import subprocess
from verify_archive import require, scene
from verify_aqueduct import timings


# Station, phase, anchor mask, forecasts, restored, new rewards, first person, rematch, pending.
EXPECTED = {
    1: (8, 5, 3, 2, 1, 1, 0, 0, -1),
    2: (0, 5, 3, 2, 1, 0, 0, 0, -1),
    3: (0, 5, 3, 2, 1, 0, 1, 1, -1),
    4: (8, 2, 3, 0, 0, 0, 1, 0, 8),
    5: (0, 5, 3, 2, 1, 1, 1, 0, -1),
    6: (0, 5, 3, 2, 1, 0, 0, 0, -1),
    7: (7, 0, 0, 0, 0, 0, 0, 0, -1),
}
CASES = {
    1: ["M6_SWEEP final=0 cover=1", "echo breaks formation", "M6_SWARM count=2"],
    2: ["reloaded trophy", "inn lift", "repair old damage", "seal in visor", "toll stamp"],
    3: ["M6_SWARM count=3", "echo breaks formation", "M6_INN courier=1 flags=2089 repaired=1"],
    4: ["M6_RETRY reason=combat beat=0 tests=0", "combat only", "quit during ward return",
        "M6_FORECAST pair=4", "miss=0 passed=0", "M4_DEPART from=8 pending=8"],
    5: ["resume diagnosis", "miss alongside new pair", "miss=5 passed=0", "different reading",
        "write refusal local", "crossing retry only", "pause keeps fault", "inn lift",
        "M6_RETRY reason=footing beat=3 tests=2 anchors=3", "M6_RETRY reason=fall beat=3 tests=2 anchors=3"],
    6: ["home survives restart", "well remains open", "M6_INN courier=0"],
    7: ["vault entry", "migrated gate return"],
}


def check(path, mode, profile=False):
    log = path.read_text(encoding="utf-8", errors="replace")
    for issue in ("ATLAS_FAIL", "Fatal error:", "Ensure condition failed:", "Assertion failed:",
                  "missing usage flag", "Default Material will be used", "Failed to find object 'Material", ": Error:"):
        require(issue not in log, f"{path.name} contains {issue}")
    for marker in ("L_Emberfall", "-RenderOffscreen", "-nosound", "M6_CHECK journal consistent", *CASES[mode]):
        require(marker in log, f"Missing {marker} in {path.name}")
    results = re.findall(r"M6_VAULT_OK mode=(\d+) here=(\d+) phase=(\d+) anchors=(\d+) tests=(\d+) "
                         r"won=(\d+) rewards=(\d+) first=(\d+) mirror=(\d+) pending=(-?\d+)", log)
    require(len(results) == log.count("ATLAS_ROUTE_OK laps=0 frames=0") == 1, f"Incomplete {path.name}")
    record = tuple(map(int, results[0]))
    require(record == (mode,) + EXPECTED[mode], f"Invalid checkpoint {record}")
    require(log.count("M6_COURIER extra=") == int(mode in (1, 3, 7)), "Courier warning mismatch")
    if mode in (1, 3, 4):
        require(log.count("M6_RATCHET phase=0") >= 1 and "M6_INTERRUPT" in log, "Missing sweep or interrupt")
        links = re.findall(r"M6_BREAK anchors=(\d+) pinned=(\d+)", log)
        require(links == [(x, str(int(mode != 4))) for x in ("1", "3")], "Anchor order or tactic")
        require(log.count(f"M6_COUNTER beat=0 firstPerson={int(mode != 1)}") == 2, "Opening counters")
    awards = re.findall(r"M6_RESTORE new=(\d+) saved=(\d+)", log)
    if mode in (1, 3, 5):
        require(awards == [(str(int(mode != 3)), "1")], "Lost or repeated trophy")
        rows = re.findall(r"M6_FOOT row=(\d+) lane=(-?\d+)", log)
        require(rows == [("1", "0"), ("2", "0"), ("3", "-1" if mode == 3 else "1")], "Wrong path")
        require(re.findall(r"M6_FORECAST pair=(\d+).*miss=-1 passed=[12]", log)
                == {1: ["4", "5"], 3: ["7", "4"], 5: ["6", "7"]}[mode], "Forecast sequence")
        events = ["one forecast still sealed", "M6_CHECK attuned", "M6_FOOT row=1", "M6_FOOT row=3",
                  "M6_RATCHET phase=4", "M6_SWEEP final=1 cover=0 dodge=1",
                  f"M6_COUNTER beat=4 firstPerson={int(mode != 1)}", "M6_RESTORE", "repeat hit no loot"]
        # The ratchet starts as the pawn reaches the far edge, before the route finishes positioning.
        require("M6_CHECK physical crossing" in log, "Missing landing")
        start = 0
        for event in events:
            found = log.find(event, start)
            require(found >= 0, f"Missing or out of order in {path.name} -- {event}")
            start = found + len(event)
    else:
        require(not awards, "Unexpected restoration")
    if profile:
        require("-AtlasProfile" in log and "-UseFixedTimeStep" not in log and "-AtlasScreens" not in log,
                "Expected uncapped profile without readbacks")
        for axis, size in (("x", "1920"), ("y", "1080")):
            values = re.findall(rf'systemresolution.res{axis}="(\d+)"', log)
            require(values and values[-1] == size, "Check profile resolution")
        for group in ("ViewDistance", "Shadow", "Texture", "Effects"):
            require(f"[{group}Quality@1]" in log, f"Expected Medium {group}")
        require(log.count("M5_ARC links=2") == 3, "Three flooded swarm resets required")
    print(path.name, *record)


def capture(path):
    scene(path)
    # The HUD can appear before the first Metal scene. Check detail away from its edges.
    gray = subprocess.check_output(["ffmpeg", "-v", "error", "-i", str(path), "-vf", "scale=120:68",
                                    "-pix_fmt", "gray", "-frames:v", "1", "-f", "rawvideo", "-"])
    require(len(gray) == 120*68, f"Truncated capture {path.name}")
    edges = sum(abs(gray[i] - gray[i-1]) > 24 for i in range(120*14, 120*46) if i % 120)
    require(edges > 100, f"Missing scene detail in {path.name}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path)
    root = parser.parse_args().directory
    for n in range(1, 7):
        check(root / f"{n}.log", n)
    if (root / "7.log").exists():
        check(root / "7.log", 7)
    check(root / "profile.log", 1, True)
    if any(root.glob("M6-*.png")):
        for shot in ("general", "chains", "fault", "forecast", "sweep", "bell", "inn", "helmet"):
            capture(root / f"M6-{shot}.png")
    timings(root / "vault.csv", "chain swarm")
    print("M6_VERIFIED both cameras, forecast, crossing, rematch, one-time restoration and inn")
