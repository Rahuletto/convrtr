/**
 * CSV/XLSX encoders using SheetJS.
 */

import type { TabularIR, DataIR } from "@/lib/convert/ir";

export async function encodeXlsxFromTabular(table: TabularIR): Promise<Uint8Array> {
  const XLSX = await import("xlsx");
  const xlsx = XLSX.default || XLSX;

  const wsData = [table.rows[0], ...table.rows.slice(1)];
  const ws = xlsx.utils.aoa_to_sheet(wsData);
  const wb = xlsx.utils.book_new();
  xlsx.utils.book_append_sheet(wb, ws, "Sheet1");

  return xlsx.write(wb, { type: "array", bookType: "xlsx" });
}

export async function encodeXlsxFromJson(data: DataIR): Promise<Uint8Array | null> {
  const XLSX = await import("xlsx");
  const xlsx = XLSX.default || XLSX;

  const value = data.value;
  if (!Array.isArray(value) || value.length === 0 || typeof value[0] !== "object") {
    return null;
  }

  const ws = xlsx.utils.json_to_sheet(value);
  const wb = xlsx.utils.book_new();
  xlsx.utils.book_append_sheet(wb, ws, "Sheet1");

  return xlsx.write(wb, { type: "array", bookType: "xlsx" });
}

export async function encodeCsvFromJson(data: DataIR): Promise<Uint8Array | null> {
  const XLSX = await import("xlsx");
  const xlsx = XLSX.default || XLSX;

  const value = data.value;
  if (!Array.isArray(value) || value.length === 0 || typeof value[0] !== "object") {
    return null;
  }

  const ws = xlsx.utils.json_to_sheet(value);
  const wb = xlsx.utils.book_new();
  xlsx.utils.book_append_sheet(wb, ws, "Sheet1");

  return xlsx.write(wb, { type: "array", bookType: "csv" });
}
