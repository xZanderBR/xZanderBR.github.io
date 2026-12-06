import { test, expect } from '@playwright/test';

test('home renders with the site title', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle('Zander Barajas | Software Engineer');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
});

test('each missing page reached from a link names its own address', async ({ page }) => {
  await page.goto('/');
  for (const path of ['/first-missing/', '/second-missing/']) {
    await page.evaluate((href) => {
      const a = Object.assign(document.createElement('a'), { href, textContent: href, id: 'go' });
      document.body.append(a);
    }, path);
    await page.locator('#go').click();
    await expect(page.locator('h1 [data-path]')).toHaveText(path);
  }
});
