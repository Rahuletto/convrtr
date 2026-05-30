import { useCallback, useEffect, useMemo, useRef, useState, startTransition } from "react";
import { useFiles } from "@/FileContext";
import ReadyLayout from "@/components/ReadyLayout";
import FormatDropdown from "@/components/FormatDropdown";
import { ConvertBodyTheme } from "@/components/ConvertBodyTheme";
import { runConvertFiles, type ConvertResultItem } from "@/lib/convert/runConvertBatch";
import { downloadBlob } from "@/lib/compress/download";
import { createBatchedProgressReporter, deferToUiPaint } from "@/lib/compress/deferUi";
import { warmupConvertPipeline } from "@/lib/convert/warmup";
import { targetsFor } from "@/lib/convert/capabilities";
import { formatFromFile, type FormatSpec } from "@/lib/convert/formats";

const DEFAULT_TARGET = "";

export default function ConvertReady() {
  const { files } = useFiles();
  const [busy, setBusy] = useState(false);
  const [fileProgress, setFileProgress] = useState<Record<number, number>>({});
  const [convertDone, setConvertDone] = useState<Record<number, ConvertResultItem>>({});

  useEffect(() => {
    warmupConvertPipeline();
  }, []);

  const reachableTargets = useMemo(() => {
    if (files.length === 0) return [];

    const sources = files.map((f) => formatFromFile(f)).filter((s): s is FormatSpec => !!s);

    const seen = new Set<string>();
    const merged: FormatSpec[] = [];
    for (const source of sources) {
      const targets = targetsFor(source);
      for (const t of targets) {
        if (!seen.has(t.id)) {
          seen.add(t.id);
          merged.push(t);
        }
      }
    }

    return merged;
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
    const entries = Object.entries(convertDone).toSorted((a, b) => Number(a[0]) - Number(b[0]));
    for (const [, item] of entries) {
      downloadBlob(item.blob, item.filename);
    }
  }, [convertDone]);

  const conversionFinished =
    files.length > 0 && files.every((_, i) => convertDone[i] !== undefined);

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
    async (actionFiles: File[], formats: Record<number, string>) => {
      startTransition(() => {
        setBusy(true);
        setConvertDone({});
        setFileProgress(Object.fromEntries(actionFiles.map((_, i) => [i, 0])));
      });

      await deferToUiPaint();

      const report = progressReporterRef.current;
      try {
        await runConvertFiles(actionFiles, formats, DEFAULT_TARGET, {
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
          onFileError: ({ fileIndex, error }) => {
            console.error(`[convert] file ${fileIndex} failed:`, error);
          },
        });
        const audio = new Audio("/assets/notify.mp3");
        audio.play().catch((err) => console.log("Failed to play notify sound:", err));
      } catch (err) {
        console.error("[convert] batch conversion error:", err);
      } finally {
        report.flush();
        setBusy(false);
      }
    },
    [],
  );

  const firstFileSource = useMemo(() => {
    if (files.length !== 1) return null;
    return formatFromFile(files[0]) ?? null;
  }, [files]);

  const firstFileDefault = useMemo(() => {
    if (!firstFileSource) return DEFAULT_TARGET;
    const targets = targetsFor(firstFileSource);
    if (targets.length > 0) return targets[0].id;
    return DEFAULT_TARGET;
  }, [firstFileSource]);

  const allSameSourceFormat = useMemo(() => {
    if (files.length <= 1) return true;
    const firstSource = formatFromFile(files[0])?.id;
    if (!firstSource) return false;
    return files.every((f) => formatFromFile(f)?.id === firstSource);
  }, [files]);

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
        defaultSelection={files.length === 1 ? firstFileDefault : DEFAULT_TARGET}
        resultMode="convert"
        results={convertDone}
        onDownloadItem={handleDownloadItem}
        onDownloadAll={handleDownloadAll}
        actionLabel={busy ? "" : "Convert"}
        actionDisabled={busy}
        processing={busy}
        fileProgress={fileProgress}
        minimalProcessingChrome
        showGlobalDropdown={files.length > 1 && allSameSourceFormat}
        onAction={handleConvert}
        renderItemDropdown={({ value, onChange, file }) => {
          const source = formatFromFile(file);
          const targets = source ? targetsFor(source) : [];
          return (
            <FormatDropdown value={value} onChange={onChange} targets={targets} />
          );
        }}
        renderGlobalDropdown={({ value, onChange }) => (
          <FormatDropdown
            value={value}
            onChange={onChange}
            targets={reachableTargets}
            label="Convert All To"
            size="lg"
          />
        )}
      />
    </>
  );
}
