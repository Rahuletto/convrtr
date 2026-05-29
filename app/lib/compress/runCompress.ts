import { compressOneInPipelineWorker } from "@/lib/compress/compressPipelineWorkerClient";
import { deferToUiPaint } from "@/lib/compress/deferUi";
import { defaultLevelForIndex } from "@/lib/compress/level";
import { yieldToMain } from "@/lib/compress/scheduler";

export interface CompressResultItem {
  blob: Blob;
  filename: string;
  originalSize: number;
  outputSize: number;
}

export interface RunCompressOptions {
  onFileProgress?: (info: { fileIndex: number; fileProgress: number }) => void;
  onFileStart?: (info: { fileIndex: number }) => void;
  onFileComplete?: (info: { fileIndex: number; result: CompressResultItem }) => void;
  onFileError?: (info: { fileIndex: number; error: unknown }) => void;
}

export async function runCompress(
  files: File[],
  formats: Record<number, string>,
  options?: RunCompressOptions,
): Promise<CompressResultItem[]> {
  await deferToUiPaint();
  const results: CompressResultItem[] = Array.from({ length: files.length });

  for (let i = 0; i < files.length; i++) {
    if (i > 0) await yieldToMain();
    options?.onFileStart?.({ fileIndex: i });
    const level = defaultLevelForIndex(formats, i);
    await yieldToMain();
    try {
      const { blob, filename } = await compressOneInPipelineWorker(
        files[i],
        level,
        i,
        (fileProgress) => {
          options?.onFileProgress?.({ fileIndex: i, fileProgress });
        },
      );
      const item: CompressResultItem = {
        blob,
        filename,
        originalSize: files[i].size,
        outputSize: blob.size,
      };
      results[i] = item;
      options?.onFileProgress?.({ fileIndex: i, fileProgress: 1 });
      options?.onFileComplete?.({ fileIndex: i, result: item });
    } catch (error) {
      options?.onFileError?.({ fileIndex: i, error });
    }
  }

  return results.filter((r): r is CompressResultItem => r !== undefined);
}
