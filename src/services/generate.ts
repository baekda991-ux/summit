import JSZip from 'jszip';
import { SIZE_SPECS, type SizeSpec } from '../domain/specs';
import { DEFAULT_PLACEMENT } from '../domain/defaults';
import type { CompositorBgInput } from '../domain/types';
import { compose } from '../domain/compositor/compose';
import { decodeBlob } from '../domain/compositor/decode';
import { outputFilename, sanitizeProductName } from '../domain/compositor/filename';
import { getAllTemplates } from './templates.service';

export type GenerateProgress = {
  done: number;
  total: number;
  current?: string;
};

export type GenerateResult = {
  zipBlob: Blob;
  productName: string;
  generatedCount: number;
  failures: { specId: string; error: string }[];
};

export class MissingTemplatesError extends Error {
  constructor(public readonly missing: SizeSpec[]) {
    super(
      `다음 규격의 바탕 이미지가 등록되지 않았습니다: ${missing.map((s) => s.id).join(', ')}`,
    );
    this.name = 'MissingTemplatesError';
  }
}

function deriveProductName(file: File): string {
  const base = file.name.replace(/\.[^.]+$/, '');
  return sanitizeProductName(base) || 'product';
}

/**
 * MVP generation pipeline:
 *  1) Validate all non-gray spec slots have a registered template.
 *  2) Decode the product cutout once.
 *  3) For each of the 10 specs, compose() with DEFAULT_PLACEMENT and append PNG to ZIP.
 *  4) Return ZIP Blob + manifest summary.
 *
 * Runs entirely on the main thread (no Web Worker per MVP scope cut).
 */
export async function generateThumbnails(
  productFile: File,
  onProgress?: (p: GenerateProgress) => void,
): Promise<GenerateResult> {
  // Step 1 — load templates
  const records = await getAllTemplates();
  const templateMap = new Map(records.map((r) => [r.specId, r]));
  const missing = SIZE_SPECS.filter(
    (spec) => spec.bgKind === 'image' && !templateMap.has(spec.id),
  );
  if (missing.length > 0) throw new MissingTemplatesError(missing);

  // Step 2 — decode product cutout
  const productBitmap = await decodeBlob(productFile);
  const productName = deriveProductName(productFile);

  // Step 3 — compose each spec
  const zip = new JSZip();
  const failures: { specId: string; error: string }[] = [];
  let done = 0;
  const total = SIZE_SPECS.length;

  for (const spec of SIZE_SPECS) {
    onProgress?.({ done, total, current: spec.id });
    try {
      let bgInput: CompositorBgInput;
      if (spec.bgKind === 'color') {
        bgInput = { kind: 'color', hex: spec.grayHex ?? '#f7f7f7' };
      } else {
        const record = templateMap.get(spec.id)!;
        const bitmap = await decodeBlob(record.blob);
        bgInput = { kind: 'image', bitmap };
      }

      const pngBlob = await compose(spec, bgInput, productBitmap, DEFAULT_PLACEMENT);
      const filename = outputFilename(spec, productName);
      const arrayBuffer = await pngBlob.arrayBuffer();
      zip.file(`${productName}/${filename}`, arrayBuffer);

      // close decoded bg bitmap to free memory
      if (bgInput.kind === 'image') bgInput.bitmap.close();

      done++;
    } catch (err) {
      failures.push({
        specId: spec.id,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }
  onProgress?.({ done, total });
  productBitmap.close();

  // Step 4 — manifest
  zip.file(
    `${productName}/manifest.json`,
    JSON.stringify(
      {
        schemaVersion: 1,
        productName,
        generatedAt: new Date().toISOString(),
        placement: DEFAULT_PLACEMENT,
        specs: SIZE_SPECS.map((s) => ({
          id: s.id,
          width: s.width,
          height: s.height,
          logoVariant: s.logoVariant,
        })),
        failures,
      },
      null,
      2,
    ),
  );
  if (failures.length > 0) {
    zip.file(
      `${productName}/_failures.txt`,
      failures.map((f) => `${f.specId}: ${f.error}`).join('\n'),
    );
  }

  const zipBlob = await zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });

  return {
    zipBlob,
    productName,
    generatedCount: done,
    failures,
  };
}

export function downloadZip(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
