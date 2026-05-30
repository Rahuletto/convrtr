import { useRef, type ChangeEvent, type DragEvent } from "react";
import { ViewTransitions } from "manicjs";
import { GiFiles } from "react-icons/gi";
import { IoTrash, IoAdd } from "react-icons/io5";

import VideoThumbnail from "@/components/VideoThumbnail";
import { FileKindIcon } from "@/components/FileKindIcon";
import { getFileKind } from "@/utils/fileKind";
import { getFileKindColor } from "@/utils/fileKindColor";

interface FilePreview {
  file: File;
  url: string;
}

interface DropZoneProps {
  files: File[];
  previews: FilePreview[];
  onFiles: (fileList: FileList) => void;
  onPreview: (index: number) => void;
  onCatalog: () => void;
  onRemoveFile: (index: number) => void;
  accept?: string;
}

export default function DropZone({
  files,
  previews,
  onFiles,
  onPreview,
  onCatalog,
  onRemoveFile,
  accept,
}: DropZoneProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleClick = () => {
    fileInputRef.current?.click();
  };

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    onFiles(e.target.files!);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    onFiles(e.dataTransfer.files);
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
  };

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        multiple
        className="hidden"
        accept={accept}
        onChange={handleChange}
      />
      <ViewTransitions.div
        name="dropzone"
        onClick={files.length === 0 ? handleClick : undefined}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        className={`bg-offwhite border-black border-dashed flex items-center justify-center flex-col gap-4
          rounded-[32px] md:rounded-[48px] lg:rounded-full
          ${
            files.length > 0
              ? "p-6 md:p-10 border-4 md:border-8 rounded-[32px] md:rounded-[48px] lg:rounded-full"
              : "border-4 md:border-8 cursor-pointer px-6 py-24 sm:px-12 sm:py-36 lg:px-48 lg:py-20 hover:border-foreground"
          }`}
      >
        {files.length === 0 ? (
          <>
            <GiFiles className="text-5xl lg:text-6xl" />
            <h2 className="headfont text-3xl lg:text-4xl text-center px-4">drop it like its hot</h2>
            <p className="text-lg lg:text-xl text-center max-w-xs lg:max-w-150">or click and select your files</p>
          </>
        ) : (
          <div className="flex items-center">
            {previews.slice(0, 4).map((f, i) => {
              const kind = getFileKind(f.file);
              return (
                <div
                  key={i}
                  className="relative group hover:-translate-y-4 hover:z-3 cursor-pointer transition-transform duration-250 ease-out -ml-36 first:ml-0 border-4 border-offwhite rounded-full"
                  onClick={(e) => {
                    e.stopPropagation();
                    onPreview(i);
                  }}
                >
                  {kind === "image" ? (
                    <img
                      src={f.url}
                      className="w-64 h-64 rounded-full object-cover"
                      alt={f.file.name}
                    />
                  ) : kind === "video" ? (
                    <VideoThumbnail
                      src={f.url}
                      alt={f.file.name}
                      className="w-64 h-64 rounded-full overflow-hidden"
                      iconSize={40}
                    />
                  ) : (
                    <div
                      className={`w-64 h-64 rounded-full ${getFileKindColor(kind, f.file.name)} flex flex-col-reverse items-center justify-between py-8`}
                    >
                      <FileKindIcon kind={kind} size={48} />
                      <span className="text-sm text-foreground/60 max-w-32 truncate px-4 pt-4">
                        {f.file.name}
                      </span>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onRemoveFile(i);
                    }}
                    className="absolute top-1/2 group-hover:opacity-100 opacity-0 left-1/2 transform -translate-x-1/2 -translate-y-1/2 p-4 rounded-full bg-offwhite hover:bg-red cursor-pointer transition-all duration-250 ease-out"
                    title="Delete file"
                  >
                    <IoTrash size={32} />
                  </button>
                </div>
              );
            })}

            {files.length > 4 ? (
              <div
                onClick={(e) => {
                  e.stopPropagation();
                  onCatalog();
                }}
                className="w-64 h-64 z-2 rounded-full bg-blue flex flex-col items-center justify-center -ml-36 border-4 border-offwhite cursor-pointer transition-transform duration-250 ease-out hover:-translate-y-4"
              >
                <span className="text-7xl font-bold headfont">+{files.length - 4}</span>
                <span className="text-lg headfont">more files</span>
              </div>
            ) : (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleClick();
                }}
                className="w-64 h-64 z-2 rounded-full bg-offwhite border-8 border-black flex flex-col items-center justify-center -ml-36 cursor-pointer transition-transform duration-250 ease-out hover:-translate-y-4 hover:border-foreground"
                title="Add more files"
              >
                <IoAdd size={64} className="text-foreground" />
                <span className="text-2xl headfont">add files</span>
              </button>
            )}
          </div>
        )}
      </ViewTransitions.div>
    </>
  );
}
