import { test, expect } from '@playwright/test';

const song = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('song')));
const notes = async (page, id = 'qanun') => (await song(page)).tracks[id].notes;
const places = (list) => list.map((n) => `${n.s}:${n.l}:${n.p}`).sort();

test.beforeEach(({ page }) => {
  page.on('pageerror', (error) => { throw error; });
});

/** Opens the studio with two qanun notes, at step 0 and 3 in a two-bar song. */
async function openStudio(page) {
  await page.goto('editor.html');
  await page.evaluate(() => {
    const track = (list) => ({ volume: 0.8, mute: false, solo: false, notes: list });
    localStorage.setItem('song', JSON.stringify({
      name: 'Test', bpm: 120, bars: 2, tuning: 'equal',
      tracks: { qanun: track([{ s: 0, l: 2, p: 72, v: 0.8 }, { s: 3, l: 2, p: 74, v: 0.8 }]), guitar: track([]), drum: track([]), piano: track([]) },
    }));
  });
  await page.reload();
  const box = await page.locator('#canvas').boundingBox();
  const scroll = await page.locator('#roll').evaluate((el) => el.scrollTop);
  return (step, pitch) => [box.x + 92 + step * 24 + 6, box.y + 24 + (88 - pitch) * 20 + 10 - scroll];
}

test('studio: select with a box, then repeat, move an octave and undo', async ({ page }) => {
  const at = await openStudio(page);
  await expect(page.locator('#duplicate')).toBeDisabled();
  await page.locator('#select').click();
  await page.mouse.move(...at(7, 76));
  await page.mouse.down();
  await page.mouse.move(...at(0, 71), { steps: 5 });
  await page.mouse.up();
  await page.locator('#duplicate').click();
  // Five steps long, so the copy lands on the next whole beat.
  expect(places(await notes(page))).toEqual(['0:2:72', '11:2:74', '3:2:74', '8:2:72']);
  await page.locator('#canvas').focus();
  await page.keyboard.press('Shift+ArrowUp');
  expect(places(await notes(page))).toEqual(['0:2:72', '11:2:86', '3:2:74', '8:2:84']);
  await page.locator('#undo').click();
  await page.locator('#undo').click();
  expect(places(await notes(page))).toEqual(['0:2:72', '3:2:74']);
});

test('studio: shift-click, cut and paste, into another instrument and past the end', async ({ page }) => {
  const at = await openStudio(page);
  await page.locator('#select').click();
  await page.mouse.click(...at(0, 72));
  await page.keyboard.down('Shift');
  await page.mouse.click(...at(3, 74));
  await page.keyboard.up('Shift');
  await page.keyboard.press('Control+x');
  expect(await notes(page)).toHaveLength(0);

  const box = await page.locator('#canvas').boundingBox();
  await page.mouse.click(box.x + 92 + 30 * 24 + 4, box.y + 10); // Playhead on step 30 of 32.
  await page.locator('.lane-name').nth(3).click();
  await page.keyboard.press('Control+v');
  expect(places(await notes(page, 'piano'))).toEqual(['30:2:72', '33:2:74']);
  expect((await song(page)).bars).toBe(3);

  await page.locator('.lane-name').nth(2).click(); // Melody notes do not fit the drums.
  await page.keyboard.press('Control+v');
  await expect(page.locator('#status')).toHaveClass(/error/);
});

test('studio: rhythm, effects, tap tempo and MIDI', async ({ page }) => {
  await openStudio(page);
  await page.locator('#rhythm').selectOption({ label: 'Maqsum' });
  const kicks = (await notes(page, 'drum')).filter((n) => n.p === 0).map((n) => n.s);
  expect(kicks).toEqual([0, 8, 16, 24]);
  await expect(page.locator('#current')).toHaveText('Drums');

  for (const id of ['swing', 'room', 'echo']) await page.locator(`#${id}`).fill('0.3');
  expect(await song(page)).toMatchObject({ swing: 0.3, room: 0.3, echo: 0.3 });
  await page.locator('#undo').click();
  expect((await song(page)).echo).toBe(0);

  for (let i = 0; i < 5; i++) {
    await page.locator('#tap').dispatchEvent('pointerdown');
    await page.waitForTimeout(400);
  }
  const { bpm } = await song(page);
  expect(bpm).toBeGreaterThan(105);
  expect(bpm).toBeLessThan(155);

  const [download] = await Promise.all([page.waitForEvent('download'), page.locator('#midi').click()]);
  expect(download.suggestedFilename()).toBe('Test.mid');
});

test('sound: swing delays, echo repeats, and the metronome is not exported', async ({ page }) => {
  await page.goto('editor.html');
  const result = await page.evaluate(async () => {
    const { renderSong, Player } = await import('./engine.js');
    const { emptySong } = await import('./song.js');
    const make = (step, id, pitch, extra) => {
      const song = { ...emptySong(), bpm: 120, bars: 1, room: 0, ...extra };
      song.tracks[id].notes = [{ s: step, l: 1, p: pitch, v: 1 }];
      return song;
    };
    const onset = async (song) => {
      const data = (await renderSong(song)).getChannelData(0);
      return data.findIndex((v) => Math.abs(v) > 0.02) / 44100;
    };
    const energy = async (song, from, to) => {
      const data = (await renderSong(song)).getChannelData(0).subarray(from * 44100, to * 44100);
      return data.reduce((sum, v) => sum + v * v, 0);
    };
    const live = async (metronome) => {
      const player = new Player(() => emptySong());
      player.metronome = metronome;
      await player.play();
      const clicks = player.voices.size;
      player.stop();
      return clicks;
    };
    return {
      swing: (await onset(make(1, 'drum', 1, { swing: 1 }))) - (await onset(make(1, 'drum', 1))),
      onBeat: (await onset(make(2, 'drum', 1, { swing: 1 }))) - (await onset(make(2, 'drum', 1))),
      dry: await energy(make(0, 'piano', 72), 1.2, 2),
      echo: await energy(make(0, 'piano', 72, { echo: 1 }), 1.2, 2),
      drumEcho: (await energy(make(0, 'drum', 1, { echo: 1 }), 0, 2)) / (await energy(make(0, 'drum', 1), 0, 2)),
      clicks: [await live(false), await live(true)],
    };
  });
  expect(result.swing).toBeCloseTo(0.0625, 2);
  expect(result.onBeat).toBeCloseTo(0, 3);
  expect(result.echo).toBeGreaterThan(result.dry * 20 + 0.001);
  expect(result.drumEcho).toBeCloseTo(1, 2);
  expect(result.clicks).toEqual([0, 1]);
});

test('popup: rhythm, tempo and copying a bar', async ({ page }) => {
  await page.goto('popup.html');
  await page.locator('#rhythm').selectOption({ label: 'Dance' });
  expect((await notes(page, 'drum')).filter((n) => n.p === 0 && n.s < 16).map((n) => n.s)).toEqual([0, 4, 8, 12]);
  await page.locator('#bpm').fill('500');
  await page.locator('#bpm').press('Tab');
  await expect(page.locator('#bpm')).toHaveValue('240');
  expect((await song(page)).bpm).toBe(240);

  for (let i = 0; i < 7; i++) await page.locator('#next-bar').click();
  await page.locator('#copy-bar').click(); // The last bar: the song grows.
  await expect(page.locator('#bar')).toHaveText('Bar 9/9');
  const bar = (list, n) => list.filter((x) => Math.floor(x.s / 16) === n).map((x) => `${x.s % 16}:${x.p}`).sort();
  for (const id of ['drum', 'qanun']) {
    const list = await notes(page, id);
    expect(bar(list, 8).length).toBeGreaterThan(0);
    expect(bar(list, 8)).toEqual(bar(list, 7));
  }
  await page.locator('#undo').click();
  await expect(page.locator('#bar')).toHaveText('Bar 8/8');
});

test('the new controls fit in every language', async ({ page }) => {
  for (const lang of ['en', 'az', 'ru']) {
    await page.goto(`editor.html?lang=${lang}`);
    for (const row of ['.top', '.extras', '.tools']) {
      const height = (await page.locator(row).boundingBox()).height;
      expect(height, `${lang} ${row} is on one line`).toBeLessThan(66);
    }
    await page.setViewportSize({ width: 440, height: 600 });
    await page.goto(`popup.html?lang=${lang}`);
    const size = await page.evaluate(() => [document.documentElement.scrollWidth, document.body.offsetHeight]);
    expect(size[0], `${lang} popup width`).toBe(440);
    expect(size[1], `${lang} popup height`).toBeLessThanOrEqual(600); // Chrome's limit for popups.
    await page.setViewportSize({ width: 1360, height: 820 });
  }
});
