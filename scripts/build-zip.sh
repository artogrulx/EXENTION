#!/bin/sh
# Rebuilds the downloadable extension from the current files.
set -e
cd "$(dirname "$0")/.."
name=EXENTION-Music-Studio
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir "$work/$name"
cp -R manifest.json popup.html popup.css popup.js editor.html editor.css editor.js \
  background.js thanks.html thanks.css thanks.js \
  styles.css engine.js instruments.js song.js midi.js i18n.js icons.svg border.svg images-*.png \
  fonts vendor "$work/$name/"
cp LICENSE "$work/$name/LICENSE.txt" # Opera refuses files without a known type.
rm -f "site/$name.zip"
out="$PWD/site/$name.zip"
(cd "$work" && zip -qr "$out" "$name")
echo "site/$name.zip"
