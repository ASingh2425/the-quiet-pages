import { defineConfig, devices } from '@playwright/test';

// The public key every local Supabase uses. The tests never read .env.local, so they cannot reach a real project.
const LOCAL_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0';

/** Needs the local test backend. `npm run verify` starts it for you. */
export default defineConfig({
  testDir: './tests/e2e',
  testMatch: '*.spec.ts',
  timeout: 60_000,
  expect: { timeout: 12_000 },
  workers: 2,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:5174',
    launchOptions: process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {},
  },
  webServer: {
    command: 'npm run dev -- --port 5174 --strictPort',
    url: 'http://localhost:5174',
    env: { VITE_SUPABASE_URL: 'http://127.0.0.1:54321', VITE_SUPABASE_ANON_KEY: LOCAL_KEY },
  },
  projects: [
    { name: 'desktop', testIgnore: 'mobile.spec.ts', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    { name: 'phone', testMatch: 'mobile.spec.ts', use: { ...devices['Pixel 7'] } },
  ],
});
