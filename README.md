# EXENTION Music Studio

[![CI](https://github.com/artogrulx/EXENTION/actions/workflows/ci.yml/badge.svg)](https://github.com/artogrulx/EXENTION/actions/workflows/ci.yml)
[![CodeQL](https://github.com/artogrulx/EXENTION/actions/workflows/codeql.yml/badge.svg)](https://github.com/artogrulx/EXENTION/actions/workflows/codeql.yml)

A Chrome extension (Manifest V3) for making music in the browser with four instruments: **qanun,
guitar, drums and piano**. The interface is in
Azerbaijani, Russian and English.

- Draw, move, stretch and erase notes for each instrument, with undo and redo.
- Play the instruments with the computer keyboard and record what you play.
- Quarter-tone tunings (Rast, Bayatı) for the qanun, and one-click chords.
- Ready rhythms, from Pop and Hip-hop to Maqsum, Baladi and Saidi.
- Select, copy, paste and repeat notes.
- Swing, room and echo, with volume, mute and solo for each instrument.
- Metronome and tap tempo.
- Works on phones in the browser, without installing.
- Play and record with a MIDI keyboard, and open MIDI files.
- Export to MP3, WAV or MIDI, or save the song as a file to edit later.

Website and live demo: <https://artogrulx.github.io/EXENTION/>

The extension installs without any permissions (the browser asks only if you connect a MIDI keyboard), its security policy blocks network access, and your songs
stay in your browser.

## Install

1. Download this repository (Code > Download ZIP) and unzip it, or clone it.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and choose the folder that contains `manifest.json`.
4. Click the extension icon to make beats, then **Tam studiya** for the full studio.

Needs Chrome 116 or newer, or another Chromium browser such as Edge, Opera or Brave.

## Files

| File | Purpose |
| --- | --- |
| `editor.html`, `editor.css`, `styles.css`, `editor.js` | Music editor |
| `instruments.js` | Sounds of the four instruments, all synthesized |
| `engine.js` | Mixer, playback, MP3 and WAV export |
| `midi.js` | MIDI files and MIDI keyboards |
| `i18n.js` | Text in three languages and the language switch |
| `song.js` | Song format, rhythms and the demo song |
| `popup.html`, `popup.css`, `popup.js` | Beat maker popup, opens the full studio |
| `background.js`, `thanks.html`, `thanks.css`, `thanks.js` | Thank-you page, opened once after installing |
| `icons.svg`, `border.svg` | Icons and the carpet border |
| `fonts/` | [Geologica](https://fonts.google.com/specimen/Geologica), SIL Open Font License |
| `vendor/lamejs.js` | MP3 encoder ([lamejs](https://www.npmjs.com/package/@breezystack/lamejs), LGPL-3.0) |

## Website

The Website workflow copies `main` to the `github-pages` branch, which GitHub Pages serves, so its demo is the real app.

| File | Purpose |
| --- | --- |
| `index.html`, `az.html`, `ru.html`, `privacy.html` | Pages in English, Azerbaijani and Russian |
| `site/site.js` | Store links: fill in `STORES` to show store buttons |
| `scripts/build-zip.sh` | Rebuilds the download. Run it after changing the app |

## Develop

`npm ci`, then `npm start`, `npm run lint` and `npm test`. See [CONTRIBUTING.md](CONTRIBUTING.md) and
[AGENTS.md](AGENTS.md).

## License

GPL-3.0. See [LICENSE](LICENSE).
