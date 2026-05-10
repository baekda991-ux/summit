import { useEffect, useRef, useState } from 'react';
import { SIZE_SPECS } from '../domain/specs';
import type { Placement } from '../domain/types';
import { placementToDrawRect } from '../domain/compositor/geometry';

const PREVIEW_MAX = 480;

type Props = {
  productBitmap: ImageBitmap | null;
  emblemBitmap: ImageBitmap | null;
  bgPreview: HTMLImageElement | null; // optional: a bg preview for context
  productPlacement: Placement;
  emblemPlacement: Placement;
  emblemEnabled: boolean;
  selectedSpecId: string;
  onProductPlacementChange: (p: Placement) => void;
  onEmblemPlacementChange: (p: Placement) => void;
  onSelectedSpecChange: (id: string) => void;
};

type Dragging =
  | { kind: 'idle' }
  | { kind: 'product'; offsetCx: number; offsetCy: number }
  | { kind: 'emblem'; offsetCx: number; offsetCy: number };

export function PlacementEditor({
  productBitmap,
  emblemBitmap,
  bgPreview,
  productPlacement,
  emblemPlacement,
  emblemEnabled,
  selectedSpecId,
  onProductPlacementChange,
  onEmblemPlacementChange,
  onSelectedSpecChange,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [dragging, setDragging] = useState<Dragging>({ kind: 'idle' });

  const spec = SIZE_SPECS.find((s) => s.id === selectedSpecId) ?? SIZE_SPECS[0];
  const scale = Math.min(PREVIEW_MAX / spec.width, PREVIEW_MAX / spec.height);
  const previewW = Math.round(spec.width * scale);
  const previewH = Math.round(spec.height * scale);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = previewW;
    canvas.height = previewH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    // bg
    if (spec.bgKind === 'color') {
      ctx.fillStyle = spec.grayHex ?? '#f7f7f7';
      ctx.fillRect(0, 0, previewW, previewH);
    } else if (bgPreview) {
      ctx.drawImage(bgPreview, 0, 0, previewW, previewH);
    } else {
      // checkerboard fallback — bg not loaded
      ctx.fillStyle = '#fafafa';
      ctx.fillRect(0, 0, previewW, previewH);
      ctx.fillStyle = '#e5e5e5';
      const sq = 16;
      for (let y = 0; y < previewH; y += sq) {
        for (let x = 0; x < previewW; x += sq) {
          if (((x / sq) + (y / sq)) % 2 === 0)
            ctx.fillRect(x, y, sq, sq);
        }
      }
    }

    // product
    if (productBitmap) {
      const r = placementToDrawRect(
        { width: previewW, height: previewH },
        { width: productBitmap.width, height: productBitmap.height },
        productPlacement,
      );
      ctx.drawImage(productBitmap, r.x, r.y, r.w, r.h);
    }

    // emblem
    if (emblemEnabled && emblemBitmap) {
      const r = placementToDrawRect(
        { width: previewW, height: previewH },
        { width: emblemBitmap.width, height: emblemBitmap.height },
        emblemPlacement,
      );
      ctx.drawImage(emblemBitmap, r.x, r.y, r.w, r.h);
    }

    // overlay: outline of product/emblem rect
    if (productBitmap) {
      const r = placementToDrawRect(
        { width: previewW, height: previewH },
        { width: productBitmap.width, height: productBitmap.height },
        productPlacement,
      );
      ctx.strokeStyle = 'rgba(59, 130, 246, 0.6)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.strokeRect(r.x, r.y, r.w, r.h);
      ctx.setLineDash([]);
    }
  }, [
    productBitmap,
    emblemBitmap,
    bgPreview,
    productPlacement,
    emblemPlacement,
    emblemEnabled,
    spec,
    previewW,
    previewH,
  ]);

  function pointerNorm(e: React.PointerEvent<HTMLCanvasElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    return { x: Math.max(0, Math.min(1, x)), y: Math.max(0, Math.min(1, y)) };
  }

  function hitTest(
    nx: number,
    ny: number,
    bm: ImageBitmap,
    p: Placement,
  ): boolean {
    const r = placementToDrawRect(
      { width: previewW, height: previewH },
      { width: bm.width, height: bm.height },
      p,
    );
    const px = nx * previewW;
    const py = ny * previewH;
    return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
  }

  function onPointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    const { x, y } = pointerNorm(e);
    // emblem on top, hit-test it first
    if (emblemEnabled && emblemBitmap && hitTest(x, y, emblemBitmap, emblemPlacement)) {
      setDragging({
        kind: 'emblem',
        offsetCx: emblemPlacement.cx - x,
        offsetCy: emblemPlacement.cy - y,
      });
      return;
    }
    if (productBitmap && hitTest(x, y, productBitmap, productPlacement)) {
      setDragging({
        kind: 'product',
        offsetCx: productPlacement.cx - x,
        offsetCy: productPlacement.cy - y,
      });
    }
  }

  function onPointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (dragging.kind === 'idle') return;
    const { x, y } = pointerNorm(e);
    const cx = Math.max(0, Math.min(1, x + dragging.offsetCx));
    const cy = Math.max(0, Math.min(1, y + dragging.offsetCy));
    if (dragging.kind === 'product') {
      onProductPlacementChange({ ...productPlacement, cx, cy });
    } else {
      onEmblemPlacementChange({ ...emblemPlacement, cx, cy });
    }
  }

  function onPointerUp() {
    setDragging({ kind: 'idle' });
  }

  return (
    <div>
      <div className="mb-3 flex items-center gap-2">
        <label className="text-xs font-medium text-gray-700">미리보기 규격:</label>
        <select
          value={selectedSpecId}
          onChange={(e) => onSelectedSpecChange(e.target.value)}
          className="rounded border border-gray-300 px-2 py-1 text-xs"
        >
          {SIZE_SPECS.map((s) => (
            <option key={s.id} value={s.id}>
              {s.width}×{s.height} · {s.logoVariant}
            </option>
          ))}
        </select>
      </div>

      <div className="inline-block rounded border border-gray-200 bg-white p-2 shadow-sm">
        <canvas
          ref={canvasRef}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          style={{
            cursor: dragging.kind === 'idle' ? 'grab' : 'grabbing',
            touchAction: 'none',
            display: 'block',
            maxWidth: '100%',
            height: 'auto',
          }}
        />
      </div>

      <p className="mt-2 text-xs text-gray-500">
        제품/엠블럼을 드래그하여 위치 조정 · 같은 위치/크기가 모든 10규격에 적용됩니다
      </p>
    </div>
  );
}

export function PlacementSliders({
  label,
  placement,
  onChange,
}: {
  label: string;
  placement: Placement;
  onChange: (p: Placement) => void;
}) {
  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold text-gray-700">{label}</p>
      <div className="grid grid-cols-3 gap-2 text-xs">
        <div>
          <label className="block text-gray-500">cx (가로): {(placement.cx * 100).toFixed(0)}%</label>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={placement.cx}
            onChange={(e) => onChange({ ...placement, cx: Number(e.target.value) })}
            className="w-full"
          />
        </div>
        <div>
          <label className="block text-gray-500">cy (세로): {(placement.cy * 100).toFixed(0)}%</label>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={placement.cy}
            onChange={(e) => onChange({ ...placement, cy: Number(e.target.value) })}
            className="w-full"
          />
        </div>
        <div>
          <label className="block text-gray-500">크기: {(placement.scale * 100).toFixed(0)}%</label>
          <input
            type="range"
            min={0.05}
            max={1.5}
            step={0.01}
            value={placement.scale}
            onChange={(e) => onChange({ ...placement, scale: Number(e.target.value) })}
            className="w-full"
          />
        </div>
      </div>
    </div>
  );
}

