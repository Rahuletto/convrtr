import { useCallback, useState } from "react";
import { useFiles } from "@/FileContext";
import ReadyLayout from "@/components/ReadyLayout";
import CompressDropdown from "@/components/CompressDropdown";
import { runCompress, type CompressResultItem } from "@/lib/compress";
import { downloadBlob } from "@/lib/compress/download";

export default function CompressReady() {
  const { files } = useFiles();
  const [busy, setBusy] = useState(false);
  const [fileProgress, setFileProgress] = useState<Record<number, number>>({});
  const [compressDone, setCompressDone] = useState<
    Record<number, CompressResultItem>
  >({});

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
        onAction={async (files, formats) => {
          setBusy(true);
          setCompressDone({});
          setFileProgress(Object.fromEntries(files.map((_, i) => [i, 0])));
          try {
            await Promise.all(
              files.map(async (_, i) => {
                for (let p = 0; p <= 100; p += 5) {
                  setFileProgress((prev) => ({ ...prev, [i]: p / 100 }));
                  await new Promise((r) => setTimeout(r, 10));
                }
              }),
            );
            setFileProgress(Object.fromEntries(files.map((_, i) => [i, 0])));
            await runCompress(files, formats, {
              onFileProgress: ({ fileIndex, fileProgress: fp }) => {
                setFileProgress((prev) => ({ ...prev, [fileIndex]: fp }));
              },
              onFileComplete: ({ fileIndex, result }) => {
                setCompressDone((prev) => ({ ...prev, [fileIndex]: result }));
              },
            });
          } finally {
            setBusy(false);
            setFileProgress({});
          }
        }}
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
