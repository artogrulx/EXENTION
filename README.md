# EXENTION Music Studio

A Chrome extension (Manifest V3) for making music in the browser, with four instruments: **qanun,
guitar, drums and piano**.

## Music editor

Click the extension icon, then **Musiqi redaktorunu aç**.

- Draw, move, stretch and erase notes for each instrument, with undo and redo.
- Play the instruments with the computer keyboard and record what you play.
- Quarter-tone tunings (Rast, Bayatı) for the qanun, and one-click chords.
- Volume, mute and solo for each instrument.
- Export to MP3 or WAV, add the song to the player, or save it as a file to edit later.

All four instruments are synthesized in `instruments.js`; no recordings are used.

## Also included

- **Tabs:** play, pause, skip, mute and set the volume of music or video in any tab.
- **Sound:** boost a tab up to 600% and shape it with a 5-band equalizer.
- **Player:** play your own MP3s and radio streams. It keeps playing after the popup closes.

## Install

1. Download this repository (Code > Download ZIP) and unzip it, or clone it.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and choose the folder that contains `manifest.json`.

Needs Chrome 116 or newer, or another Chromium browser such as Edge or Brave.

## Add your music

Click **Library** in the popup, then choose or drop MP3, M4A, AAC, OGG, Opus, WAV or FLAC files. They are
stored only in your browser. For radio, paste the direct stream link, not the station's web page or
an `.m3u` / `.pls` playlist.

## Shortcuts

| Keys | Action |
| --- | --- |
| Alt+Shift+P | Play or pause the player |
| Alt+Shift+N | Next track |
| Alt+Shift+B | Previous track |

## Good to know

- Chrome only lets an extension boost a tab after you open the popup on that tab.
- Previous and next change tracks on YouTube, YouTube Music, Spotify and SoundCloud. Elsewhere they
  jump 10 seconds.
- Boost and equalizer do not apply to radio streams in the player.
- The extension asks for access to all sites because it looks for media in every open tab. It sends
  no data anywhere.

## Files

| File | Purpose |
| --- | --- |
| `editor.html`, `editor.css`, `editor.js` | Music editor |
| `instruments.js` | Sounds of the four instruments |
| `engine.js` | Mixer, playback, MP3 and WAV export |
| `song.js` | Song format and the demo song |
| `index.html`, `popup.js` | Popup |
| `options.html`, `options.js` | Library page |
| `offscreen.html`, `offscreen.js` | Hidden page that plays and processes all audio |
| `tab-media.js` | Finds and controls media in web pages |
| `library.js` | Stored tracks |
| `messaging.js`, `background.js` | Messages to the audio page, keyboard shortcuts |
| `vendor/lamejs.js` | MP3 encoder ([lamejs](https://www.npmjs.com/package/@breezystack/lamejs), LGPL-3.0) |
| `music/` | Three included tracks, generated for this project |

## License

GPL-3.0. See [LICENSE](LICENSE).
