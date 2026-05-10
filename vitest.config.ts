import { defineConfig } from 'vitest/config';
import path from 'node:path';

// Plan 01-04: Vitest browser mode (Playwright/Chromium) so OffscreenCanvas and
// createImageBitmap are real (happy-dom does not provide them — see 01-03 SUMMARY).
export default defineConfig({
  test: {
    include: ['test/**/*.test.ts', 'test/**/*.test.tsx'],
    browser: {
      enabled: true,
      provider: 'playwright',
      name: 'chromium',
      headless: true,
    },
    setupFiles: ['./test/setup/canvas-env.ts'],
  },
  resolve: {
    alias: { '@': path.resolve(__dirname, './src') },
  },
});
