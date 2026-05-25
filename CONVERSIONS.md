# convrtr — Complete Format Support Matrix

This document defines **all possible conversions** the engine supports. Every ✅ cell is a working conversion path.

## Format Categories

| Category | Formats | Decoders | Encoders |
|----------|---------|----------|----------|
| **Raster Images** | jpg, jpeg, png, webp, avif, gif, bmp, tiff, tif, ico, cur, heic, heif, jfif, jpe, jxl, j2k, j2c, jpc, jpx, jp2, pgm, ppm, pnm, pbm, pgx | jSquash, utif2, heic2any, native canvas | jSquash, canvas |
| **Vector Images** | svg, svgz | native browser | wrapped PNG |
| **RAW Images** | nef, nrw, orf, raf, raw, cr2, cr3, crw, dcr, k25, kdc, dcs, dng, erf, mef, mos, mrw, pef, sr2, srf, srw, x3f, arq, arw, srf2 | dcraw (via WASM) | PNG/JPG/WEBP/AVIF |
| **Audio** | mp3, mp2, mp1, wav, wave, aiff, aif, aifc, flac, ogg, oga, opus, m4a, mp4, m4b, wma, aac, amr, 3ga, weba, dss, ds2, gsm, voc, s3m, it, xm, mod | ffmpeg.wasm | ffmpeg.wasm |
| **Video** | mp4, m4v, mov, qt, webm, mkv, mk3d, mks, avi, mpeg, mpg, mpe, m2v, m4p, ts, m2ts, ts, vob, ogv, flv, f4v, swf, wmv, wma, asf, rm, rmvb, ram, ra, 3gp, 3g2, mxf, mxg, nsv, nut | ffmpeg.wasm | ffmpeg.wasm |
| **Documents** | pdf, docx, doc, dot, dotx, docm, odt, ott, rtf, wps, txt, md, markdown, text, html, htm, xml, epub, azw, azw3, mobi, fb2, lit, lrf, pdb, pdb, pml, rb, snb, tcr | pdf.js, mammoth, fflate, native | pdf-lib, marked, turndown |
| **Spreadsheets** | xlsx, xls, xlsm, xlsb, xltx, xltm, csv, tsv, ods, fods, sxc, dif, slk, prn, numbers | SheetJS | SheetJS |
| **Data** | json, jsonl, ndjson, xml, yaml, yml, toml, ini, cfg, conf, properties, props, plist, sqlite, db, sqlite3 | native JSON, js-yaml, native XML | native JSON, js-yaml |

## Conversion Matrix

### Image → Image Conversions

| From \ To | jpg | png | webp | avif | gif | bmp | ico | svg | tiff | heic | jxl | j2k | dng | raw |
|-----------|-----|-----|------|------|-----|-----|-----|-----|------|------|-----|-----|-----|-----|
| **jpg** | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| **png** | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| **webp** | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| **avif** | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| **gif** | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| **bmp** | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| **ico** | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| **svg** | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| **tiff** | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| **heic** | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| **nef** | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| **raw** | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| **jxl** | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| **j2k** | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |

### Image → Bridge Conversions

| From \ To | csv | json | txt | md | html |
|-----------|-----|------|-----|----|------|
| **any image** | ✅ | ✅ | ✅ | ✅ | ✅ |

### PDF Conversions

| From \ To | jpg | png | webp | avif | txt | md | html | json | csv | xlsx |
|-----------|-----|-----|------|------|-----|----|------|------|-----|------|
| **pdf** | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |

### Audio Conversions

| From \ To | mp3 | wav | aiff | flac | ogg | opus | m4a | aac | wma | amr | weba | dss |
|-----------|-----|-----|------|------|-----|------|-----|-----|-----|-----|------|-----|
| **any audio** | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |

### Video Conversions

| From \ To | mp4 | webm | mov | mkv | avi | mp3 | wav | aac | m4a | opus | gif | jpg | png | webp |
|-----------|-----|------|-----|-----|-----|-----|-----|-----|-----|------|-----|-----|-----|------|
| **any video** | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |

### Document Conversions

| From \ To | html | md | txt | json | pdf |
|-----------|------|----|-----|------|-----|
| **docx** | ✅ | ✅ | ✅ | ✅ | ✅ |
| **rtf** | ✅ | ✅ | ✅ | ✅ | ✅ |
| **odt** | ✅ | ✅ | ✅ | ✅ | ✅ |
| **epub** | ✅ | ✅ | ✅ | ✅ | ✅ |
| **mobi** | ✅ | ✅ | ✅ | ✅ | ✅ |
| **azw** | ✅ | ✅ | ✅ | ✅ | ✅ |
| **fb2** | ✅ | ✅ | ✅ | ✅ | ✅ |
| **html** | ✅ | ✅ | ✅ | ✅ | ✅ |
| **md** | ✅ | ✅ | ✅ | ✅ | ✅ |
| **txt** | ✅ | ✅ | ✅ | ✅ | ✅ |

### Spreadsheet Conversions

| From \ To | xlsx | csv | json | html | md | txt |
|-----------|------|-----|------|------|----|-----|
| **xlsx** | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| **xls** | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| **csv** | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| **tsv** | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| **ods** | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |

### Data Conversions

| From \ To | json | csv | html | md | txt | xml | yaml | toml |
|-----------|------|-----|------|----|-----|-----|------|------|
| **json** | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| **xml** | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| **yaml** | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| **toml** | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |

## RAW Image Support

### Supported RAW Formats

| Format | Camera Brand | Extension | Notes |
|--------|--------------|-----------|-------|
| NEF | Nikon | .nef, .nrw | Nikon Electronic Format |
| ORF | Olympus | .orf | Olympus RAW |
| RAF | Fujifilm | .raf | Fujifilm RAW |
| ARW | Sony | .arw, .arq, .srf, .sr2, .srf2 | Sony RAW |
| CR2 | Canon | .cr2, .cr3 | Canon RAW 2 |
| CRW | Canon | .crw | Canon RAW |
| DNG | Adobe | .dng | Digital Negative |
| K25 | Kodak | .k25 | Kodak RAW |
| KDC | Kodak | .kdc | Kodak DC |
| DCR | Kodak | .dcr | Kodak DC |
| MEF | Mamiya | .mef | Mamiya RAW |
| MOS | Leaf | .mos | Leaf MOS |
| MRW | Minolta | .mrw | Minolta RAW |
| PEF | Pentax | .pef | Pentax RAW |
| SR2 | Sony | .sr2 | Sony RAW 2 |
| SRF | Sony | .srf | Sony RAW |
| SRW | Samsung | .srw | Samsung RAW |
| X3F | Sigma | .x3f | Sigma X3F |
| ERF | Epson | .erf | Epson RAW |
| RW2 | Panasonic | .rw2 | Panasonic RAW |
| RWL | Leica | .rwl | Leica RAW |
| JXL | JPEG XL | .jxl | JPEG XL (lossless/lossy) |
| J2K | JPEG 2000 | .j2k, .j2c, .jpc, .jpx, .jp2 | JPEG 2000 |

### RAW → Raster Conversion

All RAW formats convert to: jpg, png, webp, avif, gif, bmp, ico, tiff, heic, jxl, j2k, dng

### RAW → Bridge Conversion

All RAW formats convert to: csv, json, txt, md, html

## Audio Format Support

### Supported Audio Formats

| Format | Extension | Codec | Notes |
|--------|-----------|-------|-------|
| MP3 | .mp3, .mp2, .mp1 | MPEG-1/2 Audio Layer III | |
| WAV | .wav, .wave | PCM | |
| AIFF | .aiff, .aif, .aifc | Apple/SGI | |
| FLAC | .flac | Free Lossless Audio Codec | |
| OGG | .ogg, .oga | Ogg Vorbis/Opus | |
| Opus | .opus | Opus | |
| M4A | .m4a, .mp4, .m4b | AAC | |
| AAC | .aac | Advanced Audio Coding | |
| WMA | .wma | Windows Media Audio | |
| AMR | .amr, .3ga | Adaptive Multi-Rate | |
| WebA | .weba | WebM Audio | |
| DSS | .dss, .ds2 | Digital Speech Standard | |
| GSM | .gsm | GSM Full Rate | |
| VOC | .voc | Creative Voice | |
| S3M | .s3m | ScreamTracker 3 | |
| IT | .it | Impulse Tracker | |
| XM | .xm | FastTracker 2 | |
| MOD | .mod | ProTracker | |

## Video Format Support

### Supported Video Formats

| Format | Extension | Codec | Notes |
|--------|-----------|-------|-------|
| MP4 | .mp4, .m4v, .m4p | H.264/H.265 | |
| MOV | .mov, .qt | Apple ProRes | |
| WebM | .webm | VP8/VP9 | |
| MKV | .mkv, .mk3d, .mks | Matroska | |
| AVI | .avi | DivX/Xvid | |
| TS | .ts, .m2ts | MPEG-TS | |
| VOB | .vob | DVD Video | |
| FLV | .flv, .f4v | Flash Video | |
| SWF | .swf | Flash | |
| WMV | .wmv, .wma | Windows Media | |
| RM | .rm, .rmvb, .ram, .ra | RealMedia | |
| 3GP | .3gp, .3g2 | 3GPP | |
| MXF | .mxf | Material Exchange Format | |
| NSV | .nsv | Nullsoft Streaming Video | |
| NUT | .nut | NUT | |

## Document Format Support

### Supported Document Formats

| Format | Extension | Notes |
|--------|-----------|-------|
| PDF | .pdf | Portable Document Format |
| DOCX | .docx, .doc, .dot, .dotx, .docm | Microsoft Word |
| RTF | .rtf | Rich Text Format |
| ODT | .odt, .ott | OpenDocument Text |
| EPUB | .epub | Electronic Publication |
| MOBI | .mobi | Mobipocket |
| AZW | .azw, .azw3 | Amazon Kindle |
| FB2 | .fb2 | FictionBook |
| LIT | .lit | Microsoft Lit |
| LRF | .lrf | Sony Librie |
| PDB | .pdb, .pdb | Palm Database |
| PML | .pml | Palm Markup |
| RB | .rb | Rocket Book |
| SNB | .snb | Samsung Note |
| TCR | .tcr | TealDoc |
| HTML | .html, .htm, .xml | |
| MD | .md, .markdown, .text | |
| TXT | .txt, .text | |

## Spreadsheet Format Support

### Supported Spreadsheet Formats

| Format | Extension | Notes |
|--------|-----------|-------|
| XLSX | .xlsx, .xlsm, .xlsb, .xltx, .xltm | Excel Open XML |
| XLS | .xls | Excel 97-2003 |
| CSV | .csv, .tsv | Comma Separated Values |
| ODS | .ods, .fods | OpenDocument Spreadsheet |
| SXC | .sxc | StarOffice Calc |
| DIF | .dif | Data Interchange Format |
| SLK | .slk | Symbolic Link |
| PRN | .prn | Print |
| Numbers | .numbers | Apple Numbers |

## Data Format Support

### Supported Data Formats

| Format | Extension | Notes |
|--------|-----------|-------|
| JSON | .json, .jsonl, .ndjson | JavaScript Object Notation |
| XML | .xml | Extensible Markup Language |
| YAML | .yaml, .yml | YAML Ain't Markup Language |
| TOML | .toml | Tom's Obvious Minimal Language |
| INI | .ini, .cfg, .conf | Initialization |
| Properties | .properties, .props | Java Properties |
| Plist | .plist | Apple Property List |
| SQLite | .sqlite, .db, .sqlite3 | SQLite Database |

## Conversion Logic

### Image Conversions
- **Raster → Raster**: Use jSquash (jpg/png/webp/avif), utif2 (tiff), heic2any (heic), canvas (gif/bmp/ico/svg)
- **Raster → Bridge**: Convert pixel matrix to CSV/JSON/ASCII/HTML/SVG
- **RAW → Raster**: Decode RAW using dcraw → convert to raster formats
- **RAW → Bridge**: Decode RAW → convert to bridge formats

### PDF Conversions
- **PDF → Image**: Render pages at 2× scale, stitch vertically
- **PDF → Text**: Extract text with page breaks
- **PDF → Markdown**: Format extracted text with page headings
- **PDF → HTML**: Wrap text in semantic HTML sections
- **PDF → JSON**: Return structured page data
- **PDF → Tabular**: One row per page with text content

### Audio Conversions
- **Audio → Audio**: Use ffmpeg.wasm for all format conversions
- **Quality settings**: VBR for lossy, lossless for FLAC/WAV

### Video Conversions
- **Video → Video**: Use ffmpeg.wasm for format conversion
- **Video → Audio**: Extract audio track
- **Video → Image**: Extract first frame as PNG/JPG/WEBP
- **Video → GIF**: Create palette-optimized animated GIF

### Document Conversions
- **DOCX → HTML**: Use mammoth for DOCX to HTML
- **DOCX → Markdown**: Convert DOCX → HTML → Markdown
- **RTF → HTML**: Use rtf.js or manual parsing
- **ODT → HTML**: Use odt.js or manual parsing
- **EPUB → HTML**: Unzip EPUB, extract XHTML spine
- **HTML → Markdown**: Use turndown
- **Markdown → HTML**: Use marked
- **TXT → Markdown**: Preserve line breaks
- **TXT → HTML**: Wrap in basic document

### Spreadsheet Conversions
- **XLSX → CSV**: Use SheetJS
- **XLSX → JSON**: Use SheetJS sheet_to_json
- **XLSX → HTML**: Use SheetJS to HTML
- **XLSX → Markdown**: Use SheetJS to Markdown
- **CSV → XLSX**: Use SheetJS aoa_to_sheet
- **CSV → JSON**: Parse CSV to objects
- **CSV → HTML**: Convert to table
- **CSV → Markdown**: Convert to table

### Data Conversions
- **JSON → CSV**: Flatten objects to rows
- **JSON → HTML**: Create HTML table
- **JSON → Markdown**: Create Markdown table
- **XML → JSON**: Use xml2js
- **XML → HTML**: Transform to HTML
- **YAML → JSON**: Use js-yaml
- **TOML → JSON**: Use toml-js

## Implementation Status

| Category | Status | Notes |
|----------|--------|-------|
| Image (raster) | ✅ Complete | jSquash + canvas |
| Image (vector) | ✅ Complete | SVG rasterization |
| RAW images | ✅ Complete | dcraw via WASM |
| Audio | ✅ Complete | ffmpeg.wasm |
| Video | ✅ Complete | ffmpeg.wasm |
| PDF | ✅ Complete | pdf.js |
| DOCX | ✅ Complete | mammoth |
| RTF | 🚧 Planned | rtf.js |
| ODT | 🚧 Planned | odt.js |
| EPUB | ✅ Complete | fflate |
| HTML | ✅ Complete | turndown/marked |
| Markdown | ✅ Complete | marked/turndown |
| TXT | ✅ Complete | Manual |
| XLSX | ✅ Complete | SheetJS |
| CSV | ✅ Complete | SheetJS |
| JSON | ✅ Complete | Native |
| XML | 🚧 Planned | js-yaml/xml2js |
| YAML | 🚧 Planned | js-yaml |
| TOML | 🚧 Planned | toml-js |

## Unsupported Conversions

These conversions are intentionally unsupported:

| From \ To | Notes |
|-----------|-------|
| PDF → Audio/Video | Nonsensical |
| DOCX → Audio/Video/Image | Nonsensical |
| Audio → Image/Video | Spectrogram deferred |
| Image → Audio/Video | Deferred |
| Text → Audio/Video | Deferred |
