import { memo, type ReactNode } from "react";
import { IoTrash } from "react-icons/io5";
import VideoThumbnail from "@/components/VideoThumbnail";
import { FileKindIcon } from "@/components/FileKindIcon";
import { getFileKind } from "@/utils/fileKind";
import { getFileKindColor } from "@/utils/fileKindColor";

export interface FileRowItem {
  file: File;
  previewUrl?: string;
}

export interface FileRowResult {
  outputSize: number;
  sourceFormat?: string;
  targetFormat?: string;
  originalSize?: number;
}

interface FileRowProps {
  item: FileRowItem;
  index: number;
  preview?: { url: string };
  result?: FileRowResult;
  processing: boolean;
  resultMode: "compress" | "convert";
  thumbnailProgress: number;
  onRemove: (index: number) => void;
  dropdownSlot: ReactNode;
  /** Compress-only: open before/after quality compare for images */
  onCompareClick?: () => void;
}

function extLabel(name: string): string {
  const ext = name.split(".").pop();
  return ext ? ext.toUpperCase() : "FILE";
}

function formatBytes(n: number): string {
  if (n < 1000) return `${n} B`;
  if (n < 1000 * 1000) return `${(n / 1000).toFixed(1)} KB`;
  if (n < 1000 * 1000 * 1000) return `${(n / (1000 * 1000)).toFixed(1)} MB`;
  return `${(n / (1000 * 1000 * 1000)).toFixed(1)} GB`;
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
  const revealT = p < THUMB_BLUR_PHASE ? 0 : (p - THUMB_BLUR_PHASE) / (1 - THUMB_BLUR_PHASE);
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

function renderThumbnail(
  file: File,
  previewUrl: string | undefined,
  processing: boolean,
  progress: number,
  compareClickable: boolean,
  onCompareClick?: () => void,
) {
  const kind = getFileKind(file);

  const wrapCompare = (node: ReactNode) => {
    if (!compareClickable || !onCompareClick) return node;
    return (
      <button
        type="button"
        onClick={onCompareClick}
        className="shrink-0 cursor-pointer rounded-full border-0 bg-transparent p-0 ring-offset-2 hover:ring-2 hover:ring-black focus:outline-none focus-visible:ring-2 focus-visible:ring-black"
        title="Compare original vs compressed"
        aria-label={`Compare quality for ${file.name}`}
      >
        {node}
      </button>
    );
  };

  if (kind === "image" || kind === "heic") {
    return wrapCompare(
      <ThumbnailShell processing={processing} progress={progress}>
        <img src={previewUrl} alt={file.name} className="h-full w-full object-cover" />
      </ThumbnailShell>,
    );
  }

  if (kind === "video") {
    return (
      <ThumbnailShell processing={processing} progress={progress}>
        <VideoThumbnail
          src={previewUrl ?? ""}
          alt={file.name}
          className="h-full w-full overflow-hidden"
          iconSize={16}
        />
      </ThumbnailShell>
    );
  }

  return (
    <ThumbnailShell processing={processing} progress={progress}>
      <div
        className={`flex h-full w-full items-center justify-center ${getFileKindColor(kind, file.name)}`}
      >
        <FileKindIcon kind={kind} />
      </div>
    </ThumbnailShell>
  );
}

function FileRow({
  item,
  index,
  preview,
  result,
  processing,
  resultMode,
  thumbnailProgress,
  onRemove,
  dropdownSlot,
  onCompareClick,
}: FileRowProps) {
  const thumbProcessing = processing && !result && thumbnailProgress < 1;
  const prog = thumbProcessing ? thumbnailProgress : 0;
  const kind = getFileKind(item.file);
  const compareClickable =
    resultMode === "compress" &&
    !!result &&
    !!onCompareClick &&
    (kind === "image" || kind === "heic");

  const isConvert = resultMode === "convert" && result?.sourceFormat;

  return (
    <div
      className={`flex flex-col sm:flex-row sm:items-center gap-4 p-4 sm:p-3 sm:pr-5 rounded-3xl sm:rounded-full border-3 border-transparent transition-all duration-150 group border border-black/5 bg-black/[0.02] sm:border-transparent sm:bg-transparent ${!result ? "hover:border-black" : ""}`}
    >
      <div className="flex items-center gap-4 sm:gap-6 flex-1 min-w-0 w-full">
        {renderThumbnail(
          item.file,
          preview?.url,
          thumbProcessing,
          prog,
          compareClickable,
          onCompareClick,
        )}

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <p className="font-bold text-base truncate max-w-xs md:max-w-md">
              {item.file.name.split(".").slice(0, -1).join(".")}
            </p>
            {isConvert ? (
              <span className="flex items-center gap-1.5 shrink-0">
                <span className="px-2 py-1 bg-foreground/10 text-foreground text-xs font-semibold rounded-lg whitespace-nowrap">
                  {result!.sourceFormat}
                </span>
                <span className="text-xs text-foreground/40">→</span>
                <span className="px-2 py-1 bg-pink text-foreground text-xs font-semibold rounded-lg whitespace-nowrap">
                  {result!.targetFormat}
                </span>
              </span>
            ) : (
              <span className="px-2 py-1 bg-pink text-foreground text-xs font-semibold rounded-lg whitespace-nowrap">
                {extLabel(item.file.name)}
              </span>
            )}
          </div>
          <p className="text-sm text-foreground/50">
            {result
              ? resultMode === "convert"
                ? formatBytes(result.outputSize)
                : `${formatBytes(result.originalSize!)} → ${formatBytes(result.outputSize)}`
              : formatBytes(item.file.size)}
          </p>
        </div>
      </div>

      <div className="flex items-center justify-between sm:justify-end gap-3 w-full sm:w-auto shrink-0 border-t border-black/5 pt-3 sm:border-t-0 sm:pt-0">
        {!processing &&
          (result ? (
            dropdownSlot
          ) : (
            <>
              <button
                type="button"
                onClick={() => onRemove(index)}
                className="p-2 rounded-full opacity-100 sm:opacity-0 sm:group-hover:opacity-100 hover:bg-red cursor-pointer transition-all duration-150"
                title="Remove"
              >
                <IoTrash size={20} />
              </button>
              {dropdownSlot}
            </>
          ))}
      </div>
    </div>
  );
}

function dropdownVisible(processing: boolean, result: FileRowResult | undefined): boolean {
  return !processing || result !== undefined;
}

export default memo(FileRow, (prev, next) => {
  if (
    prev.index !== next.index ||
    prev.item.file !== next.item.file ||
    prev.preview?.url !== next.preview?.url ||
    prev.processing !== next.processing ||
    prev.resultMode !== next.resultMode ||
    prev.thumbnailProgress !== next.thumbnailProgress ||
    prev.result?.outputSize !== next.result?.outputSize ||
    prev.result?.originalSize !== next.result?.originalSize ||
    prev.result?.sourceFormat !== next.result?.sourceFormat ||
    prev.result?.targetFormat !== next.result?.targetFormat ||
    prev.onCompareClick !== next.onCompareClick
  ) {
    return false;
  }
  if (
    dropdownVisible(prev.processing, prev.result) ||
    dropdownVisible(next.processing, next.result)
  ) {
    return prev.dropdownSlot === next.dropdownSlot;
  }
  return true;
});

export { formatBytes };
