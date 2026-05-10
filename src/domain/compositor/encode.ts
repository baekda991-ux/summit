/**
 * Encode an OffscreenCanvas to a PNG Blob.
 * Uses convertToBlob (OffscreenCanvas API) so the same code works on main thread and worker.
 */
export async function canvasToPngBlob(canvas: OffscreenCanvas): Promise<Blob> {
  return canvas.convertToBlob({ type: 'image/png' });
}
