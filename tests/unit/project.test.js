import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '../..');
const read = (file) => readFileSync(resolve(root, file), 'utf8');
const manifest = JSON.parse(read('manifest.json'));

globalThis.location = { search: '' };
globalThis.localStorage = { getItem: () => null };
const { TEXT } = await import('../../i18n.js');

test('every language has the same texts and placeholders', () => {
  const keys = Object.keys(TEXT.en).sort();
  const placeholders = (text) => (String(text).match(/\{\w+\}/g) ?? []).sort();
  for (const [lang, texts] of Object.entries(TEXT)) {
    assert.deepEqual(Object.keys(texts).sort(), keys, `${lang} has missing or extra texts`);
    assert.equal(texts.notes.length, 12, `${lang} notes`);
    assert.equal(texts.drums.length, 9, `${lang} drums`);
    for (const key of keys) {
      assert.deepEqual(placeholders(texts[key]), placeholders(TEXT.en[key]), `${lang}.${key}`);
    }
  }
});

test('every text used by the app exists', () => {
  const source = ['popup.html', 'popup.js', 'editor.html', 'editor.js', 'song.js', 'thanks.html'].map(read).join('\n');
  const used = source.matchAll(/data-t(?:-label|-title)?="(\w+)"|\bt\('(\w+)'|setStatus\('(\w+)'/g);
  for (const [, a, b, c] of used) assert.ok((a ?? b ?? c) in TEXT.en, `Unknown text: ${a ?? b ?? c}`);
});

test('the extension asks for no permissions and cannot go online', () => {
  for (const key of ['permissions', 'optional_permissions', 'host_permissions', 'content_scripts']) {
    assert.equal(manifest[key], undefined, `${key} must not be added`);
  }
  assert.match(manifest.content_security_policy.extension_pages, /connect-src 'none'/);
});

test('versions match', () => {
  assert.equal(JSON.parse(read('package.json')).version, manifest.version);
  assert.ok(read('CHANGELOG.md').includes(`## ${manifest.version}`), 'CHANGELOG.md has no entry for this version');
});

test('the website download contains the current app', () => {
  const zip = resolve(root, 'site/EXENTION-Music-Studio.zip');
  const unzip = (...args) => execFileSync('unzip', args, { maxBuffer: 1e8 });
  const files = unzip('-Z1', zip).toString().trim().split('\n').filter((f) => !f.endsWith('/'));
  for (const needed of ['manifest.json', 'popup.html', 'editor.html', 'i18n.js', 'midi.js', 'background.js', 'thanks.html', 'thanks.css', 'thanks.js', 'vendor/lamejs.js']) {
    assert.ok(files.includes(`EXENTION-Music-Studio/${needed}`), `${needed} is not in the ZIP`);
  }
  for (const file of files) {
    const current = readFileSync(resolve(root, file.replace('EXENTION-Music-Studio/', '').replace(/^LICENSE\.txt$/, 'LICENSE')));
    assert.match(file, /\.(css|html|js|json|png|svg|txt|woff2)$/, 'Opera refuses other file types');
    assert.ok(unzip('-p', zip, file).equals(current), `${file} is out of date. Run: npm run build`);
  }
});

test('every rhythm and tuning has a name, and rhythms fit a bar', async () => {
  const { RHYTHMS, emptySong, fillRhythm } = await import('../../song.js');
  const { TUNINGS } = await import('../../instruments.js');
  for (const id of [...Object.keys(RHYTHMS), ...Object.keys(TUNINGS)]) assert.ok(id in TEXT.en, id);
  for (const id of Object.keys(RHYTHMS)) {
    const song = emptySong();
    fillRhythm(song, id);
    const { notes } = song.tracks.drum;
    assert.equal(new Set(notes.map((n) => `${n.s}:${n.p}`)).size, notes.length, `${id} has doubled beats`);
    assert.ok(notes.every((n) => n.p >= 0 && n.p < 9 && n.s < song.bars * 16), id);
    assert.ok(notes.some((n) => n.s >= (song.bars - 1) * 16), `${id} does not reach the last bar`);
  }
});

/** Reads a MIDI file back into absolute-time events. */
function readMidi(data) {
  const tracks = [];
  let at = 14;
  while (at < data.length) {
    assert.equal(String.fromCharCode(...data.slice(at, at + 4)), 'MTrk');
    const end = at + 8 + data.readUInt32BE(at + 4);
    at += 8;
    const variable = () => {
      let value = 0;
      let byte;
      do {
        byte = data[at++];
        value = (value << 7) | (byte & 127);
      } while (byte & 128);
      return value;
    };
    const events = [];
    let time = 0;
    while (at < end) {
      time += variable();
      const status = data[at++];
      if (status === 255) {
        const type = data[at++];
        const length = variable();
        events.push({ time, type, data: data.subarray(at, at + length) });
        at += length;
      } else {
        const length = status >> 4 === 12 ? 1 : 2;
        events.push({ time, status, data: [...data.subarray(at, at + length)] });
        at += length;
      }
    }
    assert.equal(at, end);
    assert.equal(events.at(-1).type, 47);
    tracks.push(events);
  }
  return tracks;
}

test('MIDI files hold the tempo, notes, swing and quarter tones', async () => {
  const { emptySong } = await import('../../song.js');
  const { encodeMidi } = await import('../../midi.js');
  const song = { ...emptySong(), name: 'Mahnı', bpm: 120, tuning: 'bayati', swing: 1 };
  song.tracks.qanun.notes = [{ s: 0, l: 4, p: 62, v: 1 }, { s: 200, l: 1, p: 62, v: 1 }, { s: 4, l: 2, p: 64, v: 0.5 }];
  song.tracks.drum.notes = [{ s: 1, l: 1, p: 1, v: 1 }];
  song.tracks.piano.notes = [{ s: 0, l: 1, p: 60, v: 1 }];
  song.tracks.piano.mute = true;
  const data = Buffer.from(await encodeMidi(song).arrayBuffer());
  assert.equal(data.subarray(0, 14).toString('hex'), '4d546864000000060001000301e0');
  const [head, qanun, drum] = readMidi(data);
  assert.equal(head[0].data.toString(), 'Mahnı');
  assert.equal(head.find((e) => e.type === 81).data.toString('hex'), '07a120');
  const on = (events) => events.filter((e) => e.status >> 4 === 9).map((e) => [e.time, e.status & 15, e.data[0]]);
  assert.deepEqual(on(qanun), [[0, 0, 62], [480, 3, 64]]); // The lowered E has its own channel.
  assert.ok(qanun.some((e) => e.status === 0xe3 && e.data[1] === 48));
  assert.deepEqual(qanun.filter((e) => e.status >> 4 === 8).map((e) => e.time), [480, 720]);
  assert.deepEqual(on(drum), [[180, 9, 38]]);
});

const toBuffer = (...bytes) => new Uint8Array(bytes.flat()).buffer;
const text = (s) => [...s].map((c) => c.charCodeAt(0));
const midiFile = (events, { division = [0, 96], extra = [] } = {}) =>
  toBuffer(text('MThd'), 0, 0, 0, 6, 0, 0, 0, 1, division, extra, text('MTrk'), 0, 0, 0, events.length, events);

test('a song survives being saved and opened as MIDI', async () => {
  const { demoSong, fillRhythm, cleanSong } = await import('../../song.js');
  const { encodeMidi, decodeMidi } = await import('../../midi.js');
  const list = (song, id) => song.tracks[id].notes.map((n) => `${n.s}:${n.l}:${n.p}`).sort();
  for (const swing of [0, 0.5, 1]) {
    const song = { ...cleanSong(demoSong()), swing, tuning: 'bayati' };
    fillRhythm(song, 'maqsum');
    song.tracks.qanun.notes.push({ s: 9, l: 3, p: 76, v: 0.6 });
    const { song: back, cut } = decodeMidi(await encodeMidi(song).arrayBuffer(), 'x');
    assert.equal(cut, false);
    for (const key of ['name', 'bpm', 'bars', 'tuning']) assert.equal(back[key], song[key], key);
    for (const id of Object.keys(song.tracks)) assert.deepEqual(list(back, id), list(song, id), `${id}, swing ${swing}`);
  }
});

test('MIDI files from other programs are understood', async () => {
  const { decodeMidi } = await import('../../midi.js');
  const { song, cut } = decodeMidi(midiFile([
    0, 0xff, 0x51, 3, 0x0a, 0x2c, 0x2b, // 90 beats a minute
    0, 0xf0, 2, 1, 0xf7, // A device message, to be skipped
    0, 0xc1, 33, // Bass guitar
    0, 0x91, 28, 127, // Too low for the guitar
    48, 28, 0, // Running status; strength 0 ends the note
    0, 0x99, 35, 100, 2, 0x89, 35, 0, // Kick, two ticks long
    22, 0x90, 60, 64, 25, 0x80, 60, 0, // Starts at tick 72, so on step 3
    0, 0xff, 0x2f, 0,
  ], { extra: [] }), 'My song');
  assert.equal(song.name, 'My song');
  assert.equal(song.bpm, 90);
  assert.equal(cut, false);
  assert.deepEqual(song.tracks.guitar.notes.map(({ s, l, p }) => [s, l, p]), [[0, 2, 40]]);
  assert.deepEqual(song.tracks.drum.notes.map(({ s, l, p }) => [s, l, p]), [[2, 1, 0]]);
  assert.deepEqual(song.tracks.piano.notes.map(({ s, l, p }) => [s, l, p]), [[3, 1, 60]]);

  // Tick 0 and bar 101: the second note does not fit.
  const long = decodeMidi(midiFile([0, 0x90, 60, 64, 24, 60, 0, 0x82, 0xac, 0, 60, 64, 24, 60, 0, 0, 0xff, 0x2f, 0]), 'x');
  assert.equal(long.cut, true);
  assert.equal(long.song.tracks.piano.notes.length, 1);
});

test('damaged MIDI files are refused, and never hang', async () => {
  const { decodeMidi, encodeMidi } = await import('../../midi.js');
  const { demoSong } = await import('../../song.js');
  const good = new Uint8Array(await encodeMidi(demoSong()).arrayBuffer());
  for (const bad of [toBuffer(text('MThd')), midiFile([0, 60, 60]), midiFile([0, 0xff, 0x2f, 0]), midiFile([0, 0x90, 60, 1], { division: [0xe7, 40] }), good.slice(0, 300).buffer]) {
    assert.throws(() => decodeMidi(bad, 'x'));
  }
  let seed = 1;
  const random = (n) => (seed = (seed * 48271) % 2147483647) % n;
  const started = Date.now();
  for (let i = 0; i < 2000; i++) {
    const broken = good.slice();
    for (let j = 0; j < 5; j++) broken[random(broken.length)] = random(256);
    try {
      const { song } = decodeMidi(broken.buffer, 'x');
      assert.ok(song.bars <= 64 && song.bpm >= 40 && song.bpm <= 240);
    } catch (err) {
      assert.ok(!(err instanceof assert.AssertionError), err);
    }
  }
  assert.ok(Date.now() - started < 20_000);
});
