import JSZip from 'jszip';
import { SIZE_SPECS, type SizeSpec, type SizeSpecId } from '../domain/specs';
import { DEFAULT_PLACEMENT } from '../domain/defaults';
import type { CompositorBgInput, Placement } from '../domain/types';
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

export type PerSpecPlacements = Partial<Record<SizeSpecId, Placement>>;

export type GenerateOptions = {
  productPlacements?: PerSpecPlacements;
  emblem?: {
    file: File;
    placements: PerSpecPlacements;
  } | null;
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

function placementFor(
  map: PerSpecPlacements | undefined,
  specId: SizeSpecId,
): Placement {
  return map?.[specId] ?? DEFAULT_PLACEMENT;
}

export async function generateThumbnails(
  productFile: File,
  options: GenerateOptions = {},
  onProgress?: (p: GenerateProgress) => void,
): Promise<GenerateResult> {
  const emblemSpec = options.emblem ?? null;

  const records = await getAllTemplates();
  const templateMap = new Map(records.map((r) => [r.specId, r]));
  const missing = SIZE_SPECS.filter(
    (spec) => spec.bgKind === 'image' && !templateMap.has(spec.id),
  );
  if (missing.length > 0) throw new MissingTemplatesError(missing);

  const productBitmap = await decodeBlob(productFile);
  const productName = deriveProductName(productFile);

  const emblemBitmap = emblemSpec ? await decodeBlob(emblemSpec.file) : null;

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

      const productPlacement = placementFor(options.productPlacements, spec.id);
      const emblemPlacement = emblemSpec
        ? placementFor(emblemSpec.placements, spec.id)
        : undefined;

      const pngBlob = await compose(
        spec,
        bgInput,
        productBitmap,
        productPlacement,
        emblemBitmap ?? undefined,
        emblemBitmap && emblemPlacement ? emblemPlacement : undefined,
      );

      const filename = outputFilename(spec, productName);
      const folder = emblemSpec ? `${productName}/with-emblem` : productName;
      const arrayBuffer = await pngBlob.arrayBuffer();
      zip.file(`${folder}/${filename}`, arrayBuffer);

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
  emblemBitmap?.close();

  zip.file(
    `${productName}/manifest.json`,
    JSON.stringify(
      {
        schemaVersion: 1,
        productName,
        generatedAt: new Date().toISOString(),
        productPlacements: SIZE_SPECS.reduce<Record<string, Placement>>((acc, s) => {
          acc[s.id] = placementFor(options.productPlacements, s.id);
          return acc;
        }, {}),
        emblem: emblemSpec
          ? {
              filename: emblemSpec.file.name,
              placements: SIZE_SPECS.reduce<Record<string, Placement>>((acc, s) => {
                acc[s.id] = placementFor(emblemSpec.placements, s.id);
                return acc;
              }, {}),
            }
          : null,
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

  return { zipBlob, productName, generatedCount: done, failures };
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
