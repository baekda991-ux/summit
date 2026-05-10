import { openDb, type TemplateRecord } from './db';
import { SIZE_SPEC_BY_ID, type SizeSpecId } from '../domain/specs';

export class DimensionMismatchError extends Error {
  constructor(
    public readonly expected: { width: number; height: number },
    public readonly actual: { width: number; height: number },
  ) {
    super(
      `예상 ${expected.width}×${expected.height}, 실제 ${actual.width}×${actual.height}`,
    );
    this.name = 'DimensionMismatchError';
  }
}

export class GraySlotUploadError extends Error {
  constructor() {
    super('그레이 슬롯은 자동 생성됩니다 — 업로드가 필요하지 않습니다.');
    this.name = 'GraySlotUploadError';
  }
}

async function validateDimensions(
  blob: Blob,
  spec: { width: number; height: number },
): Promise<void> {
  const bitmap = await createImageBitmap(blob, {
    colorSpaceConversion: 'none',
    premultiplyAlpha: 'none',
  });
  const actual = { width: bitmap.width, height: bitmap.height };
  bitmap.close();
  if (actual.width !== spec.width || actual.height !== spec.height) {
    throw new DimensionMismatchError(
      { width: spec.width, height: spec.height },
      actual,
    );
  }
}

export async function uploadTemplate(
  specId: SizeSpecId,
  blob: Blob,
  originalFilename: string,
): Promise<void> {
  const spec = SIZE_SPEC_BY_ID[specId];
  if (spec.bgKind === 'color') throw new GraySlotUploadError();
  await validateDimensions(blob, spec);
  const db = await openDb();
  const record: TemplateRecord = {
    specId,
    blob,
    originalFilename,
    uploadedAt: Date.now(),
  };
  await db.put('templates', record);
}

export async function getTemplate(
  specId: SizeSpecId,
): Promise<TemplateRecord | undefined> {
  const db = await openDb();
  return db.get('templates', specId);
}

export async function getAllTemplates(): Promise<TemplateRecord[]> {
  const db = await openDb();
  return db.getAll('templates');
}

export async function replaceTemplate(
  specId: SizeSpecId,
  blob: Blob,
  originalFilename: string,
): Promise<void> {
  // replace is identical to upload — put() overwrites by key
  await uploadTemplate(specId, blob, originalFilename);
}

export async function deleteTemplate(specId: SizeSpecId): Promise<void> {
  const db = await openDb();
  await db.delete('templates', specId);
}
