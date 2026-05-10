import { describe, it, expect } from 'vitest';
import { SIZE_SPECS, SIZE_SPEC_BY_ID, GRAY_BG_HEX } from '@/domain/specs';
import { DEFAULT_PLACEMENT, emptyPresetDoc } from '@/domain/defaults';

describe('SIZE_SPECS', () => {
  it('has exactly 10 entries', () => {
    expect(SIZE_SPECS).toHaveLength(10);
  });

  it('has unique ids', () => {
    expect(new Set(SIZE_SPECS.map((s) => s.id)).size).toBe(10);
  });

  it('gray-bg spec uses #f7f7f7 and bgKind=color', () => {
    const gray = SIZE_SPEC_BY_ID['1000x1000-gray'];
    expect(gray.bgKind).toBe('color');
    expect(gray.grayHex).toBe(GRAY_BG_HEX);
  });

  it('all non-gray specs are bgKind=image', () => {
    for (const s of SIZE_SPECS) {
      if (s.id !== '1000x1000-gray') expect(s.bgKind).toBe('image');
    }
  });

  it('preserves Korean logoVariant labels', () => {
    const labels = new Set(SIZE_SPECS.map((s) => s.logoVariant));
    expect(labels).toEqual(new Set(['로고있음', '로고없음', '그레이']));
  });
});

describe('PresetDoc defaults', () => {
  it('DEFAULT_PLACEMENT is { cx:0.5, cy:0.5, scale:0.8 }', () => {
    expect(DEFAULT_PLACEMENT).toEqual({ cx: 0.5, cy: 0.5, scale: 0.8 });
  });

  it('emptyPresetDoc has schemaVersion:1 and 10 product entries', () => {
    const doc = emptyPresetDoc(0);
    expect(doc.schemaVersion).toBe(1);
    expect(doc.id).toBe('default');
    expect(Object.keys(doc.product)).toHaveLength(10);
  });
});
