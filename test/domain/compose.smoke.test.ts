import { describe, it, expect } from 'vitest';
import { compose } from '../../src/domain/compositor/compose';
import { SIZE_SPEC_BY_ID } from '../../src/domain/specs';

const hasOffscreenCanvas =
  typeof (globalThis as { OffscreenCanvas?: unknown }).OffscreenCanvas !== 'undefined' &&
  typeof (globalThis as { createImageBitmap?: unknown }).createImageBitmap !== 'undefined';

describe('compose() smoke', () => {
  it('canvas-environment bootstrap check (Plan 04 also relies on this)', () => {
    // Documenting host environment for Plan 04 setup. Both must be true for the
    // pixel-snapshot tests in Plan 04 to run; happy-dom currently lacks these,
    // which is why the rest of this suite skips gracefully.
    if (!hasOffscreenCanvas) {
      // eslint-disable-next-line no-console
      console.warn(
        '[compose.smoke] OffscreenCanvas/createImageBitmap NOT available in this Vitest env (happy-dom). ' +
          'Plan 04 will switch to a canvas-capable env.',
      );
    }
    expect(typeof hasOffscreenCanvas).toBe('boolean');
  });

  it.skipIf(!hasOffscreenCanvas)(
    'returns image/png Blob for spec 1000x1000-gray with synthetic product bitmap',
    async () => {
      const productCanvas = new OffscreenCanvas(100, 100);
      const pctx = productCanvas.getContext('2d');
      if (!pctx) throw new Error('no 2d context for product canvas');
      pctx.fillStyle = 'red';
      pctx.fillRect(0, 0, 100, 100);
      const productBitmap = productCanvas.transferToImageBitmap();

      const spec = SIZE_SPEC_BY_ID['1000x1000-gray'];
      const blob = await compose(
        spec,
        { kind: 'color', hex: spec.grayHex ?? '#f7f7f7' },
        productBitmap,
        { cx: 0.5, cy: 0.5, scale: 0.8 },
      );
      expect(blob.type).toBe('image/png');
      expect(blob.size).toBeGreaterThan(0);
      // TODO(plan-04): pixel assertions (gray-bg at corner, red at center, blue emblem at 0.9/0.9)
    },
  );
});
