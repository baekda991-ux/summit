---
phase: 02-template-management
plan: 03
subsystem: ui-components
tags: [react, drag-drop, file-upload, blob-url, zustand, vitest-browser]

requires:
  - phase: 02-template-management
    plan: 02-01
    provides: useTemplatesStore, DimensionMismatchError, TemplateRecord
  - phase: 02-template-management
    plan: 02-02
    provides: TemplateGrid renderSlot prop, TemplatesPage shell
provides:
  - TemplateSlot.tsx — interactive upload card with drag-drop, click-to-browse, preview, replace, delete
  - End-to-end upload UX wired via TemplatesPage renderSlot callback
  - Korean inline dimension-mismatch error feedback
affects: [03-preset-editor]

tech-stack:
  added: [@testing-library/react@^16]
  patterns:
    - "Component reads Zustand store actions via per-action selectors (not destructure on root state)"
    - "Object URL lifecycle: useMemo to derive, useEffect cleanup to revoke when blob/component changes"
    - "Hidden file input + ref-driven .click() for both empty-state and populated-state replace flow"
    - "Single handleFile() funnels both drag-drop and file-input change through the store"
    - "DimensionMismatchError caught via instanceof and surfaced as inline Korean text"

key-files:
  created:
    - src/components/TemplateSlot.tsx
    - test/components/TemplateSlot.test.tsx
  modified:
    - src/pages/TemplatesPage.tsx
    - vitest.config.ts
    - package.json
    - package-lock.json

key-decisions:
  - "Use per-action Zustand selectors (`s => s.upload`) to avoid re-rendering on unrelated record changes"
  - "Cast spec.id to SizeSpecId at the call boundary — SizeSpec.id is typed as plain string in the domain module but at runtime always carries a literal-union value (acceptable, isolated to this component)"
  - "afterEach(cleanup) added to component test file because @testing-library/react in browser mode does not auto-cleanup between tests — without it, querySelector found stale inputs from prior renders"
  - "vitest include glob extended to test/**/*.test.tsx; previously only .ts was matched, which would silently skip the new component test"

patterns-established:
  - "Component-level tests live under test/components/<Name>.test.tsx and run in the same Vitest browser-mode environment as service tests (real DOM + real IndexedDB)"
  - "afterEach(cleanup) is mandatory boilerplate for any future @testing-library/react test in browser mode"

requirements-completed: [TPL-01, TPL-02, TPL-04]

duration: ~2min
completed: 2026-05-10
---

# Phase 2 Plan 3: TemplateSlot Upload UX Summary

**Drag-and-drop and click-to-browse upload card with thumbnail preview, replace/delete actions, and Korean dimension-mismatch error inline — completes the full TPL-01/02/04 upload loop.**

## Performance

- **Duration:** ~2 min
- **Completed:** 2026-05-10T04:12:39Z
- **Tasks:** 2 executed, 1 checkpoint skipped (autonomous mode)
- **Files modified:** 6 (2 created, 4 modified)

## Accomplishments

- `TemplateSlot.tsx` renders empty state (dashed border + drag highlight) and populated state (preview + 교체/삭제 buttons)
- Drag-over visual feedback (blue border + bg) via `dragOver` state
- Both drag-drop and click-to-browse funnel through one hidden file input + `handleFile()`
- `DimensionMismatchError` instanceof branch shows the Korean message inline; generic errors fall back to "업로드 중 오류가 발생했습니다"
- Object URL preview is memoized off `record` and revoked in a cleanup effect (prevents URL leak)
- `TemplatesPage` now passes `TemplateSlot` via `renderSlot` — the seam established in Plan 02 is consumed without changing the grid
- Test suite: 45/45 green (40 prior + 5 new TemplateSlot cases); `npm run build` exits 0

## Task Commits

1. **Task 1: Implement TemplateSlot.tsx + wire into TemplatesPage** — `fe5c7b5` (feat)
2. **Task 2: Write TemplateSlot.test.tsx** — `1566042` (test)

(Task 3 was a `checkpoint:human-verify` — skipped per autonomous mode.)

## Files Created/Modified

- `src/components/TemplateSlot.tsx` — new component, ~165 lines
- `src/pages/TemplatesPage.tsx` — pass `TemplateSlot` through the existing `renderSlot` prop
- `test/components/TemplateSlot.test.tsx` — 5 cases covering empty/upload/dim-mismatch/populated/delete
- `vitest.config.ts` — extended `include` to also match `test/**/*.test.tsx`
- `package.json`, `package-lock.json` — added `@testing-library/react` (devDep)

## Decisions Made

- **Per-action store selectors over root destructure.** `useTemplatesStore((s) => s.upload)` keeps the component from re-rendering when `records` change for other slots — important because the grid renders 9 slots simultaneously.
- **Cast `spec.id as SizeSpecId` locally rather than tightening the domain type.** The domain `SizeSpec.id: string` is intentional for forward extensibility (custom specs in v2). The cast is safe because `SIZE_SPECS` literals satisfy the union; isolating it keeps the domain module open.
- **`afterEach(cleanup)` is required.** Discovered during Task 2 verification — without it, the second render's `document.querySelector('input[type="file"]')` matches a stale input from the first render and the wrong file gets fed to the wrong slot. Tracked as the canonical pattern for future component tests.
- **Vitest include glob fix.** Previous config only matched `.ts` — silently skipped the new `.tsx` test until the glob was extended.

## Deviations from Plan

**1. [Rule 1 - Bug] TS2345 on `spec.id` argument to store actions**
- **Found during:** Task 1 verification (`npm run typecheck`)
- **Issue:** `SizeSpec.id` is typed `string`; store actions require `SizeSpecId` (literal union). Three call sites failed.
- **Fix:** Local `as SizeSpecId` cast at handleFile/remove call boundary. Domain type unchanged.
- **Files modified:** `src/components/TemplateSlot.tsx`
- **Commit:** `fe5c7b5`

**2. [Rule 3 - Blocking] @testing-library/react not installed; vitest include glob excludes .tsx**
- **Found during:** Task 2 plan setup
- **Issue:** Plan called for `@testing-library/react` but only `@testing-library/dom` and `@testing-library/user-event` were present. Also `vitest.config.ts` `include: ['test/**/*.test.ts']` would silently skip the new `.tsx` file.
- **Fix:** `npm i -D @testing-library/react`; extend include glob to `['test/**/*.test.ts', 'test/**/*.test.tsx']`.
- **Files modified:** `package.json`, `package-lock.json`, `vitest.config.ts`
- **Commit:** `1566042`

**3. [Rule 1 - Bug] Test pollution between renders (no auto-cleanup)**
- **Found during:** Task 2 verification — first run of the test file had 3/5 failures
- **Issue:** `@testing-library/react` in Vitest browser mode does not auto-cleanup. Stale DOM from prior `render()` calls survived into subsequent tests; `document.querySelector('input[type="file"]')` returned the wrong slot's input.
- **Fix:** Added `afterEach(cleanup)` to the test file.
- **Files modified:** `test/components/TemplateSlot.test.tsx`
- **Commit:** `1566042`

## Issues Encountered

None beyond the deviations above. All resolved within Task 2.

## Threat Model Compliance

- **T-02-03-01 (Tampering, file path):** Mitigated — `handleFile` delegates to `useTemplatesStore.upload/replace`, which calls `templates.service` whose `validateDimensions` decodes via `createImageBitmap` before any DB write (Plan 01). Malformed/non-image files reject at decode and surface as Korean error text.
- **T-02-03-04 (DoS, URL leak):** Mitigated — `previewUrl` is derived in `useMemo([record])` and the matching `useEffect` cleanup calls `URL.revokeObjectURL` on every change and unmount.
- **T-02-03-02 (DoS, large file):** Accepted per plan (no upload size cap in v1).
- **T-02-03-03 (Info disclosure, object URL):** Accepted — same-origin blob references only.

No new trust boundaries introduced.

## Next Phase Readiness

Phase 2 is functionally complete. All 5 phase success criteria are now met:
1. User can drag-drop or click-to-browse PNG/JPG onto any non-gray slot ✓
2. Dimension mismatch shows Korean error and rejects ✓
3. Populated slot shows thumbnail preview ✓
4. Replace/Delete work per-slot ✓
5. Hard reload preserves uploaded templates (IndexedDB round-trip from Plan 01) ✓

Phase 3 (preset editor) can consume `useTemplatesStore` records as the canvas backgrounds without any further plumbing.

## Self-Check: PASSED

- [x] `src/components/TemplateSlot.tsx` exists
- [x] `test/components/TemplateSlot.test.tsx` exists
- [x] `src/pages/TemplatesPage.tsx` imports `TemplateSlot` and uses `renderSlot`
- [x] commit `fe5c7b5` present
- [x] commit `1566042` present
- [x] `grep -c 'DimensionMismatchError' src/components/TemplateSlot.tsx` = 2 (≥1)
- [x] `grep -c 'useTemplatesStore' src/components/TemplateSlot.tsx` = 4 (≥1)
- [x] `grep -c 'revokeObjectURL' src/components/TemplateSlot.tsx` ≥ 1
- [x] `grep -c 'renderSlot' src/pages/TemplatesPage.tsx` = 1 (≥1)
- [x] `npm test` exits 0 (45/45)
- [x] `npm run build` exits 0

---
*Phase: 02-template-management*
*Completed: 2026-05-10*
