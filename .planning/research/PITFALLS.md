# Pitfalls Research

**Domain:** Web-based product thumbnail generator (browser-side image compositing, preset-driven batch ZIP output)
**Researched:** 2026-05-10
**Confidence:** HIGH (well-trodden domain — Canvas/sharp pitfalls are heavily documented; preset/drag UI failure modes pulled from common WYSIWYG editor post-mortems)

## Critical Pitfalls

### Pitfall 1: Pixel-coordinate presets that break when product PNGs have different dimensions

**What goes wrong:**
User drags product to "x=420, y=300, width=380px" on canvas A. Next product has different intrinsic dimensions (e.g., 2000x3000 vs prior 1500x1500). When the preset is replayed, the new product is sized as "380px wide on the 1000x1000 canvas" but its aspect ratio differs, anchoring becomes wrong, and product appears off-position or cropped. Worse, if presets store source-pixel coordinates rather than canvas-relative coordinates, switching the source PNG resolution silently breaks all 10 outputs.

**Why it happens:**
First instinct is to store `{x, y, width, height}` of the product on the canvas in absolute pixels. Works perfectly for the *one* product used to set up the preset. Falls apart the moment a second product with different intrinsic dimensions arrives — which is the entire purpose of the tool.

**How to avoid:**
- Store presets as **normalized coordinates relative to the background canvas** (0..1 ratios), not source-pixel offsets.
- Define a clear semantic: `{anchorX, anchorY, scale, anchorPoint: 'center'|'top-left'}` where `scale` means "fraction of background's longest edge that the product's longest edge occupies."
- Compute final pixel placement as: `productDrawWidth = scale * canvasWidth`, then derive height from product's intrinsic aspect ratio. Never derive width AND height independently from preset.
- Treat the product's own aspect ratio as immutable; only scale and position are preset-controlled.

**Warning signs:**
- A test with two product PNGs of different dimensions yields visually different placements.
- Preset JSON contains numbers > 1 that look like absolute pixels.
- QA reports "presets work for one product but not another."

**Phase to address:** Foundation phase (preset data model) — must be locked before drag UI is built, otherwise refactor is expensive.

---

### Pitfall 2: Anchor point ambiguity (center vs top-left origin confusion)

**What goes wrong:**
Drag UI uses top-left origin internally (matches CSS/Canvas), but mental model for "place product at center of background" naturally lives at center. Mixing origins means: (a) preset {x:0.5, y:0.5} sometimes means "top-left of product is at center" (product appears bottom-right of where user expected), (b) scaling-from-corner moves the visual center, breaking "snap to center" features, (c) horizontal flip mirrors around top-left, not visual center.

**Why it happens:**
Canvas API uses top-left. CSS transforms default `transform-origin: 50% 50%` (center). Designers think in centers. Developers think in top-left. Both get coded into different layers.

**How to avoid:**
- Pick **one** internal coordinate system and document it at the top of every relevant file. Recommended: store anchor as **center-of-product in normalized canvas coords** (`{cx, cy, scale}`).
- Convert to top-left only at the final draw call: `drawX = cx*canvasW - drawW/2`.
- Provide a debug overlay during preset setup showing anchor point as crosshair so user sees what "position" actually means.

**Warning signs:**
- Code has both `x, y` and `centerX, centerY` floating around without comments.
- "Off by half the product size" bugs.
- Flipping/rotation produces unexpected translation.

**Phase to address:** Foundation phase (preset data model + drag UI scaffolding).

---

### Pitfall 3: Re-compositing on every drag tick (live-preview lag)

**What goes wrong:**
Drag handler fires at ~60Hz. Each tick: redraws background (1000x1000 PNG decode), redraws product (potentially 4000x4000 source), redraws emblem. With 10 backgrounds in a multi-preview grid, this is 10× the work. Drag becomes janky at >100ms per frame; users perceive UI as broken on first try and abandon.

**Why it happens:**
Naive React re-render on state change. No frame budget thinking. No separation between "the moving thing" and "the static stuff."

**How to avoid:**
- **Pre-decode and cache** background `ImageBitmap` (or `HTMLImageElement` with `decode()`) once per background. Never re-decode during drag.
- **Pre-resize the product** to a small "drag preview" bitmap (e.g., 800px longest edge) cached in memory; use it for live preview. Use full-resolution only for final render.
- **Layer the canvas**: background on lower `<canvas>`, product on an upper `<canvas>` that the drag handler only repaints. CSS `z-index` stacks them; only the top layer redraws on drag.
- Throttle drag updates to `requestAnimationFrame`, not raw mouse events.
- For the 10-up grid: only repaint the canvas being dragged at full fidelity; defer others to drag-end via debounce (200ms).

**Warning signs:**
- DevTools Performance tab shows `drawImage` of >2000px source on every frame.
- Frame times >16ms during drag.
- Fan kicks in on laptops; high CPU on Activity Monitor.

**Phase to address:** Drag UI phase — must be designed in from the start; bolt-on optimization later requires rewriting the drag layer.

---

### Pitfall 4: Memory blow-up during batch processing

**What goes wrong:**
User uploads 50 products to batch. Naive loop: load product → composite over all 10 backgrounds → push 500 PNG buffers to a JSZip instance → serialize ZIP. At 1000x1000 RGBA, each output is ~4MB raw / ~500KB encoded. 500 outputs = 2GB raw in memory if buffers aren't released. Browser tab crashes; on Safari it just silently fails around 1-2GB.

**Why it happens:**
- Holding `Canvas` references prevents GC.
- `JSZip` keeps every file in memory until `generateAsync`.
- Backgrounds loaded once per product instead of once globally.
- No streaming / no chunking.

**How to avoid:**
- **Cache backgrounds globally** (10 ImageBitmaps total, ~40MB), not per-product.
- **Free product bitmaps** between products: `imageBitmap.close()`, null out canvas refs, avoid keeping arrays.
- Use **streaming ZIP** — `client-zip` (zip.js) or `streamsaver` writes directly to disk via the File System Access API or a service worker, never holding the full ZIP in memory.
- Process products **sequentially**, not in parallel — parallelism doesn't speed up Canvas work (single GPU/CPU bottleneck) and explodes memory.
- Encode to PNG/JPEG immediately after composite, discard the canvas pixel buffer.
- Set a hard cap (e.g., 100 products per batch) with a clear message.

**Warning signs:**
- Memory tab in DevTools shows monotonically growing heap during batch.
- "Out of memory" / page reload halfway through batch.
- Safari fails silently around 1.5GB; Chrome around 2-4GB.

**Phase to address:** Batch processing phase — design memory model before writing the loop.

---

### Pitfall 5: Partial failure halts the entire batch

**What goes wrong:**
One product PNG is corrupt / wrong format / has unexpected EXIF orientation. Loop throws, batch dies at product 17 of 50, no ZIP produced, user has nothing. Re-run from scratch.

**Why it happens:**
Single try/catch around the whole batch, or no try/catch at all. Unhandled promise rejection bubbles up.

**How to avoid:**
- Wrap each product's compositing in its own try/catch.
- Maintain a `results: {success: [...], failed: [{filename, error}]}` array.
- Always finalize the ZIP with whatever succeeded + a `_failures.txt` manifest listing what didn't render and why.
- Show a clear post-batch summary UI: "47 succeeded, 3 failed — download partial ZIP / retry failed."

**Warning signs:**
- Console errors during batch with no UI feedback.
- User reports "I uploaded 50, got nothing."

**Phase to address:** Batch processing phase.

---

### Pitfall 6: Presets and uploaded backgrounds lost on browser reload

**What goes wrong:**
User spends 20 minutes dialing in 10 presets across 10 backgrounds. Refreshes the page (or browser crashes mid-batch). All gone. Users learn this once and never trust the tool again.

**Why it happens:**
State lives only in React component state. No persistence layer. Or persistence is to `localStorage` but background images themselves can't fit (5-10MB quota).

**How to avoid:**
- Persist **presets (small JSON)** to `localStorage` on every change — debounced 500ms.
- Persist **backgrounds and emblem (large blobs)** to `IndexedDB` keyed by content hash.
- On app load, restore both. Show "restored 10 backgrounds and 10 presets from last session" toast.
- Provide explicit **Export Presets** (JSON download) and **Import Presets** for portability across machines/browsers.
- Version the preset schema (`schemaVersion: 1`) so future migrations don't silently corrupt data.

**Warning signs:**
- "I lost all my work" support requests.
- No persistence test in QA checklist.

**Phase to address:** Preset management phase (early — once data model exists).

---

### Pitfall 7: Filename collisions and Unicode breakage in ZIP

**What goes wrong:**
Two source files named `product.png` (one in `/2025/`, one in `/2026/`) both end up at ZIP root → second silently overwrites first. Or Korean filenames render as `?????.png` on Windows because ZIP entries weren't written with UTF-8 flag.

**Why it happens:**
- Default ZIP entries don't set the UTF-8 (bit 11) flag in the local file header.
- macOS Archive Utility, Windows Explorer, and 7-Zip handle non-ASCII filenames inconsistently.
- Naive flat output structure ignores source folder hierarchy.

**How to avoid:**
- Use a ZIP library that sets the UTF-8 filename flag (`fflate`, `client-zip`, modern `JSZip` with `{platform: 'UNIX'}` and explicit UTF-8).
- Output structure: `{productNameSafe}/{sizeName}.png` — one folder per product. Resolves collisions and matches user mental model.
- Sanitize product names: strip path separators, control chars; preserve Hangul/CJK.
- On collision (same product name from two folders), append `_2`, `_3`, log to a manifest.

**Warning signs:**
- "My Korean filenames are broken on Windows."
- "I had 50 products but the ZIP only has 47 folders."

**Phase to address:** Batch processing / output phase.

---

### Pitfall 8: Color shift on resize and re-encode (sRGB / color profile / premultiplied alpha)

**What goes wrong:**
Product PNG was authored in Adobe RGB or has an embedded ICC profile. Browser Canvas operates in sRGB. Drawing the image into a canvas strips the profile and remaps colors — the saved output looks visibly different (often duller / shifted) from the source. Even worse with premultiplied alpha: edges of transparent regions get a dark "fringe" because the renderer multiplies RGB by alpha and the JPEG re-encoding can't reverse it.

**Why it happens:**
- HTML Canvas spec is sRGB-only (until `colorSpace: 'display-p3'` lands; not universal).
- Browsers handle ICC profile stripping inconsistently — Safari preserves more than Chrome.
- Canvas internally uses premultiplied alpha; round-tripping straight-alpha PNGs can introduce edge artifacts on extreme alpha values.
- Saving as JPEG forces alpha flattening over an unspecified background (usually black) — invisible black halos appear around products.

**How to avoid:**
- **Strip ICC profiles before authoring**: instruct users to export source PNGs with sRGB profile only (document this in upload UI).
- **Always output PNG** for products with transparency (which is the entire premise of a "누끼" tool). Only offer JPEG when the final composite has fully opaque pixels.
- When JPEG is offered, explicitly composite over the background first (which it already is here — backgrounds are opaque), then encode → no alpha-flatten ambiguity.
- Test the round-trip with a known color chip and an alpha-feathered edge; visually diff source vs output.
- Prefer `createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })` where supported, to disable browser preprocessing.

**Warning signs:**
- "The colors look slightly different from my source."
- Dark fringes on product edges in the output.
- Output is JPEG with transparent areas turned black.

**Phase to address:** Image pipeline phase (early decision: PNG-only output for v1).

---

### Pitfall 9: EXIF orientation ignored on input

**What goes wrong:**
User uploads a phone-camera-derived PNG (rare for "누끼" but possible) or a JPEG with EXIF rotation tag. Canvas `drawImage` ignores EXIF; output is rotated 90° from what user saw in their file browser. User uploads 50 products and half are sideways.

**Why it happens:**
`<img>` element auto-applies EXIF orientation in Chrome 81+ and Safari 13.4+, but `Image` loaded into `Canvas` has historically not — until `image-orientation: from-image` CSS or the new `createImageBitmap({ imageOrientation: 'from-image' })`. Behavior varies by browser version.

**How to avoid:**
- Use `createImageBitmap(blob, { imageOrientation: 'from-image' })` for all user-supplied images.
- For browsers without support, parse EXIF (e.g., `exifr` library) and apply rotation manually before compositing.
- Show a thumbnail preview after upload — users will catch rotation immediately.

**Warning signs:**
- Sideways products in batch output that looked correct in upload preview.
- Inconsistent orientation across browsers.

**Phase to address:** Image pipeline phase (input handling).

---

### Pitfall 10: Drag handle hit-test fails on small thumbnails / corner-resize aspect drift

**What goes wrong:**
- 10-up live preview shows backgrounds at ~150px wide. The drag handle is 8px → essentially un-clickable; users repeatedly miss-click and select the canvas instead.
- Corner-resize handle adjusts width and height independently; due to floating-point rounding the product's aspect ratio drifts after a few resizes. After 5 resize cycles, a square product is now slightly rectangular.
- Click-vs-drag threshold is missing → a single click on the product (intending to "select") accidentally moves it 1-2px because mousemove fired before mouseup, and that movement is committed as a preset change. User can't tell why presets keep "shifting."

**Why it happens:**
- Treating preview thumbnails as the drag target instead of a dedicated full-size editor.
- Resize handler stores `{width, height}` independently rather than `{scale}` with locked aspect ratio.
- No `dragThreshold` (typically 4-5px) before committing a drag.

**How to avoid:**
- Drag/resize UI lives in a **dedicated editor** at large size (e.g., 800px canvas), one size at a time. The 10-up grid is preview-only (no interaction).
- Resize from corner = scale only (single number); aspect ratio of product is immutable.
- Implement standard drag threshold: `mousemove` before `mousedown` distance > 5px commits the drag; less than that = click.
- Provide keyboard nudge (arrow keys = 1px, shift+arrow = 10px) for fine adjustment — drag is for coarse positioning.
- Always provide visible numeric inputs for `{x, y, scale}` so user can type exact values.

**Warning signs:**
- "I keep accidentally moving the product."
- "After resizing a few times my product looks stretched."
- Users avoid the resize handles.

**Phase to address:** Drag UI phase.

---

### Pitfall 11: Boundary clamping prevents legitimate placements / fails to prevent broken ones

**What goes wrong:**
Hard-clamping product position so it can't go off-canvas seems user-friendly — until user *wants* the product partially bleeding off the edge for an artistic effect (legitimate for some thumbnail styles). Conversely, *no* clamping means user accidentally drags product entirely off-canvas → preset saved → batch produces 50 blank-looking outputs (product is technically there, just outside the visible area).

**Why it happens:**
Binary choice between "clamp to canvas bounds" and "no clamp." Neither is right.

**How to avoid:**
- **Soft clamping**: allow off-canvas placement, but if product's center moves outside canvas, show a warning indicator ("product is mostly off-canvas") and require explicit confirm.
- Visual: render the off-canvas portion with reduced opacity in the editor so user sees the bleed.
- Validate at preset-save: if <5% of product overlaps canvas, refuse save with a clear error.

**Warning signs:**
- Blank outputs in batch with no error.
- User reports "I don't know what I did wrong."

**Phase to address:** Drag UI phase.

---

### Pitfall 12: Spec drift — sizes added/removed silently invalidate old presets

**What goes wrong:**
v1 ships with 10 sizes. v1.1 adds an 11th size or replaces 686x412 with 720x432. Old presets in `localStorage` reference removed/renamed sizes; they either crash on load or silently skip. Users with prior batches re-run and get different-looking outputs (because the background was updated but the preset is for the old background's coordinate system that "happened" to look right).

**Why it happens:**
- Presets keyed by size name string only.
- No content hash on backgrounds → "the 1000x1000 background" can change without preset knowing.
- No schema versioning.

**How to avoid:**
- Each preset stores: `{sizeId, backgroundContentHash, schemaVersion, createdAt}`.
- On load, compare backgroundContentHash against current background. Mismatch → show "background updated since preset was saved; preset may need adjustment" with side-by-side preview.
- Removed sizes → preserve preset data but mark as orphaned in UI ("this preset references a size no longer in the spec; delete or migrate").
- Version the preset schema and write migrations.

**Warning signs:**
- Outputs look subtly different after a "harmless" background update.
- Preset load throws unfamiliar errors.

**Phase to address:** Foundation / preset management phase (schema design).

---

### Pitfall 13: Emblem regeneration silently invalidates prior outputs

**What goes wrong:**
User generates 50-product batch with no emblem. Later, season changes; user enables emblem and regenerates the same products. The new ZIP overwrites the old one in the user's downloads, but they only re-uploaded 30 of the 50 products. The other 20 still exist as old emblem-less files in production. Inconsistency goes unnoticed for weeks.

**Why it happens:**
ZIP filenames don't encode the configuration that produced them. No "manifest" travels with the ZIP. User has no way to tell at-a-glance which output came from which preset/emblem state.

**How to avoid:**
- ZIP filename includes a config hash + timestamp: `thumbs_2026-05-10_e3a9_with-emblem.zip`.
- Include a `manifest.json` inside every ZIP with: preset hash, emblem on/off, emblem hash, background hashes, generation timestamp, list of input files.
- In-app history panel shows past batches with their configs — user can see "this batch was emblem-off, this one was emblem-on."
- Output filenames inside ZIP can also encode emblem state: `1000_logo_emblem.png` vs `1000_logo.png`.

**Warning signs:**
- "Some of our products have emblems and some don't and I don't remember why."
- ZIPs in Downloads folder all named `thumbnails.zip`, `thumbnails (1).zip` etc.

**Phase to address:** Output / ZIP phase.

---

### Pitfall 14: Anti-aliasing degradation on downscale (large product → small canvas)

**What goes wrong:**
Source product is 4000px. Target canvas is 550px. Naive `drawImage` does single-pass downsampling → aliased, jaggy edges, especially on text/logos within the product. Output looks visibly worse than a Photoshop "Bicubic Sharper" downscale.

**Why it happens:**
- Browser Canvas downscaling uses bilinear or trilinear at best; quality varies by browser.
- `imageSmoothingQuality: 'high'` helps but isn't true Lanczos.
- Single-pass downscaling at >2x ratio is mathematically lossy.

**How to avoid:**
- Set `ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'` everywhere.
- For >2x downscales, do **multi-pass downscaling**: 4000 → 2000 → 1000 → 550. Each step halves and stays under the 2x threshold. Each step uses canvas-to-canvas drawImage with smoothing.
- Or use `pica` library (battle-tested Lanczos in JS/WASM, ~50KB) for the final downscale step.
- A/B test the output against a Photoshop reference before declaring image quality "done."

**Warning signs:**
- Users say "the output looks softer / jaggier than my Photoshop version."
- Logos/text inside the product look fuzzy.

**Phase to address:** Image pipeline phase.

---

### Pitfall 15: Progress feedback feels frozen during batch

**What goes wrong:**
Batch UI shows "Processing..." with no progress bar. Users wait, get nervous, click around, refresh tab → batch dies. Or progress jumps from 0% to 100% at the end because progress is updated only at completion.

**Why it happens:**
- Compositing is sync inside a single `await Promise.all([...])` with no yield points.
- Progress state updated only at end of each product, not granularly.
- Main thread blocked during composite — UI doesn't redraw progress bar even when state updates.

**How to avoid:**
- Move heavy compositing to a **Web Worker** (using `OffscreenCanvas`). Main thread stays responsive; progress updates flow back via `postMessage`.
- Update progress per-product AND per-size: "Product 17/50, size 6/10, 32% overall."
- Yield to event loop between products even on main thread: `await new Promise(r => setTimeout(r, 0))` between iterations.
- Show currently-processing product name + thumbnail; users tolerate slow if they see motion.
- ETA estimate after first 3 products: average time × remaining count.

**Warning signs:**
- Browser shows "page unresponsive" dialog.
- Users refresh the tab mid-batch.

**Phase to address:** Batch processing phase.

---

### Pitfall 16: Input validation accepts non-PNG / opaque PNG / wrong dimensions silently

**What goes wrong:**
- User drops a JPEG named `product.png` (extension lies) → composited with rectangular white/black background showing where transparency should be.
- User drops a PNG that's actually fully opaque (no alpha channel) → same problem; rectangular product on the background.
- User drops a 200px × 200px tiny PNG → output looks pixelated; user blames the tool.

**Why it happens:**
Validation checks file extension instead of content. No alpha-channel sanity check. No min-resolution check.

**How to avoid:**
- Sniff content via magic bytes: PNG starts with `89 50 4E 47 0D 0A 1A 0A`. Reject anything else.
- After decode, sample the alpha channel: if every pixel is alpha=255, warn "this PNG has no transparency — your product will appear as a rectangle on the background. Continue?"
- Min resolution check: warn if longest edge < 1000px (smaller than the largest target).
- Show preview of the uploaded product on a checkerboard background so user **sees** the transparency before continuing.

**Warning signs:**
- Outputs have rectangular product silhouettes.
- "Why is there a white box around my product?"

**Phase to address:** Upload / input phase.

---

## Technical Debt Patterns

| Shortcut | Immediate Benefit | Long-term Cost | When Acceptable |
|----------|-------------------|----------------|-----------------|
| Store presets as absolute pixel coords | Trivial to implement; works for first product | Breaks the moment a second product with different dimensions arrives — defeats the entire tool | Never — this is the core data model; getting it wrong means rewrite |
| Single try/catch around entire batch | One line of code | One bad PNG kills 49 good outputs | Never in production |
| Composite on main thread | Skip Web Worker complexity | UI freezes; batch >20 products feels broken | Acceptable for MVP if batch capped at ~10 products with clear "this will block UI" message |
| Skip IndexedDB persistence (use localStorage only) | Simpler API | Backgrounds (5-10MB each) won't fit; quota exceeded errors | Never if backgrounds are part of state — text-only presets are fine in localStorage |
| Rebuild full-resolution preview on every drag tick | Code is "obvious" | UI lag makes drag unusable | Never — must use cached low-res preview |
| Output JPEG by default | Smaller files | Alpha flatten artifacts; color shift; user complains | Only when output is provably opaque AND user explicitly opts in |
| One ZIP, no manifest | Simple output | "Which batch was this?" confusion within weeks | Never — manifest is one extra file |
| No schema version on presets | Less boilerplate | First spec change requires data migration with no version to migrate from | Never — `schemaVersion: 1` costs nothing day one |

## Integration Gotchas

| Integration | Common Mistake | Correct Approach |
|-------------|----------------|------------------|
| `JSZip` | Default settings drop UTF-8 flag → Korean filenames break on Windows | Use `fflate` or `client-zip`; or set `JSZip` options for UTF-8 |
| `Canvas` `drawImage` of large source | Single-pass downscale from 4000→500 yields aliasing | Multi-pass downscale or `pica` library |
| `createImageBitmap` | Default premultiplies alpha and converts color space | Pass `{premultiplyAlpha: 'none', colorSpaceConversion: 'none', imageOrientation: 'from-image'}` |
| `OffscreenCanvas` | Assumed available everywhere | Safari got `OffscreenCanvas` only recently; feature-detect and fall back to main-thread canvas |
| File System Access API (for streaming ZIP) | Assumed available | Chromium-only; Firefox/Safari need fallback to in-memory blob |
| `localStorage` | Used for image blobs | 5-10MB quota; use IndexedDB for blobs |
| `URL.createObjectURL` | Not revoked | Memory leak; always `URL.revokeObjectURL` after use |

## Performance Traps

| Trap | Symptoms | Prevention | When It Breaks |
|------|----------|------------|----------------|
| Re-decode background on every composite | Batch is 10× slower than necessary | Decode once into ImageBitmap cache | Always; especially batch >5 products |
| Full-res live preview during drag | Janky drag, fan spins | Cache low-res drag preview (~800px) | Source PNGs >2000px |
| All 10 previews repaint on every drag tick | Multi-second lag per drag | Only repaint the actively-edited canvas; defer others to drag-end | Anytime grid is shown |
| Parallel batch via Promise.all | OOM crash | Sequential processing, free buffers between products | Batch >20 products on 8GB RAM machines |
| Holding canvases for thumbnails after composite | Memory grows linearly with batch size | Encode to PNG blob, drop the canvas | Batch >30 products |
| Re-running entire batch when only emblem toggle changed | Feels punishingly slow | Cache emblem-off composites; layer emblem in a second pass | Batch >10 products |

## Security Mistakes

| Mistake | Risk | Prevention |
|---------|------|------------|
| Trusting filename extension over content | XSS via SVG-disguised-as-PNG; corrupted batch output | Magic-byte sniff; reject anything not PNG |
| Rendering user-uploaded SVG as background | SVG can contain `<script>`; XSS in same origin | Disallow SVG entirely or rasterize via `<img>` (which doesn't execute scripts) before drawing |
| Echoing original filename into DOM without escaping | XSS if filename contains HTML | Always `textContent`, never `innerHTML` |
| Storing presets in localStorage without size limit | Quota DoS / lost data | Cap preset count; warn on quota approach |
| Reading EXIF without sanitization | EXIF can contain malformed data; some parsers had RCE | Use a maintained library (`exifr`); only read orientation field |

## UX Pitfalls

| Pitfall | User Impact | Better Approach |
|---------|-------------|-----------------|
| No undo/redo on drag/resize | Single misclick destroys 5 minutes of fine-tuning | Maintain a 50-step undo stack of preset states; Ctrl+Z works |
| Preset save is implicit (auto-saves on every drag) | User can't "experiment" without committing | Two modes: "edit draft" (autosave to draft slot) vs "save preset" (explicit commit) |
| No way to copy preset between sizes | User redoes same setup 10 times | "Copy to other sizes" button; "use this scale for all sizes" |
| No diff between current preset and last-saved | User can't tell what they changed | Show "modified" indicator; allow "revert to saved" |
| 10-up preview at small size with no zoom | User can't see if product is centered correctly | Click-to-zoom on each preview; or hover for full-size |
| Batch progress shows total only, not per-product | "Is product 47 the slow one or the broken one?" | Per-product status: queued / processing / done / failed |
| No "regenerate one product" affordance | Fixing one bad output requires re-running entire batch | Per-product re-run button after batch |
| Drag UI uses tiny 8px handles | Fat-finger misses on trackpad | Min 16px hit-target with 8px visual handle |
| Drop zone accepts files but no visual feedback during drag-over | User wonders if drop registered | Strong drop-zone highlight; "release to upload" text |

## "Looks Done But Isn't" Checklist

- [ ] **Preset save:** Auto-save fires on drag-end — verify it triggers on keyboard nudge, numeric input, AND drag.
- [ ] **Batch:** Renders correctly for first product — verify with at least 3 products of *different* intrinsic dimensions/aspect ratios.
- [ ] **ZIP filenames:** ASCII works — verify with Korean/Japanese/Chinese product names on Windows + macOS.
- [ ] **Transparency:** PNG output has alpha — verify by opening in Photoshop and checking alpha channel exists, not just visible-on-background.
- [ ] **Color fidelity:** Output looks right on monitor — verify by sampling specific pixel hex values vs source; check on a wide-gamut display too.
- [ ] **Persistence:** Presets survive reload — verify across browser close/reopen, not just F5.
- [ ] **Memory:** Batch of 5 works — verify batch of 50 doesn't crash; check memory profile.
- [ ] **Progress UI:** Updates during batch — verify it doesn't just jump 0→100% at end; main thread is responsive (you can scroll the page).
- [ ] **Partial failure:** Happy path works — verify deliberately corrupting one input still produces ZIP of the rest with manifest.
- [ ] **Drag threshold:** Drag works — verify clicking-without-dragging doesn't move the product even 1 pixel.
- [ ] **Emblem off→on:** Output changes — verify previous emblem-off ZIP and new emblem-on ZIP have distinct filenames/manifest so user can tell them apart.
- [ ] **EXIF:** Upload preview is correct — verify JPEG-with-rotation scenario; output should match the preview the user saw.
- [ ] **Anti-alias quality:** Looks acceptable on a square product — verify with text/fine-detail products at 4000px → 550px downscale.
- [ ] **Off-canvas placement:** Product visible in editor — verify saving a preset with product mostly off-canvas warns the user.

## Recovery Strategies

| Pitfall | Recovery Cost | Recovery Steps |
|---------|---------------|----------------|
| Pixel-coord presets shipped (Pitfall 1) | HIGH | Write migration: re-derive normalized coords from old data using assumed reference product dimensions; flag every preset as "needs review"; show diff vs new render before commit |
| Lost presets (no persistence) | MEDIUM | Add IndexedDB layer; ship Export/Import for users to recover from filesystem backups |
| Memory blow-up in production | MEDIUM | Add hard batch cap; ship streaming ZIP; sequentialize loop |
| Color shift detected post-launch | MEDIUM | Document required source PNG profile (sRGB); offer ICC-stripping pre-flight |
| EXIF rotation issues | LOW | Add `imageOrientation: 'from-image'` to bitmap creation; reprocess affected uploads |
| Filename Unicode breakage | LOW | Swap ZIP library; old ZIPs unaffected (already extracted) |
| Spec change breaks presets (Pitfall 12) | MEDIUM | If schema version exists: write migration. If not: prompt user to re-record presets; keep old data as backup |

## Pitfall-to-Phase Mapping

| Pitfall | Prevention Phase | Verification |
|---------|------------------|--------------|
| 1: Pixel-coord presets | Foundation (data model) | Unit test: same preset applied to two PNGs of different aspect ratios produces visually consistent placement |
| 2: Anchor ambiguity | Foundation (data model) | Doc comment in coord types; debug overlay shows anchor crosshair |
| 3: Drag re-composite lag | Drag UI | Performance test: drag at 60fps on 4000px source; frame time <16ms |
| 4: Batch memory blow-up | Batch processing | Memory profile during 50-product batch stays bounded |
| 5: Partial failure | Batch processing | Integration test: corrupt one input, verify ZIP contains other 49 + manifest |
| 6: Lost presets on reload | Preset management (early) | E2E test: configure presets, reload, verify state |
| 7: Filename collisions / Unicode | Output / ZIP | Test with Korean filenames + duplicate names; extract on Windows |
| 8: Color / alpha shift | Image pipeline | Visual diff vs Photoshop reference on a known test set |
| 9: EXIF rotation | Image pipeline (input) | Test JPEG with EXIF orientation=6 (rotate 90°) |
| 10: Drag UX issues | Drag UI | Manual UX testing; numeric input fallback always present |
| 11: Boundary clamping | Drag UI | Soft-clamp warning when product center off-canvas |
| 12: Spec drift | Foundation (schema versioning) | Background content hash stored in preset; mismatch warning |
| 13: Emblem invalidation | Output / ZIP | Manifest in ZIP; descriptive ZIP filename with config hash |
| 14: Anti-alias on downscale | Image pipeline | Visual diff at >2x downscale; integrate `pica` or multi-pass |
| 15: Progress feedback | Batch processing | Web Worker for compositing; per-product progress events |
| 16: Input validation | Upload / input | Magic-byte check; alpha-channel sanity check; checkerboard preview |

## Sources

- HTML Living Standard — Canvas 2D specification (sRGB-only behavior, premultiplied alpha semantics)
- MDN: `createImageBitmap` options (`premultiplyAlpha`, `colorSpaceConversion`, `imageOrientation`) — current as of 2026 browser releases
- pica library README and benchmarks — multi-pass / Lanczos downscaling rationale
- fflate, client-zip documentation — UTF-8 ZIP filename flag handling
- Common WYSIWYG editor post-mortems (Figma, Canva engineering blogs) — drag threshold, anchor systems, undo stack patterns
- IndexedDB vs localStorage quota documentation (web.dev) — large-blob persistence
- OffscreenCanvas browser support (caniuse) — Safari adoption timeline
- Personal experience / domain knowledge: image-compositing pipelines, batch processing patterns, ZIP output conventions

---
*Pitfalls research for: web-based product thumbnail generator (preset-driven batch compositor)*
*Researched: 2026-05-10*
