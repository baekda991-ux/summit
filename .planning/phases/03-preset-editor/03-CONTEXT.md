# Phase 3: Preset Editor - Context

**Gathered:** 2026-05-10
**Status:** Ready for planning
**Mode:** Auto-generated

<domain>
## Phase Boundary

User can dial in product placement per spec via drag/scale, see all 10 specs in a grid, save preset to IndexedDB, and export/import as JSON. NO product upload pipeline yet (Phase 4 owns single-product output ZIP). NO batch (Phase 5).

In scope: sample 누끼 upload (TEMPORARY for editing — not persisted as a product), per-spec PreseCanvas with drag + corner-resize + numeric inputs, live preview via existing `compose()`, snap-to-center, 50-step undo, save/load/export/import preset, all-10-specs grid view (the differentiator).
</domain>

<decisions>
## Implementation Decisions

### Data Model (extends Phase 1)
- **D-1**: `PresetDoc.placements: Record<SizeSpecId, Placement>` (already typed in src/domain/types.ts). Single key `'default'` in IndexedDB.
- **D-2**: `presets` IndexedDB store (key: `'default'`, value: `PresetDoc`). Add to existing `db.ts` schema as version 1 — store was already declared in Phase 2 as a placeholder.
- **D-3**: When a spec has no placement entry yet, fall back to `DEFAULT_PLACEMENT` from Phase 1 (`{cx: 0.5, cy: 0.5, scale: 0.8}`).

### Editor UI
- **D-4**: Hand-rolled `<canvas>` per spec (per ARCHITECTURE A9 — no Konva yet, defer until interaction needs it).
- **D-5**: Drag the product to translate; corner handles to resize (locked aspect to product's intrinsic ratio); numeric inputs for `cx %`, `cy %`, `scale %`.
- **D-6**: Snap-to-center button → `cx=cy=0.5`. Reset button → `DEFAULT_PLACEMENT`.
- **D-7**: 5-pixel drag threshold before commit (prevent accidental nudge from clicks).
- **D-8**: 50-step undo stack (in-memory, lost on reload — that's fine for editor session). `Ctrl/Cmd+Z` keyboard shortcut.

### Sample Cutout for Editing
- **D-9**: Editor needs a sample 누끼 to position. User uploads it temporarily (not persisted) — held in `editorStore.sampleCutout: ImageBitmap | null`. This is NOT the production product — Phase 4 handles real product workflow.
- **D-10**: When no sample is uploaded, show empty state with "Upload a sample cutout to start positioning" CTA.

### Preview Strategy
- **D-11**: Each PresetCanvas runs the same `compose()` pipeline as production (Compose-Once Render-Twice). Use a downscaled preview canvas (~400px max dim) for performance during drag — recompose on dragEnd at full spec size.
- **D-12**: All-10-specs grid view: shrunken thumbnails of each PresetCanvas (~150px wide), live-updating as user edits any single spec. Critical differentiator.

### Save / Load / Export / Import
- **D-13**: "Save" button writes the entire `PresetDoc` (placements for all 10 specs) to IndexedDB under `'default'` key. Auto-saves on every committed edit AFTER the first explicit Save (debounce 500ms).
- **D-14**: "Export JSON" downloads `preset.json` with the full PresetDoc.
- **D-15**: "Import JSON" reads a file, validates with Zod (`schemaVersion: 1` literal, all 10 spec IDs present, all placements within 0..1 ranges), and replaces the current preset on confirmation.

### Routing / Layout
- **D-16**: Add route `/editor`. Add nav link from `/templates` page to `/editor`. Editor needs background templates to be uploaded first — show a warning if any non-gray slot is empty.

### State Management
- **D-17**: New `editorStore` (Zustand) with: `sampleCutout`, `placements`, `selectedSpecId`, `undoStack`, `redoStack`, `isDirty`. Actions: `setPlacement`, `undo`, `redo`, `loadPreset`, `savePreset`, `exportPreset`, `importPreset`.

### File Layout
```
src/
  pages/
    EditorPage.tsx
  components/
    editor/
      PresetCanvas.tsx        # one spec's drag-edit canvas
      EditorGrid.tsx          # all-10 grid
      PlacementInputs.tsx     # numeric % inputs
      EditorToolbar.tsx       # save/export/import/undo
      SampleCutoutUpload.tsx
  stores/
    editor.store.ts
  services/
    presets.service.ts        # CRUD against IndexedDB presets store
    preset-schema.ts          # Zod schema for import validation
test/
  services/
    presets.service.test.ts
  components/
    editor/
      PresetCanvas.test.tsx (basic interaction)
```

</decisions>

<canonical_refs>
- `.planning/PROJECT.md`
- `.planning/REQUIREMENTS.md` §Preset Editor (PRE-01..09)
- `.planning/ROADMAP.md` §Phase 3
- `.planning/phases/01-foundation-compositor-data-model/01-CONTEXT.md` (Placement, PresetDoc types)
- `.planning/phases/02-template-management/02-CONTEXT.md` (db.ts schema, services pattern)
- `src/domain/specs.ts`, `src/domain/types.ts`, `src/domain/defaults.ts`, `src/domain/compositor/compose.ts`
- `src/services/db.ts`, `src/services/templates.service.ts`
- `.planning/research/PITFALLS.md` Pitfalls 1, 2, 3, 10, 11
</canonical_refs>

<code_context>
### Reusable Assets
- `compose()` (src/domain/compositor/compose.ts) — drives live preview
- `idb` setup, `db.ts`, service pattern — reuse for `presets.service.ts`
- `templates.store.ts` pattern → `editor.store.ts`
- `TemplateGrid.tsx` layout pattern → `EditorGrid.tsx`
- shadcn primitives in scaffold

### Established Patterns
- Pure domain in src/domain. Services in src/services. UI in src/components and src/pages. Stores in src/stores.
</code_context>

<specifics>
- The "all-10 grid view" is the killer differentiator. Make it prominent.
- Korean labels in UI consistent with Phase 1/2 (`로고있음`, `로고없음`, `그레이`).
- Keyboard arrows in PresetCanvas nudge by 1% (cx/cy) when canvas is focused.
</specifics>

<deferred>
- Per-product overrides → v2 (EDP-02)
- Named preset sets → v2 (EDP-01)
- Konva-based canvas → defer until hand-rolled hits limits
</deferred>

---

*Phase: 3-Preset Editor*
*Context gathered: 2026-05-10 (auto)*
