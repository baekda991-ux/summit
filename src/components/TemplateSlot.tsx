import {
  useRef,
  useState,
  useMemo,
  useEffect,
  type DragEvent,
  type ChangeEvent,
} from 'react';
import type { SizeSpec, SizeSpecId } from '../domain/specs';
import type { TemplateRecord } from '../services/db';
import { useTemplatesStore } from '../stores/templates.store';
import { DimensionMismatchError } from '../services/templates.service';

interface TemplateSlotProps {
  spec: SizeSpec;
  record: TemplateRecord | undefined;
}

const ACCEPT = 'image/png,image/jpeg';

export function TemplateSlot({ spec, record }: TemplateSlotProps) {
  const upload = useTemplatesStore((s) => s.upload);
  const replace = useTemplatesStore((s) => s.replace);
  const remove = useTemplatesStore((s) => s.remove);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const previewUrl = useMemo(
    () => (record ? URL.createObjectURL(record.blob) : null),
    [record],
  );

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  async function handleFile(file: File) {
    setError(null);
    setBusy(true);
    const specId = spec.id as SizeSpecId;
    try {
      if (record) {
        await replace(specId, file, file.name);
      } else {
        await upload(specId, file, file.name);
      }
    } catch (err) {
      if (err instanceof DimensionMismatchError) {
        setError(err.message);
      } else {
        setError('업로드 중 오류가 발생했습니다.');
      }
    } finally {
      setBusy(false);
    }
  }

  function onDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) void handleFile(file);
  }

  function onFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) void handleFile(file);
    e.target.value = '';
  }

  if (record && previewUrl) {
    return (
      <div className="rounded-lg border border-gray-200 bg-white p-3 shadow-sm">
        <img
          src={previewUrl}
          alt={spec.id}
          className="mb-2 w-full rounded object-cover"
          style={{ aspectRatio: `${spec.width} / ${spec.height}` }}
        />
        <p className="truncate text-xs font-medium text-gray-700">
          {spec.width}x{spec.height} — {spec.logoVariant}
        </p>
        <p className="mt-0.5 truncate text-xs text-gray-400">
          {record.originalFilename}
        </p>
        <div className="mt-2 flex gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={busy}
            className="flex-1 rounded border border-gray-300 px-2 py-1 text-xs text-gray-600 hover:bg-gray-50 disabled:opacity-50"
          >
            교체
          </button>
          <button
            type="button"
            onClick={() => void remove(spec.id as SizeSpecId)}
            disabled={busy}
            className="flex-1 rounded border border-red-200 px-2 py-1 text-xs text-red-500 hover:bg-red-50 disabled:opacity-50"
          >
            삭제
          </button>
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept={ACCEPT}
          className="hidden"
          onChange={onFileChange}
        />
      </div>
    );
  }

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={onDrop}
      onClick={() => fileInputRef.current?.click()}
      className={[
        'flex cursor-pointer flex-col rounded-lg border-2 border-dashed p-3 transition-colors',
        dragOver
          ? 'border-blue-400 bg-blue-50'
          : 'border-gray-300 bg-gray-50 hover:border-gray-400',
      ].join(' ')}
    >
      <div
        className="mb-2 flex w-full items-center justify-center rounded bg-gray-100 text-gray-300"
        style={{ aspectRatio: `${spec.width} / ${spec.height}` }}
      >
        <svg
          className="h-6 w-6"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.5}
            d="M12 16v-8m0 0-3 3m3-3 3 3M4 16v1a2 2 0 002 2h12a2 2 0 002-2v-1"
          />
        </svg>
      </div>
      <p className="truncate text-xs font-medium text-gray-700">
        {spec.width}x{spec.height} — {spec.logoVariant}
      </p>
      {error ? (
        <p className="mt-1 text-xs text-red-500">{error}</p>
      ) : (
        <p className="mt-0.5 text-xs text-gray-400">PNG / JPG 드래그 또는 클릭</p>
      )}
      <input
        ref={fileInputRef}
        type="file"
        accept={ACCEPT}
        className="hidden"
        onChange={onFileChange}
      />
    </div>
  );
}
