import { useRef, useState, type ReactNode } from "react";
import { Link, ViewTransitions } from "manicjs";
import { useFiles } from "@/FileContext";
import DropZone from "@/components/DropZone";
import FilePreviewPanel from "@/components/FilePreviewPanel";

type PanelMode = "preview" | "catalog" | null;

interface LandingLayoutProps {
  title: string;
  description: string;
  bgColorClass: string;
  accept: string;
  overlayClassName?: string;
  readyLinkUrl: string;
  readyLinkLabel: string;
  alternateLinkUrl?: string;
  alternateLinkLabel?: string;
  alternateLinkBgColorClass?: string;
  extraFooterSlot?: ReactNode;
  themeComponent?: ReactNode;
}

export default function LandingLayout({
  title,
  description,
  bgColorClass,
  accept,
  overlayClassName,
  readyLinkUrl,
  readyLinkLabel,
  alternateLinkUrl,
  alternateLinkLabel,
  alternateLinkBgColorClass = "bg-accent",
  extraFooterSlot,
  themeComponent,
}: LandingLayoutProps) {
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
      {themeComponent}
      <main
        className={`md:py-14 relative md:px-24 py-6 px-12 ${bgColorClass} min-h-screen flex flex-col lg:flex-row items-center justify-center gap-8 lg:gap-0 text-foreground`}
      >
        <div className="flex flex-col gap-0 items-center text-center lg:text-left lg:items-start w-full lg:w-auto lg:absolute lg:bottom-20 lg:left-20">
          <ViewTransitions.h1 name="logo" className="headfont text-5xl sm:text-7xl md:text-8xl lg:text-9xl">
            {title}
          </ViewTransitions.h1>
          <ViewTransitions.p name="description" className="text-lg sm:text-xl md:text-2xl lg:text-3xl max-w-md lg:max-w-150">
            {description}
          </ViewTransitions.p>
        </div>

        <div className="flex flex-col gap-4 items-center w-full lg:w-auto lg:absolute lg:top-20 lg:right-20 lg:items-end">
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
            accept={accept}
          />

          {files.length > 0 && (
            <div className="flex gap-3 justify-center lg:justify-end pr-0 lg:pr-4">
              {alternateLinkUrl && alternateLinkLabel && (
                <Link
                  to={alternateLinkUrl}
                  className={`px-12 py-5 ${alternateLinkBgColorClass} border-4 border-black text-black font-bold rounded-full transition-all duration-150 ease-out text-xl cursor-pointer hover:scale-[1.02] active:scale-[0.97]`}
                >
                  {alternateLinkLabel}
                </Link>
              )}
              <Link
                to={readyLinkUrl}
                className="px-12 py-5 bg-offwhite border-4 border-black text-black font-bold rounded-full transition-all duration-150 ease-out text-xl cursor-pointer hover:scale-[1.02] active:scale-[0.97]"
              >
                {readyLinkLabel}
              </Link>
            </div>
          )}
        </div>

        {extraFooterSlot}

        <input
          ref={fileInputRef}
          type="file"
          multiple
          className="hidden"
          accept={accept}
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
            overlayClassName={overlayClassName}
          />
        )}
      </main>
    </>
  );
}
