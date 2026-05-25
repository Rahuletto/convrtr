/** Target output size from original bytes and compression strength (0.1–1). */
export function targetByteBudget(originalSize: number, scale: number): number {
  const s = Math.min(1, Math.max(0.1, scale));
  const ratio = 0.06 + s * 0.86;
  return Math.max(384, Math.floor(originalSize * ratio));
}

export function pickSmallestBlob(candidates: Blob[]): Blob {
  let best = candidates[0];
  for (const c of candidates.slice(1)) {
    if (c.size < best.size) best = c;
  }
  return best;
}

/** Lossless paths must never return a larger file than the input. */
export function pickSmallestOrOriginal(
  candidates: Blob[],
  original: Blob,
): Blob {
  if (candidates.length === 0) return original;
  const best = pickSmallestBlob(candidates);
  return best.size < original.size ? best : original;
}
