# EXENTION Music

A Chrome extension (Manifest V3) for everything you listen to in the browser.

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
| `index.html`, `popup.js` | Popup |
| `options.html`, `options.js` | Library page |
| `offscreen.html`, `offscreen.js` | Hidden page that plays and processes all audio |
| `tab-media.js` | Finds and controls media in web pages |
| `library.js` | Stored tracks |
| `messaging.js`, `background.js` | Messages to the audio page, keyboard shortcuts |
| `music/` | Three included tracks, generated for this project |

## License

GPL-3.0. See [LICENSE](LICENSE).
