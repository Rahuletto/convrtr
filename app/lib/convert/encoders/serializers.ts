/**
 * Generic IR → bytes serializers for "leaf" formats (text, csv, json).
 */

import type { TabularIR, TextIR, DataIR } from "@/lib/convert/ir";

const utf8 = new TextEncoder();

function csvEscape(cell: string): string {
  if (/[",\r\n]/.test(cell)) {
    return `"${cell.replace(/"/g, '""')}"`;
  }
  return cell;
}

export function encodeCsv(table: TabularIR): Uint8Array {
  const lines: string[] = Array.from({ length: table.rows.length });
  for (let i = 0; i < table.rows.length; i++) {
    const row = table.rows[i];
    const cells = Array.from<string>({ length: row.length });
    for (let j = 0; j < row.length; j++) {
      cells[j] = csvEscape(row[j]);
    }
    lines[i] = cells.join(",");
  }
  return utf8.encode(lines.join("\r\n") + "\r\n");
}

export function encodeText(text: TextIR): Uint8Array {
  return utf8.encode(text.content);
}

export function encodeJson(data: DataIR): Uint8Array {
  return utf8.encode(JSON.stringify(data.value, null, 2));
}
