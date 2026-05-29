import { useState, useRef } from "react";
import { IoChevronDown } from "react-icons/io5";
import DropdownPortal from "@/components/DropdownPortal";
import { DropdownSectionTitle } from "@/components/DropdownSectionTitle";
import { DROPDOWN_PANEL_BASE, DROPDOWN_TRIGGER_HOVER } from "@/components/dropdownShared";
import type { FormatSpec, Matter } from "@/lib/convert/formats";

const KIND_LABELS: Record<Matter, string> = {
  image: "Image",
  video: "Video",
  audio: "Audio",
  document: "Document",
  tabular: "Tabular",
  text: "Text",
  data: "Data",
  archive: "Archive",
  font: "Font",
};

const KIND_ORDER: Matter[] = [
  "image",
  "video",
  "audio",
  "document",
  "tabular",
  "text",
  "data",
  "archive",
  "font",
];

export function groupTargetsByKind(targets: FormatSpec[]): Map<Matter, FormatSpec[]> {
  const groups = new Map<Matter, FormatSpec[]>();

  for (const target of targets) {
    const list = groups.get(target.kind) ?? [];
    list.push(target);
    groups.set(target.kind, list);
  }

  for (const list of groups.values()) {
    list.sort((a, b) => a.label.localeCompare(b.label));
  }

  return groups;
}

export function getFileCategory(file: File): Matter | null {
  const type = file.type.split("/")[0];
  if (type === "image") return "image";
  if (type === "video") return "video";
  if (type === "audio") return "audio";

  const ext = file.name.split(".").pop()?.toLowerCase() || "";
  if (ext === "pdf") return "document";
  if (["docx", "doc", "odt", "epub", "rtf", "pptx", "odp"].includes(ext)) return "document";
  if (["xlsx", "xls", "ods", "csv"].includes(ext)) return "tabular";
  if (["md", "txt", "html", "htm"].includes(ext)) return "text";
  if (["json", "xml", "yaml", "yml", "toml", "ini"].includes(ext)) return "data";
  if (
    [
      "zip",
      "7z",
      "tar",
      "gz",
      "bz2",
      "xz",
      "lzma",
      "rar",
      "iso",
      "cab",
      "zst",
      "tgz",
      "tbz2",
      "txz",
    ].includes(ext)
  )
    return "archive";
  if (["ttf", "otf", "woff", "woff2"].includes(ext)) return "font";

  if (type === "application" || type === "text") return "document";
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
  targets: FormatSpec[];
  label?: string;
  size?: "sm" | "lg";
  className?: string;
}

export default function FormatDropdown({
  value,
  onChange,
  targets,
  label = "Format",
  size = "sm",
  className,
}: FormatDropdownProps) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const s = SIZE_STYLES[size];

  if (targets.length === 0) {
    return (
      <div className={className || ""}>
        <div
          className={`flex items-center gap-2 ${s.trigger} bg-offwhite border-black/30 rounded-full font-bold text-foreground/50 cursor-not-allowed`}
        >
          {label}
        </div>
      </div>
    );
  }

  const grouped = groupTargetsByKind(targets);
  const visibleKinds = KIND_ORDER.filter((k) => grouped.has(k));

  const selectedLabel = targets.find((t) => t.id === value)?.label || value || label;

  return (
    <div className={className || ""}>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen(!open)}
        className={`flex items-center gap-2 ${s.trigger} bg-offwhite border-black rounded-full font-bold cursor-pointer transition-all duration-150 ease-out ${DROPDOWN_TRIGGER_HOVER}`}
      >
        {selectedLabel}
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
        {visibleKinds.map((kind) => (
          <div key={kind}>
            <DropdownSectionTitle>{KIND_LABELS[kind]}</DropdownSectionTitle>
            <div className={`flex flex-wrap ${s.pillGap} px-1 pb-2`}>
              {grouped.get(kind)!.map((fmt) => (
                <button
                  key={fmt.id}
                  type="button"
                  onClick={() => {
                    onChange(fmt.id);
                    setOpen(false);
                  }}
                  className={`${s.pill} rounded-full font-bold cursor-pointer transition-all duration-100 ${
                    value === fmt.id
                      ? "bg-foreground text-offwhite"
                      : "bg-foreground/10 hover:bg-foreground/20 text-foreground"
                  }`}
                >
                  {fmt.label}
                </button>
              ))}
            </div>
          </div>
        ))}
      </DropdownPortal>
    </div>
  );
}
