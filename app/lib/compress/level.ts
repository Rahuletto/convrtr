export function parseCompressionScale(level: string | undefined): number {
  if (!level) return 1;
  const m = /^([\d.]+)x$/i.exec(level.trim());
  if (!m) return 1;
  const n = Number.parseFloat(m[1]);
  if (!Number.isFinite(n) || n <= 0) return 1;
  return Math.min(1, n);
}

export function defaultLevelForIndex(
  formats: Record<number, string>,
  index: number,
): string {
  return formats[index] || "0.75x";
}
