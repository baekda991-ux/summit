import { describe, it, expect, beforeEach } from 'vitest';
import {
  uploadTemplate,
  getTemplate,
  getAllTemplates,
  replaceTemplate,
  deleteTemplate,
  DimensionMismatchError,
  GraySlotUploadError,
} from '../../src/services/templates.service';
import { openDb } from '../../src/services/db';

/**
 * Generate a solid-color PNG Blob at exact pixel dimensions using OffscreenCanvas.
 */
async function makePngBlob(width: number, height: number, color = '#ff0000'): Promise<Blob> {
  const canvas = new OffscreenCanvas(width, height);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, width, height);
  return canvas.convertToBlob({ type: 'image/png' });
}

beforeEach(async () => {
  const db = await openDb();
  await db.clear('templates');
});

describe('uploadTemplate', () => {
  it('stores a template when dimensions match', async () => {
    const blob = await makePngBlob(1000, 1000);
    await uploadTemplate('1000x1000-no-logo', blob, 'test.png');
    const record = await getTemplate('1000x1000-no-logo');
    expect(record).toBeDefined();
    expect(record!.specId).toBe('1000x1000-no-logo');
    expect(record!.originalFilename).toBe('test.png');
    expect(record!.blob.size).toBeGreaterThan(0);
  });

  it('throws DimensionMismatchError with Korean message when dimensions differ', async () => {
    const blob = await makePngBlob(800, 600);
    await expect(
      uploadTemplate('1000x1000-no-logo', blob, 'wrong.png'),
    ).rejects.toThrow(DimensionMismatchError);
    await expect(
      uploadTemplate('1000x1000-no-logo', blob, 'wrong.png'),
    ).rejects.toThrow('예상 1000×1000, 실제 800×600');
  });

  it('throws GraySlotUploadError for the gray slot', async () => {
    const blob = await makePngBlob(1000, 1000);
    await expect(
      uploadTemplate('1000x1000-gray', blob, 'gray.png'),
    ).rejects.toThrow(GraySlotUploadError);
  });
});

describe('deleteTemplate', () => {
  it('removes the record; getTemplate returns undefined', async () => {
    const blob = await makePngBlob(700, 700);
    await uploadTemplate('700x700-no-logo', blob, 'bg.png');
    await deleteTemplate('700x700-no-logo');
    const record = await getTemplate('700x700-no-logo');
    expect(record).toBeUndefined();
  });
});

describe('replaceTemplate', () => {
  it('overwrites existing record for the same specId', async () => {
    const blob1 = await makePngBlob(700, 700, '#ff0000');
    const blob2 = await makePngBlob(700, 700, '#0000ff');
    await uploadTemplate('700x700-no-logo', blob1, 'first.png');
    await replaceTemplate('700x700-no-logo', blob2, 'second.png');
    const record = await getTemplate('700x700-no-logo');
    expect(record!.originalFilename).toBe('second.png');
  });
});

describe('getAllTemplates', () => {
  it('returns all stored templates', async () => {
    const b1 = await makePngBlob(1000, 1000);
    const b2 = await makePngBlob(700, 700);
    await uploadTemplate('1000x1000-no-logo', b1, 'a.png');
    await uploadTemplate('700x700-no-logo', b2, 'b.png');
    const all = await getAllTemplates();
    expect(all.length).toBe(2);
  });
});
