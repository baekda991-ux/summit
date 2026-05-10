# Roadmap: Product Thumbnail Generator

**Created:** 2026-05-10
**Mode:** mvp (vertical, with foundation prefix)
**Granularity:** standard
**Core Value:** 한 장의 누끼 → 10규격 썸네일 ZIP을, 규격별 위치/크기 프리셋대로 일관되게 자동 생성한다.

## Phases

- [ ] **Phase 1: Foundation — Compositor & Data Model** — Pure-TS `compose()` + spec/preset types with pixel-snapshot tests
- [ ] **Phase 2: Template Management** — Upload, validate, and persist 10 background templates in IndexedDB
- [ ] **Phase 3: Preset Editor** — Drag/scale per-spec placement editor with 10-up grid and JSON export/import
- [ ] **Phase 4: Single-Product Generation** — End-to-end happy path: upload one 누끼 → 10 PNGs → ZIP with manifest
- [ ] **Phase 5: Batch Processing** — Multi-product upload with Web Worker pool, progress, partial-failure handling
- [ ] **Phase 6: Emblem Layer** — Optional second placement layer with on/off toggle and identifiable output

## Phase Details

### Phase 1: Foundation — Compositor & Data Model
**Goal:** Lock the deterministic data model and pure compositor function before any UI is built — every later phase depends on this contract being correct.
**Mode:** mvp
**Depends on:** Nothing (first phase)
**Requirements:** FND-01, FND-02, FND-03, FND-04, FND-05, FND-06
**Success Criteria** (what must be TRUE):
  1. A single typed `SIZE_SPECS` constant defines all 10 specs (1000×1000 ×3, 700×700 ×2, 550×550 ×2, 686×412 ×1, 640×320 ×2) and is the source of truth for IDs, dimensions, and labels.
  2. The `Placement` type uses normalized 0..1 center-anchor coordinates (`{cx, cy, scale}` or equivalent); no absolute pixel fields exist in the type.
  3. `PresetDoc` carries `schemaVersion: 1` and is structured so future migrations can fan-in by version.
  4. The pure `compose(spec, bg, product, emblem?, placement) → Blob` function produces byte-identical PNG output when invoked from the main thread or from an OffscreenCanvas worker harness, with `colorSpaceConversion: 'none'` and `premultiplyAlpha: 'none'`.
  5. Vitest pixel-snapshot tests pass for square, portrait, and landscape product PNGs across at least 3 representative specs (proves placement math survives aspect-ratio variation per Pitfall 1).
**Plans:** 4 plans
Plans:
- [x] 01-01-PLAN.md — Project scaffolding (Vite + React 19 + TS strict + Vitest + Tailwind)
- [x] 01-02-PLAN.md — Domain types: SIZE_SPECS, Placement, PresetDoc (FND-01, FND-02, FND-03)
- [x] 01-03-PLAN.md — Pure compose() function + helpers (geometry, decode, encode, filename) (FND-04, FND-05)
- [x] 01-04-PLAN.md — Test env + pixel snapshots × 3 aspects × 3 specs + worker byte-equality (FND-04, FND-06) — work shipped (842afd8 / 593656c / 0682257); Task 4 = blocking human-verify checkpoint pending

### Phase 2: Template Management
**Goal:** User can register, validate, replace, and visually verify all 10 background templates, with persistence surviving browser reload.
**Mode:** mvp
**Depends on:** Phase 1
**Requirements:** TPL-01, TPL-02, TPL-03, TPL-04, TPL-05
**Success Criteria** (what must be TRUE):
  1. User can upload a background image (PNG/JPG) into each of the 10 spec slots via the TemplateManager UI.
  2. System rejects an upload whose pixel dimensions don't match the slot's spec and surfaces a clear, specific error (e.g., "expected 700×700, got 800×600").
  3. After a hard browser reload, all uploaded templates are still present (verified by IndexedDB Blob round-trip).
  4. User can replace or delete any individual template slot without affecting other slots.
  5. User can view all 10 registered templates simultaneously on a single overview screen.
**Plans:** 3 plans
Plans:
- [x] 02-01-PLAN.md — Persistence layer: idb, db.ts, templates.service.ts, templates.store.ts + service tests (TPL-02, TPL-03)
- [ ] 02-02-PLAN.md — Routing + page shell + 10-up grid: react-router-dom, App.tsx, TemplatesPage, TemplateGrid, GraySlotCard (TPL-05)
- [ ] 02-03-PLAN.md — TemplateSlot upload UX: drag-drop, click-browse, dimension error, preview, replace, delete (TPL-01, TPL-02, TPL-04)
**UI hint:** yes

### Phase 3: Preset Editor
**Goal:** User can dial in per-spec product placement once via a precise drag/scale editor, see all 10 specs at a glance for consistency, and persist or export the result.
**Mode:** mvp
**Depends on:** Phase 2
**Requirements:** PRE-01, PRE-02, PRE-03, PRE-04, PRE-05, PRE-06, PRE-07, PRE-08, PRE-09
**Success Criteria** (what must be TRUE):
  1. User can upload a sample 누끼 and adjust position by dragging and size by corner handles (with locked aspect ratio) on a per-spec editor canvas; numeric `%` inputs are also available for exact values.
  2. The live preview during edit is rendered by the same `compose()` function as Phase 1, guaranteeing WYSIWYG.
  3. User can undo at least 50 prior edit steps (drag, resize, numeric input, snap) and use snap-to-center for instant centering.
  4. User can explicitly "Save" the preset to IndexedDB under the single `'default'` key, and the saved doc carries `schemaVersion: 1`.
  5. User can export the current preset to a JSON file and re-import it later (round-trip restores identical placements), and can simultaneously view all 10 specs in a grid for cross-spec consistency review.
**Plans:** TBD
**UI hint:** yes

### Phase 4: Single-Product Generation
**Goal:** A single 누끼 upload produces 10 spec-correct thumbnails previewable in-app and downloadable as one ZIP with a config manifest.
**Mode:** mvp
**Depends on:** Phase 3
**Requirements:** GEN-01, GEN-02, GEN-03, GEN-04, GEN-05
**Success Criteria** (what must be TRUE):
  1. User uploads one 누끼 PNG and sees a result grid containing all 10 spec outputs composed using the saved preset.
  2. Non-PNG uploads or PNGs without an alpha channel are rejected with a specific user-facing error before composition starts.
  3. User can click any thumbnail in the grid to view it at full size for inspection.
  4. User can download a ZIP whose internal layout is `{productName}/{spec.id}.png` for all 10 outputs.
  5. The downloaded ZIP includes a `manifest.json` recording the preset used, `schemaVersion`, and generation timestamp.
**Plans:** TBD
**UI hint:** yes

### Phase 5: Batch Processing
**Goal:** User can drop dozens of 누끼 files at once and receive a single structured ZIP, with worker-pool parallelism keeping the UI responsive and partial failures contained.
**Mode:** mvp
**Depends on:** Phase 4
**Requirements:** BAT-01, BAT-02, BAT-03, BAT-04, BAT-05, BAT-06, BAT-07
**Success Criteria** (what must be TRUE):
  1. User can drag-drop multiple 누끼 files at once; the saved preset is automatically applied to every product.
  2. Compositing runs in OffscreenCanvas Web Workers (pool sized to `hardwareConcurrency - 1`) so the main thread stays responsive — user can scroll/click during a 50-product batch.
  3. UI shows per-product and per-spec progress with an ETA after the first few products complete.
  4. The final ZIP contains a folder per product (`{product}/{spec.id}.png`); when one product fails, the other products' outputs still appear in the ZIP and a `_failures.txt` lists the failed inputs with reasons.
  5. Attempting to enqueue more than 100 products in a single batch is blocked with a clear message explaining the cap.
**Plans:** TBD
**UI hint:** yes

### Phase 6: Emblem Layer
**Goal:** User can optionally overlay a per-spec-positioned emblem on outputs, and downstream files/manifest make emblem state unambiguous.
**Mode:** mvp
**Depends on:** Phase 5
**Requirements:** EMB-01, EMB-02, EMB-03, EMB-04
**Success Criteria** (what must be TRUE):
  1. User can upload an emblem PNG and configure its per-spec placement using the same drag/scale/numeric editor mechanism as the product preset.
  2. At batch-run time the user can toggle emblem ON/OFF; OFF batches behave exactly as Phase 5.
  3. When ON, the composed outputs include the emblem at the saved per-spec placement, and the file path or filename clearly identifies emblem state (e.g., `{product}/with-emblem/{spec.id}.png`).
  4. The ZIP `manifest.json` records emblem state (on/off and the emblem preset used) so a past download is self-describing.
**Plans:** TBD
**UI hint:** yes

## Progress

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Foundation — Compositor & Data Model | 3/4 | In progress | - |
| 2. Template Management | 0/3 | Not started | - |
| 3. Preset Editor | 0/0 | Not started | - |
| 4. Single-Product Generation | 0/0 | Not started | - |
| 5. Batch Processing | 0/0 | Not started | - |
| 6. Emblem Layer | 0/0 | Not started | - |

## Coverage

- v1 requirements: 36
- Mapped: 36 / 36
- Unmapped: 0

| Phase | Requirements |
|-------|--------------|
| 1 | FND-01, FND-02, FND-03, FND-04, FND-05, FND-06 |
| 2 | TPL-01, TPL-02, TPL-03, TPL-04, TPL-05 |
| 3 | PRE-01, PRE-02, PRE-03, PRE-04, PRE-05, PRE-06, PRE-07, PRE-08, PRE-09 |
| 4 | GEN-01, GEN-02, GEN-03, GEN-04, GEN-05 |
| 5 | BAT-01, BAT-02, BAT-03, BAT-04, BAT-05, BAT-06, BAT-07 |
| 6 | EMB-01, EMB-02, EMB-03, EMB-04 |

---
*Roadmap created: 2026-05-10*
