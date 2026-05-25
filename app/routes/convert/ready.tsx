import { useMemo } from "react";
import { useFiles } from "@/FileContext";
import ReadyLayout from "@/components/ReadyLayout";
import FormatDropdown, { getFileCategory } from "@/components/FormatDropdown";
import { ConvertBodyTheme } from "@/components/ConvertBodyTheme";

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
    <>
      <ConvertBodyTheme />
    <ReadyLayout
      title="convrtr"
      description="convert your files to any format locally in your device"
      bgColor="bg-green"
      backTo="/convert"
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
    </>
  );
}
