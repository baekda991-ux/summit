import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { SIZE_SPECS } from '../domain/specs';
import { DEFAULT_PLACEMENT } from '../domain/defaults';
import type { Placement } from '../domain/types';
import { useTemplatesStore } from '../stores/templates.store';
import { decodeBlob } from '../domain/compositor/decode';
import {
  generateThumbnails,
  downloadZip,
  MissingTemplatesError,
  type GenerateProgress,
} from '../services/generate';
import { PlacementEditor, PlacementSliders } from '../components/PlacementEditor';

type Status =
  | { kind: 'idle' }
  | { kind: 'running'; progress: GenerateProgress }
  | { kind: 'done'; productName: string; count: number; failures: number }
  | { kind: 'error'; message: string };

const DEFAULT_EMBLEM_PLACEMENT: Placement = { cx: 0.85, cy: 0.85, scale: 0.2 };

export function GeneratePage() {
  const records = useTemplatesStore((s) => s.records);
  const loadTemplates = useTemplatesStore((s) => s.loadTemplates);

  const [productFile, setProductFile] = useState<File | null>(null);
  const [productBitmap, setProductBitmap] = useState<ImageBitmap | null>(null);

  const [emblemFile, setEmblemFile] = useState<File | null>(null);
  const [emblemBitmap, setEmblemBitmap] = useState<ImageBitmap | null>(null);
  const [emblemEnabled, setEmblemEnabled] = useState(false);

  const [productPlacement, setProductPlacement] = useState<Placement>(DEFAULT_PLACEMENT);
  const [emblemPlacement, setEmblemPlacement] = useState<Placement>(DEFAULT_EMBLEM_PLACEMENT);
  const [selectedSpecId, setSelectedSpecId] = useState<string>(SIZE_SPECS[0].id);

  const [bgPreview, setBgPreview] = useState<HTMLImageElement | null>(null);
  const [status, setStatus] = useState<Status>({ kind: 'idle' });

  useEffect(() => {
    void loadTemplates();
  }, [loadTemplates]);

  // decode product file → bitmap
  useEffect(() => {
    if (!productFile) {
      setProductBitmap(null);
      return;
    }
    let cancelled = false;
    void decodeBlob(productFile).then((bm) => {
      if (cancelled) {
        bm.close();
        return;
      }
      setProductBitmap((prev) => {
        prev?.close();
        return bm;
      });
    });
    return () => {
      cancelled = true;
    };
  }, [productFile]);

  // decode emblem file → bitmap
  useEffect(() => {
    if (!emblemFile) {
      setEmblemBitmap(null);
      return;
    }
    let cancelled = false;
    void decodeBlob(emblemFile).then((bm) => {
      if (cancelled) {
        bm.close();
        return;
      }
      setEmblemBitmap((prev) => {
        prev?.close();
        return bm;
      });
    });
    return () => {
      cancelled = true;
    };
  }, [emblemFile]);

  // load bg preview for selected spec
  useEffect(() => {
    const record = records[selectedSpecId];
    if (!record) {
      setBgPreview(null);
      return;
    }
    const url = URL.createObjectURL(record.blob);
    const img = new Image();
    img.onload = () => setBgPreview(img);
    img.src = url;
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [records, selectedSpecId]);

  const requiredImageSpecs = SIZE_SPECS.filter((s) => s.bgKind === 'image');
  const registered = new Set(Object.keys(records));
  const missing = requiredImageSpecs.filter((s) => !registered.has(s.id));
  const ready = missing.length === 0;

  async function handleGenerate() {
    if (!productFile) return;
    setStatus({ kind: 'running', progress: { done: 0, total: SIZE_SPECS.length } });
    try {
      const result = await generateThumbnails(
        productFile,
        {
          productPlacement,
          emblem:
            emblemEnabled && emblemFile
              ? { file: emblemFile, placement: emblemPlacement }
              : null,
        },
        (progress) => setStatus({ kind: 'running', progress }),
      );
      downloadZip(result.zipBlob, `${result.productName}.zip`);
      setStatus({
        kind: 'done',
        productName: result.productName,
        count: result.generatedCount,
        failures: result.failures.length,
      });
    } catch (err) {
      const msg =
        err instanceof MissingTemplatesError
          ? err.message
          : err instanceof Error
            ? err.message
            : String(err);
      setStatus({ kind: 'error', message: msg });
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 px-6 py-10">
      <div className="mx-auto max-w-5xl">
        <header className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight">썸네일 일괄 생성</h1>
            <p className="mt-1 text-sm text-gray-500">
              누끼 + 엠블럼 → 10규격 썸네일 ZIP
            </p>
          </div>
          <Link
            to="/templates"
            className="text-sm font-medium text-blue-600 hover:underline"
          >
            바탕이미지 관리 →
          </Link>
        </header>

        {!ready && (
          <div className="mb-6 rounded-lg border border-amber-300 bg-amber-50 p-4">
            <p className="text-sm font-medium text-amber-900">
              먼저 바탕이미지를 등록해야 합니다 ({missing.length}개 누락)
            </p>
            <p className="mt-1 text-xs text-amber-800">
              누락된 규격: {missing.map((s) => s.id).join(', ')}
            </p>
            <Link
              to="/templates"
              className="mt-3 inline-block rounded bg-amber-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-700"
            >
              바탕이미지 등록하러 가기
            </Link>
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Left: Inputs + controls */}
          <div className="space-y-4">
            <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
              <label className="block text-sm font-medium text-gray-700">
                1. 누끼 이미지 (PNG, 투명 배경 권장)
              </label>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => {
                  const f = e.target.files?.[0] ?? null;
                  setProductFile(f);
                  setStatus({ kind: 'idle' });
                }}
                className="mt-2 block w-full text-sm text-gray-700 file:mr-3 file:rounded file:border-0 file:bg-gray-100 file:px-3 file:py-2 file:text-sm file:font-medium file:text-gray-700 hover:file:bg-gray-200"
              />
              {productFile && productBitmap && (
                <p className="mt-2 text-xs text-gray-500">
                  {productFile.name} · 원본 {productBitmap.width}×{productBitmap.height} ·{' '}
                  {(productFile.size / 1024).toFixed(1)} KB
                </p>
              )}
            </div>

            <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <label className="block text-sm font-medium text-gray-700">
                  2. 엠블럼 (선택)
                </label>
                <label className="flex items-center gap-2 text-xs text-gray-600">
                  <input
                    type="checkbox"
                    checked={emblemEnabled}
                    onChange={(e) => setEmblemEnabled(e.target.checked)}
                  />
                  ON/OFF
                </label>
              </div>
              <input
                type="file"
                accept="image/png,image/webp"
                onChange={(e) => {
                  const f = e.target.files?.[0] ?? null;
                  setEmblemFile(f);
                  if (f) setEmblemEnabled(true);
                }}
                disabled={!emblemEnabled && !emblemFile}
                className="mt-2 block w-full text-sm text-gray-700 file:mr-3 file:rounded file:border-0 file:bg-gray-100 file:px-3 file:py-2 file:text-sm file:font-medium file:text-gray-700 hover:file:bg-gray-200 disabled:opacity-50"
              />
              {emblemFile && emblemBitmap && (
                <p className="mt-2 text-xs text-gray-500">
                  {emblemFile.name} · 원본 {emblemBitmap.width}×{emblemBitmap.height}
                </p>
              )}
            </div>

            <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
              <p className="mb-3 text-sm font-medium text-gray-700">3. 위치 / 크기 조정</p>
              <PlacementSliders
                label="제품"
                placement={productPlacement}
                onChange={setProductPlacement}
              />
              <button
                onClick={() => setProductPlacement(DEFAULT_PLACEMENT)}
                className="mt-2 text-xs text-blue-600 hover:underline"
              >
                제품 위치 초기화
              </button>

              {emblemEnabled && (
                <>
                  <div className="my-4 border-t border-gray-100" />
                  <PlacementSliders
                    label="엠블럼"
                    placement={emblemPlacement}
                    onChange={setEmblemPlacement}
                  />
                  <button
                    onClick={() => setEmblemPlacement(DEFAULT_EMBLEM_PLACEMENT)}
                    className="mt-2 text-xs text-blue-600 hover:underline"
                  >
                    엠블럼 위치 초기화
                  </button>
                </>
              )}
            </div>

            <button
              onClick={handleGenerate}
              disabled={!productFile || !ready || status.kind === 'running'}
              className="w-full rounded-lg bg-blue-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-gray-300"
            >
              {status.kind === 'running'
                ? `생성 중... ${status.progress.done}/${status.progress.total}${status.progress.current ? ` · ${status.progress.current}` : ''}`
                : '10규격 썸네일 생성 + ZIP 다운로드'}
            </button>

            {status.kind === 'running' && (
              <div className="h-2 w-full overflow-hidden rounded-full bg-gray-200">
                <div
                  className="h-full bg-blue-600 transition-all"
                  style={{
                    width: `${(status.progress.done / status.progress.total) * 100}%`,
                  }}
                />
              </div>
            )}

            {status.kind === 'done' && (
              <div className="rounded-lg border border-green-300 bg-green-50 p-3">
                <p className="text-sm font-medium text-green-900">
                  ✓ {status.productName}.zip 다운로드됨 ({status.count}/{SIZE_SPECS.length})
                  {status.failures > 0 && ` · 실패 ${status.failures}개`}
                </p>
              </div>
            )}

            {status.kind === 'error' && (
              <div className="rounded-lg border border-red-300 bg-red-50 p-3">
                <p className="text-sm font-medium text-red-900">생성 실패</p>
                <p className="mt-1 text-xs text-red-800">{status.message}</p>
              </div>
            )}
          </div>

          {/* Right: Preview canvas */}
          <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
            <p className="mb-3 text-sm font-medium text-gray-700">미리보기 (드래그로 이동)</p>
            <PlacementEditor
              productBitmap={productBitmap}
              emblemBitmap={emblemBitmap}
              bgPreview={bgPreview}
              productPlacement={productPlacement}
              emblemPlacement={emblemPlacement}
              emblemEnabled={emblemEnabled}
              selectedSpecId={selectedSpecId}
              onProductPlacementChange={setProductPlacement}
              onEmblemPlacementChange={setEmblemPlacement}
              onSelectedSpecChange={setSelectedSpecId}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
