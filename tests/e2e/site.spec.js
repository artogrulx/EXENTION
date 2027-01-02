import { test, expect } from '@playwright/test';

for (const [lang, path] of [['en', './'], ['az', 'az.html'], ['ru', 'ru.html']]) {
  for (const width of [1360, 375]) {
    test(`site ${lang} at ${width}px: demo works and nothing overflows`, async ({ page }) => {
      const problems = [];
      page.on('console', (m) => ['error', 'warning'].includes(m.type()) && problems.push(m.text()));
      page.on('response', (r) => r.status() >= 400 && problems.push(r.url()));
      await page.setViewportSize({ width, height: 800 });
      await page.goto(path);
      const demo = page.frameLocator('iframe');
      await demo.locator('.cell').first().click();
      await expect(demo.locator('html')).toHaveAttribute('lang', lang);
      await expect(page.locator('.languages [aria-current]')).toHaveAttribute('lang', lang);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      await page.locator('.listen').first().click();
      await expect(page.locator('.listen').first()).toHaveAttribute('aria-pressed', 'true');
      const [download] = await Promise.all([page.waitForEvent('download'), page.locator('a[download]').first().click()]);
      expect(download.suggestedFilename()).toBe('EXENTION-Music-Studio.zip');
      const thanks = page.locator('#thanks');
      await expect(thanks).toBeVisible();
      await thanks.locator('a').click();
      await expect(thanks).toBeHidden();
      await expect(page.locator('.install')).toBeInViewport();
      await page.locator('.install ol a[download]').click();
      await thanks.locator('button').click();
      await expect(thanks).toBeHidden();
      expect(problems).toEqual([]);
    });
  }
}
