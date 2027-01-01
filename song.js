// Creating, checking and demo content for songs.
import { INSTRUMENTS, TUNINGS } from './instruments.js';
import { t, songName } from './i18n.js';

export const IDS = Object.keys(INSTRUMENTS);

export function emptySong() {
  const tracks = {};
  for (const id of IDS) tracks[id] = { volume: 0.8, mute: false, solo: false, notes: [] };
  return { name: t('newSong'), bpm: 100, bars: 8, tuning: 'equal', tracks };
}

const number = (value, min, max, fallback) =>
  Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;

/** Turns anything loaded from disk into a valid song, or throws. */
export function cleanSong(data) {
  if (!data || typeof data !== 'object' || !data.tracks) throw new Error('Not a song');
  const song = emptySong();
  song.name = songName(String(data.name ?? song.name).slice(0, 80));
  song.bpm = Math.round(number(data.bpm, 40, 240, 100));
  song.bars = Math.round(number(data.bars, 1, 64, 8));
  if (Object.hasOwn(TUNINGS, data.tuning)) song.tuning = data.tuning;
  for (const id of IDS) {
    const from = data.tracks[id] ?? {};
    const pitches = new Set(INSTRUMENTS[id].rows.map((r) => r.pitch));
    song.tracks[id] = {
      volume: number(from.volume, 0, 1, 0.8),
      mute: Boolean(from.mute),
      solo: Boolean(from.solo),
      notes: (Array.isArray(from.notes) ? from.notes : [])
        .filter((n) => Number.isInteger(n?.s) && n.s >= 0 && pitches.has(n.p))
        .map((n) => ({ s: n.s, l: Math.round(number(n.l, 1, 1024, 1)), p: n.p, v: number(n.v, 0.1, 1, 0.8) })),
    };
  }
  return song;
}

/** A short original piece in Re hicaz that uses all four instruments. */
export function demoSong() {
  const song = emptySong();
  song.name = t('demoSong');
  song.bpm = 96;
  const add = (id, bar, list, v) => {
    for (const [s, l, ...pitches] of list) {
      for (const p of pitches) song.tracks[id].notes.push({ s: bar * 16 + s, l, p, v });
    }
  };
  const melody = [
    [[0, 4, 74], [4, 2, 75], [6, 2, 78], [8, 4, 79], [12, 2, 78], [14, 2, 75]],
    [[0, 2, 78], [2, 2, 75], [4, 8, 74], [12, 2, 72], [14, 2, 74]],
    [[0, 2, 79], [2, 2, 81], [4, 4, 82], [8, 2, 81], [10, 2, 79], [12, 2, 78], [14, 2, 79]],
    [[0, 2, 78], [2, 2, 75], [4, 2, 78], [6, 2, 75], [8, 8, 74]],
  ];
  const chords = [[50, 57, 62, 66], [50, 57, 62, 66], [43, 50, 55, 58], [50, 57, 62, 66]];
  const bass = [38, 38, 43, 38];
  for (let bar = 0; bar < 8; bar++) {
    const i = bar % 4;
    add('qanun', bar, melody[i], 0.85);
    add('guitar', bar, [[0, 6, ...chords[i]], [6, 4, ...chords[i].slice(1)], [12, 4, ...chords[i].slice(1)]], 0.65);
    add('piano', bar, [[0, 8, bass[i]], [8, 8, bass[i] + 7]], 0.7);
    if (bar >= 4) add('piano', bar, [[4, 4, chords[i][2] + 12, chords[i][3] + 12]], 0.45);
    add('drum', bar, [[0, 1, 0], [6, 1, 0], [8, 1, 0], [4, 1, 1], [12, 1, 1]], 0.85);
    add('drum', bar, [0, 2, 4, 6, 8, 10, 12].map((s) => [s, 1, 3]), 0.5);
    add('drum', bar, [[14, 1, 4]], 0.45);
  }
  add('drum', 0, [[0, 1, 8]], 0.5);
  return song;
}

/** The autosaved song, or the demo when there is none yet. */
export function loadSaved() {
  try {
    return cleanSong(JSON.parse(localStorage.getItem('song')));
  } catch {
    return demoSong();
  }
}
