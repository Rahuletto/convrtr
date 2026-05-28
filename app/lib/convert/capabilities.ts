import { FORMATS, type FormatSpec, type Matter } from "@/lib/convert/formats";

// Image targets (raster + vector + raw)
const IMAGE_RASTER_TARGETS: ReadonlySet<string> = new Set([
  "jpg",
  "png",
  "webp",
  "avif",
  "gif",
  "bmp",
  "ico",
  "svg",
  "tiff",
  "heic",
  "jxl",
  "j2k",
  "dng",
  "raw",
  "pgm",
  "ppm",
  "pnm",
  "pbm",
  "pgx",
]);

const IMAGE_BRIDGE_TARGETS: ReadonlySet<string> = new Set([
  "csv",
  "json",
  "txt",
  "md",
  "html",
  "pdf",
]);

// PDF targets
const PDF_TARGETS: ReadonlySet<string> = new Set([
  "jpg",
  "png",
  "webp",
  "avif",
  "txt",
  "md",
  "html",
  "json",
]);

// Audio targets (all audio formats)
const AUDIO_TARGETS: ReadonlySet<string> = new Set([
  "mp3",
  "wav",
  "aiff",
  "flac",
  "ogg",
  "opus",
  "m4a",
  "aac",
  "wma",
  "amr",
  "weba",
  "dss",
]);

// Video targets (video formats + audio extraction + frames)
const VIDEO_TARGETS: ReadonlySet<string> = new Set([
  "mp4",
  "webm",
  "mov",
  "mkv",
  "avi",
  "mpeg",
  "ts",
  "vob",
  "flv",
  "swf",
  "wmv",
  "rm",
  "3gp",
  "mxf",
  "nsv",
  "nut",
  "mp3",
  "wav",
  "aiff",
  "flac",
  "ogg",
  "opus",
  "m4a",
  "aac",
  "wma",
  "amr",
  "weba",
  "dss",
  "gif",
  "jpg",
  "png",
  "webp",
  "avif",
  "bmp",
  "ico",
  "svg",
  "tiff",
  "heic",
]);

// Document targets
const DOCUMENT_TARGETS: ReadonlySet<string> = new Set(["html", "md", "txt", "json", "pdf"]);

// Spreadsheet targets
const SPREADSHEET_TARGETS: ReadonlySet<string> = new Set([
  "xlsx",
  "csv",
  "json",
  "html",
  "md",
  "txt",
]);

// Data targets
const DATA_TARGETS: ReadonlySet<string> = new Set([
  "json",
  "csv",
  "html",
  "md",
  "txt",
  "xml",
  "yaml",
  "toml",
]);

export function targetsFor(source: FormatSpec): FormatSpec[] {
  const allow = (id: string) => FORMATS.find((f) => f.id === id);

  switch (source.kind) {
    case "image": {
      const imageIds = new Set<string>([...IMAGE_RASTER_TARGETS, ...IMAGE_BRIDGE_TARGETS]);
      imageIds.delete(source.id);
      return [...imageIds].map(allow).filter((f): f is FormatSpec => !!f);
    }

    case "document":
      if (source.id === "pdf") {
        const pdfIds = new Set<string>(PDF_TARGETS);
        pdfIds.delete(source.id);
        return [...pdfIds].map(allow).filter((f): f is FormatSpec => !!f);
      }
      if (
        [
          "pdf",
          "docx",
          "rtf",
          "odt",
          "epub",
          "mobi",
          "azw",
          "fb2",
          "lit",
          "lrf",
          "pdb",
          "pml",
          "rb",
          "snb",
          "tcr",
          "html",
          "md",
          "txt",
        ].includes(source.id)
      ) {
        const docIds = new Set<string>(DOCUMENT_TARGETS);
        docIds.delete(source.id);
        return [...docIds].map(allow).filter((f): f is FormatSpec => !!f);
      }
      break;

    case "audio":
      return [...AUDIO_TARGETS].map(allow).filter((f): f is FormatSpec => !!f);

    case "video":
      return [...VIDEO_TARGETS].map(allow).filter((f): f is FormatSpec => !!f);

    case "tabular":
      if (
        [
          "xlsx",
          "xls",
          "xlsm",
          "xlsb",
          "xltx",
          "xltm",
          "csv",
          "tsv",
          "ods",
          "fods",
          "sxc",
          "dif",
          "slk",
          "prn",
          "numbers",
        ].includes(source.id)
      ) {
        return [...SPREADSHEET_TARGETS].map(allow).filter((f): f is FormatSpec => !!f);
      }
      break;

    case "data":
      if (
        [
          "json",
          "jsonl",
          "ndjson",
          "xml",
          "yaml",
          "yml",
          "toml",
          "ini",
          "cfg",
          "conf",
          "properties",
          "props",
          "plist",
          "sqlite",
          "db",
          "sqlite3",
        ].includes(source.id)
      ) {
        return [...DATA_TARGETS].map(allow).filter((f): f is FormatSpec => !!f);
      }
      break;
  }

  return [];
}

export function targetMatters(sources: FormatSpec[]): Matter[] {
  const set = new Set<Matter>();
  for (const s of sources) {
    for (const t of targetsFor(s)) set.add(t.kind);
  }
  return [...set];
}
