/** Maximum compression effort without melting the browser main thread. */

import type { LossyFormat } from "@/lib/compress/encodeOptions";

export function isExhaustiveEffort(): boolean {
  return true;
}

export function isAggressiveLossyScale(scale: number): boolean {
  return scale <= 0.55;
}

/** Quality steps for lossy image encodes (percent), high → low. */
export function lossyQualityLadder(scale: number, fileSize = 0): number[] {
  if (isAggressiveLossyScale(scale)) {
    const top = Math.round(Math.min(68, Math.max(18, (0.28 + scale * 0.42) * 100)));
    return [...new Set([top, top - 12, Math.max(12, Math.round(top * 0.45))])].sort(
      (a, b) => b - a,
    );
  }
  const top = Math.round(Math.min(88, Math.max(24, (0.35 + scale * 0.5) * 100)));
  const ladder =
    fileSize > 0 && fileSize < 800_000
      ? [top, top - 12, top - 24, Math.round(top * 0.45), 18, 10]
      : [
          top,
          top - 8,
          top - 16,
          top - 24,
          top - 32,
          Math.round(top * 0.55),
          Math.round(top * 0.38),
          22,
          14,
          8,
        ];
  return [...new Set(ladder.map((q) => Math.max(5, Math.min(95, q))))].sort(
    (a, b) => b - a,
  );
}

/** Coarse qualities tried first per format. */
export function coarseQualitySamples(ladder: number[]): number[] {
  if (ladder.length <= 4) return ladder;
  const mid = ladder[Math.floor(ladder.length / 2)];
  const low = ladder[ladder.length - 1];
  return [...new Set([ladder[0], mid, low])];
}

/** AVIF only when encode workers are ready (slow on main thread). */
export function lossyFormatsForPixels(
  pixels: number,
  poolReady = false,
  scale = 1,
): LossyFormat[] {
  if (isAggressiveLossyScale(scale)) return ["webp", "jpg"];
  if (!poolReady) return ["webp", "jpg"];
  if (pixels > 4_000_000) return ["webp", "jpg", "avif"];
  return ["webp", "avif", "jpg"];
}

/** Extra resize factors (fewer steps for small files). */
export function extraResizeScales(scale: number, fileSize = 0): number[] {
  if (scale >= 0.98) return [scale];
  if (fileSize > 0 && fileSize < 1_000_000) {
    return [scale];
  }
  const extras = [scale, scale * 0.82, scale * 0.65];
  if (scale < 0.55) extras.push(scale * 0.48);
  return [...new Set(extras.map((s) => Math.max(0.08, Math.min(1, s))))].sort(
    (a, b) => b - a,
  );
}

/** PDF raster passes at decreasing render scales. */
export function pdfRasterScales(scale: number): number[] {
  if (scale >= 0.98) return [];
  const steps = [scale, scale * 0.72, scale * 0.5];
  if (scale < 0.45) steps.push(scale * 0.32);
  return [...new Set(steps.map((s) => Math.max(0.1, s)))];
}
