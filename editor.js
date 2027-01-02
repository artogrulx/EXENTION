import { INSTRUMENTS, TUNINGS } from './instruments.js';
import { Player, STEPS_PER_BAR, totalSteps, renderSong, encodeMp3, encodeWav } from './engine.js';
import { t, soundName, songName, startI18n } from './i18n.js';
import { IDS, MAX_BARS, RHYTHMS, emptySong, cleanSong, fillRhythm, loadSaved } from './song.js';
import { encodeMidi, decodeMidi, fitPitch, connectKeyboards } from './midi.js';

const $ = (id) => document.getElementById(id);
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

/* ---------- Song, autosave, undo ---------- */

let song = loadSaved();
let selected = 'qanun';
let selection = new Set(); // Selected note objects of the current instrument.
const undoStack = [];
let redoStack = [];

function saveSong() {
  try {
    localStorage.setItem('song', JSON.stringify(song));
  } catch {
    setStatus('sFull', { isError: true });
  }
}

/** Call before changing the song, then changed() after. */
function remember(snapshot = JSON.stringify(song)) {
  undoStack.push(snapshot);
  if (undoStack.length > 100) undoStack.shift();
  redoStack = [];
}
function changed() {
  player.applyLevels();
  saveSong();
  refresh();
}
function travel(from, to) {
  if (!from.length) return;
  to.push(JSON.stringify(song));
  loadSong(JSON.parse(from.pop()));
}
function loadSong(next) {
  song = next;
  selection = new Set();
  changed();
}

const player = new Player(() => song, () => refresh());
const notes = () => song.tracks[selected].notes;
const TOOLS = ['pen', 'select', 'eraser'];
const EFFECTS = ['swing', 'room', 'echo'];
let clipboard = []; // Copied notes; their steps count from the first one.

let status = null; // Kept as a key, so the message follows a language change.
function setStatus(key, { isError = false, ...values } = {}) {
  status = { key, values };
  $('status').classList.toggle('error', isError);
  showStatus();
}
function showStatus() {
  $('status').textContent = status.key ? t(status.key, status.values) : '';
}

const touchScreen = window.matchMedia('(pointer: coarse)').matches;
setStatus(touchScreen ? 'hintTouch' : 'sWelcome');

/* ---------- Instrument lanes ---------- */

const lanes = {};
for (const id of IDS) {
  const inst = INSTRUMENTS[id];
  const el = document.createElement('div');
  el.className = 'lane';
  el.style.setProperty('--track', inst.color);
  el.innerHTML = `
    <div class="lane-head">
      <button class="lane-name"><svg><use href="icons.svg#${id}"/></svg><span data-t="${id}"></span></button>
      <button class="btn" data-a="mute" data-t="mute" data-t-title="muteTip"></button>
      <button class="btn" data-a="solo" data-t="solo" data-t-title="soloTip"></button>
      <input type="range" min="0" max="1" step="0.01" />
    </div>
    <canvas></canvas>`;
  const lane = {
    el, map: el.querySelector('canvas'), volume: el.querySelector('input'),
    mute: el.querySelector('[data-a=mute]'), solo: el.querySelector('[data-a=solo]'),
  };
  lanes[id] = lane;
  el.querySelector('.lane-name').addEventListener('click', () => select(id));
  for (const key of ['mute', 'solo']) {
    lane[key].addEventListener('click', () => {
      song.tracks[id][key] = !song.tracks[id][key];
      changed();
    });
  }
  lane.volume.addEventListener('input', () => {
    song.tracks[id].volume = Number(lane.volume.value);
    player.applyLevels();
    saveSong();
  });
  lane.map.addEventListener('click', (e) => {
    select(id);
    const step = Math.floor((e.offsetX / lane.map.clientWidth) * totalSteps(song));
    player.seek(step);
    scrollToStep(step);
    draw();
  });
  $('tracks').append(el);
}

function select(id) {
  selected = id;
  selection = new Set();
  refresh();
  const { rows, center } = INSTRUMENTS[id];
  const row = rows.findIndex((r) => r.pitch === center);
  roll.scrollTop = row < 0 ? 0 : row * ROW_H - roll.clientHeight / 2;
  draw();
}

/* ---------- Drawing ---------- */

const roll = $('roll');
const canvas = $('canvas');
const INK = '#171826'; // Text on top of an instrument colour.
const ROW_H = 20;
const KEY_W = 92;
const RULER_H = 24;
let stepW = 24;
const colors = {};

function readColors() {
  const css = getComputedStyle(document.documentElement);
  for (const name of ['bg', 'surface', 'raised', 'line', 'text', 'muted', 'accent']) {
    colors[name] = css.getPropertyValue(`--${name}`).trim();
  }
}

/** Sizes a canvas for the screen and returns a context that uses CSS pixels. */
function prepare(el, width, height) {
  const ratio = window.devicePixelRatio || 1;
  const w = Math.round(width * ratio);
  const h = Math.round(height * ratio);
  if (el.width !== w || el.height !== h) {
    el.width = w;
    el.height = h;
  }
  const g = el.getContext('2d');
  g.setTransform(ratio, 0, 0, ratio, 0, 0);
  g.clearRect(0, 0, width, height);
  return g;
}

function draw() {
  const { rows, color } = INSTRUMENTS[selected];
  const width = roll.clientWidth;
  const height = roll.clientHeight;
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  const g = prepare(canvas, width, height);
  const left = roll.scrollLeft;
  const top = roll.scrollTop;
  const steps = totalSteps(song);
  const x = (step) => KEY_W + step * stepW - left;
  const y = (row) => RULER_H + row * ROW_H - top;
  const end = Math.min(width, x(steps));
  const lowered = selected === 'qanun' ? TUNINGS[song.tuning].lower : [];
  g.font = '500 11px Geologica, system-ui, sans-serif';
  g.textBaseline = 'middle';

  const firstRow = Math.floor(top / ROW_H);
  const lastRow = Math.min(rows.length - 1, Math.floor((top + height) / ROW_H));
  for (let r = firstRow; r <= lastRow; r++) {
    g.fillStyle = rows[r].black ? colors.bg : colors.surface;
    g.fillRect(KEY_W, y(r), end - KEY_W, ROW_H);
    if (hover?.row === r) {
      g.fillStyle = colors.raised;
      g.fillRect(KEY_W, y(r), end - KEY_W, ROW_H);
    }
    g.fillStyle = colors.line;
    g.fillRect(KEY_W, y(r) + ROW_H - 1, end - KEY_W, rows[r].pitch % 12 === 0 && selected !== 'drum' ? 1.5 : 0.5);
  }
  for (let s = Math.max(0, Math.floor(left / stepW)); s <= steps && x(s) <= width; s++) {
    if (s % 4 && stepW < 14) continue;
    g.fillStyle = s % STEPS_PER_BAR === 0 ? colors.muted : colors.line;
    g.fillRect(x(s), RULER_H, s % 4 === 0 ? 1 : 0.5, Math.min(height, y(rows.length)) - RULER_H);
  }

  const head = player.position();
  const rowOf = new Map(rows.map((r, i) => [r.pitch, i]));
  const sounding = new Set();
  if (hover && !drag && tool === 'pen' && !hover.onNote && hover.step < steps) {
    // Shows where a click would put the next note.
    g.globalAlpha = 0.3;
    g.fillStyle = color;
    g.beginPath();
    const ghost = selected === 'drum' ? 1 : lastLength;
    g.roundRect(x(hover.step) + 1, y(hover.row) + 1, ghost * stepW - 2, ROW_H - 3, 4);
    g.fill();
    g.globalAlpha = 1;
  }
  for (const n of notes()) {
    if (n.s >= steps) continue;
    const nx = x(n.s);
    const ny = y(rowOf.get(n.p));
    const live = player.playing && head >= n.s && head < n.s + n.l;
    if (live) sounding.add(n.p);
    if (nx > width || nx + n.l * stepW < KEY_W || ny > height || ny < -ROW_H) continue;
    g.globalAlpha = 0.45 + n.v * 0.55;
    g.fillStyle = live ? colors.text : color;
    g.beginPath();
    g.roundRect(nx + 1, ny + 1, Math.max(4, n.l * stepW - 2), ROW_H - 3, 4);
    g.fill();
    g.globalAlpha = 1;
    if (selected !== 'drum' && n.l * stepW > 44) {
      g.fillStyle = INK;
      g.fillText(soundName(selected, n.p), nx + 7, ny + ROW_H / 2);
    }
    if (selection.has(n)) {
      g.strokeStyle = colors.text;
      g.lineWidth = 2;
      g.stroke();
    }
  }

  if (drag?.mode === 'box') {
    g.strokeStyle = colors.text;
    g.lineWidth = 1;
    g.setLineDash([4, 3]);
    g.strokeRect(x(drag.from.step), drag.from.y - top, (drag.to.step - drag.from.step) * stepW, drag.to.y - drag.from.y);
    g.setLineDash([]);
  }

  const headX = x(head);
  if (headX >= KEY_W) {
    g.fillStyle = colors.accent;
    g.fillRect(headX - 1, 0, 2, height);
  }

  // Keys and ruler stay on top while scrolling.
  for (let r = firstRow; r <= lastRow; r++) {
    const { pitch, black } = rows[r];
    const held = sounding.has(pitch) || [...heldKeys.values()].some((k) => k.pitch === pitch);
    const isDrum = selected === 'drum';
    g.fillStyle = held && !black ? color : isDrum ? colors.raised : colors.text;
    g.fillRect(0, y(r), KEY_W - 1, ROW_H - 1);
    if (black) {
      // Short black key with the white key showing at its tip, as on a real keyboard.
      g.fillStyle = held ? color : INK;
      g.fillRect(0, y(r) - 0.5, KEY_W - 26, ROW_H);
    }
    g.fillStyle = held ? INK : black || isDrum ? colors.text : INK;
    const quarter = lowered.includes(rows[r].pitch % 12) ? ' −¼' : '';
    g.fillText(soundName(selected, pitch) + quarter, 8, y(r) + ROW_H / 2);
  }
  g.fillStyle = colors.bg;
  g.fillRect(0, 0, width, RULER_H);
  g.fillStyle = colors.muted;
  for (let b = Math.max(0, Math.floor(left / stepW / STEPS_PER_BAR)); b < song.bars; b++) {
    const bx = x(b * STEPS_PER_BAR);
    if (bx > width) break;
    if (bx >= KEY_W - 1) g.fillText(String(b + 1), bx + 5, RULER_H / 2);
  }
  if (headX >= KEY_W) {
    g.fillStyle = colors.accent;
    g.fillRect(headX - 4, RULER_H - 8, 8, 8);
  }
  for (const id of IDS) drawLane(id);

  const at = Math.floor(player.position());
  $('position').textContent = `${Math.floor(at / STEPS_PER_BAR) + 1}.${Math.floor((at % STEPS_PER_BAR) / 4) + 1}`;
}

function drawLane(id) {
  const { map } = lanes[id];
  const { rows, color } = INSTRUMENTS[id];
  const width = map.clientWidth;
  const height = map.clientHeight;
  const g = prepare(map, width, height);
  const unit = width / totalSteps(song);
  g.fillStyle = colors.line;
  for (let b = 0; b <= song.bars; b++) g.fillRect(b * STEPS_PER_BAR * unit, 0, 1, height);
  const high = rows[0].pitch;
  const range = Math.max(1, rows.length - 1);
  g.fillStyle = color;
  for (const n of song.tracks[id].notes) {
    if (n.s < totalSteps(song)) {
      g.fillRect(n.s * unit, 7 + ((high - n.p) / range) * (height - 18), Math.max(2, n.l * unit - 1), 4);
    }
  }
  g.fillStyle = colors.accent;
  g.fillRect(player.position() * unit, 0, 2, height);
}

function scrollToStep(step) {
  const at = step * stepW;
  const view = roll.clientWidth - KEY_W;
  if (at < roll.scrollLeft || at > roll.scrollLeft + view - stepW) roll.scrollLeft = at;
}

function refresh() {
  const anySolo = IDS.some((id) => song.tracks[id].solo);
  for (const id of IDS) {
    const track = song.tracks[id];
    lanes[id].el.classList.toggle('selected', id === selected);
    lanes[id].el.classList.toggle('silent', anySolo ? !track.solo : track.mute);
    lanes[id].mute.setAttribute('aria-pressed', track.mute);
    lanes[id].solo.setAttribute('aria-pressed', track.solo);
    lanes[id].volume.value = track.volume;
    lanes[id].volume.setAttribute('aria-label', t('volumeOf', { name: t(id) }));
  }
  for (const key of ['name', 'bpm', 'bars', 'tuning']) {
    if (document.activeElement !== $(key) || key === 'tuning') $(key).value = song[key];
  }
  $('current').textContent = t(selected);
  $('chord-box').hidden = selected === 'drum';
  $('tuning-box').hidden = selected !== 'qanun';
  $('undo').disabled = !undoStack.length;
  $('redo').disabled = !redoStack.length;
  $('clear').disabled = !notes().length;
  $('play').querySelector('span').textContent = t(player.playing ? 'stop' : 'play');
  $('play').querySelector('use').setAttribute('href', `icons.svg#${player.playing ? 'stop' : 'play'}`);
  $('current').style.color = INSTRUMENTS[selected].color;
  for (const id of TOOLS) $(id).setAttribute('aria-pressed', tool === id);
  for (const id of EFFECTS) $(id).value = song[id];
  for (const id of ['copy', 'duplicate']) $(id).disabled = !selection.size;
  $('paste').disabled = !clipboard.length;
  $('keys').setAttribute('aria-pressed', Boolean(disconnect));
  $('metronome').setAttribute('aria-pressed', player.metronome);
  $('record').setAttribute('aria-pressed', recording);
  $('loop').setAttribute('aria-pressed', player.loop);
  $('space').style.width = `${KEY_W + totalSteps(song) * stepW}px`;
  $('space').style.height = `${RULER_H + INSTRUMENTS[selected].rows.length * ROW_H}px`;
  draw();
}

function animate() {
  if (!player.playing) return;
  scrollToStep(player.position());
  draw();
  requestAnimationFrame(animate);
}

/* ---------- Mouse, pen and touch ---------- */

let tool = 'pen'; // pen, select or eraser.
let drag = null;
let hover = null; // Cell under the pointer: { row, step, onNote }.
let lastLength = 2;

function locate(e) {
  const box = canvas.getBoundingClientRect();
  const cx = e.clientX - box.left;
  const cy = e.clientY - box.top;
  const { rows } = INSTRUMENTS[selected];
  const step = (cx - KEY_W + roll.scrollLeft) / stepW;
  const row = Math.floor((cy - RULER_H + roll.scrollTop) / ROW_H);
  return { cx, cy, step, row, y: cy + roll.scrollTop, pitch: rows[row]?.pitch };
}
const noteAt = ({ step, pitch }) =>
  notes().findLast((n) => n.p === pitch && step >= n.s && step < n.s + n.l);

const preview = (pitch) => player.touch(selected, pitch, Number($('strength').value), 0.35);

function erase(note) {
  song.tracks[selected].notes = notes().filter((n) => n !== note);
  selection.delete(note);
}

canvas.addEventListener('pointerdown', async (e) => {
  if (drag) return;
  const at = locate(e);
  if (at.pitch === undefined && at.cy >= RULER_H) return;
  canvas.setPointerCapture(e.pointerId);

  if (at.cy < RULER_H) {
    if (at.cx >= KEY_W) player.seek(clamp(Math.floor(at.step), 0, totalSteps(song) - 1));
    draw();
    return;
  }
  if (at.cx < KEY_W) {
    pressKey('pointer', at.pitch);
    return;
  }
  const before = JSON.stringify(song);
  const hit = noteAt(at);
  if (tool === 'eraser' || e.button === 2) {
    drag = { mode: 'erase', before };
    if (hit) erase(hit);
    draw();
    return;
  }
  if (e.button !== 0) return;
  if (e.shiftKey && hit) {
    if (!selection.delete(hit)) selection.add(hit);
    refresh();
    return;
  }
  if (!hit && (tool === 'select' || e.shiftKey)) {
    drag = { mode: 'box', before, from: at, to: at, kept: e.shiftKey ? [...selection] : [] };
    selection = new Set(drag.kept);
    draw();
    return;
  }
  if (hit) {
    if (!selection.has(hit)) selection = new Set([hit]);
    $('strength').value = hit.v;
    const edge = (hit.s + hit.l - at.step) * stepW;
    const resize = edge < Math.min(e.pointerType === 'touch' ? 18 : 8, (hit.l * stepW) / 3);
    drag = { mode: resize ? 'resize' : 'move', before, from: at, last: hit.p, hit, origin: [...selection].map((n) => ({ n, ...n })) };
    preview(hit.p);
  } else {
    // A finger scrolls the notes when it moves, and adds one when it does not.
    if (e.pointerType === 'touch') drag = { mode: 'pan', before, from: at, left: roll.scrollLeft, top: roll.scrollTop };
    else if (addNotes(at)) drag = { mode: 'draw', before, from: at };
  }
  draw();
});

/** Puts a note or chord where the pointer is. Returns false past the end of the song. */
function addNotes(at) {
  const start = Math.floor(at.step);
  if (start >= totalSteps(song)) return false;
  const pitches = new Set(INSTRUMENTS[selected].rows.map((r) => r.pitch));
  const shape = selected === 'drum' ? [0] : $('chord').value.split(',').map(Number);
  const added = shape.map((i) => at.pitch + i).filter((p) => pitches.has(p)).map((p) => ({
    s: start, l: selected === 'drum' ? 1 : Math.min(lastLength, totalSteps(song) - start), p, v: Number($('strength').value),
  }));
  // Placing a chord over an existing note replaces it instead of doubling it.
  song.tracks[selected].notes = notes().filter((n) => !added.some((a) => a.p === n.p && a.s === n.s)).concat(added);
  selection = new Set(added);
  added.forEach((n) => preview(n.p));
  return true;
}

canvas.addEventListener('pointermove', (e) => {
  const at = locate(e);
  if (!drag) {
    const hit = at.cx >= KEY_W && at.cy >= RULER_H && noteAt(at);
    const nearEdge = hit && (hit.s + hit.l - at.step) * stepW < Math.min(8, (hit.l * stepW) / 3);
    canvas.style.cursor = at.cx < KEY_W || at.cy < RULER_H ? 'pointer'
      : !hit ? 'crosshair' : tool === 'eraser' ? 'not-allowed' : nearEdge ? 'ew-resize' : 'move';
    const inGrid = at.cx >= KEY_W && at.cy >= RULER_H && at.pitch !== undefined;
    const next = inGrid ? { row: at.row, step: Math.floor(at.step), onNote: Boolean(hit) } : null;
    if (JSON.stringify(next) !== JSON.stringify(hover)) {
      hover = next;
      draw();
    }
    return;
  }
  const steps = totalSteps(song);
  if (drag.mode === 'pan') {
    const [dx, dy] = [at.cx - drag.from.cx, at.cy - drag.from.cy];
    drag.moved ||= Math.hypot(dx, dy) > 8;
    if (drag.moved) roll.scrollTo(drag.left - dx, drag.top - dy);
    return;
  }
  if (drag.mode === 'box') {
    drag.to = at;
    const { rows } = INSTRUMENTS[selected];
    const [left, right] = [drag.from.step, at.step].sort((a, b) => a - b);
    const [first, last] = [drag.from.row, at.row].sort((a, b) => a - b);
    const pitches = new Set(rows.slice(Math.max(0, first), Math.max(0, last + 1)).map((r) => r.pitch));
    selection = new Set([...drag.kept, ...notes().filter((n) => n.s < right && n.s + n.l > left && pitches.has(n.p))]);
  } else if (drag.mode === 'erase') {
    const hit = at.cx >= KEY_W && noteAt(at);
    if (hit) erase(hit);
  } else if (drag.mode === 'draw') {
    // Keep the default length until the pointer really moves.
    if (selected === 'drum' || Math.abs(at.cx - drag.from.cx) < 5) return;
    for (const n of selection) n.l = clamp(Math.ceil(at.step) - n.s, 1, steps - n.s);
  } else if (drag.mode === 'resize') {
    const by = Math.round(at.step - drag.from.step);
    for (const o of drag.origin) o.n.l = clamp(o.l + by, 1, Math.max(1, steps - o.s));
  } else {
    const { rows } = INSTRUMENTS[selected];
    const index = (p) => rows.findIndex((r) => r.pitch === p);
    const min = (list) => Math.min(...list);
    const max = (list) => Math.max(...list);
    const starts = drag.origin.map((o) => o.s);
    const lines = drag.origin.map((o) => index(o.p));
    const dx = clamp(Math.round(at.step - drag.from.step), -min(starts), Math.max(0, steps - 1 - max(starts)));
    const dy = clamp(at.row - drag.from.row, -min(lines), rows.length - 1 - max(lines));
    drag.origin.forEach((o, i) => {
      o.n.s = o.s + dx;
      o.n.p = rows[lines[i] + dy].pitch;
    });
    if (drag.hit.p !== drag.last) {
      drag.last = drag.hit.p;
      preview(drag.hit.p);
    }
  }
  draw();
});

function endDrag(e) {
  releaseKey('pointer');
  if (!drag) return;
  const { before, mode, moved, from } = drag;
  drag = null;
  if (mode === 'pan' && !moved && e.type === 'pointerup') addNotes(from);
  if (['draw', 'move', 'resize'].includes(mode) && selected !== 'drum') lastLength = [...selection][0]?.l ?? lastLength;
  hover = null;
  if (before === JSON.stringify(song)) return refresh();
  remember(before);
  changed();
}
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);
canvas.addEventListener('pointerleave', () => {
  hover = null;
  draw();
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

/* ---------- Playing and recording with the computer keyboard ---------- */

const PIANO_KEYS = ['KeyA', 'KeyW', 'KeyS', 'KeyE', 'KeyD', 'KeyF', 'KeyT', 'KeyG', 'KeyY', 'KeyH', 'KeyU', 'KeyJ', 'KeyK', 'KeyO', 'KeyL'];
const DRUM_KEYS = ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ', 'KeyK', 'KeyL'];
const heldKeys = new Map(); // key -> { pitch, release, step, instrument }
let octave = 5;
let recording = false;

function pressKey(key, pitch, strength = Number($('strength').value)) {
  if (heldKeys.has(key) || !INSTRUMENTS[selected].rows.some((r) => r.pitch === pitch)) return;
  const steps = totalSteps(song);
  heldKeys.set(key, {
    pitch, strength, instrument: selected,
    step: recording && player.playing ? Math.round(player.position()) % steps : null,
    release: player.touch(selected, pitch, strength),
  });
  draw();
}

function releaseKey(key) {
  const held = heldKeys.get(key);
  if (!held) return;
  heldKeys.delete(key);
  held.release.then((release) => release());
  if (held.step !== null) {
    const steps = totalSteps(song);
    const length = Math.round(player.position()) - held.step;
    const note = {
      s: held.step, p: held.pitch, v: held.strength,
      // A negative length means the song looped while the key was down.
      l: held.instrument === 'drum' ? 1 : length < 0 ? Math.max(1, steps - held.step) : Math.max(1, length),
    };
    remember();
    const track = song.tracks[held.instrument];
    track.notes = track.notes.filter((n) => n.s !== note.s || n.p !== note.p).concat(note);
    changed();
  }
  draw();
}

document.addEventListener('keydown', (e) => {
  const typing = e.target.matches('input:not([type=range]), select');
  const mod = e.ctrlKey || e.metaKey;
  if (mod && !typing && (e.code === 'KeyZ' || e.code === 'KeyY')) {
    e.preventDefault();
    if (e.code === 'KeyY' || e.shiftKey) travel(redoStack, undoStack);
    else travel(undoStack, redoStack);
    return;
  }
  if (mod && !typing && e.code === 'KeyA') {
    e.preventDefault();
    selection = new Set(notes());
    return refresh();
  }
  const edit = { KeyC: copy, KeyX: cut, KeyV: paste, KeyD: duplicate }[e.code];
  if (mod && !typing && edit) {
    e.preventDefault();
    edit();
    return;
  }
  if (typing || mod || e.altKey) return;
  if (e.code === 'Space') {
    if (e.target.matches('button')) return; // Let the focused button work normally.
    e.preventDefault();
    if (!e.repeat) togglePlay();
  } else if ((e.code === 'Delete' || e.code === 'Backspace') && selection.size) {
    e.preventDefault();
    removeSelected();
  } else if (e.code.startsWith('Arrow') && e.target === canvas && selection.size) {
    e.preventDefault();
    nudge(e.code, e.shiftKey ? 12 : 1);
  } else if (!e.repeat && (e.code === 'KeyZ' || e.code === 'KeyX')) {
    octave = clamp(octave + (e.code === 'KeyX' ? 1 : -1), 2, 7);
    setStatus('sOctave', { n: octave - 1 });
  } else if (!e.repeat) {
    const index = (selected === 'drum' ? DRUM_KEYS : PIANO_KEYS).indexOf(e.code);
    if (index >= 0) pressKey(e.code, selected === 'drum' ? index : octave * 12 + index);
  }
});
document.addEventListener('keyup', (e) => releaseKey(e.code));
window.addEventListener('blur', () => [...heldKeys.keys()].forEach(releaseKey));

function removeSelected() {
  remember();
  song.tracks[selected].notes = notes().filter((n) => !selection.has(n));
  selection = new Set();
  changed();
}

/* ---------- Copy and paste ---------- */

/** Adds copied notes from a step on, making the song longer if they need it. */
function place(list, from) {
  const pitches = new Set(INSTRUMENTS[selected].rows.map((r) => r.pitch));
  const added = list.filter((n) => pitches.has(n.p) && from + n.s < MAX_BARS * STEPS_PER_BAR).map((n) => ({ ...n, s: from + n.s }));
  if (!added.length) {
    setStatus('sNoPaste', { isError: true });
    return;
  }
  remember();
  const last = Math.max(...added.map((n) => n.s));
  song.bars = Math.max(song.bars, Math.floor(last / STEPS_PER_BAR) + 1);
  const taken = new Set(added.map((n) => `${n.s}:${n.p}`));
  song.tracks[selected].notes = notes().filter((n) => !taken.has(`${n.s}:${n.p}`)).concat(added);
  selection = new Set(added);
  changed();
  setStatus('sPasted', { n: added.length });
  scrollToStep(from);
}
/** The selected notes with steps counted from the first one. */
function lifted() {
  const first = Math.min(...[...selection].map((n) => n.s));
  return { first, list: [...selection].map((n) => ({ ...n, s: n.s - first })) };
}
function copy() {
  if (!selection.size) return;
  clipboard = lifted().list;
  setStatus('sCopied', { n: clipboard.length });
  refresh();
}
function cut() {
  if (!selection.size) return;
  copy();
  removeSelected();
}
function paste() {
  if (clipboard.length) place(clipboard, Math.floor(player.position()) % totalSteps(song));
}
function duplicate() {
  if (!selection.size) return;
  const { first, list } = lifted();
  const span = Math.max(...list.map((n) => n.s + n.l));
  // Longer phrases repeat on a whole beat, so the copy stays in time.
  place(list, first + (span < 4 ? span : Math.ceil(span / 4) * 4));
}
for (const [id, action] of Object.entries({ copy, paste, duplicate })) $(id).addEventListener('click', action);

/** Arrow keys move the selected notes; with Shift, up and down move an octave. */
function nudge(code, jump) {
  const { rows } = INSTRUMENTS[selected];
  const dx = { ArrowLeft: -1, ArrowRight: 1 }[code] ?? 0;
  const dp = (selected === 'drum' ? 1 : jump) * ({ ArrowUp: 1, ArrowDown: -1 }[code] ?? 0);
  const fits = [...selection].every((n) =>
    n.s + dx >= 0 && n.s + dx < totalSteps(song) && rows.some((r) => r.pitch === n.p + dp));
  if (!fits) return;
  remember();
  for (const n of selection) {
    n.s += dx;
    n.p += dp;
  }
  if (dp) preview([...selection][0].p);
  changed();
}

/* ---------- MIDI keyboard ---------- */

let disconnect = null;
$('keys').addEventListener('click', async () => {
  $('keys').blur(); // So Space plays the song instead of pressing this button again.
  if (disconnect) {
    disconnect();
    disconnect = null;
    setStatus('sKeysOff');
    refresh();
    return;
  }
  if (!navigator.requestMIDIAccess) {
    setStatus('sNoMidi', { isError: true });
    return;
  }
  $('keys').disabled = true;
  try {
    await player.ready(); // The first note should not have to wait for the sound to start.
    disconnect = await connectKeyboards({
      press: (note, strength) => pressKey(`midi${note}`, fitPitch(selected, note), Math.max(0.1, strength)),
      release: (note) => releaseKey(`midi${note}`),
      onChange: (names) => (names.length ? setStatus('sKeys', { name: names.join(', ') }) : setStatus('sNoKeys')),
    });
  } catch (err) {
    console.warn(err);
    const denied = ['NotAllowedError', 'SecurityError'].includes(err.name);
    setStatus(denied ? 'sKeysDenied' : 'sNoMidi', { isError: true });
  }
  $('keys').disabled = false;
  refresh();
});

/* ---------- Toolbar ---------- */

async function togglePlay() {
  if (player.playing) {
    player.start = Math.floor(player.position()) % totalSteps(song);
    recording = false;
    player.stop();
  } else {
    await player.play();
    animate();
  }
  refresh();
}

$('play').addEventListener('click', togglePlay);
$('rewind').addEventListener('click', () => {
  player.seek(0);
  roll.scrollLeft = 0;
  draw();
});
$('record').addEventListener('click', async () => {
  recording = !recording;
  $('record').blur(); // So the keyboard plays notes right away.
  if (recording) setStatus('sRecording');
  else setStatus(null);
  if (recording && !player.playing) await togglePlay();
  refresh();
});
$('more').addEventListener('click', () => {
  const open = $('extras').classList.toggle('open');
  $('more').setAttribute('aria-expanded', open);
});
$('loop').addEventListener('click', () => {
  player.loop = !player.loop;
  refresh();
});
for (const id of TOOLS) {
  $(id).addEventListener('click', () => {
    tool = id;
    if (id === 'select') setStatus('sSelect');
    refresh();
  });
}
$('undo').addEventListener('click', () => travel(undoStack, redoStack));
$('redo').addEventListener('click', () => travel(redoStack, undoStack));
$('clear').addEventListener('click', () => {
  remember();
  song.tracks[selected].notes = [];
  selection = new Set();
  changed();
});

$('name').addEventListener('input', () => {
  song.name = $('name').value;
  saveSong();
});
for (const id of ['bpm', 'bars']) {
  $(id).addEventListener('change', () => {
    const input = $(id);
    const value = Math.round(clamp(Number(input.value) || song[id], Number(input.min), Number(input.max)));
    input.value = value;
    if (value === song[id]) return;
    remember();
    song[id] = value;
    if (player.start >= totalSteps(song)) player.start = 0;
    changed();
  });
}
for (const [list, ids] of [['tuning', Object.keys(TUNINGS)], ['rhythm', Object.keys(RHYTHMS)]]) {
  for (const id of ids) {
    const option = new Option('', id);
    option.dataset.t = id;
    $(list).append(option);
  }
}
$('rhythm').addEventListener('change', () => {
  const rhythm = $('rhythm').value;
  $('rhythm').value = '';
  remember();
  fillRhythm(song, rhythm);
  select('drum');
  changed();
  setStatus('sRhythm', { name: t(rhythm) });
});
for (const id of EFFECTS) {
  let before = null; // One undo step for the whole drag.
  $(id).addEventListener('input', () => {
    before ??= JSON.stringify(song);
    song[id] = Number($(id).value);
    player.applyLevels();
  });
  $(id).addEventListener('change', () => {
    if (before) remember(before);
    before = null;
    changed();
  });
}
$('metronome').addEventListener('click', () => {
  player.metronome = !player.metronome;
  refresh();
});
let taps = [];
$('tap').addEventListener('pointerdown', tapTempo); // The press itself, not its release, keeps time.
$('tap').addEventListener('click', (e) => {
  if (e.detail === 0) tapTempo(e);
});
function tapTempo({ timeStamp }) {
  if (timeStamp - taps.at(-1) > 2000) taps = [];
  taps = [...taps, timeStamp].slice(-8);
  if (taps.length < 2) return;
  const bpm = clamp(Math.round((60000 * (taps.length - 1)) / (timeStamp - taps[0])), 40, 240);
  if (taps.length === 2) remember();
  song.bpm = bpm;
  changed();
  setStatus('sTap', { n: bpm });
}
$('tuning').addEventListener('change', () => {
  remember();
  song.tuning = $('tuning').value;
  changed();
});
$('strength').addEventListener('change', () => {
  if (!selection.size) return;
  remember();
  for (const n of selection) n.v = Number($('strength').value);
  changed();
});
$('zoom').addEventListener('input', () => {
  const at = roll.scrollLeft / stepW;
  stepW = Number($('zoom').value);
  refresh();
  roll.scrollLeft = at * stepW;
});

/* ---------- Files ---------- */

const fileName = (ext) => `${song.name.trim().replace(/[\\/:*?"<>|]/g, '-') || t('file')}.${ext}`;
function download(blob, name) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
}

$('new').addEventListener('click', () => {
  remember();
  player.seek(0);
  loadSong(emptySong());
  setStatus('sNew');
});
$('save').addEventListener('click', () => {
  download(new Blob([JSON.stringify(song)], { type: 'application/json' }), fileName('json'));
  setStatus('sSaved');
});
$('open').addEventListener('click', () => $('file').click());
$('file').addEventListener('change', async () => {
  const [file] = $('file').files;
  $('file').value = '';
  if (!file) return;
  try {
    const data = await file.arrayBuffer();
    const isMidi = new TextDecoder().decode(data.slice(0, 4)) === 'MThd';
    const { song: next, cut } = isMidi
      ? decodeMidi(data, file.name.replace(/\.midi?$/i, ''))
      : { song: cleanSong(JSON.parse(new TextDecoder().decode(data))) };
    remember();
    player.seek(0);
    loadSong(next);
    setStatus(cut ? 'sCut' : isMidi ? 'sOpenedMidi' : 'sOpened', { name: next.name });
  } catch (err) {
    console.warn(err);
    setStatus('sBadFile', { isError: true });
  }
});

const exportButtons = ['mp3', 'wav'].map($);
function isEmpty() {
  const empty = !IDS.some((id) => song.tracks[id].notes.some((n) => n.s < totalSteps(song)));
  if (empty) setStatus('sEmpty', { isError: true });
  return empty;
}
async function exportSong(make, done) {
  if (isEmpty()) return;
  exportButtons.forEach((b) => { b.disabled = true; });
  setStatus('sPreparing');
  try {
    await done(await make(await renderSong(song)));
  } catch (err) {
    console.warn(err);
    setStatus('sFailed', { isError: true });
  }
  exportButtons.forEach((b) => { b.disabled = false; });
}
const toMp3 = (buffer) => encodeMp3(buffer, (p) => setStatus('sMp3Progress', { n: Math.round(p * 100) }));

$('mp3').addEventListener('click', () => exportSong(toMp3, (blob) => {
  download(blob, fileName('mp3'));
  setStatus('sMp3');
}));
$('wav').addEventListener('click', () => exportSong(encodeWav, (blob) => {
  download(blob, fileName('wav'));
  setStatus('sWav');
}));

$('midi').addEventListener('click', () => {
  if (isEmpty()) return;
  download(encodeMidi(song, (id) => t(id)), fileName('mid'));
  setStatus('sMidi');
});

/* ---------- Start ---------- */

startI18n($('languages'), () => {
  song.name = songName(song.name);
  showStatus();
  refresh();
});
readColors();
document.fonts.load('500 11px Geologica', 'Aə♯Я').then(draw); // Canvas text does not wait for the font.
// Beats edited in the popup show up here right away.
window.addEventListener('storage', (e) => {
  if (e.key !== 'song' || !e.newValue || drag) return;
  remember();
  song = loadSaved();
  selection = new Set();
  player.applyLevels();
  refresh();
});
roll.addEventListener('scroll', draw);
new ResizeObserver(draw).observe(roll);
select('qanun');
