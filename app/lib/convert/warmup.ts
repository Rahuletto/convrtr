import {
  ensureJpegDec,
  ensureJpegEnc,
  ensurePngDec,
  ensureResize,
  ensureWebpEnc,
} from "@/lib/wasm/jsquash";

let started = false;

export function warmupConvertPipeline(): void {
  if (started) return;
  started = true;

  void Promise.all([
    ensurePngDec(),
    ensureJpegDec(),
    ensureJpegEnc(),
    ensureWebpEnc(),
    ensureResize(),
  ]).catch(() => {});

  void import("@/lib/convert/decoders/image");
  void import("@/lib/convert/encoders/image");
}
