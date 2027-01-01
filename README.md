# EXENTION Music Studio

A Chrome extension (Manifest V3) for making music in the browser with four instruments: **qanun,
guitar, drums and piano**. The editor is in Azerbaijani.

- Draw, move, stretch and erase notes for each instrument, with undo and redo.
- Play the instruments with the computer keyboard and record what you play.
- Quarter-tone tunings (Rast, Bayatı) for the qanun, and one-click chords.
- Volume, mute and solo for each instrument.
- Export to MP3 or WAV, or save the song as a file to edit later.

The extension asks for no permissions, and your songs stay in your browser.

## Install

1. Download this repository (Code > Download ZIP) and unzip it, or clone it.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and choose the folder that contains `manifest.json`.
4. Click the extension icon to make beats, then **Tam studiya** for the full studio.

Needs Chrome 116 or newer, or another Chromium browser such as Edge or Brave.

## Files

| File | Purpose |
| --- | --- |
| `editor.html`, `editor.css`, `styles.css`, `editor.js` | Music editor |
| `instruments.js` | Sounds of the four instruments, all synthesized |
| `engine.js` | Mixer, playback, MP3 and WAV export |
| `song.js` | Song format and the demo song |
| `popup.html`, `popup.css`, `popup.js` | Beat maker popup, opens the full studio |
| `icons.svg`, `border.svg` | Icons and the carpet border |
| `fonts/` | [Geologica](https://fonts.google.com/specimen/Geologica), SIL Open Font License |
| `vendor/lamejs.js` | MP3 encoder ([lamejs](https://www.npmjs.com/package/@breezystack/lamejs), LGPL-3.0) |

## License

GPL-3.0. See [LICENSE](LICENSE).
