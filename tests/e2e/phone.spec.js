import { test, expect, devices } from '@playwright/test';

const { defaultBrowserType, ...phone } = devices['Pixel 7'];
test.use(phone);

const notes = async (page) => (await page.evaluate(() => JSON.parse(localStorage.getItem('song')))).tracks.qanun.notes;

test.beforeEach(({ page }) => {
  page.on('pageerror', (error) => { throw error; });
});

test(`phone (${defaultBrowserType}): tapping adds a note, dragging scrolls, notes can be moved`, async ({ page }) => {
  await page.goto('editor.html');
  await page.locator('#new').tap();
  const roll = page.locator('#roll');
  const box = await roll.boundingBox();
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const drag = async ([x1, y1], [x2, y2]) => {
    await touch('touchStart', x1, y1);
    for (let i = 1; i <= 5; i++) await touch('touchMove', x1 + ((x2 - x1) * i) / 5, y1 + ((y2 - y1) * i) / 5);
    await touch('touchEnd');
  };
  const [x, y] = [box.x + 92 + 4 * 24 + 6, box.y + 24 + 5 * 20 + 10];

  await page.touchscreen.tap(x, y);
  const [note] = await notes(page);
  expect(note).toMatchObject({ s: 4, l: 2 });

  await drag([x + 2, y], [x + 50, y]); // On the note: it moves two steps.
  expect((await notes(page))[0]).toMatchObject({ s: 6, l: 2, p: note.p });

  const before = await roll.evaluate((el) => [el.scrollLeft, el.scrollTop]);
  await drag([box.x + 300, box.y + 250], [box.x + 150, box.y + 200]); // On empty space: it scrolls.
  const after = await roll.evaluate((el) => [el.scrollLeft, el.scrollTop]);
  expect(after[0] - before[0]).toBeCloseTo(150, -1);
  expect(after[1] - before[1]).toBeCloseTo(50, -1);
  expect(await notes(page)).toHaveLength(1);
});

test('phone: the notes get most of the screen, upright and sideways', async ({ page }) => {
  for (const lang of ['en', 'az', 'ru']) {
    for (const [width, height, share] of [[412, 839, 0.5], [360, 640, 0.4], [863, 360, 0.5]]) {
      await page.setViewportSize({ width, height });
      await page.goto(`editor.html?lang=${lang}`);
      const size = await page.evaluate(() => ({
        roll: document.querySelector('#roll').clientHeight,
        page: [document.documentElement.scrollWidth, document.documentElement.scrollHeight],
      }));
      expect(size.page, `${lang} ${width}`).toEqual([width, height]);
      expect(size.roll / height, `${lang} ${width}`).toBeGreaterThan(share);
      await expect(page.locator('#play')).toBeInViewport({ ratio: 1 });
      await expect(page.locator('#metronome')).toBeHidden();
    }
  }
  await page.locator('#more').tap();
  await expect(page.locator('#metronome')).toBeVisible();
  await page.locator('#midi').scrollIntoViewIfNeeded();
  await expect(page.locator('#midi')).toBeInViewport();
});

test('phone: the popup follows the screen width', async ({ page }) => {
  for (const width of [412, 360]) {
    await page.setViewportSize({ width, height: 700 });
    await page.goto('popup.html');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }
});
