# Product Thumbnail Generator

A pure client-side SPA that takes one transparent-background product cutout (누끼) PNG and generates 10 spec-correct thumbnails as a single ZIP. No server, no backend — everything runs in the browser via Canvas + Web Workers + IndexedDB.

See `.planning/PROJECT.md` for the product vision and `.planning/research/SUMMARY.md` for the architectural rationale.

## Prerequisites

- Node 20+ (developed against Node 24)
- npm 10+ (or pnpm 9+ — both work; this repo's lockfile is npm by default. Substitute `pnpm` for `npm` below if preferred)

## Quickstart

```bash
npm install
npm run dev      # Vite dev server on http://localhost:5173
npm test         # Vitest (zero tests is a pass at scaffold stage)
npm run build    # tsc -b && vite build → dist/
npm run typecheck
npm run lint
```

## Project Layout

- `src/` — application source (domain, services, UI come online in later phases)
- `test/` — Vitest tests, including pixel snapshots (Phase 1 Plan 4)
- `.planning/` — phase / plan / research docs (managed by GSD workflow)

## Status

Phase 1 (Foundation) — scaffolding only. UI begins in Phase 2.
