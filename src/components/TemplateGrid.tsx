import type { ReactNode } from 'react';
import { SIZE_SPECS, type SizeSpec } from '../domain/specs';
import { GraySlotCard } from './GraySlotCard';
import type { TemplateRecord } from '../services/db';

interface TemplateGridProps {
  records: Record<string, TemplateRecord>;
  renderSlot?: (spec: SizeSpec, record: TemplateRecord | undefined) => ReactNode;
}

export function TemplateGrid({ records, renderSlot }: TemplateGridProps) {
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
      {SIZE_SPECS.map((spec) => {
        if (spec.bgKind === 'color') {
          return <GraySlotCard key={spec.id} spec={spec} />;
        }
        if (renderSlot) {
          return <div key={spec.id}>{renderSlot(spec, records[spec.id])}</div>;
        }
        return (
          <div
            key={spec.id}
            className="flex flex-col rounded-lg border-2 border-dashed border-gray-300 bg-gray-50 p-3"
          >
            <div
              className="mb-2 w-full rounded bg-gray-100"
              style={{ aspectRatio: `${spec.width} / ${spec.height}` }}
            />
            <p className="truncate text-xs font-medium text-gray-700">
              {spec.width}x{spec.height} — {spec.logoVariant}
            </p>
            <p className="mt-0.5 text-xs text-gray-400">바탕이미지 없음</p>
          </div>
        );
      })}
    </div>
  );
}
