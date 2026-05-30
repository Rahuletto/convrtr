import { useState, useEffect, useRef, type ReactNode } from "react";
import { ViewTransitions, navigate } from "manicjs";
import { Link } from "manicjs";
import { useFiles } from "@/FileContext";
import FileRow from "@/components/FileRow";
import { DEFAULT_COMPRESSION_LEVEL } from "@/components/CompressDropdown";
import type { CompressResultItem } from "@/lib/compress/runCompress";
import type { ConvertResultItem } from "@/lib/convert/runConvertBatch";

type ReadyResultItem = CompressResultItem | ConvertResultItem;

function isConvertResult(item: ReadyResultItem): item is ConvertResultItem {
  return "targetFormat" in item;
}

interface ReadyLayoutProps {
  title: string;
  description: string;
  bgColor: string;
  backTo: string;
  backLabel?: string;
  backButtonVariant?: "outline" | "primary";
  results?: Record<number, ReadyResultItem>;
  onDownloadItem?: (index: number) => void;
  onDownloadAll?: () => void;
  actionLabel: string;
  onAction: (files: File[], formats: Record<number, string>) => void | Promise<void>;
  actionDisabled?: boolean;
  processing?: boolean;
  fileProgress?: Record<number, number>;
  renderItemDropdown: (props: { value: string; onChange: (v: string) => void; index: number; file: File }) => ReactNode;
  renderGlobalDropdown: (props: { value: string; onChange: (v: string) => void }) => ReactNode;
  defaultSelection?: string;
  resultMode?: "compress" | "convert";
  minimalProcessingChrome?: boolean;
  showGlobalDropdown?: boolean;
  /** Compress-only: thumbnail click opens before/after compare (images) */
  onImageCompare?: (index: number) => void;
}

export default function ReadyLayout({
  title,
  description,
  bgColor,
  backTo,
  backLabel = "Back",
  backButtonVariant = "outline",
  results,
  onDownloadItem,
  onDownloadAll,
  actionLabel,
  onAction,
  actionDisabled = false,
  processing = false,
  fileProgress,
  renderItemDropdown,
  renderGlobalDropdown,
  defaultSelection = DEFAULT_COMPRESSION_LEVEL,
  resultMode = "compress",
  minimalProcessingChrome = false,
  showGlobalDropdown = true,
  onImageCompare,
}: ReadyLayoutProps) {
  const { files, previews, removeFile } = useFiles();
  const hasAnyDone = results !== undefined && Object.keys(results).length > 0;
  const allDone =
    results !== undefined &&
    files.length > 0 &&
    files.every((_, i) => results[i] !== undefined);

  const mainProgressPercent = (() => {
    if (!fileProgress || files.length === 0) return 0;
    const total = files.reduce((sum, _, i) => {
      const done = results?.[i];
      const p = done ? 1 : (fileProgress[i] ?? 0);
      return sum + p;
    }, 0);
    return Math.round((total / files.length) * 100);
  })();

  const [formats, setFormats] = useState<Record<number, string>>({});
  const [globalValue, setGlobalValue] = useState(defaultSelection);
  const globalValueRef = useRef(globalValue);
  globalValueRef.current = globalValue;

  const [downloadBtnState, setDownloadBtnState] = useState<Record<number, "cooldown" | "again">>(
    {},
  );
  const downloadCooldownTimers = useRef<Record<number, ReturnType<typeof setTimeout>>>({});

  useEffect(() => {
    if (files.length === 0) navigate(backTo);
  }, [files.length, backTo]);

  useEffect(() => {
    if (!results || Object.keys(results).length === 0) {
      Object.values(downloadCooldownTimers.current).forEach(clearTimeout);
      downloadCooldownTimers.current = {};
      setDownloadBtnState({});
    }
  }, [results]);

  useEffect(() => {
    return () => {
      Object.values(downloadCooldownTimers.current).forEach(clearTimeout);
    };
  }, []);

  const handleDownloadClick = (index: number) => {
    onDownloadItem?.(index);
    setDownloadBtnState((prev) => ({ ...prev, [index]: "cooldown" }));
    const prevTimer = downloadCooldownTimers.current[index];
    if (prevTimer) clearTimeout(prevTimer);
    downloadCooldownTimers.current[index] = setTimeout(() => {
      setDownloadBtnState((prev) => ({ ...prev, [index]: "again" }));
      delete downloadCooldownTimers.current[index];
    }, 2000);
  };

  useEffect(() => {
    setFormats((prev) => {
      const next: Record<number, string> = {};
      const fallback = globalValueRef.current || defaultSelection;
      for (let i = 0; i < files.length; i++) {
        next[i] = prev[i] ?? fallback;
      }
      return next;
    });
  }, [files.length, defaultSelection]);

  const setFormat = (index: number, fmt: string) => {
    setFormats((prev) => ({ ...prev, [index]: fmt }));
  };

  const handleApplyAll = (fmt: string) => {
    setGlobalValue(fmt);
    const updated: Record<number, string> = {};
    files.forEach((_, i) => {
      updated[i] = fmt;
    });
    setFormats(updated);
  };

  return (
    <main
      className={`relative pt-6 pb-10 px-4 md:px-12 lg:py-14 lg:px-24 h-screen max-h-screen ${bgColor} flex flex-col text-foreground overflow-hidden`}
    >
      <div className="flex flex-col gap-1 mb-6 text-center lg:text-left">
        <ViewTransitions.h1 name="logo" className="headfont text-5xl md:text-7xl leading-none">
          {title}
        </ViewTransitions.h1>
        <ViewTransitions.p name="description" className="text-lg md:text-xl max-w-xl mx-auto lg:mx-0">
          {description}
        </ViewTransitions.p>
      </div>

      <ViewTransitions.div
        name="dropzone"
        className={`flex-1 bg-offwhite border-4 md:border-8 border-black border-dashed rounded-[32px] md:rounded-[64px] p-4 md:p-6 flex flex-col min-h-0 ${
          minimalProcessingChrome ? "" : "transition-[transform,box-shadow] duration-500 ease-out"
        }`}
        style={
          processing && !minimalProcessingChrome
            ? {
                transform: "scale(0.98)",
                boxShadow: "0 8px 24px rgba(0, 0, 0, 0.12)",
              }
            : undefined
        }
      >
        <div className="flex-1 overflow-y-auto overflow-x-visible min-h-0">
          <div className="flex flex-col gap-3">
            {files.map((file, i) => {
              const rowDone = results?.[i];
              return (
                <FileRow
                  key={i}
                  item={{ file, previewUrl: previews[i]?.url }}
                  index={i}
                  preview={previews[i]}
                  result={
                    rowDone
                      ? {
                          outputSize: rowDone.outputSize,
                          sourceFormat: isConvertResult(rowDone) ? rowDone.sourceFormat : undefined,
                          targetFormat: isConvertResult(rowDone) ? rowDone.targetFormat : undefined,
                          originalSize:
                            "originalSize" in rowDone ? rowDone.originalSize : undefined,
                        }
                      : undefined
                  }
                  processing={processing}
                  resultMode={resultMode}
                  thumbnailProgress={fileProgress?.[i] ?? 0}
                  onRemove={removeFile}
                  onCompareClick={
                    onImageCompare && rowDone && resultMode === "compress"
                      ? () => onImageCompare(i)
                      : undefined
                  }
                  dropdownSlot={
                    !rowDone ? (
                      renderItemDropdown({
                        value: formats[i] || defaultSelection,
                        onChange: (fmt) => setFormat(i, fmt),
                        index: i,
                        file: file,
                      })
                    ) : (
                      <button
                        type="button"
                        disabled={downloadBtnState[i] === "cooldown"}
                        onClick={() => handleDownloadClick(i)}
                        className="shrink-0 rounded-full border-4 border-black bg-offwhite px-6 py-2 text-sm font-bold text-black transition-all duration-150 ease-out enabled:cursor-pointer enabled:hover:scale-[1.02] enabled:active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {downloadBtnState[i] === "again" ? "Download Again" : "Download"}
                      </button>
                    )
                  }
                />
              );
            })}
          </div>
        </div>
      </ViewTransitions.div>

      <div className="mt-6 flex flex-col md:flex-row gap-4 md:gap-0 min-h-[48px] items-center justify-between w-full">
        {showGlobalDropdown && files.length > 1 && (
          <div
            className={`w-full md:w-auto flex justify-center transition-all duration-500 ease-out ${processing || hasAnyDone ? "hidden opacity-0 scale-95 pointer-events-none" : "opacity-100 scale-100"}`}
          >
            {renderGlobalDropdown({
              value: globalValue,
              onChange: handleApplyAll,
            })}
          </div>
        )}

        <div className="hidden md:block md:flex-1" />

        <div className="flex gap-3 items-center justify-center w-full md:w-auto mt-2 md:mt-0">
          {allDone && (
            <div className="flex-none">
              <button
                type="button"
                onClick={() => onDownloadAll?.()}
                className="w-full flex items-center justify-center cursor-pointer rounded-full border-4 border-black bg-offwhite px-6 py-3 md:px-10 md:py-4 text-base md:text-lg font-bold text-black transition-all duration-150 ease-out hover:scale-[1.02] active:scale-[0.97]"
              >
                Download All
              </button>
            </div>
          )}

          <div
            className={`transition-all duration-500 ease-out ${processing ? "hidden opacity-0 scale-95 pointer-events-none" : "opacity-100 scale-100"} flex-none`}
          >
            <Link
              to={backTo}
              className={
                backButtonVariant === "primary"
                  ? "flex items-center justify-center cursor-pointer rounded-full border-4 border-black bg-foreground px-6 py-3 md:px-10 md:py-4 text-base md:text-lg font-bold text-offwhite transition-all duration-150 ease-out hover:scale-[1.02] active:scale-[0.97]"
                  : "flex items-center justify-center cursor-pointer rounded-full border-4 border-black bg-offwhite px-6 py-3 md:px-10 md:py-4 text-base md:text-lg font-bold text-black transition-all duration-150 ease-out hover:scale-[1.02] active:scale-[0.97]"
              }
            >
              {backLabel}
            </Link>
          </div>

          {!allDone && (
            <div
              className={`min-w-0 flex-none ${
                minimalProcessingChrome
                  ? processing
                    ? "flex-1"
                    : "flex-none"
                  : `transition-[flex] duration-300 ease-out ${processing ? "flex-1" : "flex-none"}`
              }`}
            >
              <button
                type="button"
                disabled={actionDisabled}
                onClick={() => {
                  if (processing) return;
                  void onAction(files, formats);
                }}
                className={`w-full rounded-full border-4 border-black font-bold overflow-hidden relative ${
                  minimalProcessingChrome
                    ? ""
                    : "transition-[height,background-color] duration-300 ease-out"
                } ${
                  processing
                    ? "h-8 border-3 bg-offwhite cursor-default"
                    : "bg-foreground px-6 py-3 md:px-10 md:py-4 text-base md:text-lg text-offwhite cursor-pointer hover:scale-[1.02] active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50"
                }`}
              >
                <span
                  className={`transition-opacity duration-300 ${processing ? "opacity-0" : "opacity-100"}`}
                >
                  {actionLabel}
                </span>
                {processing && (
                  <>
                    <div
                      className="absolute inset-0 bg-foreground transition-[width] duration-300 ease-out"
                      style={{
                        width: `${mainProgressPercent}%`,
                      }}
                    />
                    <span className="absolute inset-0 flex items-center justify-center text-xs font-bold text-foreground mix-blend-difference">
                      {mainProgressPercent}%
                    </span>
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
