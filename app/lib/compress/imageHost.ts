import type { CompressProgressFn } from "@/lib/compress/imageCore";
import { deferToUiPaint } from "@/lib/compress/deferUi";
import { inDedicatedWorker } from "@/lib/compress/workerEnv";

let compressWorkerFailed = false;

/** Runs imageCore in-process (pipeline worker or main-thread fallback). */
async function runImageCoreDirect(
  file: File,
  scale: number,
  byteBudget: number | undefined,
  lossless: boolean,
  onProgress?: CompressProgressFn,
): Promise<{ blob: Blob; ext: string }> {
  const core = await import("@/lib/compress/imageCore");
  return lossless
    ? core.compressRasterImageLosslessCore(file)
    : core.compressRasterImageCore(file, scale, byteBudget, onProgress);
}

async function runViaWorker(
  file: File,
  scale: number,
  budget: number | undefined,
  lossless: boolean,
  onProgress?: CompressProgressFn,
): Promise<{ blob: Blob; ext: string }> {
  const { runCompressJob } = await import("@/lib/compress/compressWorkerClient");
  return runCompressJob(file, scale, budget, lossless, onProgress);
}

export async function compressRasterImage(
  file: File,
  scale: number,
  byteBudget?: number,
  onProgress?: CompressProgressFn,
): Promise<{ blob: Blob; ext: string }> {
  if (inDedicatedWorker()) {
    return runImageCoreDirect(file, scale, byteBudget, false, onProgress);
  }
  await deferToUiPaint();
  if (!compressWorkerFailed) {
    try {
      return await Promise.race([
        runViaWorker(file, scale, byteBudget, false, onProgress),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error("compress timeout")), 120_000),
        ),
      ]);
    } catch {
      compressWorkerFailed = true;
    }
  }
  return runImageCoreDirect(file, scale, byteBudget, false, onProgress);
}

export async function compressRasterImageLossless(
  file: File,
  onProgress?: CompressProgressFn,
): Promise<{ blob: Blob; ext: string }> {
  onProgress?.(0.05);
  if (inDedicatedWorker()) {
    return runImageCoreDirect(file, 1, undefined, true, onProgress);
  }
  if (!compressWorkerFailed) {
    try {
      return await runViaWorker(file, 1, undefined, true, onProgress);
    } catch {
      compressWorkerFailed = true;
    }
  }
  return runImageCoreDirect(file, 1, undefined, true, onProgress);
}

export { compressedImageFilename } from "@/lib/compress/imageCore";
