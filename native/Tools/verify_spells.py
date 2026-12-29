"""Check the offscreen M2 test and, if present, the game's non-realtime stereo mix."""
import argparse
from array import array
from pathlib import Path
import re
import sys


def require(condition, message):
    if not condition:
        raise ValueError(message)


def check_mix(path, expected):
    audio = array("f")
    with path.open("rb") as src:
        audio.fromfile(src, path.stat().st_size // 4)
    if sys.byteorder != "little":
        audio.byteswap()
    require(len(audio) == expected and expected % 2 == 0, "Recording length mismatch")
    require(0.001 < max(map(abs, audio)) < 1, "Silent or clipped submix")
    # Isolate the short, bright strikes from long ringing tails in 5 ms windows.
    mono = audio[::2]
    strength = [sum((mono[j]-2*mono[j-1]+mono[j-2])**2 for j in range(i, i+240))
                for i in range(2, len(mono)-240, 240)]
    threshold = max(strength) * 0.25**2
    attacks = [i*.005 for i, peak in enumerate(strength)
               if peak > threshold and peak == max(strength[max(0, i-10):i+11])]
    require(len(attacks) == 24, f"Expected 20 practice and 4 world transients, found {len(attacks)}")
    gaps = [round(b-a, 3) for a, b in zip(attacks[-4:-1], attacks[-3:])]
    require(all(.19 < gap < .32 for gap in gaps), f"Unexpected Echo intervals {gaps}")
    print(f"OFFLINE_AUDIO_OK {len(attacks)} strikes, Echo intervals {gaps} seconds")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("log", type=Path)
    parser.add_argument("--mix", type=Path)
    parser.add_argument("--restore", action="store_true")
    args = parser.parse_args()
    data = args.log.read_text(encoding="utf-8", errors="replace")
    for word in ["M2_FAIL ", "Fatal error:", "Ensure condition failed:", "Assertion failed:"]:
        require(word not in data, f"Log contains {word}")
    if args.restore:
        require("M2_RESTORE_OK draft preset revision=1 count=4" in data, "Restore failed")
        print("SAVE_RESTORE_OK")
        return
    for marker in ["M2_LITERAL_OK", "M2_VARIABLE_OK", "M2_FAILURES_OK", "M2_ECHO_OK", "M2_SPELL_OK"]:
        require(data.count(marker) == 1, f"Expected one {marker}")
    pulses = re.findall(r"M2_PULSE (practice|echo) index=(\d+) pitch=[\d.]+ sample=S_FestivalBell", data)
    wanted = [("practice", str(i)) for n in [3, 3, 3, 2, 3, 2, 4] for i in range(n)]
    wanted.extend(("echo", str(i)) for i in range(4))
    require(pulses == wanted, "Unexpected action order")
    print("SPELL_CHECKS_OK 20 practice pulses and 4 equipped pulses")
    if args.mix:
        match = re.search(r"M2_MIX channels=2 rate=48000 samples=(\d+)", data)
        require(match, "Missing 48 kHz stereo output")
        check_mix(args.mix, int(match[1]))


if __name__ == "__main__":
    main()
