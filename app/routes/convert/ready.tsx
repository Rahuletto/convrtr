import { useCallback, useEffect, useMemo, useRef, useState, startTransition } from "react";
import { useFiles } from "@/FileContext";
import ReadyLayout from "@/components/ReadyLayout";
import FormatDropdown, { getFileCategory } from "@/components/FormatDropdown";
import { ConvertBodyTheme } from "@/components/ConvertBodyTheme";
import {
  runConvertFiles,
  type ConvertResultItem,
} from "@/lib/convert/runConvertBatch";
import { downloadBlob } from "@/lib/compress/download";
import {
  createBatchedProgressReporter,
  deferToUiPaint,
} from "@/lib/compress/deferUi";
import { warmupConvertPipeline } from "@/lib/convert/warmup";

const DEFAULT_TARGET = "PNG";

export default function ConvertReady() {
  const { files } = useFiles();
  const [busy, setBusy] = useState(false);
  const [fileProgress, setFileProgress] = useState<Record<number, number>>({});
  const [convertDone, setConvertDone] = useState<
    Record<number, ConvertResultItem>
  >({});

  useEffect(() => {
    warmupConvertPipeline();
  }, []);

  const availableCategories = useMemo(() => {
    const cats = new Set<string>();
    files.forEach((f) => {
      const cat = getFileCategory(f);
      if (cat) cats.add(cat);
    });
    return Array.from(cats) as ("image" | "video" | "audio" | "document")[];
  }, [files]);

  const handleDownloadItem = useCallback(
    (index: number) => {
      const item = convertDone[index];
      if (!item) return;
      downloadBlob(item.blob, item.filename);
    },
    [convertDone],
  );

  const handleDownloadAll = useCallback(() => {
    const entries = Object.entries(convertDone).sort(
      (a, b) => Number(a[0]) - Number(b[0]),
    );
    for (const [, item] of entries) {
      downloadBlob(item.blob, item.filename);
    }
  }, [convertDone]);

  const conversionFinished =
    files.length > 0 &&
    files.every((_, i) => convertDone[i] !== undefined);

  const backLabel = conversionFinished ? "Exit" : "Cancel";
  const backButtonVariant = conversionFinished ? "primary" : "outline";

  const progressReporterRef = useRef(
    createBatchedProgressReporter((batch) => {
      startTransition(() => {
        setFileProgress((prev) => ({ ...prev, ...batch }));
      });
    }),
  );

  const handleConvert = useCallback(
    async (
      actionFiles: File[],
      formats: Record<number, string>,
    ) => {
      startTransition(() => {
        setBusy(true);
        setConvertDone({});
        setFileProgress(
          Object.fromEntries(actionFiles.map((_, i) => [i, 0])),
        );
      });

      await deferToUiPaint();

      const report = progressReporterRef.current;
      try {
        await runConvertFiles(
          actionFiles,
          formats,
          DEFAULT_TARGET,
          {
            onFileProgress: ({ fileIndex, fileProgress: fp }) => {
              report(fileIndex, fp);
            },
            onFileComplete: ({ fileIndex, result }) => {
              report.flush();
              startTransition(() => {
                setConvertDone((prev) => ({ ...prev, [fileIndex]: result }));
                setFileProgress((prev) => ({ ...prev, [fileIndex]: 1 }));
              });
            },
          },
        );
      } finally {
        report.flush();
        setBusy(false);
      }
    },
    [],
  );

  return (
    <>
      <ConvertBodyTheme />
      <ReadyLayout
        title="convrtr"
        description="convert your files to any format locally in your device"
        bgColor="bg-green"
        backTo="/convert"
        backLabel={backLabel}
        backButtonVariant={backButtonVariant}
        defaultSelection={DEFAULT_TARGET}
        resultMode="convert"
        compressDone={convertDone}
        onCompressDownloadItem={handleDownloadItem}
        onCompressDownloadAll={handleDownloadAll}
        actionLabel={busy ? "" : "Convert"}
        actionDisabled={busy}
        processing={busy}
        fileProgress={fileProgress}
        minimalProcessingChrome
        onAction={handleConvert}
        renderItemDropdown={({ value, onChange }) => (
          <FormatDropdown
            value={value}
            onChange={onChange}
            categories={availableCategories}
          />
        )}
        renderGlobalDropdown={({ value, onChange }) => (
          <FormatDropdown
            value={value}
            onChange={onChange}
            categories={availableCategories}
            label="Convert All To"
            size="lg"
          />
        )}
      />
    </>
  );
}
