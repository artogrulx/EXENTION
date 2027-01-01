import { send } from './messaging.js';
import { listTracks } from './library.js';
import { probeTab, controlTab } from './tab-media.js';

const $ = (id) => document.getElementById(id);

// Sliders being dragged are left alone by the regular refresh.
const dragging = new Set();
document.addEventListener('pointerdown', (e) => {
  if (e.target.type === 'range') dragging.add(e.target);
});
for (const type of ['pointerup', 'pointercancel']) {
  document.addEventListener(type, () => setTimeout(() => dragging.clear(), 300));
}
const setSlider = (el, value) => {
  if (!dragging.has(el)) el.value = value;
};
const setIcon = (btn, icon) => btn.querySelector('use').setAttribute('href', `#i-${icon}`);
const setLabel = (btn, label) => {
  btn.title = label;
  btn.setAttribute('aria-label', label);
};

/* ---------- Sections ---------- */

const SECTIONS = ['tabs', 'sound', 'player'];
function showSection(name) {
  for (const s of SECTIONS) {
    $(`panel-${s}`).hidden = s !== name;
    $(`tab-${s}`).setAttribute('aria-selected', s === name);
    $(`tab-${s}`).tabIndex = s === name ? 0 : -1;
  }
  localStorage.setItem('section', name);
}
SECTIONS.forEach((name, i) => {
  $(`tab-${name}`).addEventListener('click', () => showSection(name));
  $(`tab-${name}`).addEventListener('keydown', (e) => {
    const move = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!move) return;
    const next = SECTIONS[(i + move + SECTIONS.length) % SECTIONS.length];
    showSection(next);
    $(`tab-${next}`).focus();
  });
});
const savedSection = localStorage.getItem('section');
showSection(SECTIONS.includes(savedSection) ? savedSection : 'tabs');

for (const id of ['open-library', 'add-music']) {
  $(id).addEventListener('click', () => chrome.runtime.openOptionsPage());
}

$('open-editor').addEventListener('click', async () => {
  // Reuse an open editor, so two copies never overwrite each other's autosave.
  const url = chrome.runtime.getURL('editor.html');
  const [open] = await chrome.tabs.query({ url });
  if (open) {
    await chrome.tabs.update(open.id, { active: true });
    await chrome.windows.update(open.windowId, { focused: true });
  } else {
    await chrome.tabs.create({ url });
  }
  window.close();
});

/* ---------- Tabs ---------- */

const rows = new Map(); // tabId -> { el, item, update }

function createRow(item) {
  const el = document.createElement('li');
  el.className = 'tab-item';
  el.innerHTML = `
    <button class="tab-title clip" title="Go to this tab"></button>
    <p class="muted small clip"></p>
    <div class="row">
      <button class="icon-btn" data-a="prev"><svg><use/></svg></button>
      <button class="icon-btn" data-a="toggle"><svg><use/></svg></button>
      <button class="icon-btn" data-a="next"><svg><use/></svg></button>
      <button class="icon-btn" data-a="mute"><svg><use/></svg></button>
      <input type="range" min="0" max="1" step="0.01" aria-label="Volume" />
    </div>`;
  const btn = (a) => el.querySelector(`[data-a=${a}]`);
  const slider = el.querySelector('input');
  const row = { el, item };

  row.update = (next, muted) => {
    row.item = next;
    el.querySelector('.tab-title').textContent = next.title;
    el.querySelector('p').textContent = [next.artist, next.site].filter(Boolean).join(' · ');
    setIcon(btn('toggle'), next.playing ? 'pause' : 'play');
    setLabel(btn('toggle'), next.playing ? 'Pause' : 'Play');
    setIcon(btn('prev'), next.prevIsSkip ? 'prev' : 'back');
    setLabel(btn('prev'), next.prevIsSkip ? 'Previous' : 'Back 10 seconds');
    setIcon(btn('next'), next.nextIsSkip ? 'next' : 'forward');
    setLabel(btn('next'), next.nextIsSkip ? 'Next' : 'Forward 10 seconds');
    setIcon(btn('mute'), muted ? 'muted' : 'volume');
    setLabel(btn('mute'), muted ? 'Unmute tab' : 'Mute tab');
    slider.hidden = next.volume === null;
    if (next.volume !== null) setSlider(slider, next.volume);
  };

  for (const action of ['prev', 'toggle', 'next']) {
    btn(action).addEventListener('click', async () => {
      await controlTab(row.item, action);
      setTimeout(refreshTabs, 250);
    });
  }
  btn('mute').addEventListener('click', async () => {
    const tab = await chrome.tabs.get(row.item.tabId);
    await chrome.tabs.update(tab.id, { muted: !tab.mutedInfo.muted });
    refreshTabs();
  });
  slider.addEventListener('input', () => controlTab(row.item, 'volume', Number(slider.value)));
  el.querySelector('.tab-title').addEventListener('click', async () => {
    await chrome.tabs.update(row.item.tabId, { active: true });
    await chrome.windows.update(row.item.windowId, { focused: true });
  });
  return row;
}

async function refreshTabs() {
  const tabs = await chrome.tabs.query({});
  const open = new Set(tabs.map((t) => t.id));
  for (const id of rows.keys()) if (!open.has(id)) dropRow(id);
  // Each tab is handled on its own so one slow page does not hold up the rest.
  await Promise.all(tabs.map(async (tab) => {
    const item = await probeTab(tab);
    if (!item) return dropRow(tab.id);
    let row = rows.get(tab.id);
    if (!row) {
      row = createRow(item);
      rows.set(tab.id, row);
      $('tab-list').append(row.el);
    }
    row.update(item, Boolean(tab.mutedInfo?.muted));
    $('tabs-empty').hidden = true;
  }));
  $('tabs-empty').hidden = rows.size > 0;
}
function dropRow(id) {
  rows.get(id)?.el.remove();
  rows.delete(id);
}

/* ---------- Sound ---------- */

const BAND_NAMES = ['Bass', '250 Hz', '1 kHz', '4 kHz', 'Treble'];
const PRESETS = {
  Flat: [0, 0, 0, 0, 0],
  'Bass boost': [8, 4, 0, 0, 0],
  Vocals: [-3, 0, 4, 4, 0],
  Bright: [0, 0, 0, 3, 6],
  Party: [7, 2, -1, 2, 5],
};
const bandInputs = BAND_NAMES.map((name) => {
  const label = document.createElement('label');
  const value = document.createElement('output');
  value.className = 'num';
  const input = Object.assign(document.createElement('input'), {
    type: 'range', min: -12, max: 12, step: 1,
  });
  input.setAttribute('aria-label', name);
  label.append(value, input, name);
  $('eq').append(label);
  input.addEventListener('input', () => {
    showSound();
    update('sound', { eq: readEq() });
  });
  return { input, value };
});
const readEq = () => bandInputs.map(({ input }) => Number(input.value));
$('preset').append(new Option('Custom', ''), ...Object.keys(PRESETS).map((n) => new Option(n)));

function showSound() {
  $('boost-value').textContent = `${$('boost').value}%`;
  for (const { input, value } of bandInputs) {
    value.textContent = `${input.value > 0 ? '+' : ''}${input.value}`;
  }
  const eq = readEq().join();
  $('preset').value = Object.keys(PRESETS).find((n) => PRESETS[n].join() === eq) ?? '';
}
$('boost').addEventListener('input', () => {
  showSound();
  update('sound', { boost: $('boost').value / 100 });
});
$('preset').addEventListener('change', () => {
  const eq = PRESETS[$('preset').value];
  if (eq) update('sound', { eq });
});
$('apply-player').addEventListener('change', () =>
  update('sound', { applyToPlayer: $('apply-player').checked }));

const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
const canCapture = /^(https?|file):/.test(activeTab?.url ?? '');
$('capture-title').textContent = canCapture ? activeTab.title : 'Open a website to change its sound.';
$('capture').disabled = !canCapture;
$('capture').addEventListener('click', async () => {
  $('capture-error').textContent = '';
  $('capture').disabled = true;
  const tabId = activeTab.id;
  try {
    if (state?.capturedTabs.includes(tabId)) {
      render(await send('stopTab', { tabId }));
    } else {
      const streamId = await chrome.tabCapture.getMediaStreamId({ targetTabId: tabId });
      render(await send('startTab', { tabId, streamId }));
    }
  } catch (err) {
    console.warn(err);
    $('capture-error').textContent =
      'Chrome would not share this tab’s sound. Reload the page, then open this popup on it again.';
  }
  $('capture').disabled = false;
});

/* ---------- Player ---------- */

const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const tracks = await listTracks();
const trackButtons = tracks.map((track) => {
  const li = document.createElement('li');
  const btn = document.createElement('button');
  btn.className = 'track';
  const name = document.createElement('span');
  name.className = 'clip grow';
  name.textContent = track.name;
  btn.append(name);
  if (track.type === 'stream') {
    const kind = document.createElement('span');
    kind.className = 'muted small';
    kind.textContent = 'Radio';
    btn.append(kind);
  }
  btn.addEventListener('click', () => update('playTrack', { id: track.id }));
  li.append(btn);
  $('tracks').append(li);
  return { track, btn };
});

$('play-btn').addEventListener('click', () => update('toggle'));
$('next-btn').addEventListener('click', () => update('next'));
$('prev-btn').addEventListener('click', () => update('prev'));
$('shuffle-btn').addEventListener('click', () =>
  update('playerOptions', { shuffle: !state?.player.shuffle }));
$('repeat-btn').addEventListener('click', () => {
  const next = { off: 'all', all: 'one', one: 'off' }[state?.player.repeat] ?? 'all';
  update('playerOptions', { repeat: next });
});
$('volume').addEventListener('input', () =>
  update('playerOptions', { volume: Number($('volume').value) }));
$('seek').addEventListener('input', () => { $('time').textContent = clock($('seek').value); });
$('seek').addEventListener('change', () => update('seek', { time: Number($('seek').value) }));

/* ---------- State ---------- */

let state = null;
let latest = 0;

async function update(cmd, args) {
  const ticket = ++latest;
  try {
    const next = await send(cmd, args);
    if (ticket === latest) render(next); // Ignore answers that are already out of date.
  } catch (err) {
    console.warn(err);
    $('track-status').textContent = 'Something went wrong. Try again.';
  }
}

function render(next) {
  state = next;
  const { player, sound, capturedTabs } = state;

  setSlider($('boost'), Math.round(sound.boost * 100));
  bandInputs.forEach(({ input }, i) => setSlider(input, sound.eq[i]));
  $('apply-player').checked = sound.applyToPlayer;
  showSound();
  const captured = capturedTabs.includes(activeTab?.id);
  $('capture').textContent = captured ? 'Turn off' : 'Turn on';
  $('capture').classList.toggle('primary', !captured);

  const track = tracks.find((t) => t.id === player.trackId) ?? tracks[0];
  const isStream = track.type === 'stream';
  $('track-name').textContent = track.name;
  $('track-status').textContent = player.error
    || (player.loading ? 'Loading…' : player.playing ? 'Playing' : 'Paused');
  $('track-status').classList.toggle('error', Boolean(player.error));
  setIcon($('play-btn'), player.playing ? 'pause' : 'play');
  setLabel($('play-btn'), player.playing ? 'Pause' : 'Play');
  $('seek').disabled = isStream || !player.duration;
  $('seek').max = player.duration || 0;
  setSlider($('seek'), player.time);
  if (!dragging.has($('seek'))) $('time').textContent = isStream ? 'Live' : clock(player.time);
  $('duration').textContent = player.duration ? clock(player.duration) : '';
  setSlider($('volume'), player.volume);
  $('shuffle-btn').setAttribute('aria-pressed', player.shuffle);
  $('repeat-btn').setAttribute('aria-pressed', player.repeat !== 'off');
  setIcon($('repeat-btn'), player.repeat === 'one' ? 'repeat-one' : 'repeat');
  setLabel($('repeat-btn'), { off: 'Repeat off', all: 'Repeat all', one: 'Repeat one' }[player.repeat]);
  for (const { track: t, btn } of trackButtons) btn.setAttribute('aria-current', t === track);
}

// Repeating timers that wait for the previous round to finish.
function every(ms, task) {
  const tick = async () => {
    await task().catch((err) => console.warn(err));
    setTimeout(tick, ms);
  };
  tick();
}
every(500, () => (dragging.size ? Promise.resolve() : update('state')));
every(2000, () => ($('panel-tabs').hidden ? Promise.resolve() : refreshTabs()));
