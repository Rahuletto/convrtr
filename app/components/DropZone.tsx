import { useRef, type ChangeEvent, type DragEvent } from "react";
import { GiFiles } from "react-icons/gi";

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
}

export default function DropZone({
  files,
  previews,
  onFiles,
  onPreview,
  onCatalog,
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
        onChange={handleChange}
      />
      <div
        onClick={files.length === 0 ? handleClick : undefined}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        className={`rounded-full ${files.length > 0 ? "p-10" : "px-48 py-20 cursor-pointer"} absolute top-20 right-20 bg-white border-8 border-black border-dashed flex items-center justify-center flex-col gap-4`}
      >
        {files.length === 0 ? (
          <>
            <GiFiles className="text-6xl" />
            <h2 className="headfont text-4xl">drop it like its hot</h2>
            <p className="text-xl max-w-150">or click and select your files</p>
          </>
        ) : (
          <div className="flex items-center">
            {previews.slice(0, 4).map((f, i) => (
              <img
                key={i}
                src={f.url}
                onClick={(e) => {
                  e.stopPropagation();
                  onPreview(i);
                }}
                className="w-64 h-64 rounded-full object-cover border-4 border-white -ml-36 first:ml-0 cursor-pointer transition-transform duration-250 ease-out hover:-translate-y-4"
              />
            ))}

            {files.length > 4 && (
              <div
                onClick={(e) => {
                  e.stopPropagation();
                  onCatalog();
                }}
                className="w-64 h-64 rounded-full bg-blue flex flex-col items-center justify-center -ml-36 border-4 border-white cursor-pointer transition-transform duration-250 ease-out hover:-translate-y-4"
              >
                <span className="text-7xl font-bold headfont">
                  +{files.length - 4}
                </span>
                <span className="text-lg headfont">more files</span>
              </div>
            )}
          </div>
        )}
      </div>
    </>
  );
}
