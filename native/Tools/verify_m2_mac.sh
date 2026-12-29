#!/bin/bash
# Verify an archived Development app. Never launch a foreground or speaker test.
set -euo pipefail
cd "$(dirname "$0")/../.."
APP="$PWD/native/Packages/Mac/AIAtlas.app"
BASE="$HOME/Library/Containers/local.aiatlas.AIAtlas/Data/Library"
PROFILE="$BASE/M2Test-$(date +%Y%m%d-%H%M%S)-$$"
REPORT="$PWD/native/.local/$(basename "$PROFILE")"
test ! -e "$PROFILE"
mkdir -p "$REPORT"
codesign --verify --strict "$APP"
FLAGS=(-windowed -ForceRes -ResX=1920 -ResY=1080 -RenderOffscreen -MetalOffscreenOnly
       -NoSplash -NoAnalytics -unattended "-UserDir=$PROFILE" -seconds=50 -AtlasSpellTest)
open -g -j -n -W "$APP" --args "${FLAGS[@]}" -AtlasScreens -AtlasMix -DeterministicAudio \
    "-ini:Engine:[Audio]:AudioMixerModuleName=NonRealtimeAudioRenderer"
cp "$PROFILE/Saved/Logs/AIAtlas.log" "$REPORT/spells.log"
python3 native/Tools/verify_spells.py "$REPORT/spells.log" --mix "$PROFILE/Saved/M2-mix.f32"
for NAME in loop mismatch echo; do
    cp "$PROFILE/Saved/M2-$NAME.png" "$REPORT/"
done
open -g -j -n -W "$APP" --args "${FLAGS[@]}" -nosound -AtlasRestore
cp "$PROFILE/Saved/Logs/AIAtlas.log" "$REPORT/restore.log"
python3 native/Tools/verify_spells.py "$REPORT/restore.log" --restore
printf 'Reports in %s\nProfile in %s\n' "$REPORT" "$PROFILE"
