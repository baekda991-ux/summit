---
phase: 02-template-management
plan: 01
subsystem: database
tags: [indexeddb, idb, zustand, vitest-browser, createImageBitmap]

requires:
  - phase: 01-foundation-compositor-data-model
    provides: SIZE_SPECS, SizeSpecId, BackgroundTemplate type, FND-05 createImageBitmap safe options
provides:
  - IndexedDB persistence layer (thumbgen db v1) for background templates
  - upload/get/getAll/replace/delete service contract with dimension validation
  - Zustand templates store mirroring IndexedDB
  - Korean error messaging for dimension mismatch + gray-slot upload guard
affects: [02-02, 02-03, 03-preset-editor]

tech-stack:
  added: [idb@^8, zustand@^5]
  patterns:
    - "Service module owns all IndexedDB writes; React layers consume only via store"
    - "createImageBitmap with colorSpaceConversion/premultiplyAlpha 'none' for pixel-exact validation (FND-05)"
    - "DBSchema typing keys IDB stores by domain id (SizeSpecId)"

key-files:
  created:
    - src/services/db.ts
    - src/services/templates.service.ts
    - src/stores/templates.store.ts
    - test/services/templates.service.test.ts
  modified:
    - package.json
    - package-lock.json

key-decisions:
  - "idb (Jake Archibald) over raw IDB API — promise-based, typed via DBSchema"
  - "Reserve presets store at v1 to avoid a future schema migration when Phase 3 lands"
  - "GraySlotUploadError thrown synchronously before any decode for the color-bg slot (T-02-04 mitigation)"
  - "Korean error message format '예상 W×H, 실제 W×H' (full-width × per spec D-5)"
  - "Store re-reads getAllTemplates() after every mutation rather than maintaining a delta — simpler, IDB ops are local and fast"

patterns-established:
  - "All IndexedDB I/O lives in src/services/*.ts — components and stores never call openDb directly"
  - "Errors are typed (DimensionMismatchError, GraySlotUploadError) so UI can branch on instanceof"

requirements-completed: [TPL-02, TPL-03]

duration: ~6min
completed: 2026-05-10
---

# Phase 2 Plan 1: Template Persistence Service Summary

**IndexedDB-backed template service (idb v8) with createImageBitmap dimension validation and a Zustand store, fully covered by 6 browser-mode Vitest cases.**

## Performance

- **Duration:** ~6 min
- **Completed:** 2026-05-10T04:05:28Z
- **Tasks:** 2
- **Files modified:** 6 (4 created, 2 lockfile/manifest)

## Accomplishments
- IndexedDB `thumbgen` v1 with `templates` (keyPath `specId`) + reserved `presets` store
- `templates.service.ts` enforces dimension validation, gray-slot guard, and Korean error messaging
- Zustand `useTemplatesStore` mirrors IDB and exposes `loadTemplates / upload / replace / remove`
- 6 service tests pass; whole suite is 40/40 green; `npm run typecheck` clean

## Task Commits

1. **Task 1: Install idb + write db.ts and templates.service.ts** — `d04b869` (feat)
2. **Task 2: templates.service tests + Zustand store** — `0d43efb` (test)

## Files Created/Modified
- `src/services/db.ts` — `openDb()` opens `thumbgen` v1, creates `templates` and `presets` stores
- `src/services/templates.service.ts` — upload/get/getAll/replace/delete + `DimensionMismatchError` + `GraySlotUploadError`
- `src/stores/templates.store.ts` — `useTemplatesStore` Zustand store re-reading IDB after every mutation
- `test/services/templates.service.test.ts` — 6 cases (upload happy/dim-mismatch/gray-block, delete, replace, getAll)
- `package.json`, `package-lock.json` — added `idb` and `zustand`

## Decisions Made
- Keep `replaceTemplate` as a thin alias of `uploadTemplate` since IDB `put()` overwrites by key — avoids divergent code paths.
- Include the `presets` store at v1 even though it is unused — Phase 3 will key into it without bumping `dbVersion` (Pitfall 12 discipline).
- Cache the `IDBPDatabase` handle in module scope (`_db`) so repeated calls share a single connection.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered
None.

## Threat Model Compliance

- **T-02-01 (Tampering, upload path):** Mitigated — `validateDimensions` decodes via `createImageBitmap` with `colorSpaceConversion: 'none'` + `premultiplyAlpha: 'none'` before any DB write; malformed files reject at decode.
- **T-02-04 (Elevation, gray slot bypass):** Mitigated — `uploadTemplate` throws `GraySlotUploadError` synchronously when `spec.bgKind === 'color'`, before decode and before DB access.
- **T-02-02 / T-02-03:** Accepted per plan — local single-user tool.

No new trust boundaries introduced beyond those in the plan's threat model.

## Next Phase Readiness
- Plan 02-02 can build the upload UI on top of `useTemplatesStore` and rely on the typed errors for user feedback.
- Plan 02-03 will read templates back via `loadTemplates()` for the overview grid.

## Self-Check: PASSED

- [x] `src/services/db.ts` exists
- [x] `src/services/templates.service.ts` exists
- [x] `src/stores/templates.store.ts` exists
- [x] `test/services/templates.service.test.ts` exists
- [x] commit `d04b869` present
- [x] commit `0d43efb` present
- [x] `npm run typecheck` exits 0
- [x] `npm test` exits 0 (40/40)

---
*Phase: 02-template-management*
*Completed: 2026-05-10*
