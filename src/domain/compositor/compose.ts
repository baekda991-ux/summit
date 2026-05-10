import type { SizeSpec } from '../specs';
import type { Placement, CompositorBgInput } from '../types';
import { placementToDrawRect } from './geometry';
import { canvasToPngBlob } from './encode';

/**
 * Pure compositor (CONTEXT.md D-09 / D-10).
 *
 * Inputs are pre-decoded ImageBitmaps so this function works identically on the main
 * thread and inside a Web Worker. Callers decode via `decodeBlob()` (which sets the
 * safe color-space / alpha options per Pitfall 8).
 *
 * Output is always PNG (`image/png`). JPG/WebP are out of scope for v1.
 *
 * The emblem layer is wired in from day one (D-12) — Phase 6 only adds UI/preset
 * code that supplies the emblem args; the rendering path is already here.
 *
 * The function does NOT close the input bitmaps — the caller owns their lifecycle
 * (per ARCHITECTURE.md memory model; the worker layer in Phase 5 will close
 * bitmaps after batches).
 */
export async function compose(
  spec: SizeSpec,
  bgInput: CompositorBgInput,
  productBitmap: ImageBitmap,
  placement: Placement,
  emblemBitmap?: ImageBitmap,
  emblemPlacement?: Placement,
): Promise<Blob> {
  const canvas = new OffscreenCanvas(spec.width, spec.height);
  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) throw new Error('OffscreenCanvas 2d context unavailable');

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // 1) Background — color (gray-bg slot) or image.
  if (spec.bgKind === 'color') {
    // Prefer spec.grayHex (single source of truth); fall back to bgInput only if spec lacks one.
    const fillHex = spec.grayHex ?? (bgInput.kind === 'color' ? bgInput.hex : '#ffffff');
    ctx.fillStyle = fillHex;
    ctx.fillRect(0, 0, spec.width, spec.height);
  } else {
    if (bgInput.kind !== 'image') {
      throw new Error(
        `spec ${spec.id} requires bgKind=image but got bgInput.kind=${bgInput.kind}`,
      );
    }
    // Background ImageBitmaps are pre-validated (Phase 2) to match spec dimensions exactly.
    ctx.drawImage(bgInput.bitmap, 0, 0, spec.width, spec.height);
  }

  // 2) Product layer.
  const productRect = placementToDrawRect(
    { width: spec.width, height: spec.height },
    { width: productBitmap.width, height: productBitmap.height },
    placement,
  );
  ctx.drawImage(productBitmap, productRect.x, productRect.y, productRect.w, productRect.h);

  // 3) Optional emblem layer (D-12).
  if (emblemBitmap && emblemPlacement) {
    const emblemRect = placementToDrawRect(
      { width: spec.width, height: spec.height },
      { width: emblemBitmap.width, height: emblemBitmap.height },
      emblemPlacement,
    );
    ctx.drawImage(emblemBitmap, emblemRect.x, emblemRect.y, emblemRect.w, emblemRect.h);
  }

  return canvasToPngBlob(canvas);
}
