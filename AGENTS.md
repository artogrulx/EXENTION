# Working on EXENTION

A Manifest V3 extension and website for making music with a qanun, acoustic guitar, drums and piano.
Plain JavaScript modules with no build step. GitHub Pages serves the same files, so the demo is the real app.

## Commands

- `npm ci`, then `npx playwright install chromium`
- `npm start` serves the site and app at http://localhost:8000/EXENTION/
- `npm run lint`, `npm run test:unit`, `npm run test:e2e`
- `npm run build` rebuilds the website's ZIP. Run it after any change to the app, or a test fails.

## Map

- `popup.*` beat maker, `editor.*` studio, `song.js` song format and rhythms, `engine.js` mixer, playback and export, `midi.js` MIDI files and keyboards
- `instruments.js` sounds, `i18n.js` text in three languages, `vendor/` the MP3 encoder (do not edit)
- `background.js` only opens `thanks.html` after installing
- `index.html`, `az.html`, `ru.html`, `privacy.html`, `site/` website
- `wiki/` is copied to the GitHub wiki by a workflow

## Rules

- No extension permissions, network access, tracking or remote code. The website promises this and a test checks it.
- All interface text goes through `i18n.js`, in all three languages.
- The popup and the studio share one song in `localStorage` and follow each other's changes.
- To release: set the version in `manifest.json` and `package.json`, add a section to `CHANGELOG.md`, run
  `npm run build`, merge, then a maintainer runs the Release workflow.
- Never commit a `.pem` file. It is the signing key.
