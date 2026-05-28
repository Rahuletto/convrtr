import type { FileKind } from "@/utils/fileKind";

interface PendingJob {
  resolve: (v: { blob: Blob; filename: string }) => void;
  reject: (e: Error) => void;
  onProgress?: (ratio: number) => void;
}

let worker: Worker | null = null;
let workerBroken = false;
let nextId = 0;
const pending = new Map<number, PendingJob>();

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
      pending.get(data.id)?.onProgress?.(data.ratio ?? 0);
      return;
    }
    if (data.type !== "done" || data.id === undefined) return;
    const job = pending.get(data.id);
    if (!job) return;
    pending.delete(data.id);
    if (data.error || !data.bytes || data.bytes.byteLength === 0) {
      job.reject(new Error(data.error ?? "ffmpeg worker returned empty result"));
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
      job.reject(new Error("ffmpeg compress worker crashed"));
    }
    pending.clear();
  };
}

function getWorker(): Worker | null {
  if (workerBroken || typeof Worker === "undefined") return null;
  if (worker) return worker;
  try {
    const w = new Worker(new URL("./workers/ffmpegCompress.worker.ts", import.meta.url), {
      type: "module",
      name: "convrtr-ffmpeg-compress",
    });
    attachWorker(w);
    worker = w;
    return w;
  } catch {
    workerBroken = true;
    return null;
  }
}

export function warmupFfmpegCompressWorker(): void {
  void getWorker();
}

export async function compressWithFfmpegInWorker(
  file: File,
  kind: FileKind,
  scale: number,
  index: number,
  onProgress?: (ratio: number) => void,
): Promise<{ blob: Blob; filename: string }> {
  const w = getWorker();
  if (!w) {
    const { compressWithFfmpeg } = await import("@/lib/compress/ffmpegCompress");
    return compressWithFfmpeg(file, kind, scale, index, onProgress);
  }

  const bytes = await file.arrayBuffer();
  return new Promise((resolve, reject) => {
    const id = nextId++;
    pending.set(id, { resolve, reject, onProgress });
    w.postMessage(
      {
        type: "compress",
        id,
        bytes,
        name: file.name,
        mime: file.type,
        kind,
        scale,
        index,
      },
      [bytes],
    );
  });
}
