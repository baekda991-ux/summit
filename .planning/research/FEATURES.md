# Feature Research

**Domain:** Internal product thumbnail / image batch composition tool
**Researched:** 2026-05-10
**Confidence:** HIGH (use case is narrow and well-specified in PROJECT.md; conclusions are grounded in the specific workflow rather than generic image-tool surveys)

## Scope Note

This is **not** a generic image editor. It is a deterministic composition pipeline:

```
transparent product PNG  +  10 background templates  +  per-spec preset (x, y, scale)  [+ optional emblem]
                                                  ↓
                                         10 PNGs / product, zipped
```

Every feature below is judged against one question: **does it shorten the loop from "I have a product cutout" to "I have 10 spec-correct thumbnails on disk" while keeping placement consistent across products?** Anything that doesn't directly serve that loop is suspect.

## Feature Landscape

### Table Stakes (Users Expect These — Missing = Workflow Breaks)

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| Drag-and-drop upload of transparent PNG | Direct from Finder/Explorer is the muscle memory; clicking "browse" every time kills batch flow | S | Use HTML5 drag/drop on a large dropzone; accept `.png` only, validate alpha channel exists (warn if not) |
| Multi-file upload (select N PNGs at once) | Core promise is batch over many products; single-file forces N round-trips | S | `<input multiple>` + drop multiple. Each file = one "product" downstream |
| Per-spec live preview with the actual background composited | Without seeing the result on the real bg template, the user can't tell if scale/position is right; placeholder boxes are useless because logo/gray variants change perceived placement | M | Render preview client-side on Canvas at reduced resolution for speed; full-res only at export |
| Drag-to-move + handle-to-scale on the product layer inside each spec preview | This is THE preset editor; described as the core UX in PROJECT.md | M | Need: drag whole layer, corner handles for proportional scale, numeric x/y/scale fields as fallback. Aspect-ratio-locked scaling only (no skew) |
| Save preset per spec (the 10 specs) | Without saving, every product re-does the work — kills the entire value prop | S | Persist to localStorage (v1) or server. Each spec has its own (x, y, scale) for product, plus same for emblem |
| Apply saved preset to every uploaded product automatically | "Set once, apply forever" is the core value | S | After preset is set, new uploads go straight to "ready to render" without per-product placement |
| Render all 10 specs at full resolution server-side or in a worker | Canvas at 1000×1000 × 10 specs × N products on main thread will jank the UI | M | Use Web Worker + OffscreenCanvas, OR server-side Sharp/Pillow. Decision belongs in STACK.md, but the *feature* is non-negotiable |
| ZIP download with per-product folder structure | Users will run this for many products; flat dump of `product1_1000.png ... productN_640.png` is unusable | S | `JSZip` client-side or server stream. Structure: `ProductA/{1000_logo.png, 1000_nologo.png, ...}`, `ProductB/{...}` |
| Batch progress indicator (X of N products done) | Without it, user can't tell if it's working or hung — they'll cancel and lose work | S | Per-product progress + per-spec sub-progress; rough ETA fine, exact not needed |
| Background template management — upload/replace the 10 bg images | Templates change (seasonal logo refresh, gray bg tweaks). Hardcoding requires a redeploy each time | M | Slot-based: 10 named slots, each has dimensions enforced. Replace = re-upload, validate dimensions match the slot's spec |
| Result preview before download | "Generate 200 thumbnails then notice the preset was wrong" is a disaster; need a glance-check | S | Grid view of all generated thumbs with click-to-zoom; especially the first product after preset change |
| Emblem on/off toggle per render run | PROJECT.md: "엠블럼은 항상 붙는 것이 아니라 상품/시즌에 따라 선택적" | S | Single global toggle for the batch run is sufficient; per-product toggle is overkill for v1 |
| Emblem position/scale preset per spec | Same logic as product preset; emblem placement must be consistent across products | S | Reuse the product preset editor with a layer toggle |
| Reset / undo for preset editing | Drag-to-position is fiddly; one bad drag without undo means re-eyeballing | S | Per-spec "reset to default" + simple undo stack (last 10 actions) within the editor |
| Filename pattern that encodes spec + variant | Downstream upload to ecommerce/CMS needs predictable names; `image (1).png` is hostile | S | Pattern like `{productName}_{size}_{variant}.png` (e.g. `shoeA_1000_logo.png`). Product name from uploaded filename stem |

### Differentiators (Notably Better Than Photoshop-by-Hand)

| Feature | Value Proposition | Complexity | Notes |
|---------|-------------------|------------|-------|
| Side-by-side / unified canvas showing all 10 specs at once during preset editing | Photoshop forces you to flip between 10 docs to check consistency. A single grid view of all 10 specs live-updating as you tweak one is the killer feature | M | Grid layout, each tile is a live preview. Drag in tile A updates tile A only, but the grid lets you eyeball "is the product visually consistent across sizes?" at a glance |
| "Apply scale ratio to all specs proportionally" helper | If you nudge product 10% bigger in the 1000² spec, you often want the same proportional bump in 700² and 550². One click vs 10 manual drags | S | Optional button: "scale all specs by current spec's relative ratio." Easy to undo if wrong |
| Snap-to-center (horizontal, vertical, both) | Most product thumbs are centered; clicking snap is faster than pixel-hunting with the mouse | S | Show alignment guides while dragging; snap when within ~5px of center axes |
| Bounding-box / safe-area overlay during preset editing | Bg templates often have logo zones, text zones, edge bleed. Overlay shows "don't put product here" zones the user defined per template | M | Per-template safe-area annotation, displayed as semi-transparent guide during editing only |
| Re-generate with new emblem without re-uploading products | Common ecommerce flow: same products, swap "NEW" emblem for "SALE" emblem. Re-uploading 200 product PNGs is friction | M | Requires server-side or IndexedDB persistence of last batch's products. Show "Last batch: 47 products. Re-generate with new emblem?" |
| Named preset sets ("Default", "Seasonal Sale", "Holiday") | Different campaigns may want different placement/scale rules. Switching between named sets beats re-editing | S | Preset set = full snapshot of all 10 spec configs + emblem configs. Save/load/duplicate by name |
| Per-product position override (escape hatch) | 95% of products fit the global preset; some (very tall, very wide) need a one-off nudge. Without this, those products fall back to Photoshop | M | Per-product override flag; defaults to global preset, can be edited inline in the result preview. Marks product as "customized" so re-runs preserve override |
| "Recompose last batch" / job history | Even just the last 1–3 batches saved means quick re-runs without re-upload | M | Server-side or IndexedDB. Don't keep forever — 7-day TTL avoids becoming asset storage |
| Paste image from clipboard | Designer's workflow: "remove bg in tool X → copy → paste here." Faster than save-to-disk-then-upload | S | `navigator.clipboard.read()` for image blobs. Treat as single-product upload |
| Drop a folder (recursive) | Users organize products in folders. Letting them drop the parent is faster than ⌘A inside it | S | `webkitGetAsEntry()` for directory drop; flatten or preserve folder = product-group hierarchy |
| Validate transparent-bg input (warn on non-transparent) | If user accidentally uploads a JPG or pre-bg'd PNG, every output looks broken. Catch at upload | S | Sample alpha channel; if >95% opaque pixels at edge, warn "this image may not be a cutout — proceed?" |
| Output format choice (PNG vs JPG vs WebP) per spec | Some specs may go to channels that prefer JPG for filesize. Per-spec choice avoids a separate conversion step | M | Default PNG; allow JPG (with white matte) or WebP per spec slot. Quality slider for lossy formats |
| Quick "regenerate single spec" inside result preview | If only the 686×412 looks off after a batch, regenerate that one spec across all products without re-doing the other 9 | M | Requires per-spec rendering pipeline (which we have anyway) and per-spec selection in the regenerate UI |

### Anti-Features (Deliberately NOT Build — Feature-Creep Traps)

| Feature | Why Requested | Why Problematic | Alternative |
|---------|---------------|-----------------|-------------|
| Background removal / auto-cutout | "While we're here, remove backgrounds too" | Whole different problem domain (model selection, edge quality, hair/transparency); already explicitly Out of Scope in PROJECT.md; will eat the entire roadmap | Stay focused; users bring cutouts. Recommend a specific tool (remove.bg, Photoshop) in the upload UI helper text |
| Generic image editor (filters, color correction, brightness, crop) | "Just one little adjustment knob" | Becomes a Photoshop-lite forever-project; every adjustment is a settings + preview + preset surface | Adjustments belong upstream (in Photoshop); thumbnail tool composites pre-finished assets only |
| Free-form rotation of product layer | "What if we want it tilted 15°?" | Real product thumbs are almost always axis-aligned; rotation invites perspective issues, anti-aliasing artifacts, scale-rotation interaction bugs in the preset editor; doubles the preset-editor complexity | If a tilted variant is needed, user pre-rotates the cutout in Photoshop |
| Text overlay / caption / "NEW" stickers as text | "Add product name as text on the thumb" | Typography is a deep rabbit hole (fonts, kerning, multi-line, languages); collides with bg-template-includes-everything design choice | Text-as-image emblem path covers the case (designer makes the "NEW" graphic, uploads as emblem) |
| Free-positioning logos / multiple logo layers | "Move the logo per product" | Explicit Out of Scope: logo is baked into bg template. Re-introducing logo-as-layer destroys the "logo-included template" simplicity | Maintain logo / no-logo template variants as separate slots (already the design) |
| Cloud asset library / DAM features | "Save all our product photos here" | Becomes a storage problem with permissions, search, versioning; competes with proper DAMs | Tool stays stateless-ish; products uploaded per batch, optional short-TTL recompose cache only |
| Multi-user collaboration / comments / approval workflow | "Designer drafts, manager approves" | PROJECT.md: single-user assumed for v1. Approval flow needs auth, roles, notifications, audit log — entire app's worth of work | Export ZIP, share via existing tools (Slack, Drive). Revisit only after v1 validates |
| AI-suggested placement ("smart fit") | "Auto-place the product optimally" | Ill-defined optimization (centered? rule-of-thirds? spec-dependent?); hides the deterministic-preset value prop; non-determinism breaks the "same input → same output" guarantee | The preset IS the smart fit. Set once by a human, applied forever |
| Animated thumbnails / GIF / video output | "What if we exported MP4 too?" | Different rendering pipeline, codecs, scope explosion | Out of scope; keep static raster output |
| Per-product custom backgrounds | "This product needs a different bg" | Defeats the 10-fixed-spec design; if backgrounds aren't fixed, presets can't be fixed either | If a product needs a different bg, that's a different campaign — use a different named preset set, not per-product bgs |
| "Real-time" cloud sync of presets across devices | "I want my presets on my laptop too" | Requires accounts, sync conflict resolution, auth — Out of Scope per PROJECT.md | localStorage export/import as JSON file (manual sync) is fine for v1 |
| Photoshop-style layer system (groups, blend modes, masks) | "Just add layer support" | Recreates Photoshop; the whole point is to NOT be Photoshop | Two layers exist (product, emblem); both fixed in role; no need for general layer system |
| In-browser bg-template designer | "Let me design new bg templates here too" | Different tool; templates come from designers in proper tools | Templates are uploaded assets; tool composites only |

## Feature Dependencies

```
Multi-file upload ──┐
                    ├──> Batch processing pipeline
Drag-drop upload ───┘            │
                                 ├──> Progress indicator
                                 ├──> ZIP packaging
                                 └──> Result preview grid

Background template management
        │
        └──> Per-spec live preview ──> Preset editor (drag/scale)
                                              │
                                              ├──> Save preset (per spec)
                                              ├──> Reset / undo
                                              ├──> Snap-to-center (enhances)
                                              └──> Safe-area overlay (enhances)

Save preset ──> Apply to all products ──> Batch render ──> ZIP download

Emblem upload ──> Emblem preset editor ──┐
                                          ├──> Render with emblem on/off
Product preset editor ────────────────────┘

Named preset sets ──requires──> Save preset
Per-product override ──requires──> Apply preset to product (and break-glass on top)
Recompose last batch ──requires──> Persist last batch (server or IndexedDB)
Re-generate with new emblem ──requires──> Recompose last batch + emblem swap

Background removal ──CONFLICTS──> Out of Scope (PROJECT.md)
Free rotation ──CONFLICTS──> Preset editor simplicity
Per-product custom bg ──CONFLICTS──> Fixed-10-spec preset model
```

### Dependency Notes

- **Preset editor requires per-spec live preview:** You can't drag-position against an abstract box; you drag against the real bg image to see whether the product clears the logo zone, sits on the bg's visual baseline, etc.
- **Apply preset to all products requires save preset:** Trivially true, but listed because v1 must persist presets across page reloads (localStorage minimum) — not just in-memory.
- **Re-generate with new emblem requires recompose-last-batch:** Without server-side or IndexedDB caching of the last upload, "swap emblem and re-run" forces re-upload of every product PNG.
- **Per-product override conflicts with named preset sets if not designed carefully:** Need clear precedence — override > active preset set > defaults. Document this UI contract early.
- **ZIP packaging size limits:** Browser ZIP (JSZip) can struggle past ~500MB; for large batches the renderer should offer streaming download or split ZIPs. Belongs in ARCHITECTURE.md, but FEATURES.md should be aware.

## MVP Definition

### Launch With (v1)

The cut: every Table Stakes item, plus the minimum differentiators that make the tool feel meaningfully better than Photoshop-by-hand.

- [ ] Multi-file drag-drop upload of transparent PNGs — **core ingest**
- [ ] 10 background template slots, uploadable/replaceable — **bg management**
- [ ] Per-spec preset editor (drag-position + scale handles + numeric inputs) — **the core UX**
- [ ] Live preview per spec showing real bg + product composite — **see what you're setting**
- [ ] Save preset per spec (localStorage persistence) — **core value: set once**
- [ ] Apply preset automatically to all uploaded products — **core value: apply forever**
- [ ] Optional emblem upload + per-spec emblem preset + on/off toggle — **PROJECT.md required**
- [ ] Batch render across N products × 10 specs with progress indicator — **batch promise**
- [ ] Result preview grid (click to zoom) — **catch preset errors before download**
- [ ] ZIP download with `{product}/{size}_{variant}.png` structure — **delivery**
- [ ] Reset / undo within preset editor — **basic editor sanity**
- [ ] Filename pattern with spec + variant encoded — **downstream usability**
- [ ] Snap-to-center alignment guides — **cheap, big UX win on common case**
- [ ] All-10-specs grid view during preset editing — **the killer differentiator vs Photoshop**

### Add After Validation (v1.x)

- [ ] Named preset sets (Default / Seasonal / Sale) — **trigger: user asks for second preset config**
- [ ] Re-generate with new emblem (last-batch persistence) — **trigger: emblem swap requested ≥3 times**
- [ ] Paste-from-clipboard upload — **trigger: any user mentions designer copy-paste flow**
- [ ] Folder drop with recursive flatten — **trigger: batch sizes >50 in regular use**
- [ ] Per-product position override — **trigger: first "this one product doesn't fit" complaint**
- [ ] Output format per spec (JPG/WebP) — **trigger: explicit downstream channel requirement**
- [ ] Recompose last batch (history of 1–3) — **trigger: re-run requests across configs**
- [ ] Bounding box / safe-area overlay — **trigger: bg-template logo collisions reported**

### Future Consideration (v2+)

- [ ] Multi-user / preset sharing — **defer until single-user validated and team adoption demanded**
- [ ] Approval workflow — **defer until team usage confirmed**
- [ ] JSON export/import of preset sets — **defer; localStorage manual edit is fine for one user**
- [ ] Quick "regenerate single spec across all products" — **defer; full re-run is fast enough at v1 batch sizes**

## Feature Prioritization Matrix

| Feature | User Value | Implementation Cost | Priority |
|---------|------------|---------------------|----------|
| Multi-file drag-drop upload | HIGH | LOW | P1 |
| 10 bg template slots (upload/replace) | HIGH | MEDIUM | P1 |
| Preset editor (drag + scale) | HIGH | MEDIUM | P1 |
| Per-spec live preview | HIGH | MEDIUM | P1 |
| Save / apply preset | HIGH | LOW | P1 |
| Emblem upload + preset + toggle | HIGH | LOW | P1 |
| Batch render + progress | HIGH | MEDIUM | P1 |
| Result preview grid | HIGH | LOW | P1 |
| ZIP with folder structure | HIGH | LOW | P1 |
| Reset / undo in editor | MEDIUM | LOW | P1 |
| Filename pattern | MEDIUM | LOW | P1 |
| Snap-to-center | MEDIUM | LOW | P1 |
| All-10-specs grid view | HIGH | MEDIUM | P1 |
| Named preset sets | MEDIUM | LOW | P2 |
| Re-generate with new emblem | MEDIUM | MEDIUM | P2 |
| Paste from clipboard | MEDIUM | LOW | P2 |
| Folder drop | MEDIUM | LOW | P2 |
| Per-product override | MEDIUM | MEDIUM | P2 |
| Output format per spec | MEDIUM | MEDIUM | P2 |
| Recompose last batch | MEDIUM | MEDIUM | P2 |
| Safe-area overlay | LOW | MEDIUM | P3 |
| Regenerate single spec | LOW | MEDIUM | P3 |
| Validate transparent input | LOW | LOW | P2 |

**Priority key:**
- P1: Must have for v1 launch — without it the workflow is broken or no better than Photoshop
- P2: Should add once v1 is in use and friction points surface
- P3: Nice to have; defer indefinitely unless explicitly demanded

## Comparison to Adjacent Tools

| Feature | Photoshop (manual) | Bannerbear / Placid (templated image API) | Bulk Image Resizer | Our Approach |
|---------|--------------------|-------------------------------------------|--------------------|--------------|
| Per-spec preset (set once, apply forever) | None — manual every time | Yes, but template-driven and dev-oriented | No — only resize, not compose | **Yes, drag-UI, no-code** |
| Real bg-on-product live preview | Yes, but per-doc | Yes, but rigid template fields | No | **Yes, 10-spec grid** |
| Batch over many products | Actions/Scripts (steep learning curve) | Yes via API | Yes for resize only | **Yes, drag-and-drop UI** |
| ZIP folder-structured output | Manual | API-driven | Sometimes | **Yes, default** |
| Background removal | Yes | No | No | **No (deliberate)** |
| Account / cloud / multi-user | N/A | Yes (SaaS) | Sometimes | **No (deliberate, v1 single-user)** |
| Custom typography / text layers | Full Photoshop | Yes | No | **No (deliberate)** |
| Free rotation | Yes | Yes | No | **No (deliberate)** |

The tool's defensible position: **template-API power without the API**, scoped to a fixed 10-spec workflow, no learning curve, no account.

## Sources

- `.planning/PROJECT.md` — primary source for scope, constraints, out-of-scope items, and core value
- General domain knowledge of templated image generation tools (Bannerbear, Placid, Glorify), batch resizers, and Photoshop action/script workflows used as comparative anchors (MEDIUM confidence — competitors not deeply re-surveyed; conclusions cross-checked against the PROJECT.md scope rather than each tool's current feature list)

---
*Feature research for: web-based product thumbnail batch generator*
*Researched: 2026-05-10*
