import { isExhaustiveEffort } from "@/lib/compress/effort";

export type LossyFormat = "jpg" | "webp" | "avif";

export function mozjpegOptions(qualityPercent: number, scale: number) {
  const exhaustive = isExhaustiveEffort();
  return {
    quality: Math.round(qualityPercent),
    progressive: true,
    optimize_coding: true,
    quant_table: 3,
    ...(exhaustive || scale < 0.85
      ? {
          trellis_multipass: true,
          trellis_opt_zero: true,
          trellis_opt_table: true,
          trellis_loops: 1,
        }
      : {}),
  };
}

export function webpOptions(qualityPercent: number, scale: number) {
  const exhaustive = isExhaustiveEffort();
  return {
    quality: Math.round(qualityPercent),
    method: 6,
    pass: exhaustive || scale < 0.8 ? 2 : 1,
    autofilter: 1,
  };
}

export function avifOptions(qualityPercent: number, scale: number) {
  const exhaustive = isExhaustiveEffort();
  let speed = 6;
  if (exhaustive) {
    speed =
      qualityPercent <= 20 ? 1 : qualityPercent <= 40 ? 2 : 4;
  } else if (scale < 0.4) {
    speed = 1;
  } else if (scale < 0.65) {
    speed = 3;
  }
  return {
    quality: Math.round(qualityPercent),
    speed,
    subsample: 1,
  };
}

export function mimeForLossyFormat(format: LossyFormat): string {
  if (format === "jpg") return "image/jpeg";
  if (format === "webp") return "image/webp";
  return "image/avif";
}
