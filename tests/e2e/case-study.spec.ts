import { test, expect } from '@playwright/test';
import { slugs } from './pages';

for (const slug of slugs) {
  test(`${slug} renders title and meta`, async ({ page }) => {
    await page.goto(`/work/${slug}/`);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.locator('dl')).toContainText('Stack');
  });
}

// Struc-AI is an internal tool at Zander's employer, so its page stays an overview.
for (const slug of slugs.filter((s) => s !== 'struc-ai')) {
  test(`${slug} has an architecture diagram`, async ({ page }) => {
    await page.goto(`/work/${slug}/`);
    // Two layouts exist (wide and tall); exactly one shows, with a title.
    const visible = page.locator('[data-diagram] svg[role="img"]:visible');
    await expect(visible).toHaveCount(1);
    await expect(visible.locator('title')).toHaveCount(1);
  });
}

test('struc-ai stays an overview: no diagram, design details, roadmap or code link', async ({
  page,
}) => {
  await page.goto('/work/struc-ai/');
  const headings = page.locator('article h2');
  await expect(headings).toHaveText(['The problem', 'What I built', 'Results']);
  // A chart of results is fine; a diagram of how it works is not.
  await expect(page.locator('[data-diagram]')).toHaveCount(0);
  await expect(page.locator('svg[role="img"]:not([data-chart] svg)')).toHaveCount(0);
  // Details that must stay off this page are checked by the private copy rules (check:copy).
  await expect(page.locator('article')).toContainText('101 of 107');
  await expect(page.locator('dl')).toContainText('Claude API');
  await expect(page.locator('a[href*="struc-ai"]')).toHaveCount(0);
});

test('old URLs land on the 404 page with a way home', async ({ page }) => {
  const res = await page.goto('/pages/music.html');
  expect(res?.status()).toBe(404);
  await page.getByRole('link', { name: 'cd ~' }).click();
  await expect(page).toHaveURL(/\/$/);
});

test('Rivals Toolkit gives the same download count on its card and in its results', async ({
  page,
}) => {
  await page.goto('/');
  const proof = await page
    .getByTestId('project-card')
    .filter({ hasText: 'Rivals Toolkit' })
    .locator('[data-proof]')
    .textContent();
  const count = proof!.match(/[\d,]+\+?/)![0];
  await page.goto('/work/rivals-toolkit/');
  await expect(page.locator('h2#results ~ ul').first()).toContainText(`${count} downloads`);
});

// Live numbers from GitHub, fetched at build time (CI builds with a token).
test('Rivals Toolkit shows its live download count and last update', async ({ page }) => {
  await page.goto('/work/rivals-toolkit/');
  const sidebar = page.locator('[data-sidebar] dl');
  const value = (term: string) => sidebar.locator(`dt:text-is("${term}:") + dd`);
  await expect(value('Downloads')).toHaveText(/^\d{1,3}(,\d{3})*\+$/);
  await expect(value('Updated')).toHaveText(/^[A-Z][a-z]{2} \d{4}$/);
});

test('Pourtocol gives its team size and how its polling scales', async ({ page }) => {
  await page.goto('/work/pourtocol/');
  await expect(page.locator('[data-sidebar] dl')).toContainText('3-person team');
  await expect(page.locator('h2#results ~ ul').first()).toContainText('however many phones');
});
