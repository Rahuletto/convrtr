/**
 * Main-thread client for the compress pipeline worker. Does not statically
 * import WASM/ffmpeg/pdf modules — those load only inside the worker.
 */
import type { CompressOneResult } from "@/lib/compress/compressOne";

interface PendingJob {
  resolve: (v: CompressOneResult) => void;
  reject: (e: Error) => void;
  onProgress?: (ratio: number) => void;
}

let worker: Worker | null = null;
let workerBroken = false;
let nextId = 0;
const pending = new Map<number, PendingJob>();

let progressRaf: number | null = null;
const progressPending = new Map<number, number>();

function flushProgress(): void {
  progressRaf = null;
  for (const [id, ratio] of progressPending) {
    pending.get(id)?.onProgress?.(ratio);
  }
  progressPending.clear();
}

function queueProgress(id: number, ratio: number): void {
  progressPending.set(id, ratio);
  if (progressRaf === null) {
    progressRaf = requestAnimationFrame(flushProgress);
  }
}

function attachWorker(w: Worker): void {
  w.onmessage = (
    ev: MessageEvent<{
      type: string;
      id?: number;
      ratio?: number;
      bytes?: ArrayBuffer;
      filename?: string;
      mime?: string;
      error?: string;
    }>,
  ) => {
    const data = ev.data;
    if (data.type === "progress" && data.id !== undefined) {
      queueProgress(data.id, data.ratio ?? 0);
      return;
    }
    if (data.type !== "done" || data.id === undefined) return;
    const job = pending.get(data.id);
    if (!job) return;
    pending.delete(data.id);
    if (data.error || !data.bytes || data.bytes.byteLength === 0) {
      job.reject(new Error(data.error ?? "compress pipeline returned empty result"));
      return;
    }
    job.resolve({
      blob: new Blob([data.bytes], { type: data.mime ?? "application/octet-stream" }),
      filename: data.filename ?? "output",
    });
  };
  w.onerror = () => {
    workerBroken = true;
    w.terminate();
    worker = null;
    for (const [, job] of pending) {
      job.reject(new Error("compress pipeline worker crashed"));
    }
    pending.clear();
  };
}

function getWorker(): Worker | null {
  if (workerBroken || typeof Worker === "undefined") return null;
  if (worker) return worker;
  try {
    const w = new Worker(new URL("./workers/compressPipeline.worker.ts", import.meta.url), {
      type: "module",
      name: "convrtr-compress-pipeline",
    });
    attachWorker(w);
    worker = w;
    return w;
  } catch {
    workerBroken = true;
    return null;
  }
}

export function warmupCompressPipelineWorker(): void {
  void getWorker();
}

export async function compressOneInPipelineWorker(
  file: File,
  level: string | undefined,
  index: number,
  onProgress?: (ratio: number) => void,
): Promise<CompressOneResult> {
  const w = getWorker();
  if (!w) {
    const { compressOne } = await import("@/lib/compress/compressOne");
    return compressOne(file, level, index, onProgress);
  }

  return new Promise((resolve, reject) => {
    const id = nextId++;
    pending.set(id, { resolve, reject, onProgress });
    // Structured-clone File into worker; read happens off the main thread.
    w.postMessage({
      type: "compress",
      id,
      file,
      level,
      index,
    });
  });
}
