#!/bin/bash
# Only modes 1 through 3 share a journal. Every launch is hidden, offscreen and silent.
set -euo pipefail
cd "$(dirname "$0")/../.."
APP="$PWD/native/Packages/Mac/AIAtlas.app"
BASE="$HOME/Library/Containers/local.aiatlas.AIAtlas/Data/Library"
NAME="M5Test-$(date +%Y%m%d-%H%M%S)-$$"
OUT="$PWD/native/.local/$NAME"
mkdir -p "$PWD/native/.local"
mkdir "$OUT"
echo "Evidence in $OUT"
codesign --verify --strict "$APP"
FLAGS=(-windowed -ForceRes -ResX=1920 -ResY=1080 -RenderOffscreen -MetalOffscreenOnly
       -nosound -NoSplash -NoAnalytics -unattended -seconds=150 -AtlasRoute)
for N in 1 2 3 4 5 6 profile; do
    MODE=$N
    ID=$N
    EXTRA=(-UseFixedTimeStep -FPS=60)
    case "$N" in
        1|2|3) ID=journey ;;
        profile) MODE=6; EXTRA=(-AtlasProfile) ;;
    esac
    USERDIR="$BASE/$NAME-$ID"
    case "$N" in
        2|3) test -d "$USERDIR/Saved/SaveGames" ;;
        *) test ! -e "$USERDIR" ;;
    esac
    case "$N" in
        1|2|5) EXTRA+=(-AtlasScreens) ;;
    esac
    open -g -j -n -W "$APP" --args "${FLAGS[@]}" "-UserDir=$USERDIR" "-AtlasWater=$MODE" "${EXTRA[@]}"
    cp "$USERDIR/Saved/Logs/AIAtlas.log" "$OUT/$N.log"
    grep -E 'ATLAS_FAIL|M5_WATER_OK' "$OUT/$N.log"
    grep -q 'M5_WATER_OK' "$OUT/$N.log"
    grep -q 'ATLAS_ROUTE_OK laps=0 frames=0' "$OUT/$N.log"
    for PNG in "$USERDIR/Saved"/M5-*.png; do
        if [[ -f "$PNG" ]]; then cp "$PNG" "$OUT/"; fi
    done
done
cp "$USERDIR/Saved"/Route/*/frames.csv "$OUT/aqueduct.csv"
for SHOT in bank arc rain two constant high five courier vault danger; do
    test -s "$OUT/M5-$SHOT.png"
done
python3 -B native/Tools/verify_aqueduct.py "$OUT"
