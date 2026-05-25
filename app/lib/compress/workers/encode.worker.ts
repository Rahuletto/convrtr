/**
 * Off-main-thread lossy encode (MozJPEG / WebP / AVIF WASM).
 */

import {
  avifOptions,
  mozjpegOptions,
  type LossyFormat,
  webpOptions,
} from "../encodeOptions";
import {
  ensureAvifEnc,
  ensureJpegEnc,
  ensureWebpEnc,
} from "../../wasm/jsquash";

interface EncodeJob {
  type: "encode";
  id: number;
  format: LossyFormat;
  width: number;
  height: number;
  quality: number;
  scale: number;
  pixels: ArrayBuffer;
}

let codecsReady: Promise<void> | null = null;

function ensureCodecs(): Promise<void> {
  codecsReady ??= Promise.all([
    ensureJpegEnc(),
    ensureWebpEnc(),
    ensureAvifEnc(),
  ]).then(() => undefined);
  return codecsReady;
}

async function runEncode(job: EncodeJob): Promise<ArrayBuffer> {
  await ensureCodecs();
  const data = new Uint8ClampedArray(job.pixels);
  const img = new ImageData(data, job.width, job.height);

  if (job.format === "jpg") {
    const { default: encode } = await import("@jsquash/jpeg/encode");
    return encode(img, mozjpegOptions(job.quality, job.scale));
  }
  if (job.format === "webp") {
    const { default: encode } = await import("@jsquash/webp/encode");
    return encode(img, webpOptions(job.quality, job.scale));
  }
  const { default: encode } = await import("@jsquash/avif/encode");
  return encode(img, avifOptions(job.quality, job.scale));
}

self.onmessage = async (ev: MessageEvent<EncodeJob | { type: "init" }>) => {
  const msg = ev.data;
  if (msg.type === "init") {
    try {
      await ensureCodecs();
      self.postMessage({ type: "ready" });
    } catch (err) {
      self.postMessage({
        type: "error",
        error: err instanceof Error ? err.message : "init failed",
      });
    }
    return;
  }

  if (msg.type !== "encode") return;

  try {
    const bytes = await runEncode(msg);
    self.postMessage(
      { type: "done", id: msg.id, bytes },
      { transfer: [bytes] },
    );
  } catch (err) {
    self.postMessage({
      type: "done",
      id: msg.id,
      error: err instanceof Error ? err.message : "encode failed",
    });
  }
};
