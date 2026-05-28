/**
 * Maps format IDs to their test fixture file paths.
 * Each format has a minimal valid test file in tests/fixtures/.
 */

import { resolve } from "node:path";
import { readFileSync, existsSync } from "node:fs";

const FIXTURES_DIR = resolve(import.meta.dir, "../fixtures");

export interface TestFixture {
  formatId: string;
  filePath: string;
  mime: string;
}

function fixturePath(category: string, filename: string): string {
  return resolve(FIXTURES_DIR, category, filename);
}

export function readFixtureBytes(category: string, filename: string): Uint8Array | null {
  const p = fixturePath(category, filename);
  if (!existsSync(p)) return null;
  return new Uint8Array(readFileSync(p));
}

/**
 * All formats that have test fixtures available.
 * Key = format ID (as used by the format registry).
 */
export const FIXTURES: Record<string, TestFixture> = {
  // Images
  jpg: { formatId: "jpg", filePath: fixturePath("images", "sample.jpg"), mime: "image/jpeg" },
  png: { formatId: "png", filePath: fixturePath("images", "sample.png"), mime: "image/png" },
  webp: { formatId: "webp", filePath: fixturePath("images", "sample.webp"), mime: "image/webp" },
  avif: { formatId: "avif", filePath: fixturePath("images", "sample.avif"), mime: "image/avif" },
  gif: { formatId: "gif", filePath: fixturePath("images", "sample.gif"), mime: "image/gif" },
  bmp: { formatId: "bmp", filePath: fixturePath("images", "sample.bmp"), mime: "image/bmp" },
  tiff: { formatId: "tiff", filePath: fixturePath("images", "sample.tiff"), mime: "image/tiff" },
  ico: { formatId: "ico", filePath: fixturePath("images", "sample.ico"), mime: "image/x-icon" },
  svg: { formatId: "svg", filePath: fixturePath("images", "sample.svg"), mime: "image/svg+xml" },
  j2k: { formatId: "j2k", filePath: fixturePath("images", "sample.j2k"), mime: "image/jp2" },
  pgm: { formatId: "pgm", filePath: fixturePath("images", "sample.pgm"), mime: "image/x-portable-graymap" },
  ppm: { formatId: "ppm", filePath: fixturePath("images", "sample.ppm"), mime: "image/x-portable-pixmap" },
  pnm: { formatId: "pnm", filePath: fixturePath("images", "sample.pnm"), mime: "image/x-portable-anymap" },
  pbm: { formatId: "pbm", filePath: fixturePath("images", "sample.pbm"), mime: "image/x-portable-bitmap" },
  pgx: { formatId: "pgx", filePath: fixturePath("images", "sample.pgx"), mime: "image/x-jpeg-ls" },

  // Audio
  mp3: { formatId: "mp3", filePath: fixturePath("audio", "sample.mp3"), mime: "audio/mpeg" },
  wav: { formatId: "wav", filePath: fixturePath("audio", "sample.wav"), mime: "audio/wav" },
  flac: { formatId: "flac", filePath: fixturePath("audio", "sample.flac"), mime: "audio/flac" },
  ogg: { formatId: "ogg", filePath: fixturePath("audio", "sample.oga"), mime: "audio/ogg" },
  opus: { formatId: "opus", filePath: fixturePath("audio", "sample.opus"), mime: "audio/opus" },
  m4a: { formatId: "m4a", filePath: fixturePath("audio", "sample.m4a"), mime: "audio/mp4" },
  aiff: { formatId: "aiff", filePath: fixturePath("audio", "sample.aiff"), mime: "audio/aiff" },
  aac: { formatId: "aac", filePath: fixturePath("audio", "sample.aac"), mime: "audio/aac" },
  wma: { formatId: "wma", filePath: fixturePath("audio", "sample.wma"), mime: "audio/x-ms-wma" },

  // Video
  mp4: { formatId: "mp4", filePath: fixturePath("video", "sample.mp4"), mime: "video/mp4" },
  mov: { formatId: "mov", filePath: fixturePath("video", "sample.mov"), mime: "video/quicktime" },
  mkv: { formatId: "mkv", filePath: fixturePath("video", "sample.mkv"), mime: "video/x-matroska" },
  avi: { formatId: "avi", filePath: fixturePath("video", "sample.avi"), mime: "video/x-msvideo" },
  mpeg: { formatId: "mpeg", filePath: fixturePath("video", "sample.mpeg"), mime: "video/mpeg" },
  ts: { formatId: "ts", filePath: fixturePath("video", "sample.ts"), mime: "video/mp2t" },
  flv: { formatId: "flv", filePath: fixturePath("video", "sample.flv"), mime: "video/x-flv" },
  "3gp": { formatId: "3gp", filePath: fixturePath("video", "sample.3gp"), mime: "video/3gpp" },
  webm: { formatId: "webm", filePath: fixturePath("video", "sample.webm"), mime: "video/webm" },

  // Documents
  pdf: { formatId: "pdf", filePath: fixturePath("documents", "sample.pdf"), mime: "application/pdf" },
  docx: { formatId: "docx", filePath: fixturePath("documents", "sample.docx"), mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" },
  odt: { formatId: "odt", filePath: fixturePath("documents", "sample.odt"), mime: "application/vnd.oasis.opendocument.text" },
  pptx: { formatId: "pptx", filePath: fixturePath("documents", "sample.pptx"), mime: "application/vnd.openxmlformats-officedocument.presentationml.presentation" },
  odp: { formatId: "odp", filePath: fixturePath("documents", "sample.odp"), mime: "application/vnd.oasis.opendocument.presentation" },
  html: { formatId: "html", filePath: fixturePath("documents", "sample.html"), mime: "text/html" },
  md: { formatId: "md", filePath: fixturePath("documents", "sample.md"), mime: "text/markdown" },
  txt: { formatId: "txt", filePath: fixturePath("documents", "sample.txt"), mime: "text/plain" },
  rtf: { formatId: "rtf", filePath: fixturePath("documents", "sample.rtf"), mime: "application/rtf" },
  epub: { formatId: "epub", filePath: fixturePath("documents", "sample.epub"), mime: "application/epub+zip" },

  // Tabular
  xlsx: { formatId: "xlsx", filePath: fixturePath("tabular", "sample.xlsx"), mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" },
  csv: { formatId: "csv", filePath: fixturePath("tabular", "sample.csv"), mime: "text/csv" },
  tsv: { formatId: "tsv", filePath: fixturePath("tabular", "sample.tsv"), mime: "text/tab-separated-values" },
  ods: { formatId: "ods", filePath: fixturePath("tabular", "sample.ods"), mime: "application/vnd.oasis.opendocument.spreadsheet" },

  // Data
  json: { formatId: "json", filePath: fixturePath("data", "sample.json"), mime: "application/json" },
  xml: { formatId: "xml", filePath: fixturePath("data", "sample.yaml"), mime: "application/xml" },
  yaml: { formatId: "yaml", filePath: fixturePath("data", "sample.yaml"), mime: "text/yaml" },
  toml: { formatId: "toml", filePath: fixturePath("data", "sample.toml"), mime: "text/toml" },
  ini: { formatId: "ini", filePath: fixturePath("data", "sample.ini"), mime: "text/plain" },
  json5: { formatId: "json5", filePath: fixturePath("data", "sample.json5"), mime: "application/json5" },
  jsonc: { formatId: "jsonc", filePath: fixturePath("data", "sample.jsonc"), mime: "application/json" },
  sqlite: { formatId: "sqlite", filePath: fixturePath("data", "sample.sqlite"), mime: "application/x-sqlite3" },

  // Archives
  zip: { formatId: "zip", filePath: fixturePath("archives", "sample.zip"), mime: "application/zip" },
  tar: { formatId: "tar", filePath: fixturePath("archives", "sample.tar"), mime: "application/x-tar" },
  gz: { formatId: "gz", filePath: fixturePath("archives", "sample.gz"), mime: "application/gzip" },
  bz2: { formatId: "bz2", filePath: fixturePath("archives", "sample.bz2"), mime: "application/x-bzip2" },
  xz: { formatId: "xz", filePath: fixturePath("archives", "sample.xz"), mime: "application/x-xz" },
  lzma: { formatId: "lzma", filePath: fixturePath("archives", "sample.lzma"), mime: "application/x-lzma" },
};

/**
 * Returns the fixture for a given format ID, or null if no fixture exists.
 */
export function getFixture(formatId: string): TestFixture | null {
  return FIXTURES[formatId] ?? null;
}

/**
 * Returns all format IDs that have fixtures available.
 */
export function getFormatIdsWithFixtures(): string[] {
  return Object.keys(FIXTURES);
}

/**
 * Reads the fixture file bytes for a given format ID.
 */
export function getFixtureBytes(formatId: string): Uint8Array | null {
  const fixture = getFixture(formatId);
  if (!fixture) return null;
  const p = fixture.filePath;
  if (!existsSync(p)) return null;
  return new Uint8Array(readFileSync(p));
}
