#!/bin/bash
# Supply an optional directory containing M5 journey test slots after returning to town.
set -euo pipefail
cd "$(dirname "$0")/../.."
APP="$PWD/native/Packages/Mac/AIAtlas.app"
BASE="$HOME/Library/Containers/local.aiatlas.AIAtlas/Data/Library"
NAME="M6Test-$(date +%Y%m%d-%H%M%S)-$$"
OUT="$PWD/native/.local/$NAME"
mkdir -p "$PWD/native/.local"
mkdir "$OUT"
echo "Evidence in $OUT"
codesign --verify --strict "$APP"
FLAGS=(-windowed -ForceRes -ResX=1920 -ResY=1080 -RenderOffscreen -MetalOffscreenOnly
       -nosound -NoSplash -NoAnalytics -unattended -NoCrashDialog -seconds=165 -AtlasRoute)
MODES=(1 2 3 4 5 6)
if [[ $# -gt 0 ]]; then MODES+=(7); fi
pmset -g batt
sysctl vm.swapusage
memory_pressure -Q | tail -1
for N in "${MODES[@]}" profile; do
    MODE=$N
    EXTRA=(-UseFixedTimeStep -FPS=60)
    case "$N" in
        1|2|3) ID=rescued ;;
        4|5|6) ID=alone ;;
        7) ID=upgrade ;;
        profile) ID=profile; MODE=1; EXTRA=(-AtlasProfile) ;;
    esac
    # The first Metal frame after entering a room can lag behind fixed time.
    if [[ "$N" == 1 || "$N" == 2 || "$N" == 4 ]]; then EXTRA=("-ExecCmds=t.MaxFPS 60"); fi
    USERDIR="$BASE/$NAME-$ID"
    case "$N" in
        2|3|5|6) test -d "$USERDIR/Saved/SaveGames" ;;
        *) test ! -e "$USERDIR" ;;
    esac
    case "$N" in
        1|2|4|5) EXTRA+=(-AtlasScreens) ;;
        7)
            mkdir -p "$USERDIR/Saved/SaveGames"
            cp "$1"/AtlasBells?.sav "$USERDIR/Saved/SaveGames/"
            ;;
    esac
    open -g -j -n -W "$APP" --args "${FLAGS[@]}" "-UserDir=$USERDIR" "-AtlasVault=$MODE" "${EXTRA[@]}"
    cp "$USERDIR/Saved/Logs/AIAtlas.log" "$OUT/$N.log"
    grep -E 'ATLAS_FAIL|M6_VAULT_OK' "$OUT/$N.log"
    grep -q 'M6_VAULT_OK' "$OUT/$N.log"
    grep -q 'ATLAS_ROUTE_OK laps=0 frames=0' "$OUT/$N.log"
    for PNG in "$USERDIR/Saved"/M6-*.png; do
        if [[ -f "$PNG" ]]; then
            # Preserve the third-person and rescued journey for shared views.
            DEST="$OUT/$(basename "$PNG")"
            if [[ ! -e "$DEST" ]]; then cp "$PNG" "$DEST"; fi
        fi
    done
done
cp "$USERDIR/Saved"/Route/*/frames.csv "$OUT/vault.csv"
for SHOT in general chains fault forecast sweep bell inn helmet; do
    test -s "$OUT/M6-$SHOT.png"
done
pmset -g batt
sysctl vm.swapusage
memory_pressure -Q | tail -1
python3 -B native/Tools/verify_vault.py "$OUT"
