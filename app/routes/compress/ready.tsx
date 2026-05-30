import { useCallback, useEffect, useRef, useState, startTransition } from "react";
import { useFiles } from "@/FileContext";
import ReadyLayout from "@/components/ReadyLayout";
import { ImageCompareModal } from "@/components/ImageCompareModal";
import CompressDropdown from "@/components/CompressDropdown";
import { canCompareCompressedImage } from "@/lib/compress/canCompareImage";
import { runCompress } from "@/lib/compress";
import type { CompressResultItem } from "@/lib/compress/runCompress";
import { createBatchedProgressReporter, deferToUiPaint } from "@/lib/compress/deferUi";
import {
  clearCompressOutputs,
  getCompressOutput,
  storeCompressOutput,
} from "@/lib/compress/compressResultStore";
import { warmupCompressPipeline } from "@/lib/compress/warmup";
import { downloadBlob } from "@/lib/compress/download";

/** Display metadata only — blobs live in compressResultStore. */
type CompressDoneMeta = Pick<CompressResultItem, "filename" | "originalSize" | "outputSize">;

export default function CompressReady() {
  const { files, previews } = useFiles();
  const [busy, setBusy] = useState(false);
  const [fileProgress, setFileProgress] = useState<Record<number, number>>({});
  const [compressDone, setCompressDone] = useState<Record<number, CompressDoneMeta>>({});
  const [compareIndex, setCompareIndex] = useState<number | null>(null);
  const [compressedPreviewUrl, setCompressedPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    warmupCompressPipeline();
  }, []);

  useEffect(() => {
    if (compareIndex === null) {
      setCompressedPreviewUrl(null);
      return;
    }
    const out = getCompressOutput(compareIndex);
    if (!out) {
      setCompressedPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(out.blob);
    setCompressedPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [compareIndex]);

  const handleImageCompare = useCallback(
    (index: number) => {
      const file = files[index];
      if (!file || !compressDone[index] || !canCompareCompressedImage(file)) return;
      if (!getCompressOutput(index)) return;
      setCompareIndex(index);
    },
    [files, compressDone],
  );

  const handleDownloadItem = useCallback((index: number) => {
    const out = getCompressOutput(index);
    if (!out) return;
    downloadBlob(out.blob, out.filename);
  }, []);

  const handleDownloadAll = useCallback(() => {
    const entries = Object.entries(compressDone).toSorted((a, b) => Number(a[0]) - Number(b[0]));
    for (const [index] of entries) {
      const out = getCompressOutput(Number(index));
      if (out) downloadBlob(out.blob, out.filename);
    }
  }, [compressDone]);

  const compressionFinished =
    files.length > 0 && files.every((_, i) => compressDone[i] !== undefined);

  const backLabel = compressionFinished ? "Exit" : "Cancel";
  const backButtonVariant = compressionFinished ? "primary" : "outline";

  const progressReporterRef = useRef(
    createBatchedProgressReporter((batch) => {
      requestAnimationFrame(() => {
        startTransition(() => {
          setFileProgress((prev) => ({ ...prev, ...batch }));
        });
      });
    }),
  );

  const handleCompress = useCallback(
    async (actionFiles: File[], formats: Record<number, string>) => {
      await deferToUiPaint();

      startTransition(() => {
        clearCompressOutputs();
        setBusy(true);
        setCompressDone({});
        setFileProgress(Object.fromEntries(actionFiles.map((_, i) => [i, 0])));
      });

      await deferToUiPaint();

      const report = progressReporterRef.current;
      try {
        await runCompress(actionFiles, formats, {
          onFileProgress: ({ fileIndex, fileProgress: fp }) => {
            report(fileIndex, fp);
          },
          onFileComplete: ({ fileIndex, result }) => {
            report.flush();
            storeCompressOutput(fileIndex, result.blob, result.filename);
            startTransition(() => {
              setCompressDone((prev) => ({
                ...prev,
                [fileIndex]: {
                  filename: result.filename,
                  originalSize: result.originalSize,
                  outputSize: result.outputSize,
                },
              }));
              setFileProgress((prev) => ({ ...prev, [fileIndex]: 1 }));
            });
          },
          onFileError: ({ fileIndex, error }) => {
            console.error(`[compress] file ${fileIndex} failed:`, error);
            report.flush();
            startTransition(() => {
              setFileProgress((prev) => ({ ...prev, [fileIndex]: 0 }));
            });
          },
        });
        const audio = new Audio("/assets/notify.mp3");
        audio.play().catch((err) => console.log("Failed to play notify sound:", err));
      } finally {
        report.flush();
        startTransition(() => setBusy(false));
      }
    },
    [],
  );

  return (
    <>
      <ReadyLayout
        title="comprzr"
        description="compress your files to any extent locally in your device"
        bgColor="bg-orange"
        backTo="/compress"
        backLabel={backLabel}
        backButtonVariant={backButtonVariant}
        results={compressDone}
        onDownloadItem={handleDownloadItem}
        onDownloadAll={handleDownloadAll}
        actionLabel={busy ? "" : "Compress"}
        actionDisabled={busy}
        processing={busy}
        fileProgress={fileProgress}
        onAction={handleCompress}
        onImageCompare={handleImageCompare}
        resultMode="compress"
        renderItemDropdown={({ value, onChange }) => (
          <CompressDropdown value={value} onChange={onChange} />
        )}
        renderGlobalDropdown={({ value, onChange }) => (
          <CompressDropdown value={value} onChange={onChange} label="Compress All To" size="lg" />
        )}
      />
      {compareIndex !== null &&
        compressedPreviewUrl &&
        previews[compareIndex] &&
        compressDone[compareIndex] && (
          <ImageCompareModal
            open
            onClose={() => setCompareIndex(null)}
            title={files[compareIndex]?.name ?? "Compare"}
            originalUrl={previews[compareIndex].url}
            compressedUrl={compressedPreviewUrl}
            originalSize={compressDone[compareIndex].originalSize}
            outputSize={compressDone[compareIndex].outputSize}
          />
        )}
      <style>
        {`body {
        background-color: var(--theme-orange);
        }`}
      </style>
    </>
  );
}
