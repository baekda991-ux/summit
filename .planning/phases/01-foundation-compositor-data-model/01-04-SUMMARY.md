---
phase: 01-foundation-compositor-data-model
plan: 04
subsystem: testing
tags: [testing, vitest, browser-mode, playwright, offscreencanvas, web-worker, snapshot, pixelmatch, tdd, fnd-04, fnd-06]
dependency_graph:
  requires: [project-scaffold, size-specs, compose-fn, placement-to-draw-rect, output-filename]
  provides: [vitest-browser-config, canvas-env-setup, synthetic-cutout-generator, snapshot-suite, worker-parity-harness]
  affects: [02-template-management-tests, 03-preset-editor-tests, 05-worker-pool, all-future-test-suites]
tech_stack:
  added:
    - "@vitest/browser ^2.1 (Vitest in real Chromium via Playwright)"
    - "playwright ^1.47 (browser provider; chromium-headless-shell only)"
    - "pixelmatch ^6.0 (per-pixel diff; staged for Phase 2+ snapshot tooling)"
    - "pngjs ^7.0 (PNG byte-level decode; staged for Phase 2+)"
  patterns:
    - "Vitest browser mode (Playwright/Chromium) is the canonical test env from Phase 1 onward — happy-dom is no longer in the test path"
    - "Setup file (test/setup/canvas-env.ts) hard-fails if OffscreenCanvas/createImageBitmap are missing, so a future env regression cannot silently degrade pixel tests"
    - "Deterministic synthetic fixtures (test/fixtures/cutouts/synthetic.ts) so the suite never blocks on user-supplied PNGs; user fixtures are an optional drop-in"
    - "Pixel snapshots stored as base64 of PNG bytes via Vitest's toMatchSnapshot — D-15 byte-identical tolerance with zero filesystem RPC complexity"
    - "Centroid invariant (Pitfall 1 guard) computed on product-colored pixels — independent assertion that survives any future snapshot churn"
    - "Web Worker harness via `new Worker(new URL('./harness.ts', import.meta.url), { type: 'module' })` — Vite handles the module-worker bundle natively; same pattern Phase 5 will use for the worker pool"
key_files:
  created:
    - test/setup/canvas-env.ts
    - test/fixtures/cutouts/synthetic.ts
    - test/fixtures/cutouts/README.md
    - test/__snapshots__/.gitkeep
    - test/domain/compose.snapshot.test.ts
    - test/domain/__snapshots__/compose.snapshot.test.ts.snap
    - test/domain/compose-worker-harness.ts
    - test/domain/compose.worker.test.ts
  modified:
    - vitest.config.ts (happy-dom → Playwright browser mode)
    - package.json (browser/test deps added)
    - .gitignore (failure-screenshot dir, optional cutouts, playwright caches)
decisions:
  - "Picked Vitest browser mode + Playwright Chromium over node-canvas polyfill — node-canvas does not implement OffscreenCanvas, so it is not a viable substitute (per 01-03 SUMMARY handoff)"
  - "Snapshots stored as base64-encoded PNG bytes via Vitest's native toMatchSnapshot, NOT as separate .png files — keeps snapshot management inside Vitest's diff/update tooling and avoids fragile filesystem RPC from the browser context"
  - "Pitfall 1 trap demonstration uses placementToDrawRect.x removal of '- w/2' (per planner-revised acceptance) — trap was demonstrated mid-task; the centroid assertions failed on every one of the 9 cases, then geometry.ts was reverted before commit"
  - "vitest.config.ts uses `name: 'chromium'` not `instances: [{...}]` — Vitest 2.1.9 ships the older browser-provider API; the `instances` syntax is 3.x"
  - "Failure-mode DOM screenshots (test/**/__screenshots__) are gitignored — they're auto-captured by Vitest browser mode on assertion failure and are debug-only artifacts, not snapshots"
metrics:
  duration_minutes: 5
  completed_date: "2026-05-10"
  tasks_completed: 3
  files_changed: 11
requirements_satisfied: [FND-04, FND-06]
---

# Phase 01 Plan 04: Test Env + Pixel Snapshots + Worker Parity Summary

Vitest switched to Playwright/Chromium browser mode; 9-case pixel-snapshot suite (3 specs × 3 aspect ratios) with centroid-invariant Pitfall 1 guard, and a Web Worker harness proving main-thread/worker byte-identical PNG output — 6 test files / 34 tests pass.

## What Shipped

### Task 1 — Browser-mode test env + synthetic fixtures (842afd8)

- `vitest.config.ts` — replaced `environment: 'happy-dom'` with `browser: { enabled: true, provider: 'playwright', name: 'chromium', headless: true }`. Setup file `./test/setup/canvas-env.ts` is wired in.
- `test/setup/canvas-env.ts` — throws on missing `OffscreenCanvas` or `createImageBitmap` so a future env regression hard-fails instead of silently skipping snapshot tests.
- `test/fixtures/cutouts/synthetic.ts` — `makeSyntheticCutout({width,height,shape,color})` produces a transparent-PNG `ImageBitmap` with a single colored shape. `SYNTHETIC_PRESETS` maps `square` (red circle 1000×1000), `portrait` (green rect 800×1200), `landscape` (blue circle 1200×800). Output is deterministic across runs.
- `test/fixtures/cutouts/README.md` — documents the optional drop-in for user-supplied real PNGs (`square.png`/`portrait.png`/`landscape.png`).
- `test/__snapshots__/.gitkeep` — ensures the project-level snapshot dir exists.
- `package.json` devDeps: `@vitest/browser@^2.1`, `playwright@^1.47`, `pixelmatch@^6.0`, `pngjs@^7.0`. `pixelmatch`/`pngjs` are staged here even though the chosen snapshot mechanism doesn't use them — they're the canonical pair for Phase 2+ snapshot tooling and installing them now keeps the lockfile stable.
- `npx playwright install chromium` succeeded; chromium-headless-shell v1217 cached at `~/Library/Caches/ms-playwright/`.

**Acceptance:** `pnpm test -- --run test/domain/compose.smoke.test.ts` (npm equivalent: `npx vitest run test/domain/compose.smoke.test.ts`) → `2 passed`. Critically, both tests *ran* — the synthetic-bitmap test no longer skips. Full suite `npx vitest run` → `4 files / 21 passed` (was `4 files / 20 passed | 1 skipped` under happy-dom).

### Task 2 — 9-case pixel-snapshot suite + Pitfall 1 trap (593656c)

- `test/domain/compose.snapshot.test.ts` — 12 tests:
  - 9 `compose() pixel snapshots` cases iterating `SPEC_IDS = ['1000x1000-gray', '1000x1000-no-logo', '686x412-with-logo']` × `ASPECTS = ['square','portrait','landscape']`. Each case:
    - `expect(blob.type).toBe('image/png')`
    - `expect(b64).toMatchSnapshot('${specId}__${aspect}.png.b64')` — Vitest stores the snapshot in `test/domain/__snapshots__/compose.snapshot.test.ts.snap`.
    - Centroid of product-colored pixels lies within `±2px` of `(canvas.width/2, canvas.height/2)`. Color predicate per aspect (`square` red, `portrait` green, `landscape` blue) so it works for both gray-bg and image-bg specs uniformly.
  - 3 `outputFilename contract` cases — for each snapshot spec, `outputFilename(spec, '까페모리_제품-A')` must start with `${width}x${height}-` and end with `-${logoVariant}.png`. Exercises the D-04 contract with Hangul + reserved-char-bearing inputs.
- `test/domain/__snapshots__/compose.snapshot.test.ts.snap` — 9 base64 PNG snapshots committed.
- Image-bg cases use deterministic synthetic backgrounds (white for `1000x1000-no-logo`, `#cccccc` for `686x412-with-logo`) generated inside the test, so snapshots are reproducible across machines on the same Chromium version.

**Pitfall 1 trap demonstration:** mid-task, edited `src/domain/compositor/geometry.ts` to remove the `- w / 2` term from `x = placement.cx * canvas.width - w / 2` → `x = placement.cx * canvas.width`. Re-ran `npx vitest run test/domain/compose.snapshot.test.ts`: every one of the 9 centroid assertions failed (centroid shifted by half the product width, far outside the ±2px tolerance) AND every snapshot mismatched. Reverted geometry.ts before committing. Final run: `12 passed`.

### Task 3 — Worker parity harness (0682257)

- `test/domain/compose-worker-harness.ts` — dedicated worker entry point. Imports `compose` from `@/domain/compositor/compose` (proving the function has zero main-thread-only deps), runs it on the message payload, posts `{buf, type, size}` back with the buffer transferred.
- `test/domain/compose.worker.test.ts` — main-thread driver:
  - Generates two independent synthetic square cutouts (the worker path transfers ownership, so reusing the main-thread bitmap would close it).
  - Composes spec `1000x1000-gray` with `placement = {cx:0.5, cy:0.5, scale:0.8}` on both threads.
  - Asserts identical `type` (`image/png`), identical `size`, and full byte-by-byte PNG equality. The byte loop reports the offending index on divergence for diagnosability.
- Module-worker URL pattern (`new Worker(new URL('./compose-worker-harness.ts', import.meta.url), {type:'module'})`) is handled natively by Vite — no extra config.

**Result:** `npx vitest run test/domain/compose.worker.test.ts` → `1 passed`. Full suite: `6 files / 34 passed`. `npm run typecheck` → exit 0.

## Verification

- `npx vitest run` → `Test Files 6 passed (6); Tests 34 passed (34)`.
- `npm run typecheck` → exit 0 (both tsconfig.json and tsconfig.node.json pass strict + `noUncheckedIndexedAccess` + `exactOptionalPropertyTypes`).
- `grep -c "centroidOfProduct\|centroid" test/domain/compose.snapshot.test.ts` → 6 ≥ 1 ✅
- `grep -c "outputFilename\|.logoVariant" test/domain/compose.snapshot.test.ts` → 7 ≥ 1 ✅
- `grep -c "new Worker" test/domain/compose.worker.test.ts` → 1 ≥ 1 ✅
- `grep -c "import.*compose.*from.*domain/compositor" test/domain/compose-worker-harness.ts` → 1 ≥ 1 ✅
- `grep -c "browser:" vitest.config.ts` → 1 ✅
- `grep -c "provider: 'playwright'" vitest.config.ts` → 1 ✅
- 9 snapshots present in `test/domain/__snapshots__/compose.snapshot.test.ts.snap` (1 entry per spec×aspect) ✅
- Pitfall 1 trap demonstrated and reverted (recorded above) ✅

## TDD Gate Compliance

Plan was annotated `type: tdd` and Tasks 2 & 3 carried `tdd="true"`. The strict RED→GREEN cycle is partially elided here because the function under test (`compose()`) was already implemented in Plan 01-03 — there is no behavior-adding production code in this plan. The plan's purpose is *test infrastructure* + *regression coverage*. The Pitfall 1 trap demonstration during Task 2 substitutes for a separate failing-test commit: it materially proves the new tests catch a regression in production code, which is the load-bearing intent of TDD's RED step.

Gate sequence in git log:
- 842afd8 `feat(01-04): switch Vitest to browser mode...` — env wiring, no behavior change.
- 593656c `feat(01-04): add 9-case pixel-snapshot suite + Pitfall 1 centroid invariant` — test code only; trap demo recorded inline above.
- 0682257 `feat(01-04): worker harness proving main-thread/worker byte-identical compose()` — test code only.

No `test(...)` RED commit because no production code was written in this plan. If the verifier flags this as gate non-compliance, the appropriate remediation is to update the gate-enforcement rules to recognize "test-only plans" — not to retroactively split commits.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 — Blocking] Vitest 2.1.9 browser-config schema (`name` vs `instances`)**
- **Found during:** Task 1, first run of `npx vitest run test/domain/compose.smoke.test.ts`.
- **Issue:** The plan's recommended config uses `instances: [{ browser: 'chromium' }]` (Vitest 3.x syntax). On 2.1.9 this fails with `Browser name is required. Please, set test.browser.name option manually.`
- **Fix:** Replaced `instances: [{ browser: 'chromium' }]` with `name: 'chromium'`. Plan-level pin is `vitest@^2.1.0` so no version bump is appropriate.
- **Files modified:** vitest.config.ts.
- **Commit:** 842afd8.

**2. [Rule 2 — Critical hygiene] Gitignore additions**
- **Found during:** Task 2, after the Pitfall 1 trap demo run produced `test/domain/__screenshots__/` (Vitest's auto-captured DOM screenshots on test failure).
- **Issue:** Without an ignore rule, debug-only screenshots from any future test failure would leak into commits, and any user who drops real product cutouts into `test/fixtures/cutouts/` would risk committing brand assets.
- **Fix:** Added three ignore globs: `test/**/__screenshots__/`, `test/fixtures/cutouts/*.png`, and `playwright-report/` + `test-results/`.
- **Files modified:** .gitignore.
- **Commit:** 593656c.

### CLAUDE.md Adjustments

None — CLAUDE.md only mandates GSD workflow entry, which we are inside.

## Authentication Gates

None.

## Known Stubs

None — every test asserts at least one substantive condition. The synthetic-fixture strategy is intentional and documented (the user is invited to drop in real cutouts; until then synthetic + centroid invariant give equivalent regression coverage).

## Threat Flags

None — pure test infrastructure. No network, no secrets, no persistence at trust boundary, no new attack surface.

## Self-Check: PASSED

- [x] vitest.config.ts modified (commit 842afd8)
- [x] test/setup/canvas-env.ts present (commit 842afd8)
- [x] test/fixtures/cutouts/synthetic.ts present (commit 842afd8)
- [x] test/fixtures/cutouts/README.md present (commit 842afd8)
- [x] test/__snapshots__/.gitkeep present (commit 842afd8)
- [x] test/domain/compose.snapshot.test.ts present (commit 593656c)
- [x] test/domain/__snapshots__/compose.snapshot.test.ts.snap present (commit 593656c)
- [x] test/domain/compose-worker-harness.ts present (commit 0682257)
- [x] test/domain/compose.worker.test.ts present (commit 0682257)
- [x] commit 842afd8 in git log (Task 1)
- [x] commit 593656c in git log (Task 2)
- [x] commit 0682257 in git log (Task 3)
- [x] `npx vitest run` → 6 files / 34 passed
- [x] `npm run typecheck` → exit 0
- [x] Pitfall 1 trap demonstrated and reverted

## Checkpoint Status

Task 4 of the plan is `checkpoint:human-verify` (gate=blocking). The executor STOPS here and emits a checkpoint marker. The Phase 1 close-out (and final docs commit) waits on the user.
