// Beat maker: a one-bar view of the song that can be edited right in the popup.
import { INSTRUMENTS } from './instruments.js';
import { Player, STEPS_PER_BAR, totalSteps } from './engine.js';
import { IDS, MAX_BARS, RHYTHMS, fillRhythm, loadSaved } from './song.js';
import { t, soundName, songName, startI18n } from './i18n.js';

const $ = (id) => document.getElementById(id);
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
const setIcon = (el, icon) => el.querySelector('use').setAttribute('href', `icons.svg#${icon}`);

let song = loadSaved();
let bar = 0;
let selected = 'drum';
let painting = null; // { id, erase, before } while the pointer is down on the grid.
const undoStack = [];
const player = new Player(() => song, () => render());

// The sound each instrument places when a beat is pressed.
const sound = Object.fromEntries(IDS.map((id) => [id, { pitch: { drum: 0, piano: 60, guitar: 57, qanun: 74 }[id] }]));

const strengthOf = (id) => (id === 'drum' ? 0.85 : 0.8);
const hear = (id, pitch) => player.touch(id, pitch, strengthOf(id), 0.35);

/* ---------- Editing ---------- */

function save() {
  player.applyLevels();
  localStorage.setItem('song', JSON.stringify(song)); // An open studio picks this up by itself.
  render();
}

function setBeat(id, step, erase) {
  const track = song.tracks[id];
  const { pitch } = sound[id];
  if (erase) {
    track.notes = track.notes.filter((n) => n.s !== step);
  } else if (!track.notes.some((n) => n.s === step && n.p === pitch)) {
    const length = id === 'drum' ? 1 : Math.min(2, totalSteps(song) - step);
    track.notes.push({ s: step, l: length, p: pitch, v: strengthOf(id) });
    if (!player.playing) hear(id, pitch);
  }
}

const hasBeat = (id, step) => song.tracks[id].notes.some((n) => n.s === step);

function startPaint(id, step) {
  select(id);
  painting = { id, erase: hasBeat(id, step), before: JSON.stringify(song) };
  setBeat(id, step, painting.erase);
  render();
}
function endPaint() {
  if (!painting) return;
  const { before } = painting;
  painting = null;
  if (before === JSON.stringify(song)) return;
  undoStack.push(before);
  save();
}
window.addEventListener('pointerup', endPaint);
window.addEventListener('pointercancel', endPaint);

/* ---------- Beat grid ---------- */

const rows = IDS.map((id) => {
  const inst = INSTRUMENTS[id];
  const el = document.createElement('div');
  el.className = 'beat-row';
  el.style.setProperty('--track', inst.color);
  el.innerHTML = `
    <button class="pad"><svg><use href="icons.svg#${id}"/></svg><span data-t="${id}"></span></button>
    <div class="cells" role="group"></div>`;
  const pad = el.querySelector('.pad');
  const grid = el.querySelector('.cells');
  pad.addEventListener('click', () => {
    select(id);
    hear(id, sound[id].pitch);
  });
  const cells = Array.from({ length: STEPS_PER_BAR }, (_, i) => {
    const cell = document.createElement('button');
    cell.className = 'cell';
    cell.tabIndex = i ? -1 : 0; // One Tab stop per row, arrows move inside it.
    cell.addEventListener('click', (e) => {
      if (e.detail !== 0) return; // Mouse and touch are handled by the pointer events.
      startPaint(id, bar * STEPS_PER_BAR + i);
      endPaint();
    });
    return cell;
  });
  grid.append(...cells);

  const indexAt = (e) => {
    const box = grid.getBoundingClientRect();
    return clamp(Math.floor(((e.clientX - box.left) / box.width) * STEPS_PER_BAR), 0, STEPS_PER_BAR - 1);
  };
  grid.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    grid.setPointerCapture(e.pointerId);
    startPaint(id, bar * STEPS_PER_BAR + indexAt(e));
  });
  grid.addEventListener('pointermove', (e) => {
    if (painting?.id !== id) return;
    const step = bar * STEPS_PER_BAR + indexAt(e);
    if (hasBeat(id, step) === painting.erase) {
      setBeat(id, step, painting.erase);
      render();
    }
  });
  grid.addEventListener('keydown', (e) => {
    const move = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    const at = cells.indexOf(e.target);
    if (!move || at < 0) return;
    e.preventDefault();
    cells[at].tabIndex = -1;
    const next = cells[clamp(at + move, 0, cells.length - 1)];
    next.tabIndex = 0;
    next.focus();
  });
  $('beats').append(el);
  return { id, el, pad, grid, cells };
});

/* ---------- Sound picker ---------- */

function select(id) {
  if (selected === id) return;
  selected = id;
  renderPicker();
  render();
}

function choose(pitch) {
  sound[selected].pitch = pitch;
  hear(selected, pitch);
  renderPicker();
}

function renderPicker() {
  const { rows: all, color } = INSTRUMENTS[selected];
  const { pitch: chosen } = sound[selected];
  const isDrum = selected === 'drum';
  $('picker').style.setProperty('--track', color);
  $('picker-name').textContent = t(selected);
  $('sound-name').textContent = soundName(selected, chosen);
  $('octaves').hidden = isDrum;
  const low = Math.floor(chosen / 12) * 12;
  const has = (p) => all.some((r) => r.pitch === p);
  $('lower').disabled = !has(chosen - 12);
  $('higher').disabled = !has(chosen + 12);

  const list = isDrum ? [...all].reverse().map((r) => r.pitch) : Array.from({ length: 12 }, (_, i) => low + i);
  let whites = 0;
  const keys = list.map((pitch) => {
    const key = document.createElement('button');
    const black = !isDrum && [1, 3, 6, 8, 10].includes(pitch % 12);
    key.className = `key ${isDrum ? '' : black ? 'black' : 'white'}`;
    if (black) key.style.left = `${(whites / 7) * 100}%`;
    else whites++;
    key.textContent = black ? '' : soundName(selected, pitch, { octave: false });
    key.setAttribute('aria-label', soundName(selected, pitch));
    key.setAttribute('aria-pressed', pitch === chosen);
    key.classList.toggle('chosen', pitch === chosen);
    key.disabled = !has(pitch);
    key.addEventListener('click', () => {
      choose(pitch);
      // The keys are rebuilt, so put the focus back where it was.
      $('sounds').querySelector('.chosen').focus({ focusVisible: false });
    });
    return key;
  });
  $('sounds').className = isDrum ? 'kit' : 'keys';
  $('sounds').replaceChildren(...keys);
}
$('lower').addEventListener('click', () => choose(sound[selected].pitch - 12));
$('higher').addEventListener('click', () => choose(sound[selected].pitch + 12));

/* ---------- Playback and bars ---------- */

const looping = () => player.range !== null;
function goToBar(next) {
  bar = clamp(next, 0, song.bars - 1);
  if (looping()) player.range = [bar * STEPS_PER_BAR, (bar + 1) * STEPS_PER_BAR];
  player.seek(bar * STEPS_PER_BAR);
  render();
}
$('prev-bar').addEventListener('click', () => goToBar(bar - 1));
$('next-bar').addEventListener('click', () => goToBar(bar + 1));
$('loop-bar').addEventListener('click', () => {
  player.range = looping() ? null : [bar * STEPS_PER_BAR, (bar + 1) * STEPS_PER_BAR];
  render();
});

async function togglePlay() {
  if (player.playing) {
    player.stop();
    player.start = bar * STEPS_PER_BAR;
  } else {
    await player.play();
  }
  animate();
}
$('play').addEventListener('click', togglePlay);
document.addEventListener('keydown', (e) => {
  if (e.target.matches('input, select')) return;
  if (e.code === 'Space' && !e.target.matches('button')) {
    e.preventDefault();
    togglePlay();
  } else if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') {
    e.preventDefault();
    undo();
  }
});

function undo() {
  if (!undoStack.length) return;
  song = JSON.parse(undoStack.pop());
  bar = Math.min(bar, song.bars - 1); // Undoing a copied bar can make the song shorter.
  save();
}
$('undo').addEventListener('click', undo);

/* ---------- Rhythm, tempo and copying a bar ---------- */

/** Changes the song in a way that Undo can take back. */
function edit(change) {
  undoStack.push(JSON.stringify(song));
  change();
  save();
}

for (const id of Object.keys(RHYTHMS)) {
  const option = new Option('', id);
  option.dataset.t = id;
  $('rhythm').append(option);
}
$('rhythm').addEventListener('change', () => {
  const rhythm = $('rhythm').value;
  $('rhythm').value = '';
  edit(() => fillRhythm(song, rhythm));
});
$('bpm').addEventListener('change', () => {
  const bpm = Math.round(clamp(Number($('bpm').value) || song.bpm, 40, 240));
  $('bpm').value = bpm;
  if (bpm !== song.bpm) edit(() => { song.bpm = bpm; });
});
$('copy-bar').addEventListener('click', () => {
  const from = bar * STEPS_PER_BAR;
  const to = from + STEPS_PER_BAR;
  edit(() => {
    song.bars = Math.max(song.bars, bar + 2);
    for (const track of Object.values(song.tracks)) {
      const copies = track.notes.filter((n) => n.s >= from && n.s < to).map((n) => ({ ...n, s: n.s + STEPS_PER_BAR }));
      track.notes = track.notes.filter((n) => n.s < to || n.s >= to + STEPS_PER_BAR).concat(copies);
    }
  });
  goToBar(bar + 1);
});

/* ---------- Drawing ---------- */

function render() {
  const step = Math.floor(player.position()) % totalSteps(song);
  // Hold the view still while beats are being painted.
  if (player.playing && !painting) bar = Math.floor(step / STEPS_PER_BAR);
  const anySolo = IDS.some((id) => song.tracks[id].solo);
  $('name').textContent = song.name || t('untitled');
  $('bar').textContent = t('barOf', { bar: bar + 1, bars: song.bars });
  $('prev-bar').disabled = bar === 0;
  $('next-bar').disabled = bar >= song.bars - 1;
  $('undo').disabled = !undoStack.length;
  $('copy-bar').disabled = bar >= MAX_BARS - 1;
  if (document.activeElement !== $('bpm')) $('bpm').value = song.bpm;
  $('loop-bar').setAttribute('aria-pressed', looping());
  setIcon($('play'), player.playing ? 'stop' : 'play');
  $('play').setAttribute('aria-label', t(player.playing ? 'stop' : 'play'));

  for (const { id, el, pad, grid, cells } of rows) {
    grid.setAttribute('aria-label', t('beatsOf', { name: t(id) }));
    const track = song.tracks[id];
    const silent = anySolo ? !track.solo : track.mute;
    el.classList.toggle('silent', silent);
    el.classList.toggle('selected', id === selected);
    cells.forEach((cell, i) => {
      const at = bar * STEPS_PER_BAR + i;
      const here = track.notes.filter((n) => n.s === at);
      const text = here.map((n) => soundName(id, n.p)).join(', ');
      cell.classList.toggle('on', here.length > 0);
      cell.classList.toggle('held', !here.length && track.notes.some((n) => n.s < at && at < n.s + n.l));
      cell.classList.toggle('now', player.playing && at === step);
      if (cell.title !== text) cell.title = text;
      cell.setAttribute('aria-pressed', here.length > 0);
      cell.setAttribute('aria-label', `${t('beat', { n: i + 1 })}${text ? `: ${text}` : ''}`);
    });
    pad.classList.toggle('hit', player.playing && !silent && hasBeat(id, step));
  }
}

let lastStep = -1;
function animate() {
  const step = Math.floor(player.position());
  if (step !== lastStep || !player.playing) render();
  lastStep = step;
  if (player.playing) requestAnimationFrame(animate);
}

/* ---------- Studio ---------- */

$('studio').addEventListener('click', async () => {
  if (!globalThis.chrome?.runtime?.id) {
    window.open('editor.html', 'exention-studio'); // Running as the demo on the website.
    return;
  }
  // Reuse an open studio, so there is only ever one.
  const url = chrome.runtime.getURL('editor.html');
  const open = (await chrome.runtime.getContexts({ contextTypes: ['TAB'] }))
    .find((c) => c.documentUrl === url);
  if (open) {
    await chrome.tabs.update(open.tabId, { active: true });
    await chrome.windows?.update(open.windowId, { focused: true }); // Phones have no windows.
  } else {
    await chrome.tabs.create({ url });
  }
  window.close();
});

// Follow changes made in the studio while the popup is open.
window.addEventListener('storage', (e) => {
  if (e.key !== 'song' || painting) return;
  song = loadSaved();
  undoStack.length = 0;
  player.applyLevels();
  goToBar(bar);
});

// On the website the popup sits in a frame. There and on phones it follows the width it gets.
const embedded = window.top !== window;
document.body.classList.toggle('embedded', embedded);
document.body.classList.toggle('fluid', embedded || screen.width <= 600);
startI18n($('languages'), () => {
  song.name = songName(song.name);
  renderPicker();
  render();
});
renderPicker();
render();
