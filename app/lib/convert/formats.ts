/**
 * Canonical format registry. Every format the engine understands has:
 *  - id        : lowercase canonical extension ("jpg", not "jpeg")
 *  - aliases   : alternate extensions / mime parts that map to the same id
 *  - kind      : the "matter" the format belongs to
 *  - mime      : preferred MIME type for the produced Blob
 *  - lossless  : whether encoding into this format preserves all source data
 */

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

export interface FormatSpec {
  id: string;
  label: string;
  aliases: string[];
  kind: Matter;
  mime: string;
  lossless: boolean;
}

export const FORMATS: FormatSpec[] = [
  // -------------------------- raster images --------------------------
  {
    id: "jpg",
    label: "JPG",
    aliases: ["jpeg", "jpe", "jfif"],
    kind: "image",
    mime: "image/jpeg",
    lossless: false,
  },
  { id: "png", label: "PNG", aliases: [], kind: "image", mime: "image/png", lossless: true },
  { id: "webp", label: "WEBP", aliases: [], kind: "image", mime: "image/webp", lossless: true },
  { id: "avif", label: "AVIF", aliases: [], kind: "image", mime: "image/avif", lossless: true },
  { id: "gif", label: "GIF", aliases: [], kind: "image", mime: "image/gif", lossless: true },
  { id: "bmp", label: "BMP", aliases: [], kind: "image", mime: "image/bmp", lossless: true },
  {
    id: "tiff",
    label: "TIFF",
    aliases: ["tif"],
    kind: "image",
    mime: "image/tiff",
    lossless: true,
  },
  {
    id: "ico",
    label: "ICO",
    aliases: ["cur"],
    kind: "image",
    mime: "image/x-icon",
    lossless: true,
  },
  {
    id: "heic",
    label: "HEIC",
    aliases: ["heif"],
    kind: "image",
    mime: "image/heic",
    lossless: false,
  },
  { id: "jxl", label: "JXL", aliases: [], kind: "image", mime: "image/jxl", lossless: true },
  {
    id: "j2k",
    label: "J2K",
    aliases: ["j2c", "jpc", "jpx", "jp2"],
    kind: "image",
    mime: "image/jp2",
    lossless: true,
  },
  { id: "dng", label: "DNG", aliases: [], kind: "image", mime: "image/dng", lossless: true },
  { id: "raw", label: "RAW", aliases: [], kind: "image", mime: "image/x-raw", lossless: true },
  {
    id: "pgm",
    label: "PGM",
    aliases: [],
    kind: "image",
    mime: "image/x-portable-graymap",
    lossless: true,
  },
  {
    id: "ppm",
    label: "PPM",
    aliases: [],
    kind: "image",
    mime: "image/x-portable-pixmap",
    lossless: true,
  },
  {
    id: "pnm",
    label: "PNM",
    aliases: [],
    kind: "image",
    mime: "image/x-portable-anymap",
    lossless: true,
  },
  {
    id: "pbm",
    label: "PBM",
    aliases: [],
    kind: "image",
    mime: "image/x-portable-bitmap",
    lossless: true,
  },
  { id: "pgx", label: "PGX", aliases: [], kind: "image", mime: "image/x-jpeg-ls", lossless: true },

  // -------------------------- vector images --------------------------
  {
    id: "svg",
    label: "SVG",
    aliases: ["svgz"],
    kind: "image",
    mime: "image/svg+xml",
    lossless: true,
  },

  // -------------------------- raw images -----------------------------
  {
    id: "nef",
    label: "NEF",
    aliases: ["nrw"],
    kind: "image",
    mime: "image/x-nikon-nef",
    lossless: true,
  },
  {
    id: "orf",
    label: "ORF",
    aliases: [],
    kind: "image",
    mime: "image/x-olympus-orf",
    lossless: true,
  },
  {
    id: "raf",
    label: "RAF",
    aliases: [],
    kind: "image",
    mime: "image/x-fujifilm-raf",
    lossless: true,
  },
  {
    id: "arw",
    label: "ARW",
    aliases: ["arq", "srf", "sr2", "srf2"],
    kind: "image",
    mime: "image/x-sony-arw",
    lossless: true,
  },
  {
    id: "cr2",
    label: "CR2",
    aliases: ["cr3"],
    kind: "image",
    mime: "image/x-canon-cr2",
    lossless: true,
  },
  {
    id: "crw",
    label: "CRW",
    aliases: [],
    kind: "image",
    mime: "image/x-canon-crw",
    lossless: true,
  },
  {
    id: "k25",
    label: "K25",
    aliases: [],
    kind: "image",
    mime: "image/x-kodak-k25",
    lossless: true,
  },
  {
    id: "kdc",
    label: "KDC",
    aliases: [],
    kind: "image",
    mime: "image/x-kodak-kdc",
    lossless: true,
  },
  {
    id: "dcr",
    label: "DCR",
    aliases: [],
    kind: "image",
    mime: "image/x-kodak-dcr",
    lossless: true,
  },
  {
    id: "mef",
    label: "MEF",
    aliases: [],
    kind: "image",
    mime: "image/x-mamiya-mef",
    lossless: true,
  },
  { id: "mos", label: "MOS", aliases: [], kind: "image", mime: "image/x-leaf-mos", lossless: true },
  {
    id: "mrw",
    label: "MRW",
    aliases: [],
    kind: "image",
    mime: "image/x-minolta-mrw",
    lossless: true,
  },
  {
    id: "pef",
    label: "PEF",
    aliases: [],
    kind: "image",
    mime: "image/x-pentax-pef",
    lossless: true,
  },
  { id: "sr2", label: "SR2", aliases: [], kind: "image", mime: "image/x-sony-sr2", lossless: true },
  { id: "srf", label: "SRF", aliases: [], kind: "image", mime: "image/x-sony-srf", lossless: true },
  {
    id: "srw",
    label: "SRW",
    aliases: [],
    kind: "image",
    mime: "image/x-samsung-srw",
    lossless: true,
  },
  {
    id: "x3f",
    label: "X3F",
    aliases: [],
    kind: "image",
    mime: "image/x-sigma-x3f",
    lossless: true,
  },
  {
    id: "erf",
    label: "ERF",
    aliases: [],
    kind: "image",
    mime: "image/x-epson-erf",
    lossless: true,
  },
  {
    id: "rw2",
    label: "RW2",
    aliases: [],
    kind: "image",
    mime: "image/x-panasonic-rw2",
    lossless: true,
  },
  {
    id: "rwl",
    label: "RWL",
    aliases: [],
    kind: "image",
    mime: "image/x-leica-rwl",
    lossless: true,
  },
  // Additional RAW camera formats
  {
    id: "cr3",
    label: "CR3",
    aliases: [],
    kind: "image",
    mime: "image/x-canon-cr3",
    lossless: true,
  },
  {
    id: "3fr",
    label: "3FR",
    aliases: [],
    kind: "image",
    mime: "image/x-hasselblad-3fr",
    lossless: true,
  },
  {
    id: "iiq",
    label: "IIQ",
    aliases: [],
    kind: "image",
    mime: "image/x-phaseone-iiq",
    lossless: true,
  },
  {
    id: "nrw",
    label: "NRW",
    aliases: [],
    kind: "image",
    mime: "image/x-nikon-nrw",
    lossless: true,
  },
  {
    id: "fff",
    label: "FFF",
    aliases: [],
    kind: "image",
    mime: "image/x-hasselblad-fff",
    lossless: true,
  },
  {
    id: "bay",
    label: "BAY",
    aliases: [],
    kind: "image",
    mime: "image/x-casio-bay",
    lossless: true,
  },
  {
    id: "cap",
    label: "CAP",
    aliases: [],
    kind: "image",
    mime: "image/x-phaseone-cap",
    lossless: true,
  },
  {
    id: "dcs",
    label: "DCS",
    aliases: [],
    kind: "image",
    mime: "image/x-kodak-dcs",
    lossless: true,
  },
  {
    id: "drf",
    label: "DRF",
    aliases: [],
    kind: "image",
    mime: "image/x-kodak-drf",
    lossless: true,
  },
  {
    id: "ptx",
    label: "PTX",
    aliases: [],
    kind: "image",
    mime: "image/x-pentax-ptx",
    lossless: true,
  },
  {
    id: "mdc",
    label: "MDC",
    aliases: [],
    kind: "image",
    mime: "image/x-minolta-mdc",
    lossless: true,
  },
  { id: "r3d", label: "R3D", aliases: [], kind: "image", mime: "image/x-red-r3d", lossless: true },

  // -------------------------- audio ---------------------------
  {
    id: "mp3",
    label: "MP3",
    aliases: ["mp2", "mp1"],
    kind: "audio",
    mime: "audio/mpeg",
    lossless: false,
  },
  { id: "wav", label: "WAV", aliases: ["wave"], kind: "audio", mime: "audio/wav", lossless: true },
  {
    id: "aiff",
    label: "AIFF",
    aliases: ["aif", "aifc"],
    kind: "audio",
    mime: "audio/aiff",
    lossless: true,
  },
  { id: "flac", label: "FLAC", aliases: [], kind: "audio", mime: "audio/flac", lossless: true },
  { id: "ogg", label: "OGG", aliases: ["oga"], kind: "audio", mime: "audio/ogg", lossless: false },
  { id: "opus", label: "OPUS", aliases: [], kind: "audio", mime: "audio/opus", lossless: false },
  {
    id: "m4a",
    label: "M4A",
    aliases: ["mp4", "m4b"],
    kind: "audio",
    mime: "audio/mp4",
    lossless: false,
  },
  { id: "aac", label: "AAC", aliases: [], kind: "audio", mime: "audio/aac", lossless: false },
  { id: "wma", label: "WMA", aliases: [], kind: "audio", mime: "audio/x-ms-wma", lossless: false },
  { id: "amr", label: "AMR", aliases: ["3ga"], kind: "audio", mime: "audio/amr", lossless: false },
  { id: "weba", label: "WebA", aliases: [], kind: "audio", mime: "audio/webm", lossless: false },
  {
    id: "dss",
    label: "DSS",
    aliases: ["ds2"],
    kind: "audio",
    mime: "audio/x-dss",
    lossless: false,
  },
  { id: "gsm", label: "GSM", aliases: [], kind: "audio", mime: "audio/x-gsm", lossless: false },
  {
    id: "voc",
    label: "VOC",
    aliases: [],
    kind: "audio",
    mime: "audio/x-creative-voc",
    lossless: false,
  },
  { id: "s3m", label: "S3M", aliases: [], kind: "audio", mime: "audio/x-s3m", lossless: false },
  { id: "it", label: "IT", aliases: [], kind: "audio", mime: "audio/x-it", lossless: false },
  { id: "xm", label: "XM", aliases: [], kind: "audio", mime: "audio/x-xm", lossless: false },
  { id: "mod", label: "MOD", aliases: [], kind: "audio", mime: "audio/x-mod", lossless: false },

  // -------------------------- video ---------------------------
  {
    id: "mp4",
    label: "MP4",
    aliases: ["m4v", "m4p"],
    kind: "video",
    mime: "video/mp4",
    lossless: false,
  },
  {
    id: "mov",
    label: "MOV",
    aliases: ["qt"],
    kind: "video",
    mime: "video/quicktime",
    lossless: false,
  },
  { id: "webm", label: "WEBM", aliases: [], kind: "video", mime: "video/webm", lossless: false },
  {
    id: "mkv",
    label: "MKV",
    aliases: ["mk3d", "mks"],
    kind: "video",
    mime: "video/x-matroska",
    lossless: false,
  },
  { id: "avi", label: "AVI", aliases: [], kind: "video", mime: "video/x-msvideo", lossless: false },
  {
    id: "mpeg",
    label: "MPEG",
    aliases: ["mpg", "mpe", "m2v"],
    kind: "video",
    mime: "video/mpeg",
    lossless: false,
  },
  { id: "ts", label: "TS", aliases: ["m2ts"], kind: "video", mime: "video/mp2t", lossless: false },
  { id: "vob", label: "VOB", aliases: [], kind: "video", mime: "video/x-ms-vob", lossless: false },
  {
    id: "flv",
    label: "FLV",
    aliases: ["f4v"],
    kind: "video",
    mime: "video/x-flv",
    lossless: false,
  },
  {
    id: "swf",
    label: "SWF",
    aliases: [],
    kind: "video",
    mime: "application/x-shockwave-flash",
    lossless: false,
  },
  {
    id: "wmv",
    label: "WMV",
    aliases: [],
    kind: "video",
    mime: "video/x-ms-wmv",
    lossless: false,
  },
  {
    id: "rm",
    label: "RM",
    aliases: ["rmvb", "ram", "ra"],
    kind: "video",
    mime: "video/x-pn-realvideo",
    lossless: false,
  },
  { id: "3gp", label: "3GP", aliases: ["3g2"], kind: "video", mime: "video/3gpp", lossless: false },
  { id: "mxf", label: "MXF", aliases: [], kind: "video", mime: "application/mxf", lossless: false },
  { id: "nsv", label: "NSV", aliases: [], kind: "video", mime: "video/x-nsv", lossless: false },
  { id: "nut", label: "NUT", aliases: [], kind: "video", mime: "video/x-nut", lossless: false },

  // ------------------------ documents -------------------------
  {
    id: "pdf",
    label: "PDF",
    aliases: [],
    kind: "document",
    mime: "application/pdf",
    lossless: true,
  },
  {
    id: "docx",
    label: "DOCX",
    aliases: ["doc", "dot", "dotx", "docm"],
    kind: "document",
    mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    lossless: true,
  },
  {
    id: "rtf",
    label: "RTF",
    aliases: [],
    kind: "document",
    mime: "application/rtf",
    lossless: true,
  },
  {
    id: "odt",
    label: "ODT",
    aliases: ["ott"],
    kind: "document",
    mime: "application/vnd.oasis.opendocument.text",
    lossless: true,
  },
  {
    id: "pptx",
    label: "PPTX",
    aliases: ["ppt", "pps", "potx", "potm", "pptm"],
    kind: "document",
    mime: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    lossless: true,
  },
  {
    id: "odp",
    label: "ODP",
    aliases: ["otp"],
    kind: "document",
    mime: "application/vnd.oasis.opendocument.presentation",
    lossless: true,
  },
  {
    id: "epub",
    label: "EPUB",
    aliases: [],
    kind: "document",
    mime: "application/epub+zip",
    lossless: true,
  },
  {
    id: "mobi",
    label: "MOBI",
    aliases: [],
    kind: "document",
    mime: "application/x-mobipocket-ebook",
    lossless: true,
  },
  {
    id: "azw",
    label: "AZW",
    aliases: ["azw3"],
    kind: "document",
    mime: "application/vnd.amazon.ebook",
    lossless: true,
  },
  {
    id: "fb2",
    label: "FB2",
    aliases: [],
    kind: "document",
    mime: "application/x-fictionbook+xml",
    lossless: true,
  },
  {
    id: "lit",
    label: "LIT",
    aliases: [],
    kind: "document",
    mime: "application/x-ms-reader",
    lossless: true,
  },
  {
    id: "lrf",
    label: "LRF",
    aliases: [],
    kind: "document",
    mime: "application/x-lrf",
    lossless: true,
  },
  {
    id: "pdb",
    label: "PDB",
    aliases: [],
    kind: "document",
    mime: "application/x-palm-database",
    lossless: true,
  },
  {
    id: "pml",
    label: "PML",
    aliases: [],
    kind: "document",
    mime: "application/x-palm-database",
    lossless: true,
  },
  {
    id: "rb",
    label: "RB",
    aliases: [],
    kind: "document",
    mime: "application/x-rb",
    lossless: true,
  },
  {
    id: "snb",
    label: "SNB",
    aliases: [],
    kind: "document",
    mime: "application/x-snb",
    lossless: true,
  },
  {
    id: "tcr",
    label: "TCR",
    aliases: [],
    kind: "document",
    mime: "application/x-tcr",
    lossless: true,
  },
  {
    id: "html",
    label: "HTML",
    aliases: ["htm", "xml"],
    kind: "document",
    mime: "text/html",
    lossless: true,
  },
  {
    id: "md",
    label: "MD",
    aliases: ["markdown", "text"],
    kind: "document",
    mime: "text/markdown",
    lossless: true,
  },
  {
    id: "txt",
    label: "TXT",
    aliases: ["log"],
    kind: "document",
    mime: "text/plain",
    lossless: true,
  },
  // -------------------------- tabular -------------------------
  {
    id: "xlsx",
    label: "XLSX",
    aliases: ["xls", "xlsm", "xlsb", "xltx", "xltm"],
    kind: "tabular",
    mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    lossless: true,
  },
  { id: "csv", label: "CSV", aliases: [], kind: "tabular", mime: "text/csv", lossless: true },
  {
    id: "tsv",
    label: "TSV",
    aliases: [],
    kind: "tabular",
    mime: "text/tab-separated-values",
    lossless: true,
  },
  {
    id: "ods",
    label: "ODS",
    aliases: ["fods"],
    kind: "tabular",
    mime: "application/vnd.oasis.opendocument.spreadsheet",
    lossless: true,
  },
  {
    id: "sxc",
    label: "SXC",
    aliases: [],
    kind: "tabular",
    mime: "application/vnd.sun.xml.calc",
    lossless: true,
  },
  {
    id: "dif",
    label: "DIF",
    aliases: [],
    kind: "tabular",
    mime: "application/x-dif",
    lossless: true,
  },
  {
    id: "slk",
    label: "SLK",
    aliases: [],
    kind: "tabular",
    mime: "text/spreadsheet",
    lossless: true,
  },
  { id: "prn", label: "PRN", aliases: [], kind: "tabular", mime: "text/prn", lossless: true },
  {
    id: "numbers",
    label: "Numbers",
    aliases: [],
    kind: "tabular",
    mime: "application/vnd.apple.numbers",
    lossless: true,
  },

  // ------------------------- structured data ------------------
  {
    id: "json",
    label: "JSON",
    aliases: ["jsonl", "ndjson"],
    kind: "data",
    mime: "application/json",
    lossless: true,
  },
  {
    id: "har",
    label: "HAR",
    aliases: [],
    kind: "data",
    mime: "application/json",
    lossless: true,
  },
  { id: "xml", label: "XML", aliases: [], kind: "data", mime: "application/xml", lossless: true },
  { id: "yaml", label: "YAML", aliases: ["yml"], kind: "data", mime: "text/yaml", lossless: true },
  { id: "toml", label: "TOML", aliases: [], kind: "data", mime: "text/toml", lossless: true },
  {
    id: "ini",
    label: "INI",
    aliases: ["cfg", "conf"],
    kind: "data",
    mime: "text/plain",
    lossless: true,
  },
  {
    id: "properties",
    label: "Properties",
    aliases: ["props"],
    kind: "data",
    mime: "text/plain",
    lossless: true,
  },
  {
    id: "plist",
    label: "Plist",
    aliases: [],
    kind: "data",
    mime: "application/x-plist",
    lossless: true,
  },
  {
    id: "sqlite",
    label: "SQLite",
    aliases: ["db", "sqlite3"],
    kind: "data",
    mime: "application/x-sqlite3",
    lossless: true,
  },

  // -------------------------- archive formats --------------------------
  {
    id: "zip",
    label: "ZIP",
    aliases: [],
    kind: "archive",
    mime: "application/zip",
    lossless: true,
  },
  {
    id: "7z",
    label: "7Z",
    aliases: ["7zip"],
    kind: "archive",
    mime: "application/x-7z-compressed",
    lossless: true,
  },
  {
    id: "tar",
    label: "TAR",
    aliases: [],
    kind: "archive",
    mime: "application/x-tar",
    lossless: true,
  },
  {
    id: "gz",
    label: "GZ",
    aliases: ["gzip", "tgz", "tar.gz"],
    kind: "archive",
    mime: "application/gzip",
    lossless: true,
  },
  {
    id: "bz2",
    label: "BZ2",
    aliases: ["tbz2", "tar.bz2"],
    kind: "archive",
    mime: "application/x-bzip2",
    lossless: true,
  },
  {
    id: "xz",
    label: "XZ",
    aliases: ["txz", "tar.xz"],
    kind: "archive",
    mime: "application/x-xz",
    lossless: true,
  },
  {
    id: "lzma",
    label: "LZMA",
    aliases: [],
    kind: "archive",
    mime: "application/x-lzma",
    lossless: true,
  },
  {
    id: "iso",
    label: "ISO",
    aliases: [],
    kind: "archive",
    mime: "application/x-iso9660-image",
    lossless: true,
  },
  {
    id: "cab",
    label: "CAB",
    aliases: [],
    kind: "archive",
    mime: "application/vnd.ms-cab-compressed",
    lossless: true,
  },
  {
    id: "wim",
    label: "WIM",
    aliases: [],
    kind: "archive",
    mime: "application/x-wim",
    lossless: true,
  },
  {
    id: "zst",
    label: "ZST",
    aliases: ["zstd", "tar.zst"],
    kind: "archive",
    mime: "application/zstd",
    lossless: true,
  },
  {
    id: "rar",
    label: "RAR",
    aliases: [],
    kind: "archive",
    mime: "application/vnd.rar",
    lossless: true,
  },

  // -------------------------- font formats --------------------------
  { id: "ttf", label: "TTF", aliases: [], kind: "font", mime: "font/ttf", lossless: true },
  { id: "otf", label: "OTF", aliases: [], kind: "font", mime: "font/otf", lossless: true },
  { id: "woff", label: "WOFF", aliases: [], kind: "font", mime: "font/woff", lossless: true },
  { id: "woff2", label: "WOFF2", aliases: [], kind: "font", mime: "font/woff2", lossless: true },

  // -------------------------- config/data formats --------------------------
  {
    id: "json5",
    label: "JSON5",
    aliases: [],
    kind: "data",
    mime: "application/json5",
    lossless: true,
  },
  {
    id: "jsonc",
    label: "JSONC",
    aliases: [],
    kind: "data",
    mime: "application/json",
    lossless: true,
  },
];

const ID_INDEX = new Map<string, FormatSpec>();
for (const f of FORMATS) {
  ID_INDEX.set(f.id, f);
}
for (const f of FORMATS) {
  for (const a of f.aliases) {
    if (!ID_INDEX.has(a)) {
      ID_INDEX.set(a, f);
    }
  }
}

export function lookupFormat(idOrAlias: string): FormatSpec | undefined {
  return ID_INDEX.get(idOrAlias.toLowerCase().replace(/^\./, ""));
}

export function formatFromFilename(name: string): FormatSpec | undefined {
  const m = /\.([^.]+)$/i.exec(name);
  if (!m) return undefined;
  return lookupFormat(m[1]);
}

export function formatFromFile(file: File): FormatSpec | undefined {
  const byExt = formatFromFilename(file.name);
  if (byExt) return byExt;
  const mime = file.type.toLowerCase();
  for (const f of FORMATS) {
    if (f.mime === mime) return f;
  }
  return undefined;
}
