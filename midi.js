// Standard MIDI files, for exchanging songs with other music programs, and MIDI keyboards.
import { INSTRUMENTS, TUNINGS } from './instruments.js';
import { STEPS_PER_BAR, totalSteps, audible, swingDelay } from './engine.js';
import { MAX_BARS, cleanSong, emptySong } from './song.js';

const TICKS = 480; // Per beat, so a step is 120.
const PROGRAMS = { qanun: 15, guitar: 24, piano: 0 }; // Dulcimer, nylon guitar, grand piano.
const CHANNELS = { qanun: 0, guitar: 1, piano: 2, drum: 9 };
const QUARTER_CHANNEL = 3; // Qanun notes that the tuning lowers by a quarter tone.
const DRUMS = [36, 38, 39, 42, 46, 45, 50, 51, 49];
// Our drum for each General MIDI drum from 35 to 64.
const DRUM_FROM = [0, 0, 1, 1, 2, 1, 5, 3, 5, 3, 5, 4, 6, 6, 8, 6, 7, 8, 7, 3, 8, 7, 8, 3, 7, 6, 5, 6, 6, 5];

const bytes = (value, count) => Array.from({ length: count }, (_, i) => (value >> (8 * (count - 1 - i))) & 255);
function variable(value) {
  const out = [value & 127];
  while ((value >>= 7)) out.unshift((value & 127) | 128);
  return out;
}
const textEvent = (type, text) => {
  const data = [...new TextEncoder().encode(text)];
  return [255, type, ...variable(data.length), ...data];
};
const chunk = (name, data) => [...new TextEncoder().encode(name), ...bytes(data.length, 4), ...data];

/** Turns [{ at, data }] into a track; notes that end come before notes that start. */
function track(events) {
  const ordered = events.map((e, i) => ({ ...e, i })).sort((a, b) => a.at - b.at || a.order - b.order || a.i - b.i);
  let last = 0;
  const data = [];
  for (const { at, data: event } of ordered) {
    data.push(...variable(at - last), ...event);
    last = at;
  }
  return chunk('MTrk', [...data, 0, 255, 47, 0]);
}

export function encodeMidi(song, trackName = (id) => id) {
  const tempo = Math.round(60_000_000 / song.bpm);
  const tracks = [track([
    { at: 0, order: 0, data: textEvent(3, song.name) },
    { at: 0, order: 0, data: [255, 81, 3, ...bytes(tempo, 3)] },
    { at: 0, order: 0, data: [255, 88, 4, 4, 2, 24, 8] },
  ])];
  for (const id of Object.keys(INSTRUMENTS)) {
    const { notes, volume } = song.tracks[id];
    const played = audible(song, id) ? notes.filter((n) => n.s < totalSteps(song)) : [];
    if (!played.length) continue;
    const lower = id === 'qanun' ? TUNINGS[song.tuning].lower : [];
    const events = [{ at: 0, order: 0, data: textEvent(3, trackName(id)) }];
    for (const channel of lower.length ? [CHANNELS[id], QUARTER_CHANNEL] : [CHANNELS[id]]) {
      if (id in PROGRAMS) events.push({ at: 0, order: 0, data: [192 | channel, PROGRAMS[id]] });
      events.push({ at: 0, order: 0, data: [176 | channel, 7, Math.round(volume * 127)] });
    }
    // Half a semitone down, with the usual bend range of two semitones.
    if (lower.length) events.push({ at: 0, order: 0, data: [224 | QUARTER_CHANNEL, 0, 48] });
    for (const n of played) {
      const quarter = lower.includes(n.p % 12);
      const channel = quarter ? QUARTER_CHANNEL : CHANNELS[id];
      const pitch = id === 'drum' ? DRUMS[n.p] : n.p;
      const at = Math.round((n.s + swingDelay(song, n.s)) * (TICKS / 4));
      events.push({ at, order: 2, data: [144 | channel, pitch, Math.max(1, Math.round(n.v * 127))] });
      events.push({ at: at + n.l * (TICKS / 4), order: 1, data: [128 | channel, pitch, 0] });
    }
    tracks.push(track(events));
  }
  const header = chunk('MThd', [...bytes(1, 2), ...bytes(tracks.length, 2), ...bytes(TICKS, 2)]);
  return new Blob([new Uint8Array([...header, ...tracks.flat()])], { type: 'audio/midi' });
}

/** The pitch on one of our instruments that is closest to a MIDI note, or undefined. */
export function fitPitch(id, pitch) {
  if (id === 'drum') return DRUM_FROM[pitch - 35];
  const { rows } = INSTRUMENTS[id];
  const [high, low] = [rows[0].pitch, rows.at(-1).pitch];
  while (pitch < low) pitch += 12;
  while (pitch > high) pitch -= 12;
  return pitch;
}

function instrumentFor(channel, program) {
  if (channel === 9) return 'drum';
  if (program >= 24 && program <= 39) return 'guitar'; // Guitars and basses.
  if (program === 15 || program === 46 || (program >= 104 && program <= 108)) return 'qanun'; // Dulcimer, harp, sitar, koto…
  return 'piano';
}

/** Reads all tracks into { division, tempo, name, notes, volumes }. Throws when the file is damaged. */
function readMidi(data) {
  const view = new DataView(data); // Throws by itself when read past the end.
  let at = 0;
  const byte = () => view.getUint8(at++);
  const variable = () => {
    let value = 0;
    for (let i = 0; i < 4; i++) {
      const b = byte();
      value = value * 128 + (b & 127);
      if (b < 128) return value;
    }
    throw new Error('Bad number');
  };
  const chunkName = () => {
    const name = String.fromCharCode(byte(), byte(), byte(), byte());
    const length = view.getUint32(at);
    at += 4;
    return { name, end: at + length };
  };

  const header = chunkName();
  const division = view.getUint16(at + 4);
  if (header.name !== 'MThd' || !division || division >= 0x8000) throw new Error('Not a supported MIDI file');
  at = header.end;

  const file = { division, tempo: null, name: '', notes: [], volumes: {} };
  while (at + 8 <= view.byteLength) {
    const { name, end } = chunkName();
    if (name !== 'MTrk') {
      at = end;
      continue;
    }
    const programs = {};
    const bends = {};
    const open = new Map(); // Notes that have started but not ended.
    let time = 0;
    let status = 0;
    while (at < end) {
      time += variable();
      if (view.getUint8(at) >= 128) status = byte();
      if (status === 255) {
        const type = byte();
        const length = variable();
        if (type === 81 && (!file.tempo || time < file.tempo.time)) {
          file.tempo = { time, perBeat: view.getUint32(at - 1) & 0xffffff };
        } else if (type === 3 && !file.name && !file.notes.length) {
          file.name = new TextDecoder().decode(new Uint8Array(data, at, length)).replace(/\p{Cc}/gu, '').trim();
        }
        at += length;
        if (type === 47) break;
      } else if (status >= 240) {
        const length = variable(); // Messages for one particular device are skipped.
        at += length;
      } else if (status >= 128) {
        const channel = status & 15;
        const kind = status >> 4;
        const a = byte();
        const b = kind === 12 || kind === 13 ? 0 : byte();
        const key = `${channel}:${a}`;
        if (kind === 8 || kind === 9) {
          const playing = open.get(key);
          if (playing) playing.end = time;
          open.delete(key);
          if (kind === 9 && b > 0) {
            const note = { start: time, end: time, pitch: a, strength: b / 127, channel, program: programs[channel] ?? 0, bend: bends[channel] };
            file.notes.push(note);
            open.set(key, note);
          }
        } else if (kind === 12) programs[channel] = a;
        else if (kind === 14) bends[channel] = b * 128 + a;
        else if (kind === 11 && a === 7) file.volumes[channel] ??= b / 127;
      } else throw new Error('Unexpected data');
    }
    at = end;
  }
  return file;
}

/** Turns a MIDI file into a song on our four instruments. `cut` tells whether it was too long. */
export function decodeMidi(data, fallbackName) {
  const file = readMidi(data);
  const perStep = file.division / 4;
  const song = emptySong();
  song.name = file.name || fallbackName;
  song.bpm = file.tempo?.perBeat ? 60_000_000 / file.tempo.perBeat : 120;
  const limit = MAX_BARS * STEPS_PER_BAR;
  // Exactly halfway goes to the earlier step, so our own songs with full swing come back unchanged.
  const snap = (ticks) => Math.max(0, Math.ceil(ticks / perStep - 0.5));
  const taken = new Set();
  const lowered = new Set();
  let last = 0;
  let cut = false;
  for (const n of file.notes) {
    const id = instrumentFor(n.channel, n.program);
    const s = snap(n.start);
    const p = fitPitch(id, n.pitch);
    if (s >= limit) cut = true;
    if (s >= limit || p === undefined || taken.has(`${id}:${s}:${p}`)) continue;
    taken.add(`${id}:${s}:${p}`);
    if (id === 'qanun' && n.bend === 48 * 128) lowered.add(p % 12); // As written by encodeMidi.
    const l = id === 'drum' ? 1 : Math.max(1, Math.round((n.end - n.start) / perStep));
    song.tracks[id].notes.push({ s, l, p, v: n.strength });
    song.tracks[id].volume = file.volumes[n.channel] || song.tracks[id].volume;
    last = Math.max(last, s);
  }
  if (!taken.size) throw new Error('No notes');
  song.bars = Math.floor(last / STEPS_PER_BAR) + 1;
  song.tuning = lowered.has(11) ? 'rast' : lowered.has(4) ? 'bayati' : 'equal';
  return { song: cleanSong(song), cut };
}

/**
 * Listens to every connected MIDI keyboard, also ones plugged in later.
 * onChange gets the names of the keyboards. Returns a function that stops listening.
 */
export async function connectKeyboards({ press, release, onChange }) {
  const access = await navigator.requestMIDIAccess();
  const down = new Set();
  const sustained = new Set(); // Let go while the pedal is down.
  let pedal = false;
  const listen = ({ data: [status, a, b] }) => {
    const kind = status >> 4;
    if (kind === 9 && b > 0) {
      if (sustained.delete(a)) release(a); // Struck again while it was ringing.
      down.add(a);
      press(a, b / 127);
    } else if (kind === 8 || kind === 9) {
      down.delete(a);
      if (pedal) sustained.add(a);
      else release(a);
    } else if (kind === 11 && a === 64) {
      pedal = b >= 64;
      if (!pedal) {
        sustained.forEach(release);
        sustained.clear();
      }
    }
  };
  const quiet = () => {
    [...down, ...sustained].forEach(release);
    down.clear();
    sustained.clear();
    pedal = false;
  };
  const inputs = () => [...access.inputs.values()].filter((input) => input.state === 'connected');
  const refresh = () => {
    for (const input of inputs()) input.onmidimessage = listen;
    onChange(inputs().map((input) => input.name));
  };
  access.onstatechange = ({ port }) => {
    if (port.type !== 'input') return;
    if (port.state === 'disconnected') quiet(); // Its keys can no longer be let go.
    refresh();
  };
  refresh();
  return () => {
    access.onstatechange = null;
    for (const input of access.inputs.values()) input.onmidimessage = null;
    quiet();
  };
}
