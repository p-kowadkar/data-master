#!/bin/bash
# Each route owns a new sandbox directory shared only with its own return run.
set -euo pipefail
cd "$(dirname "$0")/../.."
APP="$PWD/native/Packages/Mac/AIAtlas.app"
BASE="$HOME/Library/Containers/local.aiatlas.AIAtlas/Data/Library"
NAME="M3Test-$(date +%Y%m%d-%H%M%S)-$$"
OUT="$PWD/native/.local/$NAME"
mkdir "$OUT"
echo "Evidence in $OUT"
codesign --verify --strict "$APP"
FLAGS=(-windowed -ForceRes -ResX=1920 -ResY=1080 -RenderOffscreen -MetalOffscreenOnly
       -nosound -NoSplash -NoAnalytics -unattended -seconds=95 -AtlasRoute)
for N in 1 2 3; do
    USERDIR="$BASE/$NAME-$N"
    test ! -e "$USERDIR"
    for RUN in first return; do
        EXTRA=(-UseFixedTimeStep -FPS=60)
        # A fixed-step return can reach the seller before Metal has drawn the first scene.
        if [[ "$RUN" == return ]]; then EXTRA=(-AtlasReturn "-ExecCmds=t.MaxFPS 60"); fi
        open -g -j -n -W "$APP" --args "${FLAGS[@]}" "-UserDir=$USERDIR" "-AtlasStreet=$N" \
            -AtlasScreens "${EXTRA[@]}"
        cp "$USERDIR/Saved/Logs/AIAtlas.log" "$OUT/$N-$RUN.log"
        grep -E 'ATLAS_FAIL|M3_STREET_OK' "$OUT/$N-$RUN.log"
        mkdir "$OUT/$N-$RUN"
        if [[ "$RUN" == first ]]; then
            cp "$USERDIR/Saved"/M3-*.png "$OUT/$N-$RUN/"
        else
            cp "$USERDIR/Saved/M3-counter.png" "$OUT/$N-$RUN/"
            if [[ "$N" == 2 ]]; then COLOR=soot; else COLOR=patch; fi
            cp "$USERDIR/Saved/M3-$COLOR.png" "$OUT/$N-$RUN/"
        fi
    done
done
# Keep timings free of readbacks, frame caps, deliberate fixed time and external recording.
USERDIR="$BASE/$NAME-profile"
test ! -e "$USERDIR"
open -g -j -n -W "$APP" --args "${FLAGS[@]}" "-UserDir=$USERDIR" -AtlasStreet=1 -AtlasProfile
cp "$USERDIR/Saved/Logs/AIAtlas.log" "$OUT/profile.log"
cp "$USERDIR/Saved"/Route/*/frames.csv "$OUT/market.csv"
for IMAGE in 1-first/{sage,wick,market,well,word,moon,nia,boot,wisp} 2-first/{flare,sluice} 3-first/roof; do
    test -s "$OUT/${IMAGE%/*}/M3-${IMAGE#*/}.png"
done
python3 -B native/Tools/verify_street.py "$OUT"
