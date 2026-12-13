import { defineConfig } from '@playwright/test'
const baseURL = 'http://127.0.0.1:15174'
export default defineConfig({
  testDir: 'tests/e2e',
  workers: 1,
  timeout: 240000,
  expect: { timeout: 15000 },
  use: { baseURL, channel: 'chrome', screenshot: 'only-on-failure' },
  webServer: {
    command: 'node scripts/dev.mjs',
    gracefulShutdown: { signal: 'SIGTERM', timeout: 12000 },
    env: {
      DD_TEST: '1',
      CLIENT_PORT: '15174',
      PORT: '13001',
      ML_PORT: '18001',
    },
    url: baseURL + '/api/ready',
    timeout: 60000,
    reuseExistingServer: false,
  },
})
