import { defineConfig } from '@playwright/test';

// The tests get their own port: 5173 is the game's (start.cmd) and is also used by other projects on this PC,
// whose test runs start and kill a server there.
const PORT = Number(process.env.RD_TEST_PORT ?? 5183);

export default defineConfig({
  testDir: 'tests',
  testMatch: '**/*.spec.ts',
  outputDir: 'tests/test-results',
  // One at a time: the fps tests measure real frame rates, and parallel pages under software rendering starve each other.
  workers: 1,
  webServer: {
    command: `npm run dev -- --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: true,
    // the game's defaults are the real time in Seattle and a start on foot; tests that read pixels need one light, and tests drive
    env: { VITE_RD_TIME: 'noon', VITE_RD_START: 'car' },
  },
  use: {
    baseURL: `http://localhost:${PORT}`,
    launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
  },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
});
