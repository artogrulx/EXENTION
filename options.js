import { send } from './messaging.js';
import { listTracks, addFile, addStream, removeTrack, isAudioFile } from './library.js';

const $ = (id) => document.getElementById(id);

function showStatus(text, isError = false) {
  $('status').textContent = text;
  $('status').classList.toggle('error', isError);
}

async function renderLibrary() {
  const items = (await listTracks()).map((track) => {
    const li = document.createElement('li');
    const name = document.createElement('span');
    name.className = 'grow clip';
    name.textContent = track.name;
    const kind = document.createElement('span');
    kind.className = 'muted small';
    kind.textContent = track.builtIn ? 'Included' : track.type === 'stream' ? 'Radio' : 'Your file';
    li.append(name, kind);
    if (!track.builtIn) {
      const btn = document.createElement('button');
      btn.className = 'btn small';
      btn.textContent = 'Remove';
      btn.setAttribute('aria-label', `Remove ${track.name}`);
      btn.addEventListener('click', async () => {
        btn.disabled = true;
        await removeTrack(track);
        await send('trackRemoved', { id: track.id });
        showStatus(`Removed ${track.name}.`);
        renderLibrary();
      });
      li.append(btn);
    }
    return li;
  });
  $('library').replaceChildren(...items);
}

async function addFiles(files) {
  const audio = [...files].filter(isAudioFile);
  const skipped = files.length - audio.length;
  let added = 0;
  try {
    for (const file of audio) {
      showStatus(`Adding ${file.name}…`);
      await addFile(file);
      added++;
    }
    const parts = [`Added ${added} ${added === 1 ? 'track' : 'tracks'}.`];
    if (skipped) parts.push(`Skipped ${skipped} that ${skipped === 1 ? 'is' : 'are'} not audio.`);
    showStatus(parts.join(' '), !added);
  } catch (err) {
    console.warn(err);
    showStatus(`Added ${added} of ${audio.length}. Your disk may be full.`, true);
  }
  renderLibrary();
}

$('choose').addEventListener('click', () => $('files').click());
$('files').addEventListener('change', async () => {
  await addFiles([...$('files').files]);
  $('files').value = '';
});

// Accept drops anywhere, so a near miss does not navigate away to the file.
document.addEventListener('dragover', (e) => {
  e.preventDefault();
  $('drop').classList.add('over');
});
document.addEventListener('dragleave', (e) => {
  if (!e.relatedTarget) $('drop').classList.remove('over');
});
document.addEventListener('drop', (e) => {
  e.preventDefault();
  $('drop').classList.remove('over');
  if (e.dataTransfer.files.length) addFiles([...e.dataTransfer.files]);
});

$('stream-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const url = $('stream-url').value.trim();
  if (!/^https?:\/\//i.test(url)) {
    showStatus('The link must start with https:// or http://', true);
    return;
  }
  const name = $('stream-name').value.trim() || new URL(url).hostname;
  await addStream(name, url);
  e.target.reset();
  showStatus(`Added ${name}.`);
  renderLibrary();
});

$('shortcuts').addEventListener('click', () =>
  chrome.tabs.create({ url: 'chrome://extensions/shortcuts' }));

renderLibrary();
