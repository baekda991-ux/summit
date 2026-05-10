/**
 * Plan 01-04 Task 2: Pixel-snapshot test matrix.
 *
 * 3 specs × 3 source aspect ratios = 9 cases. Verifies:
 *  - byte-identical PNG output across runs (D-15) via Vitest's snapshot of the
 *    base64-encoded compose() output;
 *  - the Pitfall 1 invariant — for centered placements (cx=0.5, cy=0.5), the
 *    centroid of product-colored pixels lies within ±2px of canvas center,
 *    independent of source aspect ratio. A regression that introduces absolute
 *    pixel offsets (e.g. removing `- w/2` from placementToDrawRect) trips this;
 *  - the filename contract (D-04).
 */

import { describe, it, expect } from 'vitest';
import { compose } from '@/domain/compositor/compose';
import { outputFilename } from '@/domain/compositor/filename';
import { SIZE_SPEC_BY_ID } from '@/domain/specs';
import { makeSyntheticCutout, SYNTHETIC_PRESETS } from '../fixtures/cutouts/synthetic';

const SPEC_IDS = ['1000x1000-gray', '1000x1000-no-logo', '686x412-with-logo'] as const;
const ASPECTS = ['square', 'portrait', 'landscape'] as const;

type Aspect = (typeof ASPECTS)[number];

/**
 * Build a deterministic background bitmap for image-bg specs. Uses a single
 * solid color so the snapshot is byte-identical across runs and the centroid
 * computation can isolate product pixels by alpha.
 */
async function makeImageBackground(width: number, height: number, hex: string): Promise<ImageBitmap> {
  const c = new OffscreenCanvas(width, height);
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('no 2d context (test bg)');
  ctx.fillStyle = hex;
  ctx.fillRect(0, 0, width, height);
  return c.transferToImageBitmap();
}

async function blobToBase64(blob: Blob): Promise<string> {
  const buf = new Uint8Array(await blob.arrayBuffer());
  let s = '';
  for (let i = 0; i < buf.length; i++) s += String.fromCharCode(buf[i]!);
  return btoa(s);
}

async function blobToImageData(
  blob: Blob,
): Promise<{ data: Uint8ClampedArray; width: number; height: number }> {
  const bitmap = await createImageBitmap(blob, {
    colorSpaceConversion: 'none',
    premultiplyAlpha: 'none',
  });
  const c = new OffscreenCanvas(bitmap.width, bitmap.height);
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('no 2d context (decode)');
  ctx.drawImage(bitmap, 0, 0);
  return ctx.getImageData(0, 0, bitmap.width, bitmap.height);
}

/**
 * For the gray-bg spec the entire canvas is opaque, so we can't use alpha.
 * Use a "product-colored" predicate that matches the synthetic preset color.
 * For image-bg specs the background is a known uniform color too — we still
 * use color predicate because alpha is fully opaque after compose().
 */
function centroidOfProduct(
  img: { data: Uint8ClampedArray; width: number; height: number },
  isProductPixel: (r: number, g: number, b: number) => boolean,
): { cx: number; cy: number; n: number } {
  let sumX = 0;
  let sumY = 0;
  let n = 0;
  const { data, width, height } = img;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const r = data[i]!;
      const g = data[i + 1]!;
      const b = data[i + 2]!;
      if (isProductPixel(r, g, b)) {
        sumX += x;
        sumY += y;
        n++;
      }
    }
  }
  return n > 0 ? { cx: sumX / n, cy: sumY / n, n } : { cx: NaN, cy: NaN, n: 0 };
}

const PRODUCT_COLOR_PREDICATE: Record<Aspect, (r: number, g: number, b: number) => boolean> = {
  // synthetic.square = '#ff0000'  (red circle)
  square: (r, g, b) => r > 200 && g < 60 && b < 60,
  // synthetic.portrait = '#00aa00' (green rect)
  portrait: (r, g, b) => r < 60 && g > 130 && b < 60,
  // synthetic.landscape = '#0033ff' (blue circle)
  landscape: (r, g, b) => r < 60 && g < 80 && b > 200,
};

async function composeCase(specId: (typeof SPEC_IDS)[number], aspect: Aspect): Promise<Blob> {
  const spec = SIZE_SPEC_BY_ID[specId];
  const cutout = await makeSyntheticCutout(SYNTHETIC_PRESETS[aspect]);
  const placement = { cx: 0.5, cy: 0.5, scale: 0.5 };
  if (spec.bgKind === 'color') {
    return compose(spec, { kind: 'color', hex: spec.grayHex ?? '#f7f7f7' }, cutout, placement);
  }
  // Image-bg specs: deterministic solid backgrounds for reproducible snapshots.
  const bgHex = spec.id === '686x412-with-logo' ? '#cccccc' : '#ffffff';
  const bg = await makeImageBackground(spec.width, spec.height, bgHex);
  return compose(spec, { kind: 'image', bitmap: bg }, cutout, placement);
}

describe('compose() pixel snapshots — 3 specs × 3 aspect ratios', () => {
  for (const specId of SPEC_IDS) {
    for (const aspect of ASPECTS) {
      it(`${specId} × ${aspect} cutout — byte-stable PNG + centroid invariant`, async () => {
        const blob = await composeCase(specId, aspect);
        expect(blob.type).toBe('image/png');

        // Snapshot the base64 of the PNG bytes — D-15 byte-identical tolerance.
        // Vitest writes the snapshot file on first run and compares thereafter.
        const b64 = await blobToBase64(blob);
        expect(b64.length).toBeGreaterThan(0);
        expect(b64).toMatchSnapshot(`${specId}__${aspect}.png.b64`);

        // Pitfall 1 invariant: with cx=0.5/cy=0.5 the product-colored centroid
        // must sit within ±2px of canvas center regardless of source aspect ratio.
        const img = await blobToImageData(blob);
        const { cx, cy, n } = centroidOfProduct(img, PRODUCT_COLOR_PREDICATE[aspect]);
        expect(n, 'expected non-zero product-colored pixel count').toBeGreaterThan(0);
        const spec = SIZE_SPEC_BY_ID[specId];
        expect(cx).toBeGreaterThan(spec.width / 2 - 2);
        expect(cx).toBeLessThan(spec.width / 2 + 2);
        expect(cy).toBeGreaterThan(spec.height / 2 - 2);
        expect(cy).toBeLessThan(spec.height / 2 + 2);
      });
    }
  }
});

describe('outputFilename contract — exercised across the snapshot matrix', () => {
  for (const specId of SPEC_IDS) {
    it(`outputFilename(${specId}, ...) ends with -{logoVariant}.png`, () => {
      const spec = SIZE_SPEC_BY_ID[specId];
      const fn = outputFilename(spec, '까페모리_제품-A');
      expect(fn.startsWith(`${spec.width}x${spec.height}-`)).toBe(true);
      expect(fn.endsWith(`-${spec.logoVariant}.png`)).toBe(true);
    });
  }
});
