/**
 * Plan 01-04 Task 3: main-thread vs OffscreenCanvas Web-Worker parity.
 *
 * Asserts byte-identical PNG output — this is the operationalized form of D-10
 * "Compose-Once, Render-Twice" and FND-04's WYSIWYG guarantee. Phase 5 will
 * extend this harness into the worker pool.
 */

import { describe, it, expect } from 'vitest';
import { compose } from '@/domain/compositor/compose';
import { SIZE_SPEC_BY_ID } from '@/domain/specs';
import { makeSyntheticCutout, SYNTHETIC_PRESETS } from '../fixtures/cutouts/synthetic';

describe('compose() main-thread vs OffscreenCanvas-worker parity', () => {
  it('produces byte-identical PNG output for the same inputs', async () => {
    const spec = SIZE_SPEC_BY_ID['1000x1000-gray'];
    const placement = { cx: 0.5, cy: 0.5, scale: 0.8 };

    // Two independent bitmaps from the same deterministic preset — the worker
    // path transfers ownership, so we cannot reuse the main-thread bitmap.
    const cutoutMain = await makeSyntheticCutout(SYNTHETIC_PRESETS.square);
    const cutoutWorker = await makeSyntheticCutout(SYNTHETIC_PRESETS.square);

    // Main-thread compose:
    const blobMain = await compose(
      spec,
      { kind: 'color', hex: spec.grayHex ?? '#f7f7f7' },
      cutoutMain,
      placement,
    );
    const bytesMain = new Uint8Array(await blobMain.arrayBuffer());

    // Worker compose:
    const worker = new Worker(new URL('./compose-worker-harness.ts', import.meta.url), {
      type: 'module',
    });
    const result = await new Promise<{ buf: ArrayBuffer; type: string; size: number }>(
      (resolve, reject) => {
        worker.onmessage = (e) => resolve(e.data as { buf: ArrayBuffer; type: string; size: number });
        worker.onerror = (e) => reject(e);
        worker.postMessage({ specId: spec.id, productBitmap: cutoutWorker, placement }, [
          cutoutWorker,
        ]);
      },
    );
    worker.terminate();

    expect(result.type).toBe('image/png');
    expect(result.size).toBe(blobMain.size);

    const bytesWorker = new Uint8Array(result.buf);
    expect(bytesWorker.length).toBe(bytesMain.length);

    // Full byte equality — the explicit loop reports the offending byte index
    // when divergence happens, which is far more diagnosable than a single
    // bulk equality assertion failure.
    for (let i = 0; i < bytesMain.length; i++) {
      if (bytesMain[i] !== bytesWorker[i]) {
        throw new Error(
          `Byte ${i} differs: main=${bytesMain[i]} worker=${bytesWorker[i]} (size=${bytesMain.length})`,
        );
      }
    }
    expect(bytesWorker).toEqual(bytesMain);
  });
});
