/**
 * Wrap createImageBitmap with the safe option set per CONTEXT.md D-11 / Pitfall 8.
 * Disables browser color-space conversion and alpha premultiplication so
 * round-trip composition is deterministic.
 */
export async function decodeBlob(blob: Blob): Promise<ImageBitmap> {
  return createImageBitmap(blob, {
    colorSpaceConversion: 'none',
    premultiplyAlpha: 'none',
  });
}
