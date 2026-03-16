import { useState, useRef } from "react";
import { IoChevronDown } from "react-icons/io5";
import DropdownPortal from "@/components/DropdownPortal";

const COMPRESS_LEVELS = [
  { label: "1x", value: "1x" },
  { label: "0.75x", value: "0.75x" },
  { label: "0.5x", value: "0.5x" },
  { label: "0.25x", value: "0.25x" },
  { label: "0.1x", value: "0.1x" },
];

const SIZE_STYLES = {
  sm: {
    trigger: "px-4 py-2 border-3 text-sm",
    panel: "border-3 p-3 max-w-50",
    pill: "px-3 py-1 text-xs",
    pillGap: "gap-1",
    icon: 14,
    align: "right" as const,
    prefer: "below" as const,
  },
  lg: {
    trigger: "px-6 py-3 border-4 text-base",
    panel: "border-4 p-4 max-w-50",
    pill: "px-3 py-1.5 text-sm",
    pillGap: "gap-1.5",
    icon: 16,
    align: "left" as const,
    prefer: "above" as const,
  },
};

interface CompressDropdownProps {
  value: string;
  onChange: (level: string) => void;
  label?: string;
  size?: "sm" | "lg";
  className?: string;
}

export default function CompressDropdown({
  value,
  onChange,
  label = "Quality",
  size = "sm",
  className,
}: CompressDropdownProps) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const s = SIZE_STYLES[size];

  return (
    <div className={className || ""}>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen(!open)}
        className={`flex items-center gap-2 ${s.trigger} bg-offwhite border-black rounded-full font-bold cursor-pointer hover:bg-foreground hover:text-offwhite transition-all duration-150 ease-out`}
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
        className={`bg-offwhite ${s.panel} border-black rounded-2xl animate-[fadeIn_0.15s_ease-out]`}
      >
        <p className="text-xs font-bold uppercase tracking-wider text-foreground/50 px-2 pt-1 pb-1">
          Compression
        </p>
        <div className={`flex flex-wrap ${s.pillGap} px-1 pb-1`}>
          {COMPRESS_LEVELS.map((level) => (
            <button
              key={level.value}
              type="button"
              onClick={() => {
                onChange(level.value);
                setOpen(false);
              }}
              className={`${s.pill} rounded-full font-bold cursor-pointer transition-all duration-100 ${
                value === level.value
                  ? "bg-foreground text-offwhite"
                  : "bg-foreground/10 hover:bg-foreground/20 text-foreground"
              }`}
            >
              {level.label}
            </button>
          ))}
        </div>
      </DropdownPortal>
    </div>
  );
}
