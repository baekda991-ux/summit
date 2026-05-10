import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { SIZE_SPECS } from '../domain/specs';
import { useTemplatesStore } from '../stores/templates.store';
import {
  generateThumbnails,
  downloadZip,
  MissingTemplatesError,
  type GenerateProgress,
} from '../services/generate';

type Status =
  | { kind: 'idle' }
  | { kind: 'running'; progress: GenerateProgress }
  | { kind: 'done'; productName: string; count: number; failures: number }
  | { kind: 'error'; message: string };

export function GeneratePage() {
  const records = useTemplatesStore((s) => s.records);
  const loadTemplates = useTemplatesStore((s) => s.loadTemplates);
  const [file, setFile] = useState<File | null>(null);
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void loadTemplates();
  }, [loadTemplates]);

  const requiredImageSpecs = SIZE_SPECS.filter((s) => s.bgKind === 'image');
  const registered = new Set(Object.keys(records));
  const missing = requiredImageSpecs.filter((s) => !registered.has(s.id));
  const ready = missing.length === 0;

  async function handleGenerate() {
    if (!file) return;
    setStatus({ kind: 'running', progress: { done: 0, total: SIZE_SPECS.length } });
    try {
      const result = await generateThumbnails(file, (progress) => {
        setStatus({ kind: 'running', progress });
      });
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
      <div className="mx-auto max-w-3xl">
        <header className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight">썸네일 일괄 생성</h1>
            <p className="mt-1 text-sm text-gray-500">
              누끼 한 장 → 10규격 썸네일 ZIP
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

        <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
          <label className="block text-sm font-medium text-gray-700">
            누끼 이미지 (PNG, 투명 배경 권장)
          </label>
          <div className="mt-2">
            <input
              ref={inputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => {
                const f = e.target.files?.[0] ?? null;
                setFile(f);
                setStatus({ kind: 'idle' });
              }}
              className="block w-full text-sm text-gray-700 file:mr-3 file:rounded file:border-0 file:bg-gray-100 file:px-3 file:py-2 file:text-sm file:font-medium file:text-gray-700 hover:file:bg-gray-200"
            />
          </div>
          {file && (
            <p className="mt-2 text-xs text-gray-500">
              선택됨: {file.name} ({(file.size / 1024).toFixed(1)} KB)
            </p>
          )}

          <button
            onClick={handleGenerate}
            disabled={!file || !ready || status.kind === 'running'}
            className="mt-5 w-full rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-gray-300"
          >
            {status.kind === 'running'
              ? `생성 중... ${status.progress.done}/${status.progress.total}`
              : '10규격 썸네일 생성 + ZIP 다운로드'}
          </button>

          {status.kind === 'running' && (
            <div className="mt-4">
              <div className="h-2 w-full overflow-hidden rounded-full bg-gray-200">
                <div
                  className="h-full bg-blue-600 transition-all"
                  style={{
                    width: `${(status.progress.done / status.progress.total) * 100}%`,
                  }}
                />
              </div>
              {status.progress.current && (
                <p className="mt-2 text-xs text-gray-500">
                  현재: {status.progress.current}
                </p>
              )}
            </div>
          )}

          {status.kind === 'done' && (
            <div className="mt-4 rounded-lg border border-green-300 bg-green-50 p-3">
              <p className="text-sm font-medium text-green-900">
                ✓ 생성 완료 — {status.productName}.zip 다운로드됨
              </p>
              <p className="mt-1 text-xs text-green-800">
                {status.count}/{SIZE_SPECS.length} 규격 성공
                {status.failures > 0 && ` · 실패 ${status.failures}개 (ZIP 내 _failures.txt 확인)`}
              </p>
            </div>
          )}

          {status.kind === 'error' && (
            <div className="mt-4 rounded-lg border border-red-300 bg-red-50 p-3">
              <p className="text-sm font-medium text-red-900">생성 실패</p>
              <p className="mt-1 text-xs text-red-800">{status.message}</p>
            </div>
          )}
        </div>

        <div className="mt-6 rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
          <h2 className="text-sm font-semibold text-gray-700">생성될 규격 (10개)</h2>
          <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-gray-600">
            {SIZE_SPECS.map((s) => (
              <li key={s.id} className="flex items-center justify-between">
                <span>
                  {s.width}×{s.height} · {s.logoVariant}
                </span>
                {s.bgKind === 'color' ? (
                  <span className="text-amber-600">자동 #f7f7f7</span>
                ) : registered.has(s.id) ? (
                  <span className="text-green-600">✓</span>
                ) : (
                  <span className="text-red-500">미등록</span>
                )}
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-gray-500">
            제품은 각 규격 가운데에 가로폭의 80% 크기로 자동 배치됩니다 (기본값).
          </p>
        </div>
      </div>
    </div>
  );
}
