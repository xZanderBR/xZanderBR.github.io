import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

const ci = readFileSync('.github/workflows/ci.yml', 'utf8');
const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const playwright = String(pkg.devDependencies['@playwright/test']).replace(/^[\^~]/, '');

// CI runs inside Playwright's image, whose browsers must match the installed
// @playwright/test. If Dependabot bumps one, this fails until the other moves too.
test('CI uses the Playwright image that matches @playwright/test', () => {
  const image = ci.match(/mcr\.microsoft\.com\/playwright:v([\d.]+)-/)?.[1];
  expect(image).toBe(playwright);
});

test('CI never installs browsers or Linux packages itself', () => {
  expect(ci).not.toMatch(/playwright install/);
  expect(ci).not.toMatch(/apt-get/);
});

// Composite actions that call ${{ github.action_path }} scripts break inside a
// container job (the path points at the host), so lychee runs as a plain binary.
test('CI runs lychee directly, not through its composite action', () => {
  expect(ci).not.toMatch(/lycheeverse\/lychee-action/);
  expect(ci).toMatch(/lychee-x86_64-unknown-linux-gnu\.tar\.gz/);
});

// Pushes to other branches already run as their PR; running both doubled every check.
test('CI runs pushes only for main, and once per pull request', () => {
  expect(ci).toMatch(/^on:\n {2}push:\n {4}branches: \[main\]\n {2}pull_request:/m);
});

// Without this, two quick pushes to main could finish out of order and deploy the older one.
test('a newer run cancels the older one for the same branch or pull request', () => {
  expect(ci).toMatch(
    /^concurrency:\n {2}group: ci-\$\{\{ github\.event\.pull_request\.number \|\| github\.ref \}\}\n {2}cancel-in-progress: true$/m,
  );
});

test('a failed run keeps the test traces and the Lighthouse reports', () => {
  const upload = ci.slice(ci.indexOf('actions/upload-artifact'));
  expect(upload).toMatch(/test-results\//);
  expect(upload).toMatch(/\.lighthouseci\//);
});

test('Playwright keeps a trace and screenshot of failures', async () => {
  const { default: config } = await import('../../playwright.config');
  expect(config.use?.trace).toBe('on-first-retry');
  expect(config.use?.screenshot).toBe('only-on-failure');
});

// The scrollbar project is for layout.spec only; plain chromium already runs the rest.
test('each test file runs once per browser', async () => {
  const { default: config } = await import('../../playwright.config');
  const project = (name: string) => config.projects!.find((p) => p.name === name)!;
  const scrollbars = project('chromium-scrollbars').testMatch as RegExp;
  expect(scrollbars.test('tests/e2e/layout.spec.ts')).toBe(true);
  expect(scrollbars.test('tests/e2e/wide-layout.spec.ts')).toBe(false);
  expect((project('chromium').testIgnore as RegExp).test('tests/e2e/layout.spec.ts')).toBe(true);
});

// astro dev also uses 4321; tests reusing it would test the dev server, not a build.
test('end-to-end tests run on their own port', async () => {
  const { default: config } = await import('../../playwright.config');
  const server = config.webServer as { url: string };
  expect(new URL(server.url).port).not.toBe('4321');
});

test('Lighthouse checks every page', async () => {
  const { pages } = await import('../e2e/pages');
  const lighthouse = JSON.parse(readFileSync('lighthouserc.json', 'utf8'));
  expect(lighthouse.ci.collect.url).toEqual(pages);
});

// Bumping @playwright/test also needs the CI image tag changed by hand, so it gets its own
// pull request instead of holding up every other update.
test('Dependabot updates Playwright on its own and groups the Actions updates', () => {
  const dependabot = readFileSync('.github/dependabot.yml', 'utf8');
  expect(dependabot).toMatch(/playwright:\n {8}patterns: \['@playwright\/test'\]/);
  expect(dependabot).toMatch(/exclude-patterns: \['@playwright\/test'\]/);
  expect(dependabot.slice(dependabot.indexOf('github-actions'))).toMatch(/groups:/);
});
