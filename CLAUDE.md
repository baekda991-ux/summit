<!-- GSD:project-start source:PROJECT.md -->
## Project

**Product Thumbnail Generator**

제품 누끼 이미지 한 장을 업로드하면 미리 정의된 10개 규격의 썸네일을 일괄 생성해주는 웹 도구입니다. 각 규격마다 바탕이미지 위에 제품을 배치하고, 선택적으로 엠블럼을 합성하여 ZIP으로 한 번에 내려받게 합니다. 자체 상품 운영자 / 디자이너가 반복 썸네일 작업을 줄이는 것이 목적입니다.

**Core Value:** **한 장의 누끼 → 10규격 썸네일 ZIP을, 규격별 위치/크기 프리셋대로 일관되게 자동 생성한다.**

여기서 "일관됨"이 핵심입니다 — 규격마다 제품 크기/위치가 한 번 설정되면 모든 후속 제품에 동일하게 적용되어, 매번 손으로 맞추는 작업이 사라져야 합니다.

### Constraints

- **Form Factor**: 웹앱 — 어디서나 접근, 브라우저에서 즉시 작업
- **Output Format**: PNG (투명 채널이 필요 없으면 JPG 옵션 추후 검토)
- **Performance**: 한 제품 10장 생성이 수 초 안에 끝나야 일괄 작업이 쾌적함
- **Image Library**: 서버사이드 이미지 처리 (Sharp/Pillow 등) 또는 클라이언트사이드(Canvas) 중 선택 필요 — 연구 단계에서 결정
<!-- GSD:project-end -->

<!-- GSD:stack-start source:research/STACK.md -->
## Technology Stack

## Headline Recommendation
## The Two Big Architectural Decisions
### Decision 1: Server-side compositing (Sharp), not client-side Canvas
| Factor | Sharp (server) | Canvas (client) |
|--------|----------------|-----------------|
| Pixel-exact PNG output | Deterministic, libvips-based | Browser-dependent (subpixel rendering, color profile differences across Chrome/Safari/Firefox) |
| Throughput for 10×N batch | ~5–15 MB RAM regardless of input size; libvips streams; 4–5x faster than ImageMagick | Main-thread bound unless OffscreenCanvas + worker pool; browser tab can OOM on a 50-product batch (50 × 10 × ~3MB decoded ≈ 1.5GB working set) |
| Color/ICC fidelity | Sharp preserves embedded ICC profiles correctly | Canvas drops/normalizes color profiles inconsistently |
| User UX during batch | Browser stays responsive; can show progress | Browser tab freezes or becomes sluggish; risk of "Aw, snap" on large batches |
| Reproducibility | Same input → byte-identical output forever | Output drifts as browser engines change |
- **Browser** (Konva): live preview at native size or downscaled, drag/scale handles for setting up presets — interactive but never the final render
- **Server** (Sharp): receives `{templateId, productImage, productPreset, emblemImage?, emblemPreset?}` and returns the final PNG, deterministic and identical to the preview
### Decision 2: Use a single full-stack framework (Next.js), not separate FE+BE
## Recommended Stack
### Core Technologies
| Technology | Version | Purpose | Why Recommended |
|------------|---------|---------|-----------------|
| Next.js (App Router) | 16.2.x | Full-stack web framework (UI + API routes for compositing) | Single project, single deploy. Route Handlers run Node natively → Sharp works out of the box. App Router's Server Actions cleanly handle file uploads. Next.js 16 is the current stable as of May 2026. |
| React | 19.2.x | UI runtime | Bundled with Next 16; required peer for react-konva 19.x. |
| TypeScript | 5.7+ | Type safety across client/server preset shapes | Preset shape (position, scale, anchor, size) is shared between Konva preview and Sharp renderer — TS catches drift between them. |
| Sharp | 0.34.x (stable) | Server-side image compositing, resizing, PNG export | Wraps libvips. 4–5x faster than ImageMagick. First-class `composite()` API with blend modes including `over` for alpha. Streaming, low-memory. Industry standard for Node image work. Prebuilt binaries — no native build pain. |
| react-konva | 19.2.x | In-browser preview canvas with drag/transform handles | Most-downloaded React canvas lib (367 dependent projects). Built-in `<Transformer>` gives drag + resize + rotate handles for free. Layered canvas keeps static template separate from interactive product/emblem — minimal redraw cost. |
| Konva | 10.x | Canvas engine under react-konva | Peer dep. |
| fflate | 0.8.x | ZIP generation | 6–25x faster than JSZip; supports streaming + Web Workers; ~8KB. JSZip blocks the main thread, fflate doesn't. We generate ZIP server-side, but fflate works in both contexts so we keep one mental model if we ever stream to client. |
| better-sqlite3 | 11.x | Preset persistence (per-template position/scale presets, template metadata) | Synchronous, embedded, zero ops. Single file on disk. For a single-user tool a Postgres install is overkill. SQLite handles thousands of presets effortlessly. |
### Supporting Libraries
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| Zustand | 5.0.x | Client state for the preset editor (current template, current preset, dirty flag) | Lightweight (no Provider boilerplate). Preset editor has ~5 pieces of state — Redux/Jotai overkill. |
| Tailwind CSS | 4.x | Styling | Default Next 16 styling story. Internal tool — speed of iteration > design system purity. |
| shadcn/ui | latest | Pre-built accessible primitives (Dialog, Slider, Tabs) | Copy-in components, no runtime cost. Sliders for fine-tuning scale, dialogs for template management. |
| react-dropzone | 14.x | Drag-and-drop file upload (cutouts, templates, emblems) | Battle-tested; handles folder uploads (`webkitdirectory`) which the requirements need for batch. |
| sharp + sharp-ico/png-related plugins | — | (None needed) | Sharp's built-in composite + resize covers everything in scope. |
| zod | 3.x | Validate preset JSON shape at API boundaries | Cheap insurance — preset shape mismatches between editor and renderer are the #1 silent bug class for this kind of tool. |
### Development Tools
| Tool | Purpose | Notes |
|------|---------|-------|
| pnpm | Package manager | Fast, disk-efficient. Sharp's binaries play nicely with pnpm 9+. |
| Biome (or ESLint+Prettier) | Lint + format | Biome is faster and one tool; either is fine for solo work. |
| Vitest | Unit tests for the renderer (deterministic pixel snapshot of "preset + cutout → PNG") | Critical: pixel snapshot test of the compositor catches preset regressions. |
| Docker | Reproducible deploy (Sharp's libvips lives in the image) | The official `node:22-slim` base image works; Sharp installs prebuilt binary. |
## Installation
# Scaffold
# Compositing + canvas + zip
# UI primitives
# Dev
## Alternatives Considered
| Recommended | Alternative | When to Use Alternative |
|-------------|-------------|-------------------------|
| Next.js 16 | SvelteKit 2.x | If you want 30–50% smaller bundle and prefer Svelte's reactivity model. For an internal tool that loads once per session, bundle size barely matters — pick Next for the larger ecosystem (react-konva, shadcn, react-dropzone all just work). |
| Next.js 16 | FastAPI (Py) + React (Vite) | Only if your team is Python-native and prefers Pillow over Sharp. Pillow is fine but ~2–3x slower than Sharp/libvips and adds a second runtime to deploy. Not worth it here. |
| Next.js 16 | Remix / React Router 7 | Equivalent quality. Pick based on team familiarity. Next has bigger ecosystem; RR7 is leaner. |
| Sharp | @napi-rs/canvas (node-canvas successor) | If you needed Cairo-style 2D drawing API on the server (paths, text rendering). For pure composite-and-resize, Sharp is faster and simpler. |
| Sharp | Pillow (Python) | If the team is already Python. Sharp wins on speed and deployment simplicity in a JS stack. |
| react-konva | Fabric.js | Fabric is more "design tool" oriented (object model, serialization). Konva is leaner for "place + transform + preview" use cases. Fabric's React integration is also less polished. |
| react-konva | react-moveable | Moveable transforms DOM elements (not canvas). Workable, but you'd render the template as `<img>` and overlay positioned divs — fine for preview, but you'd still need Sharp for the real render. Konva keeps preview and renderer conceptually closer (both are pixel-space). |
| react-konva | react-rnd | Too basic — only drag+resize on rectangles, no rotation, no canvas-coordinate math helpers. |
| fflate (server) | archiver (Node stdlib-style) | Archiver is fine and battle-tested. fflate is faster and works in both Node and browser if we ever move ZIP to the client for streaming downloads. Pick archiver if you want zero new deps and the team already knows it. |
| SQLite (better-sqlite3) | Postgres | Use Postgres only if you need multi-user or eventual cloud-hosted SaaS. For a single-user internal tool, SQLite eliminates an entire infrastructure tier. |
| SQLite | localStorage only | Tempting, but presets are operational data — losing them on a browser cache clear is a real cost. SQLite is one file on disk, trivially backed up, survives browser state. Use localStorage only as a draft cache for unsaved edits. |
| Self-host (Docker on a small VPS) | Vercel | Vercel's serverless functions have a 4.5MB request body limit by default, and a 10s/60s/300s timeout depending on plan. Batch compositing + ZIP can blow both. Self-host or Fly.io gives you a long-running Node process and predictable filesystem semantics for caching templates. |
## What NOT to Use
| Avoid | Why | Use Instead |
|-------|-----|-------------|
| JSZip | Blocks the main thread; 6–25x slower than fflate; abandoned-ish — Stuk/jszip has open perf issues from years ago. | fflate, or `archiver` server-side. |
| Pure client-side Canvas API for final renders | Output drifts across browsers, OOMs on large batches, no ICC color management, no deterministic PNG bytes. Fine for preview only. | Sharp on server for finals; Konva on client for preview. |
| ImageMagick (gm, imagemagick npm wrappers) | 4–5x slower than Sharp; spawns subprocesses; harder to deploy (binary not bundled). | Sharp. |
| Vercel for deploy | Serverless cold starts + body size limits + execution timeout will bite during batch operations. | Self-host on a $5 VPS, or Fly.io with a small persistent VM, or Railway. |
| node-canvas (the original `canvas` package) | Cairo native build is fragile across platforms; slower than Sharp for composite ops. | Sharp; @napi-rs/canvas only if you need a true 2D drawing API. |
| Postgres for v1 | Adds a managed-DB dependency for data that fits in a 50KB JSON file. | SQLite via better-sqlite3. |
| Redux Toolkit | Massive overkill for ~5 pieces of editor state. | Zustand, or plain React useState. |
| Fabric.js | Heavier than Konva, weaker React story, and we don't need its serialization model (we have our own preset schema). | react-konva. |
## Stack Patterns by Variant
- Compositing on the client via OffscreenCanvas in a Web Worker is viable
- Skips the server entirely; ZIP in-browser via fflate
- Trade-off: still has browser color/output non-determinism — only do this if pixel-exact output across machines isn't a hard requirement
- Swap SQLite → Postgres
- Add object storage (S3/R2) for templates and rendered outputs
- Move Sharp work to a dedicated worker queue (BullMQ + Redis) so the web tier stays snappy
- Add auth (Clerk or Better Auth)
- Move from synchronous request → background job pattern
- Render each thumbnail in parallel using a worker pool (Sharp is happy to run N=cpu_count concurrently)
- Stream the ZIP back as it's built, rather than buffering then downloading
- FastAPI + Pillow-SIMD on the backend
- Vite + React + react-konva on the frontend
- Same architectural shape, ~2x slower compositing, +1 runtime to deploy
## Version Compatibility
| Package A | Compatible With | Notes |
|-----------|-----------------|-------|
| react-konva@19.x | react@19.x | Major version pinned to React; do not mix react@18 with react-konva@19. |
| sharp@0.34.x | Node 18.17+, 20.x, 22.x | Prebuilt binaries cover macOS (arm64+x64), Linux (glibc+musl), Windows. No build step. |
| better-sqlite3@11.x | Node 20+ | Requires native build; in Docker use `node:22-slim` + `apt install python3 build-essential` or use a prebuilt-binaries image. |
| Next.js 16 | React 19.2+, Node 20+ | App Router defaults; Turbopack stable for dev and builds. |
| fflate@0.8.x | All modern runtimes (Node, browsers, workers) | Zero deps. |
## Confidence Per Choice
| Choice | Confidence | Why |
|--------|------------|-----|
| Server-side compositing (Sharp) | HIGH | Verified via Sharp official docs + libvips perf data; browser limitations on large batches well-documented |
| react-konva for preset editor | HIGH | Verified via konvajs.org; current version 19.2.4 confirmed |
| Sharp 0.34.x | HIGH | Verified via npm registry: 0.34.5 stable, Nov 2025 |
| Next.js 16 | HIGH | Verified: 16.2.x stable as of May 2026 |
| fflate over JSZip | HIGH | Multiple independent benchmarks; fflate official docs |
| SQLite via better-sqlite3 | HIGH | Standard pattern for single-user tools |
| Self-host vs Vercel | MEDIUM | Vercel *can* work with careful chunking; self-host removes the constraint entirely |
| Zustand for client state | MEDIUM | Subjective; plain useState equally valid for this scope |
| TypeScript strict mode | HIGH | Preset shape correctness is load-bearing |
## Sources
- [sharp official docs](https://sharp.pixelplumbing.com/) — composite API, performance characteristics, libvips backing
- [sharp on npm](https://www.npmjs.com/package/sharp) — version 0.34.5 stable confirmed (Nov 2025)
- [sharp composite API](https://sharp.pixelplumbing.com/api-composite/) — verified blend modes including `over` for alpha compositing
- [react-konva on npm](https://www.npmjs.com/package/react-konva) — version 19.2.4 confirmed (May 2026)
- [react-konva Transformer docs](https://konvajs.org/docs/react/Transformer.html) — built-in resize/rotate handles
- [Konva — Why Konva](https://konvajs.org/docs/guides/why-konva.html) — layered rendering model
- [fflate on GitHub](https://github.com/101arrowz/fflate) — perf claims, streaming, worker support
- [JSZip vs fflate discussion](https://github.com/101arrowz/fflate/issues/14) — perf benchmarks
- [Next.js releases](https://github.com/vercel/next.js/releases) — version 16.2.x current stable
- [Next.js 16 blog](https://nextjs.org/blog/next-15) and Next.js 16 release notes — App Router maturity
- [Zustand on npm](https://www.npmjs.com/package/zustand) — version 5.0.13 confirmed
- [npm-compare: sharp vs canvas vs jimp](https://npm-compare.com/canvas,imagescript,jimp,sharp) — server image lib comparison
- [Hono vs Express 2026](https://www.pkgpulse.com/blog/express-vs-hono-2026) — confirmed Next.js Route Handlers are sufficient; no separate API framework needed for this scope
- [SvelteKit vs Next.js 2026](https://teta.so/learn/sveltekit-vs-nextjs) — framework comparison; both viable, recommendation favors Next ecosystem fit
<!-- GSD:stack-end -->

<!-- GSD:conventions-start source:CONVENTIONS.md -->
## Conventions

Conventions not yet established. Will populate as patterns emerge during development.
<!-- GSD:conventions-end -->

<!-- GSD:architecture-start source:ARCHITECTURE.md -->
## Architecture

Architecture not yet mapped. Follow existing patterns found in the codebase.
<!-- GSD:architecture-end -->

<!-- GSD:skills-start source:skills/ -->
## Project Skills

No project skills found. Add skills to any of: `.claude/skills/`, `.agents/skills/`, `.cursor/skills/`, `.github/skills/`, or `.codex/skills/` with a `SKILL.md` index file.
<!-- GSD:skills-end -->

<!-- GSD:workflow-start source:GSD defaults -->
## GSD Workflow Enforcement

Before using Edit, Write, or other file-changing tools, start work through a GSD command so planning artifacts and execution context stay in sync.

Use these entry points:
- `/gsd-quick` for small fixes, doc updates, and ad-hoc tasks
- `/gsd-debug` for investigation and bug fixing
- `/gsd-execute-phase` for planned phase work

Do not make direct repo edits outside a GSD workflow unless the user explicitly asks to bypass it.
<!-- GSD:workflow-end -->



<!-- GSD:profile-start -->
## Developer Profile

> Profile not yet configured. Run `/gsd-profile-user` to generate your developer profile.
> This section is managed by `generate-claude-profile` -- do not edit manually.
<!-- GSD:profile-end -->
