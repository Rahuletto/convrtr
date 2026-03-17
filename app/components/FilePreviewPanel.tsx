import { useCallback, useEffect, useState } from "react";
import {
  IoChevronBack,
  IoChevronForward,
  IoGrid,
  IoTrash,
  IoAdd,
  IoDocumentOutline,
  IoMusicalNotes,
  IoVideocam,
  IoDocument,
  IoDocumentText,
} from "react-icons/io5";
import AudioPlayer from "@/components/AudioPlayer";

interface FilePreview {
  file: File;
  url: string;
}

type PanelMode = "preview" | "catalog";

interface FilePreviewPanelProps {
  mode: PanelMode;
  previews: FilePreview[];
  activeIndex: number;
  onChangeIndex: (index: number) => void;
  onChangeMode: (mode: PanelMode) => void;
  onClose: () => void;
  onRemoveFile: (index: number) => void;
  onAddFiles?: () => void;
  overlayClassName?: string;
}

type FileKind = "image" | "video" | "audio" | "csv" | "pdf" | "text" | "unsupported";

function getFileKind(file: File): FileKind {
  const mime = file.type;
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";

  if (mime.startsWith("image/")) return "image";
  if (mime.startsWith("video/")) return "video";
  if (mime.startsWith("audio/")) return "audio";
  if (mime === "application/pdf" || ext === "pdf") return "pdf";
  if (mime === "text/csv" || ext === "csv") return "csv";

  const officeExts = [
    "doc", "docx", "xls", "xlsx", "ppt", "pptx",
    "odt", "ods", "odp", "rtf",
  ];
  if (officeExts.includes(ext)) return "unsupported";

  const textExts = [
    "txt", "md", "markdown", "log", "json", "xml", "yaml", "yml",
    "toml", "ini", "cfg", "conf", "sh", "bash", "zsh",
    "js", "ts", "jsx", "tsx", "css", "html", "htm", "svg",
    "py", "rb", "go", "rs", "java", "c", "cpp", "h", "hpp",
    "env", "gitignore", "editorconfig",
  ];
  if (mime.startsWith("text/") || textExts.includes(ext)) return "text";

  return "unsupported";
}

function getCatalogIcon(kind: FileKind) {
  switch (kind) {
    case "audio":
      return <IoMusicalNotes size={40} className="text-foreground/60" />;
    case "video":
      return <IoVideocam size={40} className="text-foreground/60" />;
    case "pdf":
      return <IoDocument size={40} className="text-foreground/60" />;
    case "csv":
      return <IoDocumentOutline size={40} className="text-foreground/60" />;
    case "text":
      return <IoDocumentText size={40} className="text-foreground/60" />;
    default:
      return <IoDocumentOutline size={40} className="text-foreground/60" />;
  }
}

function CsvPreview({ url }: { url: string }) {
  const [rows, setRows] = useState<string[][]>([]);

  useEffect(() => {
    fetch(url)
      .then((r) => r.text())
      .then((text) => {
        const parsed = text
          .trim()
          .split("\n")
          .map((line) => {
            const result: string[] = [];
            let current = "";
            let inQuotes = false;
            for (let i = 0; i < line.length; i++) {
              const ch = line[i];
              if (ch === '"') {
                if (inQuotes && line[i + 1] === '"') {
                  current += '"';
                  i++;
                } else {
                  inQuotes = !inQuotes;
                }
              } else if (ch === "," && !inQuotes) {
                result.push(current);
                current = "";
              } else {
                current += ch;
              }
            }
            result.push(current);
            return result;
          });
        setRows(parsed);
      });
  }, [url]);

  if (rows.length === 0) return <p className="text-lg">Loading…</p>;

  const header = rows[0];
  const body = rows.slice(1);

  return (
    <div className="overflow-auto max-h-[75vh] w-full rounded-lg border-2 border-foreground/20">
      <table className="w-full text-sm border-collapse">
        <thead>
          <tr>
            {header.map((h, i) => (
              <th
                key={i}
                className="sticky top-0 bg-foreground text-offwhite px-4 py-2 text-left font-bold whitespace-nowrap"
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {body.map((row, ri) => (
            <tr
              key={ri}
              className="border-b border-foreground/10 even:bg-foreground/5"
            >
              {row.map((cell, ci) => (
                <td key={ci} className="px-4 py-2 whitespace-nowrap">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TextPreview({ url }: { url: string }) {
  const [content, setContent] = useState<string | null>(null);

  useEffect(() => {
    fetch(url)
      .then((r) => r.text())
      .then(setContent);
  }, [url]);

  if (content === null) return <p className="text-lg">Loading…</p>;

  return (
    <div className="overflow-auto max-h-[75vh] w-full rounded-lg border-2 border-foreground/20 bg-foreground/5">
      <pre className="p-4 text-sm whitespace-pre-wrap break-words font-mono leading-relaxed">
        {content}
      </pre>
    </div>
  );
}

const btnClass =
  "w-10 h-10 rounded-full border-2 border-foreground flex items-center justify-center bg-transparent cursor-pointer transition-all duration-150 hover:bg-foreground hover:text-offwhite";

export default function FilePreviewPanel({
  mode,
  previews,
  activeIndex,
  onChangeIndex,
  onChangeMode,
  onClose,
  onRemoveFile,
  onAddFiles,
  overlayClassName,
}: FilePreviewPanelProps) {
  const goPrev = useCallback(() => {
    onChangeIndex(activeIndex > 0 ? activeIndex - 1 : previews.length - 1);
  }, [activeIndex, previews.length, onChangeIndex]);

  const goNext = useCallback(() => {
    onChangeIndex(activeIndex < previews.length - 1 ? activeIndex + 1 : 0);
  }, [activeIndex, previews.length, onChangeIndex]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (mode === "preview") {
        if (e.key === "ArrowLeft") goPrev();
        else if (e.key === "ArrowRight") goNext();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [mode, goPrev, goNext, onClose]);

  const activePreview = previews[activeIndex];
  const activeKind = activePreview ? getFileKind(activePreview.file) : "unsupported";

  function renderPreview() {
    if (!activePreview) return null;

    switch (activeKind) {
      case "image":
        return (
          <img
            src={activePreview.url}
            alt={activePreview.file.name}
            className="max-h-[75vh] max-w-full object-contain rounded-lg"
          />
        );

      case "video":
        return (
          <video
            key={activePreview.url}
            controls
            className="max-h-[75vh] max-w-full rounded-lg"
          >
            <source src={activePreview.url} type={activePreview.file.type} />
          </video>
        );

      case "audio":
        return (
          <AudioPlayer
            src={activePreview.url}
            name={activePreview.file.name}
          />
        );

      case "csv":
        return <CsvPreview url={activePreview.url} />;

      case "pdf":
        return (
          <iframe
            src={activePreview.url}
            title={activePreview.file.name}
            className="w-full h-[75vh] rounded-lg border-0"
          />
        );

      case "text":
        return <TextPreview url={activePreview.url} />;

      case "unsupported":
        return (
          <div className="flex flex-col items-center gap-4 py-16">
            <IoDocumentOutline size={64} className="text-foreground/40" />
            <p className="text-xl font-bold">Cannot preview this file</p>
            <p className="text-foreground/60">{activePreview.file.name}</p>
          </div>
        );
    }
  }

  function renderCatalogThumb(f: FilePreview) {
    const kind = getFileKind(f.file);
    if (kind === "image") {
      return (
        <img
          src={f.url}
          alt={f.file.name}
          className="w-full h-40 object-cover rounded-lg"
        />
      );
    }
    if (kind === "video") {
      return (
        <div className="w-full h-40 rounded-lg bg-foreground/10 flex items-center justify-center">
          <IoVideocam size={40} className="text-foreground/60" />
        </div>
      );
    }
    return (
      <div className="w-full h-40 rounded-lg bg-foreground/10 flex items-center justify-center">
        {getCatalogIcon(kind)}
      </div>
    );
  }

  return (
    <div
      className={`${overlayClassName || "dotted-noise"} fixed inset-0 z-50 flex items-center justify-center animate-[fadeIn_0.2s_ease-out]`}
      onClick={onClose}
    >
      <div
        className="absolute bottom-12 flex items-center justify-center"
        onClick={(e) => e.stopPropagation()}
      >
        {mode === "preview" && (
          <div className="flex items-center gap-3 bg-offwhite rounded-full p-2">
            <button type="button" onClick={goPrev} className={btnClass}>
              <IoChevronBack size={20} />
            </button>
            <span className="text-xl">
              {activeIndex + 1} / {previews.length}
            </span>
            <button type="button" onClick={goNext} className={btnClass}>
              <IoChevronForward size={20} />
            </button>
            <div className="w-px h-6 bg-foreground/50" />
            <button
              type="button"
              onClick={() => onChangeMode("catalog")}
              className={btnClass}
              title="View all"
            >
              <IoGrid size={20} />
            </button>
            <button
              type="button"
              onClick={() => onRemoveFile(activeIndex)}
              className={btnClass + " hover:bg-red hover:text-black!"}
              title="Delete file"
            >
              <IoTrash size={20} />
            </button>
          </div>
        )}
      </div>
      <div
        className={`bg-offwhite text-foreground border-4 border-foreground rounded-3xl p-4 max-h-[90vh] flex flex-col animate-[slideUp_0.25s_ease-out] ${mode === "preview" && activeKind === "audio" ? "w-auto" : "w-[90vw] max-w-[1200px]"}`}
        onClick={(e) => e.stopPropagation()}
      >
        {mode === "preview" && (
          <div className="flex items-center justify-center flex-1 overflow-hidden">
            {renderPreview()}
          </div>
        )}

        {mode === "catalog" && (
          <div className="grid grid-cols-3 z-10 gap-4 overflow-y-auto max-h-[80vh]">
            {previews.map((f, i) => (
              <div
                key={i}
                onClick={() => {
                  onChangeIndex(i);
                  onChangeMode("preview");
                }}
                className="relative group p-2 rounded-xl border-2 border-transparent cursor-pointer transition-all duration-200 ease-out hover:border-foreground"
              >
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onRemoveFile(i);
                  }}
                  className="absolute top-3 right-3 hover:bg-red cursor-pointer transition-all duration-250 ease-out hover:text-black! p-2 rounded-full bg-foreground text-offwhite flex items-center justify-center opacity-0 group-hover:opacity-100"
                  title="Delete file"
                >
                  <IoTrash size={20} />
                </button>
                {renderCatalogThumb(f)}
                <p className="text-sm mt-2 truncate">{f.file.name}</p>
              </div>
            ))}
            {onAddFiles && (
              <button
                type="button"
                onClick={onAddFiles}
                className="p-2 rounded-xl border-4 hover:border-solid border-dashed border-foreground flex flex-col items-center justify-center cursor-pointer transition-all duration-200 ease-out"
                title="Add more files"
              >
                <IoAdd size={48} className="text-foreground" />
                <p className="text-xl mt-2 headfont">add files</p>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
