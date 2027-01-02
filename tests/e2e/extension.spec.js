import { test, expect, chromium } from '@playwright/test';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '../..');
// Chrome derives the ID of an unpacked extension from its folder.
const id = [...createHash('sha256').update(root).digest('hex').slice(0, 32)]
  .map((c) => String.fromCharCode(97 + parseInt(c, 16))).join('');

test('the real extension opens one studio from the popup', async () => {
  const context = await chromium.launchPersistentContext('', {
    channel: 'chromium',
    locale: 'en-US',
    args: [`--disable-extensions-except=${root}`, `--load-extension=${root}`],
  });
  const openStudio = async () => {
    const popup = await context.newPage();
    await popup.goto(`chrome-extension://${id}/popup.html`);
    await expect(popup.locator('.beat-row')).toHaveCount(4);
    await Promise.all([popup.waitForEvent('close'), popup.locator('#studio').click()]);
  };
  // Installing says thank you, in a single tab.
  const welcome = () => context.pages().filter((p) => p.url().endsWith('/thanks.html'));
  await expect.poll(() => welcome().length).toBe(1);
  await expect(welcome()[0].locator('h1')).toHaveText('Thank you for installing EXENTION');
  const studios = () => context.pages().filter((p) => p.url().endsWith('/editor.html'));
  await openStudio();
  await expect.poll(() => studios().length).toBe(1);
  await expect(studios()[0].locator('.lane')).toHaveCount(4);
  await openStudio();
  expect(studios()).toHaveLength(1);
  expect(welcome()).toHaveLength(1);
  await welcome()[0].locator('.languages [lang=az]').click();
  await expect(welcome()[0].locator('h1')).toContainText('təşəkkür');
  await welcome()[0].locator('main a').click();
  await expect.poll(() => studios().length).toBe(2);
  await context.close();
});
