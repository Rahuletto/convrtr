/**
 * Preload WASM + worker while the user is on the compress ready screen
 * so clicking Compress does not hitch the main thread.
 */

import { warmupEncodePool } from "@/lib/compress/encodePool";
import { warmupCompressWorker } from "@/lib/compress/compressWorkerClient";
import {
  ensurePngDec,
  ensureResize,
  ensureWebpEnc,
} from "@/lib/wasm/jsquash";

let started = false;

export function warmupCompressPipeline(): void {
  if (started) return;
  started = true;

  warmupEncodePool();
  warmupCompressWorker();

  void Promise.all([
    ensurePngDec(),
    ensureWebpEnc(),
    ensureResize(),
  ]).catch(() => {
    /* dev without postinstall — compress will retry on demand */
  });

  void import("@/lib/compress/imageCore");
}
