#!/bin/bash
# Use only new, app-sandboxed test directories. Never launch a foreground renderer.
set -euo pipefail
cd "$(dirname "$0")/../.."
APP="$PWD/native/Packages/Emberfall/AIAtlas.app"
if [[ "${1:-}" == --development ]]; then APP="$PWD/native/Packages/Mac/AIAtlas.app"; fi
BASE="$HOME/Library/Containers/local.aiatlas.AIAtlas/Data/Library"
NAME="M7Test-$(date +%Y%m%d-%H%M%S)-$$"
OUT="$PWD/native/.local/$NAME"
mkdir -p "$PWD/native/.local"
mkdir "$OUT"
echo "Evidence in $OUT"
codesign --verify --strict "$APP"

measure() {
    { pmset -g batt; sysctl vm.swapusage; memory_pressure -Q | tail -1; } | tee -a "$OUT/power.txt"
}
measure
for N in 1 2 6 3 4 5; do
    EXTRA=(-UseFixedTimeStep -FPS=60)
    AUDIO=(-nosound)
    SIZE=(-ResX=1920 -ResY=1080)
    case "$N" in
        1) ID=story
           EXTRA+=(-AtlasScreens)
           AUDIO=(-DeterministicAudio "-ini:Engine:[Audio]:AudioMixerModuleName=NonRealtimeAudioRenderer") ;;
        2) ID=story ;;
        3) ID=controls; SIZE=(-ResX=1280 -ResY=720); EXTRA=("-ExecCmds=t.MaxFPS 60" -AtlasScreens) ;;
        4) ID=controls ;;
        5) ID=profile; EXTRA=(-AtlasProfile) ;;
        6) ID=recovery ;;
    esac
    DIR="$BASE/$NAME-$ID"
    case "$N" in
        2|4) test -d "$DIR/Saved" ;;
        *) test ! -e "$DIR" ;;
    esac
    if [[ "$N" == 6 ]]; then
        # Truncate only the latest copy, leaving both original slots untouched.
        mkdir -p "$DIR/Saved/SaveGames"
        cp "$BASE/$NAME-story/Saved/SaveGames"/AtlasBells?.sav "$DIR/Saved/SaveGames/"
        SEQ=$(sed -n 's/.*M7_PLAYER_OK .*saves=\([0-9]*\).*/\1/p' "$OUT/2.log")
        test "$SEQ" -gt 0
        printf 'GVAS' > "$DIR/Saved/SaveGames/AtlasBells$((SEQ%2)).sav"
    fi
    if [[ "$N" == 5 ]]; then measure; fi
    echo "Mode $N"
    open -g -j -n -W "$APP" --args -RenderOffscreen -MetalOffscreenOnly -windowed -ForceRes "${SIZE[@]}" \
        -NoSplash -NoAnalytics -NoCrashDialog -unattended -seconds=320 -AtlasRoute -AtlasPlayer "-Journey=$N" \
        "-UserDir=$DIR" "${AUDIO[@]}" "${EXTRA[@]}"
    cp "$DIR/Saved/Logs/AIAtlas.log" "$OUT/$N.log"
    grep -E 'ATLAS_FAIL|M7_PLAYER_OK|ATLAS_ROUTE_OK' "$OUT/$N.log"
    grep -q "M7_PLAYER_OK mode=$N " "$OUT/$N.log"
    grep -q 'ATLAS_ROUTE_OK laps=0 frames=0' "$OUT/$N.log"
    if [[ "$N" == 1 || "$N" == 3 ]]; then
        for FILE in "$DIR/Saved"/M7-*.png; do
            if [[ "$N" == 3 && "$FILE" == */M7-cover.png ]]; then cp "$FILE" "$OUT/M7-small.png"
            else cp "$FILE" "$OUT/"; fi
        done
        if [[ "$N" == 1 ]]; then
            cp "$DIR/Saved"/M6-{chains,fault,sweep}.png "$DIR/Saved"/M5-{arc,bank}.png "$OUT/"
        fi
    fi
done
cp "$DIR"/Saved/Route/*/frames.csv "$OUT/player.csv"
measure
python3 -B native/Tools/verify_player.py "$OUT"
