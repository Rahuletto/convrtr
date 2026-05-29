import { createContext, useContext, useState, useEffect, type ReactNode } from "react";

interface FilePreview {
  id: string;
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
  const [previews, setPreviews] = useState<FilePreview[]>([]);

  const files = previews.map((p) => p.file);

  const setFiles = (newFiles: File[]) => {
    setPreviews((prev) => {
      for (const p of prev) {
        URL.revokeObjectURL(p.url);
      }
      return newFiles.map((file) => ({
        id: crypto.randomUUID(),
        file,
        url: URL.createObjectURL(file),
      }));
    });
  };

  const addFiles = (newFiles: File[]) => {
    setPreviews((prev) => [
      ...prev,
      ...newFiles.map((file) => ({
        id: crypto.randomUUID(),
        file,
        url: URL.createObjectURL(file),
      })),
    ]);
  };

  const removeFile = (index: number) => {
    setPreviews((prev) => {
      const target = prev[index];
      if (target) {
        URL.revokeObjectURL(target.url);
      }
      return prev.filter((_, i) => i !== index);
    });
  };

  // Revoke all remaining URLs on unmount
  useEffect(() => {
    return () => {
      setPreviews((prev) => {
        for (const p of prev) {
          URL.revokeObjectURL(p.url);
        }
        return [];
      });
    };
  }, []);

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
