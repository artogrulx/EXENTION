// Saves a song as a standard MIDI file, so it can be opened in other music programs.
import { INSTRUMENTS, TUNINGS } from './instruments.js';
import { totalSteps, audible, swingDelay } from './engine.js';

const TICKS = 480; // Per beat, so a step is 120.
const PROGRAMS = { qanun: 15, guitar: 24, piano: 0 }; // Dulcimer, nylon guitar, grand piano.
const CHANNELS = { qanun: 0, guitar: 1, piano: 2, drum: 9 };
const QUARTER_CHANNEL = 3; // Qanun notes that the tuning lowers by a quarter tone.
const DRUMS = [36, 38, 39, 42, 46, 45, 50, 51, 49];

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
