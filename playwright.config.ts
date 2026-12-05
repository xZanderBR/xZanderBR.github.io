import { defineConfig, devices } from '@playwright/test';

// Not 4321, astro dev's port: a running dev server would otherwise be tested instead of a build.
const PORT = 4329;
const LAYOUT = /\/layout\.spec\.ts$/;

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    // A failure keeps a screenshot, and a retried one its trace, in test-results/.
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  // Firefox runs in CI (Linux). Locally it is opt-in with PW_FIREFOX=1, because
  // Playwright's Firefox build fails to launch on the newest macOS.
  projects: [
    // layout.spec runs in chromium-scrollbars instead: it checks overflow with real scrollbars.
    { name: 'chromium', testIgnore: LAYOUT, use: { ...devices['Desktop Chrome'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
    // Real scrollbars (Playwright hides them by default) for the overflow checks.
    {
      name: 'chromium-scrollbars',
      testMatch: LAYOUT,
      use: {
        ...devices['Desktop Chrome'],
        launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] },
      },
    },
    ...(process.env.CI || process.env.PW_FIREFOX
      ? [{ name: 'firefox', use: { ...devices['Desktop Firefox'] } }]
      : []),
  ],
  webServer: {
    command: process.env.CI
      ? `bun run preview --port ${PORT} --ignore-lock`
      : `bun run build && bun run preview --port ${PORT} --ignore-lock`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
