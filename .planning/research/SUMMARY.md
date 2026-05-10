# Project Research Summary

**Project:** Product Thumbnail Generator (제품 썸네일 일괄 생성기)
**Domain:** Browser-based deterministic image compositor with preset persistence and batch ZIP output
**Researched:** 2026-05-10
**Confidence:** HIGH

---

## TL;DR — The Architectural Resolution (Most Prominent Finding)

The four research files disagreed on the single most important question: **where does compositing run?**

- STACK.md → hybrid (Konva preview in browser + Sharp on Next.js server for finals)
- ARCHITECTURE.md → pure client-side (OffscreenCanvas + Web Worker + IndexedDB + JSZip; no backend in v1)
- PITFALLS.md → assumed client-side Canvas

### Resolution: **ARCHITECTURE.md wins. Build pure client-side for v1.**

**Why:**

1. **Scale doesn't justify a server.** Batches are 10–50 products, not 200+. 50 × 10 × ~500KB ≈ 250MB encoded — within browser memory if `ImageBitmap.close()` discipline is followed.
2. **"Set once, apply forever" persistence is satisfied by IndexedDB**, with a JSON Export/Import for backup against cache wipes.
3. **Deploy/operate cost** of a Next.js + Sharp + better-sqlite3 + Docker stack for a single-user internal tool is wildly disproportionate. Vite + React + Worker SPA ships to any static host.
4. **Dev velocity for a solo team:** No CORS, no upload latency, no Sharp install on Docker, no SQLite migrations.
5. **WYSIWYG determinism** is preserved by ARCHITECTURE.md's "Compose-Once, Render-Twice" pattern — the same `compose()` function runs in preview and final.

**STACK.md's valid concerns, addressed without a server:**

| STACK.md concern | Mitigation in client-only design |
|---|---|
| Tab OOM on big batches | Hard cap 100/batch; sequential per-product; `ImageBitmap.close()`; `client-zip` streaming if 200+ ever materializes |
| ICC color profile drift | Single user, single browser. PNG output only. `createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })` |
| Anti-aliasing on >2x downscale | Multi-pass downscale or `pica` (~50KB) — same fix needed regardless |
| Browser tab freeze | OffscreenCanvas in Web Worker — main thread stays responsive |
| Preset persistence | IndexedDB + JSON Export/Import for backup; document "back up presets.json" |

**STACK.md keeps:** TypeScript strict, Zustand, Tailwind + shadcn/ui, Zod, Vitest pixel-snapshot.
**STACK.md drops:** Next.js → Vite SPA. Sharp → OffscreenCanvas. better-sqlite3 → IndexedDB via `idb`. fflate server-side → JSZip client-side. Docker/Fly.io → static host.

**Revisit when:** Batch routinely exceeds 100, OR a second user needs shared templates, OR multi-machine byte-identical output becomes required. None in v1.

### "686 missing dimension" — not an open question

PROJECT.md says **686x412**. Architecture researcher missed this — the spec list is consistent. Use percentage-based `Placement` so the data model survives any spec adjustment.

---

## Executive Summary

This is a **deterministic image compositor for a fixed set of 10 size specs**, driven by per-spec saved presets (position + scale of a transparent product PNG, plus optional emblem) outputting a folder-structured ZIP. Not a generic image editor, not a background remover, not multi-user SaaS. The user's existing workflow is Photoshop-by-hand; the value proposition is *"set once, apply forever"* across a fixed 10-spec output set.

The recommended build is a **pure client-side SPA** (Vite + React + TypeScript). Compositing runs in a Web Worker via OffscreenCanvas; presets and templates persist in IndexedDB; output ZIPs are built with JSZip. The same pure-TS `compose()` function powers preset preview AND final batch render, guaranteeing WYSIWYG with zero server infrastructure. Persistence is backed up via JSON Export/Import.

The dominant risks are **data-model risks** that must be locked before any UI: (1) presets stored as normalized 0..1 percentages with center-anchor (never absolute pixels); (2) hard schema version on the preset doc from day one; (3) compositor as a pure framework-free TS function.

---

## Key Findings

### Recommended Stack

A lean client-side SPA. No backend, no database, no Docker.

- **Vite + React 19 + TypeScript (strict)** — SPA shell.
- **OffscreenCanvas + Web Worker (native)** — compositor runtime.
- **`idb` (Jake Archibald)** — IndexedDB wrapper.
- **JSZip** — output ZIP with explicit UTF-8 flag. `client-zip` fallback if batches exceed ~200.
- **Zustand** — three small stores (templates, presets, batch).
- **Zod** — preset JSON validation at Export/Import boundary.
- **Tailwind + shadcn/ui** — editor UI primitives.
- **`pica` (defer)** — Lanczos downscaling when downscale quality first complains.
- **Vitest** — pixel-snapshot tests of `compose()`.

### Expected Features

**Must have (v1 table stakes):**
- Multi-file drag-drop transparent-PNG upload
- 10 background template slots (uploadable/replaceable, IndexedDB-persisted)
- Per-spec preset editor (drag + corner-resize-with-locked-aspect + numeric inputs)
- Live per-spec preview using same `compose()` as final
- Save preset (single `PresetDoc` keyed `'default'`, normalized 0..1, center-anchor)
- Apply preset automatically to all uploaded products
- Optional emblem upload + per-spec emblem preset + on/off toggle
- Worker-pooled batch render N×10 with progress UI
- Result preview grid (click-to-zoom)
- ZIP with `{productNameSafe}/{spec.id}.png` + `manifest.json`
- 50-step undo, snap-to-center, all-10-specs grid view (the differentiator), JSON Export/Import

**Should have (v1.x):** Named preset sets · Re-generate with new emblem · Paste-from-clipboard · Folder drop · Per-product override · Output format per spec · Safe-area overlay.

**Defer:** Multi-user · Cloud sync · Approval workflow.

**Anti-features (out of scope):** Background removal · Free rotation · Text/typography overlay · Layer system · Per-product custom backgrounds.

### Architecture

Three layers: **UI (React) → Domain (pure TS) → Persistence (IndexedDB) + Output (JSZip)**.

- `domain/specs.ts` — single typed const driving slots, presets, filenames, ZIP paths.
- `domain/compositor/compose.ts` — pure `(spec, bg, product, emblem?, placement) → Blob`.
- `workers/compositor.worker.ts` — OffscreenCanvas worker pool (`hardwareConcurrency - 1`).
- `services/{templates,presets,batch}.service.ts` — sole IndexedDB writers.
- `ui/PresetCanvas` — drag/scale UI per spec calling `compose()` for live preview.
- `ui/BatchRunner` — multi-upload + dispatch + JSZip stream.

**Patterns:** Config-driven specs · Compose-once-render-twice · Single PresetDoc blob · Worker-pool fan-out · Normalized 0..1 placements with center-anchor.

### Top 7 Pitfalls

1. **Pixel-coordinate presets** — Use normalized 0..1 with center-anchor. Lock day 1. Test with two PNGs of different aspect ratios.
2. **Anchor-point ambiguity** — Pick center; document; convert to top-left only at final `drawImage`.
3. **Lost presets on reload** — IndexedDB (debounced 500ms) + JSON Export/Import + `schemaVersion: 1`.
4. **Memory blow-up** — Cache 10 background `ImageBitmap`s globally; `imageBitmap.close()` after each composite; sequential per-product; cap 100/batch.
5. **Filename collisions / Unicode** — JSZip with UTF-8 flag; `{product}/{spec}.png`; preserve Hangul.
6. **Color shift / alpha fringing** — PNG only; `createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })`; document sRGB requirement.
7. **Drag re-composite lag** — Pre-decode bg cache; ~800px drag preview; layered canvas; RAF throttling.

Full list: `.planning/research/PITFALLS.md`.

---

## Implications for Roadmap

### Phase 1: Foundation — Specs, Types, Compositor
Lock data model before any UI. Vitest pixel-snapshot tests across multiple aspect ratios.
Delivers: `domain/specs.ts`, `domain/types.ts` (`Placement {cx, cy, scale}`, `PresetDoc {schemaVersion: 1, ...}`), `domain/compositor/compose.ts`.

### Phase 2: Persistence — Templates and Presets
Persistence before UI is faster to debug.
Delivers: `services/db.ts` (idb), templates/presets services, TemplateManager UI with dimension validation, JSON Export/Import.

### Phase 3: Preset Editor — One Spec, Then All Ten
Delivers: hand-rolled `<canvas>` editor with drag/scale/numeric/keyboard/undo/snap/threshold/clamp; layered rendering; RAF throttling; ImageBitmap cache; 50-step undo; soft-clamp warning; all-10-specs preview grid.

### Phase 4: Single-Product Happy Path — Compose × 10, ZIP, Download
End-to-end main-thread first. Sync render of 10 specs, result preview grid, JSZip with `manifest.json`.

### Phase 5: Web Worker Pool + Multi-Product Batch
Adds parallelism for 50-product case. OffscreenCanvas worker, pool dispatcher, per-product + per-spec progress with ETA, partial-success ZIP with `_failures.txt`.

### Phase 6: Emblem Layer + Pipeline Polish
Optional second layer with same Placement mechanism. `pica`, EXIF orientation, checkerboard upload preview.

---

## Confidence Assessment

| Area | Confidence |
|------|------------|
| Stack | HIGH |
| Features | HIGH |
| Architecture | HIGH |
| Pitfalls | HIGH |

**Overall:** HIGH

### Gaps

- **Aspect-ratio interaction with `widthPct`** — verify in Phase 1 with square + portrait + landscape product PNGs.
- **Hard batch cap = 100** — verify on user's actual machine in Phase 5.
- **Persistence backup discoverability** — onboarding text + periodic nudge.

---

*Research completed: 2026-05-10*
*Ready for roadmap: yes*
