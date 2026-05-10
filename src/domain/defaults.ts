import { SIZE_SPECS, type SizeSpecId } from './specs';
import type { Placement, PresetDoc } from './types';

export const DEFAULT_PLACEMENT: Placement = Object.freeze({
  cx: 0.5,
  cy: 0.5,
  scale: 0.8,
});

export function emptyPresetDoc(now: number = Date.now()): PresetDoc {
  const product = Object.fromEntries(
    SIZE_SPECS.map((s) => [s.id, DEFAULT_PLACEMENT]),
  ) as Record<SizeSpecId, Placement>;
  return Object.freeze({
    schemaVersion: 1,
    id: 'default',
    product: Object.freeze(product),
    updatedAt: now,
  }) satisfies PresetDoc;
}
