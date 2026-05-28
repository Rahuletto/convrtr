# convrtr Conversion Graph Master Plan

This is a handoff plan for refactoring `convrtr` into a strict TypeScript, on-device, graph-routed converter inspired by [`p2r3/convert`](https://github.com/p2r3/convert) and its live app at <https://p2r3.github.io/convert/>.

## Scope

Build a universal on-device conversion engine with these first-class engines:

- Existing convrtr handlers: JSquash/images, FFmpeg media, PDF helpers, tabular/data helpers.
- Existing vendored `p2r3/envelope`: Office/OpenDocument to HTML.
- New: ImageMagick WASM for broad image conversion.
- New: 7-Zip WASM for archive conversion.
- New: Pandoc WASM for document conversion.
- New: SQLite WASM for `.sqlite/.db` conversion.
- New: font conversion with `opentype.js` + `woff2-encoder`.
- New: config/data conversion with `confbox`.

Do **not** include WABT or Typst in the first implementation pass.

## Non-negotiables

- Strict TypeScript only. No new JavaScript implementation files.
- Avoid `any`; use typed worker protocols and typed handler contracts.
- All conversion must happen on-device.
- Heavy engines must lazy-load in Web Workers.
- Do not load all WASM at startup.
- Keep current UI/API working while refactoring.
- Prefer small handler-specific workers over one giant universal worker.
- Every handler declares its graph edges. The graph chooses routes.

## p2r3/convert format inventory

The live project uses dynamic handler initialization, so some lists, especially FFmpeg/ImageMagick/7z/Pandoc, are generated at runtime. This inventory combines the repo's common format registry with handler-specific supported formats and dynamic families.

### Common registry formats

These are explicitly defined in `src/CommonFormats.ts` in `p2r3/convert`.

| Format | Extension | Category | Description |
|---|---:|---|---|
| PNG | `.png` | image | Portable Network Graphics |
| JPEG | `.jpg` | image | Joint Photographic Experts Group JFIF |
| WEBP | `.webp` | image | WebP |
| TIFF | `.tiff` | image | Tagged Image File Format |
| BMP | `.bmp` | image | Microsoft Windows bitmap image |
| GIF | `.gif` | image, video | CompuServe Graphics Interchange Format |
| SVG | `.svg` | image, vector, document | Scalable Vector Graphics |
| JSON | `.json` | data | JavaScript Object Notation |
| XML | `.xml` | data | Extensible Markup Language |
| YAML | `.yml` | data | YAML |
| CSV | `.csv` | data | Comma Separated Values |
| TEXT | `.txt` | text | Plain Text |
| HTML | `.html` | document, text | Hypertext Markup Language |
| Markdown | `.markdown` | document, text | Markdown Document |
| Batch | `.bat` | text | Windows Batch file |
| Python | `.py` | code | Python Script |
| CSS | `.css` | code | CSS Stylesheet |
| Shell | `.sh` | text | Shell Script |
| MP3 | `.mp3` | audio | MP3 Audio |
| WAV | `.wav` | audio | Waveform Audio File Format |
| OGG | `.ogg` | audio | Ogg Audio |
| FLAC | `.flac` | audio | Free Lossless Audio Codec |
| MP4 | `.mp4` | video | MPEG-4 Part 14 |
| WMV | `.wmv` | video | Windows Media Video |
| ZIP | `.zip` | archive | ZIP Archive |
| TAR | `.tar` | archive | Tape Archive |
| PDF | `.pdf` | document | Portable Document Format |
| DOCX | `.docx` | document | WordprocessingML Document |
| XLSX | `.xlsx` | spreadsheet, document | SpreadsheetML Workbook |
| PPTX | `.pptx` | presentation, document | PresentationML Presentation |
| TTF | `.ttf` | font | TrueType Font |
| OTF | `.otf` | font | OpenType Font |
| WOFF | `.woff` | font | Web Open Font Format |
| WOFF2 | `.woff2` | font | Web Open Font Format 2.0 |
| MusicXML | `.musicxml` | document | MusicXML |
| MXL | `.mxl` | document | MusicXML Compressed |
| EXE | `.exe` | code | Windows Portable Executable |
| Typst | `.typ` | document, text | Typst Document |

### Handler-level from/to inventory

#### Canvas/browser image and text

- From: PNG, JPEG, WEBP, GIF, SVG, text.
- To: PNG, JPEG, WEBP, text.
- Enables image rasterization, browser-native image conversion, image to ASCII-ish text, and text to image.

#### FFmpeg WASM

Dynamic list from FFmpeg muxers/demuxers. Important families:

- From/to audio: MP3, WAV, OGG, FLAC, AAC, M4A, AIFF, AU, WMA, AMR, Opus, WebA, many PCM variants.
- From/to video: MP4, WebM, MKV, MOV, AVI, MPEG/MPG, TS/M2TS, VOB, FLV, WMV, RM/RMVB, 3GP/3G2, MXF, NSV, NUT, GIF/APNG where available.
- Image-ish support: PNG/BMP/TIFF and frame extraction depending on build.
- p2r3 explicitly excludes some unsupported/problematic WASM codecs like AVIF/HEVC/RTSP.

#### ImageMagick WASM

Dynamic list from ImageMagick coders. Important families:

- From/to: PNG, JPEG/JPG, WEBP, GIF, BMP, TIFF, ICO, PCX, TGA, PPM/PGM/PBM/PNM, XBM, XPM.
- Broad/legacy image support: PSD, EXR, DDS, HEIC/HEIF, MPO and many ImageMagick-supported formats.
- p2r3 excludes formats better handled elsewhere, such as SVG/APNG/TTF/OTF, and excludes PDF reading.

#### Pandoc WASM

Pandoc queries input/output formats at runtime. p2r3 maps these names/extensions:

##### Pandoc from formats

Typical input formats include:

- `ansi`
- `asciidoc`
- `asciidoc_legacy`
- `asciidoctor`
- `biblatex`
- `bibtex`
- `bits`
- `commonmark`
- `commonmark_x`
- `creole`
- `csljson`
- `csv`
- `djot`
- `docbook`
- `docbook5`
- `docx`
- `dokuwiki`
- `endnotexml`
- `epub`
- `fb2`
- `gfm`
- `haddock`
- `html`
- `html4`
- `html5`
- `ipynb`
- `jats`
- `jira`
- `json`
- `latex`
- `markdown`
- `markdown_github`
- `markdown_mmd`
- `markdown_phpextra`
- `markdown_strict`
- `mediawiki`
- `muse`
- `native`
- `odt`
- `opml`
- `org`
- `pod`
- `ris`
- `rst`
- `t2t`
- `textile`
- `tikiwiki`
- `tsv`
- `twiki`
- `typst`
- `vimwiki`
- `xml`

##### Pandoc to formats

Typical output formats include:

- `ansi`
- `asciidoc`
- `asciidoc_legacy`
- `asciidoctor`
- `beamer`
- `biblatex`
- `bibtex`
- `chunkedhtml` (`.zip`)
- `commonmark`
- `commonmark_x`
- `context`
- `csljson`
- `djot`
- `docbook`
- `docbook5`
- `docx`
- `dokuwiki`
- `dzslides`
- `epub`
- `epub2`
- `epub3`
- `fb2`
- `gfm`
- `haddock`
- `html`
- `html4`
- `html5`
- `icml`
- `ipynb`
- `jats`
- `jira`
- `json`
- `latex`
- `man`
- `markdown`
- `markdown_github`
- `markdown_mmd`
- `markdown_phpextra`
- `markdown_strict`
- `markua`
- `mediawiki`
- `ms`
- `muse`
- `native`
- `odt`
- `opendocument`
- `opml`
- `org`
- `pptx`
- `rst`
- `rtf`
- `s5`
- `slideous`
- `slidy`
- `tei`
- `texinfo`
- `textile`
- `typst`
- `vimdoc`
- `xwiki`
- `zimwiki`
- `mathml`

p2r3 disables Pandoc `pdf` output and `revealjs` due to runtime problems.

#### 7-Zip WASM

Dynamic list from `7zz i`. Important families:

- From/to archives where creation is supported: ZIP, 7z, TAR, GZIP, BZIP2, XZ, LZMA, WIM, ISO, CAB, ARJ and related formats.
- Compressed tar variants: `.tar.gz`, `.tgz`, `.tar.bz2`, `.tbz2`, `.tar.xz`, `.txz`, etc.
- p2r3's handler also supports wrapping arbitrary files into archives with `supportAnyInput`.

#### Config/data

- From/to: JSON, YAML/YML, TOML, INI, JSON5, JSONC.
- p2r3 uses `confbox`.

#### JSON generic bridge

- From/to: JSON, XML, YAML/YML, CSV.

#### Font

- From: TTF, OTF, WOFF, WOFF2, SVG font.
- To: OTF, WOFF2, SVG font.
- Uses `opentype.js`, `svg-pathdata`, `woff2-encoder`.

#### SQLite

- From/to: SQLite database files and CSV.
- p2r3 maps SQLite tables to/from CSV using `@sqlite.org/sqlite-wasm`.

#### PDF

- `pdftoimg`: PDF → PNG/JPEG.
- `pdfparse`: PDF → text.

#### Office envelope

- From: DOCX, PPTX, XLSX.
- To: HTML.
- Our convrtr vendored envelope additionally supports ODT, ODP, ODS to HTML.

#### SVG utilities

- `svgTrace`: PNG/JPEG/WEBP → SVG.
- `svgForeignObject`: HTML → SVG.

#### HTML embedding

- From: HTML plus referenced PNG/JPEG/WEBP/GIF/SVG/MP3/MP4/text assets.
- To: self-contained HTML.

#### Archive/comic/package-ish handlers

- Comics: CBZ/CBR/CB7-style comic archives → image outputs using ZIP/archive internals.
- LZH/LHA → ZIP/JSON.
- HAR → ZIP.
- WAD → ZIP/JSON.
- PE/EXE → ZIP resource extraction.
- OTA → ZIP.

#### Audio specialty handlers

- `libopenmpt`: tracker module formats → WAV. Covers MOD, S3M, XM, IT and many legacy tracker formats.
- `midiCodec`: MIDI ↔ text/ringtone-ish representations and MIDI → PNG spectrogram-like representation.
- `midiSynth`: MIDI → WAV.
- `qoa-fu`: QOA audio ↔ WAV/MP3/OGG/FLAC family.
- `meyda`: audio ↔ image spectrograms for MP3/WAV/OGG/FLAC and PNG/JPEG/WEBP.
- `espeakng`: text → WAV.

#### Image specialty handlers

- QOI: PNG/JPEG/WEBP/GIF/SVG ↔ QOI-like image pipeline.
- ICNS: ICNS ↔ PNG.
- Aseprite: `.aseprite`/`.ase` → PNG/GIF/JPEG/WEBP.
- VTF: Valve Texture Format ↔ PNG/JPEG/WEBP.
- XCF: GIMP XCF → PNG.
- XCursor: X cursor → PNG/JPEG.
- CgBI PNG → standard PNG.
- RGBA raw bytes ↔ PNG.
- 3D preview: GLB/GLTF/OBJ → PNG/JPEG/WEBP.

#### Code/binary/source handlers

- Batch ↔ EXE.
- Shell script → ELF.
- EXE → batch-like extraction/decompile.
- JSON → C header/source.
- Text → source-code string literals for batch/python/shell/text.
- CSS ↔ LESS/SCSS/CSS.
- WASM ↔ WAT via WABT. **Not in current convrtr plan.**
- Typst → PDF/SVG. **Not in current convrtr plan.**

#### Music notation

- MusicXML/MXL → HTML and/or MIDI via VexFlow/vexml.

#### Game/niche data handlers

- Minecraft map `.dat` → PNG.
- Minecraft NBT/SNBT ↔ JSON.
- Minecraft schematic → JSON.
- Minecraft `.lang` ↔ JSON.
- Beat Saber `.bsor` → JSON/images.
- Terraria `.wld` → JSON/PNG.
- Celaria `.cmap` → JSON.
- Opus Magnum → SVG.
- RPG Maker `.rpgmvp` → PNG.
- N64 ROM endian variants `.n64/.z64/.v64`.
- Piskel sprite → PNG/GIF/ZIP.
- Scratch `.sb3` → HTML via Turbowarp.
- Toon ↔ JSON/image.
- Cybergrind pattern → PNG.
- Infinite Craft text export.

## convrtr target format expansion

Add only the formats needed by this plan first.

### Add `Matter` values

```ts
export type Matter =
  | "image"
  | "audio"
  | "video"
  | "document"
  | "tabular"
  | "text"
  | "data"
  | "archive"
  | "font";
```

### Add archive formats

- `zip`
- `7z`
- `tar`
- `gz`
- `bz2`
- `xz`
- `lzma`
- `iso`
- `cab`
- `wim`
- `tar.gz` / `tgz`
- `tar.bz2` / `tbz2`
- `tar.xz` / `txz`

### Add document/Pandoc formats

- `rst`
- `latex`
- `tex`
- `asciidoc`
- `adoc`
- `org`
- `ipynb`
- `fb2`
- `rtf`
- `pptx`
- `odp`

### Add font formats

- `ttf`
- `otf`
- `woff`
- `woff2`

### Add config/data formats

- `json5`
- `jsonc`
- `ini`

### Add ImageMagick high-value formats

- `psd`
- `exr`
- `dds`
- `tga`
- `pcx`
- `xbm`
- `xpm`

## New architecture

```text
app/lib/convert/
  core/
    types.ts
    graph.ts
    registry.ts
    execute.ts

  handlers/
    builtinImage/
    builtinMedia/
    builtinPdf/
    builtinData/
    officeEnvelope/
    config/
    imageMagick/
    sevenZip/
    pandoc/
    sqlite/
    font/

  workers/
    imageMagick.worker.ts
    sevenZip.worker.ts
    pandoc.worker.ts
    sqlite.worker.ts
    font.worker.ts      # optional
```

## Core TypeScript contracts

```ts
export type FormatId = string;

export interface ConversionInput {
  file: File;
  source: FormatSpec;
  target: FormatSpec;
  options?: ConvertOptions;
}

export interface ConversionOutput {
  blob: Blob;
  filename: string;
  format: FormatSpec;
}

export interface ConversionEdge {
  from: FormatId;
  to: FormatId;
  cost: number;
  handlerId: string;
  lossless: boolean;
}

export interface HandlerInput {
  file: File;
  source: FormatSpec;
  target: FormatSpec;
  options?: ConvertOptions;
}

export interface HandlerOutput {
  blob: Blob;
  filename: string;
  format: FormatSpec;
}

export interface ConversionHandler {
  id: string;
  label: string;
  edges: readonly ConversionEdge[];
  convert(input: HandlerInput): Promise<HandlerOutput>;
}
```

## Graph routing

Implement Dijkstra over `ConversionEdge[]`.

Rules:

- Direct routes preferred over multi-hop.
- Lossless routes preferred over lossy.
- Same-kind conversions cheaper than cross-kind conversions.
- Existing lightweight handlers should beat large WASM for common simple paths.
- WASM catch-all handlers should have higher edge cost unless they are the only path.

Examples:

```text
docx → html                     # office-envelope
odt → html                      # office-envelope
xlsx → html                     # office-envelope
html → md                       # builtin document/text
json5 → yaml                    # config/confbox
psd → png                       # imagemagick
tiff → jpg                      # imagemagick or existing image path
zip → tar.gz                    # sevenzip
ttf → woff2                     # font
sqlite → json                   # sqlite
sqlite → csv                    # sqlite or sqlite → json → csv
```

## Worker protocol

Use one shared protocol for WASM-backed handlers.

```ts
export interface WorkerConvertRequest {
  id: string;
  sourceId: FormatId;
  targetId: FormatId;
  filename: string;
  bytes: ArrayBuffer;
  options?: ConvertOptions;
}

export interface WorkerConvertSuccess {
  id: string;
  ok: true;
  filename: string;
  mime: string;
  bytes: ArrayBuffer;
}

export interface WorkerConvertFailure {
  id: string;
  ok: false;
  error: string;
}

export type WorkerConvertResponse = WorkerConvertSuccess | WorkerConvertFailure;
```

## Handler plan

### 1. Existing handlers wrapper phase

Wrap current direct functions as graph handlers before adding new engines.

- `builtin-image`: current JSquash/raster/vector image paths.
- `builtin-media`: current FFmpeg audio/video paths.
- `builtin-pdf`: current PDF text/image helpers.
- `builtin-data`: current CSV/JSON/XML/YAML/TOML helpers.
- `office-envelope`: current vendored envelope worker.

Keep public API:

```ts
convertOne(file, source, target, options, onProgress)
```

Internally it should route and execute graph steps.

### 2. Office envelope handler

Expose only these direct edges:

```text
docx → html
pptx → html
xlsx → html
odt → html
odp → html
ods → html
```

Let graph discover:

```text
docx → html → md
docx → html → txt
odp → html → json
```

### 3. Config handler with `confbox`

Install:

```bash
bun add confbox
```

Edges:

```text
json ↔ yaml
json ↔ toml
json ↔ ini
json ↔ json5
json ↔ jsonc
yaml ↔ toml
yaml ↔ ini
toml ↔ ini
```

Implementation:

```text
source text → unknown data IR → target serializer
```

No worker required initially.

### 4. ImageMagick WASM handler

Install:

```bash
bun add @imagemagick/magick-wasm
```

Assets:

```text
assets/magick/magick.wasm
```

Update `postinstall` to copy the WASM.

Worker:

```text
app/lib/convert/handlers/imageMagick/imageMagick.worker.ts
```

Initial edges:

```text
psd/exr/dds/tga/pcx/xbm/xpm/tiff/ico/bmp/heic → png
png/jpg/webp/gif/bmp/tiff/ico → png/jpg/webp/bmp/tiff/ico
```

Prefer existing JSquash for common web formats by assigning ImageMagick a higher cost for `png/jpg/webp/avif` paths.

### 5. 7-Zip WASM handler

Install:

```bash
bun add 7z-wasm
```

Worker:

```text
app/lib/convert/handlers/sevenZip/sevenZip.worker.ts
```

Initial edges:

```text
zip ↔ 7z
zip ↔ tar
zip ↔ tar.gz
zip ↔ tar.xz
zip ↔ tar.bz2
tar ↔ gz/bz2/xz compressed tar variants
```

Start with archive-to-archive only. Defer multi-file extraction UI.

### 6. Font handler

Install:

```bash
bun add opentype.js woff2-encoder svg-pathdata
```

Initial edges:

```text
ttf → otf
ttf → woff2
otf → woff2
woff → otf
woff2 → otf
svg → otf
ttf/otf/woff/woff2 → svg
```

Worker optional. Use worker if parsing large fonts causes jank.

### 7. SQLite WASM handler

Install:

```bash
bun add @sqlite.org/sqlite-wasm
```

Worker:

```text
app/lib/convert/handlers/sqlite/sqlite.worker.ts
```

Initial edges:

```text
sqlite → json
sqlite → csv
json → sqlite
csv → sqlite
```

Multi-table strategy:

- `sqlite → json`: object keyed by table name.
- `sqlite → csv`: if one table, single CSV.
- If multiple tables, either throw a clear error initially or emit a ZIP after 7z support is ready.

### 8. Pandoc WASM handler

Implement last.

Worker:

```text
app/lib/convert/handlers/pandoc/pandoc.worker.ts
```

Initial from formats:

```text
md, html, docx, odt, epub, rst, latex, tex, asciidoc, adoc, org, fb2, ipynb, csv, tsv
```

Initial to formats:

```text
html, md, docx, odt, epub, rtf, txt, pptx
```

Skip PDF output initially.

Cost rules:

- `office-envelope` cheaper for Office/OpenDocument → HTML preview.
- `pandoc` cheaper for real document-to-document conversions like `docx → md`, `md → docx`, `odt → epub`.

## UI integration

The graph refactor is not complete unless it is connected to the conversion UI. Conversion engines are only useful if the UI can discover and display their target formats for the selected file.

### Required UI behavior

When the user selects or drops files:

1. Detect each file's `FormatSpec` using the existing filename/MIME detection.
2. Ask the conversion graph for reachable targets from that source format.
3. Populate the target dropdown from graph results, not from hardcoded category lists.
4. Disable or hide target kinds that are not reachable for the selected file set.
5. On conversion, route through the graph and execute the selected path.

Replace static target calculation:

```ts
targetsFor(source)
```

with graph reachability:

```ts
graph.reachableTargets(source.id)
```

The dropdown must automatically gain new targets as handlers register edges. For example, after ImageMagick registers `psd → png`, selecting a `.psd` file should show PNG/JPG/WebP/etc. as valid targets without adding a special UI case.

### Multi-file UI behavior

If multiple files are selected and they do **not** all share the same detected source format, do not show a global "Convert all to" dropdown. Mixed source formats make that control confusing even if some targets overlap.

```ts
const sourceIds = new Set(selectedFiles.map((file) => file.source.id));
const canShowConvertAllTo = sourceIds.size === 1;
```

Behavior:

- One file selected: show target dropdown from `graph.reachableTargets(source.id)`.
- Multiple files with the same source format: show "Convert all to" from that format's reachable targets.
- Multiple files with different source formats: hide the global "Convert all to" dropdown.

For mixed-format selections, show per-file conversion controls later if needed, or show a clear helper message:

```text
Select files with the same format to convert them together.
```

### Route-aware labels

The UI may optionally show route details in tooltips or helper text:

```text
DOCX → Markdown via Pandoc
ODT → HTML via Office Envelope
PSD → PNG via ImageMagick
ZIP → TAR.GZ via 7-Zip
```

This requires a UI-safe graph method:

```ts
graph.bestRoute(source.id, target.id)
```

### Target grouping

Keep the current grouped dropdown UX, but source groups from reachable target `kind` values:

```ts
const reachableTargets = graph.reachableTargets(source.id);
const visibleGroups = groupBy(reachableTargets, (target) => target.kind);
```

Do not show empty groups.

### Warmup behavior

Target discovery must not require loading heavy WASM. Handler edges should be statically declared up front. WASM initialization should happen only when a route is executed, or during explicit lightweight warmup after the user chooses a target.

### Acceptance criteria

- Dropping a `.docx` shows graph-derived document/text targets like HTML/MD/TXT/JSON and Pandoc targets once Pandoc is enabled.
- Dropping a `.odt` shows HTML/MD/TXT/JSON through the envelope graph path.
- Dropping a `.psd` shows image targets once ImageMagick is enabled.
- Dropping a `.zip` shows archive targets once 7-Zip is enabled.
- Dropping a `.ttf` shows font targets once the font handler is enabled.
- Dropping a `.sqlite`/`.db` shows JSON/CSV targets once SQLite is enabled.
- No handler-specific UI conditionals are needed for normal target discovery.

Progress model:

```text
0–5% route setup
5–95% route steps
95–100% final blob
```

For multi-hop routes, divide progress by step count.

## Recommended implementation order

1. Add core graph types and route finder.
2. Wrap existing conversions as graph handlers.
3. Preserve `convertOne` API but execute graph routes internally.
4. Replace `targetsFor()` with graph reachability.
5. Move envelope worker into an `office-envelope` handler.
6. Add `confbox` config handler.
7. Add ImageMagick WASM handler.
8. Add 7-Zip WASM handler.
9. Add font handler.
10. Add SQLite WASM handler.
11. Add Pandoc WASM handler last.

## Verification strategy

After each phase:

```bash
bun run build
```

Add small fixture-style smoke checks where practical:

- `json → yaml → json`
- `docx → html`
- `odt → html`
- `png → jpg`
- `psd → png` once ImageMagick is added
- `zip → tar` once 7z is added
- `ttf → woff2` once font handler is added
- `sqlite → json` once SQLite is added
- `md → docx` once Pandoc is added

## Licensing notes

- `p2r3/convert` is GPL-2.0.
- `p2r3/envelope` is treated as GPL per project context.
- Pandoc is GPL.
- FFmpeg WASM builds may be GPL depending on codecs enabled.
- ImageMagick WASM is Apache-2.0.
- 7-Zip WASM/LZMA components are LGPL-ish; verify exact package license before distribution.
- `confbox`, `opentype.js`, `svg-pathdata` are permissive.
- `woff2-encoder` uses WASM internally; verify package license.
- If convrtr is distributed with GPL engines, treat the app as GPL-compatible.
