// Hidden page that owns all audio: the built-in player and processed tabs.
// Offscreen documents have no chrome.storage, so settings use localStorage.
import { listTracks } from './library.js';

const load = (key, defaults) => {
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem(key)) };
  } catch {
    return { ...defaults };
  }
};
const save = (key, value) => localStorage.setItem(key, JSON.stringify(value));
const clamp = (n, min, max) => Math.min(max, Math.max(min, Number(n) || 0));

/* ---------- Sound chain: boost + 5-band EQ + limiter ---------- */

const BANDS = [
  { type: 'lowshelf', frequency: 100 },
  { type: 'peaking', frequency: 250 },
  { type: 'peaking', frequency: 1000 },
  { type: 'peaking', frequency: 4000 },
  { type: 'highshelf', frequency: 10000 },
];
const FLAT = { boost: 1, eq: [0, 0, 0, 0, 0] };

const sound = load('sound', { ...FLAT, applyToPlayer: true });
const ctx = new AudioContext();
const chains = new Set();

function buildChain(source, isPlayer) {
  const gain = new GainNode(ctx);
  const filters = BANDS.map((band) => new BiquadFilterNode(ctx, { ...band, Q: 0.9 }));
  // Keeps boosted audio from clipping harshly.
  const limiter = new DynamicsCompressorNode(ctx, {
    threshold: -3, knee: 0, ratio: 20, attack: 0.003, release: 0.1,
  });
  const chain = { source, gain, filters, limiter, isPlayer };
  chains.add(chain);
  applySound(chain);
  return chain;
}

function applySound(chain) {
  const on = !chain.isPlayer || sound.applyToPlayer;
  const { boost, eq } = on ? sound : FLAT;
  chain.gain.gain.setTargetAtTime(boost, ctx.currentTime, 0.02);
  chain.filters.forEach((f, i) => f.gain.setTargetAtTime(eq[i], ctx.currentTime, 0.02));

  // With neutral settings, connect straight through so the sound is untouched.
  const neutral = boost === 1 && eq.every((v) => v === 0);
  if (chain.neutral === neutral) return;
  chain.neutral = neutral;
  const nodes = [chain.source, chain.gain, ...chain.filters, chain.limiter];
  nodes.forEach((n) => n.disconnect());
  const path = neutral ? [chain.source] : nodes;
  path.forEach((n, i) => n.connect(path[i + 1] ?? ctx.destination));
}

/* ---------- Tab capture ---------- */

const captures = new Map(); // tabId -> { stream, chain }

async function startTab({ tabId, streamId }) {
  if (captures.has(tabId)) return;
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { mandatory: { chromeMediaSource: 'tab', chromeMediaSourceId: streamId } },
  });
  await ctx.resume();
  const chain = buildChain(ctx.createMediaStreamSource(stream), false);
  captures.set(tabId, { stream, chain });
  stream.getAudioTracks()[0].addEventListener('ended', () => stopTab({ tabId }));
}

function stopTab({ tabId }) {
  const capture = captures.get(tabId);
  if (!capture) return;
  captures.delete(tabId);
  chains.delete(capture.chain);
  capture.chain.source.disconnect();
  capture.stream.getTracks().forEach((t) => t.stop());
}

/* ---------- Player ---------- */

const player = load('player', {
  trackId: null, time: 0, volume: 0.8, shuffle: false, repeat: 'all',
});
// Streams play outside Web Audio: most radio servers send no CORS headers, and
// Web Audio would silence them.
const fileAudio = new Audio();
const streamAudio = new Audio();
buildChain(ctx.createMediaElementSource(fileAudio), true);

let active = fileAudio;
let current = null;
let objectUrl = null;
let wantsPlay = false;
let playerError = '';
let loadCount = 0;

const savePlayer = () => save('player', player);

async function loadTrack(id, { time = 0 } = {}) {
  const ticket = ++loadCount;
  const tracks = await listTracks();
  if (ticket !== loadCount) return false; // A newer request took over.
  const track = tracks.find((t) => t.id === id) ?? tracks[0];

  unload();
  current = { id: track.id, name: track.name, type: track.type };
  player.trackId = track.id;
  player.time = track.id === id ? time : 0;
  savePlayer();

  active = track.type === 'stream' ? streamAudio : fileAudio;
  if (track.blob) objectUrl = URL.createObjectURL(track.blob);
  active.src = track.url ?? objectUrl ?? track.src;
  active.volume = player.volume;
  if (track.type === 'file' && player.time) active.currentTime = player.time;
  navigator.mediaSession.metadata = new MediaMetadata({ title: track.name, artist: 'EXENTION' });
  return true;
}

function unload() {
  current = null;
  playerError = '';
  for (const audio of [fileAudio, streamAudio]) {
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
  }
  if (objectUrl) URL.revokeObjectURL(objectUrl);
  objectUrl = null;
}

async function play() {
  wantsPlay = true;
  if (!current && !(await loadTrack(player.trackId, { time: player.time }))) return;
  if (!wantsPlay) return;
  playerError = '';
  await ctx.resume();
  try {
    await active.play();
  } catch (err) {
    if (err.name !== 'AbortError') failed();
  }
}

function pause() {
  wantsPlay = false;
  active.pause();
}

function failed() {
  wantsPlay = false;
  active.pause();
  playerError = current?.type === 'stream'
    ? 'This stream could not be played. Check the link and your connection.'
    : 'This file could not be played. It may be damaged or an unsupported format.';
}

async function playTrack(id) {
  wantsPlay = true;
  if (await loadTrack(id)) await play();
}

async function step(direction, { auto = false } = {}) {
  const tracks = await listTracks();
  const index = tracks.findIndex((t) => t.id === player.trackId);
  let next = index + direction;
  if (player.shuffle && tracks.length > 1) {
    next = Math.floor(Math.random() * (tracks.length - 1));
    if (index >= 0 && next >= index) next++;
  } else if (auto && player.repeat === 'off' && next >= tracks.length) {
    pause();
    return;
  }
  await playTrack(tracks[(next + tracks.length) % tracks.length].id);
}

async function prev() {
  // Like most players: restart first, go back if already near the start.
  if (active === fileAudio && active.currentTime > 3) active.currentTime = 0;
  else await step(-1);
}

let lastSave = 0;
fileAudio.addEventListener('timeupdate', () => {
  if (!current || current.type !== 'file') return;
  player.time = fileAudio.currentTime;
  if (Date.now() - lastSave > 3000 || fileAudio.paused) {
    lastSave = Date.now();
    savePlayer();
  }
});
fileAudio.addEventListener('pause', savePlayer);
for (const audio of [fileAudio, streamAudio]) {
  audio.addEventListener('ended', () => {
    if (player.repeat === 'one' && audio === fileAudio) {
      audio.currentTime = 0;
      play();
    } else {
      step(1, { auto: true });
    }
  });
  audio.addEventListener('error', () => {
    if (audio === active && current && audio.hasAttribute('src')) failed();
  });
}

navigator.mediaSession.setActionHandler('play', play);
navigator.mediaSession.setActionHandler('pause', pause);
navigator.mediaSession.setActionHandler('nexttrack', () => step(1));
navigator.mediaSession.setActionHandler('previoustrack', prev);

/* ---------- Commands ---------- */

const commands = {
  state() {},
  toggle: () => (active.paused ? play() : pause()),
  playTrack: ({ id }) => playTrack(id),
  next: () => step(1),
  prev,
  async seek({ time }) {
    if (!current) await loadTrack(player.trackId, { time });
    if (current?.type !== 'file') return;
    active.currentTime = clamp(time, 0, active.duration || Infinity);
    player.time = active.currentTime;
    savePlayer();
  },
  playerOptions({ volume, shuffle, repeat }) {
    if (volume !== undefined) active.volume = player.volume = clamp(volume, 0, 1);
    if (shuffle !== undefined) player.shuffle = Boolean(shuffle);
    if (['off', 'all', 'one'].includes(repeat)) player.repeat = repeat;
    savePlayer();
  },
  async trackRemoved({ id }) {
    if (player.trackId !== id) return;
    pause();
    unload();
    player.trackId = null;
    player.time = 0;
    savePlayer();
  },
  sound({ boost, eq, applyToPlayer }) {
    if (boost !== undefined) sound.boost = clamp(boost, 0, 6);
    if (eq) sound.eq = BANDS.map((_, i) => clamp(eq[i], -12, 12));
    if (applyToPlayer !== undefined) sound.applyToPlayer = Boolean(applyToPlayer);
    save('sound', sound);
    chains.forEach(applySound);
  },
  startTab,
  stopTab,
};

const getState = () => ({
  player: {
    ...player,
    playing: !active.paused,
    loading: !active.paused && active.readyState < 3,
    duration: current?.type === 'file' && isFinite(active.duration) ? active.duration : 0,
    error: playerError,
  },
  sound,
  capturedTabs: [...captures.keys()],
});

chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  if (msg?.target !== 'offscreen' || !Object.hasOwn(commands, msg.cmd)) return;
  const run = async () => commands[msg.cmd](msg);
  const done = run();
  // A slow radio server must not hold up the reply; the UI polls for progress.
  Promise.race([done, new Promise((r) => setTimeout(r, 1500))]).then(
    () => reply({ state: getState() }),
    (err) => reply({ error: err.message || String(err) }),
  );
  done.catch(() => {});
  return true;
});
