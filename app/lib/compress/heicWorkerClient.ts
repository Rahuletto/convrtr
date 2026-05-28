/**
 * Client that sends HEIC files to a dedicated worker for off-main-thread
 * decoding.  Falls back to calling heic2any on the main thread if the worker
 * cannot be spawned.
 */

interface PendingHeicJob {
  resolve: (blob: Blob) => void;
  reject: (err: Error) => void;
}

let worker: Worker | null = null;
let workerBroken = false;
let nextId = 0;
const pending = new Map<number, PendingHeicJob>();

function getWorker(): Worker | null {
  if (workerBroken || typeof Worker === "undefined") return null;
  if (worker) return worker;
  try {
    const w = new Worker(new URL("./workers/heic.worker.ts", import.meta.url), {
      type: "module",
      name: "convrtr-heic",
    });
    w.onmessage = (
      ev: MessageEvent<{
        type: string;
        id: number;
        bytes?: ArrayBuffer;
        error?: string;
      }>,
    ) => {
      const data = ev.data;
      if (data.type !== "done") return;
      const job = pending.get(data.id);
      if (!job) return;
      pending.delete(data.id);
      if (data.error || !data.bytes) {
        job.reject(new Error(data.error ?? "HEIC worker returned empty result"));
      } else {
        job.resolve(new Blob([data.bytes], { type: "image/jpeg" }));
      }
    };
    w.onerror = () => {
      workerBroken = true;
      w.terminate();
      worker = null;
      // Reject all pending jobs so they can fall back
      for (const [, job] of pending) {
        job.reject(new Error("HEIC worker crashed"));
      }
      pending.clear();
    };
    worker = w;
    return w;
  } catch {
    workerBroken = true;
    return null;
  }
}

export function warmupHeicWorker(): void {
  void getWorker();
}

/**
 * Convert a HEIC file to JPEG in a worker. Falls back to main-thread
 * heic2any if the worker is unavailable.
 */
export async function convertHeicInWorker(
  file: File,
  quality: number,
): Promise<Blob> {
  const w = getWorker();
  if (w) {
    const bytes = await file.arrayBuffer();
    return new Promise<Blob>((resolve, reject) => {
      const id = nextId++;
      pending.set(id, { resolve, reject });
      w.postMessage({ type: "heic", id, bytes, quality, name: file.name }, [bytes]);
    });
  }

  // Fallback: main thread
  const heic2any = (await import("heic2any")).default;
  const converted = await heic2any({
    blob: file,
    toType: "image/jpeg",
    quality,
  });
  return Array.isArray(converted) ? converted[0] : converted;
}
