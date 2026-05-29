import { Hono } from "hono";
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

const FIXTURES_DIR = resolve(process.cwd(), "tests/fixtures");

const FM: Record<string, string> = {
  jpg: "images/sample.jpg",
  png: "images/sample.png",
  webp: "images/sample.webp",
  avif: "images/sample.avif",
  gif: "images/sample.gif",
  bmp: "images/sample.bmp",
  tiff: "images/sample.tiff",
  ico: "images/sample.ico",
  svg: "images/sample.svg",
  j2k: "images/sample.j2k",
  pgm: "images/sample.pgm",
  ppm: "images/sample.ppm",
  pnm: "images/sample.pnm",
  pbm: "images/sample.pbm",
  pgx: "images/sample.pgx",
  mp3: "audio/sample.mp3",
  wav: "audio/sample.wav",
  flac: "audio/sample.flac",
  ogg: "audio/sample.oga",
  opus: "audio/sample.opus",
  m4a: "audio/sample.m4a",
  aiff: "audio/sample.aiff",
  aac: "audio/sample.aac",
  wma: "audio/sample.wma",
  mp4: "video/sample.mp4",
  mov: "video/sample.mov",
  mkv: "video/sample.mkv",
  avi: "video/sample.avi",
  mpeg: "video/sample.mpeg",
  ts: "video/sample.ts",
  flv: "video/sample.flv",
  "3gp": "video/sample.3gp",
  webm: "video/sample.webm",
  pdf: "documents/sample.pdf",
  docx: "documents/sample.docx",
  odt: "documents/sample.odt",
  pptx: "documents/sample.pptx",
  odp: "documents/sample.odp",
  html: "documents/sample.html",
  md: "documents/sample.md",
  txt: "documents/sample.txt",
  rtf: "documents/sample.rtf",
  epub: "documents/sample.epub",
  xlsx: "tabular/sample.xlsx",
  csv: "tabular/sample.csv",
  tsv: "tabular/sample.tsv",
  ods: "tabular/sample.ods",
  json: "data/sample.json",
  har: "data/sample.har",
  yaml: "data/sample.yaml",
  toml: "data/sample.toml",
  ini: "data/sample.ini",
  json5: "data/sample.json5",
  jsonc: "data/sample.jsonc",
  sqlite: "data/sample.sqlite",
  zip: "archives/sample.zip",
  tar: "archives/sample.tar",
  gz: "archives/sample.gz",
  bz2: "archives/sample.bz2",
  xz: "archives/sample.xz",
  lzma: "archives/sample.lzma",
};

const app = new Hono();

app.get("/list", (c) => c.json(Object.keys(FM)));

app.get("/:format", (c) => {
  const fmt = c.req.param("format");
  const rel = FM[fmt];
  if (!rel) return c.text("Unknown format", 404);
  const full = resolve(FIXTURES_DIR, rel);
  if (!existsSync(full)) return c.text("File not found", 404);
  const bytes = readFileSync(full);
  return new Response(bytes, {
    headers: { "Content-Type": "application/octet-stream" },
  });
});

export default app;
