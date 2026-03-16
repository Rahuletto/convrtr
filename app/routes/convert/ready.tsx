import { useMemo } from "react";
import { useFiles } from "@/FileContext";
import ReadyLayout from "@/components/ReadyLayout";
import FormatDropdown, { getFileCategory } from "@/components/FormatDropdown";

export default function ConvertReady() {
  const { files } = useFiles();

  const availableCategories = useMemo(() => {
    const cats = new Set<string>();
    files.forEach((f) => {
      const cat = getFileCategory(f);
      if (cat) cats.add(cat);
    });
    return Array.from(cats) as ("image" | "video" | "audio" | "document")[];
  }, [files]);

  return (
    <ReadyLayout
      title="convrtr"
      description="convert your files from anything to everything but all done locally"
      bgColor="bg-background"
      backTo="/"
      actionLabel="Convert"
      onAction={(files, formats) =>
        console.log("Converting...", files, formats)
      }
      renderItemDropdown={({ value, onChange }) => (
        <FormatDropdown
          value={value}
          onChange={onChange}
          categories={availableCategories}
        />
      )}
      renderGlobalDropdown={({ value, onChange }) => (
        <FormatDropdown
          value={value}
          onChange={onChange}
          categories={availableCategories}
          label="Convert All To"
          size="lg"
        />
      )}
    />
  );
}
