/// <reference lib="webworker" />
/**
 * Plan 01-04 Task 3: Worker entry point used by `compose.worker.test.ts` to
 * prove main-thread vs Web-Worker byte-identical output (D-10, FND-04).
 *
 * The worker imports the same `compose()` function — verifying that the pure
 * compositor has zero main-thread-only dependencies.
 */
import { compose } from '@/domain/compositor/compose';
import { SIZE_SPEC_BY_ID, type SizeSpecId } from '@/domain/specs';

interface WorkerInMsg {
  readonly specId: SizeSpecId;
  readonly productBitmap: ImageBitmap;
  readonly placement: { cx: number; cy: number; scale: number };
}

interface WorkerOutMsg {
  readonly buf: ArrayBuffer;
  readonly type: string;
  readonly size: number;
}

self.onmessage = async (e: MessageEvent<WorkerInMsg>) => {
  const { specId, productBitmap, placement } = e.data;
  const spec = SIZE_SPEC_BY_ID[specId];
  const blob = await compose(
    spec,
    { kind: 'color', hex: spec.grayHex ?? '#f7f7f7' },
    productBitmap,
    placement,
  );
  const buf = await blob.arrayBuffer();
  const out: WorkerOutMsg = { buf, type: blob.type, size: blob.size };
  (self as unknown as DedicatedWorkerGlobalScope).postMessage(out, [buf]);
};
