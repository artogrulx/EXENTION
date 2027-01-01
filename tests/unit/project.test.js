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
  const source = ['popup.html', 'popup.js', 'editor.html', 'editor.js', 'song.js'].map(read).join('\n');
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
  for (const needed of ['manifest.json', 'popup.html', 'editor.html', 'i18n.js', 'vendor/lamejs.js']) {
    assert.ok(files.includes(`EXENTION-Music-Studio/${needed}`), `${needed} is not in the ZIP`);
  }
  for (const file of files) {
    const current = readFileSync(resolve(root, file.replace('EXENTION-Music-Studio/', '')));
    assert.ok(unzip('-p', zip, file).equals(current), `${file} is out of date. Run: npm run build`);
  }
});
