import { unzipSync, zipSync, type Unzipped } from "fflate";

export async function compressOfficeFile(file: File): Promise<Blob> {
  const buf = new Uint8Array(await file.arrayBuffer());
  const entries: Unzipped = unzipSync(buf);
  const recompressed = zipSync(entries, { level: 9 });
  return new Blob([recompressed], {
    type: file.type || "application/octet-stream",
  });
}

export function compressedOfficeFilename(originalName: string): string {
  const base = originalName.replace(/\.[^/.]+$/, "");
  const ext = originalName.includes(".")
    ? originalName.slice(originalName.lastIndexOf("."))
    : "";
  return `${base}_comprzd${ext}`;
}
