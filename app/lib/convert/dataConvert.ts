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

async function parseJson(file: File, isHar = false): Promise<DataIR> {
  const text = await file.text();
  const parsed = JSON.parse(text);
  if (isHar && parsed && typeof parsed === "object" && parsed.log && Array.isArray(parsed.log.entries)) {
    const entries = parsed.log.entries.map((entry: unknown) => {
      const e = entry as {
        time?: number;
        startedDateTime?: string;
        request?: { method?: string; url?: string };
        response?: { status?: number; bodySize?: number; content?: { mimeType?: string } };
      };
      const req = e.request || {};
      const res = e.response || {};
      return {
        time: e.time,
        startedDateTime: e.startedDateTime,
        method: req.method,
        url: req.url,
        status: res.status,
        mimeType: res.content?.mimeType,
        size: res.bodySize,
      };
    });
    return dataIR(entries);
  }
  return dataIR(parsed);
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
  const xlsxModule = await import("xlsx");
  const XLSX = xlsxModule.default || xlsxModule;
  const workbook = XLSX.read(new Uint8Array(arrayBuffer));
  const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
  const jsonData = XLSX.utils.sheet_to_json(firstSheet);
  return dataIR(jsonData);
}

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
  const xlsxModule = await import("xlsx");
  const XLSX = xlsxModule.default || xlsxModule;
  let value = data.value;

  if (value && typeof value === "object" && !Array.isArray(value)) {
    value = [value];
  } else if (Array.isArray(value)) {
    if (value.length === 0) {
      value = [{ message: "Empty Array" }];
    } else if (typeof value[0] !== "object") {
      value = value.map((val) => ({ value: val }));
    }
  } else {
    value = [{ value }];
  }

  const ws = XLSX.utils.json_to_sheet(value as Array<Record<string, unknown>>);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Sheet1");
  return XLSX.write(wb, { type: "array", bookType: "xlsx" });
}

async function encodeAsXlsxFromTabular(table: TabularIR): Promise<Uint8Array> {
  const { encodeXlsxFromTabular } = await import("./encoders/tabular");
  return encodeXlsxFromTabular(table);
}

type EncoderFn = (
  source: DataIR | TabularIR,
  target: FormatSpec,
) => Uint8Array | Promise<Uint8Array> | null;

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
  yaml: (t) => {
    const data = csvToJson(t as TabularIR);
    return encodeAsYaml(data);
  },
  yml: (t) => {
    const data = csvToJson(t as TabularIR);
    return encodeAsYaml(data);
  },
  toml: (t) => {
    const data = csvToJson(t as TabularIR);
    return encodeAsToml(data);
  },
  xml: (t) => {
    const data = csvToJson(t as TabularIR);
    return encodeAsXml(data);
  },
  csv: (t) => {
    return encodeCsv(t as TabularIR);
  },
};

export async function convertData(
  file: File,
  source: FormatSpec,
  target: FormatSpec,
): Promise<{ blob: Blob; filename: string }> {
  let parsed: DataIR | TabularIR;
  switch (source.id) {
    case "json":
    case "har":
      parsed = await parseJson(file, source.id === "har");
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

  const encoders = parsed.kind === "tabular" ? TABULAR_TARGET_ENCODERS : DATA_TARGET_ENCODERS;

  const encoder = encoders[target.id];
  if (!encoder) throw new Error(`Cannot convert ${source.label} to ${target.label}`);

  const bytes = await encoder(parsed, target);
  if (!bytes) throw new Error(`Cannot convert ${source.label} to ${target.label}`);

  const ext = target.id;
  return {
    blob: new Blob([bytes], { type: target.mime }),
    filename: `${stripExtension(file.name)}.${ext}`,
  };
}
