# Phase 1: Foundation — Compositor & Data Model - Context

**Gathered:** 2026-05-10
**Status:** Ready for planning

<domain>
## Phase Boundary

This phase delivers the **deterministic data model and pure compositor function** that every subsequent phase depends on. No UI, no persistence, no batch — just the typed contracts and a pure `compose()` function that produces correct PNG output, validated by pixel-snapshot tests against real product cutouts.

In scope: `SIZE_SPECS` constant (10 spec rows), `Placement` and `PresetDoc` types with `schemaVersion: 1`, the pure `compose()` function (works on main thread AND in worker harness), Vitest pixel-snapshot tests, gray-bg color generation utility.

Out of scope: UI, IndexedDB, drag editor, ZIP packaging, batch, emblem layer.
</domain>

<decisions>
## Implementation Decisions

### 10 Spec Definitions (locked)

The 10 spec slots are defined as follows. Each row is one entry in the `SIZE_SPECS` typed const.

| # | spec.id | width | height | bgKind | logoVariant | gray hex |
|---|---------|-------|--------|--------|-------------|----------|
| 1 | `1000x1000-no-logo`   | 1000 | 1000 | image | 로고없음 | — |
| 2 | `1000x1000-with-logo` | 1000 | 1000 | image | 로고있음 | — |
| 3 | `1000x1000-gray`      | 1000 | 1000 | color | 그레이   | `#f7f7f7` |
| 4 | `700x700-with-logo`   | 700  | 700  | image | 로고있음 | — |
| 5 | `700x700-no-logo`     | 700  | 700  | image | 로고없음 | — |
| 6 | `550x550-with-logo`   | 550  | 550  | image | 로고있음 | — |
| 7 | `550x550-no-logo`     | 550  | 550  | image | 로고없음 | — |
| 8 | `686x412-with-logo`   | 686  | 412  | image | 로고있음 | — |
| 9 | `640x320-with-logo`   | 640  | 320  | image | 로고있음 | — |
| 10 | `640x320-no-logo`    | 640  | 320  | image | 로고없음 | — |

- **D-01:** The 10 specs are defined in a single typed const `SIZE_SPECS` in `domain/specs.ts`. This is the source of truth for IDs, dimensions, labels, output filenames, and ZIP folder paths.
- **D-02:** The gray-BG slot (`1000x1000-gray`) does NOT require a background image upload. The compositor synthesizes a `#f7f7f7` solid fill at runtime for that spec. `bgKind: "color"` triggers this path; `bgKind: "image"` requires a user-uploaded background.
- **D-03:** Each spec carries a Korean human-readable `logoVariant` label (`로고있음` / `로고없음` / `그레이`) used in output filenames. This label is part of the typed spec, not derived ad-hoc.

### Output Filename Pattern (locked)

- **D-04:** ZIP filenames follow `{width}x{height}-{productName}-{logoVariant}.png`.
  - Example: `1000x1000-shoes-A-로고없음.png`, `1000x1000-shoes-A-로고있음.png`, `1000x1000-shoes-A-그레이.png`, `686x412-shoes-A-로고있음.png`.
  - `productName` is derived from the uploaded cutout filename (basename without extension). A sanitization step strips path separators and reserved characters but preserves Hangul.
  - The Korean `logoVariant` label is preserved as UTF-8 — JSZip must be configured with the explicit UTF-8 flag (PITFALLS Pitfall 5). This is a Phase 4/5 concern but the contract is fixed here.
- **D-05:** ZIP folder structure is flat per product: `{productName}/{filename}.png`. No additional nesting in v1.

### Coordinate System (locked from research, reaffirmed)

- **D-06:** `Placement` type is `{ cx: number, cy: number, scale: number }` — all normalized 0..1.
  - `cx`, `cy` are the center of the product in canvas-space (origin top-left, 0..1).
  - `scale` is the product's longest-edge width as a fraction of the canvas longest edge. The other dimension is derived from the product image's intrinsic aspect ratio (NOT user-controllable in v1 — keeps preset model simple).
- **D-07:** `PresetDoc` carries `schemaVersion: 1` and uses a single key `'default'` (one global preset applies to all products in v1). Per-product override is v2 (EDP-02).
- **D-08:** First-time auto-placement (when no preset exists yet for a spec): `cx=0.5, cy=0.5, scale=0.8` — center, 80% of canvas longest edge.

### Compositor Contract (locked)

- **D-09:** `compose(spec, bgInput, productBitmap, emblemBitmap?, placement, emblemPlacement?) → Blob` is pure (no DOM dependencies, no React, no global state).
  - When `spec.bgKind === "color"`, the function fills `spec.grayHex` instead of consuming `bgInput`.
  - Output is PNG. JPG/WebP are out of scope for v1 (see REQUIREMENTS Out of Scope).
- **D-10:** The function must be invokable from both the main thread (live preview) and an OffscreenCanvas Web Worker harness without behavioral divergence (the "Compose-Once, Render-Twice" pattern).
- **D-11:** When creating ImageBitmaps from input blobs, use `createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })` — prevents browser-driven color drift and alpha fringing (PITFALLS Pitfall 6).
- **D-12:** Emblem layer is wired into the compositor signature (optional params) from Phase 1 — not retrofitted in Phase 6. Phase 6 only adds UI/preset wiring; the rendering path is already there.

### Test Strategy (locked)

- **D-13:** Vitest pixel-snapshot tests cover at least:
  - Square product cutout (e.g., 1000×1000 source) on three representative specs (one square output, one landscape, one gray).
  - Portrait product cutout (e.g., 800×1200) on the same three specs.
  - Landscape product cutout (e.g., 1200×800) on the same three specs.
  - Verifies that aspect-ratio invariants hold (PITFALLS Pitfall 1: pixel-coordinate presets — the test will fail loudly if anyone "fixes" placements with absolute pixels).
- **D-14:** Test fixtures (real product cutouts) will be provided by the user. They go in `test/fixtures/cutouts/` — at least one square, one portrait, one landscape PNG with transparent background. User confirmed they will supply these.
- **D-15:** Snapshot tolerance: byte-identical PNG output across runs on the same machine. Cross-machine variance is acceptable (we're not running this in CI on multiple OSes for v1).

### Claude's Discretion

- Project scaffolding details (Vite version pin, exact tsconfig flags, ESLint config) — standard strict TS setup.
- File/folder layout under `src/domain/`, `src/services/`, etc. — follow the structure suggested in ARCHITECTURE.md unless a better split emerges during planning.
- How the worker harness for tests is set up (Vitest browser mode vs Node + happy-dom + canvas polyfill, etc.). Planner decides based on Vitest+OffscreenCanvas current state of the art at planning time.
- The internal helper signatures inside `compose()` (decode, place, draw, encode steps).

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Project-level
- `.planning/PROJECT.md` — core value, requirements, constraints
- `.planning/REQUIREMENTS.md` — full v1 REQ-IDs (FND-01..06 are this phase)
- `.planning/ROADMAP.md` §Phase 1 — phase goal + success criteria

### Research (load-bearing for this phase)
- `.planning/research/SUMMARY.md` — architectural resolution: pure client-side SPA. THIS IS THE CANONICAL ARCHITECTURE DECISION.
- `.planning/research/ARCHITECTURE.md` — component layout, build order, "Compose-Once, Render-Twice" pattern
- `.planning/research/PITFALLS.md` — Pitfalls 1, 2, 6, 8, 12 are directly relevant to Phase 1
- `.planning/research/STACK.md` — read for the parts SUMMARY.md kept (TypeScript strict, Vitest, Zod). The server-side Sharp recommendation is REJECTED — see SUMMARY.md TL;DR.

### External
- No external ADRs/specs — this is a greenfield project.

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- None — this is the foundation phase of a greenfield project. No existing source code to reuse.

### Established Patterns
- None yet. Phase 1 establishes them.

### Integration Points
- This phase produces the contracts (`SIZE_SPECS`, `Placement`, `PresetDoc`, `compose()`) that every later phase imports from `src/domain/`. The `domain/` directory is the project's load-bearing wall — keep it framework-free.

</code_context>

<specifics>
## Specific Ideas

- **Gray BG hex is locked to `#f7f7f7`.** User-supplied. Use this exact value; do not approximate.
- **Korean labels in filenames** (`로고있음` / `로고없음` / `그레이`). User explicitly requested this format. Filename pattern: `{width}x{height}-{productName}-{logoVariant}.png`.
- **First-time auto-placement at 80% width, centered.** User-confirmed default before preset is saved.
- **Real product cutouts will be provided by the user** for snapshot tests. Coordinate during plan execution to drop them into `test/fixtures/cutouts/`.

</specifics>

<deferred>
## Deferred Ideas

- **Per-product preset overrides** — already on v2 backlog (EDP-02). User confirmed global preset is fine for v1.
- **Output format variants per spec (PNG vs JPG)** — v2 (EDP-04). PNG-only for v1.
- **Lanczos high-quality downscale via `pica`** — v2 polish (IPP-01). v1 uses native browser canvas downscale; revisit only if quality complaints surface.
- **EXIF orientation auto-correction** — v2 (IPP-02). v1 documents "export source PNGs without EXIF rotation."

</deferred>

---

*Phase: 1-Foundation — Compositor & Data Model*
*Context gathered: 2026-05-10*
