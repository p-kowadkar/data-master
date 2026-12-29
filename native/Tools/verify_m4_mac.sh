#!/bin/bash
# Only modes 2 through 5 share a journal. Every launch is hidden, offscreen and silent.
set -euo pipefail
cd "$(dirname "$0")/../.."
APP="$PWD/native/Packages/Mac/AIAtlas.app"
BASE="$HOME/Library/Containers/local.aiatlas.AIAtlas/Data/Library"
NAME="M4Test-$(date +%Y%m%d-%H%M%S)-$$"
OUT="$PWD/native/.local/$NAME"
mkdir -p "$PWD/native/.local"
mkdir "$OUT"
echo "Evidence in $OUT"
codesign --verify --strict "$APP"
FLAGS=(-windowed -ForceRes -ResX=1920 -ResY=1080 -RenderOffscreen -MetalOffscreenOnly
       -nosound -NoSplash -NoAnalytics -unattended -seconds=100 -AtlasRoute)
for N in 1 2 3 4 5 6 7 profile; do
    MODE=$N
    ID=$N
    EXTRA=(-UseFixedTimeStep -FPS=60)
    case "$N" in
        2|3|4|5) ID=journey ;;
        profile) MODE=1; EXTRA=(-AtlasProfile) ;;
    esac
    # On reload Metal may not have drawn the room when fixed time reaches the first shot.
    if [[ "$N" == 3 || "$N" == 4 ]]; then EXTRA=("-ExecCmds=t.MaxFPS 60"); fi
    USERDIR="$BASE/$NAME-$ID"
    case "$N" in
        3|4|5) test -d "$USERDIR/Saved/SaveGames" ;;
        *) test ! -e "$USERDIR" ;;
    esac
    case "$N" in
        1|2|3|4) EXTRA+=(-AtlasScreens) ;;
    esac
    open -g -j -n -W "$APP" --args "${FLAGS[@]}" "-UserDir=$USERDIR" "-AtlasArchive=$MODE" "${EXTRA[@]}"
    cp "$USERDIR/Saved/Logs/AIAtlas.log" "$OUT/$N.log"
    grep -E 'ATLAS_FAIL|M4_ARCHIVE_OK' "$OUT/$N.log"
    grep -q 'M4_ARCHIVE_OK' "$OUT/$N.log"
    grep -q 'ATLAS_ROUTE_OK laps=0 frames=0' "$OUT/$N.log"
    for PNG in "$USERDIR/Saved"/M4-*.png; do
        if [[ -f "$PNG" ]]; then cp "$PNG" "$OUT/"; fi
    done
done
cp "$USERDIR/Saved"/Route/*/frames.csv "$OUT/archive.csv"
for SHOT in landing ring direct preview loops west retry prism equality vault ward; do
    test -s "$OUT/M4-$SHOT.png"
done
python3 -B native/Tools/verify_archive.py "$OUT"
