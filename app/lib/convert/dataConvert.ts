/**
 * Generic data-format converter.
 *
 * Replaces the individual convertJson / convertXml / convertYaml / convertToml /
 * convertCsv / convertXlsx functions that all followed the same pattern:
 *   parse source -> check target -> encode output.
 */

import type { FormatSpec } from "./formats";
import type { DataIR, TabularIR } from "./ir";
import { encodeCsv, encodeText, encodeJson } from "./encoders/serializers";
import { csvToJson, jsonToCsv, jsonToHtml, jsonToMarkdown } from "./bridges/allBridges";
import {
  jsonToXml,
  jsonToYaml,
  jsonToToml,
  xmlToJson,
  yamlToJson,
  tomlToJson,
} from "./bridges/dataBridges";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

export function stripExtension(name: string): string {
  return name.replace(/\.[^/.]+$/, "");
}

export function stripHtmlTags(html: string): string {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function stripMarkdownSyntax(md: string): string {
  return md
    .replace(/[#*_~`]/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/!\[[^\]]*\]\([^)]+\)/g, "")
    .replace(/\n\s*\n/g, "\n\n")
    .trim();
}

function textIR(content: string) {
  return { kind: "text" as const, content };
}

function dataIR(value: unknown): DataIR {
  return { kind: "data", value };
}

// ---------------------------------------------------------------------------
// Source parsers
// ---------------------------------------------------------------------------

async function parseJson(file: File): Promise<DataIR> {
  const text = await file.text();
  return dataIR(JSON.parse(text));
}

async function parseXml(file: File): Promise<DataIR> {
  const text = await file.text();
  return dataIR(xmlToJson(text));
}

async function parseYaml(file: File): Promise<DataIR> {
  const text = await file.text();
  return dataIR(yamlToJson(text));
}

async function parseToml(file: File): Promise<DataIR> {
  const text = await file.text();
  return dataIR(tomlToJson(text));
}

async function parseCsv(file: File): Promise<TabularIR> {
  const text = await file.text();
  const rows = text.split("\r\n").map((line) => line.split(","));
  return { kind: "tabular", rows };
}

async function parseXlsx(file: File): Promise<DataIR> {
  const arrayBuffer = await file.arrayBuffer();
  const XLSX = (await import("xlsx")).default;
  const workbook = XLSX.read(new Uint8Array(arrayBuffer));
  const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
  const jsonData = XLSX.utils.sheet_to_json(firstSheet);
  return dataIR(jsonData);
}

// ---------------------------------------------------------------------------
// Target encoders
// ---------------------------------------------------------------------------

function encodeAsJson(data: DataIR): Uint8Array {
  return encodeJson(data);
}

function encodeAsCsvFromData(data: DataIR): Uint8Array | null {
  const table = jsonToCsv(data);
  if (!table) return null;
  return encodeCsv(table);
}

function encodeAsHtml(data: DataIR): Uint8Array {
  return encodeText(jsonToHtml(data));
}

function encodeAsMarkdown(data: DataIR): Uint8Array {
  return encodeText(jsonToMarkdown(data));
}

function encodeAsTxt(data: DataIR): Uint8Array {
  return encodeText(jsonToMarkdown(data));
}

function encodeAsXml(data: DataIR): Uint8Array {
  return encodeText(textIR(jsonToXml(data.value)));
}

function encodeAsYaml(data: DataIR): Uint8Array {
  return encodeText(textIR(jsonToYaml(data.value)));
}

function encodeAsToml(data: DataIR): Uint8Array {
  return encodeText(textIR(jsonToToml(data.value)));
}

async function encodeAsXlsx(data: DataIR): Promise<Uint8Array> {
  const XLSX = (await import("xlsx")).default;
  const value = data.value;
  if (!Array.isArray(value) || value.length === 0 || typeof value[0] !== "object") {
    throw new Error("Cannot encode non-tabular data to XLSX");
  }
  const ws = XLSX.utils.json_to_sheet(value);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Sheet1");
  return XLSX.write(wb, { type: "array", bookType: "xlsx" });
}

async function encodeAsXlsxFromTabular(table: TabularIR): Promise<Uint8Array> {
  const { encodeXlsxFromTabular } = await import("./encoders/tabular");
  return encodeXlsxFromTabular(table);
}

// ---------------------------------------------------------------------------
// Dispatch: each source id knows how to encode to every relevant target
// ---------------------------------------------------------------------------

type EncoderFn = (
  source: DataIR | TabularIR,
  target: FormatSpec,
) => Uint8Array | Promise<Uint8Array> | null;

// Encoders for DataIR sources (json, xml, yaml, toml, xlsx)
const DATA_TARGET_ENCODERS: Record<string, EncoderFn> = {
  json: (d) => encodeAsJson(d as DataIR),
  csv: (d) => encodeAsCsvFromData(d as DataIR),
  html: (d) => encodeAsHtml(d as DataIR),
  md: (d) => encodeAsMarkdown(d as DataIR),
  txt: (d) => encodeAsTxt(d as DataIR),
  xml: (d) => encodeAsXml(d as DataIR),
  yaml: (d) => encodeAsYaml(d as DataIR),
  yml: (d) => encodeAsYaml(d as DataIR),
  toml: (d) => encodeAsToml(d as DataIR),
  xlsx: (d) => encodeAsXlsx(d as DataIR),
};

// Encoders for TabularIR sources (csv)
const TABULAR_TARGET_ENCODERS: Record<string, EncoderFn> = {
  xlsx: (t) => encodeAsXlsxFromTabular(t as TabularIR),
  json: (t) => {
    const data = csvToJson(t as TabularIR);
    return encodeAsJson(data);
  },
  html: (t) => {
    const data = csvToJson(t as TabularIR);
    return encodeAsHtml(data);
  },
  md: (t) => {
    const data = csvToJson(t as TabularIR);
    return encodeAsMarkdown(data);
  },
  txt: (t) => {
    const data = csvToJson(t as TabularIR);
    return encodeAsTxt(data);
  },
};

// ---------------------------------------------------------------------------
// Public entry point
// ---------------------------------------------------------------------------

export async function convertData(
  file: File,
  source: FormatSpec,
  target: FormatSpec,
): Promise<{ blob: Blob; filename: string }> {
  // Parse source
  let parsed: DataIR | TabularIR;
  switch (source.id) {
    case "json":
      parsed = await parseJson(file);
      break;
    case "xml":
      parsed = await parseXml(file);
      break;
    case "yaml":
    case "yml":
      parsed = await parseYaml(file);
      break;
    case "toml":
      parsed = await parseToml(file);
      break;
    case "csv":
      parsed = await parseCsv(file);
      break;
    case "xlsx":
      parsed = await parseXlsx(file);
      break;
    default:
      throw new Error(`No data parser for ${source.id}`);
  }

  // Pick encoder based on source kind
  const encoders = parsed.kind === "tabular" ? TABULAR_TARGET_ENCODERS : DATA_TARGET_ENCODERS;

  const encoder = encoders[target.id];
  if (!encoder) throw new Error(`Cannot convert ${source.label} to ${target.label}`);

  const bytes = await encoder(parsed, target);
  if (!bytes) throw new Error(`Cannot convert ${source.label} to ${target.label}`);

  const ext = target.id === "yaml" || target.id === "yml" ? target.id : target.id;
  return {
    blob: new Blob([bytes as unknown as ArrayBuffer], { type: target.mime }),
    filename: `${stripExtension(file.name)}.${ext}`,
  };
}
