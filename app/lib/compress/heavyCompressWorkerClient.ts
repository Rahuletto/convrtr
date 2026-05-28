// ── Response typing ─────────────────────────────────────────────

interface HeavyCompressResponse {
  type: "done";
  id: number;
  bytes?: ArrayBuffer;
  error?: string;
}

interface PendingJob {
  resolve: (blob: Blob) => void;
  reject: (e: Error) => void;
}

// ── Lazy singleton worker ───────────────────────────────────────

let worker: Worker | null = null;
let workerBroken = false;
let nextId = 0;
const pending = new Map<number, PendingJob>();

function attachWorker(w: Worker): void {
  w.onmessage = (ev: MessageEvent<HeavyCompressResponse>) => {
    const data = ev.data;
    if (data.type !== "done" || data.id === undefined) return;
    const job = pending.get(data.id);
    if (!job) return;
    pending.delete(data.id);
    if (data.error || !data.bytes || data.bytes.byteLength === 0) {
      job.reject(new Error(data.error ?? "heavy compress worker returned empty result"));
    } else {
      job.resolve(new Blob([data.bytes]));
    }
  };
  w.onerror = () => {
    workerBroken = true;
    w.terminate();
    worker = null;
    // Reject all pending jobs so callers can fall back
    for (const [id, job] of pending) {
      job.reject(new Error("heavy compress worker crashed"));
      pending.delete(id);
    }
  };
}

function getWorker(): Worker | null {
  if (workerBroken || typeof Worker === "undefined") return null;
  if (worker) return worker;
  try {
    const w = new Worker(
      new URL("./workers/heavyCompress.worker.ts", import.meta.url),
      { type: "module", name: "convrtr-heavy-compress" },
    );
    attachWorker(w);
    worker = w;
    return w;
  } catch {
    workerBroken = true;
    return null;
  }
}

export function warmupHeavyCompressWorker(): void {
  void getWorker();
}

// ── Shared send helper ──────────────────────────────────────────

async function sendJob(
  jobType: "pdf" | "office",
  file: File,
): Promise<Blob> {
  const w = getWorker();
  if (!w) {
    if (jobType === "pdf") {
      const { compressPdf } = await import("@/lib/compress/pdfCompress");
      return compressPdf(file);
    }
    const { compressOfficeFile } = await import("@/lib/compress/officeCompress");
    return compressOfficeFile(file);
  }

  return new Promise<Blob>((resolve, reject) => {
    const id = nextId++;
    pending.set(id, { resolve, reject });
    file
      .arrayBuffer()
      .then((bytes) => {
        w.postMessage({ type: jobType, id, bytes }, [bytes]);
      })
      .catch((err: unknown) => {
        pending.delete(id);
        reject(err instanceof Error ? err : new Error(String(err)));
      });
  });
}

// ── Public API ──────────────────────────────────────────────────

export function compressPdfInWorker(file: File): Promise<Blob> {
  return sendJob("pdf", file);
}

export function compressOfficeInWorker(file: File): Promise<Blob> {
  return sendJob("office", file);
}
