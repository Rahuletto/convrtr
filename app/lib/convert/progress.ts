import type { ConvertProgressFn } from "@/lib/convert/core/types";

export type ProgressReporter = (ratio: number) => void;

/** Map a 0–1 sub-progress into a slice of the overall conversion ratio. */
export function mapProgressRange(
  onProgress: ConvertProgressFn | undefined,
  range: { start: number; end: number },
): ProgressReporter | undefined {
  if (!onProgress) return undefined;
  return (ratio: number) => {
    const t = Math.min(1, Math.max(0, ratio));
    onProgress(range.start + t * (range.end - range.start));
  };
}

/** Real progress through a counted loop (e.g. PDF pages, archive entries, DB tables). */
export function reportIndexProgress(
  reporter: ProgressReporter | undefined,
  index: number,
  total: number,
) {
  if (!reporter || total <= 0) return;
  reporter((index + 1) / total);
}
