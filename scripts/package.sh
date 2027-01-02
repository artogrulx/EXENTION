#!/bin/sh
# Builds everything a release needs into dist/. Pass a signing key to also get a CRX:
#   scripts/package.sh [key.pem]
set -e
cd "$(dirname "$0")/.."
name=EXENTION-Music-Studio
key=$1
scripts/build-zip.sh
rm -rf dist
mkdir dist
cp "site/$name.zip" dist/
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
unzip -q "dist/$name.zip" -d "$work"
out="$PWD/dist/$name-Edge.zip"
(cd "$work/$name" && zip -qr "$out" .) # The stores want manifest.json at the top level.
cp "$out" "dist/$name-Opera.zip"
if [ -n "$key" ]; then
  browser=$(node --input-type=module -e "import { chromium } from '@playwright/test'; console.log(chromium.executablePath())")
  "$browser" --headless --no-sandbox --user-data-dir="$work/profile" \
    --pack-extension="$work/$name" --pack-extension-key="$key" >/dev/null 2>&1 || true
  mv "$work/$name.crx" dist/ # Fails here if the browser could not pack it.
fi
(cd dist && sha256sum "$name"* > SHA256SUMS.txt)
ls -l dist
