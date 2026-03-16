import ReadyLayout from "@/components/ReadyLayout";
import CompressDropdown from "@/components/CompressDropdown";

export default function CompressReady() {
  return (
    <>
      <ReadyLayout
        title="compress"
        description="compress your files to any extent locally in your device"
        bgColor="bg-orange"
        backTo="/compress"
        actionLabel="Compress"
        onAction={(files, formats) =>
          console.log("Compressing...", files, formats)
        }
        renderItemDropdown={({ value, onChange }) => (
          <CompressDropdown value={value} onChange={onChange} />
        )}
        renderGlobalDropdown={({ value, onChange }) => (
          <CompressDropdown
            value={value}
            onChange={onChange}
            label="Compress All To"
            size="lg"
          />
        )}
      />
      <style>
        {`body {
        background-color: var(--theme-orange);
        }`}
      </style>
    </>
  );
}
