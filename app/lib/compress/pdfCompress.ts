import { PDFDocument } from "pdf-lib";

export async function compressPdf(file: File): Promise<Blob> {
  const bytes = await file.arrayBuffer();
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: false });
  const out = await doc.save({ useObjectStreams: true });
  return new Blob([out], { type: "application/pdf" });
}

export function compressedPdfFilename(originalName: string): string {
  const base = originalName.replace(/\.[^/.]+$/, "");
  return `${base}_compressed.pdf`;
}
