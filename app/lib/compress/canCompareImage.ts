import { getFileKind } from "@/utils/fileKind";

/** Raster/vector images that support before/after quality preview after compress. */
export function canCompareCompressedImage(file: File): boolean {
  const kind = getFileKind(file);
  return kind === "image" || kind === "heic";
}
