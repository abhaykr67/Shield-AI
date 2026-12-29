import { defineConfig } from '@playwright/test';

// Tests load dist/, so run `npm run build` first (npm run test:e2e does both).
export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  workers: 4,
  timeout: 45_000,
  expect: { timeout: 15_000 }, // a fresh profile loads both models and the phishing list first
});
