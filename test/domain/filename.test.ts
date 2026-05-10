import { describe, it, expect } from 'vitest';
import { outputFilename, sanitizeProductName } from '../../src/domain/compositor/filename';
import { SIZE_SPEC_BY_ID } from '../../src/domain/specs';

describe('sanitizeProductName', () => {
  it('preserves Hangul', () => {
    expect(sanitizeProductName('까페모리')).toBe('까페모리');
  });
  it('replaces path separators with _', () => {
    expect(sanitizeProductName('product/with slash')).toBe('product_with_slash');
  });
  it('replaces reserved chars with _', () => {
    expect(sanitizeProductName('a:b*c?d"e<f>g|h\\i')).toBe('a_b_c_d_e_f_g_h_i');
  });
  it('collapses whitespace runs', () => {
    expect(sanitizeProductName('a   b\t\nc')).toBe('a_b_c');
  });
  it('trims leading/trailing whitespace and underscores', () => {
    expect(sanitizeProductName('  __hello__  ')).toBe('hello');
  });
});

describe('outputFilename', () => {
  it('produces 1000x1000 no-logo filename for shoes-A', () => {
    const spec = SIZE_SPEC_BY_ID['1000x1000-no-logo'];
    expect(outputFilename(spec, 'shoes-A')).toBe('1000x1000-shoes-A-로고없음.png');
  });
  it('produces 1000x1000 gray filename with Korean product name', () => {
    const spec = SIZE_SPEC_BY_ID['1000x1000-gray'];
    expect(outputFilename(spec, '까페모리')).toBe('1000x1000-까페모리-그레이.png');
  });
  it('sanitizes path separators in 686x412 with-logo filename', () => {
    const spec = SIZE_SPEC_BY_ID['686x412-with-logo'];
    expect(outputFilename(spec, 'product/with slash')).toBe(
      '686x412-product_with_slash-로고있음.png',
    );
  });
});
