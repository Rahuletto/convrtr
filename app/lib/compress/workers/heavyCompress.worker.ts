import { compressPdfBytes } from "../pdfCompress";
import { compressOfficeBytes } from "../officeCompress";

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

    self.postMessage({ type: "done", id: msg.id, bytes: out } satisfies HeavyCompressResponse, [
      out,
    ]);
  } catch (err) {
    self.postMessage({
      type: "done",
      id: msg.id,
      error: err instanceof Error ? err.message : "heavy compress failed",
    } satisfies HeavyCompressResponse);
  }
};
