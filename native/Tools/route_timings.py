"""Report unmodified packaged frame samples. Use -AtlasProfile -AtlasCleanRoute -AtlasLaps=4."""
import argparse
import csv
import math
from pathlib import Path
from statistics import mean, median


def percentile(values, fraction):
    return sorted(values)[math.ceil(fraction * len(values)) - 1]


def describe(label, rows):
    wall = [float(row["wall_ms"]) for row in rows]
    def typical(key):
        samples = [float(row[key]) for row in rows if float(row[key]) > 0]
        if not samples:
            return "n/a"
        result = f"{median(samples):.2f}"
        if len(samples) != len(rows):
            result += f" ({len(samples)}/{len(rows)})"
        return result

    hitches = [row for row in rows if float(row["wall_ms"]) > 100]
    print(f"| {label} | {len(rows)} | {sum(wall)/1000:.2f} | {1000/mean(wall):.1f} | "
          f"{typical('game_ms')} | {typical('gpu_ms')} | {percentile(wall, .95):.2f} | "
          f"{max(wall):.2f} | {len(hitches)} |")


def report(path):
    with path.open(encoding="utf-8-sig", newline="") as stream:
        rows = list(csv.DictReader(stream))
    if not rows or any(float(r["wall_ms"]) <= 0 for r in rows):
        raise ValueError("Missing or invalid wall time")
    if any(int(b["frame"]) != int(a["frame"])+1 for a, b in zip(rows, rows[1:])):
        raise ValueError("Nonconsecutive engine frames")
    if set(r["lap"] for r in rows) != set("01234"):
        raise ValueError("Need startup and exactly four laps")
    print("| Lap | Frames | Seconds | FPS | Game p50 ms | GPU p50 ms | Frame p95 ms | Max ms | >100 ms |")
    print("| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |")
    for lap, label in enumerate(("Start", "Warm-up", "Roof 1", "Roof 2", "Roof 3")):
        describe(label, [row for row in rows if int(row["lap"]) == lap])
    describe("Three warm laps", [row for row in rows if int(row["lap"]) > 1])
    for row in rows:
        if float(row["wall_ms"]) > 100:
            print(f"\nHitch on lap {row['lap']}, frame {row['frame']} at {row['step']} "
                  f"took {row['wall_ms']} ms (game {row['game_ms']} ms, GPU {row['gpu_ms']} ms).")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("csv", type=Path)
    report(parser.parse_args().csv)
