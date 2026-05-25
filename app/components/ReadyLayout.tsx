import { useState, useEffect, useRef, type ReactNode } from "react";
import { ViewTransitions, navigate } from "manicjs";
import { Link } from "manicjs";
import { useFiles } from "@/FileContext";
import {
  IoTrash,
  IoMusicalNotes,
  IoDocument,
  IoDocumentOutline,
  IoDocumentText,
} from "react-icons/io5";
import VideoThumbnail from "@/components/VideoThumbnail";
import { getFileKind } from "@/utils/fileKind";
import { getFileKindColor } from "@/utils/fileKindColor";
import { DEFAULT_COMPRESSION_LEVEL } from "@/components/CompressDropdown";
import type { CompressResultItem } from "@/lib/compress/runCompress";
import type { ConvertResultItem } from "@/lib/convert/runConvertBatch";

type ReadyResultItem = CompressResultItem | ConvertResultItem;

function isConvertResult(item: ReadyResultItem): item is ConvertResultItem {
  return "targetFormat" in item;
}

function extLabel(name: string): string {
  const ext = name.split(".").pop();
  return ext ? ext.toUpperCase() : "FILE";
}

function formatBytes(n: number): string {
  if (n < 1000) return `${n} B`;
  if (n < 1000 * 1000) return `${(n / 1000).toFixed(1)} KB`;
  if (n < 1000 * 1000 * 1000)
    return `${(n / (1000 * 1000)).toFixed(1)} MB`;
  return `${(n / (1000 * 1000 * 1000)).toFixed(1)} GB`;
}

interface ReadyLayoutProps {
  title: string;
  description: string;
  bgColor: string;
  backTo: string;
  backLabel?: string;
  backButtonVariant?: "outline" | "primary";
  compressDone?: Record<number, ReadyResultItem>;
  onCompressDownloadItem?: (index: number) => void;
  onCompressDownloadAll?: () => void;
  actionLabel: string;
  onAction: (
    files: File[],
    formats: Record<number, string>,
  ) => void | Promise<void>;
  actionDisabled?: boolean;
  processing?: boolean;
  fileProgress?: Record<number, number>;
  renderItemDropdown: (props: {
    value: string;
    onChange: (v: string) => void;
  }) => ReactNode;
  renderGlobalDropdown: (props: {
    value: string;
    onChange: (v: string) => void;
  }) => ReactNode;
  defaultSelection?: string;
  /** Compress shows size delta; convert shows format badges (PNG → JPEG). */
  resultMode?: "compress" | "convert";
  /** Skip dropzone scale animation during processing (less layout thrash). */
  minimalProcessingChrome?: boolean;
}

const THUMB_BLUR_PHASE = 0.22;

function ThumbnailShell({
  processing,
  progress,
  children,
}: {
  processing: boolean;
  progress: number;
  children: ReactNode;
}) {
  const p = Math.min(1, Math.max(0, progress));
  const revealT =
    p < THUMB_BLUR_PHASE
      ? 0
      : (p - THUMB_BLUR_PHASE) / (1 - THUMB_BLUR_PHASE);
  const clipLeftPct = revealT * 100;

  return (
    <div className="relative h-14 w-24 shrink-0 overflow-hidden rounded-full border border-black">
      {children}
      {processing && (
        <div
          className="pointer-events-none absolute inset-0 bg-black/40 transition-[clip-path] duration-300 ease-out"
          style={{
            clipPath: `inset(0 0 0 ${clipLeftPct}%)`,
          }}
        />
      )}
    </div>
  );
}

export default function ReadyLayout({
  title,
  description,
  bgColor,
  backTo,
  backLabel = "Back",
  backButtonVariant = "outline",
  compressDone,
  onCompressDownloadItem,
  onCompressDownloadAll,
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
}: ReadyLayoutProps) {
  const { files, previews, removeFile } = useFiles();
  const hasAnyCompressDone =
    compressDone !== undefined && Object.keys(compressDone).length > 0;
  const allCompressDone =
    compressDone !== undefined &&
    files.length > 0 &&
    files.every((_, i) => compressDone[i] !== undefined);

  const mainProgressPercent = (() => {
    if (!fileProgress || files.length === 0) return 0;
    const total = files.reduce((sum, _, i) => {
      const done = compressDone?.[i];
      const p = done ? 1 : (fileProgress[i] ?? 0);
      return sum + p;
    }, 0);
    return Math.round((total / files.length) * 100);
  })();

  const [formats, setFormats] = useState<Record<number, string>>({});
  const [globalValue, setGlobalValue] = useState(defaultSelection);
  const globalValueRef = useRef(globalValue);
  globalValueRef.current = globalValue;

  const [downloadBtnState, setDownloadBtnState] = useState<
    Record<number, "cooldown" | "again">
  >({});
  const downloadCooldownTimers = useRef<
    Record<number, ReturnType<typeof setTimeout>>
  >({});

  useEffect(() => {
    if (files.length === 0) navigate(backTo);
  }, [files.length]);

  useEffect(() => {
    if (!compressDone || Object.keys(compressDone).length === 0) {
      Object.values(downloadCooldownTimers.current).forEach(clearTimeout);
      downloadCooldownTimers.current = {};
      setDownloadBtnState({});
    }
  }, [compressDone]);

  useEffect(() => {
    return () => {
      Object.values(downloadCooldownTimers.current).forEach(clearTimeout);
    };
  }, []);

  const handleCompressDownloadClick = (index: number) => {
    onCompressDownloadItem?.(index);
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
  }, [files.length]);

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
      className={`md:py-14 relative md:px-24 py-6 px-12 max-h-screen ${bgColor} min-h-screen flex flex-col text-foreground`}
    >
      <div className="flex flex-col gap-0 mb-8">
        <ViewTransitions.h1 name="logo" className="headfont text-7xl">
          {title}
        </ViewTransitions.h1>
        <ViewTransitions.p name="description" className="text-xl max-w-130">
          {description}
        </ViewTransitions.p>
      </div>

      <ViewTransitions.div
        name="dropzone"
        className={`flex-1 bg-offwhite border-8 border-black border-dashed rounded-[64px] p-6 flex flex-col min-h-0 ${
          minimalProcessingChrome
            ? ""
            : "transition-[transform,box-shadow] duration-500 ease-out"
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
              const rowDone = compressDone?.[i];
              const rowProgress = fileProgress?.[i] ?? 0;
              const thumbProcessing =
                processing && !rowDone && rowProgress < 1;
              const prog = thumbProcessing ? rowProgress : 0;
              return (
              <div
                key={i}
                className={`flex items-center gap-6 p-3 pr-5 rounded-full border-3 border-transparent transition-all duration-150 group ${allCompressDone ? "" : "hover:border-black"}`}
              >
                {(() => {
                  const kind = getFileKind(file);
                  if (kind === "image") {
                    return (
                      <ThumbnailShell processing={thumbProcessing} progress={prog}>
                        <img
                          src={previews[i]?.url}
                          alt={file.name}
                          className="h-full w-full object-cover"
                        />
                      </ThumbnailShell>
                    );
                  }
                  if (kind === "video") {
                    return (
                      <ThumbnailShell processing={thumbProcessing} progress={prog}>
                        <VideoThumbnail
                          src={previews[i]?.url}
                          alt={file.name}
                          className="h-full w-full overflow-hidden"
                          iconSize={16}
                        />
                      </ThumbnailShell>
                    );
                  }
                  const icon =
                    kind === "audio" ? (
                      <IoMusicalNotes
                        size={20}
                        className="text-foreground/60"
                      />
                    ) : kind === "pdf" ? (
                      <IoDocument size={20} className="text-foreground/60" />
                    ) : kind === "text" ? (
                      <IoDocumentText
                        size={20}
                        className="text-foreground/60"
                      />
                    ) : kind === "csv" ? (
                      <IoDocumentOutline
                        size={20}
                        className="text-foreground/60"
                      />
                    ) : (
                      <IoDocumentOutline
                        size={20}
                        className="text-foreground/60"
                      />
                    );
                  return (
                    <ThumbnailShell processing={thumbProcessing} progress={prog}>
                      <div
                        className={`flex h-full w-full items-center justify-center ${getFileKindColor(kind, file.name)}`}
                      >
                        {icon}
                      </div>
                    </ThumbnailShell>
                  );
                })()}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <p className="font-bold text-base truncate max-w-80">
                      {file.name.split(".").slice(0, -1).join(".")}
                    </p>
                    {rowDone &&
                    resultMode === "convert" &&
                    isConvertResult(rowDone) ? (
                      <span className="flex items-center gap-1.5 shrink-0">
                        <span className="px-2 py-1 bg-foreground/10 text-foreground text-xs font-semibold rounded-lg whitespace-nowrap">
                          {rowDone.sourceFormat}
                        </span>
                        <span className="text-xs text-foreground/40">→</span>
                        <span className="px-2 py-1 bg-pink text-foreground text-xs font-semibold rounded-lg whitespace-nowrap">
                          {rowDone.targetFormat}
                        </span>
                      </span>
                    ) : (
                      <span className="px-2 py-1 bg-pink text-foreground text-xs font-semibold rounded-lg whitespace-nowrap">
                        {extLabel(file.name)}
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-foreground/50">
                    {rowDone
                      ? resultMode === "convert"
                        ? formatBytes(rowDone.outputSize)
                        : `${formatBytes(rowDone.originalSize)} → ${formatBytes(rowDone.outputSize)}`
                      : formatBytes(file.size)}
                  </p>
                </div>
                {rowDone ? (
                  <button
                    type="button"
                    disabled={downloadBtnState[i] === "cooldown"}
                    onClick={() => handleCompressDownloadClick(i)}
                    className="shrink-0 rounded-full border-4 border-black bg-offwhite px-6 py-2 text-sm font-bold text-black transition-all duration-150 ease-out enabled:cursor-pointer enabled:hover:scale-[1.02] enabled:active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {downloadBtnState[i] === "again"
                      ? "Download Again"
                      : "Download"}
                  </button>
                ) : (
                  !processing && (
                    <>
                      <button
                        type="button"
                        onClick={() => removeFile(i)}
                        className="p-2 rounded-full opacity-0 group-hover:opacity-100 hover:bg-red cursor-pointer transition-all duration-150"
                        title="Remove"
                      >
                        <IoTrash size={20} />
                      </button>
                      {renderItemDropdown({
                        value: formats[i] || defaultSelection,
                        onChange: (fmt) => setFormat(i, fmt),
                      })}
                    </>
                  )
                )}
              </div>
            );
            })}
          </div>
        </div>
      </ViewTransitions.div>

      <div className="mt-6 flex min-h-[48px] items-center justify-center">
        <div
          className={`transition-all duration-500 ease-out ${processing || hasAnyCompressDone ? "hidden opacity-0 scale-95 pointer-events-none" : "opacity-100 scale-100"}`}
        >
          {renderGlobalDropdown({
            value: globalValue,
            onChange: handleApplyAll,
          })}
        </div>

        {allCompressDone && (
          <div className="transition-all duration-500 ease-out opacity-100 scale-100">
            <button
              type="button"
              onClick={() => onCompressDownloadAll?.()}
              className="cursor-pointer rounded-full border-4 border-black bg-offwhite px-10 py-4 text-lg font-bold text-black transition-all duration-150 ease-out hover:scale-[1.02] active:scale-[0.97]"
            >
              Download All
            </button>
          </div>
        )}

        <div className="flex-1" />

        <div
          className={`transition-all duration-500 ease-out ${processing ? "hidden opacity-0 scale-95 pointer-events-none" : "opacity-100 scale-100"}`}
        >
          <Link
            to={backTo}
            className={
              backButtonVariant === "primary"
                ? "cursor-pointer rounded-full border-4 border-black bg-foreground px-10 py-4 text-lg font-bold text-offwhite transition-all duration-150 ease-out hover:scale-[1.02] active:scale-[0.97]"
                : "cursor-pointer rounded-full border-4 border-black bg-offwhite px-10 py-4 text-lg font-bold text-black transition-all duration-150 ease-out hover:scale-[1.02] active:scale-[0.97]"
            }
          >
            {backLabel}
          </Link>
        </div>

        {!allCompressDone && (
          <div
            className={`ml-3 min-w-0 ${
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
                  : "bg-foreground px-10 py-4 text-lg text-offwhite cursor-pointer hover:scale-[1.02] active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50"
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
    </main>
  );
}
