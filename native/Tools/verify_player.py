"""Check the packaged player journey, persisted settings and warm route windows."""
import argparse
import csv
from pathlib import Path
import re
import struct
import subprocess

from verify_archive import require
from route_timings import describe


def verify(path, mode):
    data = path.read_text(encoding="utf-8", errors="replace")
    for issue in ("ATLAS_FAIL", "Fatal error:", "Ensure condition failed:", "Assertion failed:",
                  "missing usage flag", "Default Material will be used", ": Error:"):
        require(issue not in data, f"{path.name} contains {issue}")
    for marker in ("-RenderOffscreen", "L_Emberfall", "-AtlasPlayer", "-UserDir=", "M7_READY journey=1 art=1 score=1 reprise=1"):
        require(marker in data, f"Missing {marker} in {path.name}")
    require("-nosound" in data or "NonRealtimeAudioRenderer" in data, "Requires silent or offline rendering")
    require(data.count("ATLAS_ROUTE_OK laps=0 frames=0") == 1, f"Incomplete {path.name}")
    results = re.findall(r"M7_PLAYER_OK mode=(\d+) journey=(\d+) restored=(\d+) stamp=(\d+) saves=(\d+)", data)
    require(len(results) == 1, "Missing or duplicated run result")
    n, slot, won, stamp, seq = map(int, results[0])
    require(mode == n and slot == (2 if n == 4 else 1) and won == stamp == int(n in (1, 2, 6)), "Incorrect outcome")
    events = ["M7_CHECK cover paused"]
    if n == 1:
        events += ["M7_CHECK unplayed slot", "M7_CHECK mended", "M7_MUSIC cue=0", "M5_CHECK sealed before pass",
                   "M4_RESULT room=4 commit=1 result=3", "M5_CHECK bank beyond seal",
                   "M5_CHECK three cannot open two", "M5_RELEASE wave=1 courier=0 saved=1",
                   "M5_RELEASE wave=2 courier=1 saved=1", "M7_CHECK earned threshold", "M6_COURIER",
                   "M6_CHECK first opening", "M6_CHECK stored interruption", "M6_CHECK both chains",
                   "M6_FORECAST pair=4", "M6_CHECK one forecast still sealed", "M6_FORECAST pair=5",
                   "M6_FOOT row=1 lane=0", "M6_FOOT row=2 lane=0", "M6_FOOT row=3 lane=1",
                   "M6_SWEEP final=1 cover=0 dodge=1", "M6_RESTORE new=1 saved=1", "M6_CHECK repeat hit no loot",
                   "M6_INN courier=1", "M7_MUSIC cue=2", "M7_CHECK seal inside visor", "M7_CHECK stamp discovered",
                   "M7_CHECK epilogue"]
        require(data.count("M6_RESTORE") == 1 and seq > 0, "Reward or journal")
        if "-nosound" not in data:
            require(re.findall(r"M7_MUSIC cue=(\d) playing=1", data) == ["1", "2"], "Festival and return mix")
    else:
        require("M6_RESTORE" not in data, "Unexpected reward")
    if n in (2, 6):
        if n == 6:
            events.append("M7_CHECK torn save recovered")
        events.extend(["M7_CHECK completed journey restored", "M7_CHECK pressed before lift",
                       "M7_CHECK room clears held inputs", "M7_CHECK exploration stays open"])
        require("M7_CHECK epilogue" not in data and seq > 0, "Unexpected replay")
    if n == 3:
        events.extend("M7_CHECK "+x for x in ["controller journal", "old binding removed", "pad swap",
                                               "remapped view", "remapped pad", "toggle aim", "pause freezes movement"])
    if n == 4:
        events.extend(["M7_CHECK settings persisted", "M7_READY journey=2",
                       "M7_CHECK second journey clean", "M7_CHECK separate checkpoint"])
        require(seq == 1, "Second save")
    if n == 5:
        require("-AtlasProfile" in data and "-UseFixedTimeStep" not in data and "-AtlasScreens" not in data, "Profile flags")
        for axis, pixels in (("x","1920"),("y","1080")):
            values = re.findall(rf'systemresolution.res{axis}="(\d+)"', data)
            require(values and values[-1] == pixels, "Wrong profile resolution")
        for quality in ("ViewDistance", "Shadow", "Texture", "Effects"):
            require(f"[{quality}Quality@1]" in data, "Medium settings required")
        events += ["M7_CHECK chamber loaded", "M7_CHECK lift returned"]*3 + ["M5_ARC links=3"]*3
    pos = 0
    for marker in events:
        at = data.find(marker, pos)
        require(at >= 0, f"{path.name} missing or out of order: {marker}")
        pos = at+len(marker)
    print(path.name, "journey", slot, "restored", won, "stamp", stamp, "sequence", seq)
    return seq


def timings(path):
    with path.open(encoding="utf-8-sig", newline="") as stream:
        rows = list(csv.DictReader(stream))
    require(rows and all(float(r["wall_ms"]) > 0 for r in rows), "Invalid timings")
    require(all(int(b["frame"]) == int(a["frame"])+1 for a,b in zip(rows,rows[1:])), "Frame gap")
    print("| Route | Frames | Seconds | FPS | Game p50 ms | GPU p50 ms | Frame p95 ms | Max ms | >100 ms |")
    print("| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |")
    for group in ("roof","transition","swarm"):
        total = []
        for n in range(1,4):
            step = f"{group} {n}"
            window = [r for r in rows if r["step"] == step]
            require(sum(float(r["wall_ms"]) for r in window) > 1900, "Short or missing "+step)
            describe(step, window)
            total += window
        describe(group+" total", total)
    for r in rows:
        if float(r["wall_ms"]) > 100:
            print(f"Hitch at {r['step']} frame {r['frame']} took {r['wall_ms']} ms")


def capture(path, small):
    size = (1280,720) if small else (1920,1080)
    with path.open("rb") as stream:
        header = stream.read(24)
    require(header[:8] == b"\x89PNG\r\n\x1a\n" and struct.unpack(">II",header[16:24]) == size, "Wrong capture "+path.name)
    img = subprocess.check_output(["ffmpeg","-v","error","-i",str(path),"-vf","scale=120:68",
                                   "-pix_fmt","gray","-frames:v","1","-f","rawvideo","-"])
    # Look for room detail away from the top and bottom HUD.
    require(len(img) == 8160 and sum(abs(img[i]-img[i-1])>24 for i in range(120*14,120*46)
            if i%120) > 100, "Empty scene "+path.name)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path)
    root = parser.parse_args().directory
    results = [verify(root/f"{n}.log",n) for n in range(1,7)]
    require(results[1] > results[0], "Reload did not advance")
    if any(root.glob("M7-*.png")):
        for name in "M7-cover M7-start M7-ending M6-chains M6-fault M6-sweep M5-arc M5-bank".split():
            capture(root/(name+".png"),False)
        for name in "small controls settings notes first pause low".split():
            capture(root/f"M7-{name}.png",True)
    timings(root/"player.csv")
    print("M7_VERIFIED fresh journey, ending, replay protection, recovery, controls, slots and profiles")
