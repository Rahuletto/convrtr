# AGENTS.md — convrtr

## Project Identity

convrtr is a local-first file conversion/compression web app. The product goal is "convert/compress files on-device" with no server-side file processing. Treat privacy, offline-capable conversion, and responsive UI as core requirements.

## Build & Run

- Dev: `bun run dev` — ManicJS dev server, port 6070.
- Build/verify: `bun run build`.
- Start production build: `bun run start`.
- Runtime/framework: Bun + ManicJS, React 19 frontend, Elysia-style file-based API support.
- No formal test framework is configured yet; use the narrowest useful build/smoke verification.

## High-Level Architecture

- `app/routes/` — Manic file-based pages (`index`, `convert`, `compress`). Route files default-export React pages.
- `app/components/` — Shared React UI: drop zones, dropdowns, previews, ready layouts, media helpers.
- `app/FileContext.tsx` — Shared selected-file state via `useFiles`.
- `app/lib/convert/` — Conversion engine, format registry, decoders/encoders/bridges, workers, and vendor code.
- `app/lib/compress/` — Compression engine and workers.
- `app/lib/wasm/` — WASM bootstrapping helpers for image/media/PDF engines.
- `assets/` — Runtime-served WASM/static assets copied by `postinstall`.
- `app/global.css` — Tailwind v4, theme variables, and shared utility classes.
- `manic.config.ts` — Manic app config.

## Conversion Architecture Direction

The converter is moving toward a strict TypeScript graph-routed engine. See `CONVERSION_GRAPH_MASTER_PLAN.md` before large conversion work.

Expected model:

- Formats are graph nodes.
- Conversion handlers declare directed edges.
- The graph computes reachable targets and best routes.
- The UI must use graph reachability to populate target dropdowns.
- Heavy engines run in typed Web Workers and lazy-load WASM only when needed.
- Conversion remains on-device; do not upload user files to a server.

Important UI rule:

- For one file, show targets from `graph.reachableTargets(source.id)`.
- For multiple files with the same source format, show "Convert all to" from that source's reachable targets.
- For multiple files with mixed source formats, hide the global "Convert all to" dropdown.

## Current Conversion Notes

- `app/lib/convert/formats.ts` is the canonical format registry until the graph registry replaces it.
- `app/lib/convert/runConvert.ts` is the current top-level conversion dispatcher.
- Office/OpenDocument HTML conversion uses vendored GPL envelope code in `app/lib/convert/vendor/envelope/` through a worker.
- Existing media conversion uses FFmpeg WASM.
- Existing image conversion uses JSquash/browser/WASM helpers.
- Existing PDF compression uses `pdf-lib` and qpdf WASM.

## Code Quality Rules

- TypeScript strict mode. Do not introduce `any`; use `unknown`, discriminated unions, generics, or precise interfaces.
- ESM only. Use `@/*` imports for `app/*` paths.
- Prefer small, focused modules over large dispatcher growth.
- Keep handlers pure at their boundary: typed input, typed output, no UI imports.
- Keep UI components presentation-focused; conversion logic belongs in `app/lib/convert`.
- Do not add server-side conversion or file upload flows for conversion/compression.
- Do not eagerly initialize heavy WASM in module scope or during target discovery.
- Do not block the main thread with large conversions; use workers for CPU/WASM-heavy work.
- Preserve user files and metadata where practical; do not mutate input buffers unless explicitly copied.
- Avoid broad rewrites, new dependencies, or format expansions unless the current task requires them.

## React/UI Style

- React 19, JSX transform (`react-jsx`).
- Function declarations for components; hooks for state/effects.
- Named exports for components/hooks; default exports for route pages and `App`.
- Use explicit prop interfaces.
- Match existing Tailwind v4 styling and design tokens in `global.css`.
- Keep accessibility in mind: labels for controls, keyboard-friendly dropdowns/buttons, useful empty/error states.
- Do not show conversion targets that the engine cannot route.

## Worker/WASM Rules

- Define typed request/response protocols for each worker.
- Transfer `ArrayBuffer`s where possible instead of copying.
- Workers should return serializable data only: bytes, filenames, MIME/type metadata, and typed errors.
- WASM assets should be served from `assets/` and copied in `postinstall` if needed.
- Lazy-load WASM inside the handler/worker, not at app startup.

## Dependencies & Licensing

- Be deliberate with dependencies; prefer proven browser/on-device packages.
- GPL components are acceptable for this project direction, but note GPL implications when adding/porting code.
- If vendoring code, keep source/license context clear in comments and documentation.
- Do not copy large external architectures blindly; port only what is needed and keep strict TypeScript boundaries.

## Verification

- Run `bun run build` after code changes unless the change is documentation-only.
- For conversion changes, smoke test the narrow path when practical, e.g. target discovery, one conversion route, or worker startup.
- If build/typecheck failures pre-exist and are unrelated, report them clearly instead of fixing unrelated code.
