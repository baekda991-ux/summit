import { describe, it, expect } from 'vitest';
import { placementToDrawRect } from '../../src/domain/compositor/geometry';

describe('placementToDrawRect', () => {
  it('square source (1000x1000) on square canvas (1000x1000) at scale 0.8 centered', () => {
    const r = placementToDrawRect(
      { width: 1000, height: 1000 },
      { width: 1000, height: 1000 },
      { cx: 0.5, cy: 0.5, scale: 0.8 },
    );
    expect(r.w).toBeCloseTo(800, 3);
    expect(r.h).toBeCloseTo(800, 3);
    expect(r.x).toBeCloseTo(100, 3);
    expect(r.y).toBeCloseTo(100, 3);
  });

  it('portrait source (800x1200) on square canvas (1000x1000) at scale 0.8 centered', () => {
    const r = placementToDrawRect(
      { width: 1000, height: 1000 },
      { width: 800, height: 1200 },
      { cx: 0.5, cy: 0.5, scale: 0.8 },
    );
    // longest source = 1200, longest canvas = 1000, drawLongest = 800
    // k = 800/1200 = 0.6667 → w = 800*0.6667 = 533.333, h = 1200*0.6667 = 800
    expect(r.h).toBeCloseTo(800, 3);
    expect(r.w).toBeCloseTo(533.333, 3);
    expect(r.x).toBeCloseTo(500 - 533.333 / 2, 3);
    expect(r.y).toBeCloseTo(100, 3);
  });

  it('landscape source (1200x800) on square canvas (1000x1000) at scale 0.8 centered', () => {
    const r = placementToDrawRect(
      { width: 1000, height: 1000 },
      { width: 1200, height: 800 },
      { cx: 0.5, cy: 0.5, scale: 0.8 },
    );
    expect(r.w).toBeCloseTo(800, 3);
    expect(r.h).toBeCloseTo(533.333, 3);
    expect(r.x).toBeCloseTo(100, 3);
    expect(r.y).toBeCloseTo(500 - 533.333 / 2, 3);
  });

  it('portrait source (800x1200) on landscape canvas (686x412) at scale 0.8 centered', () => {
    const r = placementToDrawRect(
      { width: 686, height: 412 },
      { width: 800, height: 1200 },
      { cx: 0.5, cy: 0.5, scale: 0.8 },
    );
    // longest canvas = 686, drawLongest = 0.8 * 686 = 548.8
    // k = 548.8 / 1200 = 0.45733...; w = 800 * k = 365.866...; h = 548.8
    expect(r.h).toBeCloseTo(548.8, 3);
    expect(r.w).toBeCloseTo(365.867, 2);
    expect(r.x).toBeCloseTo(686 * 0.5 - 365.867 / 2, 2);
    expect(r.y).toBeCloseTo(412 * 0.5 - 548.8 / 2, 3);
  });
});
