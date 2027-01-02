import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const song = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('song')));

/** Replaces the browser's MIDI with a keyboard the test can play. */
const fakeKeyboard = (page, { allow = true, connected = true } = {}) => page.addInitScript(({ ok, plugged }) => {
  const input = { type: 'input', name: 'Test Keys', state: 'connected', onmidimessage: null };
  const access = { inputs: new Map(plugged ? [['1', input]] : []), onstatechange: null };
  navigator.requestMIDIAccess = async (options) => {
    window.midiOptions = options;
    if (!ok) throw new DOMException('Denied', 'NotAllowedError');
    return access;
  };
  window.midi = (...data) => input.onmidimessage?.({ data });
  window.plug = () => {
    access.inputs.set('1', input);
    access.onstatechange({ port: input });
  };
  window.unplug = () => {
    input.state = 'disconnected';
    access.onstatechange({ port: input });
  };
}, { ok: allow, plugged: connected });
const send = (page, ...data) => page.evaluate((d) => window.midi(...d), data);

test.beforeEach(({ page }) => {
  page.on('pageerror', (error) => { throw error; });
});

test('a saved MIDI file opens again, and Undo brings the old song back', async ({ page }) => {
  await page.goto('editor.html');
  const [download] = await Promise.all([page.waitForEvent('download'), page.locator('#midi').click()]);
  const buffer = await readFile(await download.path());
  await page.locator('#new').click();
  expect((await song(page)).tracks.qanun.notes).toHaveLength(0);

  await page.locator('#file').setInputFiles({ name: 'demo.mid', mimeType: 'audio/midi', buffer });
  await expect(page.locator('#status')).toContainText('Opened: Demo song');
  for (const id of ['qanun', 'guitar', 'drum', 'piano']) {
    expect((await song(page)).tracks[id].notes.length, id).toBeGreaterThan(8);
  }
  await page.locator('#undo').click();
  expect((await song(page)).tracks.qanun.notes).toHaveLength(0);

  await page.locator('#file').setInputFiles({ name: 'bad.mid', mimeType: 'audio/midi', buffer: buffer.subarray(0, 200) });
  await expect(page.locator('#status')).toHaveClass(/error/);
});

test('a MIDI keyboard records notes with strength and pedal', async ({ page }) => {
  await fakeKeyboard(page);
  await page.goto('editor.html');
  await page.locator('#new').click();
  await page.locator('#keys').click();
  await expect(page.locator('#status')).toContainText('Test Keys');
  await expect(page.locator('#keys')).toHaveAttribute('aria-pressed', 'true');
  expect(await page.evaluate(() => window.midiOptions?.sysex ?? false)).toBe(false);

  await page.locator('#record').click();
  await page.waitForTimeout(300);
  await send(page, 0x90, 72, 127);
  await send(page, 0xb0, 64, 127); // Pedal down: the note goes on after the key is let go.
  await page.waitForTimeout(150);
  await send(page, 0x80, 72, 0);
  await page.waitForTimeout(600);
  expect((await song(page)).tracks.qanun.notes).toHaveLength(0);
  await send(page, 0xb0, 64, 0);
  const [note] = (await song(page)).tracks.qanun.notes;
  expect(note).toMatchObject({ p: 72, v: 1 });
  expect(note.l).toBeGreaterThanOrEqual(3);

  await page.locator('.lane-name').nth(2).click();
  await send(page, 0x99, 38, 64);
  await send(page, 0x99, 38, 0);
  const [beat] = (await song(page)).tracks.drum.notes;
  expect(beat.p).toBe(1);
  expect(beat.v).toBeCloseTo(0.5, 1);

  await send(page, 0x90, 36, 100); // Pulling the cable lets go of the key.
  await page.evaluate(() => window.unplug());
  expect((await song(page)).tracks.drum.notes).toHaveLength(2);

  await page.locator('#keys').click();
  await expect(page.locator('#keys')).toHaveAttribute('aria-pressed', 'false');
  await send(page, 0x99, 49, 64);
  await send(page, 0x99, 49, 0);
  expect((await song(page)).tracks.drum.notes).toHaveLength(2);
});

test('a keyboard can be plugged in later, and a refusal is explained', async ({ page, context }) => {
  await fakeKeyboard(page, { connected: false });
  await page.goto('editor.html');
  await page.locator('#keys').click();
  await expect(page.locator('#status')).toContainText('No MIDI keyboard');
  await page.evaluate(() => window.plug());
  await expect(page.locator('#status')).toContainText('Test Keys');

  const other = await context.newPage();
  await fakeKeyboard(other, { allow: false });
  await other.goto('editor.html');
  await other.locator('#keys').click();
  await expect(other.locator('#status')).toHaveClass(/error/);
  await expect(other.locator('#keys')).toBeEnabled();
  await expect(other.locator('#keys')).toHaveAttribute('aria-pressed', 'false');
});
