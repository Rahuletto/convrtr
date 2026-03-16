import { useCallback, useEffect } from "react";
import {
  IoChevronBack,
  IoChevronForward,
  IoGrid,
  IoTrash,
  IoAdd,
} from "react-icons/io5";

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
        className="bg-offwhite text-foreground border-4 border-foreground rounded-3xl p-4 w-[90vw] max-w-[1200px] max-h-[90vh] flex flex-col animate-[slideUp_0.25s_ease-out]"
        onClick={(e) => e.stopPropagation()}
      >
        {mode === "preview" && previews[activeIndex] && (
          <div className="flex items-center justify-center flex-1 overflow-hidden">
            <img
              src={previews[activeIndex].url}
              alt={previews[activeIndex].file.name}
              className="max-h-[90vh] max-w-full object-contain rounded-lg"
            />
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
                <img
                  src={f.url}
                  alt={f.file.name}
                  className="w-full h-40 object-cover rounded-lg"
                />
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
