import { defineConfig, devices } from '@playwright/test'
// Runs against the production build in the installed Chrome. `npm run test:e2e` builds first.
export default defineConfig({
  testDir: 'tests/e2e',
  outputDir: 'test-results',
  fullyParallel: true,
  workers: 3,
  timeout: 20_000,
  use: { baseURL: 'http://localhost:4179', channel: 'chrome', locale: 'bn-BD', timezoneId: 'Asia/Dhaka', colorScheme: 'light', screenshot: 'only-on-failure' },
  projects: [
    { name: 'computer', use: { viewport: { width: 1280, height: 850 } } },
    { name: 'phone', use: { ...devices['Pixel 7'], channel: 'chrome', viewport: { width: 360, height: 740 } } },
  ],
  webServer: { command: 'npx vite preview --port 4179 --strictPort', port: 4179, reuseExistingServer: false },
})
