import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// Screenshots open larger in a viewer; clips, the YouTube embed and charts don't.
const withShots = ['/work/rivals-toolkit/', '/work/aztec-list/', '/work/pourtocol/'];
const shots = 'article picture:not([data-embed] picture)';

for (const path of withShots) {
  test(`${path} links every screenshot to its full-size file`, async ({ page, request }) => {
    await page.goto(path);
    const pictures = page.locator(shots);
    expect(await pictures.count()).toBeGreaterThan(0);
    for (const picture of await pictures.all()) {
      const link = picture.locator('xpath=ancestor::a[@data-lightbox]');
      await expect(link).toHaveCount(1);
      const href = (await link.getAttribute('href'))!;
      const res = await request.get(href);
      expect(res.status()).toBe(200);
      expect(res.headers()['content-type']).toMatch(/^image\//);
      const source = Number(await picture.locator('img').getAttribute('width'));
      const full = await page.evaluate(async (src) => {
        const img = new Image();
        img.src = src;
        await img.decode();
        return img.naturalWidth;
      }, href);
      expect(full).toBe(source);
    }
    await expect(
      page.locator('[data-embed] a[data-lightbox], [data-chart] a[data-lightbox]'),
    ).toHaveCount(0);
    await expect(page.locator('a[data-lightbox] video')).toHaveCount(0);
  });
}

test.describe('the viewer', () => {
  test.use({ viewport: { width: 1280, height: 900 } });

  test('opens a screenshot at full size with its caption and file name', async ({ page }) => {
    await page.goto('/work/aztec-list/');
    const link = page.locator('[data-main] a[data-lightbox]').first();
    const alt = await link.locator('img').getAttribute('alt');
    await link.click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    const img = dialog.locator('img');
    await expect(img).toHaveAttribute('alt', alt!);
    await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBe(2560);
    await expect(dialog).toContainText('search.png');
    await expect(dialog).toContainText('Smart search ranks listings');
    await expect(dialog.getByRole('link', { name: /open full size/ })).toHaveAttribute(
      'target',
      '_blank',
    );
  });

  test('shows the right screenshot at its final size while the full-size file loads', async ({
    page,
  }) => {
    await page.goto('/work/aztec-list/');
    const links = page.locator('[data-main] a[data-lightbox]');
    const fullSize = await links.evaluateAll((els) => els.map((a) => a.getAttribute('href')));
    // Hold each full-size file until the test lets it through, as on a slow connection.
    const held = new Map<string, () => void>();
    await page.route(
      (url) => fullSize.includes(url.pathname),
      async (route) => {
        await new Promise<void>((go) => held.set(new URL(route.request().url()).pathname, go));
        await route.continue();
      },
    );
    const dialog = page.getByRole('dialog');
    const shown = dialog.locator('img');
    const box = async () => {
      const b = (await shown.boundingBox())!;
      return [Math.round(b.width), Math.round(b.height)];
    };

    // Open one screenshot, then another: each time the window shows that screenshot (the copy
    // already on the page) at the size it keeps once the full-size file arrives.
    for (const link of await links.all()) {
      const href = (await link.getAttribute('href'))!;
      const thumb = link.locator('img');
      await thumb.scrollIntoViewIfNeeded();
      await expect
        .poll(() => thumb.evaluate((i: HTMLImageElement) => i.naturalWidth))
        .toBeGreaterThan(0);
      const onPage = await thumb.evaluate((i: HTMLImageElement) => i.currentSrc);

      await link.click();
      await expect(dialog).toBeVisible();
      await expect.poll(() => held.has(href)).toBe(true);
      // Routing turns off the browser cache, so here the copy from the page loads again
      // rather than showing at once.
      await expect.poll(() => shown.evaluate((i: HTMLImageElement) => i.currentSrc)).toBe(onPage);
      const whileLoading = await box();

      held.get(href)!();
      await expect.poll(() => shown.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBe(2560);
      expect(new URL(await shown.evaluate((i: HTMLImageElement) => i.currentSrc)).pathname).toBe(
        href,
      );
      expect(await box()).toEqual(whileLoading);
      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
    }
  });

  test('closes with Esc, the close button or a click outside the image', async ({ page }) => {
    await page.goto('/work/rivals-toolkit/');
    const link = page.locator('[data-main] a[data-lightbox]').first();
    const dialog = page.getByRole('dialog');

    await link.click();
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(link).toBeFocused();

    await link.click();
    await dialog.getByRole('button', { name: /close/ }).click();
    await expect(dialog).toBeHidden();

    await link.click();
    await expect(dialog).toBeVisible();
    await page.mouse.click(8, 8);
    await expect(dialog).toBeHidden();
  });

  test('closing leaves the page where it was, with focus back on the screenshot', async ({
    page,
  }) => {
    await page.goto('/work/aztec-list/');
    const link = page.locator('[data-main] a[data-lightbox]').first();
    const dialog = page.getByRole('dialog');
    const top = await link.evaluate((el) => el.getBoundingClientRect().top + scrollY);
    const closers = [
      () => page.mouse.click(8, 8),
      () => page.keyboard.press('Escape'),
      () => dialog.getByRole('button', { name: /close/ }).click(),
    ];
    for (const close of closers) {
      // The screenshot sits half off the bottom of the screen, where focusing it would scroll.
      await page.evaluate((y) => scrollTo(0, y - 600), top);
      const before = await page.evaluate(() => scrollY);
      const box = (await link.boundingBox())!;
      await page.mouse.click(box.x + 40, box.y + 40);
      await expect(dialog).toBeVisible();
      await close();
      await expect(dialog).toBeHidden();
      await expect(link).toBeFocused();
      expect(await page.evaluate(() => scrollY)).toBe(before);
    }
  });

  test('opens from the keyboard', async ({ page }) => {
    await page.goto('/work/rivals-toolkit/');
    await page.locator('[data-main] a[data-lightbox]').first().focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('dialog')).toBeVisible();
  });

  test('leaves Cmd or Ctrl clicks to open the file in a new tab', async ({ page, context }) => {
    await page.goto('/work/rivals-toolkit/');
    const opened = context.waitForEvent('page');
    await page
      .locator('[data-main] a[data-lightbox]')
      .first()
      .click({ modifiers: ['ControlOrMeta'] });
    await (await opened).close();
    await expect(page.getByRole('dialog')).toBeHidden();
  });

  test('still works after opening the project from the home page', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('project-card').filter({ hasText: 'Pourtocol' }).click();
    await expect(page).toHaveURL(/\/work\/pourtocol\/$/);
    await page.locator('[data-main] a[data-lightbox]').first().click();
    await expect(page.getByRole('dialog')).toBeVisible();
  });

  test('has no axe violations while open', async ({ page }) => {
    await page.goto('/work/rivals-toolkit/');
    await page.locator('[data-main] a[data-lightbox]').first().click();
    await expect(page.getByRole('dialog')).toBeVisible();
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.length} node(s)`)).toEqual([]);
  });
});

test.describe('the viewer on a phone', () => {
  test.use({ viewport: { width: 375, height: 812 } });
  test('fits the screen', async ({ page }) => {
    await page.goto('/work/aztec-list/');
    await page.locator('[data-main] a[data-lightbox]').first().click();
    const img = page.getByRole('dialog').locator('img');
    // Measure the full-size file, once it has replaced the copy from the page.
    await expect.poll(() => img.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBe(2560);
    const box = await img.boundingBox();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(375);
  });
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('a screenshot still opens its full-size file', async ({ page }) => {
    await page.goto('/work/rivals-toolkit/');
    await page.locator('[data-main] a[data-lightbox]').first().click();
    await expect(page).toHaveURL(/\/_astro\/[\w.-]+\.webp$/);
  });
});

test('every link on a case study points somewhere, so search engines can follow it', async ({
  page,
}) => {
  for (const path of withShots) {
    await page.goto(path);
    await expect(page.locator('a:not([href])')).toHaveCount(0);
  }
});
