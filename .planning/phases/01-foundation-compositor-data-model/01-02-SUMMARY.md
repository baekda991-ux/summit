---
phase: 01-foundation-compositor-data-model
plan: 02
subsystem: domain-types
tags: [domain, types, schema-version, placement, size-specs, tdd]
dependency_graph:
  requires: [project-scaffold]
  provides: [size-specs, placement-type, preset-doc-type, default-placement, domain-barrel]
  affects: [01-03-compose, 01-04-tests, 02-ui, 03-persistence, 04-batch, 06-emblem]
tech_stack:
  added: []
  patterns:
    - "Typed const with `as const satisfies readonly SizeSpec[]` to keep literal narrowing for SizeSpecId while validating shape"
    - "Literal-typed `schemaVersion: 1` (not `number`) to force explicit migrations on version bumps"
    - "`Object.freeze` on default placement and preset doc to enforce immutability at runtime"
key_files:
  created:
    - src/domain/specs.ts
    - src/domain/types.ts
    - src/domain/defaults.ts
    - src/domain/index.ts
    - test/domain/specs.test.ts
  modified:
    - vitest.config.ts
decisions:
  - "Typed `SIZE_SPEC_BY_ID` as `Record<SizeSpecId, SizeSpec>` rather than the const tuple's union — lookup-by-id should return the base SizeSpec shape (with optional grayHex) so consumers can read `grayHex` after a bgKind check without TS narrowing fights"
  - "vitest.config.ts gained the `@` → `src/` alias matching tsconfig.json paths — required for test imports to resolve under Vitest"
metrics:
  duration_minutes: 4
  completed_date: "2026-05-10"
  tasks_completed: 1
  files_changed: 6
requirements_satisfied: [FND-01, FND-02, FND-03]
---

# Phase 01 Plan 02: Domain Types Summary

Typed `SIZE_SPECS` (10-row source of truth), normalized 0..1 center-anchor `Placement`, and literal-versioned `PresetDoc` (`schemaVersion: 1`) committed under `src/domain/`; all 7 Vitest assertions and `npm run typecheck` exit 0.

## What Shipped

- `src/domain/specs.ts` — `SIZE_SPECS` const with the exact 10 rows from CONTEXT.md (gray-bg slot uses `bgKind: 'color'` + `grayHex: '#f7f7f7'`, the other 9 use `bgKind: 'image'`). Korean `logoVariant` labels (`로고있음` / `로고없음` / `그레이`) preserved verbatim. `SizeSpecId` is the compile-time union derived from the const tuple. `SIZE_SPEC_BY_ID` provides O(1) lookup.
- `src/domain/types.ts` — `Placement = { cx, cy, scale }` (readonly, normalized only — no pixel fields). `PresetDoc` carries `schemaVersion: 1` as a literal type, `id: 'default'`, a `product: Record<SizeSpecId, Placement>` map, and an optional `emblem` map (Phase 6 lights this up — D-12). `BackgroundTemplate`, `Product`, and `CompositorBgInput` types stub Phase 1's compositor signature so 01-03 can consume them directly.
- `src/domain/defaults.ts` — `DEFAULT_PLACEMENT = { cx: 0.5, cy: 0.5, scale: 0.8 }` (D-08). `emptyPresetDoc()` seeds the product map across all 10 spec slots.
- `src/domain/index.ts` — barrel re-exports for the domain module.
- `test/domain/specs.test.ts` — 7 assertions: count=10, unique ids, gray-bg `bgKind`/`grayHex`, all-non-gray=image, Korean labels intact, `DEFAULT_PLACEMENT` shape, `emptyPresetDoc` shape.

## TDD Gate Compliance

- RED: `496ea46` test(01-02) — failing test (import resolution) before implementation.
- GREEN: `57a9ccf` feat(01-02) — minimal types/data to satisfy 7 assertions; typecheck + test exit 0.
- REFACTOR: not needed.

## Verification

- `npm run typecheck` → exit 0.
- `npx vitest run` → 7/7 passed (`test/domain/specs.test.ts`).
- `grep -c "1000x1000-gray" src/domain/specs.ts` → 1 ✅
- `grep -c "#f7f7f7" src/domain/specs.ts` → 1 ✅
- `grep -cE "로고있음|로고없음|그레이" src/domain/specs.ts` → 11 (≥3) ✅
- `grep -c "schemaVersion: 1" src/domain/types.ts` → 1 ✅
- `grep -cE "xPct|yPct|widthPct" src/domain/types.ts` → 0 ✅ (Pitfall 1 holds)

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Re-typed `SIZE_SPEC_BY_ID` to use base `SizeSpec` instead of the const tuple union**
- **Found during:** Task 1 typecheck after writing files exactly as the plan dictated.
- **Issue:** Plan typed `SIZE_SPEC_BY_ID` as `Record<SizeSpecId, typeof SIZE_SPECS[number]>`. With `as const`, TypeScript narrows each tuple member's properties literally — non-gray entries lack a `grayHex` field at the type level. The plan's own test does `SIZE_SPEC_BY_ID['1000x1000-gray'].grayHex`, which then fails to typecheck (`TS2339: Property 'grayHex' does not exist on type ... | ...`).
- **Fix:** Typed `SIZE_SPEC_BY_ID` as `Record<SizeSpecId, SizeSpec>`. The base `SizeSpec` interface has `grayHex?: string` — lookup returns the optional-property shape so consumers can read it after a `bgKind === 'color'` check. `SIZE_SPECS` itself keeps its narrow `as const` literal types for `SizeSpecId` derivation.
- **Files modified:** src/domain/specs.ts
- **Commit:** 57a9ccf
- **Rationale:** This is the documented intent — runtime lookup needs the optional-property base shape, while the array literal needs to keep its narrow types for the `SizeSpecId` derivation. Both work simultaneously.

## Authentication Gates

None.

## Known Stubs

None — every type and value defined here is wired to its consumer in subsequent plans (`compose()` in 01-03, snapshot tests in 01-04).

## Threat Flags

None — pure type/data declarations, no IO, no auth surface, no trust-boundary changes.

## Self-Check: PASSED

- [x] src/domain/specs.ts present (commit 57a9ccf)
- [x] src/domain/types.ts present (commit 57a9ccf)
- [x] src/domain/defaults.ts present (commit 57a9ccf)
- [x] src/domain/index.ts present (commit 57a9ccf)
- [x] test/domain/specs.test.ts present (commit 496ea46)
- [x] vitest.config.ts updated with @ alias (commit 496ea46)
- [x] commit 496ea46 (RED) found in `git log`
- [x] commit 57a9ccf (GREEN) found in `git log`
- [x] `npm run typecheck` exits 0
- [x] `npx vitest run` shows 7 passed
