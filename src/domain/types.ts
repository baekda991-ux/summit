import type { SizeSpecId } from './specs';

/**
 * Normalized 0..1 center-anchor placement (Pitfall 1, Pitfall 2).
 * - cx, cy: center of the product/emblem, fraction of canvas width/height (origin top-left).
 * - scale: longest edge of the product as a fraction of the canvas's longest edge.
 *   The other dimension is derived from the source image's intrinsic aspect ratio.
 * Absolute pixels are forbidden in this type — see PITFALLS.md Pitfall 1.
 */
export type Placement = {
  readonly cx: number;
  readonly cy: number;
  readonly scale: number;
};

/**
 * Single global preset (D-07). Versioned from day one (D-03 / Pitfall 12).
 */
export type PresetDoc = {
  readonly schemaVersion: 1;
  readonly id: 'default';
  readonly product: Readonly<Record<SizeSpecId, Placement>>;
  readonly emblem?: Readonly<Record<SizeSpecId, Placement>>;
  readonly updatedAt: number;
};

/**
 * Background template uploaded by the user. One per image-kind spec.
 * The gray-bg spec ('1000x1000-gray') does NOT have a BackgroundTemplate (D-02).
 */
export type BackgroundTemplate = {
  readonly specId: SizeSpecId;
  readonly blob: Blob;
  readonly filename: string;
  readonly addedAt: number;
};

/**
 * Session-only product input.
 */
export type Product = {
  readonly id: string;
  readonly name: string; // sanitized basename, used in output filename
  readonly cutoutBlob: Blob; // transparent PNG
};

export type CompositorBgInput =
  | { readonly kind: 'image'; readonly bitmap: ImageBitmap }
  | { readonly kind: 'color'; readonly hex: string };
