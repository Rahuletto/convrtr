import { PDFDocument } from "pdf-lib";
import type { QpdfInstance } from "@neslinesli93/qpdf-wasm";

async function compressPdfWithPdfLib(bytes: ArrayBuffer): Promise<ArrayBuffer> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: false });
  const out = await doc.save({ useObjectStreams: true });
  return out.buffer;
}

let qpdfInstance: Promise<QpdfInstance> | null = null;

function loadQpdf(): Promise<QpdfInstance> {
  qpdfInstance ??= (async () => {
    const createModule = (await import("@neslinesli93/qpdf-wasm")).default;
    return createModule({
      locateFile: (path: string) => (path.endsWith(".wasm") ? "/assets/qpdf/qpdf.wasm" : path),
      noInitialRun: true,
    });
  })();
  return qpdfInstance;
}

export async function compressPdfBytes(bytes: ArrayBuffer): Promise<ArrayBuffer> {
  try {
    const qpdf = await loadQpdf();
    qpdf.FS.writeFile("/in.pdf", new Uint8Array(bytes));
    const code = qpdf.callMain([
      "--stream-data=compress",
      "--object-streams=generate",
      "/in.pdf",
      "/out.pdf",
    ]);
    if (code !== 0) throw new Error(`qpdf exit ${code}`);
    const out = qpdf.FS.readFile("/out.pdf");
    return (out as Uint8Array).buffer;
  } catch {
    return compressPdfWithPdfLib(bytes);
  }
}

export async function compressPdf(file: File): Promise<Blob> {
  const bytes = await file.arrayBuffer();
  const compressed = await compressPdfBytes(bytes);
  return new Blob([compressed], { type: "application/pdf" });
}

export function compressedPdfFilename(originalName: string): string {
  const base = originalName.replace(/\.[^/.]+$/, "");
  return `${base}_comprzd.pdf`;
}
