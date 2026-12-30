#!/bin/bash
# Prepare an independent, local-only copy. Never change the UAT archive in place.
set -euo pipefail
cd "$(dirname "$0")/../.."
SOURCE=native/Packages/Mac/AIAtlas.app
DEST=native/Packages/Emberfall
APP="$DEST/AIAtlas.app"
ENT=native/AIAtlas/Build/Mac/Resources/Sandbox.NoNet.entitlements
test -f "$ENT"
test ! -e "$DEST"
codesign --verify --strict "$SOURCE"
mkdir "$DEST"
ditto "$SOURCE" "$APP"
codesign --force --sign - --timestamp=none --entitlements "$ENT" "$APP"
codesign --verify --deep --strict "$APP"
REPORT=$(codesign -d --entitlements - "$APP" 2>/dev/null)
echo "$REPORT"
grep -q 'com.apple.security.app-sandbox' <<<"$REPORT"
if grep -q 'com.apple.security.network' <<<"$REPORT"; then exit 1; fi
du -sh "$APP"
