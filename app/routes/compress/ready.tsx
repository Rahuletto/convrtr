import { useState } from "react";
import ReadyLayout from "@/components/ReadyLayout";
import CompressDropdown from "@/components/CompressDropdown";
import { runCompress } from "@/lib/compress";

export default function CompressReady() {
  const [busy, setBusy] = useState(false);
  const [fileProgress, setFileProgress] = useState<Record<number, number>>({});

  return (
    <>
      <ReadyLayout
        title="comprzr"
        description="compress your files to any extent locally in your device"
        bgColor="bg-orange"
        backTo="/compress"
        actionLabel={busy ? "" : "Compress"}
        actionDisabled={busy}
        processing={busy}
        fileProgress={fileProgress}
        onAction={async (files, formats) => {
          setBusy(true);
          setFileProgress(Object.fromEntries(files.map((_, i) => [i, 0])));
          try {
            // TODO: remove fake delay — for testing animations
            for (let i = 0; i < files.length; i++) {
              for (let p = 0; p <= 100; p += 5) {
                setFileProgress((prev) => ({ ...prev, [i]: p / 100 }));
                await new Promise((r) => setTimeout(r, 800));
              }
            }
            await runCompress(files, formats, {
              onFileProgress: ({ fileIndex, fileProgress: fp }) => {
                setFileProgress((prev) => ({ ...prev, [fileIndex]: fp }));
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
