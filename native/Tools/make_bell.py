"""Import a short original struck-metal effect into Unreal. No external samples."""
from math import exp, pi, sin
from pathlib import Path
import struct
import wave
import unreal as ue

path = Path(ue.Paths.convert_relative_path_to_full(ue.Paths.project_saved_dir())) / "S_FestivalBell.wav"
rate = 48000
modes = [(392, .26, 1.5), (789, .28, 2), (1053, .19, 2.8), (1568, .13, 4.5),
         (2086, .08, 7), (3750, .04, 13)]
with wave.open(str(path), "wb") as out:
    out.setparams((1, 2, rate, 0, "NONE", ""))
    samples = bytearray()
    for i in range(rate*3):
        t = i / rate
        energy = sum(v * sin(2*pi*f*t) * exp(-decay*t) for f, v, decay in modes)
        sample = energy * min(1, t*450, (3-t)*10)
        samples.extend(struct.pack("<h", int(sample * 32000)))
    out.writeframes(samples)
task = ue.AssetImportTask()
for key, value in dict(filename=str(path), destination_path="/Game/Atlas/Audio",
                       automated=True, save=True, replace_existing=False).items():
    task.set_editor_property(key, value)
ue.AssetToolsHelpers.get_asset_tools().import_asset_tasks([task])
assert ue.load_asset("/Game/Atlas/Audio/S_FestivalBell")
ue.log("AIATLAS_BELL_OK")
