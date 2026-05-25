export type LossyFormat = "jpg" | "webp" | "avif";

export function mozjpegOptions(qualityPercent: number, _scale: number) {
  return {
    quality: Math.round(qualityPercent),
    progressive: true,
    optimize_coding: true,
    quant_table: 3,
    trellis_multipass: true,
    trellis_opt_zero: true,
    trellis_opt_table: true,
    trellis_loops: 1,
  };
}

export function webpOptions(qualityPercent: number, _scale: number) {
  return {
    quality: Math.round(qualityPercent),
    method: 6,
    pass: 2,
    autofilter: 1,
  };
}

export function avifOptions(qualityPercent: number, _scale: number) {
  const speed =
    qualityPercent <= 20 ? 1 : qualityPercent <= 40 ? 2 : 4;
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
