// Small beat view of the current song, and the way into the full studio.
import { INSTRUMENTS } from './instruments.js';
import { Player, STEPS_PER_BAR } from './engine.js';
import { IDS, loadSaved } from './song.js';

const $ = (id) => document.getElementById(id);
let song = loadSaved();
let shown = ''; // What the grid currently shows, to avoid needless redraws.
const player = new Player(() => song, () => render());

const rows = IDS.map((id) => {
  const inst = INSTRUMENTS[id];
  const el = document.createElement('div');
  el.className = 'beat-row';
  el.style.setProperty('--track', inst.color);
  const pad = document.createElement('button');
  pad.className = 'pad';
  pad.textContent = inst.name;
  pad.title = `${inst.name} səsini dinlə`;
  pad.addEventListener('click', () => player.touch(id, inst.center ?? 0, 0.8, 0.6));
  const grid = document.createElement('div');
  grid.className = 'cells';
  const cells = Array.from({ length: STEPS_PER_BAR }, () => {
    const cell = document.createElement('div');
    cell.className = 'cell';
    return cell;
  });
  grid.append(...cells);
  el.append(pad, grid);
  $('beats').append(el);
  return { id, el, pad, cells };
});

function render() {
  const step = Math.floor(player.position()) % (song.bars * STEPS_PER_BAR);
  const key = `${step}:${player.playing}`;
  if (key === shown) return;
  shown = key;
  const bar = Math.floor(step / STEPS_PER_BAR);
  const anySolo = IDS.some((id) => song.tracks[id].solo);
  $('name').textContent = song.name;
  $('bar').textContent = `Xanə ${bar + 1}/${song.bars}`;
  $('play').textContent = player.playing ? 'Dayan' : 'Çal';
  for (const { id, el, pad, cells } of rows) {
    const track = song.tracks[id];
    const silent = anySolo ? !track.solo : track.mute;
    el.classList.toggle('silent', silent);
    cells.forEach((cell, i) => {
      const at = bar * STEPS_PER_BAR + i;
      const on = track.notes.some((n) => n.s === at);
      cell.classList.toggle('on', on);
      cell.classList.toggle('held', !on && track.notes.some((n) => n.s < at && at < n.s + n.l));
      cell.classList.toggle('now', player.playing && at === step);
    });
    pad.classList.toggle('hit', player.playing && !silent && track.notes.some((n) => n.s === step));
  }
}

function animate() {
  render();
  if (player.playing) requestAnimationFrame(animate);
}

$('play').addEventListener('click', async () => {
  if (player.playing) {
    player.start = Math.floor(player.position()) % (song.bars * STEPS_PER_BAR);
    player.stop();
  } else {
    await player.play();
  }
  animate();
});

$('studio').addEventListener('click', async () => {
  // Reuse an open studio, so two copies never overwrite each other's autosave.
  const url = chrome.runtime.getURL('editor.html');
  const open = (await chrome.runtime.getContexts({ contextTypes: ['TAB'] }))
    .find((c) => c.documentUrl === url);
  if (open) {
    await chrome.tabs.update(open.tabId, { active: true });
    await chrome.windows.update(open.windowId, { focused: true });
  } else {
    await chrome.tabs.create({ url });
  }
  window.close();
});

// Follow changes made in the studio while the popup is open.
window.addEventListener('storage', (e) => {
  if (e.key !== 'song') return;
  song = loadSaved();
  player.applyLevels();
  shown = '';
  render();
});

render();
