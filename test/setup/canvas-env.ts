// Plan 01-04 — Vitest setup: hard-fail if the runtime lacks OffscreenCanvas /
// createImageBitmap so a future migration off browser mode can't silently degrade.
if (typeof OffscreenCanvas === 'undefined' || typeof createImageBitmap === 'undefined') {
  throw new Error(
    'Test env lacks OffscreenCanvas/createImageBitmap. Use Vitest browser mode (see vitest.config.ts).',
  );
}
