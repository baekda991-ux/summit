import { GRAY_BG_HEX, type SizeSpec } from '../domain/specs';

interface GraySlotCardProps {
  spec: SizeSpec;
}

export function GraySlotCard({ spec }: GraySlotCardProps) {
  return (
    <div className="rounded-lg border border-gray-200 bg-white p-3 shadow-sm">
      <div
        className="mb-2 w-full rounded"
        style={{
          backgroundColor: spec.grayHex ?? GRAY_BG_HEX,
          aspectRatio: `${spec.width} / ${spec.height}`,
        }}
      />
      <p className="truncate text-xs font-medium text-gray-700">
        {spec.width}x{spec.height} — {spec.logoVariant}
      </p>
      <p className="mt-0.5 text-xs text-gray-400">자동 생성 {GRAY_BG_HEX}</p>
    </div>
  );
}
