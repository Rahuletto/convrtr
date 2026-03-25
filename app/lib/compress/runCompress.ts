import { compressOne } from "@/lib/compress/compressOne";
import { defaultLevelForIndex } from "@/lib/compress/level";

export interface CompressResultItem {
  blob: Blob;
  filename: string;
  originalSize: number;
  compressedSize: number;
}

export interface RunCompressOptions {
  onFileProgress?: (info: {
    fileIndex: number;
    fileProgress: number;
  }) => void;
  onFileStart?: (info: { fileIndex: number }) => void;
  onFileComplete?: (info: {
    fileIndex: number;
    result: CompressResultItem;
  }) => void;
}

export async function runCompress(
  files: File[],
  formats: Record<number, string>,
  options?: RunCompressOptions,
): Promise<CompressResultItem[]> {
  const results: CompressResultItem[] = new Array(files.length);

  await Promise.all(
    files.map(async (_, i) => {
      options?.onFileStart?.({ fileIndex: i });
      const level = defaultLevelForIndex(formats, i);
      const state = { v: 0 };
      const tick = setInterval(() => {
        state.v = Math.min(state.v + 0.035, 0.82);
        options?.onFileProgress?.({ fileIndex: i, fileProgress: state.v });
      }, 110);
      try {
        const { blob, filename } = await compressOne(
          files[i],
          level,
          i,
          (fileProgress) => {
            state.v = Math.max(state.v, fileProgress);
            options?.onFileProgress?.({ fileIndex: i, fileProgress: state.v });
          },
        );
        const item: CompressResultItem = {
          blob,
          filename,
          originalSize: files[i].size,
          compressedSize: blob.size,
        };
        results[i] = item;
        options?.onFileProgress?.({ fileIndex: i, fileProgress: 1 });
        options?.onFileComplete?.({ fileIndex: i, result: item });
      } finally {
        clearInterval(tick);
      }
    }),
  );

  return results;
}
