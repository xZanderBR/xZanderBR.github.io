import { test, expect } from '@playwright/test';
import { profile } from '../../src/data/profile';

const WINDOWS_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140.0 Safari/537.36';
const MAC_UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 15_0) AppleWebKit/605.1.15 Safari/605.1.15';

// The palette hydrates when the browser is idle; wait for it before using shortcuts.
async function ready(page: import('@playwright/test').Page) {
  await page.goto('/');
  await expect(page.locator('[data-palette-ready]')).toHaveCount(1);
}

test.describe('Windows', () => {
  test.use({ userAgent: WINDOWS_UA });
  test('Ctrl+K opens the palette and Enter navigates', async ({ page }) => {
    await ready(page);
    await page.keyboard.press('Control+k');
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await page.keyboard.type('aztec');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/work\/aztec-list\/$/);
  });
});

test.describe('Mac', () => {
  test.use({ userAgent: MAC_UA });
  test('Cmd+K opens the palette', async ({ page }) => {
    await ready(page);
    await page.keyboard.press('Meta+k');
    await expect(page.getByRole('dialog')).toBeVisible();
  });
});

test('slash opens the palette, and typing slash inside it types', async ({ page }) => {
  await ready(page);
  await page.keyboard.press('/');
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  const input = dialog.getByRole('combobox');
  await page.keyboard.type('/k');
  await expect(input).toHaveValue('/k');
  await expect(dialog).toBeVisible();
});

test('Escape closes and returns focus to the trigger', async ({ page }) => {
  await ready(page);
  const trigger = page.getByRole('button', { name: 'Search' });
  await trigger.click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(trigger).toBeFocused();
});

test('copy email puts the address on the clipboard', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'Clipboard permissions are Chromium-only');
  test.skip(!profile.email, 'profile.email is not set yet');
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await ready(page);
  await page.getByRole('button', { name: 'Search' }).click();
  await page.getByRole('option', { name: 'Copy email' }).click();
  await expect(page.getByRole('status')).toHaveText('Email copied');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(profile.email);
});

// Cmd+K where the browser says Mac, Ctrl+K everywhere else.
async function shortcut(page: import('@playwright/test').Page) {
  const mac = await page.evaluate(() => /Mac|iPhone|iPad/.test(navigator.userAgent));
  return mac ? 'Meta+k' : 'Control+k';
}

test('closes when you go back a page, and opens again after', async ({ page }) => {
  await ready(page);
  await page.getByTestId('project-card').first().click();
  await expect(page).toHaveURL(/\/work\//);
  const search = page.getByRole('button', { name: 'Search' });
  await search.click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('dialog')).toBeHidden();
  await search.click();
  await expect(page.getByRole('dialog')).toBeVisible();
});

test('the Search button works before the page has finished loading', async ({ page }) => {
  // Hold every image, so the page's load event can't fire.
  let release = () => {};
  const held = new Promise<void>((go) => (release = go));
  await page.route(/\.(avif|webp|png|jpe?g)$/, async (route) => {
    await held;
    await route.continue().catch(() => {});
  });
  await page.goto('/work/aztec-list/', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Search' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  release();
});

test('the shortcuts leave an open screenshot viewer alone', async ({ page }) => {
  await page.goto('/work/rivals-toolkit/');
  await expect(page.locator('[data-palette-ready]')).toHaveCount(1);
  await page.locator('[data-main] a[data-lightbox]').first().click();
  const viewer = page.locator('#lightbox');
  await expect(viewer).toBeVisible();
  await page.keyboard.press(await shortcut(page));
  await page.keyboard.press('/');
  await page.waitForLoadState('networkidle');
  await expect(page.locator('[cmdk-root]')).toHaveCount(0);
  // The viewer still takes clicks.
  await viewer.getByRole('button', { name: /close/ }).click({ timeout: 3000 });
  await expect(viewer).toBeHidden();
});

test('opens on a second try when loading it failed the first time', async ({ page }) => {
  let failed = false;
  await page.route(/\/_astro\/mount\.[\w-]+\.js$/, (route) => {
    if (failed) return route.continue();
    failed = true;
    return route.abort();
  });
  await ready(page);
  // The keyboard, not the mouse: hovering the button starts a fetch of its own.
  const failure = page.waitForEvent('requestfailed', (r) => /\/mount\./.test(r.url()));
  await page.keyboard.press(await shortcut(page));
  await failure;
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeHidden();
  // "/" only ever opens, so pressing it again can't close a palette that opened late.
  await expect(async () => {
    await page.keyboard.press('/');
    await expect(dialog).toBeVisible({ timeout: 1000 });
  }).toPass();
});

test('the highlighted result stands out from the rest', async ({ page }) => {
  await ready(page);
  await page.getByRole('button', { name: 'Search' }).click();
  const selected = page.locator('[cmdk-item][data-selected="true"]');
  await expect(selected).toHaveCount(1);
  const colours = await selected.evaluate((row) => {
    const box = row.closest('[data-slot="dialog-content"]')!;
    return {
      row: getComputedStyle(row).backgroundColor,
      box: getComputedStyle(box).backgroundColor,
      text: [row, ...row.querySelectorAll('span')].map((e) => getComputedStyle(e).color),
    };
  });
  // At least 3:1 against the palette behind it, and its text at least 4.5:1 against it.
  expect(contrast(colours.row, colours.box)).toBeGreaterThanOrEqual(3);
  for (const text of colours.text) expect(contrast(text, colours.row)).toBeGreaterThanOrEqual(4.5);
});

function contrast(a: string, b: string) {
  const lum = (css: string) => {
    const [r, g, b] = css
      .match(/[\d.]+/g)!
      .slice(0, 3)
      .map((v) => {
        const c = Number(v) / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

test('still opens after moving from the home page to a project', async ({ page }) => {
  await ready(page);
  const search = page.getByRole('button', { name: 'Search' });
  await search.click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByTestId('project-card').first().click();
  await expect(page).toHaveURL(/\/work\//);
  await search.click();
  await expect(page.getByRole('dialog')).toBeVisible();
});

test('the links that leave the site go to the right places', async ({ page }) => {
  // Outside pages are stubbed, so the test never loads them.
  await page.route(/^https:\/\/(github\.com|www\.linkedin\.com)\//, (r) =>
    r.fulfill({ contentType: 'text/html', body: '' }),
  );
  const cases: [string, RegExp][] = [
    ['GitHub', /^https:\/\/github\.com\/xZanderBR$/],
    ['LinkedIn', /^https:\/\/www\.linkedin\.com\/in\/xzanderbr$/],
    ['Source', /^https:\/\/github\.com\/xZanderBR\/xZanderBR\.github\.io$/],
  ];
  for (const [name, url] of cases) {
    await ready(page);
    await page.getByRole('button', { name: 'Search' }).click();
    await page.getByRole('option', { name, exact: true }).click();
    await expect(page).toHaveURL(url);
  }
  await ready(page);
  await page.getByRole('button', { name: 'Search' }).click();
  const pdf = page.waitForRequest((r) => new URL(r.url()).pathname === profile.resumeHref);
  await page
    .getByRole('option', { name: 'Resume (PDF)' })
    .click()
    .catch(() => {});
  await pdf;
});
