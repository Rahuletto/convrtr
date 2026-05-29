import { unzipSync, zipSync, type Unzipped } from "fflate";

export function compressOfficeBytes(bytes: ArrayBuffer): ArrayBuffer {
  const buf = new Uint8Array(bytes);
  const entries: Unzipped = unzipSync(buf);
  const recompressed = zipSync(entries, { level: 9 });
  return recompressed.buffer;
}

export async function compressOfficeFile(file: File): Promise<Blob> {
  const buf = await file.arrayBuffer();
  const compressed = compressOfficeBytes(buf);
  return new Blob([compressed], {
    type: file.type || "application/octet-stream",
  });
}

export function compressedOfficeFilename(originalName: string): string {
  const base = originalName.replace(/\.[^/.]+$/, "");
  const ext = originalName.includes(".") ? originalName.slice(originalName.lastIndexOf(".")) : "";
  return `${base}_comprzd${ext}`;
}
