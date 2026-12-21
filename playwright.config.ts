import { defineConfig, devices } from '@playwright/test';

const memberFlows = process.env.FLUE_E2E_SUPABASE === '1';
const baseURL = 'http://127.0.0.1:3030';
if (memberFlows && !/^http:\/\/(?:localhost|127\.0\.0\.1):\d+$/.test(process.env.NEXT_PUBLIC_SUPABASE_URL ?? '')) {
  throw new Error('Member E2E requires an isolated local Supabase URL.');
}

export default defineConfig({
  testDir: './tests/browser',
  testMatch: memberFlows
    ? process.env.FLUE_E2E_KCD === '1' ? ['**/member.spec.ts', '**/kcd.spec.ts'] : '**/member.spec.ts'
    : '**/public.spec.ts',
  reporter: 'list',
  expect: { timeout: memberFlows ? 20000 : 5000 },
  use: { baseURL, channel: process.env.FLUE_BROWSER_CHANNEL || undefined },
  webServer: {
    command: `npm run ${memberFlows ? 'dev' : 'start'} -- --hostname 127.0.0.1 --port 3030`,
    url: baseURL,
    reuseExistingServer: false,
    env: memberFlows ? { NEXT_TELEMETRY_DISABLED: '1', NEXT_PUBLIC_SITE_URL: baseURL } : {
      NEXT_TELEMETRY_DISABLED: '1', NEXT_PUBLIC_SUPABASE_URL: '', NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: '', FLUE_DEV_SYMPTOM_LAB: 'true',
    },
  },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1440, height: 1000 } } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
});
