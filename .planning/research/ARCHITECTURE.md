# Architecture Research

**Domain:** Browser-based batch image compositor (product thumbnail generator)
**Researched:** 2026-05-10
**Confidence:** HIGH (well-trodden territory: Canvas compositing + JSZip is a standard pattern; the 10-fixed-spec preset model maps cleanly to a config-driven SPA)

## Recommended Architecture: Client-Heavy SPA, No Backend (v1)

The single most important architectural decision for this project is **where compositing runs**. Given the constraints — single user, ≤10 outputs per product, transparent PNG inputs typically ≤4MB, output sizes capped at 1000×1000 — there is no compute or storage justification for a server. **Recommend a purely client-side SPA** with templates and presets stored in IndexedDB and a static asset host (or just `localhost` / `file://` during v0).

This avoids: upload bandwidth, server image library install (Sharp/libvips/Pillow), job queueing, auth, deploy. The browser's `OffscreenCanvas` + `createImageBitmap` + `JSZip` covers every requirement at native-ish speed.

A server can be retrofitted later if (a) batch sizes exceed browser memory, (b) multiple users need shared template/preset storage, or (c) WebP/AVIF re-encoding becomes a bottleneck. None of those are in scope for v1.

### System Overview

```
┌──────────────────────────────────────────────────────────────────┐
│                          Browser (SPA)                            │
├──────────────────────────────────────────────────────────────────┤
│  UI Layer (React)                                                 │
│  ┌──────────────┐ ┌────────────────┐ ┌────────────────────────┐  │
│  │ TemplateMgr  │ │ PresetEditor   │ │ BatchRunner            │  │
│  │ (one-time    │ │ (drag/scale    │ │ (multi-product upload, │  │
│  │  setup)      │ │  per spec)     │ │  progress, ZIP DL)     │  │
│  └──────┬───────┘ └────────┬───────┘ └────────────┬───────────┘  │
│         │                  │                      │              │
├─────────┼──────────────────┼──────────────────────┼──────────────┤
│  Domain Layer (pure TS, no React)                                 │
│  ┌──────────────────────────────────────────────────────────┐    │
│  │ CompositorService     PresetService    TemplateService    │    │
│  │  - composeOne(spec,    - get/set per   - CRUD background  │    │
│  │    bg, product,         spec            templates          │    │
│  │    emblem?, preset)   - serialize JSON                     │    │
│  └──────────────┬───────────────────────────────────────────┘    │
│                 │ uses                                            │
│  ┌──────────────▼───────────────────────────────────────────┐    │
│  │ Canvas Compositor (OffscreenCanvas in Web Worker)         │    │
│  │  - drawImage(bg) → drawImage(product, x,y,w,h)            │    │
│  │    → drawImage(emblem, ...) → toBlob('image/png')         │    │
│  └──────────────────────────────────────────────────────────┘    │
├──────────────────────────────────────────────────────────────────┤
│  Persistence Layer                                                │
│  ┌──────────────┐ ┌────────────────┐ ┌────────────────────────┐  │
│  │ IndexedDB    │ │ IndexedDB      │ │ In-memory (session)    │  │
│  │ templates    │ │ presets/specs  │ │ uploaded products,     │  │
│  │ (Blob)       │ │ (JSON)         │ │ generated outputs      │  │
│  └──────────────┘ └────────────────┘ └────────────────────────┘  │
├──────────────────────────────────────────────────────────────────┤
│  Output                                                           │
│  ┌──────────────────────────────────────────────────────────┐    │
│  │ JSZip (streamed) → Blob → saveAs() download               │    │
│  └──────────────────────────────────────────────────────────┘    │
└──────────────────────────────────────────────────────────────────┘
```

### Component Responsibilities

| Component | Responsibility | Implementation |
|-----------|----------------|----------------|
| TemplateManager | One-time upload of 10 background PNGs; tag each with its SizeSpec | React form + IndexedDB Blob store |
| PresetEditor | Per-spec drag/scale UI for product placement (and optional emblem placement); preview live | React + Canvas overlay; outputs `Preset` JSON |
| BatchRunner | Multi-product upload, kicks off compositing, shows per-product progress, triggers ZIP DL | React + Worker bridge |
| CompositorService | Orchestrates one product → 10 PNGs given specs, templates, presets | Pure TS module |
| Canvas Compositor | Pixel work: draw bg → product → emblem; encode PNG | OffscreenCanvas in Web Worker |
| PresetService | Load/save presets keyed by SizeSpecId | IndexedDB (idb library) |
| TemplateService | Load/save background templates as Blobs | IndexedDB |
| ZipBuilder | Stream composited Blobs into ZIP with `{product}/{spec}.png` paths | JSZip |

## Project Structure

```
src/
├── app/                        # React shell, routing
│   ├── App.tsx
│   └── routes/
│       ├── TemplatesRoute.tsx  # one-time template setup
│       ├── PresetsRoute.tsx    # preset editor for each spec
│       └── BatchRoute.tsx      # main daily-use route
├── domain/                     # pure TS, framework-free
│   ├── specs.ts                # SIZE_SPECS constant (10 entries)
│   ├── types.ts                # Product, Preset, BackgroundTemplate, etc.
│   └── compositor/
│       ├── compose.ts          # composeOne(spec, inputs, preset)
│       ├── geometry.ts         # scale/position math
│       └── encode.ts           # canvas → PNG Blob
├── workers/
│   └── compositor.worker.ts    # OffscreenCanvas-based worker
├── services/
│   ├── db.ts                   # IndexedDB setup (idb)
│   ├── templates.service.ts
│   ├── presets.service.ts
│   └── batch.service.ts        # Promise.all over products, fan-out to worker pool
├── ui/
│   ├── PresetCanvas.tsx        # drag/scale preview canvas
│   ├── ProductDropzone.tsx
│   └── ProgressList.tsx
└── lib/
    └── zip.ts                  # JSZip wrapper, streamed file add
```

### Structure Rationale

- **`domain/specs.ts`:** The 10 sizes are config, not code. A single typed constant array drives template slots, preset rows, and output filenames — change once, propagate everywhere.
- **`domain/compositor/` is pure TS:** No React, no DOM. Same module runs in main thread (preview) and Web Worker (batch). This is the single most leveraged piece of the codebase.
- **`workers/`:** Offload compositing so the UI stays responsive during a 50-product × 10-spec batch.
- **`services/` mediate IndexedDB:** UI never talks to IndexedDB directly; testable in isolation.

## Architectural Patterns

### Pattern 1: Config-Driven Specs (Single Source of Truth)

**What:** All 10 size specs live in one constant array. Every template slot, preset row, output filename, and ZIP path derives from it.

**When to use:** Whenever a fixed enumerated set drives multiple UI/data structures. This project is the textbook case.

**Trade-offs:** Adding/removing a spec requires a code change (acceptable per PROJECT.md: "10종이 고정되어 있고 자주 바뀌지 않음"). Worth it for type safety and DRY.

**Example:**
```typescript
// domain/specs.ts
export const SIZE_SPECS = [
  { id: '1000a', label: '1000×1000 A',  width: 1000, height: 1000 },
  { id: '1000b', label: '1000×1000 B',  width: 1000, height: 1000 },
  { id: '1000c', label: '1000×1000 C',  width: 1000, height: 1000 },
  { id: '700a',  label: '700×700 A',    width: 700,  height: 700  },
  { id: '700b',  label: '700×700 B',    width: 700,  height: 700  },
  { id: '550a',  label: '550×550 A',    width: 550,  height: 550  },
  { id: '550b',  label: '550×550 B',    width: 550,  height: 550  },
  { id: '686',   label: '686 (vertical)', width: 686, height: 686 }, // confirm dims
  { id: '640a',  label: '640×640 A',    width: 640,  height: 640  },
  { id: '640b',  label: '640×640 B',    width: 640,  height: 640  },
] as const satisfies readonly SizeSpec[];

export type SizeSpecId = typeof SIZE_SPECS[number]['id'];
```

### Pattern 2: Compose-Once, Render-Twice (Preview = Production)

**What:** The same `composeOne(spec, inputs, preset)` function runs in the preset editor (live preview at scale) and in the batch worker (full-resolution PNG). No "preview compositor" vs "production compositor" divergence.

**When to use:** Anytime a WYSIWYG editor must guarantee the saved output matches what the user saw.

**Trade-offs:** Pure-TS compositor cannot use any DOM-only APIs. Use `OffscreenCanvas` in both contexts; fall back to in-memory `<canvas>` only if `OffscreenCanvas` is unavailable.

### Pattern 3: Per-Spec Preset as JSON Blob (Not One Row Per Spec)

**What:** Persist all 10 specs' presets as a single `presets` document keyed by a single id (e.g., `"default"`). Schema:
```typescript
type PresetDoc = {
  id: 'default';
  product: Record<SizeSpecId, Placement>;   // 10 entries
  emblem?:  Record<SizeSpecId, Placement>;  // optional, 10 entries
  updatedAt: number;
};
type Placement = { xPct: number; yPct: number; widthPct: number; rotation?: number };
```

**When to use:** When the set of specs is small, fixed, and always edited/read together. A single `get('default')` is faster and simpler than 10 row reads.

**Trade-offs:** No partial-update concurrency (irrelevant — single user). Position/scale stored as **percentages of the canvas**, not pixels — survives spec dimension changes if 686 turns out to be 686×something else.

**Example:**
```typescript
// services/presets.service.ts
export async function loadPresets(): Promise<PresetDoc> {
  return (await db.get('presets', 'default')) ?? emptyPreset();
}
export async function savePresets(doc: PresetDoc) {
  await db.put('presets', { ...doc, updatedAt: Date.now() });
}
```

### Pattern 4: Worker Pool for Batch Fan-Out

**What:** Spawn `navigator.hardwareConcurrency - 1` compositor workers; dispatch `(product, spec)` jobs round-robin; collect Blobs in main thread; stream into JSZip.

**When to use:** Batches >10 outputs. Single product with 10 sizes is fast enough on main thread, but 50 products × 10 = 500 PNGs benefits enormously from parallelism.

**Trade-offs:** Transferring `ImageBitmap` to workers (zero-copy via `transfer`) is cheap; transferring decoded raw bitmaps is not. Decode inside the worker using `createImageBitmap(blob)`.

## Data Model

```typescript
type SizeSpec = {
  id: SizeSpecId;        // '1000a' | '700a' | ...
  label: string;
  width: number;
  height: number;
};

type BackgroundTemplate = {
  specId: SizeSpecId;    // 1:1 with a SizeSpec
  blob: Blob;            // PNG/JPG of the background
  filename: string;
  addedAt: number;
};

type Placement = {
  xPct: number;          // 0..1, center x as fraction of canvas width
  yPct: number;          // 0..1
  widthPct: number;      // 0..1, target width as fraction of canvas width
  rotation?: number;     // degrees, default 0
};

type PresetDoc = {
  id: 'default';
  product: Record<SizeSpecId, Placement>;
  emblem?:  Record<SizeSpecId, Placement>;
  updatedAt: number;
};

type Product = {
  id: string;            // session-only uuid
  name: string;          // derived from filename, used as ZIP folder
  cutoutBlob: Blob;      // transparent PNG
};

type EmblemSelection = {
  blob: Blob;
  applyTo: 'all' | SizeSpecId[];  // optional per-product override
} | null;

type GenerationJob = {
  productId: string;
  specId: SizeSpecId;
  status: 'pending' | 'running' | 'done' | 'error';
  outputBlob?: Blob;
  error?: string;
};
```

**No GenerationJob persistence in v1** — jobs are in-memory, the ZIP is the artifact. History/re-download is explicitly out of scope per the single-user, "ship to validate" stance in PROJECT.md.

## Data Flow

### Setup-Time Flow (one-time)

```
User uploads 10 backgrounds
   → TemplateManager assigns each to a SizeSpecId
   → TemplateService.put(blob) → IndexedDB
```

### Preset-Time Flow (one-time, occasional re-tuning)

```
User opens PresetsRoute
   → load 10 templates + (optional) sample product cutout
   → for each spec: PresetCanvas renders bg + draggable product overlay
   → user drags/scales → Placement updated in React state
   → "Save" → PresetService.save(presetDoc) → IndexedDB
```

Compositing **runs live in the preset editor** (main thread, scaled-down preview canvas) so the user sees the exact final framing.

### Batch-Time Flow (daily use)

```
User drops N product PNGs
   → BatchRunner builds N×10 GenerationJobs in memory
   → dispatch jobs to worker pool
       worker: createImageBitmap(bg) + createImageBitmap(product) + createImageBitmap(emblem?)
              → OffscreenCanvas.draw → toBlob('image/png')
              → postMessage(blob, [transfer])
   → main thread streams each blob into JSZip with path `{product.name}/{spec.id}.png`
   → on all-done: zip.generateAsync({ type: 'blob' }) → saveAs('thumbnails.zip')
```

**Compositing happens twice in different forms:** once at preset time (preview, low-res, sync) and once at generation time (full-res, parallel, async). Same code path; the `composeOne` function is the contract.

### State Management

Use **Zustand** (or React context with reducers) — Redux is overkill. Three stores:
- `templatesStore` — hydrated from IndexedDB on app boot
- `presetsStore` — hydrated from IndexedDB on app boot
- `batchStore` — session-only, holds Products + GenerationJob progress

No server state, so TanStack Query is unnecessary. IDB reads are fast enough to be one-shot.

## Build Order (Suggested)

This order minimizes the blast radius of being wrong about the compositor before you've validated it works at all.

1. **`domain/specs.ts` + `domain/types.ts`** — declare the 10 specs and core types. Nothing depends on anything yet, but everything will. (~30 min)
2. **`domain/compositor/compose.ts`** — pure TS function: given a bg Blob, product Blob, optional emblem Blob, and a `Placement`, return a PNG Blob. Test with hand-crafted inputs in a Vitest + happy-dom or a tiny dev page. **This is the load-bearing wall — get it right before anything else.**
3. **IndexedDB services + TemplateManager UI** — upload and persist 10 backgrounds. No compositing yet, just round-trip Blobs. Validates persistence layer.
4. **PresetEditor (single spec first)** — drag/scale UI for ONE spec, calling `compose` for live preview. Save as `PresetDoc.product[specId]`. Once one spec works, the other 9 are a `.map`.
5. **PresetEditor (all 10 specs)** — replicate across the spec list; "save all" persists the whole `PresetDoc`.
6. **BatchRunner (single product, main thread)** — upload one product, run all 10 composites synchronously, show 10 previews, build a ZIP. Validates the full happy path end-to-end without worker complexity.
7. **Web Worker + worker pool** — move compositing into `OffscreenCanvas` in a worker; add fan-out for multiple products. Pure performance work; doesn't change semantics.
8. **Emblem support** — add the second `Placement` layer in compose, second tab in PresetEditor, optional upload in BatchRunner.
9. **Polish: progress UI, error surfacing, ZIP filename, preset import/export JSON** (low-risk, can shed if time-pressured).

**Why this order:**
- Step 2 first because if Canvas compositing can't produce acceptable output, every later decision changes — discover this on day 1, not day 10.
- Step 3 before Step 4 because the PresetEditor needs templates to render against; standing up persistence with no UI is faster to debug than persistence + complex UI together.
- Step 6 (single product, main thread, sync) before Step 7 (workers) because workers add async/messaging complexity that obscures bugs in the underlying compose logic.

## Key Architectural Decisions

| # | Decision | Recommended | Trade-off |
|---|----------|-------------|-----------|
| A1 | Compositor location | **Client-side (OffscreenCanvas + Web Worker)** | + Zero infra, zero upload, instant feedback. − Limited to browser memory (~2GB tab), no shared templates across machines. Acceptable for single-user v1. |
| A2 | Persistence | **IndexedDB (via `idb` library)** | + Stores Blobs natively, survives reload, no server. − Tied to one browser profile; clearing site data wipes templates. Mitigation: preset import/export JSON in Step 9. |
| A3 | Preset shape | **Single `PresetDoc` blob keyed `'default'`** | + One read, atomic save, simple types. − No per-spec history. Fine — 10 specs, single user, percentages survive dimension tweaks. |
| A4 | Preview vs production compositor | **Same function, both contexts** | + Guarantees WYSIWYG. − Compositor must be DOM-free (OffscreenCanvas only). Negligible cost. |
| A5 | Placement units | **Percentages of canvas (0..1)** | + Resilient to spec dimension changes; same preset visualizes correctly on a scaled preview canvas. − Slight pixel-rounding work on render. Worth it. |
| A6 | Job tracking | **In-memory only, sync-feeling async** | + No persistence complexity. − Page refresh during batch loses progress. Acceptable; user re-runs (idempotent). |
| A7 | Image format | **PNG output (Canvas `toBlob('image/png')`)** | + Preserves alpha, matches input. − Larger files than JPEG. PROJECT.md flags JPG as future option. |
| A8 | UI framework | **React + Vite + TypeScript** | Standard, ergonomic for the drag editor. Svelte/Solid would also work; React wins on Canvas-related libraries (react-konva if needed). |
| A9 | Drag/scale UI | **Hand-rolled on `<canvas>` first; reach for `react-konva` if hand-rolling gets ugly** | + Full control, no dep weight for v1. − More code. The interaction is simple enough (one or two draggable rectangles per spec). |
| A10 | ZIP construction | **JSZip with streamed `file()` calls; `generateAsync({ type: 'blob' })`** | + De-facto standard, works in browser. − Holds all blobs in memory until generate. For 500-PNG batches at ~500KB each (~250MB), still fits comfortably. If batches grow, switch to `client-zip` (streaming). |

## Scaling Considerations

| Scale | Architecture Adjustments |
|-------|--------------------------|
| 1 product / day | Current design overkill-ready; main thread is enough. |
| 10–50 products / batch | Worker pool earns its keep; UI stays responsive. |
| 200+ products / batch | Switch JSZip → `client-zip` (streaming); consider chunking ZIP into N files. |
| Multi-user / shared templates | Add a thin backend (S3 + tiny API for templates and PresetDoc). Compositor stays client-side. |
| Templates >100MB total | Move templates to a CDN; keep IndexedDB for cached copies + checksums. |

### Likely First Bottleneck

**Memory at ZIP-generation time** — holding 500 decoded `ImageBitmap`s plus their PNG `Blob`s plus the JSZip internal buffer. Mitigation: release `ImageBitmap.close()` after each composite; switch to `client-zip` if batches grow.

## Anti-Patterns (specific to this project)

### Anti-Pattern 1: Storing Placement in Pixels

**What people do:** `{ x: 312, y: 480, width: 600 }` baked to the spec's pixel dimensions.
**Why it's wrong:** Any later change to spec dimensions invalidates every preset. Also makes preview-canvas math awkward.
**Do this instead:** Percentages of canvas (0..1). Multiply by `spec.width`/`spec.height` at render time.

### Anti-Pattern 2: One Compositor for Preview, Another for Output

**What people do:** Use CSS transforms / DOM `<img>` for the editor preview, then a Canvas pipeline for the ZIP output. Sub-pixel rounding and resampling differ → "the output doesn't match what I saw."
**Do this instead:** Render the preview by drawing into a small Canvas using the same `compose` function. The user sees exactly the production output, scaled down.

### Anti-Pattern 3: Standing Up a Backend "Just in Case"

**What people do:** Spin up Node + Sharp + a queue + S3 for a single-user tool that handles ≤500 PNGs/day.
**Why it's wrong:** Doubles the surface area, adds upload latency, blocks offline use. None of v1's requirements need it.
**Do this instead:** Stay client-side. Add a server only when (and if) a concrete v2 requirement demands it.

### Anti-Pattern 4: Persisting Generation History

**What people do:** Store every generated PNG in IndexedDB "in case the user wants to re-download."
**Why it's wrong:** Hundreds of MB of redundant data; ZIP is already the artifact; user can re-run in seconds.
**Do this instead:** Treat outputs as ephemeral. ZIP, save, drop.

### Anti-Pattern 5: Coupling React Components to Canvas APIs

**What people do:** Put `getContext('2d')` calls inside React components.
**Why it's wrong:** Untestable, can't run in a worker, mixes concerns.
**Do this instead:** Components hand inputs to `compose()` and render the resulting Blob via `URL.createObjectURL`.

## Integration Points

### External Services

| Service | Integration Pattern | Notes |
|---------|---------------------|-------|
| (none v1) | — | Purely client-side. No external services required. |

### Internal Boundaries

| Boundary | Communication | Notes |
|----------|---------------|-------|
| UI ↔ Services | Function calls (Zustand selectors / async services) | Services are the only writers to IndexedDB. |
| Services ↔ IndexedDB | `idb` wrapper | One DB, three object stores: `templates`, `presets`, future `meta`. |
| Main thread ↔ Workers | `postMessage` with transferable `ImageBitmap`/`Blob` | Worker decodes Blobs internally; transfer ImageBitmaps zero-copy. |
| Domain compositor ↔ everything else | Pure function `compose(spec, inputs, placement) → Blob` | Framework-free, environment-free. |

## Sources

- MDN: [OffscreenCanvas](https://developer.mozilla.org/en-US/docs/Web/API/OffscreenCanvas), [createImageBitmap](https://developer.mozilla.org/en-US/docs/Web/API/createImageBitmap), [Transferable objects](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Transferable_objects) — HIGH confidence, authoritative.
- [JSZip docs](https://stuk.github.io/jszip/) — HIGH confidence, de-facto standard browser ZIP library.
- [`idb` library](https://github.com/jakearchibald/idb) — HIGH confidence, thin Promise wrapper around IndexedDB by Jake Archibald.
- [`client-zip`](https://github.com/Touffy/client-zip) — MEDIUM confidence, streaming alternative to JSZip if batch sizes grow.
- PROJECT.md — Source of truth for the 10 fixed specs, single-user constraint, and out-of-scope items.

---
*Architecture research for: client-side batch image compositor*
*Researched: 2026-05-10*
