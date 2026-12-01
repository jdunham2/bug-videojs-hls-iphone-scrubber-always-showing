#!/usr/bin/env bash
# Builds the Emberfall desktop app (Electron). Usage: tools/make-desktop.sh [--run]
#   Produces desktop/dist/ (Windows NSIS installer, macOS dmg or Linux AppImage for the current OS).
#   Steam: point a depot at the unpacked build in desktop/dist/*-unpacked (or the .app on macOS).
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf desktop/app && mkdir -p desktop/app
cp -r server.js server public package.json desktop/app/
( cd desktop/app && npm install --omit=dev --no-audit --no-fund )
( cd desktop && npm install --no-audit --no-fund )
if [ "${1:-}" = "--run" ]; then ( cd desktop && npx electron . ); else ( cd desktop && npm run dist ); fi
echo "Desktop build ready in desktop/dist/"
