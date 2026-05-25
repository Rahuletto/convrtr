import { convertOne } from "./runConvert";
import { formatFromFile, lookupFormat } from "./formats";
import { deferToUiPaint } from "@/lib/compress/deferUi";
import { yieldToMain } from "@/lib/compress/scheduler";

export interface ConvertResultItem {
  blob: Blob;
  filename: string;
  originalSize: number;
  outputSize: number;
  sourceFormat: string;
  targetFormat: string;
}

export interface RunConvertFilesOptions {
  onFileProgress?: (info: {
    fileIndex: number;
    fileProgress: number;
  }) => void;
  onFileComplete?: (info: {
    fileIndex: number;
    result: ConvertResultItem;
  }) => void;
  onFileError?: (info: { fileIndex: number; error: unknown }) => void;
}

export async function runConvertFiles(
  files: File[],
  formats: Record<number, string>,
  fallbackTarget: string,
  options?: RunConvertFilesOptions,
): Promise<ConvertResultItem[]> {
  await deferToUiPaint();
  const results: ConvertResultItem[] = Array.from({ length: files.length });

  for (let i = 0; i < files.length; i++) {
    if (i > 0) await yieldToMain();
    options?.onFileProgress?.({ fileIndex: i, fileProgress: 0 });
    try {
      const source = formatFromFile(files[i]);
      if (!source) throw new Error(`Unknown format: ${files[i].name}`);
      const targetId = formats[i] ?? fallbackTarget;
      const target = lookupFormat(targetId);
      if (!target) throw new Error(`Unknown target format: ${targetId}`);
      const { blob, filename } = await convertOne(
        files[i],
        source,
        target,
        undefined,
        (ratio) => {
          options?.onFileProgress?.({ fileIndex: i, fileProgress: ratio });
        },
      );
      const item: ConvertResultItem = {
        blob,
        filename,
        originalSize: files[i].size,
        outputSize: blob.size,
        sourceFormat: source.label,
        targetFormat: target.label,
      };
      results[i] = item;
      options?.onFileProgress?.({ fileIndex: i, fileProgress: 1 });
      options?.onFileComplete?.({ fileIndex: i, result: item });
    } catch (error) {
      options?.onFileError?.({ fileIndex: i, error });
    }
  }

  return results;
}
