import { createContext, useContext, useState, type ReactNode } from "react";

interface FilePreview {
  file: File;
  url: string;
}

interface FileContextType {
  files: File[];
  setFiles: (files: File[]) => void;
  addFiles: (newFiles: File[]) => void;
  removeFile: (index: number) => void;
  previews: FilePreview[];
}

const FileContext = createContext<FileContextType | undefined>(undefined);

export function FileProvider({ children }: { children: ReactNode }) {
  const [files, setFiles] = useState<File[]>([]);

  const previews = files.map((file) => ({
    file,
    url: URL.createObjectURL(file),
  }));

  const addFiles = (newFiles: File[]) => {
    setFiles((prev) => [...prev, ...newFiles]);
  };

  const removeFile = (index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  return (
    <FileContext.Provider
      value={{
        files,
        setFiles,
        addFiles,
        removeFile,
        previews,
      }}
    >
      {children}
    </FileContext.Provider>
  );
}

export function useFiles() {
  const context = useContext(FileContext);
  if (!context) {
    throw new Error("useFiles must be used within FileProvider");
  }
  return context;
}
