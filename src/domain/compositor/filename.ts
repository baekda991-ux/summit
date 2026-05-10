import type { SizeSpec } from '../specs';

const PATH_RESERVED = /[\\/:*?"<>|]/g;
const WHITESPACE = /\s+/g;

/**
 * Sanitize a product name for use in an output filename.
 * - Replaces filesystem-reserved chars (`/ \ : * ? " < > |`) with `_`.
 * - Collapses whitespace runs to a single `_`.
 * - Trims leading/trailing whitespace and underscores.
 * - Preserves Hangul / CJK / general Unicode (D-04, Pitfall 7).
 */
export function sanitizeProductName(raw: string): string {
  return raw
    .replace(PATH_RESERVED, '_')
    .replace(WHITESPACE, '_')
    .replace(/^[_\s]+|[_\s]+$/g, '');
}

/**
 * Output filename per CONTEXT.md D-04:
 *   {width}x{height}-{productName}-{logoVariant}.png
 * Korean logoVariant labels are preserved as UTF-8 (caller is responsible for ensuring
 * the ZIP writer sets the UTF-8 flag — that is a Phase 4 concern).
 */
export function outputFilename(spec: SizeSpec, productName: string): string {
  const safe = sanitizeProductName(productName);
  return `${spec.width}x${spec.height}-${safe}-${spec.logoVariant}.png`;
}
