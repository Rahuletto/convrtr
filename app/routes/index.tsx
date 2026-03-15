import { useState, useRef } from "react";
import DropZone from "../components/DropZone";
import FilePreviewPanel from "../components/FilePreviewPanel";

type PanelMode = "preview" | "catalog" | null;

export default function Home() {
  const [files, setFiles] = useState<File[]>([]);
  const [panelMode, setPanelMode] = useState<PanelMode>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const previews = files.map((file) => ({
    file,
    url: URL.createObjectURL(file),
  }));

  const handleFiles = (fileList: FileList) => {
    const newFiles = Array.from(fileList);
    setFiles((prev) => [...prev, ...newFiles]);
  };

  const handleRemoveFile = (index: number) => {
    setFiles((prev) => {
      const next = prev.filter((_, i) => i !== index);
      if (next.length === 0) setPanelMode(null);
      else if (activeIndex >= next.length) setActiveIndex(next.length - 1);
      return next;
    });
  };

  return (
    <main className="md:py-14 relative md:px-24 py-6 px-12 bg-background min-h-screen flex items-center justify-center text-foreground">
      <div className="flex flex-col gap-0 absolute bottom-20 left-20">
        <h1 className="headfont text-9xl ">convrtr</h1>
        <p className="text-3xl max-w-150">
          convert your files from anything to anything but all done locally
        </p>
      </div>

      <DropZone
        files={files}
        previews={previews}
        onFiles={handleFiles}
        onRemoveFile={handleRemoveFile}
        onPreview={(i) => {
          setActiveIndex(i);
          setPanelMode("preview");
        }}
        onCatalog={() => setPanelMode("catalog")}
      />

      <input
        ref={fileInputRef}
        type="file"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files) handleFiles(e.target.files);
        }}
      />

      {panelMode && (
        <FilePreviewPanel
          mode={panelMode as "preview" | "catalog"}
          previews={previews}
          activeIndex={activeIndex}
          onChangeIndex={setActiveIndex}
          onChangeMode={setPanelMode}
          onRemoveFile={handleRemoveFile}
          onClose={() => setPanelMode(null)}
          onAddFiles={() => fileInputRef.current?.click()}
        />
      )}
    </main>
  );
}
