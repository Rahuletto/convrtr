import { useState, useRef } from "react";
import { IoChevronDown } from "react-icons/io5";
import DropdownPortal from "@/components/DropdownPortal";
import { DropdownSectionTitle } from "@/components/DropdownSectionTitle";
import { DROPDOWN_PANEL_BASE, DROPDOWN_TRIGGER_HOVER } from "@/components/dropdownShared";

const FORMAT_CATEGORIES: Record<string, string[]> = {
  image: [
    "PNG",
    "JPG",
    "JPEG",
    "WEBP",
    "GIF",
    "BMP",
    "TIFF",
    "SVG",
    "ICO",
    "AVIF",
  ],
  video: ["MP4", "WEBM", "AVI", "MOV", "MKV", "FLV", "WMV", "OGV"],
  audio: ["MP3", "WAV", "OGG", "FLAC", "AAC", "WMA", "M4A", "OPUS"],
  document: [
    "PDF",
    "DOCX",
    "TXT",
    "RTF",
    "ODT",
    "EPUB",
    "MD",
    "HTML",
    "CSV",
    "XLSX",
  ],
};

type CategoryKey = keyof typeof FORMAT_CATEGORIES;

const CATEGORY_LABELS: Record<CategoryKey, string> = {
  image: "Image",
  video: "Video",
  audio: "Audio",
  document: "Document",
};

export function getFileCategory(file: File): CategoryKey | null {
  const type = file.type.split("/")[0];
  if (type === "image") return "image";
  if (type === "video") return "video";
  if (type === "audio") return "audio";

  const ext = file.name.split(".").pop()?.toLowerCase() || "";
  const docExts = [
    "pdf",
    "doc",
    "docx",
    "txt",
    "rtf",
    "odt",
    "epub",
    "md",
    "html",
    "csv",
    "xlsx",
    "xls",
  ];
  if (docExts.includes(ext) || type === "application" || type === "text")
    return "document";

  return null;
}

const SIZE_STYLES = {
  sm: {
    trigger: "px-4 py-2 border-3 text-sm",
    panel: "border-3 p-3 max-w-60 max-h-72",
    pill: "px-3 py-1 text-xs",
    pillGap: "gap-1",
    icon: 14,
    align: "right" as const,
    prefer: "below" as const,
  },
  lg: {
    trigger: "px-6 py-3 border-4 text-base",
    panel: "border-4 p-4 max-w-70 max-h-80",
    pill: "px-3 py-1.5 text-sm",
    pillGap: "gap-1.5",
    icon: 16,
    align: "left" as const,
    prefer: "above" as const,
  },
};

interface FormatDropdownProps {
  value: string;
  onChange: (format: string) => void;
  categories: CategoryKey[];
  label?: string;
  size?: "sm" | "lg";
  className?: string;
}

export default function FormatDropdown({
  value,
  onChange,
  categories,
  label = "Format",
  size = "sm",
  className,
}: FormatDropdownProps) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const s = SIZE_STYLES[size];

  return (
    <div className={className || ""}>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen(!open)}
        className={`flex items-center gap-2 ${s.trigger} bg-offwhite border-black rounded-full font-bold cursor-pointer transition-all duration-150 ease-out ${DROPDOWN_TRIGGER_HOVER}`}
      >
        {value || label}
        <IoChevronDown
          size={s.icon}
          className={`transition-transform duration-150 ${open ? "rotate-180" : ""}`}
        />
      </button>

      <DropdownPortal
        open={open}
        onClose={() => setOpen(false)}
        triggerRef={triggerRef}
        align={s.align}
        prefer={s.prefer}
        className={`${DROPDOWN_PANEL_BASE} ${s.panel} overflow-y-auto`}
      >
        {categories.map((cat) => (
          <div key={cat}>
            <DropdownSectionTitle>{CATEGORY_LABELS[cat]}</DropdownSectionTitle>
            <div className={`flex flex-wrap ${s.pillGap} px-1 pb-2`}>
              {FORMAT_CATEGORIES[cat].map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => {
                    onChange(fmt);
                    setOpen(false);
                  }}
                  className={`${s.pill} rounded-full font-bold cursor-pointer transition-all duration-100 ${
                    value === fmt
                      ? "bg-foreground text-offwhite"
                      : "bg-foreground/10 hover:bg-foreground/20 text-foreground"
                  }`}
                >
                  {fmt}
                </button>
              ))}
            </div>
          </div>
        ))}
      </DropdownPortal>
    </div>
  );
}
