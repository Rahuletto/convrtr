import {
  avifOptions,
  mozjpegOptions,
  type LossyFormat,
  mimeForLossyFormat,
  webpOptions,
} from "@/lib/compress/encodeOptions";
import { ensureAvifEnc, ensureJpegEnc, ensureWebpEnc } from "@/lib/wasm/jsquash";
import { yieldToMain } from "@/lib/compress/scheduler";
import { inCompressPipelineWorker, inDedicatedWorker } from "@/lib/compress/workerEnv";

interface EncodeRequest {
  format: LossyFormat;
  imgData: ImageData;
  quality: number;
  scale: number;
}

type Pending = {
  req: EncodeRequest;
  resolve: (bytes: ArrayBuffer) => void;
  reject: (err: Error) => void;
};

let pool: EncodeWorkerPool | null = null;
let poolFailed = false;
let poolInit: Promise<void> | null = null;

const INIT_TIMEOUT_MS = 4_000;

export function encodeWorkerCount(): number {
  if (typeof navigator === "undefined") return 0;
  const cores = navigator.hardwareConcurrency ?? 4;
  return Math.min(3, Math.max(1, cores - 2));
}

export function isEncodePoolReady(): boolean {
  if (inDedicatedWorker() && !inCompressPipelineWorker()) return false;
  return pool !== null && !poolFailed;
}

export function encodeConcurrency(): number {
  return isEncodePoolReady() ? encodeWorkerCount() : 1;
}

async function encodeOnMainThread(req: EncodeRequest): Promise<ArrayBuffer> {
  await yieldToMain();
  const { format, imgData, quality, scale } = req;
  if (format === "jpg") {
    await ensureJpegEnc();
    const { default: encode } = await import("@jsquash/jpeg/encode");
    return encode(imgData, mozjpegOptions(quality, scale));
  }
  if (format === "webp") {
    await ensureWebpEnc();
    const { default: encode } = await import("@jsquash/webp/encode");
    return encode(imgData, webpOptions(quality, scale));
  }
  await ensureAvifEnc();
  const { default: encode } = await import("@jsquash/avif/encode");
  return encode(imgData, avifOptions(quality, scale));
}

class EncodeWorkerPool {
  private readonly workers: Worker[] = [];
  private readonly pending = new Map<number, Pending>();
  private readonly inflight: number[] = [];
  private nextId = 1;

  static async create(): Promise<EncodeWorkerPool | null> {
    if (typeof Worker === "undefined") return null;
    const count = encodeWorkerCount();
    const pool = new EncodeWorkerPool();
    try {
      for (let i = 0; i < count; i++) {
        const worker = new Worker(new URL("./workers/encode.worker.ts", import.meta.url), {
          type: "module",
          name: `convrtr-encode-${i}`,
        });
        worker.onmessage = (ev) => pool.onMessage(worker, ev.data);
        worker.onerror = () => pool.onWorkerError(worker);
        pool.workers.push(worker);
        pool.inflight.push(0);
      }

      await Promise.race([
        Promise.all(
          pool.workers.map(
            (w) =>
              new Promise<void>((resolve, reject) => {
                const onMsg = (ev: MessageEvent<{ type: string; error?: string }>) => {
                  if (ev.data.type === "ready") {
                    w.removeEventListener("message", onMsg);
                    resolve();
                  } else if (ev.data.type === "error") {
                    w.removeEventListener("message", onMsg);
                    reject(new Error(ev.data.error ?? "worker init failed"));
                  }
                };
                w.addEventListener("message", onMsg);
                w.postMessage({ type: "init" });
              }),
          ),
        ),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error("encode worker init timeout")), INIT_TIMEOUT_MS),
        ),
      ]);
      return pool;
    } catch {
      pool.terminate();
      return null;
    }
  }

  private onWorkerError(worker: Worker): void {
    const idx = this.workers.indexOf(worker);
    if (idx >= 0) this.inflight[idx] = Number.MAX_SAFE_INTEGER;
  }

  private onMessage(
    worker: Worker,
    data: { type: string; id?: number; bytes?: ArrayBuffer; error?: string },
  ): void {
    if (data.type !== "done" || data.id === undefined) return;
    const job = this.pending.get(data.id);
    if (!job) return;
    this.pending.delete(data.id);
    const idx = this.workers.indexOf(worker);
    if (idx >= 0) this.inflight[idx] = Math.max(0, this.inflight[idx] - 1);
    if (data.error || !data.bytes) {
      job.reject(new Error(data.error ?? "encode failed"));
    } else {
      job.resolve(data.bytes);
    }
  }

  private pickWorker(): number {
    let best = 0;
    for (let i = 1; i < this.inflight.length; i++) {
      if (this.inflight[i] < this.inflight[best]) best = i;
    }
    return best;
  }

  encode(req: EncodeRequest): Promise<ArrayBuffer> {
    return new Promise((resolve, reject) => {
      const id = this.nextId++;
      this.pending.set(id, { req, resolve, reject });
      this.dispatch(id);
    });
  }

  private dispatch(id: number): void {
    const job = this.pending.get(id);
    if (!job) return;

    const idx = this.pickWorker();
    const worker = this.workers[idx];
    if (!worker || this.inflight[idx] >= Number.MAX_SAFE_INTEGER / 2) {
      this.pending.delete(id);
      encodeOnMainThread(job.req)
        .then(job.resolve)
        .catch((err) => job.reject(err instanceof Error ? err : new Error(String(err))));
      return;
    }

    this.inflight[idx]++;
    const { imgData, format, quality, scale } = job.req;
    const copy = new Uint8ClampedArray(imgData.data);
    const pixels = copy.buffer.slice(copy.byteOffset, copy.byteOffset + copy.byteLength);
    worker.postMessage(
      {
        type: "encode",
        id,
        format,
        width: imgData.width,
        height: imgData.height,
        quality,
        scale,
        pixels,
      },
      [pixels],
    );
  }

  terminate(): void {
    for (const w of this.workers) w.terminate();
    this.workers.length = 0;
  }
}

function startPoolInit(): void {
  if (poolFailed || pool || poolInit) return;
  poolInit = (async () => {
    pool = await EncodeWorkerPool.create();
    if (!pool) poolFailed = true;
  })();
}

export function warmupEncodePool(): void {
  startPoolInit();
}

export async function encodeLossyPixels(req: EncodeRequest): Promise<Blob | null> {
  try {
    if (inDedicatedWorker() && !inCompressPipelineWorker()) {
      const bytes = await encodeOnMainThread(req);
      return new Blob([bytes], { type: mimeForLossyFormat(req.format) });
    }

    if (!pool && !poolFailed) startPoolInit();

    if (pool) {
      const bytes = await pool.encode(req);
      return new Blob([bytes], { type: mimeForLossyFormat(req.format) });
    }

    if (req.format === "avif") return null;

    const bytes = await encodeOnMainThread(req);
    return new Blob([bytes], { type: mimeForLossyFormat(req.format) });
  } catch (err) {
    console.error("[encode-lossy] encoding failed:", err);
    return null;
  }
}
