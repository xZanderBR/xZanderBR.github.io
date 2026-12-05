import { test, expect } from '@playwright/test';

const diagramPages = [
  '/work/rivals-toolkit/',
  '/work/licensing-platform/',
  '/work/aztec-list/',
  '/work/pourtocol/',
];

test('the first Tab reaches a skip link that moves focus to the main content', async ({
  page,
  browserName,
}) => {
  test.skip(browserName === 'webkit', 'WebKit skips links on Tab unless the OS setting is on');
  await page.goto('/');
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Skip to content' });
  await expect(skip).toBeFocused();
  await expect(skip).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.locator('main#main')).toBeFocused();
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('CSS transitions are effectively off, including in the palette', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('[data-palette-ready]')).toHaveCount(1);
    await page.getByRole('button', { name: 'Search' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    const durations = await page.evaluate(() =>
      [...document.querySelectorAll('*')]
        .map((el) => getComputedStyle(el).transitionDuration.split(',').map(parseFloat))
        .flat(),
    );
    expect(Math.max(...durations)).toBeLessThan(0.001);
  });
});

test.describe('diagrams on phones', () => {
  test.use({ viewport: { width: 375, height: 812 } });
  for (const path of diagramPages) {
    test(`${path} shows one tall diagram that fits the screen`, async ({ page }) => {
      await page.goto(path);
      const visible = page.locator('[data-diagram] svg[role="img"]:visible');
      await expect(visible).toHaveCount(1);
      expect((await visible.getAttribute('viewBox'))?.split(' ')[2]).toBe('340');
      const overflow = await visible.evaluate((svg) => {
        const fig = svg.closest('figure')!;
        return fig.scrollWidth - fig.clientWidth;
      });
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }
});

test.describe('diagrams on desktop', () => {
  for (const path of diagramPages) {
    test(`${path} shows the wide diagram`, async ({ page }) => {
      await page.goto(path);
      const visible = page.locator('[data-diagram] svg[role="img"]:visible');
      await expect(visible).toHaveCount(1);
      expect((await visible.getAttribute('viewBox'))?.split(' ')[2]).toBe('680');
    });
  }
});

// Tab through a page and list focused elements whose focus outline an ancestor cuts off.
async function clippedFocusOutlines(page: import('@playwright/test').Page, tab: string) {
  const clipped: string[] = [];
  for (let i = 0; i < 80; i++) {
    await page.keyboard.press(tab);
    const found = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      if (!el || el === document.body || el.dataset.tabbed) return 'done';
      el.dataset.tabbed = '';
      const cs = getComputedStyle(el);
      if (cs.outlineStyle === 'none') return null;
      const grow = Math.max(0, parseFloat(cs.outlineOffset) + parseFloat(cs.outlineWidth));
      const box = el.getBoundingClientRect();
      for (let a = el.parentElement; a; a = a.parentElement) {
        const s = getComputedStyle(a);
        if (s.overflowX === 'visible' && s.overflowY === 'visible') continue;
        const c = a.getBoundingClientRect();
        const inside =
          box.left - grow >= c.left + parseFloat(s.borderLeftWidth) - 0.5 &&
          box.top - grow >= c.top + parseFloat(s.borderTopWidth) - 0.5 &&
          box.right + grow <= c.right - parseFloat(s.borderRightWidth) + 0.5 &&
          box.bottom + grow <= c.bottom - parseFloat(s.borderBottomWidth) + 0.5;
        if (!inside) return (el.textContent || el.tagName).trim().replace(/\s+/g, ' ').slice(0, 40);
      }
      return null;
    });
    if (found === 'done') break;
    if (found) clipped.push(found);
  }
  return clipped;
}

for (const path of ['/', '/work/pourtocol/', '/work/rivals-toolkit/']) {
  test(`${path} never cuts off a focus outline`, async ({ page, browserName }) => {
    await page.goto(path);
    // WebKit only tabs to links with Alt held (or the OS setting on).
    const clipped = await clippedFocusOutlines(page, browserName === 'webkit' ? 'Alt+Tab' : 'Tab');
    expect(clipped).toEqual([]);
  });
}

test('screen readers hear each project by its name, not the folder listing', async ({ page }) => {
  await page.goto('/');
  for (const card of await page.getByTestId('project-card').all()) {
    const title = (await card.locator('[data-title]').textContent())!.trim();
    await expect(card).toHaveAccessibleName(new RegExp(`^${title}`));
  }
  const head = page.getByTestId('commit').first().getByText('(HEAD -> main)');
  await expect(head).toHaveAttribute('aria-hidden', 'true');
});

test('the clip button says which clip it plays', async ({ page }) => {
  await page.goto('/work/aztec-list/');
  await expect(page.locator('[data-hero] [data-clip-toggle]')).toHaveAccessibleName(
    /^(Play|Pause) video: .*shopping assistant/i,
  );
});

test('the screenshot viewer close button is at least 24px', async ({ page }) => {
  await page.goto('/work/rivals-toolkit/');
  await page.locator('[data-main] a[data-lightbox]').first().click();
  const box = (await page
    .getByRole('dialog')
    .getByRole('button', { name: /close/ })
    .boundingBox())!;
  expect(box.width).toBeGreaterThanOrEqual(24);
  expect(box.height).toBeGreaterThanOrEqual(24);
});

test('the contact box has a heading', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 2, name: 'Contact', exact: true })).toHaveCount(
    1,
  );
});

test('the palette search box is named and shows focus', async ({ page }) => {
  await page.goto('/');
  const trigger = page.getByRole('button', { name: 'Search' });
  await expect(trigger).toHaveAttribute('aria-haspopup', 'dialog');
  await trigger.click();
  const input = page.getByRole('dialog').getByRole('combobox', { name: 'Search the site' });
  await expect(input).toBeFocused();
  const ring = await input.evaluate((el) => {
    const wrap = el.closest('[data-slot="input-group"]') ?? el;
    const a = getComputedStyle(el);
    const b = getComputedStyle(wrap);
    return [a.outlineStyle !== 'none' ? a.outlineColor : '', b.borderColor, b.boxShadow].join(' ');
  });
  expect(ring).toContain('rgb(79, 182, 216)');
});
