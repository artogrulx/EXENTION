import { test, expect } from '@playwright/test';

const song = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('song')));
const cell = (page, row, step) => page.locator('.beat-row').nth(row).locator('.cell').nth(step);

test.beforeEach(({ page }) => {
  page.on('pageerror', (error) => { throw error; });
});

test('popup: beats can be added, removed, painted and undone', async ({ page }) => {
  await page.goto('popup.html');
  await cell(page, 2, 3).click();
  expect((await song(page)).tracks.drum.notes).toContainEqual({ s: 3, l: 1, p: 0, v: 0.85 });
  await cell(page, 2, 3).click();
  expect((await song(page)).tracks.drum.notes.some((n) => n.s === 3)).toBe(false);

  await page.locator('.kit .key', { hasText: 'Snare' }).click();
  await cell(page, 2, 1).hover();
  await page.mouse.down();
  await cell(page, 2, 5).hover();
  await page.mouse.up();
  const painted = (await song(page)).tracks.drum.notes.filter((n) => n.p === 1).map((n) => n.s);
  expect(painted).toEqual(expect.arrayContaining([1, 5]));
  await page.locator('#undo').click();
  expect((await song(page)).tracks.drum.notes.some((n) => n.s === 1)).toBe(false);
});

test('popup: playing moves through the beats', async ({ page }) => {
  await page.goto('popup.html');
  await page.locator('#play').click();
  await expect(page.locator('.cell.now')).toHaveCount(4);
  await expect(page.locator('#bar')).toHaveText('Bar 2/8');
  await page.locator('#play').click();
  await expect(page.locator('.cell.now')).toHaveCount(0);
});

test('studio: notes can be drawn, moved, deleted and undone', async ({ page }) => {
  await page.goto('editor.html');
  await page.locator('#new').click();
  const box = await page.locator('#canvas').boundingBox();
  const at = (step, row) => [box.x + 92 + step * 24 + 4, box.y + 24 + row * 20 + 10];
  const drag = async (from, to) => {
    await page.mouse.move(...at(...from));
    await page.mouse.down();
    await page.mouse.move(...at(...to), { steps: 4 });
    await page.mouse.up();
  };
  const notes = async () => (await song(page)).tracks.qanun.notes;

  await drag([2, 5], [5, 5]);
  const [drawn] = await notes();
  expect(drawn).toMatchObject({ s: 2, l: 4 });
  await drag([3, 5], [6, 7]);
  expect((await notes())[0]).toMatchObject({ s: 5, l: 4, p: drawn.p - 2 });
  await page.mouse.click(...at(6, 7), { button: 'right' });
  expect(await notes()).toHaveLength(0);
  await page.keyboard.press('Control+z');
  expect(await notes()).toHaveLength(1);
});

test('studio: exports MP3 and WAV, and rejects a bad song file', async ({ page }) => {
  await page.goto('editor.html');
  for (const type of ['mp3', 'wav']) {
    const [download] = await Promise.all([page.waitForEvent('download'), page.locator(`#${type}`).click()]);
    expect(download.suggestedFilename()).toBe(`Demo song.${type}`);
    await expect(page.locator(`#${type}`)).toBeEnabled();
  }
  await page.locator('#file').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{}') });
  await expect(page.locator('#status')).toHaveClass(/error/);
});

test('languages: popup and studio switch together', async ({ page, context }) => {
  await page.goto('editor.html');
  await expect(page.locator('#play')).toHaveText('Play');
  const popup = await context.newPage();
  await popup.goto('popup.html');
  for (const [lang, play, demo] of [['ru', 'Играть', 'Пример песни'], ['az', 'Çal', 'Nümunə mahnı'], ['en', 'Play', 'Demo song']]) {
    await popup.locator(`.languages [lang=${lang}]`).click();
    await expect(popup.locator('#name')).toHaveText(demo);
    await expect(page.locator('#play')).toHaveText(play);
  }
});

test('sounds: all instruments are in tune', async ({ page }) => {
  await page.goto('editor.html');
  const errors = await page.evaluate(async () => {
    const { noteBuffer } = await import('./instruments.js');
    const centsOff = (data, freq) => {
      let best = [0, 0];
      for (let cents = -60; cents <= 60; cents += 2) {
        const w = (2 * Math.PI * freq * 2 ** (cents / 1200)) / 44100;
        let re = 0;
        let im = 0;
        for (let i = 2000; i < 46000; i++) {
          const fade = 0.5 - 0.5 * Math.cos((2 * Math.PI * (i - 2000)) / 44000);
          re += data[i] * fade * Math.cos(w * i);
          im += data[i] * fade * Math.sin(w * i);
        }
        const power = re * re + im * im;
        if (power > best[1]) best = [cents, power];
      }
      return Math.abs(best[0]);
    };
    const hz = (pitch) => 440 * 2 ** ((pitch - 69) / 12);
    const result = {};
    for (const [id, pitches] of Object.entries({ qanun: [45, 69, 88], guitar: [40, 60, 84], piano: [28, 60, 96] })) {
      for (const p of pitches) result[`${id} ${p}`] = centsOff(noteBuffer(id, p, 'equal').getChannelData(0), hz(p));
    }
    result['qanun rast'] = centsOff(noteBuffer('qanun', 76, 'rast').getChannelData(0), hz(75.5));
    return result;
  });
  for (const [note, cents] of Object.entries(errors)) expect(cents, note).toBeLessThanOrEqual(6);
});
