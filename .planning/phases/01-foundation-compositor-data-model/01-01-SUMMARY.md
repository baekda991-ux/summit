---
phase: 01-foundation-compositor-data-model
plan: 01
subsystem: scaffold
tags: [vite, react19, typescript-strict, vitest, tailwind, scaffold]
dependency_graph:
  requires: []
  provides: [project-scaffold, npm-scripts, ts-strict-config, vitest-runner, tailwind-pipeline]
  affects: [all-subsequent-plans]
tech_stack:
  added:
    - vite@^5.4
    - react@^19
    - react-dom@^19
    - typescript@^5.6
    - vitest@^2.1
    - happy-dom@^15
    - tailwindcss@^3.4
    - postcss@^8.4
    - autoprefixer@^10.4
    - eslint@^9
    - "@typescript-eslint/parser@^8"
    - "@typescript-eslint/eslint-plugin@^8"
    - eslint-plugin-react-hooks@^5
    - eslint-plugin-react-refresh@^0.4
    - "@types/node@^22"
  patterns:
    - "Strict TypeScript config (strict, noUncheckedIndexedAccess, exactOptionalPropertyTypes)"
    - "Path alias @/* → src/*"
    - "happy-dom Vitest environment for unit tests"
key_files:
  created:
    - package.json
    - package-lock.json
    - tsconfig.json
    - tsconfig.node.json
    - vite.config.ts
    - vitest.config.ts
    - index.html
    - src/main.tsx
    - src/App.tsx
    - src/index.css
    - tailwind.config.ts
    - postcss.config.js
    - .gitignore
    - .eslintrc.cjs
    - README.md
  modified: []
decisions:
  - "Use npm (host machine has no pnpm) — README documents both work; lockfile is npm"
  - "Disable tsconfig project references — Vite's tooling files (vite.config.ts, vitest.config.ts) live in a standalone tsconfig.node.json with their own typecheck step, avoiding tsc -b composite/noEmit conflicts"
  - "Vitest test script uses --passWithNoTests so Phase 1 Plan 1 (zero tests) is a green build"
metrics:
  duration_minutes: 6
  completed_date: "2026-05-10"
  tasks_completed: 1
  files_changed: 15
---

# Phase 01 Plan 01: Project Scaffolding Summary

Vite + React 19 + TypeScript (strict) + Vitest (happy-dom) + Tailwind scaffold committed; npm install / typecheck / build / test all exit 0 on a fresh checkout.

## What Shipped

- Deterministic, hand-written scaffold (no `npm create vite` interactive flow). Every config file is intentional and reviewed.
- Strict TypeScript: `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `verbatimModuleSyntax` — these flags are load-bearing for the upcoming `Placement` / `PresetDoc` types in Plan 01-02.
- Tailwind pipeline wired (base/components/utilities) — Phase 2 UI can immediately use utility classes; Phase 1 Plan 1 only paints a placeholder shell.
- Vitest configured with `happy-dom` and `test/**/*.test.ts` glob — Plan 01-04 will add pixel-snapshot tests; this config is the entry point.
- ESLint with TS + react-hooks + react-refresh, `--max-warnings 0`.
- `.gitignore` covers `node_modules`, `dist`, `.vite`, `coverage`, `*.tsbuildinfo`, and `test/__snapshots__/*.actual.png` (the Plan 04 diff outputs).

## Verification

- `npm install` → 275 packages, lockfile produced.
- `npm run typecheck` → exit 0 (runs `tsc -p tsconfig.json --noEmit && tsc -p tsconfig.node.json --noEmit`).
- `npm run build` → exit 0; produced `dist/index.html`, `dist/assets/index-*.js` (193 kB), `dist/assets/index-*.css` (4.9 kB with Tailwind preflight).
- `npm test` → exit 0 (`No test files found, exiting with code 0`).
- `src/main.tsx` exists; `src/App.tsx` exports a default React component rendering "Foundation phase — UI begins in Phase 2."

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Replaced `tsc -b` with explicit per-project typecheck**
- **Found during:** Task 1 verification
- **Issue:** Plan specified `tsc -b && vite build` for build and `tsc -b --noEmit` for typecheck. Project references with `tsc -b` require referenced projects to emit; passing `--noEmit` from the root project propagates and fails with `TS6310: Referenced project may not disable emit`.
- **Fix:** Removed `references` array from `tsconfig.json`. Build now runs `tsc -p tsconfig.json --noEmit && vite build`. Typecheck runs both projects independently: `tsc -p tsconfig.json --noEmit && tsc -p tsconfig.node.json --noEmit`. tsconfig.node.json lost the `composite: true` flag (no longer needed) and explicitly sets `noEmit: true`.
- **Rationale:** Vite reads `vite.config.ts` directly via esbuild at runtime — it does not need to be part of a tsc build graph. Treating `tsconfig.node.json` as a standalone typecheck-only config matches how every modern Vite template ships today.
- **Files modified:** tsconfig.json, tsconfig.node.json, package.json
- **Commit:** b413a89

**2. [Rule 3 - Blocking] Added `@types/node` to devDependencies**
- **Found during:** Task 1 verification (typecheck failed with "Cannot find type definition file for 'node'")
- **Issue:** tsconfig.node.json declares `"types": ["node"]` so Vite's `import path from 'node:path'` resolves cleanly, but the plan's dep list omitted `@types/node`.
- **Fix:** Added `"@types/node": "^22.0.0"` to devDependencies.
- **Files modified:** package.json
- **Commit:** b413a89

**3. [Rule 3 - Blocking] Added `--passWithNoTests` to test scripts**
- **Found during:** Task 1 verification (`npm test` exited 1)
- **Issue:** Vitest 2.x exits with code 1 when no test files match the include glob. Plan 01-01 ships zero tests on purpose (tests arrive in Plan 01-04). Acceptance criteria explicitly say `npm test` must exit 0.
- **Fix:** Added `--passWithNoTests` flag to both `test` and `test:watch` scripts. Plan 01-04 will introduce real tests and the flag becomes a no-op.
- **Files modified:** package.json
- **Commit:** b413a89

## Authentication Gates

None.

## Known Stubs

`src/App.tsx` is an intentional placeholder ("Foundation phase — UI begins in Phase 2."). This is documented in PLAN.md as the expected shape of Plan 01-01 and is replaced in Phase 2's UI plans. It does not block any FND-XX requirement.

## Threat Flags

None — this plan introduces no network endpoints, auth surface, file IO, or trust-boundary changes. It only wires the toolchain.

## Self-Check: PASSED

- [x] package.json present (commit b413a89)
- [x] tsconfig.json present with `"strict": true` and `"noUncheckedIndexedAccess": true`
- [x] vite.config.ts present
- [x] vitest.config.ts present
- [x] src/main.tsx + src/App.tsx present
- [x] dist/index.html generated by `npm run build`
- [x] commit b413a89 found in `git log`
