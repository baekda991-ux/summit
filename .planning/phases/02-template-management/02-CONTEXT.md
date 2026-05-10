# Phase 2: Template Management - Context

**Gathered:** 2026-05-10
**Status:** Ready for planning
**Mode:** Auto-generated (autonomous mode, decisions inherited from Phase 1 CONTEXT + research)

<domain>
## Phase Boundary

User can register, validate, replace, and visually verify all 10 background templates. Persistence survives browser reload. NO compositing UI yet (that's Phase 3+). NO product cutout upload (Phase 4+).

In scope: IndexedDB persistence (via `idb`), 10 spec slots, per-slot upload with dimension validation, replace/delete per slot, all-10 overview screen.
Out of scope: Drag editor, preset save, product upload, ZIP, batch.
</domain>

<decisions>
## Implementation Decisions

### Stack
- **D-1**: IndexedDB via `idb` (Jake Archibald) wrapper. One database `thumbgen`, version 1, with two object stores: `templates` (key: `spec.id`, value: `{ id, blob, originalFilename, uploadedAt }`) and a placeholder `presets` store reserved for Phase 3.
- **D-2**: All IndexedDB writes go through `src/services/db.ts` and a `templates.service.ts`. NO React component reads/writes the DB directly.

### UI Library
- **D-3**: Tailwind + shadcn/ui primitives (already scaffolded in Phase 1). Add shadcn components on demand (Button, Card, Input, etc.). NO custom design system.
- **D-4**: Page route: `/templates` — first navigable route in the app. Placeholder home `/` redirects to `/templates` until Phase 3 adds the editor.

### Validation
- **D-5**: On upload, decode the file via `createImageBitmap` (with safe options from FND-05) and assert `imageBitmap.width === spec.width && imageBitmap.height === spec.height`. On mismatch, REJECT and show specific error: "expected 700×700, got 800×600" — Korean: "예상 700×700, 실제 800×600".
- **D-6**: Accept PNG and JPG inputs. Internally store as Blob (preserve original bytes — re-encoding would destroy fidelity for the gray slot which is just `#f7f7f7`).
- **D-7**: The gray-bg slot (`1000x1000-gray`) does NOT require an upload — its background is synthesized from `#f7f7f7` per Phase 1 D-02. The slot's UI shows "Auto-generated #f7f7f7" instead of an upload zone.

### State Management
- **D-8**: Use Zustand (already in research SUMMARY) with a `templatesStore` that mirrors the IndexedDB state. Service writes → store updates via `loadTemplates()` re-read on mount.

### Routing
- **D-9**: Use `react-router-dom` v7 (latest, Vite-compatible). Routes: `/` (redirect to `/templates`), `/templates`.

### File Layout
```
src/
  services/
    db.ts                    # idb open + types
    templates.service.ts     # upload/get/replace/delete
  stores/
    templates.store.ts       # zustand store
  pages/
    TemplatesPage.tsx        # the /templates view
  components/
    TemplateSlot.tsx         # one of the 10 slots (upload + preview + replace)
    TemplateGrid.tsx         # 10-up grid
    GraySlotCard.tsx         # special card for the gray slot
  App.tsx                    # router
test/
  services/
    templates.service.test.ts
  components/
    TemplateSlot.test.tsx
```

### UI Behavior
- **D-10**: Each slot card shows: spec label (e.g., `1000×1000 — 로고있음`), preview thumbnail (or empty state with upload zone), file menu (replace, delete) when populated.
- **D-11**: Drag-and-drop AND click-to-browse both work for upload.
- **D-12**: Empty slot looks visibly different from populated slot (clear empty state).

</decisions>

<canonical_refs>
## Canonical References

- `.planning/PROJECT.md`
- `.planning/REQUIREMENTS.md` §Template Management (TPL-01..05)
- `.planning/ROADMAP.md` §Phase 2
- `.planning/phases/01-foundation-compositor-data-model/01-CONTEXT.md` (10 spec table — IDs, dims, gray hex)
- `src/domain/specs.ts` (the typed const — import for the slot list)
- `src/domain/types.ts` (`Placement`, `PresetDoc` for Phase 3 forward-compat)
- `.planning/research/SUMMARY.md` (client-side architecture, idb, Zustand)
- `.planning/research/PITFALLS.md` Pitfall 12 (schema versioning) — apply same `dbVersion: 1` discipline

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets (from Phase 1)
- `SIZE_SPECS` (src/domain/specs.ts): drives the 10 slots. Iterate this for layout.
- `SizeSpec` type: includes `id`, `width`, `height`, `bgKind`, `logoVariant`, `grayHex`.
- Tailwind + shadcn already configured.
- Vite + React 19 + TS strict.

### Established Patterns
- Pure domain modules under `src/domain/`. UI under `src/{components,pages,services,stores}`. Services are the sole IndexedDB writers.

### Integration Points
- Templates store will be consumed by Phase 3 (preset editor needs background to render against).

</code_context>

<specifics>
## Specific Ideas

- Korean labels in UI (consistent with filename pattern locked in Phase 1).
- For the gray slot, render a 1000×1000 `#f7f7f7` swatch as preview (use the actual color so user sees what will be composited).

</specifics>

<deferred>
## Deferred Ideas

- Bulk upload (drop a folder containing all 10 PNGs and auto-route by dimensions) — Phase 2.x polish, not v1.
- Template versioning / history — out of scope.

</deferred>

---

*Phase: 2-Template Management*
*Context gathered: 2026-05-10 (auto)*
