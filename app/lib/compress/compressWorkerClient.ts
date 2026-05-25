/**
 * Compress worker bridge — isolated so the bundler emits a dedicated worker chunk.
 */

import type { CompressProgressFn } from "@/lib/compress/imageCore";

interface PendingJob {
  resolve: (v: { blob: Blob; ext: string }) => void;
  reject: (e: Error) => void;
  onProgress?: CompressProgressFn;
}

let worker: Worker | null = null;
let workerBroken = false;
let jobId = 0;
const pending = new Map<number, PendingJob>();

function attachWorker(w: Worker): void {
  w.onmessage = (ev: MessageEvent<{
    type: string;
    id?: number;
    ratio?: number;
    bytes?: ArrayBuffer;
    ext?: string;
    error?: string;
  }>) => {
    const data = ev.data;
    if (data.type === "progress" && data.id !== undefined) {
      pending.get(data.id)?.onProgress?.(data.ratio ?? 0);
      return;
    }
    if (data.type !== "done" || data.id === undefined) return;
    const job = pending.get(data.id);
    if (!job) return;
    pending.delete(data.id);
    if (data.error || !data.bytes || !data.ext) {
      job.reject(new Error(data.error ?? "compress worker failed"));
    } else {
      job.resolve({
        blob: new Blob([data.bytes]),
        ext: data.ext,
      });
    }
  };
  w.onerror = () => {
    workerBroken = true;
    w.terminate();
    worker = null;
  };
}

/** Spawn the compress worker early (idle time on the ready screen). */
export function warmupCompressWorker(): void {
  void getWorker();
}

function getWorker(): Worker | null {
  if (workerBroken || typeof Worker === "undefined") return null;
  if (worker) return worker;
  try {
    const w = new Worker(
      new URL("./workers/compressImage.worker.ts", import.meta.url),
      { type: "module", name: "convrtr-compress-image" },
    );
    attachWorker(w);
    worker = w;
    return w;
  } catch {
    workerBroken = true;
    return null;
  }
}

export function runCompressJob(
  file: File,
  scale: number,
  budget: number | undefined,
  lossless: boolean,
  onProgress?: CompressProgressFn,
): Promise<{ blob: Blob; ext: string }> {
  const w = getWorker();
  if (!w) {
    return Promise.reject(new Error("compress worker unavailable"));
  }

  return new Promise((resolve, reject) => {
    const id = jobId++;
    pending.set(id, { resolve, reject, onProgress });
    file
      .arrayBuffer()
      .then((bytes) => {
        w.postMessage(
          {
            type: "compress",
            id,
            lossless,
            scale,
            budget,
            name: file.name,
            mime: file.type,
            bytes,
          },
          [bytes],
        );
      })
      .catch(reject);
  });
}
