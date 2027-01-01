// The four instruments. Every sound is calculated here, so no samples are needed.
export const RATE = 44100;

export const NAMES = ['Do', 'Do♯', 'Re', 'Mi♭', 'Mi', 'Fa', 'Fa♯', 'Sol', 'Sol♯', 'La', 'Si♭', 'Si'];
const BLACK = new Set([1, 3, 6, 8, 10]);
const pitchRows = (low, high) =>
  Array.from({ length: high - low + 1 }, (_, i) => {
    const pitch = high - i;
    return {
      pitch,
      label: `${NAMES[pitch % 12]} ${Math.floor(pitch / 12) - 1}`,
      black: BLACK.has(pitch % 12),
    };
  });

const DRUMS = ['Kik', 'Snare', 'Çırtma', 'Hi-hat bağlı', 'Hi-hat açıq', 'Tom alçaq', 'Tom yüksək', 'Ride', 'Crash'];

export const INSTRUMENTS = {
  qanun: { name: 'Qanun', color: '#f0b03c', rows: pitchRows(45, 88), center: 69, gain: 0.5, pan: -0.25, release: 0.5, room: 0.28 },
  guitar: { name: 'Gitara', color: '#8fc98b', rows: pitchRows(40, 84), center: 60, gain: 0.6, pan: 0.25, release: 0.3, room: 0.22, strum: 0.018 },
  drum: {
    name: 'Baraban', color: '#ec6a52', gain: 0.75, pan: 0, release: null, room: 0.08,
    rows: DRUMS.map((label, pitch) => ({ pitch, label, black: false })).reverse(),
  },
  piano: { name: 'Piano', color: '#79a8f2', rows: pitchRows(28, 96), center: 64, gain: 0.5, pan: 0, release: 0.18, room: 0.2 },
};

// Qanun tunings: pitch classes played a quarter tone lower, like lowering a mandal.
export const TUNINGS = {
  equal: { name: 'Adi (12 yarımton)', lower: [] },
  rast: { name: 'Rast (Mi, Si ¼ ton aşağı)', lower: [4, 11] },
  bayati: { name: 'Bayatı (Mi ¼ ton aşağı)', lower: [4] },
};

const hz = (pitch) => 440 * 2 ** ((pitch - 69) / 12);

// Repeatable noise, so a note sounds the same live and in the exported file.
function noiseSource(seed) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2147483648 - 1;
  };
}

/**
 * Karplus-Strong plucked string, added into `out`. More `passes` through the loop
 * filter absorb high tones faster: few sound like metal, many like nylon.
 */
function pluck(out, freq, { seed, position, softness, damping, decay, passes = 1 }) {
  const period = RATE / freq;
  const delay = period - damping * passes; // Each filter pass delays by `damping` samples.
  const size = Math.floor(delay - 0.1);
  const fraction = delay - size;
  const allpass = (1 - fraction) / (1 + fraction);
  const loss = 10 ** (-3 / (freq * decay));

  const noise = noiseSource(seed);
  const raw = new Float32Array(size);
  let smooth = 0;
  for (let i = 0; i < size; i++) raw[i] = smooth += (noise() - smooth) * (1 - softness);
  const offset = Math.max(1, Math.round(size * position));
  const line = raw.map((v, i) => v - raw[(i - offset + size) % size]);
  const mean = line.reduce((s, v) => s + v, 0) / size;
  for (let i = 0; i < size; i++) line[i] -= mean;

  let at = 0;
  const last = new Float32Array(passes);
  let apX = 0;
  let apY = 0;
  for (let i = 0; i < out.length; i++) {
    const x = line[at];
    out[i] += x;
    let filtered = x * loss;
    for (let p = 0; p < passes; p++) {
      const input = filtered;
      filtered = (1 - damping) * input + damping * last[p];
      last[p] = input;
    }
    apY = allpass * (filtered - apY) + apX;
    apX = filtered;
    line[at] = apY;
    if (++at === size) at = 0;
  }
}

/** Adds a resonance, like the wooden body of an instrument. */
function resonate(data, freq, q, amount) {
  const w = (2 * Math.PI * freq) / RATE;
  const alpha = Math.sin(w) / (2 * q);
  const b0 = alpha / (1 + alpha);
  const a1 = (-2 * Math.cos(w)) / (1 + alpha);
  const a2 = (1 - alpha) / (1 + alpha);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < data.length; i++) {
    const x = data[i];
    const y = b0 * (x - x2) - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x; y2 = y1; y1 = y;
    data[i] = x + y * amount;
  }
}

const seconds = (s) => new Float32Array(Math.round(s * RATE));

function qanunNote(pitch) {
  const out = seconds(2.6);
  const freq = hz(pitch);
  // Nylon soaks up the same high tones on every string, so low strings need more passes.
  const passes = Math.max(2, Math.round(900 / freq));
  // Each qanun course has three strings, never tuned perfectly alike.
  [-1.2, 0, 1].forEach((cents, i) =>
    pluck(out, hz(pitch + cents / 100), {
      seed: pitch * 31 + i, position: 0.14, softness: 0.5, damping: 0.5, decay: 2.2, passes,
    }));
  // Wooden box and the skin under the bridge.
  resonate(out, 190, 2, 0.5);
  resonate(out, 420, 1.5, 0.5);
  return out;
}

function guitarNote(pitch) {
  const out = seconds(4);
  const freq = hz(pitch);
  const passes = Math.max(1, Math.round(300 / freq));
  // A string swings in two directions: one fades quickly into the body, the other rings on.
  for (const [cents, decay] of [[-0.3, 1.3], [0.3, 4.5]]) {
    pluck(out, hz(pitch + cents / 100), {
      seed: pitch * 17, position: 0.21, softness: 0.28, damping: 0.48, decay, passes,
    });
  }
  // Air in the sound hole, then the wooden top and back.
  resonate(out, 102, 4, 1.1);
  resonate(out, 204, 4, 0.9);
  resonate(out, 390, 3, 0.5);
  // The fingertip: a short brush on the string and a soft thump of the body.
  const noise = noiseSource(pitch + 500);
  let brush = 0;
  for (let i = 0; i < RATE * 0.12; i++) {
    const t = i / RATE;
    brush += (noise() - brush) * 0.3;
    out[i] += brush * 0.35 * Math.exp(-t * 180)
      + Math.sin(2 * Math.PI * 102 * t) * 0.3 * Math.exp(-t * 32)
      + Math.sin(2 * Math.PI * 204 * t) * 0.2 * Math.exp(-t * 45);
  }
  return out;
}

function pianoNote(pitch) {
  const out = seconds(4);
  const freq = hz(pitch);
  const stretch = 0.0004;
  const ring = 3.2 * 2 ** ((60 - pitch) / 24);
  for (const detune of [-0.6, 0.7]) {
    for (let k = 1; k <= 14; k++) {
      const f = freq * 2 ** (detune / 1200) * k * Math.sqrt((1 + stretch * k * k) / (1 + stretch));
      if (f > 16000) break;
      const level = Math.abs(Math.sin(Math.PI * k * 0.12)) / k ** 1.25;
      const w = (2 * Math.PI * f) / RATE;
      const c = 2 * Math.cos(w);
      let s1 = 0;
      let s2 = -Math.sin(w);
      // Two-stage decay: a quick drop, then a long tail.
      let fast = level * 0.65;
      let slow = level * 0.35;
      const fastStep = Math.exp(-(1 + k * 0.35) / (ring * 0.28 * RATE));
      const slowStep = Math.exp(-(1 + k * 0.2) / (ring * RATE));
      for (let i = 0; i < out.length; i++) {
        out[i] += s1 * (fast + slow);
        const s0 = c * s1 - s2;
        s2 = s1; s1 = s0;
        fast *= fastStep; slow *= slowStep;
      }
    }
  }
  const noise = noiseSource(pitch);
  let knock = 0;
  for (let i = 0; i < RATE * 0.04; i++) {
    knock += (noise() - knock) * 0.15;
    out[i] = out[i] * Math.min(1, i / 60) + knock * 0.5 * Math.exp(-i / 350);
  }
  return out;
}

function drumNote(kind) {
  const noise = noiseSource(kind + 1);
  const make = (length, fn) => {
    const out = seconds(length);
    for (let i = 0; i < out.length; i++) out[i] = fn(i / RATE);
    return out;
  };
  const sweep = (from, to, speed) => (t) =>
    Math.sin(2 * Math.PI * (to * t + ((from - to) * (1 - Math.exp(-t * speed))) / speed));
  let last = 0;
  const hiss = () => {
    const n = noise();
    const high = n - last;
    last = n;
    return high;
  };
  const metal = (t) =>
    [317, 421, 563, 689, 845, 1033].reduce((s, f) => s + Math.sign(Math.sin(2 * Math.PI * f * 5.3 * t)), 0) / 6;
  const tom = (f) => {
    const body = sweep(f * 1.7, f, 22);
    return make(0.7, (t) => body(t) * Math.exp(-t * 7) + noise() * 0.12 * Math.exp(-t * 60));
  };
  switch (kind) {
    case 0: {
      const body = sweep(165, 48, 32);
      return make(0.5, (t) => body(t) * Math.exp(-t * 8) + noise() * 0.25 * Math.exp(-t * 300));
    }
    case 1: {
      const body = sweep(260, 185, 40);
      return make(0.35, (t) => body(t) * 0.7 * Math.exp(-t * 22) + noise() * 0.7 * Math.exp(-t * 17));
    }
    case 2:
      return make(0.3, (t) => {
        const burst = t < 0.03 ? Math.exp(-(t % 0.01) * 260) : Math.exp(-(t - 0.03) * 26);
        return hiss() * burst;
      });
    case 3: return make(0.12, (t) => (hiss() + metal(t) * 0.35) * Math.exp(-t * 55));
    case 4: return make(0.6, (t) => (hiss() + metal(t) * 0.35) * Math.exp(-t * 8));
    case 5: return tom(88);
    case 6: return tom(150);
    case 7: return make(1.2, (t) => hiss() * 0.25 * Math.exp(-t * 4) + metal(t) * (0.5 * Math.exp(-t * 30) + 0.15 * Math.exp(-t * 3.5)));
    default: return make(2, (t) => (hiss() + metal(t) * 0.25) * Math.exp(-t * 2.4));
  }
}

const MAKERS = { qanun: qanunNote, guitar: guitarNote, piano: pianoNote, drum: drumNote };
const cache = new Map();

/** Returns the finished sound of one note, ready to play in any audio context. */
export function noteBuffer(instrument, pitch, tuning) {
  const lowered = instrument === 'qanun' && TUNINGS[tuning]?.lower.includes(pitch % 12);
  const actual = lowered ? pitch - 0.5 : pitch;
  const key = `${instrument}:${actual}`;
  if (!cache.has(key)) {
    const data = MAKERS[instrument](actual);
    let peak = 0;
    for (const v of data) peak = Math.max(peak, Math.abs(v));
    const fade = Math.min(2000, data.length);
    for (let i = 0; i < data.length; i++) {
      data[i] *= (0.9 / peak) * Math.min(1, (data.length - i) / fade);
    }
    const buffer = new AudioBuffer({ length: data.length, sampleRate: RATE, numberOfChannels: 1 });
    buffer.copyToChannel(data, 0);
    cache.set(key, buffer);
  }
  return cache.get(key);
}
