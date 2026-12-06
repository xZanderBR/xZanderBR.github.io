import { test, expect } from '@playwright/test';
import { pages } from './pages';

for (const path of ['/', '/work/aztec-list/']) {
  test(`${path} has canonical and preview image meta`, async ({ page, request }) => {
    await page.goto(path);
    const og = await page.locator('meta[property="og:image"]').getAttribute('content');
    expect(og).toMatch(/^https:\/\/xzanderbr\.github\.io\/og\/.+\.png$/);
    const res = await request.get(new URL(og!).pathname);
    expect(res.status()).toBe(200);
    expect(res.headers()['content-type']).toContain('image/png');
    const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
    expect(canonical).toBe(`https://xzanderbr.github.io${path}`);
    await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute(
      'content',
      'summary_large_image',
    );
  });
}

test('the sitemap lists every page and leaves out the 404', async ({ request }) => {
  const index = await request.get('/sitemap-index.xml');
  expect(index.status()).toBe(200);
  const sitemap = new URL((await index.text()).match(/<loc>([^<]+)<\/loc>/)![1]).pathname;
  const urls = [...(await (await request.get(sitemap)).text()).matchAll(/<loc>([^<]+)<\/loc>/g)]
    .map((m) => new URL(m[1]).pathname)
    .sort();
  expect(urls).toEqual([...pages].sort());
});

for (const path of pages) {
  test(`${path} describes itself fully for search and link previews`, async ({ page }) => {
    await page.goto(path);
    const meta = (selector: string) => page.locator(`meta[${selector}]`).getAttribute('content');
    const description = (await meta('name="description"'))!;
    expect(description.length).toBeGreaterThanOrEqual(120);
    expect(description.length).toBeLessThanOrEqual(160);
    expect(await meta('name="theme-color"')).toBe('#0d1117');
    expect(await meta('property="og:site_name"')).toBe('Zander Barajas');
    expect(await meta('property="og:locale"')).toBe('en_US');
    expect(await meta('property="og:image:alt"')).toMatch(/.{10,}/);
    expect(await meta('name="twitter:image:alt"')).toBe(await meta('property="og:image:alt"'));
    expect(await meta('property="og:type"')).toBe(path === '/' ? 'website' : 'article');
  });
}

test('each case study tells search engines it is a work by the person on the home page', async ({
  page,
}) => {
  await page.goto('/');
  const home = JSON.parse(
    (await page.locator('script[type="application/ld+json"]').textContent())!,
  );
  const personId = home['@graph'].find((n: { '@type': string }) => n['@type'] === 'Person')['@id'];
  for (const path of pages.slice(1)) {
    await page.goto(path);
    const work = JSON.parse(
      (await page.locator('script[type="application/ld+json"]').textContent())!,
    );
    expect(work['@type']).toBe('CreativeWork');
    expect(work.name).toBe(
      await page
        .locator('h1')
        .textContent()
        .then((t) => t!.trim()),
    );
    expect(work.author['@id']).toBe(personId);
  }
});
