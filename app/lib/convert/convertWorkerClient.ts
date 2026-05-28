import type { ConvertOptions } from "./core/types";

interface PendingJob {
  resolve: (result: { blob: Blob; filename: string }) => void;
  reject: (error: Error) => void;
}

let worker: Worker | null = null;
let workerBroken = false;
let nextId = 0;
const pending = new Map<number, PendingJob>();

function getWorker(): Worker | null {
  if (workerBroken || typeof Worker === "undefined") return null;
  if (worker) return worker;

  try {
    let workerUrl = new URL("./workers/convertWorker.ts", import.meta.url);
    if (workerUrl.protocol === "file:") {
      workerUrl = new URL("/app/lib/convert/workers/convertWorker.ts", self.location.origin);
    }

    worker = new Worker(workerUrl, { type: "module", name: "convrtr-convert" });

    worker.addEventListener("message", (event: MessageEvent) => {
      const data = event.data;
      const job = pending.get(data.id);
      if (!job) return;
      pending.delete(data.id);

      if (data.ok && data.bytes?.byteLength > 0) {
        job.resolve({
          blob: new Blob([data.bytes], { type: data.mime }),
          filename: data.filename,
        });
      } else {
        job.reject(new Error(data.error || "convert worker returned empty result"));
      }
    });

    worker.addEventListener("error", (event) => {
      console.error("[convert-worker] error:", event.message);
      for (const job of pending.values()) {
        job.reject(new Error(event.message || "Convert worker failed"));
      }
      pending.clear();
      worker?.terminate();
      worker = null;
      workerBroken = true;
    });

    return worker;
  } catch (err) {
    try {
      const fallbackUrl = new URL(
        "/app/lib/convert/workers/convertWorker.ts",
        self.location.origin,
      );
      worker = new Worker(fallbackUrl, { type: "module", name: "convrtr-convert" });

      worker.addEventListener("message", (event: MessageEvent) => {
        const data = event.data;
        const job = pending.get(data.id);
        if (!job) return;
        pending.delete(data.id);

        if (data.ok && data.bytes?.byteLength > 0) {
          job.resolve({
            blob: new Blob([data.bytes], { type: data.mime }),
            filename: data.filename,
          });
        } else {
          job.reject(new Error(data.error || "convert worker returned empty result"));
        }
      });

      worker.addEventListener("error", (event) => {
        console.error("[convert-worker] error:", event.message);
        for (const job of pending.values()) {
          job.reject(new Error(event.message || "Convert worker failed"));
        }
        pending.clear();
        worker?.terminate();
        worker = null;
        workerBroken = true;
      });

      return worker;
    } catch (fallbackErr) {
      console.error("[convert-worker] failed to create:", err);
      console.error("[convert-worker] fallback failed:", fallbackErr);
      workerBroken = true;
      return null;
    }
  }
}

export function convertInWorker(
  handlerId: string,
  file: File,
  sourceId: string,
  sourceMime: string,
  targetId: string,
  targetMime: string,
  options?: ConvertOptions,
): Promise<{ blob: Blob; filename: string }> {
  const w = getWorker();
  if (!w) {
    return Promise.reject(new Error("Convert worker unavailable"));
  }

  return new Promise((resolve, reject) => {
    const id = nextId++;
    pending.set(id, { resolve, reject });

    file.arrayBuffer().then((bytes) => {
      w.postMessage(
        {
          id,
          handlerId,
          sourceId,
          sourceMime,
          targetId,
          targetMime,
          filename: file.name,
          bytes,
          options,
        },
        [bytes],
      );
    }, reject);
  });
}

const _OFFHANDLER_IDS = new Set([
  // RAW-heavy and WASM-heavy handlers that are safe off-main-thread.
  "raw-decoder",
  "imagemagick",
  "pandoc",
  "sqlite",
  "font",
  "config",
  "builtin-data",
  "office-envelope",
]);

export function shouldUseWorker(handlerId: string): boolean {
  // Disabled until Manic dev serves module worker entries as JS (currently
  // returns HTML for /app/lib/... worker source paths, causing MIME failures).
  // Keep allowlist above for quick re-enable once worker asset routing is fixed.
  void handlerId;
  void _OFFHANDLER_IDS;
  return false;
}
