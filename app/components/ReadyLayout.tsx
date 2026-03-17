import { useState, useEffect, type ReactNode } from "react";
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

interface ReadyLayoutProps {
  title: string;
  description: string;
  bgColor: string;
  backTo: string;
  actionLabel: string;
  onAction: (files: File[], formats: Record<number, string>) => void;
  renderItemDropdown: (props: {
    value: string;
    onChange: (v: string) => void;
  }) => ReactNode;
  renderGlobalDropdown: (props: {
    value: string;
    onChange: (v: string) => void;
  }) => ReactNode;
}

export default function ReadyLayout({
  title,
  description,
  bgColor,
  backTo,
  actionLabel,
  onAction,
  renderItemDropdown,
  renderGlobalDropdown,
}: ReadyLayoutProps) {
  const { files, previews, removeFile } = useFiles();
  const [formats, setFormats] = useState<Record<number, string>>({});
  const [globalValue, setGlobalValue] = useState("");

  useEffect(() => {
    if (files.length === 0) navigate(backTo);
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
        className="flex-1 bg-offwhite border-8 border-black border-dashed rounded-[64px] p-6 flex flex-col min-h-0"
      >
        <div className="flex-1 overflow-y-auto overflow-x-visible min-h-0">
          <div className="flex flex-col gap-3">
            {files.map((file, i) => (
              <div
                key={i}
                className="flex items-center gap-6 p-3 pr-5 rounded-full border-3 border-transparent hover:border-black transition-all duration-150 group"
              >
                {(() => {
                  const kind = getFileKind(file);
                  if (kind === "image") {
                    return (
                      <img
                        src={previews[i]?.url}
                        alt={file.name}
                        className="w-24 h-14 rounded-full object-cover border border-black"
                      />
                    );
                  }
                  if (kind === "video") {
                    return (
                      <VideoThumbnail
                        src={previews[i]?.url}
                        alt={file.name}
                        className="w-24 h-14 rounded-full overflow-hidden border border-black"
                        iconSize={16}
                      />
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
                    <div
                      className={`w-24 h-14 rounded-full border ${getFileKindColor(kind)} border-black flex items-center justify-center`}
                    >
                      {icon}
                    </div>
                  );
                })()}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <p className="font-bold text-base truncate max-w-80">
                      {file.name.split(".").slice(0, -1).join(".")}
                    </p>
                    <span className="px-2 py-1 bg-pink text-foreground text-xs font-semibold rounded-lg whitespace-nowrap">
                      {file.name.split(".").pop()}
                    </span>{" "}
                  </div>
                  <p className="text-sm text-foreground/50">
                    {file.size < 1024 * 1024
                      ? `${(file.size / 1024).toFixed(1)} KB`
                      : file.size < 1024 * 1024 * 1024
                        ? `${(file.size / (1024 * 1024)).toFixed(1)} MB`
                        : `${(file.size / (1024 * 1024 * 1024)).toFixed(1)} GB`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => removeFile(i)}
                  className="p-2 rounded-full opacity-0 group-hover:opacity-100 hover:bg-red cursor-pointer transition-all duration-150"
                  title="Remove"
                >
                  <IoTrash size={20} />
                </button>
                {renderItemDropdown({
                  value: formats[i] || "",
                  onChange: (fmt) => setFormat(i, fmt),
                })}
              </div>
            ))}
          </div>
        </div>
      </ViewTransitions.div>

      <div className="flex items-center justify-between mt-6">
        {renderGlobalDropdown({ value: globalValue, onChange: handleApplyAll })}
        <div className="flex gap-3">
          <Link
            to={backTo}
            className="px-10 py-4 bg-offwhite border-4 border-black text-black font-bold rounded-full transition-all duration-250 ease-out text-lg cursor-pointer"
          >
            Back
          </Link>
          <button
            type="button"
            onClick={() => onAction(files, formats)}
            className="px-10 py-4 bg-foreground border-4 border-black text-offwhite font-bold rounded-full transition-all duration-250 ease-out text-lg cursor-pointer"
          >
            {actionLabel}
          </button>
        </div>
      </div>
    </main>
  );
}
