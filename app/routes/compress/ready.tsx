import { useCallback, useEffect, useRef, useState, startTransition } from "react";
import { useFiles } from "@/FileContext";
import ReadyLayout from "@/components/ReadyLayout";
import CompressDropdown from "@/components/CompressDropdown";
import { runCompress, type CompressResultItem } from "@/lib/compress";
import {
  createBatchedProgressReporter,
  deferToUiPaint,
} from "@/lib/compress/deferUi";
import { warmupCompressPipeline } from "@/lib/compress/warmup";
import { downloadBlob } from "@/lib/compress/download";

export default function CompressReady() {
  const { files } = useFiles();
  const [busy, setBusy] = useState(false);
  const [fileProgress, setFileProgress] = useState<Record<number, number>>({});
  const [compressDone, setCompressDone] = useState<
    Record<number, CompressResultItem>
  >({});

  useEffect(() => {
    warmupCompressPipeline();
  }, []);

  const handleDownloadItem = useCallback(
    (index: number) => {
      const item = compressDone[index];
      if (!item) return;
      downloadBlob(item.blob, item.filename);
    },
    [compressDone],
  );

  const handleDownloadAll = useCallback(() => {
    const entries = Object.entries(compressDone).sort(
      (a, b) => Number(a[0]) - Number(b[0]),
    );
    for (const [, item] of entries) {
      downloadBlob(item.blob, item.filename);
    }
  }, [compressDone]);

  const compressionFinished =
    files.length > 0 &&
    files.every((_, i) => compressDone[i] !== undefined);

  const backLabel = compressionFinished ? "Exit" : "Cancel";
  const backButtonVariant = compressionFinished ? "primary" : "outline";

  const progressReporterRef = useRef(
    createBatchedProgressReporter((batch) => {
      startTransition(() => {
        setFileProgress((prev) => ({ ...prev, ...batch }));
      });
    }),
  );

  const handleCompress = useCallback(
    async (
      actionFiles: File[],
      formats: Record<number, string>,
    ) => {
      setBusy(true);
      setCompressDone({});
      setFileProgress(
        Object.fromEntries(actionFiles.map((_, i) => [i, 0])),
      );

      await deferToUiPaint();

      const report = progressReporterRef.current;
      try {
        await runCompress(actionFiles, formats, {
          onFileProgress: ({ fileIndex, fileProgress: fp }) => {
            report(fileIndex, fp);
          },
          onFileComplete: ({ fileIndex, result }) => {
            report.flush();
            startTransition(() => {
              setCompressDone((prev) => ({ ...prev, [fileIndex]: result }));
              setFileProgress((prev) => ({ ...prev, [fileIndex]: 1 }));
            });
          },
        });
      } finally {
        report.flush();
        setBusy(false);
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
        compressDone={compressDone}
        onCompressDownloadItem={handleDownloadItem}
        onCompressDownloadAll={handleDownloadAll}
        actionLabel={busy ? "" : "Compress"}
        actionDisabled={busy}
        processing={busy}
        fileProgress={fileProgress}
        onAction={handleCompress}
        renderItemDropdown={({ value, onChange }) => (
          <CompressDropdown value={value} onChange={onChange} />
        )}
        renderGlobalDropdown={({ value, onChange }) => (
          <CompressDropdown
            value={value}
            onChange={onChange}
            label="Compress All To"
            size="lg"
          />
        )}
      />
      <style>
        {`body {
        background-color: var(--theme-orange);
        }`}
      </style>
    </>
  );
}
