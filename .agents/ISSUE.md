# ISSUE.md — convrtr Code Quality & Maintainability Issues

This document compiles the findings of the **Thermo-Nuclear Code Quality Review** across all layers of the codebase (Conversion Engine, Compression Engine, UI Components & Routes, WASM & Config).

---

## 1. Conversion Engine (`app/lib/convert/`)

### 1.1. CRITICAL — `runConvert.ts` is a dead legacy spaghetti dispatcher that bypasses the graph
- **File:** [runConvert.ts](file:///Users/marban/Documents/Coding/convrtr/app/lib/convert/runConvert.ts#L49-L255)
- **Description:** `convertOne()` delegates to `executeRoute()` when the graph finds a route, but falls back to `convertLegacy()` — a 200-line hand-crafted `if/else` chain of 9 ad-hoc branches, each constructing **hardcoded inline `FormatSpec` literals** (lines 124–254). Every one of these branches (`convertImage`, `convertPdf`, `convertAudio`, `convertVideo`, `convertDocx`, `convertHtml`, `convertMarkdown`, `convertText`, `convertEpub`) just looks up a handler from the registry and calls `.convert()`. This is *exactly* what `executeRoute()` already does. The `convertLegacy` path is dead weight — the graph already covers all these handlers — and the fabricated `FormatSpec` objects duplicate data already in `formats.ts`, risking drift. The entire file below line 48 should be deleted.  
- **Remedy:** Delete `convertLegacy` and all 8 single-use `convert*` helper functions. If the graph truly returns `null` for some edge, fix the graph by registering the missing edges. Do not maintain a parallel ad-hoc dispatcher.

### 1.2. CRITICAL — Graph Route Dijkstra performs sorting in a loop
- **File:** [graph.ts](file:///Users/marban/Documents/Coding/convrtr/app/lib/convert/core/graph.ts#L137)
- **Description:** `pq.sort((a, b) => a.cost - b.cost)` runs on every loop iteration, transforming Dijkstra route discovery from $O(E \log V)$ to $O(V^2 \log V)$. With hundreds of format nodes and Cartesian edge definitions, this can degrade performance under multi-file conversions.
- **Remedy:** Extract a standard priority queue structure or execute an in-order insertion helper instead of resorting the array.

### 1.3. HIGH — RAW format list copy-pasted across 4+ files
- **Files:** `decoders/image.ts:362–385`, `handlers/rawDecoder.ts:25–80`, `handlers/imageMagick.ts:10–65`, `formats.ts` (RAW entries)
- **Description:** The same ~35-element RAW camera format list is independently declared in at least 4 files. `rawDecoder.ts` exports `ALL_RAW_FORMATS` (line 25) but `decoders/image.ts` has its own inline `rawFormats` array (line 362) and `imageMagick.ts` has its own `RAW_FORMATS` (line 10). Adding a new RAW format requires updating 4 places.  
- **Remedy:** Use `ALL_RAW_FORMATS` from `rawDecoder.ts` (or better, derive from `FORMATS.filter(f => f.kind === 'image' && isRawId(f.id))`) as the single source of truth. Import it everywhere else.

### 1.4. HIGH — `convertWorkerClient.ts` copy-pastes its entire message handler twice
- **File:** [convertWorkerClient.ts](file:///Users/marban/Documents/Coding/convrtr/app/lib/convert/convertWorkerClient.ts#L17-L95)
- **Description:** The `getWorker()` function has a `try` block (L17–52) and a `catch` fallback (L54–95). Both branches construct a Worker and attach **identical** `message` and `error` event handlers (28 duplicated lines). The entire message/error handler setup should be extracted into a function.  
- **Remedy:** Extract a `setupWorkerListeners(w: Worker)` function. The fallback path should call it instead of copy-pasting the handlers.

### 1.5. HIGH — `Blob([x as unknown as ArrayBuffer])` cast scattered across 10+ call sites
- **Files:** `runConvert.ts:27`, `dataConvert.ts:237`, `builtinImage.ts:143`, `builtinMedia.ts:109,124,139,152`, `builtinPdf.ts:46`, `rawDecoder.ts:201`
- **Description:** `Uint8Array` is directly accepted by `new Blob([...])` — the `as unknown as ArrayBuffer` cast is both unnecessary and a type-safety escape hatch. This pattern is present in 10+ locations, signaling a misunderstanding of the Blob constructor API.  
- **Remedy:** Delete every `as unknown as ArrayBuffer` cast. `new Blob([uint8Array])` is valid and type-safe in TypeScript.

### 1.6. HIGH — `as never` casts in `builtinImage.ts` and `rawDecoder.ts` to bypass `encodeImage` type checking
- **Files:** `builtinImage.ts:131,195,218`, `rawDecoder.ts:160`
- **Description:** `encodeImage()` takes `FormatSpec`, but callers pass incomplete partial objects like `{ id: "png", mime: "image/png" } as never` to silence TypeScript. This is a type hole — any field mismatch is silently hidden. The function should either accept `Pick<FormatSpec, 'id' | 'mime'>` or callers should use `lookupFormat("png")!`.  
- **Remedy:** Change `encodeImage`'s target parameter to `Pick<FormatSpec, 'id' | 'mime'>` (since it only reads `id` and sometimes `mime`), or use `lookupFormat()` at call sites. Delete all `as never` casts.

### 1.7. HIGH — `dataConvert.ts` is a parallel, older data conversion engine competing with `builtinData` handler
- **Files:** `dataConvert.ts` (241 lines), `handlers/builtinData.ts`
- **Description:** `builtinDataHandler.convert()` delegates directly to `convertData()` from `dataConvert.ts` (line 38). But `dataConvert.ts` is also called directly by `convertLegacy` in `runConvert.ts`. `dataConvert.ts` has its own internal parse/encode dispatch tables (`DATA_TARGET_ENCODERS`, `TABULAR_TARGET_ENCODERS`) that duplicate responsibility that should live in the handler or in discrete encoder/decoder modules. Two systems for the same thing.  
- **Remedy:** Once `convertLegacy` is deleted, `dataConvert.ts` becomes internal to `builtinDataHandler`. Consider inlining its parse/encode tables into the handler, or decomposing into `decoders/data.ts` + encoder files to match the architecture of image/audio/video.

### 1.8. HIGH — `accept.ts` is a manually maintained MIME list that should derive from `FORMATS`
- **File:** `accept.ts` (138 lines)
- **Description:** The entire file is a hand-maintained array of MIME types and extensions, joined into a string. It duplicates data from `formats.ts` and is guaranteed to drift when new formats are added. There are already duplicates in it (e.g. `application/vnd.oasis.opendocument.spreadsheet` appears twice, `.ods` appears twice).  
- **Remedy:** Generate `ACCEPT` from `FORMATS` automatically: `FORMATS.flatMap(f => [f.mime, ...f.aliases.map(a => '.' + a), '.' + f.id]).join(',')`.

### 1.9. HIGH — FFmpeg initialization boilerplate copy-pasted 3 times
- **Files:** `decoders/audio.ts:23–51`, `decoders/video.ts:23–51`, `encoders/ffmpeg.ts:16–43`
- **Description:** Three independent FFmpeg singleton initializers with identical `origin` detection, `load()` config, reset logic, and module-level state (`ffmpegInstance`, `loadPromise`, `resetFFmpeg`). The audio and video decoders should use the shared `getEncoderFFmpeg()` from `encoders/ffmpeg.ts` (or a renamed shared module), not maintain separate instances. This triples memory usage by loading 3 FFmpeg WASM instances.  
- **Remedy:** Create a single `lib/convert/ffmpegInstance.ts` shared module. All consumers import from it.

### 1.10. MEDIUM — `graph.ts` Dijkstra duplicates bridge identification logic
- **File:** [graph.ts](file:///Users/marban/Documents/Coding/convrtr/app/lib/convert/core/graph.ts#L53-L62) & [graph.ts](file:///Users/marban/Documents/Coding/convrtr/app/lib/convert/core/graph.ts#L151-L160)
- **Description:** The calculation helper `isBridgeEdge` and its dependencies are copy-pasted verbatim across `reachableFormatIds` and `dijkstra` methods.
- **Remedy:** Extract `isBridgeEdge(from: FormatId, to: FormatId)` as a private helper method on the `ConversionGraph` class.

### 1.11. MEDIUM — `registry.ts` imports at bottom of file / all handlers eagerly
- **File:** `core/registry.ts:53–66`
- **Description:** All 14 handler modules are imported at the bottom of the file as side-effect imports. `registerAllHandlerEdges()` is called lazily (only on first `getGraph()` call), but the imports are at module scope, so they execute eagerly when any import touches `registry.ts`. This means the entire handler tree (including heavy deps like `dcraw`, `@imagemagick/magick-wasm`, `pandoc-wasm`, `sql.js`, etc.) is parsed and evaluated on page load even if no conversion happens.  
- **Remedy:** Move imports inside `registerAllHandlerEdges()` using dynamic `import()`. Handlers only register their edges (cheap static data) at graph-build time; WASM deps are already lazy-loaded inside `.convert()`.

---

## 2. Compression Engine (`app/lib/compress/`)

### 2.1. CRITICAL — Copy-Pasted Logic: PDF/Office compression duplicated between workers and source modules
- **Files:**
  - [pdfCompress.ts](file:///Users/marban/Documents/Coding/convrtr/app/lib/compress/pdfCompress.ts) (L10-39)
  - [workers/heavyCompress.worker.ts](file:///Users/marban/Documents/Coding/convrtr/app/lib/compress/workers/heavyCompress.worker.ts) (L22-63)
  - [officeCompress.ts](file:///Users/marban/Documents/Coding/convrtr/app/lib/compress/officeCompress.ts) (L3-9)
  - [workers/heavyCompress.worker.ts](file:///Users/marban/Documents/Coding/convrtr/app/lib/compress/workers/heavyCompress.worker.ts) (L59-62)
- **Description:** `heavyCompress.worker.ts` contains verbatim reimplementations of both `compressPdf` (qpdf + pdf-lib fallback) and `compressOfficeFile` (unzip/rezip). The worker **should** just `import` from `pdfCompress.ts` and `officeCompress.ts` exactly like every other worker imports from its source module — but instead the logic was copy-pasted in full. Any bug fix to the PDF compression path must now be applied in two places.
- **Remedy:** `heavyCompress.worker.ts` should import `compressPdf` from `../pdfCompress` and `compressOfficeFile` from `../officeCompress` and delete its ~40 lines of duplicated logic. The worker becomes a thin message‐handler shell.

### 2.2. HIGH — Copy-Pasted Logic: `heic2any` conversion duplicated in 3 locations
- **Files:**
  - [compressOne.ts](file:///Users/marban/Documents/Coding/convrtr/app/lib/compress/compressOne.ts#L104-L112) (`convertHeicDirect`)
  - [heicWorkerClient.ts](file:///Users/marban/Documents/Coding/convrtr/app/lib/compress/heicWorkerClient.ts#L84-L91) (fallback path)
  - [workers/heic.worker.ts](file:///Users/marban/Documents/Coding/convrtr/app/lib/compress/workers/heic.worker.ts#L26-L33) (in-worker execution)
- **Description:** The exact same `heic2any({ blob, toType: "image/jpeg", quality })` + `Array.isArray` unwrap pattern exists in three separate files. This is a textbook deduplication target.
- **Remedy:** Extract a single `convertHeicToJpeg(blob: Blob, quality: number): Promise<Blob>` helper into a shared module (e.g., `heicDecode.ts`). The worker, the client fallback, and `compressOne.convertHeicDirect` all call it.

### 2.3. HIGH — Missed Abstraction: Worker client boilerplate proliferation (5 near-identical files)
- **Files:**
  - [compressWorkerClient.ts](file:///Users/marban/Documents/Coding/convrtr/app/lib/compress/compressWorkerClient.ts) (106 lines)
  - [compressPipelineWorkerClient.ts](file:///Users/marban/Documents/Coding/convrtr/app/lib/compress/compressPipelineWorkerClient.ts) (123 lines)
  - [ffmpegWorkerClient.ts](file:///Users/marban/Documents/Coding/convrtr/app/lib/compress/ffmpegWorkerClient.ts) (108 lines)
  - [heavyCompressWorkerClient.ts](file:///Users/marban/Documents/Coding/convrtr/app/lib/compress/heavyCompressWorkerClient.ts) (108 lines)
  - [heicWorkerClient.ts](file:///Users/marban/Documents/Coding/convrtr/app/lib/compress/heicWorkerClient.ts) (93 lines)
- **Description:** Every worker client independently reimplements the same structural pattern: Lazy singleton worker with `workerBroken` flag, pending map, listeners, and direct fallback.
- **Remedy:** Create a generic `WorkerClient<TReq, TRes>` factory/class that encapsulates the singleton-with-fallback pattern. This collapses 5 files → 1 factory + 5 thin config objects. Net deletion: ~350 lines.

---

## 3. UI Components & Routes (`app/components/` & `app/routes/`)

### 3.1. CRITICAL — Object URL Memory Leak on Every Render
- **File:** [FileContext.tsx](file:///Users/marban/Documents/Coding/convrtr/app/FileContext.tsx#L21-L24)
- **Description:** `previews` is computed as a derived value *inside the render path* by calling `URL.createObjectURL(file)` on every render. These URLs are **never revoked**. Every state update anywhere in the app that triggers a re-render of `FileProvider` leaks the old ones. With large files, this will exhaust browser memory rapidly.
- **Remedy:** Memoize previews or store URLs in state alongside files, creating them on add and revoking on remove.

### 3.2. CRITICAL — Duplicate `FileKind` Type Definitions That Will Drift
- **Files:** [fileKind.ts](file:///Users/marban/Documents/Coding/convrtr/app/utils/fileKind.ts#L1-L12) and [fileKindColor.ts](file:///Users/marban/Documents/Coding/convrtr/app/utils/fileKindColor.ts#L1-L12)
- **Description:** `FileKind` is defined as an independent union type in **both** files with different member orders. Any future addition to one will be silently missed in the other.
- **Remedy:** Delete the type from `fileKindColor.ts`. Import it from `fileKind.ts`.

### 3.3. HIGH — ReadyLayout Is a "Compress" Component Pretending to Be Shared
- **File:** [ReadyLayout.tsx](file:///Users/marban/Documents/Coding/convrtr/app/components/ReadyLayout.tsx#L16-L39)
- **Description:** This "shared" layout has props named `compressDone`, `onCompressDownloadItem`, `onCompressDownloadAll`, `onImageCompare` — all compress-domain vocabulary. The convert route passes `convertDone` into `compressDone`, making the code actively misleading.
- **Remedy:** Rename props to domain-neutral names: `results` instead of `compressDone`, `onDownloadItem`, etc.

### 3.4. HIGH — Massive Copy-Paste: ConvertLanding ≈ compress/index.tsx
- **Files:** [ConvertLanding.tsx](file:///Users/marban/Documents/Coding/convrtr/app/components/ConvertLanding.tsx#L11-L101) and [compress/index.tsx](file:///Users/marban/Documents/Coding/convrtr/app/routes/compress/index.tsx#L10-L97)
- **Description:** These two files are ~90% structurally identical. Both define `PanelMode`, identical `handleRemoveFile` logic, identical DropZone + FilePreviewPanel orchestration.
- **Remedy:** Extract a `LandingLayout` component parameterized by configuration props.

---

## 4. WASM Layer & Project Configuration

### 4.1. CRITICAL — Duplicate, divergent postinstall vs. `scripts/copy-wasm-assets.sh`
- **Files:** `package.json` L18 and `scripts/copy-wasm-assets.sh` L1–44
- **Description:** Two independent asset-copy mechanisms exist and they have drifted. `postinstall` in `package.json` does not copy jSquash WASM, resvg, and pdfjs; whereas `scripts/copy-wasm-assets.sh` misses magick, libarchive, and sql-js.
- **Remedy:** Delete the inline `postinstall` command. Make `postinstall` call `scripts/copy-wasm-assets.sh` and merge all copies inside that single script.

### 4.2. CRITICAL — `fetchWasmModule` uses synchronous `new WebAssembly.Module()` instead of `WebAssembly.compileStreaming`
- **File:** [jsquash.ts](file:///Users/marban/Documents/Coding/convrtr/app/lib/wasm/jsquash.ts#L9-L16)
- **Description:** Compiles WebAssembly synchronously on the main thread, which blocks UI frames for large WASM modules (>4KB).
- **Remedy:** Replace with `WebAssembly.compileStreaming(fetch(url))`.

### 4.3. HIGH — `jsquash.ts` init promise caching doesn't handle errors — a permanent poison cache
- **Files:** [jsquash.ts](file:///Users/marban/Documents/Coding/convrtr/app/lib/wasm/jsquash.ts#L26-L153) and [resvg.ts](file:///Users/marban/Documents/Coding/convrtr/app/lib/wasm/resvg.ts#L9-L17)
- **Description:** `initVar ??= (async () => { ... })()` caches rejected promises if dynamic imports/WASM loading fails, permanently poisoning the initialization state until page reload.
- **Remedy:** Append a `.catch()` block that clears/nullifies the cache variable on rejection:
  ```ts
  initVar ??= (async () => { ... })().catch((e) => { initVar = null; throw e; });
  ```
