// Mixing, live playback and export. A song looks like this:
// { name, bpm, bars, tuning, swing, room, echo, tracks: { qanun: { volume, mute, solo, notes: [{ s, l, p, v }] }, ... } }
// s = start step, l = length in steps, p = pitch, v = strength. One bar is 16 steps.
import { INSTRUMENTS, RATE, noteBuffer } from './instruments.js';
import { Mp3Encoder } from './vendor/lamejs.js';

export const STEPS_PER_BAR = 16;
export const totalSteps = (song) => song.bars * STEPS_PER_BAR;
export const stepSeconds = (song) => 60 / song.bpm / 4;
/** How late a step is played, in steps: swing delays every second one. */
export const swingDelay = (song, step) => (step % 2 ? song.swing * 0.5 : 0);
export function audible(song, id) {
  const anySolo = Object.values(song.tracks).some((t) => t.solo);
  return anySolo ? song.tracks[id].solo : !song.tracks[id].mute;
}

function roomImpulse() {
  const length = Math.round(RATE * 1.4);
  const buffer = new AudioBuffer({ length, sampleRate: RATE, numberOfChannels: 2 });
  for (let c = 0; c < 2; c++) {
    const data = buffer.getChannelData(c);
    let low = 0;
    for (let i = 0; i < length; i++) {
      low += (Math.random() * 2 - 1 - low) * 0.45;
      data[i] = low * Math.exp((-i / RATE) * 4.5);
    }
  }
  return buffer;
}
let impulse;

/** Builds the mixer: one channel per instrument, shared room and echo, safety limiter. */
function createMixer(ctx) {
  const limiter = new DynamicsCompressorNode(ctx, { threshold: -6, knee: 4, ratio: 12, attack: 0.003, release: 0.15 });
  const master = new GainNode(ctx, { gain: 0.8 });
  master.connect(limiter).connect(ctx.destination);
  impulse ??= roomImpulse();
  const room = new ConvolverNode(ctx, { buffer: impulse });
  const roomLevel = new GainNode(ctx, { gain: 0 });
  room.connect(roomLevel).connect(master);
  const echo = new DelayNode(ctx, { maxDelayTime: 2, delayTime: 0.4 });
  const echoLevel = new GainNode(ctx, { gain: 0 });
  echo.connect(new GainNode(ctx, { gain: 0.38 })).connect(echo);
  echo.connect(echoLevel).connect(master);

  const channels = {};
  for (const [id, inst] of Object.entries(INSTRUMENTS)) {
    const input = new GainNode(ctx);
    const pan = new StereoPannerNode(ctx, { pan: inst.pan });
    input.connect(pan).connect(master);
    pan.connect(new GainNode(ctx, { gain: inst.room })).connect(room);
    if (id !== 'drum') pan.connect(echo); // Echoing drums would blur the beat.
    channels[id] = input;
  }
  return {
    channels,
    applyLevels(song) {
      const set = (param, value) => param.setTargetAtTime(value, ctx.currentTime, 0.01);
      for (const [id, track] of Object.entries(song.tracks)) set(channels[id].gain, audible(song, id) ? track.volume : 0);
      set(roomLevel.gain, song.room * 2);
      set(echoLevel.gain, song.echo * 0.7);
      set(echo.delayTime, 3 * stepSeconds(song)); // In time with the song.
    },
  };
}

/** Plays one note. Without `length` it rings until the returned stop() is called. */
function playNote(ctx, output, id, { pitch, strength, tuning, when, length }) {
  const inst = INSTRUMENTS[id];
  const source = new AudioBufferSourceNode(ctx, { buffer: noteBuffer(id, pitch, tuning) });
  const gain = new GainNode(ctx, { gain: strength ** 1.5 * inst.gain });
  source.connect(gain).connect(output);
  source.start(when);
  const stop = (at, fade = inst.release) => {
    if (fade === null) return; // Drums always ring out.
    gain.gain.setTargetAtTime(0, at, fade / 4);
    source.stop(at + fade * 2);
  };
  if (length !== undefined) stop(when + length);
  return { source, stop };
}

/** A short click for the metronome, higher on the first beat of a bar. */
function playClick(ctx, step, when) {
  const source = new OscillatorNode(ctx, { frequency: step % STEPS_PER_BAR ? 1100 : 1650 });
  const gain = new GainNode(ctx, { gain: 0 });
  gain.gain.setValueAtTime(0.35, when);
  gain.gain.exponentialRampToValueAtTime(0.001, when + 0.05);
  source.connect(gain).connect(ctx.destination);
  source.start(when);
  source.stop(when + 0.06);
  return { source };
}

/** Starts every note of one step; notes of a guitar chord are strummed. */
function playStep(ctx, mixer, song, step, time, onVoice) {
  const when = time + swingDelay(song, step) * stepSeconds(song);
  for (const [id, track] of Object.entries(song.tracks)) {
    const notes = track.notes.filter((n) => n.s === step).sort((a, b) => a.p - b.p);
    notes.forEach((n, i) => {
      const delay = i * (INSTRUMENTS[id].strum ?? 0);
      const voice = playNote(ctx, mixer.channels[id], id, {
        pitch: n.p, strength: n.v, tuning: song.tuning, when: when + delay, length: n.l * stepSeconds(song),
      });
      onVoice?.(voice);
    });
  }
}

export class Player {
  constructor(getSong, onEnd) {
    this.getSong = getSong;
    this.onEnd = onEnd;
    this.playing = false;
    this.loop = true;
    this.metronome = false; // Only heard live, never exported.
    this.start = 0; // Step where playback begins.
    this.range = null; // Optional [from, to) steps to stay within.
    this.voices = new Set();
    this.marks = []; // Scheduled { step, time } pairs, used to draw the playhead.
  }

  bounds() {
    return this.range ?? [0, totalSteps(this.getSong())];
  }

  async ready() {
    if (!this.ctx) {
      this.ctx = new AudioContext({ sampleRate: RATE });
      this.mixer = createMixer(this.ctx);
    }
    this.mixer.applyLevels(this.getSong());
    await this.ctx.resume();
  }

  applyLevels() {
    this.mixer?.applyLevels(this.getSong());
  }

  track(voice) {
    this.voices.add(voice);
    voice.source.onended = () => this.voices.delete(voice);
    return voice;
  }

  async play() {
    if (this.playing) return;
    this.playing = true;
    await this.ready();
    if (!this.playing) return;
    const song = this.getSong();
    // Calculate all sounds first, so playback itself never stutters.
    for (const [id, track] of Object.entries(song.tracks)) {
      for (const n of track.notes) noteBuffer(id, n.p, song.tuning);
    }
    const [from, to] = this.bounds();
    this.step = this.start >= from && this.start < to ? this.start : from;
    this.nextTime = this.ctx.currentTime + 0.08;
    this.marks = [];
    this.timer = setInterval(() => this.schedule(), 25);
    this.schedule();
  }

  schedule() {
    const song = this.getSong();
    const [from, to] = this.bounds();
    while (this.nextTime < this.ctx.currentTime + 0.15) {
      if (this.step >= to) {
        if (!this.loop) {
          if (this.ctx.currentTime >= this.nextTime) {
            this.stop({ ring: true });
            this.start = from;
            this.onEnd();
          }
          return;
        }
        this.step = from;
      }
      playStep(this.ctx, this.mixer, song, this.step, this.nextTime, (v) => this.track(v));
      if (this.metronome && this.step % 4 === 0) this.track(playClick(this.ctx, this.step, this.nextTime));
      this.marks.push({ step: this.step, time: this.nextTime });
      if (this.marks.length > 64) this.marks.shift();
      this.nextTime += stepSeconds(song);
      this.step++;
    }
  }

  /** Current position in steps, with fractions. */
  position() {
    if (!this.playing || !this.marks.length) return this.start;
    const now = this.ctx.currentTime;
    const mark = this.marks.findLast((m) => m.time <= now);
    if (!mark) return this.marks[0].step;
    return mark.step + Math.min(1, (now - mark.time) / stepSeconds(this.getSong()));
  }

  stop({ ring = false } = {}) {
    clearInterval(this.timer);
    this.playing = false;
    if (ring || !this.ctx) return;
    for (const voice of this.voices) voice.source.stop(this.ctx.currentTime + 0.02);
  }

  seek(step) {
    const was = this.playing;
    if (was) this.stop();
    this.start = step;
    if (was) this.play();
  }

  /** Plays a note by hand. Returns a function that lets it go. */
  async touch(id, pitch, strength, length) {
    await this.ready();
    const now = this.ctx.currentTime;
    const voice = this.track(playNote(this.ctx, this.mixer.channels[id], id, {
      pitch, strength, tuning: this.getSong().tuning, when: now, length,
    }));
    return () => voice.stop(Math.max(this.ctx.currentTime, now + 0.05));
  }
}

/** Renders the whole song to a stereo AudioBuffer. */
export async function renderSong(song) {
  const duration = totalSteps(song) * stepSeconds(song) + 2.5 + song.echo * 3; // Lets the last notes and echoes fade.
  const ctx = new OfflineAudioContext(2, Math.ceil(duration * RATE), RATE);
  const mixer = createMixer(ctx);
  mixer.applyLevels(song);
  for (let step = 0; step < totalSteps(song); step++) {
    playStep(ctx, mixer, song, step, 0.05 + step * stepSeconds(song));
  }
  return ctx.startRendering();
}

function toInt16(data) {
  const out = new Int16Array(data.length);
  for (let i = 0; i < data.length; i++) out[i] = Math.max(-1, Math.min(1, data[i])) * 32767;
  return out;
}

export async function encodeMp3(buffer, onProgress) {
  const [left, right] = [0, 1].map((c) => toInt16(buffer.getChannelData(c)));
  const encoder = new Mp3Encoder(2, RATE, 192);
  const parts = [];
  const block = 1152;
  for (let i = 0, n = 0; i < left.length; i += block, n++) {
    parts.push(new Uint8Array(encoder.encodeBuffer(left.subarray(i, i + block), right.subarray(i, i + block))));
    if (n % 150 === 149) {
      onProgress(i / left.length);
      await new Promise((r) => setTimeout(r)); // Keep the page responsive.
    }
  }
  parts.push(new Uint8Array(encoder.flush()));
  return new Blob(parts, { type: 'audio/mpeg' });
}

export function encodeWav(buffer) {
  const [left, right] = [0, 1].map((c) => toInt16(buffer.getChannelData(c)));
  const view = new DataView(new ArrayBuffer(44 + left.length * 4));
  const text = (at, s) => [...s].forEach((ch, i) => view.setUint8(at + i, ch.charCodeAt(0)));
  text(0, 'RIFF');
  view.setUint32(4, view.byteLength - 8, true);
  text(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 2, true);
  view.setUint32(24, RATE, true);
  view.setUint32(28, RATE * 4, true);
  view.setUint16(32, 4, true);
  view.setUint16(34, 16, true);
  text(36, 'data');
  view.setUint32(40, left.length * 4, true);
  for (let i = 0; i < left.length; i++) {
    view.setInt16(44 + i * 4, left[i], true);
    view.setInt16(46 + i * 4, right[i], true);
  }
  return new Blob([view], { type: 'audio/wav' });
}
