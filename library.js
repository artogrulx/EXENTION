// The music library: bundled tracks plus the user's files and streams (IndexedDB).
const BUILT_IN = [
  { id: 'b1', type: 'file', name: 'Night Drive', src: 'music/night-drive.mp3' },
  { id: 'b2', type: 'file', name: 'Slow Tide', src: 'music/slow-tide.mp3' },
  { id: 'b3', type: 'file', name: 'Pixel Run', src: 'music/pixel-run.mp3' },
].map((t) => ({ ...t, builtIn: true }));

let dbPromise;
function openDb() {
  dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open('library', 1);
    req.onupgradeneeded = () =>
      req.result.createObjectStore('tracks', { keyPath: 'key', autoIncrement: true });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

async function store(mode, run) {
  const tx = (await openDb()).transaction('tracks', mode);
  const req = run(tx.objectStore('tracks'));
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve(req.result);
    tx.onerror = tx.onabort = () => reject(tx.error ?? new Error('Could not save to the library.'));
  });
}

/** All tracks in play order: the user's own first, then the bundled ones. */
export async function listTracks() {
  const own = await store('readonly', (s) => s.getAll());
  return [...own.map((t) => ({ ...t, id: `u${t.key}` })), ...BUILT_IN];
}

export const isAudioFile = (file) =>
  file.type.startsWith('audio/') || /\.(mp3|m4a|aac|ogg|opus|wav|flac)$/i.test(file.name);

export const addFile = (file) =>
  store('readwrite', (s) =>
    s.add({ type: 'file', name: file.name.replace(/\.[^.]+$/, ''), blob: file }));

export const addStream = (name, url) =>
  store('readwrite', (s) => s.add({ type: 'stream', name, url }));

export const removeTrack = (track) => store('readwrite', (s) => s.delete(track.key));
