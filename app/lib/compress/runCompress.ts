import { compressOne } from "@/lib/compress/compressOne";
import { downloadBlob } from "@/lib/compress/download";
import { defaultLevelForIndex } from "@/lib/compress/level";

export interface RunCompressOptions {
  onFileProgress?: (info: {
    fileIndex: number;
    fileProgress: number;
  }) => void;
}

export async function runCompress(
  files: File[],
  formats: Record<number, string>,
  options?: RunCompressOptions,
): Promise<void> {
  for (let i = 0; i < files.length; i++) {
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
      downloadBlob(blob, filename);
    } finally {
      clearInterval(tick);
      options?.onFileProgress?.({ fileIndex: i, fileProgress: 1 });
    }
  }
}
