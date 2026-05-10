/**
 * Deterministic synthetic-cutout generator (Plan 01-04 Task 1).
 *
 * Produces a transparent-background ImageBitmap with a single colored shape so
 * the pixel-snapshot suite never blocks on user-supplied PNGs. Same inputs →
 * identical pixel output across runs (no randomness, no time-based seed).
 */

export type SyntheticShape = 'circle' | 'rect';

export interface SyntheticCutoutOpts {
  readonly width: number;
  readonly height: number;
  readonly shape: SyntheticShape;
  readonly color: string; // CSS hex, e.g. '#ff0000'
}

export async function makeSyntheticCutout(opts: SyntheticCutoutOpts): Promise<ImageBitmap> {
  const c = new OffscreenCanvas(opts.width, opts.height);
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('OffscreenCanvas 2d context unavailable (synthetic cutout)');
  // transparent background by default; just paint the shape.
  ctx.fillStyle = opts.color;
  if (opts.shape === 'rect') {
    ctx.fillRect(opts.width * 0.1, opts.height * 0.1, opts.width * 0.8, opts.height * 0.8);
  } else {
    ctx.beginPath();
    const r = Math.min(opts.width, opts.height) * 0.4;
    ctx.arc(opts.width / 2, opts.height / 2, r, 0, Math.PI * 2);
    ctx.fill();
  }
  return c.transferToImageBitmap();
}

export const SYNTHETIC_PRESETS = {
  square: { width: 1000, height: 1000, shape: 'circle', color: '#ff0000' },
  portrait: { width: 800, height: 1200, shape: 'rect', color: '#00aa00' },
  landscape: { width: 1200, height: 800, shape: 'circle', color: '#0033ff' },
} as const satisfies Readonly<Record<string, SyntheticCutoutOpts>>;
