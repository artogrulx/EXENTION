// Store pages. Paste a link here once the extension is listed, and a button for it
// appears at the top and in the install section of both languages.
const STORES = {
  'Microsoft Edge Add-ons': '',
  'Chrome Web Store': '',
  'Opera add-ons': '',
};

import { Player } from '../engine.js';
import { demoSong } from '../song.js';

const { play, stop, store } = document.body.dataset;

for (const [name, url] of Object.entries(STORES)) {
  if (!url.startsWith('https://')) continue;
  for (const actions of document.querySelectorAll('.actions')) {
    const link = document.createElement('a');
    link.className = 'btn primary';
    link.href = url;
    link.textContent = store.replace('{}', name);
    // The store is the easiest way in, so the ZIP steps back to second place.
    actions.querySelector('[download]').classList.remove('primary');
    actions.prepend(link);
  }
}

/* A thank-you with the next step, after every download. */
const thanks = document.getElementById('thanks');
for (const link of document.querySelectorAll('a[download]')) {
  link.addEventListener('click', () => thanks.showModal());
}
// Both buttons close it; the first is also a link to the instructions.
for (const button of thanks.querySelectorAll('.btn')) button.addEventListener('click', () => thanks.close());

/* "Listen" buttons: the demo song with one instrument at a time. */
const song = demoSong();
song.bars = 4;
let current = null;
const buttons = [...document.querySelectorAll('.listen')];

function show() {
  for (const button of buttons) {
    const on = button.dataset.instrument === current;
    button.setAttribute('aria-pressed', on);
    button.querySelector('span').textContent = on ? stop : play;
    button.querySelector('use').setAttribute('href', `icons.svg#${on ? 'stop' : 'play'}`);
  }
}

const player = new Player(() => song, () => {
  current = null;
  show();
});
player.loop = false;

for (const button of buttons) {
  button.addEventListener('click', async () => {
    const { instrument } = button.dataset;
    const same = current === instrument;
    player.stop();
    player.start = 0;
    current = same ? null : instrument;
    show();
    if (same) return;
    for (const [id, track] of Object.entries(song.tracks)) track.solo = id === instrument;
    await player.play();
  });
}
