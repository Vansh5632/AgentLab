const { existsSync, readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { defineConfig, devices } = require('@playwright/test');

const rootDir = __dirname;
const fileEnv = {
  ...readEnvFile(resolve(rootDir, '.env')),
  ...readEnvFile(resolve(rootDir, '.env.local')),
};

for (const [key, value] of Object.entries(fileEnv)) {
  if (process.env[key] === undefined) process.env[key] = value;
}

const apiPort = process.env.AGENTLAB_E2E_API_PORT ?? '4400';
const webPort = process.env.AGENTLAB_E2E_WEB_PORT ?? '5174';
const apiUrl = `http://127.0.0.1:${apiPort}`;
const webUrl = `http://127.0.0.1:${webPort}`;

const serverEnv = {
  ...process.env,
  DATABASE_URL: ':memory:',
  PORT: apiPort,
  API_URL: apiUrl,
  APP_URL: webUrl,
};

module.exports = defineConfig({
  testDir: './tests/e2e',
  timeout: 90_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list'], ['html', { open: 'never' }]],
  outputDir: 'test-results/playwright',
  use: {
    baseURL: webUrl,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 1100 } },
    },
  ],
  webServer: [
    {
      command: 'pnpm --filter @agentlab/api start',
      url: `${apiUrl}/api/projects`,
      env: serverEnv,
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      command: `pnpm --filter @agentlab/web dev -- --host 127.0.0.1 --port ${webPort}`,
      url: webUrl,
      env: serverEnv,
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});

function readEnvFile(path: string): Record<string, string> {
  if (!existsSync(path)) return {};
  const entries: Record<string, string> = {};
  for (const rawLine of readFileSync(path, 'utf8').split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const match = /^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/.exec(line);
    if (!match) continue;
    const [, key, rawValue] = match;
    if (!key || rawValue === undefined) continue;
    entries[key] = stripQuotes(rawValue.trim());
  }
  return entries;
}

function stripQuotes(value: string): string {
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    return value.slice(1, -1);
  }
  return value;
}
