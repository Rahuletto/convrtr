import { PDFDocument } from "pdf-lib";
import type { QpdfInstance } from "@neslinesli93/qpdf-wasm";
import { unzipSync, zipSync, type Unzipped } from "fflate";

// ── Message protocol ────────────────────────────────────────────

interface HeavyCompressRequest {
  type: "pdf" | "office";
  id: number;
  bytes: ArrayBuffer;
}

interface HeavyCompressResponse {
  type: "done";
  id: number;
  bytes?: ArrayBuffer;
  error?: string;
}

// ── PDF helpers ─────────────────────────────────────────────────

let qpdfInstance: Promise<QpdfInstance> | null = null;

function loadQpdf(): Promise<QpdfInstance> {
  qpdfInstance ??= (async () => {
    const createModule = (await import("@neslinesli93/qpdf-wasm")).default;
    return createModule({
      locateFile: (path: string) =>
        path.endsWith(".wasm") ? "/assets/qpdf/qpdf.wasm" : path,
      noInitialRun: true,
    });
  })();
  return qpdfInstance;
}

async function compressPdfBytes(bytes: ArrayBuffer): Promise<ArrayBuffer> {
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
    // Fallback to pdf-lib
    const doc = await PDFDocument.load(bytes, { ignoreEncryption: false });
    const saved = await doc.save({ useObjectStreams: true });
    return saved.buffer;
  }
}

// ── Office helpers ──────────────────────────────────────────────

function compressOfficeBytes(bytes: ArrayBuffer): ArrayBuffer {
  const entries: Unzipped = unzipSync(new Uint8Array(bytes));
  const recompressed = zipSync(entries, { level: 9 });
  return recompressed.buffer;
}

// ── Worker message handler ──────────────────────────────────────

self.onmessage = async (ev: MessageEvent<HeavyCompressRequest>) => {
  const msg = ev.data;
  if (msg.type !== "pdf" && msg.type !== "office") return;

  try {
    let out: ArrayBuffer;
    if (msg.type === "pdf") {
      out = await compressPdfBytes(msg.bytes);
    } else {
      out = compressOfficeBytes(msg.bytes);
    }

    self.postMessage(
      { type: "done", id: msg.id, bytes: out } satisfies HeavyCompressResponse,
      [out],
    );
  } catch (err) {
    self.postMessage({
      type: "done",
      id: msg.id,
      error: err instanceof Error ? err.message : "heavy compress failed",
    } satisfies HeavyCompressResponse);
  }
};
