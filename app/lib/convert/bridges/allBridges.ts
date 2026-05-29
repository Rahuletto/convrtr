/**
 * Cross-domain bridges for all matter conversions.
 */

import type { RasterIR, TextIR, TabularIR, DataIR } from "@/lib/convert/ir";
import { rasterToCsvRows, rasterToJson } from "./imageBridges";

export {
  rasterToCsvRows,
  rasterToJson,
  rasterToAsciiText,
  rasterToHtml,
  rasterToSvg,
} from "./imageBridges";
export { stitchPagesVertical, pdfTextToMarkdown, pdfTextToHtml } from "./pdfBridges";

export function bytesToCsvRows(bytes: Uint8Array): TabularIR {
  const rows: string[][] = [];
  const chunkSize = 16;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    const hex = Array.from(chunk)
      .map((b) => b.toString(16).padStart(2, "0"))
      .join(" ");
    rows.push([hex]);
  }
  return { kind: "tabular", rows };
}

export function bytesToJson(bytes: Uint8Array): DataIR {
  return {
    kind: "data",
    value: {
      length: bytes.length,
      bytes: Array.from(bytes),
    },
  };
}

export function videoFrameToCsv(raster: RasterIR): TabularIR {
  return rasterToCsvRows(raster);
}

export function videoFrameToJson(raster: RasterIR): DataIR {
  return rasterToJson(raster);
}

export function docxHtmlToMarkdown(html: string): TextIR {
  return { kind: "text", content: html };
}

export function docxHtmlToText(html: string): TextIR {
  const text = html
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return { kind: "text", content: text };
}

export function docxHtmlToJson(html: string): DataIR {
  return { kind: "data", value: { html } };
}

export function htmlToText(html: string): TextIR {
  const text = html
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return { kind: "text", content: text };
}

export function htmlToJson(html: string): DataIR {
  return { kind: "data", value: { html } };
}

export function markdownToText(md: string): TextIR {
  const text = md
    .replace(/[#*_~`]/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/!\[[^\]]*\]\([^)]+\)/g, "")
    .replace(/\n\s*\n/g, "\n\n")
    .trim();
  return { kind: "text", content: text };
}

export function markdownToJson(md: string): DataIR {
  return { kind: "data", value: { markdown: md } };
}

export function textToHtmlDocument(text: string): TextIR {
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return {
    kind: "text",
    content: `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<title>Text Document</title>\n</head>\n<body>\n<pre>${esc(text)}</pre>\n</body>\n</html>\n`,
  };
}

export function textToJson(text: string): DataIR {
  return { kind: "data", value: { text } };
}

export function csvToJson(table: TabularIR): DataIR {
  const rows = table.rows;
  if (rows.length === 0) {
    return { kind: "data", value: [] };
  }

  const headers = rows[0];
  const data: Record<string, string>[] = [];

  for (let i = 1; i < rows.length; i++) {
    const row: Record<string, string> = {};
    for (let j = 0; j < headers.length; j++) {
      row[headers[j]] = rows[i][j] || "";
    }
    data.push(row);
  }

  return { kind: "data", value: data };
}

export function xlsxToJson(data: DataIR): DataIR | null {
  return data;
}

function formatVal(val: unknown): string {
  if (val === null || val === undefined) return "";
  if (typeof val === "object") {
    return JSON.stringify(val);
  }
  return String(val);
}

export function jsonToCsv(data: DataIR): TabularIR | null {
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

  const arr = value as Array<Record<string, unknown>>;
  if (arr.length === 0) {
    return { kind: "tabular", rows: [["Empty"]] };
  }

  const headers = Object.keys(arr[0]);
  const rows: string[][] = [headers];

  for (const item of arr) {
    const row: string[] = [];
    for (const header of headers) {
      row.push(formatVal(item?.[header]));
    }
    rows.push(row);
  }

  return { kind: "tabular", rows };
}

export function jsonToHtml(data: DataIR): TextIR {
  const value = data.value;
  let html =
    '<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<title>JSON Data</title>\n<style>body{font-family:system-ui,sans-serif;max-width:900px;margin:2rem auto;padding:0 1rem}table{border-collapse:collapse;width:100%}th,td{border:1px solid #ddd;padding:8px;text-align:left}th{background:#4a90d9;color:white}</style>\n</head>\n<body>\n<h1>JSON Data</h1>\n';

  if (Array.isArray(value) && value.length > 0 && typeof value[0] === "object") {
    const headers = Object.keys(value[0]);
    html += "<table>\n<tr>";
    for (const h of headers) {
      html += `<th>${h}</th>`;
    }
    html += "</tr>\n";
    for (const item of value) {
      html += "<tr>";
      for (const h of headers) {
        html += `<td>${formatVal(item[h])}</td>`;
      }
      html += "</tr>\n";
    }
    html += "</table>\n";
  } else {
    html += `<pre>${JSON.stringify(value, null, 2)}</pre>\n`;
  }

  html += "</body>\n</html>\n";
  return { kind: "text", content: html };
}

export function jsonToMarkdown(data: DataIR): TextIR {
  const value = data.value;
  let md = "# JSON Data\n\n";

  if (Array.isArray(value) && value.length > 0 && typeof value[0] === "object") {
    const headers = Object.keys(value[0]);
    md += "|" + headers.join("|") + "|\n";
    md += "|" + headers.map(() => "---").join("|") + "|\n";
    for (const item of value) {
      md += "|" + headers.map((h) => formatVal(item[h])).join("|") + "|\n";
    }
  } else {
    md += "```\n" + JSON.stringify(value, null, 2) + "\n```\n";
  }

  return { kind: "text", content: md };
}
