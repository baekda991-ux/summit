import type { Placement } from '../types';

export type DrawRect = { x: number; y: number; w: number; h: number };

/**
 * Convert a normalized center-anchor Placement into a top-left draw rectangle on the canvas.
 *
 * Per CONTEXT.md D-06: scale = (product longest edge) / (canvas longest edge).
 * The other dimension is derived from the source's intrinsic aspect ratio so the product
 * never gets independently width/height scaled (Pitfall 1, Pitfall 10).
 */
export function placementToDrawRect(
  canvas: { readonly width: number; readonly height: number },
  source: { readonly width: number; readonly height: number },
  placement: Placement,
): DrawRect {
  const canvasLongest = Math.max(canvas.width, canvas.height);
  const sourceLongest = Math.max(source.width, source.height);
  const drawLongest = placement.scale * canvasLongest;
  // Scale source so its longest edge equals drawLongest; preserve aspect ratio.
  const k = drawLongest / sourceLongest;
  const w = source.width * k;
  const h = source.height * k;
  const x = placement.cx * canvas.width - w / 2;
  const y = placement.cy * canvas.height - h / 2;
  return { x, y, w, h };
}
