import { useRef, useState } from "react";
import { Link, ViewTransitions } from "manicjs";
import { useFiles } from "@/FileContext";
import DropZone from "@/components/DropZone";
import FilePreviewPanel from "@/components/FilePreviewPanel";
import { ACCEPT } from "@/lib/convert/accept";
import { ConvertBodyTheme } from "@/components/ConvertBodyTheme";

type PanelMode = "preview" | "catalog" | null;

export function ConvertLanding() {
  const { files, addFiles, removeFile, previews } = useFiles();
  const [panelMode, setPanelMode] = useState<PanelMode>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleRemoveFile = (index: number) => {
    removeFile(index);
    if (files.length - 1 === 0) setPanelMode(null);
    else if (activeIndex >= files.length - 1) setActiveIndex(files.length - 2);
  };

  return (
    <>
      <ConvertBodyTheme />
      <main className="md:py-14 relative md:px-24 py-6 px-12 bg-green min-h-screen flex items-center justify-center text-foreground">
        <div className="flex flex-col gap-0 absolute bottom-20 left-20">
          <ViewTransitions.h1 name="logo" className="headfont text-9xl">
            convrtr
          </ViewTransitions.h1>
          <ViewTransitions.p name="description" className="text-3xl max-w-150">
            convert your files to any format locally in your device
          </ViewTransitions.p>
        </div>

        <div className="absolute top-20 right-20 flex flex-col gap-4">
          <DropZone
            files={files}
            previews={previews}
            onFiles={(fileList) => addFiles(Array.from(fileList))}
            onRemoveFile={handleRemoveFile}
            onPreview={(i) => {
              setActiveIndex(i);
              setPanelMode("preview");
            }}
            onCatalog={() => setPanelMode("catalog")}
            accept={ACCEPT}
          />

          {files.length > 0 && (
            <div className="flex gap-3 justify-end pr-4">
              <Link
                to="/compress/ready"
                className="px-12 py-5 bg-orange border-4 border-black text-black font-bold rounded-full transition-all duration-150 ease-out text-xl cursor-pointer hover:scale-[1.02] active:scale-[0.97]"
              >
                Compress
              </Link>
              <Link
                to="/convert/ready"
                className="px-12 py-5 bg-offwhite border-4 border-black text-black font-bold rounded-full transition-all duration-150 ease-out text-xl cursor-pointer hover:scale-[1.02] active:scale-[0.97]"
              >
                Convert
              </Link>
            </div>
          )}

        </div>

        <Link
          to="/convert/formats"
          className="px-12 py-5 bg-offwhite border-4 border-black text-black font-bold rounded-full transition-all duration-150 ease-out text-xl cursor-pointer hover:scale-[1.02] active:scale-[0.97] absolute bottom-20 right-20"
        >
          Formats
        </Link>

        <input
          ref={fileInputRef}
          type="file"
          multiple
          className="hidden"
          accept={ACCEPT}
          onChange={(e) => {
            if (e.target.files) addFiles(Array.from(e.target.files));
          }}
        />

        {panelMode && (
          <FilePreviewPanel
            mode={panelMode}
            previews={previews}
            activeIndex={activeIndex}
            onChangeIndex={setActiveIndex}
            onChangeMode={setPanelMode}
            onRemoveFile={handleRemoveFile}
            onClose={() => setPanelMode(null)}
            onAddFiles={() => fileInputRef.current?.click()}
            overlayClassName="dotted-noise-green"
          />
        )}
      </main>
    </>
  );
}
